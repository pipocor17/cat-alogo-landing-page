/* ==========================================================================
   ETAPA 4+: MOTOR DE SINCRONIZACIÓN PRIVADA APP ↔ PC (FIRESTORE)
   (FORZAR SYNC, CAJA ÚNICA, FIADOS, CXP + ADELANTOS, PROVEEDORES, PEDIDOS, WEBP)
   * Visibilidad en Catálogo PDF (incluirPdf/visiblePdf/enCatalogo) 100% LOCAL
   * Modelo Unificado de Variantes/Talles (Padre + variantesDetalle[])
   ========================================================================== */
(function () {
    const STORAGE_KEY_SYNC_CFG = 'cat_alogo_sync_cfg_v1';
    const STORAGE_KEY_SYNC_QUEUE = 'cat_alogo_sync_queue_v1';
    const DEVICE_ID_KEY = 'cat_alogo_pc_device_id_v1';
    const COLORES_VARIANTES_SYNC = ['#1e3a8a', '#0f766e', '#d97706', '#6366f1', '#be185d', '#4d7c0f'];

    function getPcDeviceId() {
        let id = localStorage.getItem(DEVICE_ID_KEY);
        if (!id) {
            id = 'pc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
            localStorage.setItem(DEVICE_ID_KEY, id);
        }
        return id;
    }

    const COLECCIONES_ARRAY = {
        cat_alogo_productos_v1:       { subcol: 'inventario',          idField: 'id', atomicField: 'stock' },
        cat_alogo_clientes_v1:        { subcol: 'clientes',            idField: 'id', atomicField: null },
        cat_alogo_proveedores_v1:     { subcol: 'proveedores',         idField: 'id', atomicField: null },
        cat_alogo_pedidos_v1:         { subcol: 'pedidos_proveedores', idField: 'id', atomicField: null },
        cat_alogo_pos_turnos_v1:      { subcol: 'turnos_caja',         idField: 'id', atomicField: null },
        cat_alogo_pos_ventas_v1:      { subcol: 'finanzas_ventas',     idField: 'id', atomicField: null },
        cat_alogo_fin_movimientos_v1:    { subcol: 'finanzas_gastos',     idField: 'id', atomicField: null },
        cat_alogo_cuentas_pagar_v1:      { subcol: 'cuentas_pagar',       idField: 'id', atomicField: null },
        cat_alogo_pedidos_especiales_v1: { subcol: 'pedidos_especiales',  idField: 'id', atomicField: null }
    };

    const DOCUMENTOS_CONFIG = {
        cat_alogo_categorias_v1:          { docId: 'categorias', isArray: true },
        cat_alogo_especiales_cfg_v1:      { docId: 'pedidos_especiales' },
        cat_alogo_catweb_mensajes_v1:     { docId: 'catweb_mensajes' },
        cat_alogo_sistema_cfg_v1:         { docId: 'sistema' },
        cat_alogo_sistema_pro_v1:         { docId: 'sistema_pro' },
        cat_alogo_medios_pago_v1:         { docId: 'medios_pago' },
        cat_alogo_ticket_cfg_v1:          { docId: 'tickets' },
        cat_alogo_plantilla_prov_opts_v1: { docId: 'plantilla_prov_opts' },
        cat_alogo_pdf_config_v1:          { docId: 'pdf_config' },
        cat_alogo_pdf_plantillas_v1:      { docId: 'pdf_plantillas', isArray: true },
        cat_alogo_gdrive_state_v1:        { docId: 'gdrive_state' },
        cat_alogo_equipo_v1:              { docId: 'equipo' }
    };

    const state = {
        activo: false,
        conectado: false,
        uid: null,
        db: null,
        storage: null,
        aplicandoDesdeNube: false,
        procesandoCola: false,
        reprocesarCola: false,
        forzandoSync: false,
        unsubs: [],
        snapshotsPrevios: new Map(),
        ultimaSync: null,
        ultimoError: ''
    };

    /* --- 1. CONFIGURACIÓN Y COLA OFFLINE --- */
    function leerJson(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    }

    function normalizarMedioPagoSync(raw) {
        const s = String(raw || '').trim();
        const low = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!low || low.includes('efectivo')) return 'Efectivo';
        if (low.includes('transfer') || low.includes('cbu') || low.includes('alias') || low === 'qr' || low.includes('qr /') || low.includes('mercado')) return 'QR / Transferencia';
        if (low === 'online' || low === 'pago online') return 'Pago Online';
        if (low.includes('debito')) return 'Tarjeta Débito';
        if (low.includes('credito')) return 'Tarjeta Crédito';
        if (low.includes('corriente') || low.includes('fiado')) return 'Cuenta Corriente';
        return s;
    }

    function obtenerTurnoActivoIdParaFecha(fechaIso) {
        const turnos = leerJson('cat_alogo_pos_turnos_v1', []);
        if (!Array.isArray(turnos)) return null;
        const abierto = turnos.find(t => t && (t.estado === 'abierto' || t.estado === 'abierta' || t.abierto === true));
        if (!abierto) return null;
        const tsMov = new Date(fechaIso || Date.now()).getTime();
        const tsAp = new Date(abierto.fechaApertura || 0).getTime();
        if (!isNaN(tsMov) && !isNaN(tsAp) && tsMov >= tsAp - 300000) {
            return String(abierto.id);
        }
        return null;
    }

    function obtenerConfigSync() {
        const def = { autoSync: true, ultimaSync: null };
        return { ...def, ...(leerJson(STORAGE_KEY_SYNC_CFG, {}) || {}) };
    }

    function guardarConfigSync(parcial) {
        const next = { ...obtenerConfigSync(), ...(parcial || {}) };
        localStorage.setItem(STORAGE_KEY_SYNC_CFG, JSON.stringify(next));
        return next;
    }

    function obtenerColaOffline() {
        const q = leerJson(STORAGE_KEY_SYNC_QUEUE, []);
        return Array.isArray(q) ? q : [];
    }

    function guardarColaOffline(cola) {
        localStorage.setItem(STORAGE_KEY_SYNC_QUEUE, JSON.stringify(cola));
        actualizarTarjetaSyncEnAjustes();
    }

    function encolarOperacion(op) {
        const cola = obtenerColaOffline();
        if (op.tipo === 'atomic') {
            const prev = cola.find(c => c.tipo === 'atomic' && c.subcol === op.subcol && c.docId === op.docId && c.field === op.field);
            if (prev) {
                prev.delta = Math.round((prev.delta + op.delta) * 1000) / 1000;
                prev.ts = Date.now();
                guardarColaOffline(cola);
                return;
            }
        } else {
            const idx = cola.findIndex(c => c.tipo === op.tipo && c.subcol === op.subcol && c.docId === op.docId);
            if (idx >= 0) cola.splice(idx, 1);
        }

        cola.push({ ...op, ts: Date.now() });
        guardarColaOffline(cola);
    }

    /* --- 2. COMPRESIÓN Y SUBIDA DE IMÁGENES BASE64 A FIREBASE STORAGE --- */
    function comprimirDataUrlAWebpBlob(dataUrl, maxSide = 900, quality = 0.8) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                const ratio = Math.min(1, maxSide / Math.max(img.width, img.height, 1));
                const w = Math.max(1, Math.round(img.width * ratio));
                const h = Math.max(1, Math.round(img.height * ratio));
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                canvas.toBlob(
                    (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo generar blob WebP'))),
                    'image/webp',
                    quality
                );
            };
            img.onerror = () => reject(new Error('Imagen inválida para comprimir'));
            img.src = dataUrl;
        });
    }

    async function subirImagenesBase64SiAplica(subcol, docId, payload) {
        if (subcol !== 'inventario' || !state.storage || !state.uid) return payload;

        const copia = {
            ...payload,
            imagenes: Array.isArray(payload.imagenes) ? [...payload.imagenes] : [],
            variantesDetalle: Array.isArray(payload.variantesDetalle)
                ? payload.variantesDetalle.map(v => ({ ...v }))
                : []
        };

        let huboSubida = false;

        for (let i = 0; i < copia.imagenes.length; i++) {
            const src = copia.imagenes[i];
            if (typeof src !== 'string' || !src.startsWith('data:image/') || src.startsWith('data:image/svg+xml')) continue;
            try {
                const blob = await comprimirDataUrlAWebpBlob(src, 900, 0.8);
                const ruta = `users/${state.uid}/inventario/${docId}_${i}.webp`;
                const ref = state.storage.ref().child(ruta);
                await ref.put(blob, { contentType: 'image/webp' });
                const url = await ref.getDownloadURL();
                copia.imagenes[i] = url;
                if (i === 0) {
                    copia.imagen_url = url;
                    copia.imagen = url;
                }
                huboSubida = true;
            } catch (err) {
                console.warn('No se pudo subir imagen a Storage, omitiendo Base64 en Firestore:', err);
                if (src.length > 180000) copia.imagenes[i] = '';
            }
        }

        let huboSubidaVar = false;
        for (let idx = 0; idx < copia.variantesDetalle.length; idx++) {
            const v = copia.variantesDetalle[idx];
            const src = v?.imagen_url || '';
            if (typeof src !== 'string' || !src.startsWith('data:image/') || src.startsWith('data:image/svg+xml')) continue;
            try {
                const blob = await comprimirDataUrlAWebpBlob(src, 900, 0.8);
                const ruta = `users/${state.uid}/inventario/${docId}_var_${idx}.webp`;
                const ref = state.storage.ref().child(ruta);
                await ref.put(blob, { contentType: 'image/webp' });
                v.imagen_url = await ref.getDownloadURL();
                huboSubidaVar = true;
            } catch (err) {
                console.warn(`No se pudo subir imagen de variante ${idx} a Storage:`, err);
                if (src.length > 180000) v.imagen_url = '';
            }
        }

        if (huboSubida) {
            copia.imagenes = copia.imagenes.filter(Boolean);
        }

        // Reemplazar en la bóveda local el Base64 pesado por la URL pública liviana
        if (huboSubida || huboSubidaVar) {
            try {
                const prodsLocales = leerJson('cat_alogo_productos_v1', []);
                const idxLocal = prodsLocales.findIndex(p => String(p?.id) === String(docId));
                if (idxLocal >= 0) {
                    if (huboSubida) {
                        prodsLocales[idxLocal].imagenes = [...copia.imagenes];
                        prodsLocales[idxLocal].imagen_url = copia.imagenes[0] || '';
                        prodsLocales[idxLocal].imagen = copia.imagenes[0] || '';
                    }
                    if (huboSubidaVar && Array.isArray(prodsLocales[idxLocal].variantesDetalle)) {
                        copia.variantesDetalle.forEach((vNew, vI) => {
                            if (prodsLocales[idxLocal].variantesDetalle[vI] && vNew?.imagen_url) {
                                prodsLocales[idxLocal].variantesDetalle[vI].imagen_url = vNew.imagen_url;
                            }
                        });
                    }
                    escribirLocalSilencioso('cat_alogo_productos_v1', prodsLocales, 'id');
                }
            } catch (err) {
                console.warn('No se pudo actualizar URL liviana en bóveda local:', err);
            }
        }
        return copia;
    }

    async function comprimirDataUrlConfigSiPesada(src, maxSide = 360) {
        if (typeof src !== 'string' || !src.startsWith('data:image/') || src.startsWith('data:image/svg+xml')) return src;
        if (src.length < 90000) return src;
        try {
            const blob = await comprimirDataUrlAWebpBlob(src, maxSide, 0.78);
            return await new Promise((resolve) => {
                const r = new FileReader();
                r.onloadend = () => resolve(typeof r.result === 'string' ? r.result : src);
                r.onerror = () => resolve(src);
                r.readAsDataURL(blob);
            });
        } catch {
            return src.length > 250000 ? '' : src;
        }
    }

    async function prepararPayloadConfigSeguro(docId, rawData) {
        if (!rawData || typeof rawData !== 'object') return rawData;
        const copia = JSON.parse(JSON.stringify(rawData));
        if (docId === 'sistema') {
            if (copia.negocio?.logo) copia.negocio.logo = await comprimirDataUrlConfigSiPesada(copia.negocio.logo, 360);
            if (copia.usuario?.avatar) copia.usuario.avatar = await comprimirDataUrlConfigSiPesada(copia.usuario.avatar, 320);
        } else if (docId === 'pdf_config') {
            if (copia.logoDataUrl) copia.logoDataUrl = await comprimirDataUrlConfigSiPesada(copia.logoDataUrl, 360);
            if (copia.hojaBgImg) copia.hojaBgImg = await comprimirDataUrlConfigSiPesada(copia.hojaBgImg, 700);
            if (copia.cardBgImg) copia.cardBgImg = await comprimirDataUrlConfigSiPesada(copia.cardBgImg, 500);
        } else if (docId === 'pdf_plantillas' && Array.isArray(copia.items)) {
            for (const tpl of copia.items) {
                if (!tpl?.config) continue;
                if (tpl.config.logoDataUrl) tpl.config.logoDataUrl = await comprimirDataUrlConfigSiPesada(tpl.config.logoDataUrl, 360);
                if (tpl.config.hojaBgImg) tpl.config.hojaBgImg = await comprimirDataUrlConfigSiPesada(tpl.config.hojaBgImg, 600);
                if (tpl.config.cardBgImg) tpl.config.cardBgImg = await comprimirDataUrlConfigSiPesada(tpl.config.cardBgImg, 450);
            }
        }
        return copia;
    }

    /* --- 3. LIMPIEZA Y TRADUCCIÓN DE PAYLOADS --- */

    /* --- 3. LIMPIEZA Y TRADUCCIÓN DE PAYLOADS --- */
    function sanitizarParaFirestore(obj) {
        if (obj === null || obj === undefined) return null;
        if (typeof obj === 'number' && !Number.isFinite(obj)) return 0;
        if (typeof obj === 'string' && obj.length > 900000) return '';
        if (Array.isArray(obj)) {
            return obj.map(item => Array.isArray(item) ? JSON.stringify(item) : sanitizarParaFirestore(item));
        }
        if (typeof obj === 'object') {
            const limpio = {};
            Object.entries(obj).forEach(([k, v]) => {
                if (!k || v === undefined || typeof v === 'function') return;
                limpio[k] = sanitizarParaFirestore(v);
            });
            return limpio;
        }
        return obj;
    }

    function normalizarVariantesDetalleSync(rawDetalle, rawNombres, prodBase) {
        const precioBase = (Number(prodBase?.precioOferta) > 0 && Number(prodBase?.precioOferta) < Number(prodBase?.precioNormal ?? prodBase?.precio))
            ? Number(prodBase.precioOferta)
            : (Number(prodBase?.precioNormal ?? prodBase?.precio) || 0);
        const skuBase = String(prodBase?.sku || 'PRD').trim();

        let fuente = [];
        if (Array.isArray(rawDetalle) && rawDetalle.length > 0) {
            fuente = rawDetalle;
        } else if (Array.isArray(rawNombres) && rawNombres.length > 0) {
            fuente = rawNombres.map(n => ({ nombre: n }));
        }

        return fuente
            .filter(v => v && String(v.nombre || '').trim() !== '')
            .map((v, idx) => {
                const nombre = String(v.nombre).trim();
                const sufijo = nombre.toUpperCase().replace(/[^A-Z0-9]/g, '') || String(idx + 1);
                const precio = (v.precio !== undefined && v.precio !== null && !isNaN(Number(v.precio)))
                    ? Math.max(0, Number(v.precio))
                    : precioBase;
                const precioOferta = (v.precioOferta !== undefined && v.precioOferta !== null && !isNaN(Number(v.precioOferta)))
                    ? Math.max(0, Number(v.precioOferta))
                    : 0;
                const precioCosto = (v.precioCosto !== undefined && v.precioCosto !== null && !isNaN(Number(v.precioCosto)))
                    ? Math.max(0, Number(v.precioCosto))
                    : null;
                const precioMayorista = (v.precioMayorista !== undefined && v.precioMayorista !== null && !isNaN(Number(v.precioMayorista)))
                    ? Math.max(0, Number(v.precioMayorista))
                    : 0;
                const stock = Math.max(0, Math.round((Number(v.stock) || 0) * 1000) / 1000);
                const imgVar = typeof v.imagen_url === 'string' ? v.imagen_url.trim() : '';

                return {
                    nombre,
                    sku: String(v.sku || `${skuBase}-${sufijo}`).trim(),
                    stock,
                    precio,
                    precioOferta,
                    precioCosto,
                    precioMayorista,
                    color: String(v.color || COLORES_VARIANTES_SYNC[idx % COLORES_VARIANTES_SYNC.length]),
                    imagen_url: imgVar
                };
            });
    }

    function filtrarUrlsImagenesValidas(arr, fallbackSingle = '') {
        const esValida = (s) => typeof s === 'string' && (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('data:image/')) && !s.startsWith('data:image/svg+xml');
        const lista = Array.isArray(arr) ? arr.filter(esValida) : [];
        if (lista.length === 0 && esValida(fallbackSingle)) {
            lista.push(fallbackSingle);
        }
        return Array.from(new Set(lista));
    }

    function construirPayloadProductoCompat(prod) {
        const { incluirPdf, visiblePdf, enCatalogo, ...prodSinPdf } = prod || {};
        const imagenesLimpias = filtrarUrlsImagenesValidas(prodSinPdf.imagenes, prodSinPdf.imagen_url || prodSinPdf.imagen || '');
        const imgPrincipal = imagenesLimpias[0] || '';
        const enWeb = prodSinPdf.publicarWeb !== undefined
            ? !!prodSinPdf.publicarWeb
            : (prodSinPdf.visibleWeb !== undefined
                ? !!prodSinPdf.visibleWeb
                : (prodSinPdf.visible !== undefined ? !!prodSinPdf.visible : Boolean(prodSinPdf.publicado)));

        const esCombo = Boolean((prodSinPdf.esCombo === true || prodSinPdf.familiaMedicion === 'combo') && Array.isArray(prodSinPdf.comboItems) && prodSinPdf.comboItems.length > 0);
        const comboItemsSync = esCombo
            ? prodSinPdf.comboItems.map(c => ({
                prodId: String(c.prodId || ''),
                varIdx: c.varIdx !== undefined ? c.varIdx : null,
                varSku: String(c.varSku || ''),
                varNombre: String(c.varNombre || ''),
                nombre: String(c.nombre || 'Producto'),
                sku: String(c.sku || ''),
                unidad: String(c.unidad || 'u.'),
                cantidad: Math.max(0.001, Number(c.cantidad) || 1)
            }))
            : [];
        const variantesDetalle = esCombo ? [] : normalizarVariantesDetalleSync(prodSinPdf.variantesDetalle, prodSinPdf.variantes, prodSinPdf);
        const tieneVariantes = variantesDetalle.length > 0;
        const familiaFinal = esCombo
            ? 'combo'
            : (tieneVariantes ? 'variantes' : (prodSinPdf.familiaMedicion || prodSinPdf.familia || 'unidad'));
        const stockFinal = tieneVariantes
            ? Math.round(variantesDetalle.reduce((acc, v) => acc + (Number(v.stock) || 0), 0) * 1000) / 1000
            : Math.max(0, Math.round((Number(prodSinPdf.stock) || 0) * 1000) / 1000);

        const claveProvProd = normalizarNombreProvClave(prodSinPdf.proveedor);
        const provMatch = (claveProvProd && claveProvProd !== 'sin proveedor')
            ? leerJson('cat_alogo_proveedores_v1', []).find(pr => normalizarNombreProvClave(pr?.nombre) === claveProvProd)
            : null;
        const proveedorIdSync = provMatch ? String(provMatch.id) : '';

        return sanitizarParaFirestore({
            ...prodSinPdf,
            proveedor: provMatch ? provMatch.nombre : (prodSinPdf.proveedor || 'Sin proveedor'),
            proveedorId: proveedorIdSync,
            precio: Number(prodSinPdf.precioNormal) || 0,
            precio_costo: Number(prodSinPdf.precioCosto) || 0,
            precioMayorista: Math.max(0, Number(prodSinPdf.precioMayorista) || 0),
            mayoristaMinCant: Math.max(0, Math.round((Number(prodSinPdf.mayoristaMinCant) || 0) * 1000) / 1000),
            mayoristaCombinarVariantes: prodSinPdf.mayoristaCombinarVariantes !== false,
            umbralCritico: (prodSinPdf.umbralCritico !== null && prodSinPdf.umbralCritico !== undefined && prodSinPdf.umbralCritico !== '')
                ? Number(prodSinPdf.umbralCritico)
                : ((prodSinPdf.stockMinimo !== null && prodSinPdf.stockMinimo !== undefined && prodSinPdf.stockMinimo !== '') ? Number(prodSinPdf.stockMinimo) : null),
            stockMinimo: (prodSinPdf.umbralCritico !== null && prodSinPdf.umbralCritico !== undefined && prodSinPdf.umbralCritico !== '')
                ? Number(prodSinPdf.umbralCritico)
                : ((prodSinPdf.stockMinimo !== null && prodSinPdf.stockMinimo !== undefined && prodSinPdf.stockMinimo !== '') ? Number(prodSinPdf.stockMinimo) : null),
            descripcionCorta: prodSinPdf.descripcion || '',
            familia: familiaFinal,
            familiaMedicion: familiaFinal,
            stock: stockFinal,
            esCombo,
            comboItems: comboItemsSync,
            precioSeparado: esCombo ? Math.max(0, Number(prodSinPdf.precioSeparado) || 0) : 0,
            variantes: variantesDetalle.map(v => v.nombre),
            variantesDetalle,
            visible: enWeb,
            visibleWeb: enWeb,
            publicarWeb: enWeb,
            publicado: enWeb,
            imagenes: imagenesLimpias,
            imagen_url: imgPrincipal,
            imagen: imgPrincipal,
            unidadVenta: prodSinPdf.unidadMedida || 'U',
            _deleted: false,
            updatedAtMs: Date.now(),
            updatedBy: 'web_pc',
            deviceId: getPcDeviceId()
        });
    }

    function normalizarProductoRemotoAPc(docId, remoto, localPrev = null) {
        const { incluirPdf: _rInc, visiblePdf: _rVis, enCatalogo: _rEnCat, ...remotoSinPdf } = remoto || {};
        let base = { ...remotoSinPdf, id: String(docId) };

        if (remotoSinPdf.precio !== undefined && remotoSinPdf.precioNormal === undefined && window.ImportadorAppJson?.mapearProductoAppAPc) {
            base = window.ImportadorAppJson.mapearProductoAppAPc({ ...remotoSinPdf, id: docId }, state.uid).producto;
        }

        const esDesdeApp = remotoSinPdf.updatedBy === 'app_android' || (remotoSinPdf.precio !== undefined && remotoSinPdf.precioNormal === undefined);
        const precioNorm = esDesdeApp
            ? (Number(remotoSinPdf.precio ?? remotoSinPdf.precioNormal) || 0)
            : (Number(remotoSinPdf.precioNormal ?? remotoSinPdf.precio) || 0);
        const precioOf = Number(remotoSinPdf.precioOferta) || 0;
        const precioCost = esDesdeApp
            ? (Number(remotoSinPdf.precio_costo ?? remotoSinPdf.precioCosto) || 0)
            : (Number(remotoSinPdf.precioCosto ?? remotoSinPdf.precio_costo) || 0);

        const enWeb = remotoSinPdf.publicarWeb !== undefined
            ? !!remotoSinPdf.publicarWeb
            : (remotoSinPdf.visibleWeb !== undefined
                ? !!remotoSinPdf.visibleWeb
                : (remotoSinPdf.publicado !== undefined ? !!remotoSinPdf.publicado : (remotoSinPdf.visible !== false)));

        const enPdfLocal = localPrev
            ? (localPrev.incluirPdf !== undefined
                ? !!localPrev.incluirPdf
                : (localPrev.visiblePdf !== undefined
                    ? !!localPrev.visiblePdf
                    : (localPrev.enCatalogo !== undefined ? !!localPrev.enCatalogo : true)))
            : false;

        const descVal = esDesdeApp
            ? (remotoSinPdf.descripcionCorta !== undefined ? String(remotoSinPdf.descripcionCorta) : String(remotoSinPdf.descripcion || ''))
            : (remotoSinPdf.descripcion !== undefined ? String(remotoSinPdf.descripcion) : String(remotoSinPdf.descripcionCorta || ''));

        const imgsValidas = filtrarUrlsImagenesValidas(remotoSinPdf.imagenes, remotoSinPdf.imagen_url || remotoSinPdf.imagen || '');
        const imagenesFinal = imgsValidas.length > 0
            ? imgsValidas
            : (Array.isArray(localPrev?.imagenes) ? localPrev.imagenes : (Array.isArray(base.imagenes) ? base.imagenes : []));

        const esCombo = Boolean((remotoSinPdf.esCombo === true || remotoSinPdf.familiaMedicion === 'combo' || remotoSinPdf.familia === 'combo') && Array.isArray(remotoSinPdf.comboItems) && remotoSinPdf.comboItems.length > 0);
        const comboItemsNorm = esCombo
            ? remotoSinPdf.comboItems.map(c => ({
                prodId: String(c.prodId || ''),
                varIdx: c.varIdx !== undefined ? c.varIdx : null,
                varSku: String(c.varSku || ''),
                varNombre: String(c.varNombre || ''),
                nombre: String(c.nombre || 'Producto'),
                sku: String(c.sku || ''),
                unidad: String(c.unidad || 'u.'),
                cantidad: Math.max(0.001, Number(c.cantidad) || 1)
            }))
            : [];
        const variantesDetalle = esCombo
            ? []
            : normalizarVariantesDetalleSync(
                remotoSinPdf.variantesDetalle,
                remotoSinPdf.variantes,
                { sku: remotoSinPdf.sku ?? base.sku, precioNormal: precioNorm, precioOferta: precioOf }
            );
        const tieneVariantes = variantesDetalle.length > 0;
        const familiaFinal = esCombo
            ? 'combo'
            : (tieneVariantes ? 'variantes' : (remotoSinPdf.familiaMedicion || remotoSinPdf.familia || base.familiaMedicion || 'unidad'));
        const stockFinal = tieneVariantes
            ? Math.round(variantesDetalle.reduce((acc, v) => acc + (Number(v.stock) || 0), 0) * 1000) / 1000
            : Math.max(0, Math.round((Number(remotoSinPdf.stock ?? base.stock) || 0) * 1000) / 1000);

        return {
            ...base,
            id: String(docId),
            nombre: String(remotoSinPdf.nombre || base.nombre || 'Producto').trim(),
            sku: String(remotoSinPdf.sku ?? base.sku ?? '').trim(),
            categoria: String(remotoSinPdf.categoria || base.categoria || 'General').trim() || 'General',
            descripcion: descVal,
            familia: familiaFinal,
            familiaMedicion: familiaFinal,
            precioNormal: precioNorm,
            precioOferta: precioOf,
            precioCosto: precioCost,
            precioMayorista: Math.max(0, Number(remotoSinPdf.precioMayorista ?? base.precioMayorista) || 0),
            mayoristaMinCant: Math.max(0, Math.round((Number(remotoSinPdf.mayoristaMinCant ?? base.mayoristaMinCant) || 0) * 1000) / 1000),
            mayoristaCombinarVariantes: remotoSinPdf.mayoristaCombinarVariantes !== undefined
                ? remotoSinPdf.mayoristaCombinarVariantes !== false
                : (localPrev?.mayoristaCombinarVariantes !== false),
            stock: stockFinal,
            umbralCritico: (remotoSinPdf.umbralCritico !== undefined && remotoSinPdf.umbralCritico !== '')
                ? (remotoSinPdf.umbralCritico === null ? null : Number(remotoSinPdf.umbralCritico))
                : (remotoSinPdf.stockMinimo !== undefined && remotoSinPdf.stockMinimo !== '' ? Number(remotoSinPdf.stockMinimo) : (localPrev?.umbralCritico ?? null)),
            stockMinimo: (remotoSinPdf.umbralCritico !== undefined && remotoSinPdf.umbralCritico !== '' && remotoSinPdf.umbralCritico !== null)
                ? Number(remotoSinPdf.umbralCritico)
                : (Number(remotoSinPdf.stockMinimo ?? base.stockMinimo ?? 5) || 5),
            unidadMedida: (() => {
                const rawU = String(remotoSinPdf.unidadMedida || remotoSinPdf.unidadVenta || base.unidadMedida || 'Unidad').trim();
                const low = rawU.toLowerCase();
                if (!rawU || low === 'u' || low === 'u.' || low === 'unidad') return 'Unidad';
                if (low === 'pck' || low === 'pack') return 'Pack';
                if (low === 'doc' || low === 'doc.' || low === 'docena') return 'Docena';
                if (low === 'par') return 'Par';
                if (low === 'kg' || low.includes('kilogramo')) return 'Kilogramo (Kg)';
                if (low === 'g' || low === 'gr' || low.includes('gramo')) return 'Gramo (g)';
                if (low === 'l' || low.includes('litro')) return 'Litro (L)';
                if (low === 'ml' || low.includes('mililitro')) return 'Mililitro (ml)';
                if (low === 'm' || low === 'metro' || low === 'metro (m)') return 'Metro (m)';
                if (low === 'cm' || low.includes('centimetro') || low.includes('centímetro')) return 'Centímetro (cm)';
                if (low === 'm2' || low === 'm²' || low.includes('cuadrado')) return 'Metro Cuadrado (m²)';
                return rawU;
            })(),
            esCombo,
            comboItems: comboItemsNorm,
            precioSeparado: esCombo ? Math.max(0, Number(remotoSinPdf.precioSeparado) || 0) : 0,
            variantes: variantesDetalle.map(v => v.nombre),
            variantesDetalle,
            visible: enWeb,
            visibleWeb: enWeb,
            publicarWeb: enWeb,
            publicado: enWeb,
            incluirPdf: enPdfLocal,
            visiblePdf: enPdfLocal,
            enCatalogo: enPdfLocal,
            imagenes: imagenesFinal,
            imagen_url: imagenesFinal[0] || base.imagen_url || ''
        };
    }

    function construirPayloadClienteCompat(cli) {
        const nombre = String(cli.nombre || cli.nombre_apellido || 'Cliente').trim();
        const domicilio = String(cli.domicilio ?? cli.direccion ?? '').trim();
        const saldo = Math.max(0, Math.round((Number(cli.saldoActual ?? cli.deudaTotal ?? cli.deuda) || 0) * 100) / 100);

        return sanitizarParaFirestore({
            ...cli,
            id: String(cli.id),
            nombre,
            nombre_apellido: nombre,
            telefono: String(cli.telefono || '').trim(),
            domicilio,
            direccion: domicilio,
            notas: String(cli.notas || '').trim(),
            saldoActual: saldo,
            perfilComercial: ['mayorista', 'mixto'].includes(String(cli.perfilComercial || '').toLowerCase())
                ? String(cli.perfilComercial).toLowerCase()
                : 'minorista',
            deudaTotal: saldo,
            deuda: saldo,
            _deleted: false,
            updatedAtMs: Date.now(),
            updatedBy: 'web_pc',
            deviceId: getPcDeviceId()
        });
    }

    function construirPayloadsCobrosClienteCompat(cli) {
        const movs = Array.isArray(cli?.movimientos) ? cli.movimientos : [];
        if (movs.length === 0) return [];
        const myDeviceId = getPcDeviceId();
        const nombreCli = String(cli.nombre || cli.nombre_apellido || 'Cliente').trim();

        return movs
            .filter((m) => {
                if (!m || m.tipo !== 'credito') return false;
                if ((Number(m.monto) || 0) <= 0) return false;
                const mId = String(m.id || '');
                if (mId.startsWith('cobro_') || mId.startsWith('mov-app-')) return false;
                return true;
            })
            .map((m) => {
                const monto = Math.max(0, Math.round((Number(m.monto) || 0) * 100) / 100);
                const medio = normalizarMedioPagoSync(m.medio || 'Efectivo');
                const fecha = m.fecha || new Date().toISOString();
                const cajaId = obtenerTurnoActivoIdParaFecha(fecha);
                const docId = `cobro_pc_${cli.id}_${m.id}`;
                const concepto = `Cobro Cta. Cte.: ${nombreCli} • ${m.concepto || 'Abono ' + medio}`;

                return {
                    docId,
                    data: sanitizarParaFirestore({
                        id: docId,
                        cajaId,
                        turnoId: cajaId,
                        tipo: 'ingreso',
                        tipoApp: 'ingreso_cobro_deuda',
                        esCobroDeuda: true,
                        monto,
                        montoTotal: monto,
                        medio,
                        metodoPago: medio,
                        categoria: 'Cobro Cuenta Corriente',
                        concepto,
                        nota: concepto,
                        fecha,
                        estadoPago: 'Completado',
                        clienteId: String(cli.id),
                        clienteNombre: nombreCli,
                        origen: 'pc',
                        _deleted: false,
                        updatedAtMs: Date.now(),
                        updatedBy: 'web_pc',
                        deviceId: myDeviceId
                    })
                };
            });
    }

    function deduplicarMovimientosClienteSync(movsRaw) {
        if (!Array.isArray(movsRaw) || movsRaw.length <= 1) return Array.isArray(movsRaw) ? movsRaw : [];
        const porId = new Map();
        movsRaw.forEach((m) => {
            if (!m || typeof m !== 'object') return;
            const key = String(m.id || `${m.fecha}_${m.tipo}_${m.monto}`);
            if (!porId.has(key)) porId.set(key, m);
        });

        const lista = Array.from(porId.values());
        const cobrosApp = lista.filter(m =>
            m.tipo === 'credito' &&
            String(m.id || '').startsWith('cobro_') &&
            !String(m.id || '').startsWith('cobro_pc_')
        );

        const filtrados = lista.filter((m) => {
            if (m.tipo !== 'credito') return true;
            const idStr = String(m.id || '');
            if (idStr.startsWith('cobro_')) return true;

            const montoM = Number(m.monto) || 0;
            const tsM = new Date(m.fecha || 0).getTime() || 0;
            const medioM = m.medio ? normalizarMedioPagoSync(m.medio) : '';

            // Si ya existe el mismo cobro inyectado desde finanzas_gastos (cobro_*), descartar el duplicado
            const duplicadoDeCobroApp = cobrosApp.some((c) => {
                const mismoMonto = Math.abs((Number(c.monto) || 0) - montoM) < 0.05;
                if (!mismoMonto) return false;
                const tsC = new Date(c.fecha || 0).getTime() || 0;
                const diffMs = Math.abs(tsC - tsM);
                // Si el monto es idéntico y la diferencia es menor a 15 s, siempre es el mismo cobro espejo
                if (diffMs < 15000) return true;
                const medioC = normalizarMedioPagoSync(c.medio || 'Efectivo');
                const mismoMedio = !medioM || medioM === medioC;
                return mismoMedio && diffMs < 180000;
            });
            return !duplicadoDeCobroApp;
        });

        return filtrados.sort(
            (a, b) => (new Date(b.fecha || 0).getTime() || 0) - (new Date(a.fecha || 0).getTime() || 0)
        );
    }

    function normalizarClienteRemotoAPc(docId, remoto, localPrev = null) {
        const esDesdeApp = remoto.updatedBy === 'app_android';
        const nombre = String(remoto.nombre || remoto.nombre_apellido || localPrev?.nombre || 'Cliente').trim();
        const domicilio = esDesdeApp
            ? String(remoto.direccion ?? remoto.domicilio ?? localPrev?.domicilio ?? '').trim()
            : String(remoto.domicilio ?? remoto.direccion ?? localPrev?.domicilio ?? '').trim();

        const saldoNuevo = esDesdeApp
            ? Math.max(0, Math.round((Number(remoto.deudaTotal ?? remoto.saldoActual ?? remoto.deuda) || 0) * 100) / 100)
            : Math.max(0, Math.round((Number(remoto.saldoActual ?? remoto.deudaTotal ?? remoto.deuda) || 0) * 100) / 100);

        const movsMap = new Map();
        const agregarMov = (m) => {
            if (!m || typeof m !== 'object') return;
            const key = String(m.id || `${m.fecha}_${m.tipo}_${m.monto}`);
            if (!movsMap.has(key)) movsMap.set(key, m);
        };
        (Array.isArray(localPrev?.movimientos) ? localPrev.movimientos : []).forEach(agregarMov);
        (Array.isArray(remoto.movimientos) ? remoto.movimientos : []).forEach(agregarMov);

        const movs = deduplicarMovimientosClienteSync(Array.from(movsMap.values()));

        return {
            ...(localPrev || {}),
            ...remoto,
            id: String(docId),
            cuenta: remoto.cuenta || localPrev?.cuenta || `AC${String(docId).slice(-3).padStart(3, '0')}`,
            nombre,
            dni: remoto.dni ?? localPrev?.dni ?? '',
            telefono: String(remoto.telefono ?? localPrev?.telefono ?? '').trim(),
            domicilio,
            direccion: domicilio,
            notas: String(remoto.notas ?? localPrev?.notas ?? '').trim(),
            vip: remoto.vip !== undefined ? !!remoto.vip : !!localPrev?.vip,
            cupoMaximo: remoto.cupoMaximo !== undefined ? (Number(remoto.cupoMaximo) || 0) : (localPrev?.cupoMaximo ?? 20000),
            perfilComercial: remoto.perfilComercial !== undefined
                ? (['mayorista', 'mixto'].includes(String(remoto.perfilComercial || '').toLowerCase()) ? String(remoto.perfilComercial).toLowerCase() : 'minorista')
                : (localPrev?.perfilComercial || 'minorista'),
            bloqueadoPos: remoto.bloqueadoPos !== undefined ? !!remoto.bloqueadoPos : !!localPrev?.bloqueadoPos,
            saldoActual: saldoNuevo,
            deudaTotal: saldoNuevo,
            movimientos: movs
        };
    }

    function normalizarNombreProvClave(str) {
        return String(str || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }

    function esProveedorDemoSinUso(prov) {
        if (!prov) return false;
        const idsDemo = new Set(['prov-1', 'prov-2', 'prov-3']);
        if (!idsDemo.has(String(prov.id))) return false;
        const claveNom = normalizarNombreProvClave(prov.nombre);
        const prods = leerJson('cat_alogo_productos_v1', []);
        const tieneEnInv = Array.isArray(prods) && prods.some(p => p && normalizarNombreProvClave(p.proveedor) === claveNom);
        const tieneIds = Array.isArray(prov.productosIds) && prov.productosIds.length > 0;
        return !tieneEnInv && !tieneIds;
    }

    function construirPayloadProveedorCompat(prov) {
        const nombre = String(prov.nombre || 'Proveedor').trim();
        const claveNom = normalizarNombreProvClave(nombre);
        const whatsapp = String(prov.whatsapp ?? prov.telefono ?? '').trim();
        const rubro = String(prov.rubro ?? prov.rubros ?? 'General').trim();

        const prods = leerJson('cat_alogo_productos_v1', []);
        const idsDesdeInv = Array.isArray(prods)
            ? prods.filter(p => p && normalizarNombreProvClave(p.proveedor) === claveNom).map(p => String(p.id))
            : [];
        const productosIds = Array.from(new Set(idsDesdeInv));

        return sanitizarParaFirestore({
            ...prov,
            id: String(prov.id),
            nombre,
            whatsapp,
            telefono: whatsapp,
            rubro,
            rubros: rubro,
            entrega: prov.entrega || 'Programado',
            alias: String(prov.alias || '').trim(),
            notas: String(prov.notas || '').trim(),
            tiposProductos: String(prov.tiposProductos || '').trim(),
            productosIds,
            _deleted: false,
            updatedAtMs: Date.now(),
            updatedBy: 'web_pc',
            deviceId: getPcDeviceId()
        });
    }

    function normalizarProveedorRemotoAPc(docId, remoto, localPrev = null) {
        const esDesdeApp = remoto.updatedBy === 'app_android';
        const nombre = String(remoto.nombre || localPrev?.nombre || 'Proveedor').trim();
        const whatsapp = esDesdeApp
            ? String(remoto.telefono || remoto.whatsapp || localPrev?.whatsapp || '').trim()
            : String(remoto.whatsapp || remoto.telefono || localPrev?.whatsapp || '').trim();
        const rubro = esDesdeApp
            ? String(remoto.rubros || remoto.rubro || localPrev?.rubro || 'General').trim()
            : String(remoto.rubro || remoto.rubros || localPrev?.rubro || 'General').trim();

        const claveNomAct = normalizarNombreProvClave(nombre);
        const claveNomPrev = normalizarNombreProvClave(localPrev?.nombre || nombre);

        if (esDesdeApp && Array.isArray(remoto.productosIds)) {
            const setIds = new Set(remoto.productosIds.map(String));
            const prods = leerJson('cat_alogo_productos_v1', []);
            let cambioInv = false;
            prods.forEach(p => {
                if (!p) return;
                const pid = String(p.id);
                const claveProdProv = normalizarNombreProvClave(p.proveedor);
                const eraDeEste = claveProdProv === claveNomAct || claveProdProv === claveNomPrev;

                if (setIds.has(pid) && claveProdProv !== claveNomAct) {
                    p.proveedor = nombre;
                    cambioInv = true;
                } else if (!setIds.has(pid) && eraDeEste) {
                    p.proveedor = 'Sin proveedor';
                    cambioInv = true;
                }
            });
            if (cambioInv) {
                escribirLocalSilencioso('cat_alogo_productos_v1', prods, 'id');
            }
        }

        const mergedIds = Array.isArray(remoto.productosIds)
            ? Array.from(new Set(remoto.productosIds.map(String)))
            : (Array.isArray(localPrev?.productosIds) ? Array.from(new Set(localPrev.productosIds.map(String))) : []);

        return {
            ...(localPrev || {}),
            ...remoto,
            id: String(docId),
            nombre,
            rubro: rubro || 'General',
            rubros: rubro || 'General',
            whatsapp,
            telefono: whatsapp,
            entrega: remoto.entrega || localPrev?.entrega || 'Programado',
            alias: remoto.alias ?? localPrev?.alias ?? '',
            notas: remoto.notas ?? localPrev?.notas ?? '',
            tiposProductos: remoto.tiposProductos ?? localPrev?.tiposProductos ?? '',
            productosIds: mergedIds
        };
    }

    /* --- 3B. TRADUCTOR DE PEDIDOS A PROVEEDORES (FASE 2: EN TRÁNSITO ↔ RECEPCIÓN) --- */
    function construirPayloadPedidoCompat(ped) {
        const esRecibido = String(ped.estado || '').toLowerCase().includes('recib');
        const id = String(ped.id || ped.idPedido || `ped-${Date.now()}`);
        const codigo = String(ped.codigo || ped.codigoOrden || `OC-${id.slice(-4)}`);
        const itemsPc = Array.isArray(ped.items) ? ped.items : [];

        const productosSolicitados = itemsPc.map(it => ({
            idProducto: String(it.prodId || it.idProducto || it.id || ''),
            varIdx: it.varIdx !== undefined ? it.varIdx : null,
            varNombre: String(it.varNombre || ''),
            varSku: String(it.varSku || ''),
            nombre: String(it.nombre || 'Producto').trim(),
            cantidad: Number(it.cantidadPedida ?? it.cantidad) || 0,
            unidad: String(it.unidadMedida || it.unidad || 'U')
        })).filter(it => it.cantidad > 0);

        return sanitizarParaFirestore({
            ...ped,
            id,
            idPedido: id,
            codigo,
            codigoOrden: codigo,
            fecha: ped.fechaCreacion || ped.fecha || new Date().toISOString(),
            fechaCreacion: ped.fechaCreacion || ped.fecha || new Date().toISOString(),
            fechaRecepcion: esRecibido ? (ped.fechaRecepcion || new Date().toISOString()) : null,
            proveedorId: ped.proveedorId || ped.idProveedor || null,
            idProveedor: ped.proveedorId || ped.idProveedor || null,
            proveedorNombre: String(ped.proveedorNombre || ped.nombreProveedor || 'Proveedor').trim(),
            nombreProveedor: String(ped.proveedorNombre || ped.nombreProveedor || 'Proveedor').trim(),
            estado: esRecibido ? 'Recibido' : 'Pendiente',
            estadoPc: esRecibido ? 'recibido' : 'en_espera',
            productosSolicitados,
            items: itemsPc,
            mensaje: String(ped.mensaje || ped.mensajeTexto || ''),
            mensajeTexto: String(ped.mensaje || ped.mensajeTexto || ''),
            _deleted: false,
            updatedAtMs: Date.now(),
            updatedBy: 'web_pc',
            deviceId: getPcDeviceId()
        });
    }

    function construirPagoInfoDesdeCxp(cxp) {
        if (!cxp) return null;
        return {
            cuentaPagarId: cxp.id,
            subtotalMercaderia: Number(cxp.costoMercaderia ?? cxp.subtotalMercaderia ?? cxp.totalGeneral) || 0,
            costoEnvio: Number(cxp.costoEnvio) || 0,
            totalGeneral: Number(cxp.totalGeneral) || 0,
            modalidadPago: (Number(cxp.deudaPendiente) || 0) > 0 ? 'dividido' : 'unico',
            montoEntregado: Number(cxp.montoEntregado) || 0,
            deudaPendiente: Number(cxp.deudaPendiente) || 0,
            medioPago: normalizarMedioPagoSync(cxp.medioPago || cxp.metodoPago || 'Efectivo'),
            comprobante: cxp.comprobante || '',
            notas: cxp.notas || 'Liquidado desde App Móvil',
            fechaPago: cxp.fecha || new Date().toISOString()
        };
    }

    function buscarCxpAsociadaAPedido(pedido) {
        const cuentas = leerJson('cat_alogo_cuentas_pagar_v1', []);
        if (!Array.isArray(cuentas) || cuentas.length === 0) return null;

        const porId = cuentas.find(c => c && c.pedidoId && String(c.pedidoId) === String(pedido.id));
        if (porId) return porId;

        const claveProv = normalizarNombreProvClave(pedido.proveedorNombre);
        const tsRef = new Date(pedido.fechaRecepcion || pedido.updatedAtMs || pedido.fechaCreacion || 0).getTime();
        if (!claveProv || isNaN(tsRef)) return null;

        return cuentas.find(c => {
            if (!c) return false;
            if (normalizarNombreProvClave(c.proveedorNombre) !== claveProv) return false;
            const tsCxp = new Date(c.fecha || 0).getTime();
            return !isNaN(tsCxp) && Math.abs(tsCxp - tsRef) < 900000;
        }) || null;
    }

    function vincularCxpConPedidoLocalSiAplica(cxp) {
        if (!cxp) return;
        const pedidos = leerJson('cat_alogo_pedidos_v1', []);
        if (!Array.isArray(pedidos) || pedidos.length === 0) return;

        const claveProv = normalizarNombreProvClave(cxp.proveedorNombre);
        const tsCxp = new Date(cxp.fecha || 0).getTime();
        let modificado = false;

        pedidos.forEach(p => {
            if (!p || p.estado !== 'recibido') return;
            const yaVinculado = p.pagoInfo && String(p.pagoInfo.cuentaPagarId || '') === String(cxp.id);
            const coincidePorId = cxp.pedidoId && String(cxp.pedidoId) === String(p.id);
            const tsRec = new Date(p.fechaRecepcion || p.updatedAtMs || p.fechaCreacion || 0).getTime();
            const coincidePorProvYFecha = !p.pagoInfo && claveProv && normalizarNombreProvClave(p.proveedorNombre) === claveProv && !isNaN(tsCxp) && !isNaN(tsRec) && Math.abs(tsCxp - tsRec) < 900000;

            if (yaVinculado || coincidePorId || coincidePorProvYFecha) {
                p.pagoInfo = construirPagoInfoDesdeCxp(cxp);
                p.totalFinal = Number(cxp.costoMercaderia ?? cxp.totalGeneral) || p.totalFinal || p.totalEstimado;
                modificado = true;
            }
        });

        if (modificado) {
            escribirLocalSilencioso('cat_alogo_pedidos_v1', pedidos, 'id');
        }
    }

    function normalizarPedidoRemotoAPc(docId, remoto, localPrev = null) {
        const estRaw = String(remoto.estadoPc || remoto.estado || 'en_espera').toLowerCase().trim();
        const remotoRecibido = estRaw.includes('recib') || estRaw.includes('complet');
        const localRecibido = localPrev && String(localPrev.estado || '').toLowerCase().includes('recib');
        const estadoFinal = (localRecibido || remotoRecibido) ? 'recibido' : 'en_espera';

        const provNombre = String(remoto.proveedorNombre || remoto.nombreProveedor || localPrev?.proveedorNombre || 'Proveedor').trim();
        const proveedores = leerJson('cat_alogo_proveedores_v1', []);
        const provLocal = Array.isArray(proveedores)
            ? proveedores.find(pr =>
                (remoto.proveedorId && String(pr.id) === String(remoto.proveedorId)) ||
                normalizarNombreProvClave(pr.nombre) === normalizarNombreProvClave(provNombre)
            )
            : null;

        const productosInv = leerJson('cat_alogo_productos_v1', []);
        const fuenteItems = (Array.isArray(remoto.items) && remoto.items.length > 0)
            ? remoto.items
            : (Array.isArray(remoto.productosSolicitados) ? remoto.productosSolicitados : (localPrev?.items || []));

        const itemsNorm = fuenteItems.map(it => {
            const prodId = String(it.prodId || it.productoId || it.idProducto || it.id || '');
            const prodInv = Array.isArray(productosInv)
                ? productosInv.find(p => (prodId && String(p.id) === prodId) || normalizarNombreProvClave(p.nombre) === normalizarNombreProvClave(it.nombre))
                : null;
            const cantPed = Number(it.cantidadPedida ?? it.cantidad) || 0;
            const cantRec = Number(it.cantidadRecibida ?? cantPed) || 0;
            const costo = Number(it.costoUnitario ?? it.costoUnit) || (Number(prodInv?.precioCosto) || 0);

            return {
                prodId: prodInv ? String(prodInv.id) : prodId,
                varIdx: it.varIdx ?? null,
                varNombre: String(it.varNombre || ''),
                varSku: String(it.varSku || ''),
                nombre: String(it.nombre || prodInv?.nombre || 'Producto').trim(),
                sku: String(it.sku || it.varSku || prodInv?.sku || '').trim(),
                unidadMedida: String(it.unidadMedida || it.unidad || prodInv?.unidadMedida || 'Unidad').trim(),
                familiaMedicion: String(it.familiaMedicion || prodInv?.familiaMedicion || 'unidad').trim(),
                cantidadPedida: cantPed,
                cantidadRecibida: cantRec,
                costoUnitario: costo
            };
        }).filter(it => it.cantidadPedida > 0 || it.cantidadRecibida > 0);

        const totalCalc = Math.round(itemsNorm.reduce((acc, it) => acc + ((it.cantidadRecibida || it.cantidadPedida) * (Number(it.costoUnitario) || 0)), 0) * 100) / 100;

        const pedidoBase = {
            ...(localPrev || {}),
            ...remoto,
            id: String(docId),
            codigo: String(remoto.codigo || remoto.codigoOrden || localPrev?.codigo || `APP-${String(docId).slice(-4)}`),
            fechaCreacion: remoto.fechaCreacion || remoto.fecha || localPrev?.fechaCreacion || new Date().toISOString(),
            fechaRecepcion: estadoFinal === 'recibido'
                ? (remoto.fechaRecepcion || localPrev?.fechaRecepcion || new Date(Number(remoto.updatedAtMs) || Date.now()).toISOString())
                : null,
            proveedorId: remoto.proveedorId || remoto.idProveedor || provLocal?.id || localPrev?.proveedorId || null,
            proveedorNombre: provNombre,
            proveedorWhatsapp: remoto.proveedorWhatsapp || provLocal?.whatsapp || localPrev?.proveedorWhatsapp || '',
            proveedorAlias: remoto.proveedorAlias || provLocal?.alias || localPrev?.proveedorAlias || '',
            estado: estadoFinal,
            canal: remoto.canal || localPrev?.canal || (remoto.updatedBy === 'app_android' ? 'app' : 'manual'),
            nota: String(remoto.nota ?? localPrev?.nota ?? '').trim(),
            mensaje: String(remoto.mensaje ?? remoto.mensajeTexto ?? localPrev?.mensaje ?? '').trim(),
            totalEstimado: Number(remoto.totalEstimado) || totalCalc,
            totalFinal: estadoFinal === 'recibido' ? (Number(remoto.totalFinal) || totalCalc) : (localPrev?.totalFinal ?? null),
            items: itemsNorm,
            pagoInfo: remoto.pagoInfo || localPrev?.pagoInfo || null
        };

        if (estadoFinal === 'recibido' && !pedidoBase.pagoInfo) {
            const cxpMatch = buscarCxpAsociadaAPedido(pedidoBase);
            if (cxpMatch) {
                pedidoBase.pagoInfo = construirPagoInfoDesdeCxp(cxpMatch);
                pedidoBase.totalFinal = Number(cxpMatch.costoMercaderia ?? cxpMatch.totalGeneral) || pedidoBase.totalFinal;
            }
        }

        return pedidoBase;
    }

    function construirPayloadVentaCompat(v) {
        const total = Math.max(0, Math.round((Number(v.total) || 0) * 100) / 100);
        const pagos = (Array.isArray(v.pagos) ? v.pagos : []).map(p => ({
            ...p,
            medio: normalizarMedioPagoSync(p.medio || p.metodo || 'Efectivo')
        }));
        const montoFiado = Math.round(
            pagos
                .filter(p => String(p.medio || '').toLowerCase().includes('corriente') || String(p.medio || '').toLowerCase().includes('fiado'))
                .reduce((a, p) => a + (Number(p.monto) || 0), 0) * 100
        ) / 100;
        const montoPagado = Math.max(0, Math.round((total - montoFiado) * 100) / 100);
        const esAnulada = v.estado === 'anulada';
        const estadoPago = esAnulada
            ? 'Anulado'
            : (montoFiado > 0 ? (montoPagado <= 0 ? 'Pendiente' : 'Parcial') : 'Completado');

        const medioPrincipal = pagos.length > 1
            ? 'Pago Mixto'
            : normalizarMedioPagoSync(pagos[0]?.medio || 'Efectivo');
        const esWeb = v.canal === 'web' || v.origen === 'web' || !!v.esPedidoWeb;

        return sanitizarParaFirestore({
            ...v,
            id: String(v.id),
            tipo: 'ingreso_venta',
            esPedidoWeb: esWeb,
            monto: montoPagado,
            montoPagado,
            montoTotal: total,
            total,
            deudaGenerada: montoFiado,
            metodoPago: medioPrincipal,
            pagos,
            desglosePagos: pagos.length > 1
                ? pagos.map(p => ({
                    metodo: normalizarMedioPagoSync(p.medio || 'Efectivo'),
                    medio: normalizarMedioPagoSync(p.medio || 'Efectivo'),
                    monto: Number(p.monto) || 0,
                    ...(parseInt(p.cuotas, 10) > 1 ? { cuotas: parseInt(p.cuotas, 10), montoCuota: Number(p.montoCuota) || 0 } : {}),
                    ...(p.tarjetaMarca ? { tarjetaMarca: String(p.tarjetaMarca) } : {}),
                    ...(p.cuponRef ? { cuponRef: String(p.cuponRef) } : {})
                }))
                : null,
            cajaId: v.turnoId || obtenerTurnoActivoIdParaFecha(v.fecha),
            concepto: `Ticket ${v.numeroTicket || ''} • ${v.clienteNombre || 'Consumidor Final'}`.trim(),
            estadoPago,
            canal: esWeb ? 'web' : (v.canal || 'pos'),
            origen: esWeb ? 'web' : (v.origen || 'pc'),
            _deleted: false,
            updatedAtMs: Date.now(),
            updatedBy: 'web_pc',
            deviceId: getPcDeviceId()
        });
    }

    function normalizarVentaRemotaAPc(docId, remoto) {
        const total = Math.max(0, Math.round((Number(remoto.total ?? remoto.montoTotal ?? remoto.monto) || 0) * 100) / 100);
        const medio = normalizarMedioPagoSync(remoto.metodoPago || remoto.pagos?.[0]?.medio || 'Efectivo');
        const anulada = remoto.estado === 'anulada' || remoto.estadoPago === 'Anulado';
        const esWeb = remoto.canal === 'web' || remoto.origen === 'web' || !!remoto.esPedidoWeb;

        const mapearPagoRemotoPc = (p) => {
            const out = {
                medio: normalizarMedioPagoSync(p.medio || p.metodo || 'Efectivo'),
                monto: Number(p.monto) || 0
            };
            const c = parseInt(p.cuotas, 10);
            if (c > 1) {
                out.cuotas = c;
                out.montoCuota = Number(p.montoCuota) > 0
                    ? Number(p.montoCuota)
                    : Math.round((out.monto / c) * 100) / 100;
            }
            if (p.recargoCuotasPct !== undefined) out.recargoCuotasPct = Number(p.recargoCuotasPct) || 0;
            if (p.tarjetaMarca) out.tarjetaMarca = String(p.tarjetaMarca).trim();
            if (p.cuponRef) out.cuponRef = String(p.cuponRef).trim();
            if (p.referencia) out.referencia = String(p.referencia).trim();
            return out;
        };

        let pagos = [];
        if (Array.isArray(remoto.pagos) && remoto.pagos.length > 0) {
            pagos = remoto.pagos.map(mapearPagoRemotoPc);
        } else if (Array.isArray(remoto.desglosePagos) && remoto.desglosePagos.length > 0) {
            pagos = remoto.desglosePagos.map(mapearPagoRemotoPc);
        } else if (Number(remoto.deudaGenerada) > 0) {
            const deuda = Math.min(total, Math.round(Number(remoto.deudaGenerada) * 100) / 100);
            const pagado = Math.max(0, Math.round((total - deuda) * 100) / 100);
            if (pagado > 0) pagos.push({ medio: medio === 'Pago Mixto' ? 'Efectivo' : medio, monto: pagado });
            pagos.push({ medio: 'Cuenta Corriente', monto: deuda });
        } else {
            pagos = [{ medio, monto: total }];
        }

        return {
            ...remoto,
            id: String(docId),
            numeroTicket: remoto.numeroTicket || `${esWeb ? 'WEB' : 'APP'}-${String(docId).slice(-4)}`,
            fecha: remoto.fecha || new Date().toISOString(),
            turnoId: remoto.turnoId || remoto.cajaId || null,
            operador: remoto.operador || remoto.cajero || 'App Móvil',
            clienteId: remoto.clienteId || null,
            clienteNombre: remoto.clienteNombre || 'Consumidor Final',
            items: Array.isArray(remoto.items) ? remoto.items : (Array.isArray(remoto.detalleProductos) ? remoto.detalleProductos : []),
            subtotal: Number(remoto.subtotal) || total,
            descuentoPct: Number(remoto.descuentoPct) || 0,
            descuentoMonto: Number(remoto.descuentoMonto) || 0,
            recargoPct: Number(remoto.recargoPct) || 0,
            recargoMonto: Number(remoto.recargoMonto) || 0,
            total,
            costoTotal: Number(remoto.costoTotal) || 0,
            pagos,
            estado: anulada ? 'anulada' : 'completada',
            canal: esWeb ? 'web' : (remoto.canal || (remoto.updatedBy === 'app_android' ? 'app' : 'pos')),
            origen: esWeb ? 'web' : (remoto.origen || (remoto.updatedBy === 'app_android' ? 'app' : 'pc'))
        };
    }

    function construirPayloadMovFinCompat(mov) {
        const esIng = mov.tipo === 'ingreso';
        const medio = normalizarMedioPagoSync(mov.medio || 'Efectivo');
        const monto = Math.max(0, Math.round((Number(mov.monto) || 0) * 100) / 100);
        const cajaId = mov.cajaId || mov.turnoId || obtenerTurnoActivoIdParaFecha(mov.fecha);
        const concepto = String(mov.concepto || mov.categoria || 'Movimiento PC').trim();

        return sanitizarParaFirestore({
            ...mov,
            id: String(mov.id),
            cajaId,
            turnoId: cajaId,
            tipo: esIng ? 'ingreso' : 'gasto',
            tipoApp: esIng ? 'ingreso_manual' : 'gasto_operativo',
            monto,
            montoTotal: monto,
            medio,
            metodoPago: medio,
            categoria: String(mov.categoria || (esIng ? 'Otros Ingresos' : 'Otros Gastos Operativos')).trim(),
            concepto,
            nota: concepto,
            fecha: mov.fecha || new Date().toISOString(),
            estadoPago: 'Completado',
            origen: mov.origen || 'pc',
            _deleted: false,
            updatedAtMs: Date.now(),
            updatedBy: 'web_pc',
            deviceId: getPcDeviceId()
        });
    }

    function normalizarMovFinRemotoAPc(docId, remoto) {
        const esIng = String(remoto.tipo || '').toLowerCase().startsWith('ingreso');
        return {
            id: String(docId),
            tipo: esIng ? 'ingreso' : 'gasto',
            monto: Math.max(0, Math.round((Number(remoto.monto ?? remoto.montoTotal) || 0) * 100) / 100),
            medio: normalizarMedioPagoSync(remoto.medio || remoto.metodoPago || 'Efectivo'),
            categoria: String(remoto.categoria || (esIng ? 'Otros Ingresos' : 'Otros Gastos Operativos')).trim(),
            concepto: String(remoto.concepto || remoto.nota || remoto.categoria || 'Movimiento App').trim(),
            fecha: remoto.fecha || new Date().toISOString(),
            cajaId: remoto.cajaId || remoto.turnoId || null,
            origen: remoto.origen || (remoto.updatedBy === 'app_android' ? 'app' : 'pc')
        };
    }

    function separarPagosCxpCompat(cxp) {
        const pagosArr = Array.isArray(cxp.pagos) ? cxp.pagos : [];
        if (pagosArr.length === 0) {
            return { pagoInicial: null, adelantos: [] };
        }
        const primero = pagosArr[0];
        const tsOrden = new Date(cxp.fecha || 0).getTime() || 0;
        const tsPrimero = new Date(primero.fecha || cxp.fecha || 0).getTime() || 0;
        const notaLow = String(primero.nota || '').toLowerCase();
        const esInicial = Math.abs(tsPrimero - tsOrden) < 300000 || notaLow.includes('recepción') || notaLow.includes('inicial');

        return esInicial
            ? { pagoInicial: primero, adelantos: pagosArr.slice(1) }
            : { pagoInicial: null, adelantos: pagosArr };
    }

    function construirPayloadCxpCompat(cxp) {
        const total = Math.max(0, Math.round((Number(cxp.totalGeneral) || 0) * 100) / 100);
        const deuda = Math.max(0, Math.round((Number(cxp.deudaPendiente) || 0) * 100) / 100);
        const entregadoTotal = Math.max(0, Math.round((Number(cxp.montoEntregado ?? (total - deuda)) || 0) * 100) / 100);
        const costoEnvio = Math.max(0, Math.round((Number(cxp.costoEnvio) || 0) * 100) / 100);
        const costoMercaderia = cxp.costoMercaderia !== undefined
            ? Math.max(0, Math.round((Number(cxp.costoMercaderia) || 0) * 100) / 100)
            : Math.max(0, Math.round((total - costoEnvio) * 100) / 100);
        const saldado = deuda <= 0 || cxp.estado === 'pagado';

        const { pagoInicial, adelantos } = separarPagosCxpCompat(cxp);
        const montoInicial = pagoInicial
            ? Math.max(0, Math.round((Number(pagoInicial.monto) || 0) * 100) / 100)
            : (adelantos.length > 0 ? 0 : entregadoTotal);
        const medioInicial = normalizarMedioPagoSync(pagoInicial?.medio || cxp.medioPago || 'Efectivo');
        const cajaId = cxp.cajaId || cxp.turnoId || obtenerTurnoActivoIdParaFecha(cxp.fecha);

        return sanitizarParaFirestore({
            ...cxp,
            id: String(cxp.id),
            cajaId,
            turnoId: cajaId,
            tipo: 'pago_proveedor',
            costoMercaderia,
            costoEnvio,
            totalGeneral: total,
            totalLiquidacion: total,
            montoTotal: total,
            montoEntregado: entregadoTotal,
            montoPagado: montoInicial,
            adelanto: montoInicial,
            monto: montoInicial,
            deudaPendiente: saldado ? 0 : deuda,
            deuda: saldado ? 0 : deuda,
            saldado,
            estado: saldado ? 'pagado' : 'pendiente',
            estadoPago: saldado ? 'Pagado' : (entregadoTotal > 0 ? 'Parcial' : 'Pendiente'),
            estadoLiquidacion: saldado ? 'pagado' : (entregadoTotal > 0 ? 'parcial' : 'pendiente'),
            medioPago: medioInicial,
            metodoPago: medioInicial,
            origen: cxp.origen || 'pc',
            _deleted: false,
            updatedAtMs: Date.now(),
            updatedBy: 'web_pc',
            deviceId: getPcDeviceId()
        });
    }

    function construirPayloadsAdelantosCxpCompat(cxp) {
        const { adelantos } = separarPagosCxpCompat(cxp);
        if (adelantos.length === 0) return [];
        const myDeviceId = getPcDeviceId();

        return adelantos.map((pg, idx) => {
            const monto = Math.max(0, Math.round((Number(pg.monto) || 0) * 100) / 100);
            if (monto <= 0) return null;
            const docId = String(pg.id || `${cxp.id}_pg_${idx + 1}`);
            const medio = normalizarMedioPagoSync(pg.medio || cxp.medioPago || 'Efectivo');
            const fecha = pg.fecha || new Date().toISOString();
            const cajaId = obtenerTurnoActivoIdParaFecha(fecha) || cxp.cajaId || cxp.turnoId || null;
            const prov = String(cxp.proveedorNombre || 'Proveedor').trim();
            const cod = cxp.codigoOrden ? ` (${cxp.codigoOrden})` : '';

            return {
                docId,
                data: sanitizarParaFirestore({
                    id: docId,
                    tipo: 'pago_deuda_proveedor',
                    esPagoDeudaProveedor: true,
                    transaccionReferencia: String(cxp.id),
                    proveedorNombre: prov,
                    codigoOrden: cxp.codigoOrden || '',
                    concepto: `Abono Deuda: ${prov}${cod}`,
                    nota: String(pg.nota || 'Adelanto a proveedor'),
                    monto,
                    montoPagado: monto,
                    montoTotal: monto,
                    deuda: 0,
                    saldado: true,
                    estadoPago: 'Pagado',
                    medio,
                    metodoPago: medio,
                    fecha,
                    cajaId,
                    turnoId: cajaId,
                    origen: 'pc',
                    _deleted: false,
                    updatedAtMs: Date.now(),
                    updatedBy: 'web_pc',
                    deviceId: myDeviceId
                })
            };
        }).filter(Boolean);
    }

    function normalizarCxpRemotoAPc(docId, remoto, localPrev = null) {
        const total = Math.max(0, Math.round((Number(remoto.totalGeneral ?? remoto.totalLiquidacion ?? remoto.montoTotal ?? localPrev?.totalGeneral) || 0) * 100) / 100);
        const saldado = remoto.saldado === true || remoto.estado === 'pagado' || (remoto.deudaPendiente !== undefined && Number(remoto.deudaPendiente) <= 0) || (remoto.deuda !== undefined && Number(remoto.deuda) <= 0);
        const deuda = saldado ? 0 : Math.max(0, Math.round((Number(remoto.deudaPendiente ?? remoto.deuda ?? localPrev?.deudaPendiente) || 0) * 100) / 100);
        const entregado = saldado ? total : Math.max(0, Math.round((Number(remoto.montoEntregado ?? remoto.montoPagado ?? localPrev?.montoEntregado ?? (total - deuda)) || 0) * 100) / 100);
        const costoEnvio = Math.max(0, Math.round((Number(remoto.costoEnvio ?? localPrev?.costoEnvio) || 0) * 100) / 100);
        const costoMercaderia = remoto.costoMercaderia !== undefined
            ? Math.max(0, Math.round((Number(remoto.costoMercaderia) || 0) * 100) / 100)
            : (localPrev?.costoMercaderia ?? Math.max(0, Math.round((total - costoEnvio) * 100) / 100));

        const pagos = (Array.isArray(localPrev?.pagos) && localPrev.pagos.length > 0)
            ? localPrev.pagos
            : (Array.isArray(remoto.pagos) && remoto.pagos.length > 0
                ? remoto.pagos
                : (entregado > 0 ? [{ id: `init-${docId}`, fecha: remoto.fecha || new Date().toISOString(), monto: entregado, medio: normalizarMedioPagoSync(remoto.metodoPago || remoto.medioPago || 'Efectivo'), nota: 'Pago inicial (App)' }] : []));

        return {
            ...(localPrev || {}),
            ...remoto,
            id: String(docId),
            codigoOrden: remoto.codigoOrden || localPrev?.codigoOrden || `APP-${String(docId).slice(-4)}`,
            proveedorNombre: String(remoto.proveedorNombre || localPrev?.proveedorNombre || 'Proveedor').trim(),
            fecha: remoto.fecha || localPrev?.fecha || new Date().toISOString(),
            costoMercaderia,
            costoEnvio,
            totalGeneral: total,
            montoEntregado: entregado,
            deudaPendiente: deuda,
            estado: saldado ? 'pagado' : 'pendiente',
            medioPago: normalizarMedioPagoSync(remoto.medioPago || remoto.metodoPago || localPrev?.medioPago || 'Efectivo'),
            pagos,
            origen: remoto.origen || localPrev?.origen || (remoto.updatedBy === 'app_android' ? 'app' : 'pc')
        };
    }

    function construirPayloadTurnoCompat(turno) {
        const esAbierto = turno.estado === 'abierto' || turno.estado === 'abierta';
        const operador = String(turno.operador || turno.cajeroNombre || 'Cajero').trim() || 'Cajero';
        const fondoInicial = Math.max(0, Math.round((Number(turno.fondoInicial) || 0) * 100) / 100);

        return sanitizarParaFirestore({
            ...turno,
            id: String(turno.id),
            operador,
            cajeroNombre: operador,
            fondoInicial,
            estado: esAbierto ? 'abierto' : 'cerrado',
            estadoApp: esAbierto ? 'abierta' : 'cerrada',
            abierto: esAbierto,
            apertura: turno.fechaApertura || new Date().toISOString(),
            fechaApertura: turno.fechaApertura || new Date().toISOString(),
            fechaCierre: esAbierto ? null : (turno.fechaCierre || new Date().toISOString()),
            dispositivoApertura: turno.dispositivoApertura || 'web_pc',
            dispositivoCierre: esAbierto ? null : (turno.dispositivoCierre || 'web_pc'),
            _deleted: false,
            updatedAtMs: Date.now(),
            updatedBy: 'web_pc',
            deviceId: getPcDeviceId()
        });
    }

    function normalizarTurnoRemotoAPc(docId, remoto, localPrev = null, cantActual = 0) {
        const remotoAbierto = remoto.abierto !== undefined
            ? !!remoto.abierto
            : (remoto.estado === 'abierto' || remoto.estado === 'abierta' || remoto.estadoApp === 'abierta');

        const localCerrado = localPrev && (localPrev.estado === 'cerrado' || localPrev.estado === 'cerrada');
        const esAbierto = (localCerrado && remotoAbierto) ? false : remotoAbierto;

        const operador = String(remoto.operador || remoto.cajeroNombre || localPrev?.operador || 'Cajero').trim() || 'Cajero';
        const numero = Number(remoto.numero ?? localPrev?.numero) || (101 + cantActual);
        const nombre = String(
            remoto.nombre || localPrev?.nombre || (remoto.updatedBy === 'app_android' ? 'Caja Móvil • App' : 'Caja #01 • Turno')
        ).trim();

        return {
            ...(localPrev || {}),
            ...remoto,
            id: String(docId),
            numero,
            nombre,
            operador,
            cajeroNombre: operador,
            fondoInicial: Math.max(0, Math.round((Number(remoto.fondoInicial ?? localPrev?.fondoInicial) || 0) * 100) / 100),
            fechaApertura: remoto.fechaApertura || remoto.apertura || localPrev?.fechaApertura || new Date().toISOString(),
            fechaCierre: esAbierto ? null : (remoto.fechaCierre || localPrev?.fechaCierre || new Date().toISOString()),
            estado: esAbierto ? 'abierto' : 'cerrado',
            abierto: esAbierto,
            retiros: Array.isArray(remoto.retiros) ? remoto.retiros : (Array.isArray(localPrev?.retiros) ? localPrev.retiros : []),
            arqueos: Array.isArray(remoto.arqueos) ? remoto.arqueos : (Array.isArray(localPrev?.arqueos) ? localPrev.arqueos : []),
            ultimoArqueo: remoto.ultimoArqueo || localPrev?.ultimoArqueo || null,
            arqueoFinal: esAbierto ? null : (remoto.arqueoFinal || remoto.ultimoArqueo || localPrev?.arqueoFinal || null),
            resumenCierre: remoto.resumenCierre || localPrev?.resumenCierre || null,
            notasCierre: String(remoto.notasCierre ?? localPrev?.notasCierre ?? '').trim(),
            dispositivoApertura: remoto.dispositivoApertura || localPrev?.dispositivoApertura || (remoto.updatedBy === 'app_android' ? 'app_android' : 'web_pc'),
            dispositivoCierre: esAbierto ? null : (remoto.dispositivoCierre || localPrev?.dispositivoCierre || null)
        };
    }

    async function publicarPunteroEstadoCajaMaestra() {
        if (!puedeSincronizarAhora()) return;
        const turnos = leerJson('cat_alogo_pos_turnos_v1', []);
        const abierto = Array.isArray(turnos)
            ? turnos.find(t => t && (t.estado === 'abierto' || t.estado === 'abierta' || t.abierto === true))
            : null;
        try {
            await state.db.collection('users').doc(state.uid).collection('config').doc('estado_caja').set({
                turnoActivoId: abierto ? String(abierto.id) : null,
                estado: abierto ? 'abierto' : 'cerrado',
                operador: abierto ? (abierto.operador || abierto.cajeroNombre || 'Cajero') : null,
                fondoInicial: abierto ? (Number(abierto.fondoInicial) || 0) : 0,
                fechaApertura: abierto ? (abierto.fechaApertura || null) : null,
                updatedAtMs: Date.now(),
                updatedBy: 'web_pc',
                deviceId: getPcDeviceId()
            }, { merge: true });
        } catch (err) {
            console.warn('No se pudo actualizar puntero config/estado_caja:', err);
        }
    }

    /* --- 4. PROCESADOR DE COLA HACIA FIRESTORE --- */
    function puedeSincronizarAhora() {
        if (!state.db || !state.uid) return false;
        if (!navigator.onLine) return false;
        if (window.CatAlogoAuth && !window.CatAlogoAuth.estaSuscripcionActiva()) return false;
        return true;
    }

    let timerColaSync = null;

    function programarProcesarCola(delayMs = 150) {
        if (timerColaSync) clearTimeout(timerColaSync);
        timerColaSync = setTimeout(() => {
            timerColaSync = null;
            procesarColaPendiente();
        }, delayMs);
    }

    async function procesarColaPendiente() {
        if (!puedeSincronizarAhora()) return;
        if (state.procesandoCola) {
            state.reprocesarCola = true;
            return;
        }

        const lote = obtenerColaOffline();
        if (lote.length === 0) return;

        state.procesandoCola = true;
        state.reprocesarCola = false;
        state.ultimoError = '';
        guardarColaOffline([]);

        const fallidas = [];
        const userDoc = state.db.collection('users').doc(state.uid);
        const FieldValue = firebase.firestore.FieldValue;
        const myDeviceId = getPcDeviceId();
        let huboCambioTurno = false;

        for (let i = 0; i < lote.length; i++) {
            const op = lote[i];
            try {
                const docRef = userDoc.collection(op.subcol).doc(String(op.docId));

                if (op.tipo === 'atomic') {
                    await docRef.set({
                        [op.field]: FieldValue.increment(op.delta),
                        updatedAtMs: Date.now(),
                        updatedBy: 'web_pc',
                        deviceId: myDeviceId
                    }, { merge: true });
                } else if (op.tipo === 'delete') {
                    await docRef.set({
                        _deleted: true,
                        deletedAtMs: Date.now(),
                        updatedAtMs: Date.now(),
                        updatedBy: 'web_pc',
                        deviceId: myDeviceId
                    }, { merge: true });
                } else {
                    let data = op.data || {};
                    if (op.subcol === 'inventario') {
                        data = await subirImagenesBase64SiAplica(op.subcol, op.docId, data);
                        data = construirPayloadProductoCompat(data);
                    } else if (op.subcol === 'clientes') {
                        const cobrosDocs = construirPayloadsCobrosClienteCompat(data);
                        data = construirPayloadClienteCompat(data);
                        for (const cob of cobrosDocs) {
                            await userDoc.collection('finanzas_gastos').doc(cob.docId).set(cob.data, { merge: true });
                        }
                    } else if (op.subcol === 'proveedores') {
                        data = construirPayloadProveedorCompat(data);
                    } else if (op.subcol === 'pedidos_proveedores') {
                        data = construirPayloadPedidoCompat(data);
                    } else if (op.subcol === 'turnos_caja') {
                        data = construirPayloadTurnoCompat(data);
                        huboCambioTurno = true;
                    } else if (op.subcol === 'finanzas_ventas') {
                        data = construirPayloadVentaCompat(data);
                    } else if (op.subcol === 'finanzas_gastos') {
                        data = construirPayloadMovFinCompat(data);
                    } else if (op.subcol === 'cuentas_pagar') {
                        const adelantosDocs = construirPayloadsAdelantosCxpCompat(data);
                        data = construirPayloadCxpCompat(data);
                        for (const ad of adelantosDocs) {
                            await userDoc.collection('cuentas_pagar').doc(ad.docId).set(ad.data, { merge: true });
                        }
                    } else {
                        if (op.subcol === 'config') {
                            data = await prepararPayloadConfigSeguro(op.docId, data);
                        }
                        data = sanitizarParaFirestore({
                            ...data,
                            updatedAtMs: Date.now(),
                            updatedBy: 'web_pc',
                            deviceId: myDeviceId
                        });
                    }
                    await docRef.set(data, { merge: true });
                }
            } catch (err) {
                console.warn('Error sincronizando operación en Firestore, quedará en cola:', op, err);
                state.ultimoError = err?.message || 'Error de red/permisos';
                fallidas.push(op);
            }
        }

        if (huboCambioTurno && fallidas.length === 0) {
            await publicarPunteroEstadoCajaMaestra();
        }

        const nuevasEntrantes = obtenerColaOffline();
        guardarColaOffline([...fallidas, ...nuevasEntrantes]);

        if (fallidas.length === 0) {
            state.ultimaSync = new Date().toISOString();
            guardarConfigSync({ ultimaSync: state.ultimaSync });
        }

        state.procesandoCola = false;
        actualizarTarjetaSyncEnAjustes();

        if ((nuevasEntrantes.length > 0 || state.reprocesarCola) && fallidas.length === 0) {
            state.reprocesarCola = false;
            programarProcesarCola(80);
        }
    }

    /* --- 5. DETECCIÓN DE DIFFS LOCALES (ENCOLA INCLUSO ANTES DE TERMINAR AUTH) --- */
    function indexarArrayPorId(arr, idField = 'id') {
        const map = new Map();
        if (!Array.isArray(arr)) return map;
        arr.forEach((item, idx) => {
            if (!item || typeof item !== 'object') return;
            const id = String(item[idField] || item.numeroTicket || `idx-${idx}`);
            map.set(id, item);
        });
        return map;
    }

    function inicializarSnapshotsLocales() {
        Object.entries(COLECCIONES_ARRAY).forEach(([k, meta]) => {
            const arr = leerJson(k, []);
            state.snapshotsPrevios.set(k, indexarArrayPorId(arr, meta.idField));
        });
    }

    function detectarCambioSoloPdfLocal(prev, next) {
        if (!prev || !next) return false;
        const soloLocales = new Set(['incluirPdf', 'visiblePdf', 'enCatalogo', 'actualizadoEn', 'updatedAtMs', '_forzarActualizacion']);
        const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
        for (const k of keys) {
            if (soloLocales.has(k)) continue;
            if (JSON.stringify(prev[k]) !== JSON.stringify(next[k])) return false;
        }
        return true;
    }

    function detectarCambioSoloCampoAtomico(prev, next, atomicField) {
        if (!prev || !next || !atomicField) return null;
        // Productos con variantes o combos SIEMPRE hacen upsert completo
        if (
            atomicField === 'stock' &&
            (prev.esCombo || next.esCombo ||
                (Array.isArray(prev.variantesDetalle) && prev.variantesDetalle.length > 0) ||
                (Array.isArray(next.variantesDetalle) && next.variantesDetalle.length > 0))
        ) {
            return null;
        }

        const valPrev = Number(prev[atomicField]);
        const valNext = Number(next[atomicField]);
        if (isNaN(valPrev) || isNaN(valNext) || valPrev === valNext) return null;

        const ignorar = new Set([atomicField, 'actualizadoEn', 'updatedAtMs', '_forzarActualizacion', 'movimientos', 'incluirPdf', 'visiblePdf', 'enCatalogo']);
        const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
        for (const k of keys) {
            if (ignorar.has(k)) continue;
            if (JSON.stringify(prev[k]) !== JSON.stringify(next[k])) return null;
        }
        return Math.round((valNext - valPrev) * 1000) / 1000;
    }

    function procesarEscrituraLocal(key, rawValue) {
        if (state.aplicandoDesdeNube) return;
        if (!obtenerConfigSync().autoSync) return;

        if (COLECCIONES_ARRAY[key]) {
            const meta = COLECCIONES_ARRAY[key];
            let nuevoArr = [];
            try { nuevoArr = JSON.parse(rawValue); } catch { return; }
            if (!Array.isArray(nuevoArr)) return;

            const prevMap = state.snapshotsPrevios.get(key) || new Map();
            const nextMap = indexarArrayPorId(nuevoArr, meta.idField);
            const provsConCambioInv = new Set();

            nextMap.forEach((item, id) => {
                const prev = prevMap.get(id);
                if (!prev) {
                    if (key === 'cat_alogo_productos_v1' && item.proveedor) {
                        provsConCambioInv.add(normalizarNombreProvClave(item.proveedor));
                    }
                    encolarOperacion({ tipo: 'upsert', subcol: meta.subcol, docId: id, data: item });
                    return;
                }
                if (JSON.stringify(prev) === JSON.stringify(item)) return;

                if (key === 'cat_alogo_productos_v1') {
                    const pPrev = normalizarNombreProvClave(prev.proveedor);
                    const pNext = normalizarNombreProvClave(item.proveedor);
                    if (pPrev !== pNext) {
                        if (pPrev) provsConCambioInv.add(pPrev);
                        if (pNext) provsConCambioInv.add(pNext);
                    }
                }

                // Si en Inventario solo cambió la visibilidad de Catálogo PDF, NO sincronizar con la nube
                if (key === 'cat_alogo_productos_v1' && detectarCambioSoloPdfLocal(prev, item)) return;

                const deltaAtomico = detectarCambioSoloCampoAtomico(prev, item, meta.atomicField);
                if (deltaAtomico !== null && deltaAtomico !== 0) {
                    encolarOperacion({
                        tipo: 'atomic',
                        subcol: meta.subcol,
                        docId: id,
                        field: meta.atomicField,
                        delta: deltaAtomico
                    });
                } else {
                    encolarOperacion({ tipo: 'upsert', subcol: meta.subcol, docId: id, data: item });
                }
            });

            prevMap.forEach((prevItem, id) => {
                if (!nextMap.has(id)) {
                    if (key === 'cat_alogo_productos_v1' && prevItem?.proveedor) {
                        provsConCambioInv.add(normalizarNombreProvClave(prevItem.proveedor));
                    }
                    encolarOperacion({ tipo: 'delete', subcol: meta.subcol, docId: id });
                }
            });

            if (key === 'cat_alogo_productos_v1' && provsConCambioInv.size > 0) {
                const listaProvs = leerJson('cat_alogo_proveedores_v1', []);
                listaProvs.forEach((pr) => {
                    if (pr?.id && provsConCambioInv.has(normalizarNombreProvClave(pr.nombre))) {
                        encolarOperacion({ tipo: 'upsert', subcol: 'proveedores', docId: String(pr.id), data: pr });
                    }
                });
            }

            state.snapshotsPrevios.set(key, nextMap);
            if (state.uid) programarProcesarCola(150);
            return;
        }

        if (DOCUMENTOS_CONFIG[key]) {
            const meta = DOCUMENTOS_CONFIG[key];
            let parsed = null;
            try { parsed = JSON.parse(rawValue); } catch { return; }
            encolarOperacion({
                tipo: 'upsert',
                subcol: 'config',
                docId: meta.docId,
                data: Array.isArray(parsed) ? { items: parsed } : parsed
            });
            if (state.uid) programarProcesarCola(150);
        }
    }

    const timersDiffLocal = new Map();
    function programarProcesarEscrituraLocal(key) {
        if (state.aplicandoDesdeNube) return;
        if (!obtenerConfigSync().autoSync) return;
        if (timersDiffLocal.has(key)) clearTimeout(timersDiffLocal.get(key));
        timersDiffLocal.set(key, setTimeout(() => {
            timersDiffLocal.delete(key);
            const rawActual = localStorage.getItem(key);
            if (rawActual !== null) procesarEscrituraLocal(key, rawActual);
        }, 120));
    }

    const _origSetItemSync = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
        const res = _origSetItemSync.call(this, key, value);
        if (this === window.localStorage && typeof key === 'string' && (COLECCIONES_ARRAY[key] || DOCUMENTOS_CONFIG[key])) {
            programarProcesarEscrituraLocal(key);
        }
        return res;
    };

    /* --- 6. ESCUCHA EN TIEMPO REAL (FIRESTORE -> BÓVEDA LOCAL) --- */
    function registrarCobroDeudaDesdeNubeEnClientes(docId, remoto) {
        const clientes = leerJson('cat_alogo_clientes_v1', []);
        if (!Array.isArray(clientes) || clientes.length === 0) return;

        const cliId = String(remoto.clienteId || '');
        const cliNombre = String(remoto.clienteNombre || '').trim().toLowerCase();
        const conceptoStr = String(remoto.concepto || '').toLowerCase();

        let cli = clientes.find(c => cliId && String(c.id) === cliId);
        if (!cli && cliNombre) {
            cli = clientes.find(c => String(c.nombre || '').trim().toLowerCase() === cliNombre);
        }
        if (!cli && conceptoStr) {
            cli = clientes.find(c => c.nombre && conceptoStr.includes(String(c.nombre).trim().toLowerCase()));
        }
        if (!cli) return;

        if (!Array.isArray(cli.movimientos)) cli.movimientos = [];
        const movId = `cobro_${docId}`;

        if (remoto._deleted) {
            const filtrados = cli.movimientos.filter(m =>
                String(m.id) !== movId &&
                String(m.id) !== String(docId) &&
                !(String(docId).startsWith('cobro_pc_') && String(docId).endsWith(`_${m.id}`))
            );
            if (filtrados.length !== cli.movimientos.length) {
                cli.movimientos = filtrados;
                escribirLocalSilencioso('cat_alogo_clientes_v1', clientes, 'id');
                if (document.getElementById('finanzas-module-root') && typeof window.renderizarTodoFinanzas === 'function') {
                    window.renderizarTodoFinanzas();
                }
            }
            return;
        }

        const monto = Math.max(0, Math.round((Number(remoto.monto ?? remoto.montoPagado ?? remoto.montoTotal) || 0) * 100) / 100);
        if (monto <= 0) return;

        const medio = normalizarMedioPagoSync(remoto.metodoPago || remoto.medio || 'Efectivo');
        const fecha = remoto.fecha || new Date().toISOString();
        const tsNuevo = new Date(fecha).getTime() || Date.now();

        const idxExist = cli.movimientos.findIndex(m =>
            String(m.id) === movId ||
            String(m.id) === String(docId) ||
            (String(docId).startsWith('cobro_pc_') && String(docId).endsWith(`_${m.id}`))
        );
        if (idxExist >= 0) {
            cli.movimientos[idxExist] = { ...cli.movimientos[idxExist], monto, medio, fecha, concepto: `Abono ${medio}` };
        } else {
            cli.movimientos.unshift({
                id: movId,
                fecha,
                tipo: 'credito',
                concepto: `Abono ${medio}`,
                monto,
                medio
            });
            cli.movimientos = deduplicarMovimientosClienteSync(cli.movimientos);
        }

        escribirLocalSilencioso('cat_alogo_clientes_v1', clientes, 'id');
        if (document.getElementById('finanzas-module-root') && typeof window.renderizarTodoFinanzas === 'function') {
            window.renderizarTodoFinanzas();
        }
    }

    function fusionarDocRemotoEnLocal(storageKey, meta, docId, remoto, ignorarEcoPropio = true, loteCtx = null) {
        if (!remoto || typeof remoto !== 'object') return;
        if (ignorarEcoPropio && remoto.deviceId && remoto.deviceId === getPcDeviceId()) return;

        const tApp = String(remoto.tipoApp || remoto.tipo || '').toLowerCase();
        if (
            (storageKey === 'cat_alogo_fin_movimientos_v1' || storageKey === 'cat_alogo_pos_ventas_v1') &&
            (remoto.esCobroDeuda === true || tApp === 'ingreso_cobro_deuda')
        ) {
            registrarCobroDeudaDesdeNubeEnClientes(docId, remoto);
            return;
        }

        if (storageKey === 'cat_alogo_fin_movimientos_v1') {
            if (
                tApp === 'pago_proveedor' ||
                tApp === 'pago_deuda_proveedor' ||
                tApp === 'liquidacion_recepcion' ||
                tApp === 'cierre_caja' ||
                tApp === 'apertura_caja'
            ) {
                return;
            }
        }

        const arr = loteCtx ? loteCtx.arr : leerJson(storageKey, []);

        if (storageKey === 'cat_alogo_cuentas_pagar_v1' && (remoto.tipo === 'pago_deuda_proveedor' || remoto.esPagoDeudaProveedor)) {
            const refId = String(remoto.transaccionReferencia || '');
            const idxRef = (loteCtx && refId && loteCtx.idIndexMap.has(refId)) ? loteCtx.idIndexMap.get(refId) : -1;
            const cxpOrig = idxRef >= 0 ? arr[idxRef] : (refId ? arr.find(x => String(x?.id || '') === refId) : null);
            if (cxpOrig) {
                if (!Array.isArray(cxpOrig.pagos)) cxpOrig.pagos = [];
                const yaRegistrado = cxpOrig.pagos.some(p => String(p.id || '') === String(docId));
                if (!yaRegistrado) {
                    const montoPago = Math.max(0, Math.round((Number(remoto.montoPagado ?? remoto.montoTotal ?? remoto.monto) || 0) * 100) / 100);
                    cxpOrig.pagos.push({
                        id: String(docId),
                        fecha: remoto.fecha || new Date().toISOString(),
                        monto: montoPago,
                        medio: normalizarMedioPagoSync(remoto.medio || remoto.metodoPago || 'Efectivo'),
                        nota: remoto.nota || 'Cancelación de deuda desde App Móvil'
                    });
                    cxpOrig.montoEntregado = Math.round(((Number(cxpOrig.montoEntregado) || 0) + montoPago) * 100) / 100;
                    cxpOrig.deudaPendiente = Math.max(0, Math.round(((Number(cxpOrig.totalGeneral) || 0) - cxpOrig.montoEntregado) * 100) / 100);
                    cxpOrig.estado = cxpOrig.deudaPendiente <= 0 ? 'pagado' : 'pendiente';
                    if (loteCtx) loteCtx.modificado = true;
                    else escribirLocalSilencioso(storageKey, arr, meta.idField);
                    vincularCxpConPedidoLocalSiAplica(cxpOrig);
                }
            }
            return;
        }

        const docIdStr = String(docId);
        let idx = (loteCtx && loteCtx.idIndexMap.has(docIdStr))
            ? loteCtx.idIndexMap.get(docIdStr)
            : (loteCtx ? -1 : arr.findIndex(x => String(x?.[meta.idField] || '') === docIdStr));

        if (idx < 0 && storageKey === 'cat_alogo_proveedores_v1' && remoto.nombre) {
            const claveRem = normalizarNombreProvClave(remoto.nombre);
            if (claveRem) {
                idx = arr.findIndex(x => x && normalizarNombreProvClave(x.nombre) === claveRem);
            }
        }

        const esPedidoCancelado = storageKey === 'cat_alogo_pedidos_v1' &&
            String(remoto.estado || remoto.estadoPc || '').toLowerCase().includes('cancel');

        if (remoto._deleted || esPedidoCancelado) {
            if (idx >= 0) {
                if (loteCtx) {
                    arr[idx] = null;
                    loteCtx.idIndexMap.delete(docIdStr);
                    loteCtx.modificado = true;
                } else {
                    arr.splice(idx, 1);
                    escribirLocalSilencioso(storageKey, arr, meta.idField);
                }
            }
            return;
        }

        const localPrev = idx >= 0 ? arr[idx] : null;
        const normalizado = storageKey === 'cat_alogo_productos_v1'
            ? normalizarProductoRemotoAPc(docId, remoto, localPrev)
            : (storageKey === 'cat_alogo_clientes_v1'
                ? normalizarClienteRemotoAPc(docId, remoto, localPrev)
                : (storageKey === 'cat_alogo_proveedores_v1'
                    ? normalizarProveedorRemotoAPc(docId, remoto, localPrev)
                    : (storageKey === 'cat_alogo_pedidos_v1'
                        ? normalizarPedidoRemotoAPc(docId, remoto, localPrev)
                        : (storageKey === 'cat_alogo_pos_turnos_v1'
                            ? normalizarTurnoRemotoAPc(docId, remoto, localPrev, arr.length)
                            : (storageKey === 'cat_alogo_pos_ventas_v1'
                                ? normalizarVentaRemotaAPc(docId, remoto)
                                : (storageKey === 'cat_alogo_fin_movimientos_v1'
                                    ? normalizarMovFinRemotoAPc(docId, remoto)
                                    : (storageKey === 'cat_alogo_cuentas_pagar_v1'
                                        ? normalizarCxpRemotoAPc(docId, remoto, localPrev)
                                        : { ...remoto, id: String(docId) })))))));

        if (idx >= 0) {
            const local = arr[idx];
            const tsLocal = Number(local.updatedAtMs || Date.parse(local.actualizadoEn) || 0);
            const tsRemoto = Number(remoto.updatedAtMs || 0);
            if (tsRemoto > 0 && tsLocal > tsRemoto && (storageKey === 'cat_alogo_proveedores_v1' || (ignorarEcoPropio && remoto.updatedBy === 'web_pc'))) return;

            if (storageKey === 'cat_alogo_productos_v1') {
                const imgsRemotas = (Array.isArray(normalizado.imagenes) && normalizado.imagenes.length > 0)
                    ? normalizado.imagenes
                    : (normalizado.imagen_url ? [normalizado.imagen_url] : []);

                const tieneCampoVarRemoto = Array.isArray(remoto.variantesDetalle);
                const variantesFinal = tieneCampoVarRemoto
                    ? normalizado.variantesDetalle
                    : (Array.isArray(normalizado.variantesDetalle) && normalizado.variantesDetalle.length > 0
                        ? normalizado.variantesDetalle
                        : (local.variantesDetalle || []));

                arr[idx] = {
                    ...local,
                    ...normalizado,
                    id: String(docId),
                    variantesDetalle: variantesFinal,
                    variantes: variantesFinal.map(v => v.nombre),
                    imagenes: imgsRemotas.length > 0 ? imgsRemotas : (local.imagenes || []),
                    imagen_url: imgsRemotas[0] || local.imagen_url || ''
                };
            } else {
                arr[idx] = {
                    ...local,
                    ...normalizado,
                    id: String(docId)
                };
            }
        } else {
            const nuevoDoc = { ...normalizado, id: docIdStr };
            if (loteCtx) {
                loteCtx.nuevos.push(nuevoDoc);
                loteCtx.idIndexMap.set(docIdStr, -2); // marcado como ya insertado en este lote
            } else {
                arr.unshift(nuevoDoc);
            }
        }

        if (loteCtx) {
            loteCtx.modificado = true;
        } else {
            escribirLocalSilencioso(storageKey, arr, meta.idField);
        }

        if (storageKey === 'cat_alogo_cuentas_pagar_v1') {
            vincularCxpConPedidoLocalSiAplica(normalizado);
        }
    }

    function deduplicarProveedoresSync(listaRaw, encolarBorradoRemoto = true) {
        const mapa = new Map();
        const idsDescartados = [];

        const puntaje = (pr) => {
            let pts = 0;
            if (String(pr?.whatsapp || pr?.telefono || '').trim()) pts += 4;
            if (String(pr?.alias || '').trim()) pts += 3;
            if (String(pr?.notas || '').trim()) pts += 1;
            if (Array.isArray(pr?.productosIds) && pr.productosIds.length > 0) pts += 5;
            if (String(pr?.rubro || pr?.rubros || '').trim() && String(pr.rubro || pr.rubros).trim().toLowerCase() !== 'general') pts += 1;
            return pts;
        };

        (Array.isArray(listaRaw) ? listaRaw : []).forEach(pr => {
            if (!pr || typeof pr !== 'object') return;
            const nom = String(pr.nombre || '').trim();
            const clave = normalizarNombreProvClave(nom);
            if (!clave || clave === 'sin proveedor') {
                if (pr.id) idsDescartados.push(String(pr.id));
                return;
            }
            if (!mapa.has(clave)) {
                mapa.set(clave, { ...pr, nombre: nom });
                return;
            }
            const prev = mapa.get(clave);
            const ganador = puntaje(pr) > puntaje(prev) ? { ...pr, nombre: nom } : prev;
            const perdedor = ganador === prev ? pr : prev;

            ganador.whatsapp = ganador.whatsapp || perdedor.whatsapp || perdedor.telefono || '';
            ganador.telefono = ganador.whatsapp;
            ganador.alias = ganador.alias || perdedor.alias || '';
            ganador.notas = ganador.notas || perdedor.notas || '';
            if ((!ganador.rubro || ganador.rubro === 'General') && (perdedor.rubro || perdedor.rubros)) {
                ganador.rubro = perdedor.rubro || perdedor.rubros;
                ganador.rubros = ganador.rubro;
            }
            ganador.productosIds = Array.from(new Set([
                ...(Array.isArray(ganador.productosIds) ? ganador.productosIds.map(String) : []),
                ...(Array.isArray(perdedor.productosIds) ? perdedor.productosIds.map(String) : [])
            ]));

            if (perdedor.id && String(perdedor.id) !== String(ganador.id)) {
                idsDescartados.push(String(perdedor.id));
            }
            mapa.set(clave, ganador);
        });

        if (encolarBorradoRemoto && idsDescartados.length > 0 && state.uid) {
            idsDescartados.forEach(docId => {
                encolarOperacion({ tipo: 'delete', subcol: 'proveedores', docId });
            });
            programarProcesarCola(250);
        }

        return { listaLimpia: Array.from(mapa.values()), eliminadosCount: idsDescartados.length };
    }

    function fusionarLoteRemotoEnLocal(storageKey, meta, docsEntries, ignorarEcoPropio = true) {
        if (!Array.isArray(docsEntries) || docsEntries.length === 0) return false;
        const arr = leerJson(storageKey, []);
        const idIndexMap = new Map();
        for (let i = 0; i < arr.length; i++) {
            const k = String(arr[i]?.[meta.idField] || '');
            if (k) idIndexMap.set(k, i);
        }

        const loteCtx = { arr, idIndexMap, nuevos: [], modificado: false };
        for (let i = 0; i < docsEntries.length; i++) {
            const { id, data } = docsEntries[i];
            fusionarDocRemotoEnLocal(storageKey, meta, id, data, ignorarEcoPropio, loteCtx);
        }

        if (loteCtx.modificado) {
            const existentes = loteCtx.arr.filter(Boolean);
            let listaFinal = loteCtx.nuevos.length > 0
                ? [...loteCtx.nuevos.reverse(), ...existentes]
                : existentes;

            if (storageKey === 'cat_alogo_proveedores_v1') {
                listaFinal = deduplicarProveedoresSync(listaFinal, true).listaLimpia;
            }

            escribirLocalSilencioso(storageKey, listaFinal, meta.idField);
            return true;
        }
        return false;
    }

    function escribirLocalSilencioso(storageKey, dataObj, idField = 'id') {
        state.aplicandoDesdeNube = true;
        try {
            localStorage.setItem(storageKey, JSON.stringify(dataObj));
            if (Array.isArray(dataObj)) {
                state.snapshotsPrevios.set(storageKey, indexarArrayPorId(dataObj, idField));
            }
            if (storageKey === 'cat_alogo_productos_v1') {
                window.CatAlogoCombos?.recalcularCombosEnBoveda?.(dataObj);
                window.bovedaProductos = dataObj;
                if (typeof window.renderizarProductosCreados === 'function') window.renderizarProductosCreados();
                if (document.getElementById('pos-module-root') && typeof window.renderizarCatalogoPos === 'function') {
                    window.renderizarCatalogoPos();
                }
                if (document.getElementById('stock-module-root') && typeof window.renderizarTodoControlStock === 'function') {
                    window.renderizarTodoControlStock();
                }
                if (document.getElementById('catweb-module-root') && typeof window.renderizarTodoCatWeb === 'function') {
                    window.renderizarTodoCatWeb();
                }
            } else if (storageKey === 'cat_alogo_categorias_v1') {
                if (typeof window.cargarBovedaCategorias === 'function') window.cargarBovedaCategorias();
            } else if (storageKey === 'cat_alogo_clientes_v1') {
                window.bovedaClientes = dataObj;
                if (document.getElementById('clientes-module-root') && typeof window.renderizarTodoClientes === 'function') {
                    window.renderizarTodoClientes();
                }
                if (document.getElementById('pos-module-root') && typeof window.renderizarClienteAsignadoPos === 'function') {
                    window.renderizarClienteAsignadoPos();
                }
            } else if (storageKey === 'cat_alogo_proveedores_v1') {
                window.bovedaProveedores = dataObj;
                if (typeof window.sincronizarSelectProveedoresInventario === 'function') {
                    window.sincronizarSelectProveedoresInventario();
                }
                if (document.getElementById('stock-module-root') && typeof window.renderizarTodoControlStock === 'function') {
                    window.renderizarTodoControlStock();
                }
            } else if (storageKey === 'cat_alogo_pedidos_v1') {
                if (typeof window.actualizarBadgeTransitoStock === 'function') {
                    window.actualizarBadgeTransitoStock();
                }
                const modalRec = document.getElementById('modal-recepcion-transito');
                if (modalRec && modalRec.classList.contains('active') && typeof window.renderizarBandejaRecepcion === 'function') {
                    window.renderizarBandejaRecepcion();
                }
            } else if (storageKey === 'cat_alogo_pos_turnos_v1') {
                if (document.getElementById('pos-module-root')) {
                    if (typeof window.renderizarEstadoCajaPos === 'function') window.renderizarEstadoCajaPos();
                    if (typeof window.actualizarCobroMixtoPos === 'function') window.actualizarCobroMixtoPos(false);
                    if (Array.isArray(dataObj) && dataObj.some(t => t.estado === 'abierto') && typeof window.cerrarModalAperturaTurnoPos === 'function') {
                        window.cerrarModalAperturaTurnoPos();
                    }
                }
                if (document.getElementById('finanzas-module-root')) {
                    if (typeof window.renderizarSelectorTurnosFinanzas === 'function') window.renderizarSelectorTurnosFinanzas();
                    if (typeof window.renderizarTodoFinanzas === 'function') window.renderizarTodoFinanzas();
                }
                if (document.getElementById('inicio-module-root') && typeof window.renderizarTodoInicio === 'function') {
                    window.renderizarTodoInicio();
                }
            } else if (storageKey === 'cat_alogo_pos_ventas_v1' || storageKey === 'cat_alogo_fin_movimientos_v1' || storageKey === 'cat_alogo_cuentas_pagar_v1') {
                if (document.getElementById('finanzas-module-root') && typeof window.renderizarTodoFinanzas === 'function') {
                    window.renderizarTodoFinanzas();
                }
                if (document.getElementById('inicio-module-root') && typeof window.renderizarTodoInicio === 'function') {
                    window.renderizarTodoInicio();
                }
            if (storageKey === 'cat_alogo_cuentas_pagar_v1' && document.getElementById('clientes-module-root') && typeof window.renderizarTodoClientes === 'function') {
                    window.renderizarTodoClientes();
                }
            } else if (storageKey === 'cat_alogo_equipo_v1') {
                window.dispatchEvent(new CustomEvent('cat-alogo:equipo-actualizado', { detail: dataObj }));
            } else if (storageKey === 'cat_alogo_sistema_cfg_v1') {
                if (typeof window.aplicarTemaGlobalCfg === 'function') window.aplicarTemaGlobalCfg(dataObj?.modoOscuro);
                if (typeof window.sincronizarPerfilConDashboardYEcosistemaCfg === 'function') {
                    window.sincronizarPerfilConDashboardYEcosistemaCfg(dataObj);
                }
                if (document.getElementById('config-module-root') && typeof window.renderizarEtapa2NegocioCfg === 'function') {
                    window.renderizarEtapa2NegocioCfg();
                }
                window.dispatchEvent(new CustomEvent('cat-alogo:sistema-cfg-actualizado', { detail: dataObj }));
            } else if (storageKey === 'cat_alogo_medios_pago_v1') {
                window.dispatchEvent(new CustomEvent('cat-alogo:medios-pago-actualizados', { detail: dataObj }));
            } else if (storageKey === 'cat_alogo_ticket_cfg_v1' || storageKey === 'cat_alogo_sistema_pro_v1') {
                if (document.getElementById('config-module-root')) {
                    if (typeof window.renderizarEtapa3PosCfg === 'function') window.renderizarEtapa3PosCfg();
                    if (typeof window.renderizarEtapa3MantCfg === 'function') window.renderizarEtapa3MantCfg();
                }
                window.dispatchEvent(new CustomEvent('cat-alogo:pro-cfg-actualizado', { detail: dataObj }));
            } else if (storageKey === 'cat_alogo_plantilla_prov_opts_v1') {
                if (document.getElementById('config-module-root') && typeof window.renderizarEtapa2NegocioCfg === 'function') {
                    window.renderizarEtapa2NegocioCfg();
                }
            } else if (storageKey === 'cat_alogo_pdf_config_v1') {
                if (document.getElementById('pdf-studio-root')) {
                    if (typeof window.cargarConfigPdfGuardada === 'function') window.cargarConfigPdfGuardada();
                    if (typeof window.sincronizarControlesDesdeConfig === 'function') window.sincronizarControlesDesdeConfig();
                    if (typeof window.renderizarVisorPdf === 'function') window.renderizarVisorPdf();
                }
                window.dispatchEvent(new CustomEvent('cat-alogo:pdf-cfg-actualizado', { detail: dataObj }));
            } else if (storageKey === 'cat_alogo_pdf_plantillas_v1') {
                if (document.getElementById('pdf-studio-root') && typeof window.renderizarSelectorPlantillasPdf === 'function') {
                    window.renderizarSelectorPlantillasPdf();
                }
            } else if (storageKey === 'cat_alogo_pedidos_especiales_v1' || storageKey === 'cat_alogo_especiales_cfg_v1') {
                if (document.getElementById('pe-module-root') && typeof window.renderizarTodoPedidosEspeciales === 'function') {
                    window.renderizarTodoPedidosEspeciales();
                }
                if (typeof window.actualizarBadgePedidosEspeciales === 'function') {
                    window.actualizarBadgePedidosEspeciales();
                }
            } else if (storageKey === 'cat_alogo_gdrive_state_v1') {
                window.dispatchEvent(new CustomEvent('cat-alogo:gdrive-actualizado', { detail: dataObj }));
            }
            } finally {
            state.aplicandoDesdeNube = false;
        }
    }

    function detenerListenersRemotos() {
        state.unsubs.forEach(u => { try { u(); } catch { /* ignore */ } });
        state.unsubs = [];
        state.conectado = false;
    }

    function iniciarListenersRemotos() {
        detenerListenersRemotos();
        if (!puedeSincronizarAhora() || !obtenerConfigSync().autoSync) return;

        const userDoc = state.db.collection('users').doc(state.uid);

        Object.entries(COLECCIONES_ARRAY).forEach(([storageKey, meta]) => {
            const unsub = userDoc.collection(meta.subcol).onSnapshot((snap) => {
                const lote = [];
                snap.docChanges().forEach((change) => {
                    if (change.doc.metadata.hasPendingWrites) return;
                    const data = change.doc.data();
                    if (!data) return;
                    if (data.deviceId && data.deviceId === getPcDeviceId()) return;
                    lote.push({ id: change.doc.id, data });
                });
                if (lote.length > 0) {
                    const huboCambios = fusionarLoteRemotoEnLocal(storageKey, meta, lote, true);
                    if (huboCambios) {
                        state.ultimaSync = new Date().toISOString();
                        guardarConfigSync({ ultimaSync: state.ultimaSync });
                        actualizarTarjetaSyncEnAjustes();
                    }
                }
            }, (err) => {
                console.warn(`Error en listener de ${meta.subcol}:`, err);
                state.ultimoError = `${meta.subcol}: ${err?.message || 'Error listener'}`;
                actualizarTarjetaSyncEnAjustes();
            });

            state.unsubs.push(unsub);
        });

        // Listeners en tiempo real para TODAS las configuraciones (Perfil, Alias/Medios, Tickets, PDF, Equipo)
        Object.entries(DOCUMENTOS_CONFIG).forEach(([storageKey, meta]) => {
            const unsubCfg = userDoc.collection('config').doc(meta.docId).onSnapshot((snap) => {
                if (!snap.exists || snap.metadata.hasPendingWrites) return;
                const data = snap.data();
                if (!data) return;
                const faltaEnLocal = !localStorage.getItem(storageKey);
                if (!faltaEnLocal && data.deviceId && data.deviceId === getPcDeviceId()) return;

                const valorFinal = meta.isArray
                    ? (Array.isArray(data.items) ? data.items : [])
                    : data;
                escribirLocalSilencioso(storageKey, valorFinal);
                state.ultimaSync = new Date().toISOString();
                guardarConfigSync({ ultimaSync: state.ultimaSync });
                actualizarTarjetaSyncEnAjustes();
            }, (err) => {
                console.warn(`Error en listener de config/${meta.docId}:`, err);
            });
            state.unsubs.push(unsubCfg);
        });

        state.conectado = true;
        actualizarTarjetaSyncEnAjustes();
    }

    /* --- 7. FORZAR SINCRONIZACIÓN BIDIRECCIONAL RÁPIDA (PUSH RECIENTE + PULL COMPLETO) --- */
    async function forzarSincronizacionBidireccional(silencioso = false) {
        if (state.forzandoSync) return;
        conectarConAuthActual();

        if (!puedeSincronizarAhora()) {
            if (!silencioso) {
                const motivo = !navigator.onLine
                    ? 'Sin conexión a internet.'
                    : (!state.uid ? 'No hay sesión de Firebase activa.' : 'Tu suscripción no figura activa.');
                alert(`⚠️ No se puede sincronizar ahora: ${motivo}`);
            }
            return;
        }

        state.forzandoSync = true;
        state.ultimoError = '';
        const btn = document.getElementById('btn-sync-forzar-ahora');
        if (btn) { btn.disabled = true; btn.textContent = '⏳ Sincronizando…'; }

        try {
            await procesarColaPendiente();

            const userDoc = state.db.collection('users').doc(state.uid);
            const hace7Dias = Date.now() - (7 * 86400000);
            let subidos = 0;
            let recibidos = 0;

            const keysPush = [
                { key: 'cat_alogo_productos_v1', subcol: 'inventario', build: construirPayloadProductoCompat, siempre: false },
                { key: 'cat_alogo_clientes_v1', subcol: 'clientes', build: construirPayloadClienteCompat, siempre: true },
                { key: 'cat_alogo_proveedores_v1', subcol: 'proveedores', build: construirPayloadProveedorCompat, siempre: true, omitirDemo: true },
                { key: 'cat_alogo_pedidos_v1', subcol: 'pedidos_proveedores', build: construirPayloadPedidoCompat, siempre: true },
                { key: 'cat_alogo_pedidos_especiales_v1', subcol: 'pedidos_especiales', build: (pe) => sanitizarParaFirestore({ ...pe, _deleted: false, updatedAtMs: Date.now(), updatedBy: 'web_pc', deviceId: getPcDeviceId() }), siempre: true },
                { key: 'cat_alogo_pos_ventas_v1', subcol: 'finanzas_ventas', build: construirPayloadVentaCompat, siempre: false },
                { key: 'cat_alogo_fin_movimientos_v1', subcol: 'finanzas_gastos', build: construirPayloadMovFinCompat, siempre: false },
                { key: 'cat_alogo_cuentas_pagar_v1', subcol: 'cuentas_pagar', build: construirPayloadCxpCompat, siempre: false }
            ];

            for (const cfg of keysPush) {
                const items = leerJson(cfg.key, []);
                const filtrar = items.filter((it, idx) => {
                    if (!it?.id) return false;
                    if (cfg.omitirDemo && esProveedorDemoSinUso(it)) return false;
                    if (cfg.siempre) return idx < 30 || it.estado === 'abierto' || it.abierto === true || it.estado === 'en_espera';
                    const ts = new Date(it.actualizadoEn || it.fecha || it.fechaApertura || it.fechaCreacion || 0).getTime() || 0;
                    return ts >= hace7Dias || idx < 15;
                });

                if (filtrar.length === 0) continue;
                const chunkSize = cfg.subcol === 'inventario' ? 80 : 200;
                for (let cIdx = 0; cIdx < filtrar.length; cIdx += chunkSize) {
                    const chunk = filtrar.slice(cIdx, cIdx + chunkSize);
                    const batch = state.db.batch();
                    for (const it of chunk) {
                        const ref = userDoc.collection(cfg.subcol).doc(String(it.id));
                        let itemEnviar = it;
                        if (cfg.subcol === 'inventario') {
                            itemEnviar = await subirImagenesBase64SiAplica('inventario', String(it.id), it);
                        }
                        batch.set(ref, cfg.build(itemEnviar), { merge: true });
                        subidos++;
                        if (cfg.subcol === 'cuentas_pagar') {
                            construirPayloadsAdelantosCxpCompat(it).forEach((ad) => {
                                const adRef = userDoc.collection('cuentas_pagar').doc(ad.docId);
                                batch.set(adRef, ad.data, { merge: true });
                                subidos++;
                            });
                        }
                        if (cfg.subcol === 'clientes') {
                            construirPayloadsCobrosClienteCompat(it).forEach((cob) => {
                                const cobRef = userDoc.collection('finanzas_gastos').doc(cob.docId);
                                batch.set(cobRef, cob.data, { merge: true });
                                subidos++;
                            });
                        }
                    }
                    await batch.commit();
                }
            }

            await publicarPunteroEstadoCajaMaestra();

            const colsPull = [
                'cat_alogo_productos_v1',
                'cat_alogo_clientes_v1',
                'cat_alogo_proveedores_v1',
                'cat_alogo_cuentas_pagar_v1',
                'cat_alogo_pedidos_v1',
                'cat_alogo_pedidos_especiales_v1',
                'cat_alogo_pos_turnos_v1',
                'cat_alogo_pos_ventas_v1',
                'cat_alogo_fin_movimientos_v1'
            ];

            for (const storageKey of colsPull) {
                const meta = COLECCIONES_ARRAY[storageKey];
                const snap = await userDoc.collection(meta.subcol).get();
                const lote = [];
                snap.forEach((doc) => {
                    lote.push({ id: doc.id, data: doc.data() });
                    recibidos++;
                });
                fusionarLoteRemotoEnLocal(storageKey, meta, lote, true);
            }

            for (const [storageKey, meta] of Object.entries(DOCUMENTOS_CONFIG)) {
                const cfgSnap = await userDoc.collection('config').doc(meta.docId).get();
                if (!cfgSnap.exists) continue;
                const cfgData = cfgSnap.data();
                if (!cfgData) continue;
                const faltaEnLocal = !localStorage.getItem(storageKey);
                if (!faltaEnLocal && cfgData.deviceId && cfgData.deviceId === getPcDeviceId()) continue;
                const valorFinal = meta.isArray
                    ? (Array.isArray(cfgData.items) ? cfgData.items : [])
                    : cfgData;
                escribirLocalSilencioso(storageKey, valorFinal);
                recibidos++;
            }

            if (!state.conectado && obtenerConfigSync().autoSync) {
                iniciarListenersRemotos();
            }

            state.ultimaSync = new Date().toISOString();
            guardarConfigSync({ ultimaSync: state.ultimaSync });
            actualizarTarjetaSyncEnAjustes();

            if (!silencioso) {
                alert(`✅ ¡Sincronización forzada completada!\n• Enviados a la nube: ${subidos} registro(s) recientes\n• Verificados desde la nube: ${recibidos} documento(s)\n• UID: ${state.uid}`);
            }
        } catch (err) {
            console.error('Error en forzarSincronizacionBidireccional:', err);
            state.ultimoError = err?.message || 'Error al sincronizar';
            actualizarTarjetaSyncEnAjustes();
            if (!silencioso) {
                alert(`❌ Error al forzar sincronización: ${state.ultimoError}`);
            }
        } finally {
            state.forzandoSync = false;
            if (btn) { btn.disabled = false; btn.textContent = '🔄 Forzar Sincronización Ahora'; }
        }
    }

    /* --- 8. SUBIDA Y DESCARGA COMPLETA --- */
    async function subirBovedaCompletaANube() {
        if (!puedeSincronizarAhora()) {
            alert('☁️ Inicia sesión con tu cuenta de Firebase para subir tu bóveda.');
            return;
        }

        const ok = confirm(
            '⬆️ ¿Subir toda tu Bóveda Local (productos, clientes, proveedores, pedidos, turnos de caja, ventas, gastos, cuentas por pagar y configuraciones) a tu espacio privado en Firestore?\n\n' +
            'Se usa merge: true para no borrar ningún campo exclusivo de la App Móvil.'
        );
        if (!ok) return;

        const btn = document.getElementById('btn-sync-subir-todo');
        if (btn) { btn.disabled = true; btn.textContent = '⏳ Subiendo lotes a Firestore…'; }

        try {
            const userDoc = state.db.collection('users').doc(state.uid);
            const myDeviceId = getPcDeviceId();
            let totalDocs = 0;

            for (const [storageKey, meta] of Object.entries(COLECCIONES_ARRAY)) {
                const items = leerJson(storageKey, []);
                if (!Array.isArray(items) || items.length === 0) continue;

                const chunkSize = (meta.subcol === 'cuentas_pagar' || meta.subcol === 'clientes') ? 150 : 400;
                for (let i = 0; i < items.length; i += chunkSize) {
                    const chunk = items.slice(i, i + chunkSize);
                    const batch = state.db.batch();

                    for (const item of chunk) {
                        if (meta.subcol === 'proveedores' && esProveedorDemoSinUso(item)) continue;
                        const docId = String(item[meta.idField] || `doc-${Date.now()}-${totalDocs}`);
                        const ref = userDoc.collection(meta.subcol).doc(docId);
                        let payload = item;
                        if (meta.subcol === 'inventario') {
                            payload = await subirImagenesBase64SiAplica(meta.subcol, docId, item);
                            payload = construirPayloadProductoCompat(payload);
                        } else if (meta.subcol === 'clientes') {
                            construirPayloadsCobrosClienteCompat(item).forEach((cob) => {
                                const cobRef = userDoc.collection('finanzas_gastos').doc(cob.docId);
                                batch.set(cobRef, cob.data, { merge: true });
                                totalDocs++;
                            });
                            payload = construirPayloadClienteCompat(item);
                        } else if (meta.subcol === 'proveedores') {
                            payload = construirPayloadProveedorCompat(item);
                        } else if (meta.subcol === 'pedidos_proveedores') {
                            payload = construirPayloadPedidoCompat(item);
                        } else if (meta.subcol === 'turnos_caja') {
                            payload = construirPayloadTurnoCompat(item);
                        } else if (meta.subcol === 'finanzas_ventas') {
                            payload = construirPayloadVentaCompat(item);
                        } else if (meta.subcol === 'finanzas_gastos') {
                            payload = construirPayloadMovFinCompat(item);
                        } else if (meta.subcol === 'cuentas_pagar') {
                            construirPayloadsAdelantosCxpCompat(item).forEach((ad) => {
                                const adRef = userDoc.collection('cuentas_pagar').doc(ad.docId);
                                batch.set(adRef, ad.data, { merge: true });
                                totalDocs++;
                            });
                            payload = construirPayloadCxpCompat(item);
                        } else {
                            payload = sanitizarParaFirestore({
                                ...item,
                                updatedAtMs: Date.now(),
                                updatedBy: 'web_pc',
                                deviceId: myDeviceId
                            });
                        }
                        batch.set(ref, payload, { merge: true });
                        totalDocs++;
                    }
                    await batch.commit();
                }
            }

            const cfgBatch = state.db.batch();
            for (const [storageKey, meta] of Object.entries(DOCUMENTOS_CONFIG)) {
                const val = leerJson(storageKey, null);
                if (!val) continue;
                const ref = userDoc.collection('config').doc(meta.docId);
                let payload = meta.isArray ? { items: Array.isArray(val) ? val : [] } : val;
                payload = await prepararPayloadConfigSeguro(meta.docId, payload);
                cfgBatch.set(ref, sanitizarParaFirestore({
                    ...payload,
                    updatedAtMs: Date.now(),
                    updatedBy: 'web_pc',
                    deviceId: myDeviceId
                }), { merge: true });
                totalDocs++;
            }
            await cfgBatch.commit();
            await publicarPunteroEstadoCajaMaestra();

            state.ultimaSync = new Date().toISOString();
            guardarConfigSync({ ultimaSync: state.ultimaSync });
            actualizarTarjetaSyncEnAjustes();
            alert(`✅ ¡Sincronización inicial completada! Se subieron ${totalDocs} documento(s) a users/${state.uid}.`);
        } catch (err) {
            console.error(err);
            state.ultimoError = err?.message || 'Error subiendo bóveda';
            actualizarTarjetaSyncEnAjustes();
            alert(`❌ Error al subir la bóveda: ${err.message}`);
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = '⬆️ Subir Bóveda'; }
        }
    }

    async function bajarBovedaDesdeNube() {
        if (!puedeSincronizarAhora()) {
            alert('☁️ Inicia sesión con Firebase para descargar tus datos desde la nube privada.');
            return;
        }

        const btn = document.getElementById('btn-sync-bajar-todo');
        if (btn) { btn.disabled = true; btn.textContent = '⏳ Descargando…'; }

        try {
            const userDoc = state.db.collection('users').doc(state.uid);
            let recibidos = 0;

            for (const [storageKey, meta] of Object.entries(COLECCIONES_ARRAY)) {
                const snap = await userDoc.collection(meta.subcol).get();
                const lote = [];
                snap.forEach((doc) => {
                    lote.push({ id: doc.id, data: doc.data() });
                    recibidos++;
                });
                fusionarLoteRemotoEnLocal(storageKey, meta, lote, false);
            }

            for (const [storageKey, meta] of Object.entries(DOCUMENTOS_CONFIG)) {
                const cfgSnap = await userDoc.collection('config').doc(meta.docId).get();
                if (!cfgSnap.exists || !cfgSnap.data()) continue;
                const cfgData = cfgSnap.data();
                const valorFinal = meta.isArray
                    ? (Array.isArray(cfgData.items) ? cfgData.items : [])
                    : cfgData;
                escribirLocalSilencioso(storageKey, valorFinal);
                recibidos++;
            }

            state.ultimaSync = new Date().toISOString();
            guardarConfigSync({ ultimaSync: state.ultimaSync });
            actualizarTarjetaSyncEnAjustes();
            alert(`✅ Descarga completada: se fusionaron ${recibidos} documento(s) en tu Bóveda IndexedDB.`);
        } catch (err) {
            console.error(err);
            state.ultimoError = err?.message || 'Error descargando bóveda';
            actualizarTarjetaSyncEnAjustes();
            alert(`❌ Error descargando desde Firestore: ${err.message}`);
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = '⬇️ Traer de la Nube'; }
        }
    }

    /* --- 9. PANEL DE CONTROL EN AJUSTES -> ☁️ NUBE & SINCRONIZACIÓN --- */
    function actualizarTarjetaSyncEnAjustes() {
        const anchor = document.getElementById('cfg-stage3-nube-anchor') || document.getElementById('cfg-panel-nube');
        if (!anchor) return;

        let card = document.getElementById('cfg-card-sync-privada');
        if (!card) {
            card = document.createElement('article');
            card.className = 'cfg-card';
            card.id = 'cfg-card-sync-privada';
            const col = anchor.querySelector('.cfg-col') || anchor;
            const cuentaCard = document.getElementById('cfg-card-cuenta-licencia');
            if (cuentaCard && cuentaCard.nextSibling) col.insertBefore(card, cuentaCard.nextSibling);
            else col.prepend(card);
        }

        const cfg = obtenerConfigSync();
        const cola = obtenerColaOffline();
        const ultimaTxt = (state.ultimaSync || cfg.ultimaSync)
            ? new Date(state.ultimaSync || cfg.ultimaSync).toLocaleString('es-AR')
            : 'Pendiente';

        const estadoBadge = state.conectado
            ? '<span class="cfg-badge-ok">● En Tiempo Real</span>'
            : (state.uid ? '<span class="cfg-badge-warn">● Pausado / Offline</span>' : '<span class="cfg-badge-soft">Modo Local</span>');

        const errHtml = state.ultimoError
            ? `<div style="margin-top:0.5rem; padding:0.5rem 0.7rem; border-radius:8px; background:#fef2f2; border:1px solid #fecaca; color:#b91c1c; font-size:0.75rem; font-weight:600;">⚠️ Último aviso: ${state.ultimoError}</div>`
            : '';

        card.innerHTML = `
            <div class="cfg-card-head">
                <div>
                    <h3>🔄 Sincronización Privada App ↔ PC (Firestore)</h3>
                    <p>Espejo bidireccional en vivo de stock, clientes, finanzas, proveedores, pedidos y turnos (<code>users/${state.uid || 'sin-sesion'}</code>).</p>
                </div>
                ${estadoBadge}
            </div>

            <div class="cfg-toggle-item">
                <div>
                    <strong>Sincronización automática en segundo plano</strong>
                    <small>Cola offline pendiente: <strong>${cola.length}</strong> operación(es) • Última sync: ${ultimaTxt}</small>
                </div>
                <label class="cfg-toggle-pill">
                    <input type="checkbox" id="chk-sync-priv-auto" ${cfg.autoSync ? 'checked' : ''}>
                    <span class="cfg-toggle-slider"></span>
                </label>
            </div>

            ${errHtml}

            <div class="cfg-cloud-card-row">
                <div>
                    <strong>Sincronización manual e inmediata</strong>
                    <small style="display:block; color:#64748b; margin-top:2px;">
                        Si abriste/cerraste caja, cargaste ventas o hiciste pedidos a proveedores y tardan en reflejarse, presiona "Forzar Sincronización".
                    </small>
                </div>
                <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
                    <button type="button" class="cfg-btn cfg-btn-primary cfg-btn-sm" id="btn-sync-forzar-ahora">🔄 Forzar Sincronización Ahora</button>
                    <button type="button" class="cfg-btn cfg-btn-light cfg-btn-sm" id="btn-sync-subir-todo">⬆️ Subir Bóveda</button>
                    <button type="button" class="cfg-btn cfg-btn-light cfg-btn-sm" id="btn-sync-bajar-todo">⬇️ Traer de la Nube</button>
                </div>
            </div>
        `;

        card.querySelector('#chk-sync-priv-auto')?.addEventListener('change', (e) => {
            guardarConfigSync({ autoSync: e.target.checked });
            if (e.target.checked) {
                iniciarListenersRemotos();
                procesarColaPendiente();
            } else {
                detenerListenersRemotos();
            }
            actualizarTarjetaSyncEnAjustes();
        });
        card.querySelector('#btn-sync-forzar-ahora')?.addEventListener('click', () => forzarSincronizacionBidireccional(false));
        card.querySelector('#btn-sync-subir-todo')?.addEventListener('click', subirBovedaCompletaANube);
        card.querySelector('#btn-sync-bajar-todo')?.addEventListener('click', bajarBovedaDesdeNube);

        // Tarjeta destacada independiente: Optimizador de Fotos & Rendimiento
        const col = anchor.querySelector('.cfg-col') || anchor;
        let cardOpt = document.getElementById('cfg-card-optimizar-fotos');
        if (!cardOpt) {
            cardOpt = document.createElement('article');
            cardOpt.className = 'cfg-card';
            cardOpt.id = 'cfg-card-optimizar-fotos';
            if (card.nextSibling) col.insertBefore(cardOpt, card.nextSibling);
            else col.appendChild(cardOpt);
        }

        const prodsCheck = leerJson('cat_alogo_productos_v1', []);
        const esB64 = (s) => typeof s === 'string' && s.startsWith('data:image/') && !s.startsWith('data:image/svg+xml');
        const cantPesados = Array.isArray(prodsCheck)
            ? prodsCheck.filter(p =>
                (Array.isArray(p?.imagenes) && p.imagenes.some(esB64)) ||
                (Array.isArray(p?.variantesDetalle) && p.variantesDetalle.some(v => esB64(v?.imagen_url)))
            ).length
            : 0;

        const hayPendientes = cantPesados > 0;
        cardOpt.style.border = hayPendientes ? '2px solid #f59e0b' : '1.5px solid #6ee7b7';
        cardOpt.style.background = hayPendientes
            ? 'linear-gradient(135deg, #fffbeb 0%, #ffffff 65%)'
            : 'linear-gradient(135deg, #ecfdf5 0%, #ffffff 65%)';

        cardOpt.innerHTML = `
            <div class="cfg-card-head">
                <div>
                    <h3 style="display:flex; align-items:center; gap:0.4rem;">
                        <span>⚡ Optimizador de Fotos &amp; Rendimiento</span>
                    </h3>
                    <p>Mantiene tu Punto de Venta (POS) e Inventario ultra rápidos incluso con miles de productos.</p>
                </div>
                <span class="${hayPendientes ? 'cfg-badge-warn' : 'cfg-badge-ok'}">
                    ${hayPendientes ? `⚠️ ${cantPesados} prod. por optimizar` : '✅ Catálogo 100% liviano'}
                </span>
            </div>

            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap:0.65rem; margin:0.75rem 0; font-size:0.77rem; color:#334155;">
                <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:10px; padding:0.65rem 0.75rem;">
                    <strong style="display:block; color:#0f172a; margin-bottom:3px;">🛠️ ¿Qué hace?</strong>
                    Convierte las fotos guardadas como texto pesado (Base64) a formato <strong>WebP liviano</strong> en tu nube y deja solo enlaces cortos en la PC.
                </div>
                <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:10px; padding:0.65rem 0.75rem;">
                    <strong style="display:block; color:#0f172a; margin-bottom:3px;">🚀 ¿Para qué sirve?</strong>
                    Reduce el peso de tu bóveda hasta un <strong>90%</strong>, elimina pausas o trabas al cobrar en el POS y acelera el inicio del sistema.
                </div>
                <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:10px; padding:0.65rem 0.75rem;">
                    <strong style="display:block; color:#0f172a; margin-bottom:3px;">🕒 ¿Cuándo usarlo?</strong>
                    Después de cargar muchos productos nuevos, pegar capturas (Ctrl+V), usar el Borrador IA o importar respaldos antiguos.
                </div>
            </div>

            <div class="cfg-cloud-card-row" style="margin-top:0.25rem; background:#ffffff; border:1px solid #e2e8f0; border-radius:10px; padding:0.7rem 0.85rem;">
                <div>
                    <strong>${hayPendientes ? `Se detectaron ${cantPesados} producto(s) con fotos sin optimizar` : 'Tus fotos ya están optimizadas y livianas'}</strong>
                    <small style="display:block; color:#64748b; margin-top:2px;">
                        No borra ninguna imagen ni pierde calidad visual. Requiere conexión a internet y sesión iniciada.
                    </small>
                </div>
                <button type="button"
                    class="cfg-btn cfg-btn-sm"
                    id="btn-sync-optimizar-fotos"
                    style="background:${hayPendientes ? '#d97706' : '#047857'}; color:#ffffff; border:none; font-weight:800; padding:0.55rem 1.05rem; box-shadow:0 3px 10px ${hayPendientes ? 'rgba(217,119,6,0.28)' : 'rgba(4,120,87,0.22)'}; white-space:nowrap;">
                    ⚡ ${hayPendientes ? `Optimizar ${cantPesados} Foto(s) Ahora` : 'Verificar y Optimizar Fotos'}
                </button>
            </div>
        `;

        cardOpt.querySelector('#btn-sync-optimizar-fotos')?.addEventListener('click', migrarFotosBase64AStorage);
    }

    /* --- 10. CONEXIÓN CON AUTH, INDEXEDDB, RED Y CAMBIO DE PESTAÑA --- */
    function conectarConAuthActual() {
        const authState = window.CatAlogoAuth?.getState?.();
        state.db = window.CatAlogoAuth?.getDb?.() || null;
        state.storage = window.CatAlogoAuth?.getStorage?.() || null;
        state.uid = authState?.uid || null;

        if (state.uid && state.db) {
            inicializarSnapshotsLocales();
            const provsLocales = leerJson('cat_alogo_proveedores_v1', []);
            const resDedup = deduplicarProveedoresSync(provsLocales, true);
            if (resDedup.eliminadosCount > 0) {
                escribirLocalSilencioso('cat_alogo_proveedores_v1', resDedup.listaLimpia, 'id');
            }

            const clisLocales = leerJson('cat_alogo_clientes_v1', []);
            if (Array.isArray(clisLocales) && clisLocales.length > 0) {
                let huboLimpiezaCli = false;
                const clisLimpios = clisLocales.map((cli) => {
                    if (!cli || !Array.isArray(cli.movimientos) || cli.movimientos.length <= 1) return cli;
                    const depurados = deduplicarMovimientosClienteSync(cli.movimientos);
                    if (depurados.length !== cli.movimientos.length) {
                        huboLimpiezaCli = true;
                        return { ...cli, movimientos: depurados };
                    }
                    return cli;
                });
                if (huboLimpiezaCli) {
                    escribirLocalSilencioso('cat_alogo_clientes_v1', clisLimpios, 'id');
                }
            }

            iniciarListenersRemotos();
            procesarColaPendiente();
        } else {
            detenerListenersRemotos();
        }
        actualizarTarjetaSyncEnAjustes();
    }

    window.addEventListener('cat-alogo:auth-cambiado', conectarConAuthActual);
    window.addEventListener('cat-alogo:suscripcion-actualizada', conectarConAuthActual);
    window.addEventListener('cat-alogo:boveda-idb-lista', inicializarSnapshotsLocales);
    window.addEventListener('online', () => {
        procesarColaPendiente();
        actualizarTarjetaSyncEnAjustes();
    });
    window.addEventListener('offline', actualizarTarjetaSyncEnAjustes);

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && puedeSincronizarAhora()) {
            procesarColaPendiente();
            if (!state.conectado && obtenerConfigSync().autoSync) {
                iniciarListenersRemotos();
            }
        }
    });

    document.addEventListener('click', (e) => {
        if (e.target.closest('.nav-link[data-vista="ajustes"]') || e.target.closest('[data-cfgtab="nube"]')) {
            setTimeout(actualizarTarjetaSyncEnAjustes, 120);
            setTimeout(actualizarTarjetaSyncEnAjustes, 450);
        }
    });

    document.addEventListener('DOMContentLoaded', () => {
        inicializarSnapshotsLocales();
        conectarConAuthActual();

        if (typeof window.renderizarEtapa3NubeCfg === 'function' && !window.renderizarEtapa3NubeCfg._conSyncPriv) {
            const _nubePrev = window.renderizarEtapa3NubeCfg;
            window.renderizarEtapa3NubeCfg = function (...args) {
                const res = _nubePrev.apply(this, args);
                actualizarTarjetaSyncEnAjustes();
                return res;
            };
            window.renderizarEtapa3NubeCfg._conSyncPriv = true;
        }
    });

    async function sincronizarAntesDeSalir() {
        if (!puedeSincronizarAhora()) return;
        try {
            await procesarColaPendiente();
            const userDoc = state.db.collection('users').doc(state.uid);
            const myDeviceId = getPcDeviceId();
            const batch = state.db.batch();
            let cant = 0;

            for (const [storageKey, meta] of Object.entries(DOCUMENTOS_CONFIG)) {
                const val = leerJson(storageKey, null);
                if (!val) continue;
                let payload = meta.isArray ? { items: Array.isArray(val) ? val : [] } : val;
                payload = await prepararPayloadConfigSeguro(meta.docId, payload);
                batch.set(
                    userDoc.collection('config').doc(meta.docId),
                    sanitizarParaFirestore({
                        ...payload,
                        updatedAtMs: Date.now(),
                        updatedBy: 'web_pc',
                        deviceId: myDeviceId
                    }),
                    { merge: true }
                );
                cant++;
            }
            if (cant > 0) await batch.commit();
        } catch (err) {
            console.warn('Error guardando configuraciones antes de cerrar sesión:', err);
        }
    }

    async function migrarFotosBase64AStorage() {
        if (!puedeSincronizarAhora() || !state.storage) {
            alert('☁️ Inicia sesión con conexión a internet para optimizar las fotos en Firebase Storage.');
            return;
        }

        const prods = leerJson('cat_alogo_productos_v1', []);
        const esBase64 = (s) => typeof s === 'string' && s.startsWith('data:image/') && !s.startsWith('data:image/svg+xml');
        const conBase64 = prods.filter(p =>
            (Array.isArray(p?.imagenes) && p.imagenes.some(esBase64)) ||
            (Array.isArray(p?.variantesDetalle) && p.variantesDetalle.some(v => esBase64(v?.imagen_url)))
        );

        if (conBase64.length === 0) {
            alert('✅ Tu catálogo ya está 100% optimizado: no quedan fotos pesadas Base64.');
            return;
        }

        const ok = confirm(
            `⚡ Se detectaron ${conBase64.length} producto(s) con fotos pesadas (Base64).\n\n` +
            `Se subirán en WebP liviano a tu Firebase Storage y se reemplazará el texto pesado por URLs cortas para acelerar el POS e Inventario.\n\n¿Comenzar ahora?`
        );
        if (!ok) return;

        const btn = document.getElementById('btn-sync-optimizar-fotos');
        let procesados = 0;
        const userInvCol = state.db.collection('users').doc(state.uid).collection('inventario');

        try {
            for (const p of conBase64) {
                procesados++;
                if (btn) {
                    btn.disabled = true;
                    btn.textContent = `⏳ Optimizando ${procesados}/${conBase64.length}…`;
                }
                const docId = String(p.id);
                const actualizado = await subirImagenesBase64SiAplica('inventario', docId, p);
                await userInvCol.doc(docId).set(construirPayloadProductoCompat(actualizado), { merge: true });
                // Pausa mínima para mantener el navegador 100% fluido durante la migración
                await new Promise(r => setTimeout(r, 30));
            }
            alert(`✅ ¡Listo! Se optimizaron ${procesados} producto(s). Recargá la página con Ctrl + F5 para ver el nuevo peso en memoria.`);
        } catch (err) {
            console.error('Error optimizando fotos Base64:', err);
            alert(`⚠️ Se optimizaron ${procesados} producto(s), pero ocurrió un error: ${err?.message || err}`);
        } finally {
            if (btn) {
                btn.disabled = false;
            }
            actualizarTarjetaSyncEnAjustes();
        }
    }

    window.CatAlogoSync = {
        forzarSincronizacion: () => forzarSincronizacionBidireccional(false),
        subirBovedaCompleta: subirBovedaCompletaANube,
        bajarBovedaDesdeNube,
        migrarFotosBase64AStorage,
        procesarColaPendiente,
        sincronizarAntesDeSalir,
        ajustarStockAtomico: (prodId, delta) => {
            if (!delta) return;
            encolarOperacion({ tipo: 'atomic', subcol: 'inventario', docId: String(prodId), field: 'stock', delta: Number(delta) });
            if (state.uid) programarProcesarCola(150);
        },
        ajustarDeudaAtomica: (cliId, delta) => {
            if (!delta) return;
            encolarOperacion({ tipo: 'atomic', subcol: 'clientes', docId: String(cliId), field: 'deuda', delta: Number(delta) });
            if (state.uid) programarProcesarCola(150);
        },
        obtenerEstado: () => ({
            conectado: state.conectado,
            uid: state.uid,
            colaPendiente: obtenerColaOffline().length,
            ultimaSync: state.ultimaSync || obtenerConfigSync().ultimaSync,
            ultimoError: state.ultimoError
        })
    };
})();

/* ==========================================================================
   FASE 4: SEMÁFORO DE SINCRONIZACIÓN EN BARRA SUPERIOR (🟢 / 🟡 / 🔴)
   ========================================================================== */
(function () {
    const PILL_ID = 'cat-sync-topbar-pill';

    function asegurarEstilosSemaforoSync() {
        if (document.getElementById('cat-sync-pill-styles')) return;
        const st = document.createElement('style');
        st.id = 'cat-sync-pill-styles';
        st.textContent = `
            #${PILL_ID} {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 5px 11px;
                border-radius: 999px;
                font-size: 0.74rem;
                font-weight: 700;
                cursor: pointer;
                border: 1px solid transparent;
                transition: transform 0.15s ease, box-shadow 0.15s ease;
                margin-left: 8px;
                white-space: nowrap;
                font-family: inherit;
            }
            #${PILL_ID}:hover { transform: translateY(-1px); box-shadow: 0 3px 10px rgba(15, 23, 42, 0.08); }
            #${PILL_ID}.st-ok { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
            #${PILL_ID}.st-warn { background: #fffbeb; color: #b45309; border-color: #fde68a; }
            #${PILL_ID}.st-err { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
        `;
        document.head.appendChild(st);
    }

    function obtenerContenedorBarraSuperior() {
        const titulo = document.getElementById('main-title');
        if (titulo && titulo.parentElement) return titulo.parentElement;
        return document.querySelector('header, .top-bar, .topbar, .dashboard-header');
    }

    function renderizarSemaforoTopbar() {
        asegurarEstilosSemaforoSync();
        const contenedor = obtenerContenedorBarraSuperior();
        if (!contenedor) return;

        let pill = document.getElementById(PILL_ID);
        if (!pill) {
            pill = document.createElement('button');
            pill.type = 'button';
            pill.id = PILL_ID;
            pill.addEventListener('click', () => {
                const info = window.CatAlogoSync?.obtenerEstado?.() || {};
                if (!navigator.onLine) {
                    alert('🔴 Sin conexión a internet.\nTus cambios se guardan en la Bóveda Local y se subirán apenas vuelva la red.');
                    return;
                }
                if (!info.uid) {
                    alert('🔴 Sin sesión activa.\nInicia sesión en Ajustes → Nube & Sincronización para activar el espejo con la App.');
                    return;
                }
                if (info.ultimoError) {
                    const reintentar = confirm(`🔴 Último error de sincronización:\n${info.ultimoError}\n\n¿Deseas forzar la sincronización ahora?`);
                    if (reintentar) window.CatAlogoSync?.forzarSincronizacion?.();
                    return;
                }
                window.CatAlogoSync?.forzarSincronizacion?.();
            });
            contenedor.appendChild(pill);
        }

        const info = window.CatAlogoSync?.obtenerEstado?.() || {};
        const online = navigator.onLine;
        const cola = Number(info.colaPendiente) || 0;

        if (!online) {
            pill.className = 'st-err';
            pill.textContent = cola > 0 ? `🔴 Sin red (${cola})` : '🔴 Sin conexión';
            pill.title = 'Sin internet. Clic para ver detalles.';
        } else if (!info.uid || info.ultimoError || !info.conectado) {
            pill.className = 'st-err';
            pill.textContent = !info.uid ? '🔴 Sin sesión' : '🔴 Sync pausada';
            pill.title = info.ultimoError || 'Clic para diagnosticar o reconectar.';
        } else if (cola > 0) {
            pill.className = 'st-warn';
            pill.textContent = `🟡 Pendiente (${cola})`;
            pill.title = 'Hay cambios en cola. Clic para forzar sincronización ahora.';
        } else {
            pill.className = 'st-ok';
            pill.textContent = '🟢 Sincronizado';
            pill.title = 'App y PC en tiempo real. Clic para forzar sincronización manual.';
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        renderizarSemaforoTopbar();
        setInterval(() => {
            if (!document.hidden) renderizarSemaforoTopbar();
        }, 5000);
    });
    window.addEventListener('online', renderizarSemaforoTopbar);
    window.addEventListener('offline', renderizarSemaforoTopbar);
    window.addEventListener('cat-alogo:auth-cambiado', renderizarSemaforoTopbar);
    window.addEventListener('cat-alogo:suscripcion-actualizada', renderizarSemaforoTopbar);
    window.addEventListener('cat-alogo:turno-actualizado', () => setTimeout(renderizarSemaforoTopbar, 250));
})();

