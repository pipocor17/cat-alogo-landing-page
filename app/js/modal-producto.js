/* ==========================================================================
   MÓDULO: MODAL DE CREACIÓN, EDICIÓN, VARIANTES Y ELIMINACIÓN DE PRODUCTOS
   (CON PEGADO CTRL+V, DRAG & DROP, COMPRESIÓN, DECIMALES EXACTOS, UNIDADES,
    ETIQUETA PERSONALIZABLE, FOTO Y PRECIO OFERTA OPCIONALES POR VARIANTE)
   ========================================================================== */

const MAX_IMAGENES_WEB = 5;
const STORAGE_KEY_PRODUCTOS = 'cat_alogo_productos_v1';
const COLORES_VARIANTES_DEFAULT = ['#1e3a8a', '#0f766e', '#d97706', '#6366f1', '#be185d', '#4d7c0f'];

let modalProductoCargado = false;
let modalVarianteCargado = false;
let familiaActiva = 'unidad';
let galeriaImagenes = [];
let productoEditandoId = null;
let varianteEditandoRef = { prodId: null, varIdx: null };
let varianteImagenActual = '';
let comboItemsDraft = [];
let pasteListenerRegistrado = false;

window.bovedaProductos = JSON.parse(localStorage.getItem(STORAGE_KEY_PRODUCTOS) || '[]');

const UNIDADES_POR_FAMILIA = {
    unidad:    { step: '1',     label: 'Stock Inicial (U)',            opciones: ['Unidad', 'Pack', 'Caja / Bulto', 'Docena'] },
    peso:      { step: '0.001', label: 'Stock Inicial (Kg / L)',       opciones: ['Kilogramo (Kg)', 'Gramo (g)', 'Litro (L)', 'Mililitro (ml)'] },
    longitud:  { step: '0.001', label: 'Stock Inicial (m / m²)',       opciones: ['Metro (m)', 'Centímetro (cm)', 'Metro Cuadrado (m²)'] },
    variantes: { step: '1',     label: 'Stock por Variante',           opciones: ['Unidad', 'Par', 'Pack', 'Caja / Bulto', 'Kilogramo (Kg)', 'Gramo (g)', 'Litro (L)', 'Mililitro (ml)', 'Metro (m)'] },
    combo:     { step: '1',     label: 'Stock Virtual Armable (Auto)', opciones: ['Pack', 'Unidad', 'Caja / Bulto'] }
};

/* ==========================================================================
   MOTOR CENTRAL DE COMBOS / PACKS (STOCK VIRTUAL, COSTO REAL Y AHORRO)
   ========================================================================== */
window.CatAlogoCombos = (function () {
    function esCombo(prod) {
        return Boolean(prod && (prod.esCombo === true || prod.familiaMedicion === 'combo') && Array.isArray(prod.comboItems) && prod.comboItems.length > 0);
    }

    function resolverComponente(item, listaProductos) {
        const lista = Array.isArray(listaProductos) ? listaProductos : (window.bovedaProductos || []);
        const prod = lista.find(p => String(p.id) === String(item.prodId));
        if (!prod) {
            return {
                faltante: true,
                prod: null,
                variante: null,
                varIdx: null,
                nombre: item.nombre || 'Producto eliminado',
                sku: item.varSku || item.sku || '',
                unidad: item.unidad || 'u.',
                stockDisp: 0,
                precioVenta: 0,
                costoUnit: 0
            };
        }

        const pNormPadre = Number(prod.precioNormal ?? prod.precio) || 0;
        const pOfPadre = Number(prod.precioOferta) || 0;
        const ventaPadre = (pOfPadre > 0 && pOfPadre < pNormPadre) ? pOfPadre : pNormPadre;
        const costoPadre = Math.max(0, Number(prod.precioCosto ?? prod.precio_costo) || 0);
        const abrev = typeof window.obtenerAbrevUnidad === 'function' ? window.obtenerAbrevUnidad(prod.unidadMedida) : 'u.';

        const buscaVar = (item.varIdx !== null && item.varIdx !== undefined) || Boolean(item.varSku) || Boolean(item.varNombre);
        if (buscaVar && Array.isArray(prod.variantesDetalle) && prod.variantesDetalle.length > 0) {
            let vIdx = -1;
            const skuBusc = String(item.varSku || '').trim().toLowerCase();
            if (skuBusc) {
                vIdx = prod.variantesDetalle.findIndex(v => String(v?.sku || '').trim().toLowerCase() === skuBusc);
            }
            if (vIdx === -1 && item.varIdx !== null && item.varIdx !== undefined && prod.variantesDetalle[item.varIdx]) {
                const nomItem = String(item.varNombre || '').trim().toLowerCase();
                if (!nomItem || String(prod.variantesDetalle[item.varIdx].nombre || '').trim().toLowerCase() === nomItem) {
                    vIdx = item.varIdx;
                }
            }
            if (vIdx === -1 && item.varNombre) {
                vIdx = prod.variantesDetalle.findIndex(v => String(v?.nombre || '').trim().toLowerCase() === String(item.varNombre).trim().toLowerCase());
            }

            if (vIdx !== -1 && prod.variantesDetalle[vIdx]) {
                const v = prod.variantesDetalle[vIdx];
                const vNorm = Number(v.precio) > 0 ? Number(v.precio) : pNormPadre;
                const vOf = Number(v.precioOferta) || 0;
                const vVenta = (vOf > 0 && vOf < vNorm) ? vOf : vNorm;
                const vCosto = Number(v.precioCosto) > 0 ? Number(v.precioCosto) : costoPadre;
                return {
                    faltante: false,
                    prod,
                    variante: v,
                    varIdx: vIdx,
                    nombre: `${prod.nombre} (${v.nombre})`,
                    sku: v.sku || prod.sku || '',
                    unidad: abrev,
                    stockDisp: Math.max(0, Number(v.stock) || 0),
                    precioVenta: vVenta,
                    costoUnit: vCosto
                };
            }
        }

        return {
            faltante: false,
            prod,
            variante: null,
            varIdx: null,
            nombre: prod.nombre || item.nombre || 'Producto',
            sku: prod.sku || '',
            unidad: abrev,
            stockDisp: Math.max(0, Number(prod.stock) || 0),
            precioVenta: ventaPadre,
            costoUnit: costoPadre
        };
    }

    function calcularMetricasCombo(prodOrItems, listaProductos) {
        const items = Array.isArray(prodOrItems)
            ? prodOrItems
            : (Array.isArray(prodOrItems?.comboItems) ? prodOrItems.comboItems : []);

        if (items.length === 0) {
            return { stockArmable: 0, costoTotal: 0, precioSeparado: 0, faltantes: [], detalle: [] };
        }

        const demandaPorClave = new Map();
        const detalle = [];
        const faltantes = [];
        let costoTotal = 0;
        let precioSeparado = 0;

        items.forEach((it) => {
            const cant = Math.max(0.001, Number(it.cantidad) || 1);
            const res = resolverComponente(it, listaProductos);
            if (res.faltante) faltantes.push(res.nombre);

            costoTotal += res.costoUnit * cant;
            precioSeparado += res.precioVenta * cant;
            detalle.push({
                prodId: String(it.prodId),
                varIdx: res.varIdx,
                varSku: res.variante ? String(res.variante.sku || '') : '',
                varNombre: res.variante ? String(res.variante.nombre || '') : '',
                nombre: res.nombre,
                sku: res.sku,
                unidad: res.unidad,
                cantidad: cant,
                stockDisp: res.stockDisp,
                precioVenta: res.precioVenta,
                costoUnit: res.costoUnit,
                faltante: res.faltante
            });

            const clave = res.variante ? `${it.prodId}::${res.varIdx}` : `${it.prodId}::main`;
            const prev = demandaPorClave.get(clave) || { req: 0, stock: res.stockDisp, faltante: res.faltante };
            prev.req += cant;
            prev.stock = res.stockDisp;
            prev.faltante = prev.faltante || res.faltante;
            demandaPorClave.set(clave, prev);
        });

        let stockArmable = Infinity;
        demandaPorClave.forEach((d) => {
            if (d.faltante || d.req <= 0) {
                stockArmable = 0;
            } else {
                stockArmable = Math.min(stockArmable, Math.floor((d.stock + 1e-9) / d.req));
            }
        });
        if (!isFinite(stockArmable) || stockArmable < 0) stockArmable = 0;

        return {
            stockArmable,
            costoTotal: Math.round(costoTotal * 100) / 100,
            precioSeparado: Math.round(precioSeparado * 100) / 100,
            faltantes,
            detalle
        };
    }

    function recalcularCombosEnBoveda(listaProductos) {
        const lista = Array.isArray(listaProductos) ? listaProductos : (window.bovedaProductos || []);
        let cambios = 0;
        lista.forEach((p) => {
            if (!esCombo(p)) return;
            const m = calcularMetricasCombo(p, lista);
            if (p.stock !== m.stockArmable || Number(p.precioCosto || 0) !== m.costoTotal || Number(p.precioSeparado || 0) !== m.precioSeparado) {
                p.stock = m.stockArmable;
                p.precioCosto = m.costoTotal;
                p.precioSeparado = m.precioSeparado;
                cambios++;
            }
        });
        return cambios;
    }

    function construirTextoDescripcion(detalle) {
        if (!Array.isArray(detalle) || detalle.length === 0) return '';
        return 'Incluye: ' + detalle.map(d => `${d.cantidad} ${d.unidad} × ${d.nombre}`).join(' + ');
    }

    return { esCombo, resolverComponente, calcularMetricasCombo, recalcularCombosEnBoveda, construirTextoDescripcion };
})();

/* ==========================================================================
   MOTOR CENTRAL DE PRECIO MAYORISTA INTELIGENTE (INVENTARIO, POS, PDF Y WEB)
   ========================================================================== */
window.CatAlogoMayorista = (function () {
    function obtenerPrecioMayorista(prod, varIdx = null) {
        if (!prod) return 0;
        const tieneVar = varIdx !== null && varIdx !== undefined
            && Array.isArray(prod.variantesDetalle)
            && prod.variantesDetalle[varIdx];
        if (tieneVar) {
            const pvMay = Number(prod.variantesDetalle[varIdx].precioMayorista) || 0;
            if (pvMay > 0) return Math.round(pvMay * 100) / 100;
        }
        const pMay = Number(prod.precioMayorista) || 0;
        return pMay > 0 ? Math.round(pMay * 100) / 100 : 0;
    }

    function obtenerConfigMayorista(prod, varIdx = null) {
        const precioMayorista = obtenerPrecioMayorista(prod, varIdx);
        const minCant = Math.max(0, Math.round((Number(prod?.mayoristaMinCant) || 0) * 1000) / 1000);
        const combinarVariantes = prod?.mayoristaCombinarVariantes !== false;
        return {
            habilitado: precioMayorista > 0,
            precioMayorista,
            minCant,
            combinarVariantes
        };
    }

    function evaluarMargenMayorista(precioMayorista, precioCosto) {
        const pMay = Math.max(0, Number(precioMayorista) || 0);
        const pCos = Math.max(0, Number(precioCosto) || 0);
        if (pMay <= 0 || pCos <= 0) {
            return { ganancia: 0, margenPct: 0, estado: 'sin_costo' };
        }
        const ganancia = Math.round((pMay - pCos) * 100) / 100;
        const margenPct = Math.round(((ganancia / pMay) * 100) * 10) / 10;
        let estado = 'sano';
        if (ganancia < 0) estado = 'perdida';
        else if (margenPct < 15) estado = 'bajo';
        return { ganancia, margenPct, estado };
    }

    function resolverTarifaItem({ prod, varIdx = null, cantidad = 1, cantidadAcumuladaProducto = null, cliente = null, modoManual = null }) {
        const tieneVar = varIdx !== null && varIdx !== undefined
            && Array.isArray(prod?.variantesDetalle)
            && prod.variantesDetalle[varIdx];
        const vObj = tieneVar ? prod.variantesDetalle[varIdx] : null;

        const pNormPadre = Number(prod?.precioNormal ?? prod?.precio) || 0;
        const pOfPadre = Number(prod?.precioOferta) || 0;
        const precioNormal = (vObj && Number(vObj.precio) > 0) ? Number(vObj.precio) : pNormPadre;
        const precioOferta = vObj ? (Number(vObj.precioOferta) || 0) : pOfPadre;
        const tieneOferta = precioOferta > 0 && precioOferta < precioNormal;
        const precioPublico = tieneOferta ? precioOferta : precioNormal;

        const cfg = obtenerConfigMayorista(prod, varIdx);
        if (!cfg.habilitado) {
            return {
                precioFinal: precioPublico,
                tipoTarifa: tieneOferta ? 'oferta' : 'normal',
                motivo: tieneOferta ? 'oferta' : 'normal',
                esMayorista: false,
                elegibleMayorista: false,
                cumpleAutomatico: false,
                ganoOferta: false,
                precioNormalRef: precioNormal,
                precioOfertaRef: precioOferta,
                precioMayoristaRef: 0,
                precioPublicoRef: precioPublico,
                minCant: 0,
                combinarVariantes: true,
                ahorroUnit: 0
            };
        }

        const esProdConVars = Array.isArray(prod?.variantesDetalle) && prod.variantesDetalle.length > 0;
        const cantEval = (esProdConVars && cfg.combinarVariantes && cantidadAcumuladaProducto !== null)
            ? Math.max(0, Number(cantidadAcumuladaProducto) || 0)
            : Math.max(0, Number(cantidad) || 0);

        const cumpleMinimo = cfg.minCant > 0 && (cantEval + 1e-6 >= cfg.minCant);
        const esClienteMayorista = String(cliente?.perfilComercial || 'minorista').toLowerCase() === 'mayorista';
        const cumpleAutomatico = cumpleMinimo || esClienteMayorista;

        let quiereMayorista = false;
        let motivo = tieneOferta ? 'oferta' : 'normal';

        if (modoManual === 'mayorista') {
            quiereMayorista = true;
            motivo = cumpleAutomatico ? (esClienteMayorista ? 'cliente_mayorista' : 'cantidad_minima') : 'manual';
        } else if (modoManual === 'minorista') {
            quiereMayorista = false;
            motivo = 'manual_minorista';
        } else if (esClienteMayorista) {
            quiereMayorista = true;
            motivo = 'cliente_mayorista';
        } else if (cumpleMinimo) {
            quiereMayorista = true;
            motivo = 'cantidad_minima';
        }

        // Regla "Mejor precio disponible": nunca cobrar mayorista más caro que una oferta activa
        if (quiereMayorista && tieneOferta && precioOferta < cfg.precioMayorista) {
            return {
                precioFinal: precioOferta,
                tipoTarifa: 'oferta',
                motivo: 'mejor_precio_oferta',
                esMayorista: false,
                elegibleMayorista: true,
                cumpleAutomatico,
                ganoOferta: true,
                precioNormalRef: precioNormal,
                precioOfertaRef: precioOferta,
                precioMayoristaRef: cfg.precioMayorista,
                precioPublicoRef: precioPublico,
                minCant: cfg.minCant,
                combinarVariantes: cfg.combinarVariantes,
                ahorroUnit: 0
            };
        }

        if (quiereMayorista) {
            const ahorroUnit = Math.max(0, Math.round((precioNormal - cfg.precioMayorista) * 100) / 100);
            return {
                precioFinal: cfg.precioMayorista,
                tipoTarifa: 'mayorista',
                motivo,
                esMayorista: true,
                elegibleMayorista: true,
                cumpleAutomatico,
                ganoOferta: false,
                precioNormalRef: precioNormal,
                precioOfertaRef: precioOferta,
                precioMayoristaRef: cfg.precioMayorista,
                precioPublicoRef: precioPublico,
                minCant: cfg.minCant,
                combinarVariantes: cfg.combinarVariantes,
                ahorroUnit
            };
        }

        return {
            precioFinal: precioPublico,
            tipoTarifa: tieneOferta ? 'oferta' : 'normal',
            motivo,
            esMayorista: false,
            elegibleMayorista: true,
            cumpleAutomatico,
            ganoOferta: false,
            precioNormalRef: precioNormal,
            precioOfertaRef: precioOferta,
            precioMayoristaRef: cfg.precioMayorista,
            precioPublicoRef: precioPublico,
            minCant: cfg.minCant,
            combinarVariantes: cfg.combinarVariantes,
            ahorroUnit: 0
        };
    }

    return {
        obtenerPrecioMayorista,
        obtenerConfigMayorista,
        evaluarMargenMayorista,
        resolverTarifaItem
    };
})();

function guardarBovedaLocal() {
    try {
        localStorage.setItem(STORAGE_KEY_PRODUCTOS, JSON.stringify(window.bovedaProductos));
    } catch (err) {
        console.warn('Límite de localStorage alcanzado:', err);
        alert('⚠️ El almacenamiento local temporal está cerca del límite. Reduce la cantidad de fotos por producto mientras migramos las imágenes a IndexedDB.');
    }
}

function escaparHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function obtenerEtiquetaVarianteProd(prod) {
    const raw = String(prod?.etiquetaVariante || '').trim();
    return raw || 'Variantes';
}

function sincronizarChipsEtiquetaVariante(valorActual) {
    const limpio = String(valorActual || '').trim().toLowerCase();
    document.querySelectorAll('#var-label-presets .var-label-chip').forEach(btn => {
        const esActivo = String(btn.getAttribute('data-var-label') || '').toLowerCase() === limpio;
        btn.style.background = esActivo ? '#1e3a8a' : '#ffffff';
        btn.style.color = esActivo ? '#ffffff' : '#334155';
        btn.style.borderColor = esActivo ? '#1e3a8a' : '#cbd5e1';
    });
    const lblVar = document.getElementById('label-prod-variantes');
    if (lblVar) {
        const nom = String(valorActual || 'Variantes').trim() || 'Variantes';
        lblVar.textContent = `INGRESA ${nom.toUpperCase()} (SEPARADOS POR COMA)`;
    }
}

function obtenerPrecioBaseProducto(prod) {
    const tieneOferta = prod.precioOferta > 0 && prod.precioOferta < prod.precioNormal;
    return tieneOferta ? prod.precioOferta : (Number(prod.precioNormal) || 0);
}

window.obtenerAbrevUnidad = function(unidadMedida) {
    const raw = String(unidadMedida || 'Unidad').trim().toLowerCase();
    if (raw.includes('kilogramo') || raw === 'kg') return 'kg';
    if (raw.includes('gramo') || raw === 'g') return 'g';
    if (raw.includes('mililitro') || raw === 'ml') return 'ml';
    if (raw.includes('litro') || raw === 'l') return 'L';
    if (raw.includes('cuadrado') || raw.includes('m²') || raw === 'm2') return 'm²';
    if (raw.includes('centímetro') || raw.includes('centimetro') || raw === 'cm') return 'cm';
    if (raw.includes('metro') || raw === 'm') return 'm';
    if (raw.includes('pack')) return 'pack';
    if (raw.includes('caja') || raw.includes('bulto')) return 'bulto';
    if (raw.includes('docena')) return 'doc.';
    if (raw.includes('par')) return 'par';
    return 'u.';
};

window.formatearStockProducto = function(valor, familiaMedicion = 'unidad', unidadMedida = 'Unidad') {
    const num = Math.round((Number(valor) || 0) * 1000) / 1000;
    const abrev = window.obtenerAbrevUnidad(unidadMedida);
    const esFraccionable3Dec = ['kg', 'L', 'm', 'm²'].includes(abrev) || familiaMedicion === 'peso' || familiaMedicion === 'longitud';

    if (num === 0) return '0';
    if (esFraccionable3Dec && !Number.isInteger(num)) return num.toFixed(3);
    if (!Number.isInteger(num)) return String(num);
    return String(num);
};

(function activarAutoSeleccionCamposNumericos() {
    if (window.__autoSelectNumericReady) return;
    window.__autoSelectNumericReady = true;

    document.addEventListener('mousedown', (e) => {
        const el = e.target;
        if (!el || el.tagName !== 'INPUT' || el.type !== 'number' || el.readOnly || el.disabled) return;

        const rect = el.getBoundingClientRect();
        const clicEnFlechas = (rect.right - e.clientX) <= 26;

        if (clicEnFlechas) {
            el.dataset.skipAutoSelect = '1';
        } else {
            delete el.dataset.skipAutoSelect;
            el.dataset.selectOnMouseUp = '1';
        }
    });

    document.addEventListener('mouseup', (e) => {
        const el = e.target;
        if (!el || el.tagName !== 'INPUT' || el.type !== 'number') return;

        if (el.dataset.selectOnMouseUp === '1') {
            delete el.dataset.selectOnMouseUp;
            requestAnimationFrame(() => {
                if (document.activeElement === el) el.select();
            });
        }
        delete el.dataset.skipAutoSelect;
    });

    document.addEventListener('focusin', (e) => {
        const el = e.target;
        if (!el || el.tagName !== 'INPUT' || el.type !== 'number' || el.readOnly || el.disabled) return;
        if (el.dataset.skipAutoSelect === '1' || el.dataset.selectOnMouseUp === '1') return;

        el.select();
    });
})();


/* ==========================================================================
   MOTOR DE OPTIMIZACIÓN Y AUTO-LOCALIZACIÓN DE IMÁGENES (ETAPA B)
   ========================================================================== */
function mostrarEstadoCargaImagen(tipo, mensaje, targetId = 'img-upload-status') {
    const box = document.getElementById(targetId);
    if (!box) return;

    if (!mensaje) {
        box.style.display = 'none';
        box.textContent = '';
        return;
    }

    const estilos = {
        info:    { bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8' },
        success: { bg: '#ecfdf5', border: '#a7f3d0', color: '#047857' },
        warn:    { bg: '#fffbeb', border: '#fde68a', color: '#b45309' },
        error:   { bg: '#fef2f2', border: '#fecaca', color: '#b91c1c' }
    };
    const est = estilos[tipo] || estilos.info;

    box.style.display = 'block';
    box.style.background = est.bg;
    box.style.border = `1px solid ${est.border}`;
    box.style.color = est.color;
    box.innerHTML = mensaje;
}

function comprimirBlobImagenALocal(blob, maxLado = 900, calidad = 0.84) {
    return new Promise((resolve, reject) => {
        if (!blob) return reject(new Error('Archivo de imagen vacío'));

        const urlObj = URL.createObjectURL(blob);
        const img = new Image();

        img.onload = () => {
            URL.revokeObjectURL(urlObj);
            const natW = img.naturalWidth || 1;
            const natH = img.naturalHeight || 1;
            const escala = Math.min(1, maxLado / Math.max(natW, natH));

            const w = Math.max(1, Math.round(natW * escala));
            const h = Math.max(1, Math.round(natH * escala));

            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, w, h);

            let dataUrl = '';
            try {
                dataUrl = canvas.toDataURL('image/webp', calidad);
            } catch (_) {
                dataUrl = '';
            }
            if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
                dataUrl = canvas.toDataURL('image/jpeg', calidad);
            }
            resolve(dataUrl);
        };

        img.onerror = () => {
            URL.revokeObjectURL(urlObj);
            reject(new Error('No se pudo leer la imagen'));
        };

        img.src = urlObj;
    });
}

async function procesarArchivosImagenParaGaleria(archivos, origenLabel = 'equipo') {
    const lista = Array.from(archivos || []).filter(f => f && (!f.type || f.type.startsWith('image/')));
    if (lista.length === 0) return;

    let agregadas = 0;
    mostrarEstadoCargaImagen('info', '⏳ Optimizando imagen para tu Bóveda Local...');

    for (const file of lista) {
        if (galeriaImagenes.length >= MAX_IMAGENES_WEB) {
            mostrarEstadoCargaImagen('warn', `⚠️ Límite alcanzado: máximo ${MAX_IMAGENES_WEB} fotos por producto.`);
            break;
        }
        try {
            const dataUrlLocal = await comprimirBlobImagenALocal(file);
            galeriaImagenes.push(dataUrlLocal);
            agregadas++;
        } catch (err) {
            console.warn('Error comprimiendo imagen:', err);
        }
    }

    renderizarGaleriaSlots();
    if (agregadas > 0) {
        mostrarEstadoCargaImagen(
            'success',
            `✅ ${agregadas === 1 ? 'Imagen guardada' : `${agregadas} imágenes guardadas`} en Bóveda Local desde ${origenLabel} (100% compatible con PDF y PNG).`
        );
    }
}

async function descargarBlobDesdeUrlConTimeout(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
        const resp = await fetch(url, { mode: 'cors', signal: controller.signal });
        if (!resp.ok) return null;
        const blob = await resp.blob();
        if (!blob || blob.size === 0) return null;
        if (blob.type && !blob.type.startsWith('image/') && blob.type !== 'application/octet-stream') {
            return null;
        }
        return blob;
    } catch (_) {
        return null;
    } finally {
        clearTimeout(timeout);
    }
}

async function intentarLocalizarUrlExterna(url) {
    const candidatos = [
        url,
        `https://wsrv.nl/?url=${encodeURIComponent(url)}&output=png`,
        `https://corsproxy.io/?${encodeURIComponent(url)}`
    ];

    for (const candidato of candidatos) {
        const blob = await descargarBlobDesdeUrlConTimeout(candidato);
        if (!blob) continue;
        try {
            return await comprimirBlobImagenALocal(blob);
        } catch (_) { /* probar siguiente */ }
    }
    return null;
}

function registrarListenerPegadoGlobal() {
    if (pasteListenerRegistrado) return;
    document.addEventListener('paste', async (e) => {
        const modalVarAbierto = document.getElementById('modal-editar-variante')?.classList.contains('active');
        const modalProdAbierto = document.getElementById('modal-nuevo-producto')?.classList.contains('active');
        if (!modalVarAbierto && !modalProdAbierto) return;

        const items = Array.from(e.clipboardData?.items || []);
        const archivosImg = items
            .filter(it => it.type && it.type.startsWith('image/'))
            .map(it => it.getAsFile())
            .filter(Boolean);

        if (archivosImg.length === 0) return;
        e.preventDefault();

        if (modalVarAbierto) {
            mostrarEstadoCargaImagen('info', '⏳ Optimizando foto pegada para esta variante...', 'var-img-status');
            try {
                varianteImagenActual = await comprimirBlobImagenALocal(archivosImg[0]);
                renderizarPreviewFotoVariante();
                mostrarEstadoCargaImagen('success', '✅ Foto de variante pegada desde portapapeles (Ctrl + V).', 'var-img-status');
            } catch (err) {
                console.warn('Error pegando imagen en variante:', err);
                mostrarEstadoCargaImagen('error', '❌ No se pudo procesar la imagen pegada.', 'var-img-status');
            }
            return;
        }

        if (modalProdAbierto) {
            await procesarArchivosImagenParaGaleria(archivosImg, 'portapapeles (Ctrl + V)');
        }
    });
    pasteListenerRegistrado = true;
}

function asegurarVariantesDetalle(prod) {
    if (!Array.isArray(prod.variantes) || prod.variantes.length === 0) {
        prod.variantesDetalle = [];
        return;
    }

    const precioBase = obtenerPrecioBaseProducto(prod);
    let huboCambios = false;

    if (!Array.isArray(prod.variantesDetalle) || prod.variantesDetalle.length === 0) {
        const stockBase = Number(prod.stock) || 0;
        prod.variantesDetalle = prod.variantes.map((nombreVar, idx) => ({
            nombre: nombreVar,
            sku: `${prod.sku}-${String(nombreVar).toUpperCase().replace(/[^A-Z0-9]/g, '')}`,
            stock: stockBase,
            precio: precioBase,
            precioOferta: 0,
            precioCosto: Number(prod.precioCosto) > 0 ? Number(prod.precioCosto) : null,
            color: COLORES_VARIANTES_DEFAULT[idx % COLORES_VARIANTES_DEFAULT.length],
            imagen_url: ''
        }));
        prod.stock = prod.variantesDetalle.reduce((acc, v) => acc + (Number(v.stock) || 0), 0);
        huboCambios = true;
    } else {
        prod.variantesDetalle.forEach((v, idx) => {
            if (typeof v.precio !== 'number' || isNaN(v.precio)) {
                v.precio = precioBase;
                huboCambios = true;
            }
            if (v.precioOferta === undefined || v.precioOferta === null || isNaN(Number(v.precioOferta))) {
                v.precioOferta = 0;
                huboCambios = true;
            }
            if (!v.color) {
                v.color = COLORES_VARIANTES_DEFAULT[idx % COLORES_VARIANTES_DEFAULT.length];
                huboCambios = true;
            }
            if (typeof v.imagen_url !== 'string') {
                v.imagen_url = '';
                huboCambios = true;
            }
        });
    }

    if (huboCambios) guardarBovedaLocal();
}

async function asegurarModalCargado() {
    if (modalProductoCargado) return true;
    try {
        const resp = await fetch('modales/modal-producto.html');
        if (!resp.ok) throw new Error('No se encontró app/modales/modal-producto.html');
        const html = await resp.text();

        const container = document.getElementById('modals-container') || document.body;
        container.insertAdjacentHTML('beforeend', html);

        inicializarEventosModalProducto();
        modalProductoCargado = true;
        return true;
    } catch (err) {
        console.error(err);
        alert('Error cargando el modal de producto. Asegúrate de abrir con Live Server.');
        return false;
    }
}

async function asegurarModalVarianteCargado() {
    if (modalVarianteCargado) return true;
    try {
        const resp = await fetch('modales/modal-variante.html');
        if (!resp.ok) throw new Error('No se encontró app/modales/modal-variante.html');
        const html = await resp.text();

        const container = document.getElementById('modals-container') || document.body;
        container.insertAdjacentHTML('beforeend', html);

        inicializarEventosModalVariante();
        modalVarianteCargado = true;
        return true;
    } catch (err) {
        console.error(err);
        alert('Error cargando el modal de variante. Verifica que exista app/modales/modal-variante.html.');
        return false;
    }
}

function renderizarPreviewFotoVariante() {
    const imgEl = document.getElementById('var-img-preview');
    const emptyEl = document.getElementById('var-img-empty');
    const btnQuitar = document.getElementById('btn-var-quitar-img');
    if (!imgEl || !emptyEl || !btnQuitar) return;

    if (varianteImagenActual) {
        imgEl.src = varianteImagenActual;
        imgEl.style.display = 'block';
        emptyEl.style.display = 'none';
        btnQuitar.style.display = 'inline-flex';
    } else {
        imgEl.src = '';
        imgEl.style.display = 'none';
        emptyEl.style.display = 'block';
        btnQuitar.style.display = 'none';
    }
}

/* ==========================================================================
   MODAL DE EDICIÓN DE VARIANTE INDIVIDUAL
   ========================================================================== */
async function abrirModalEditarVariante(prodId, varIdx) {
    const prod = window.bovedaProductos.find(p => String(p.id) === String(prodId));
    if (!prod) return;

    asegurarVariantesDetalle(prod);
    const variante = prod.variantesDetalle[varIdx];
    if (!variante) return;

    const listo = await asegurarModalVarianteCargado();
    if (!listo) return;

    varianteEditandoRef = { prodId: prod.id, varIdx };

    document.getElementById('modal-var-title').textContent = `Editar Variante • ${variante.nombre}`;
    document.getElementById('modal-var-parent').textContent = `${prod.nombre} (${prod.sku})`;
    document.getElementById('var-edit-nombre').value = variante.nombre || '';
    document.getElementById('var-edit-sku').value = variante.sku || '';
    document.getElementById('var-edit-precio').value = variante.precio ?? obtenerPrecioBaseProducto(prod);

    const inpOferta = document.getElementById('var-edit-precio-oferta');
    if (inpOferta) {
        inpOferta.value = Number(variante.precioOferta) > 0 ? Number(variante.precioOferta) : '';
    }

    const inpCosto = document.getElementById('var-edit-costo');
    if (inpCosto) {
        inpCosto.value = (variante.precioCosto !== null && variante.precioCosto !== undefined && Number(variante.precioCosto) > 0)
            ? Number(variante.precioCosto)
            : '';
    }

    asegurarCampoMayoristaModalVariante();
    const inpVarMay = document.getElementById('var-edit-precio-mayorista');
    if (inpVarMay) {
        inpVarMay.value = Number(variante.precioMayorista) > 0 ? Number(variante.precioMayorista) : '';
        inpVarMay.placeholder = Number(prod.precioMayorista) > 0
            ? `Hereda $${Number(prod.precioMayorista).toLocaleString('es-AR')}`
            : 'Opcional (hereda del padre)';
    }

    document.getElementById('var-edit-stock').value = variante.stock ?? 0;

    varianteImagenActual = typeof variante.imagen_url === 'string' ? variante.imagen_url.trim() : '';
    const inpVarUrl = document.getElementById('input-var-img-url');
    if (inpVarUrl) inpVarUrl.value = '';
    mostrarEstadoCargaImagen('', '', 'var-img-status');
    renderizarPreviewFotoVariante();

    const colorActual = (variante.color || '#1e3a8a').toLowerCase();
    document.getElementById('var-edit-color').value = colorActual;
    document.getElementById('var-color-hex').textContent = colorActual.toUpperCase();

    document.querySelectorAll('#var-color-swatches .swatch-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-color').toLowerCase() === colorActual);
    });

    const overlay = document.getElementById('modal-editar-variante');
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function cerrarModalEditarVariante() {
    const overlay = document.getElementById('modal-editar-variante');
    if (overlay) overlay.classList.remove('active');
    document.body.style.overflow = '';
    varianteEditandoRef = { prodId: null, varIdx: null };
    varianteImagenActual = '';
}

function inicializarEventosModalVariante() {
    const overlay = document.getElementById('modal-editar-variante');
    const btnCerrar = document.getElementById('btn-cerrar-modal-var');
    const btnCancelar = document.getElementById('btn-cancelar-modal-var');
    const btnEliminar = document.getElementById('btn-eliminar-variante');
    const form = document.getElementById('form-editar-variante');
    const inputColor = document.getElementById('var-edit-color');
    const hexLabel = document.getElementById('var-color-hex');

    registrarListenerPegadoGlobal();

    btnCerrar.addEventListener('click', cerrarModalEditarVariante);
    btnCancelar.addEventListener('click', cerrarModalEditarVariante);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) cerrarModalEditarVariante();
    });

    const inputVarFile = document.getElementById('input-var-img-file');
    if (inputVarFile) {
        inputVarFile.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            inputVarFile.value = '';
            if (!file) return;
            mostrarEstadoCargaImagen('info', '⏳ Optimizando foto de variante...', 'var-img-status');
            try {
                varianteImagenActual = await comprimirBlobImagenALocal(file);
                renderizarPreviewFotoVariante();
                mostrarEstadoCargaImagen('success', '✅ Foto cargada y lista para guardar.', 'var-img-status');
            } catch (err) {
                console.warn('Error cargando foto de variante:', err);
                mostrarEstadoCargaImagen('error', '❌ No se pudo leer la imagen seleccionada.', 'var-img-status');
            }
        });
    }

    const btnAplicarUrlVar = document.getElementById('btn-var-aplicar-url');
    if (btnAplicarUrlVar) {
        btnAplicarUrlVar.addEventListener('click', async () => {
            const inp = document.getElementById('input-var-img-url');
            const url = (inp?.value || '').trim();
            if (!url) return;

            const txtOrig = btnAplicarUrlVar.textContent;
            btnAplicarUrlVar.disabled = true;
            btnAplicarUrlVar.textContent = '⏳...';
            mostrarEstadoCargaImagen('info', '⏳ Descargando imagen...', 'var-img-status');

            try {
                const dataUrlLocal = await intentarLocalizarUrlExterna(url);
                if (dataUrlLocal) {
                    varianteImagenActual = dataUrlLocal;
                    if (inp) inp.value = '';
                    renderizarPreviewFotoVariante();
                    mostrarEstadoCargaImagen('success', '✅ Foto guardada en tu Bóveda Local.', 'var-img-status');
                } else {
                    mostrarEstadoCargaImagen(
                        'error',
                        '🚫 Esta web bloquea descargas externas. Haz clic derecho → "Copiar imagen" y pégala aquí con <strong>Ctrl + V</strong>.',
                        'var-img-status'
                    );
                }
            } finally {
                btnAplicarUrlVar.disabled = false;
                btnAplicarUrlVar.textContent = txtOrig;
            }
        });
    }

    const btnQuitarVarImg = document.getElementById('btn-var-quitar-img');
    if (btnQuitarVarImg) {
        btnQuitarVarImg.addEventListener('click', () => {
            varianteImagenActual = '';
            renderizarPreviewFotoVariante();
            mostrarEstadoCargaImagen('info', 'ℹ️ Se quitará la foto propia (usará la portada del producto).', 'var-img-status');
        });
    }

    inputColor.addEventListener('input', (e) => {
        const val = e.target.value.toLowerCase();
        hexLabel.textContent = val.toUpperCase();
        document.querySelectorAll('#var-color-swatches .swatch-btn').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-color').toLowerCase() === val);
        });
    });

    document.querySelectorAll('#var-color-swatches .swatch-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const color = btn.getAttribute('data-color');
            inputColor.value = color;
            hexLabel.textContent = color.toUpperCase();
            document.querySelectorAll('#var-color-swatches .swatch-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });

    // Evitar guardado accidental con Enter al escanear el SKU de una variante
    form.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        const target = e.target;
        if (!target || target.tagName === 'TEXTAREA') return;
        if (target.tagName === 'BUTTON' || (target.tagName === 'INPUT' && (target.type === 'submit' || target.type === 'button'))) {
            return;
        }

        e.preventDefault();

        if (target.id === 'var-edit-sku') {
            window.CatAlogoAjustes?.reproducirBeepScanner?.();
            target.style.transition = 'box-shadow 0.2s ease, border-color 0.2s ease';
            target.style.borderColor = '#10b981';
            target.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.22)';
            setTimeout(() => {
                target.style.borderColor = '';
                target.style.boxShadow = '';
            }, 900);
            target.blur();
        }
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const { prodId, varIdx } = varianteEditandoRef;
        const prod = window.bovedaProductos.find(p => String(p.id) === String(prodId));
        if (!prod || !prod.variantesDetalle || !prod.variantesDetalle[varIdx]) return;

        const nombre = document.getElementById('var-edit-nombre').value.trim();
        const sku = document.getElementById('var-edit-sku').value.trim();
        const precio = Math.max(0, parseFloat(document.getElementById('var-edit-precio').value) || 0);
        const ofertaRaw = document.getElementById('var-edit-precio-oferta')?.value;
        const precioOferta = ofertaRaw ? Math.max(0, parseFloat(ofertaRaw) || 0) : 0;
        const costoRaw = document.getElementById('var-edit-costo')?.value;
        const precioCosto = (costoRaw !== undefined && costoRaw !== '' && !isNaN(parseFloat(costoRaw)))
            ? Math.max(0, parseFloat(costoRaw))
            : null;
        const mayRaw = document.getElementById('var-edit-precio-mayorista')?.value;
        const precioMayorista = (mayRaw !== undefined && mayRaw !== '' && !isNaN(parseFloat(mayRaw)))
            ? Math.max(0, parseFloat(mayRaw))
            : 0;
        const stock = Math.max(0, parseInt(document.getElementById('var-edit-stock').value, 10) || 0);
        const color = document.getElementById('var-edit-color').value || '#1e3a8a';

        prod.variantesDetalle[varIdx] = {
            ...prod.variantesDetalle[varIdx],
            nombre,
            sku,
            precio,
            precioOferta,
            precioCosto,
            precioMayorista,
            stock,
            color,
            imagen_url: varianteImagenActual || ''
        };
        prod.variantes = prod.variantesDetalle.map(v => v.nombre);
        prod.stock = prod.variantesDetalle.reduce((acc, v) => acc + (Number(v.stock) || 0), 0);
        prod.actualizadoEn = new Date().toISOString();

        guardarBovedaLocal();
        renderizarProductosCreados();
        cerrarModalEditarVariante();
    });

    btnEliminar.addEventListener('click', () => {
        const { prodId, varIdx } = varianteEditandoRef;
        const prod = window.bovedaProductos.find(p => String(p.id) === String(prodId));
        if (!prod || !prod.variantesDetalle || !prod.variantesDetalle[varIdx]) return;

        const nombreVar = prod.variantesDetalle[varIdx].nombre;
        if (!confirm(`¿Eliminar la variante "${nombreVar}" de "${prod.nombre}"?`)) return;

        prod.variantesDetalle.splice(varIdx, 1);
        prod.variantes = prod.variantesDetalle.map(v => v.nombre);
        prod.stock = prod.variantesDetalle.reduce((acc, v) => acc + (Number(v.stock) || 0), 0);

        guardarBovedaLocal();
        renderizarProductosCreados();
        cerrarModalEditarVariante();
    });
}

function asegurarCampoMayoristaModalVariante() {
    if (document.getElementById('var-edit-precio-mayorista')) return;
    const inpOf = document.getElementById('var-edit-precio-oferta') || document.getElementById('var-edit-costo');
    const grupo = inpOf?.closest('.form-group, .field-group, div');
    if (!grupo) return;

    const wrap = document.createElement('div');
    wrap.className = grupo.className || 'form-group';
    wrap.innerHTML = `
        <label for="var-edit-precio-mayorista" style="font-size:0.75rem; font-weight:700; color:#4338ca;">🏷️ Precio Mayorista propio ($)</label>
        <input type="number" id="var-edit-precio-mayorista" min="0" step="0.01" placeholder="Opcional (hereda del padre)">
    `;
    grupo.insertAdjacentElement('afterend', wrap);
}

function asegurarBloqueMayoristaModalProd() {
    if (document.getElementById('box-reglas-mayorista')) return;
    const inpMay = document.getElementById('prod-precio-mayorista');
    const calcEl = document.getElementById('calc-ganancia');
    if (!inpMay || !calcEl) return;

    let barNode = calcEl;
    while (barNode && barNode.parentElement && !barNode.parentElement.contains(inpMay)) {
        barNode = barNode.parentElement;
    }
    if (!barNode || !barNode.parentElement) return;

    const box = document.createElement('div');
    box.id = 'box-reglas-mayorista';
    box.style.cssText = 'display:none; flex-direction:column; gap:0.55rem; margin-top:0.65rem; padding:0.7rem 0.8rem; border-radius:10px; background:#eef2ff; border:1px solid #c7d2fe;';
    box.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap;">
            <strong style="font-size:0.73rem; color:#3730a3; letter-spacing:0.02em;">🏷️ REGLAS DE PRECIO MAYORISTA</strong>
            <span id="calc-may-margen-badge" style="font-size:0.7rem; font-weight:800; padding:2px 8px; border-radius:999px; background:#ffffff; color:#4338ca; border:1px solid #c7d2fe;">—</span>
        </div>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:0.55rem; align-items:end;">
            <div>
                <label for="prod-mayorista-min" style="display:block; font-size:0.71rem; font-weight:700; color:#312e81; margin-bottom:0.2rem;">Mín. Mayorista (cant.)</label>
                <input type="number" id="prod-mayorista-min" min="0" step="any" placeholder="Vacío = manual en POS" style="width:100%; padding:0.42rem 0.55rem; border:1px solid #a5b4fc; border-radius:8px; background:#ffffff; font-size:0.78rem; font-weight:700; color:#0f172a;">
            </div>
            <div style="background:#ffffff; border:1px solid #e0e7ff; border-radius:8px; padding:0.38rem 0.55rem; font-size:0.71rem; line-height:1.3;">
                <div style="color:#64748b;">Ahorro vs Normal</div>
                <strong id="calc-may-ahorro-txt" style="color:#3730a3; font-size:0.78rem;">—</strong>
            </div>
        </div>
        <div style="font-size:0.69rem; color:#4338ca;">
            Si ingresás un mínimo (ej: <strong>6</strong>), el POS activa Mayorista automáticamente al llegar a esa cantidad.
        </div>
        <label id="wrap-prod-may-combinar" style="display:none; align-items:center; gap:0.45rem; font-size:0.73rem; font-weight:700; color:#312e81; cursor:pointer; padding-top:0.2rem; border-top:1px dashed #c7d2fe;">
            <input type="checkbox" id="prod-mayorista-combinar" checked>
            <span>🧩 Sumar cantidades combinando variantes (ej: 2 S + 3 M + 1 L = 6)</span>
        </label>
    `;

    barNode.insertAdjacentElement('afterend', box);
}

    /* ==========================================================================
    MODAL DE CREACIÓN / EDICIÓN DE PRODUCTO PRINCIPAL
   ========================================================================== */
async function abrirModalNuevoProducto() {
    const listo = await asegurarModalCargado();
    if (!listo) return;

    productoEditandoId = null;
    resetearFormularioProducto();

    if (typeof window.sincronizarSelectProveedoresInventario === 'function') {
        window.sincronizarSelectProveedoresInventario();
    }

    document.getElementById('modal-prod-title').textContent = 'Crear Nuevo Producto';
    document.getElementById('btn-guardar-prod').textContent = '💾 Guardar Producto';

    const overlay = document.getElementById('modal-nuevo-producto');
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
}

async function abrirModalEditarProducto(idProducto) {
    const prod = window.bovedaProductos.find(p => String(p.id) === String(idProducto));
    if (!prod) return;

    const listo = await asegurarModalCargado();
    if (!listo) return;

    productoEditandoId = prod.id;
    resetearFormularioProducto();

    document.getElementById('modal-prod-title').textContent = `Editar Producto • ${prod.sku}`;
    document.getElementById('btn-guardar-prod').textContent = '✅ Guardar Cambios';

    const esComboProd = Boolean(prod.esCombo || prod.familiaMedicion === 'combo');
    familiaActiva = esComboProd
        ? 'combo'
        : (prod.familiaMedicion || (prod.variantes && prod.variantes.length > 0 ? 'variantes' : 'unidad'));
    comboItemsDraft = esComboProd && Array.isArray(prod.comboItems)
        ? prod.comboItems.map(it => ({ ...it }))
        : [];
    document.querySelectorAll('.family-card').forEach(c => {
        c.classList.toggle('active', c.getAttribute('data-family') === familiaActiva);
    });
    actualizarSegunFamilia(familiaActiva);

    const etiquetaVar = obtenerEtiquetaVarianteProd(prod);
    const inpEtiqueta = document.getElementById('prod-etiqueta-variante');
    if (inpEtiqueta) inpEtiqueta.value = etiquetaVar;
    sincronizarChipsEtiquetaVariante(etiquetaVar);

    if (prod.variantes && prod.variantes.length > 0) {
        document.getElementById('prod-variantes').value = prod.variantes.join(', ');
        actualizarVistaPreviaVariantes();
    }

    document.getElementById('prod-nombre').value = prod.nombre || '';
    document.getElementById('prod-sku').value = prod.sku || '';

    if (typeof sincronizarUIconCategorias === 'function') {
        sincronizarUIconCategorias(prod.categoria || 'General');
    }
    document.getElementById('prod-categoria').value = prod.categoria || 'General';

    document.getElementById('prod-descripcion').value = prod.descripcion || '';
    document.getElementById('prod-precio-normal').value = prod.precioNormal || '';
    document.getElementById('prod-precio-oferta').value = prod.precioOferta || '';
    document.getElementById('prod-precio-costo').value = prod.precioCosto || '';
    document.getElementById('prod-precio-mayorista').value = prod.precioMayorista || '';
    asegurarBloqueMayoristaModalProd();
    const inpMayMin = document.getElementById('prod-mayorista-min');
    if (inpMayMin) inpMayMin.value = Number(prod.mayoristaMinCant) > 0 ? Number(prod.mayoristaMinCant) : '';
    const chkMayComb = document.getElementById('prod-mayorista-combinar');
    if (chkMayComb) chkMayComb.checked = prod.mayoristaCombinarVariantes !== false;
    document.getElementById('prod-unidad').value = prod.unidadMedida || 'Unidad';

    const proveedorActual = prod.proveedor === 'Sin proveedor' ? '' : (prod.proveedor || '');
    if (typeof window.sincronizarSelectProveedoresInventario === 'function') {
        window.sincronizarSelectProveedoresInventario(proveedorActual);
    }
    document.getElementById('prod-proveedor').value = proveedorActual;

    document.getElementById('prod-stock').value = window.formatearStockProducto(prod.stock ?? 0, familiaActiva, prod.unidadMedida);
    document.getElementById('prod-umbral').value = prod.umbralCritico ?? '';
    document.getElementById('prod-publicar-web').checked = !!prod.publicarWeb;
    document.getElementById('prod-incluir-pdf').checked = prod.incluirPdf !== false;

    galeriaImagenes = Array.isArray(prod.imagenes) ? [...prod.imagenes] : [];
    renderizarGaleriaSlots();
    if (familiaActiva === 'combo') {
        renderizarConstructorCombo();
    }
    calcularRentabilidadEnVivo();

    const tieneUrlExterna = galeriaImagenes.some(src => /^https?:\/\//i.test(String(src || '')));
    if (tieneUrlExterna) {
        mostrarEstadoCargaImagen(
            'warn',
            '🌐 Este producto tiene una foto cargada por enlace externo. Si falla al exportar PNG/PDF, quítala y pégala aquí con <strong>Ctrl + V</strong> para guardarla en tu Bóveda Local.'
        );
    }

    document.getElementById('modal-save-summary').innerHTML =
        `✏️ Editando ficha <strong>${escaparHtml(prod.sku)}</strong> en la Bóveda Local`;

    const overlay = document.getElementById('modal-nuevo-producto');
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function cerrarModalNuevoProducto() {
    const overlay = document.getElementById('modal-nuevo-producto');
    if (overlay) overlay.classList.remove('active');
    document.body.style.overflow = '';
    productoEditandoId = null;
}

function eliminarProductoBoveda(idProducto) {
    const prod = window.bovedaProductos.find(p => String(p.id) === String(idProducto));
    if (!prod) return;

    const confirmado = confirm(`¿Seguro que deseas eliminar "${prod.nombre}" (SKU: ${prod.sku}) de tu inventario? Esta acción no se puede deshacer.`);
    if (!confirmado) return;

    window.bovedaProductos = window.bovedaProductos.filter(p => String(p.id) !== String(idProducto));
    guardarBovedaLocal();
    renderizarProductosCreados();
}

function alternarVisibilidadProducto(idProducto) {
    const prod = window.bovedaProductos.find(p => String(p.id) === String(idProducto));
    if (!prod) return;

    const nuevo = !(prod.publicarWeb !== undefined ? !!prod.publicarWeb : prod.visible !== false);
    prod.publicarWeb = nuevo;
    prod.visible = nuevo;
    prod.visibleWeb = nuevo;
    prod.publicado = nuevo;
    guardarBovedaLocal();
    renderizarProductosCreados();
}

function alternarVisibilidadPdfProducto(idProducto) {
    const prod = window.bovedaProductos.find(p => String(p.id) === String(idProducto));
    if (!prod) return;

    const nuevo = !(prod.incluirPdf !== false);
    prod.incluirPdf = nuevo;
    prod.visiblePdf = nuevo;
    prod.enCatalogo = nuevo;
    guardarBovedaLocal();
    renderizarProductosCreados();
}

function agregarVarianteRapida(idProducto) {
    const prod = window.bovedaProductos.find(p => String(p.id) === String(idProducto));
    if (!prod) return;

    const nombreVar = prompt(`Nueva opción para "${prod.nombre}" (ej: XL, Rojo, 42, 500 g.):`);
    if (!nombreVar || !nombreVar.trim()) return;

    const limpio = nombreVar.trim();
    asegurarVariantesDetalle(prod);

    const stockStr = prompt(`Stock inicial para "${limpio}":`, '10');
    const stockInicial = Math.max(0, parseInt(stockStr, 10) || 0);
    const precioBase = obtenerPrecioBaseProducto(prod);
    const colorDefault = COLORES_VARIANTES_DEFAULT[prod.variantesDetalle.length % COLORES_VARIANTES_DEFAULT.length];

    prod.variantes.push(limpio);
    prod.variantesDetalle.push({
        nombre: limpio,
        sku: `${prod.sku}-${limpio.toUpperCase().replace(/[^A-Z0-9]/g, '')}`,
        stock: stockInicial,
        precio: precioBase,
        precioOferta: 0,
        precioCosto: Number(prod.precioCosto) > 0 ? Number(prod.precioCosto) : null,
        color: colorDefault,
        imagen_url: ''
    });
    prod.stock = prod.variantesDetalle.reduce((acc, v) => acc + (Number(v.stock) || 0), 0);

    guardarBovedaLocal();
    renderizarProductosCreados();
}

function actualizarStockVarianteBoveda(idProducto, varIdx, delta) {
    const prod = window.bovedaProductos.find(p => String(p.id) === String(idProducto));
    if (!prod) return;

    asegurarVariantesDetalle(prod);
    const variante = prod.variantesDetalle[varIdx];
    if (!variante) return;

    const nuevoStock = Math.max(0, (Number(variante.stock) || 0) + delta);
    variante.stock = nuevoStock;
    prod.stock = prod.variantesDetalle.reduce((acc, v) => acc + (Number(v.stock) || 0), 0);

    guardarBovedaLocal();

    const abrev = window.obtenerAbrevUnidad(prod.unidadMedida);
    const stockTxt = window.formatearStockProducto(prod.stock, prod.familiaMedicion, prod.unidadMedida);

    const card = document.querySelector(`.inv-product-card[data-prod-id="${prod.id}"]`);
    if (card) {
        const valSpan = card.querySelector(`.step-val[data-var-idx="${varIdx}"]`);
        if (valSpan) valSpan.textContent = nuevoStock;

        const totalEl = card.querySelector('.prod-total-stock-val');
        if (totalEl) totalEl.textContent = `${stockTxt} ${abrev}`;

        const sumaEl = card.querySelector('.prod-variants-sum');
        if (sumaEl) sumaEl.textContent = `${stockTxt} ${abrev}`;
    }

    if (typeof sincronizarUIconCategorias === 'function') {
        sincronizarUIconCategorias();
    }
}

function inicializarEventosModalProducto() {
    const overlay = document.getElementById('modal-nuevo-producto');
    const btnCerrar = document.getElementById('btn-cerrar-modal-prod');
    const btnCancelar = document.getElementById('btn-cancelar-modal-prod');
    const form = document.getElementById('form-nuevo-producto');

    btnCerrar.addEventListener('click', cerrarModalNuevoProducto);
    btnCancelar.addEventListener('click', cerrarModalNuevoProducto);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) cerrarModalNuevoProducto();
    });

    const btnAbrirCatModal = document.getElementById('btn-abrir-gestor-cat-modal');
    if (btnAbrirCatModal) {
        btnAbrirCatModal.addEventListener('click', () => {
            if (typeof abrirModalGestorCategorias === 'function') {
                abrirModalGestorCategorias();
            }
        });
    }

    const selectCat = document.getElementById('prod-categoria');
    const boxCatRapida = document.getElementById('box-nueva-cat-rapida');
    const inputCatRapida = document.getElementById('input-cat-rapida');
    const btnGuardarCatRapida = document.getElementById('btn-guardar-cat-rapida');
    const btnCancelarCatRapida = document.getElementById('btn-cancelar-cat-rapida');
    let ultimaCategoriaValida = 'General';

    if (selectCat && boxCatRapida) {
        selectCat.addEventListener('change', () => {
            if (selectCat.value === '__nueva__') {
                boxCatRapida.style.display = 'flex';
                inputCatRapida.value = '';
                inputCatRapida.focus();
            } else {
                ultimaCategoriaValida = selectCat.value;
                boxCatRapida.style.display = 'none';
            }
        });

        const confirmarNuevaCategoriaRapida = () => {
            const nueva = inputCatRapida.value.trim();
            if (!nueva) {
                inputCatRapida.focus();
                return;
            }
            const creada = typeof registrarCategoriaSiNoExiste === 'function'
                ? registrarCategoriaSiNoExiste(nueva)
                : nueva;
            ultimaCategoriaValida = creada;
            if (typeof sincronizarUIconCategorias === 'function') {
                sincronizarUIconCategorias(creada);
            }
            boxCatRapida.style.display = 'none';
        };

        btnGuardarCatRapida.addEventListener('click', confirmarNuevaCategoriaRapida);
        inputCatRapida.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                confirmarNuevaCategoriaRapida();
            } else if (e.key === 'Escape') {
                selectCat.value = ultimaCategoriaValida;
                boxCatRapida.style.display = 'none';
            }
        });

        btnCancelarCatRapida.addEventListener('click', () => {
            selectCat.value = ultimaCategoriaValida;
            boxCatRapida.style.display = 'none';
        });
    }

    const familyCards = document.querySelectorAll('.family-card');
    familyCards.forEach(card => {
        card.addEventListener('click', () => {
            familyCards.forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            familiaActiva = card.getAttribute('data-family');
            actualizarSegunFamilia(familiaActiva);
        });
    });

    // Chips rápidos + texto libre para etiqueta de variante
    document.getElementById('var-label-presets')?.addEventListener('click', (e) => {
        const chip = e.target.closest('.var-label-chip');
        if (!chip) return;
        const val = chip.getAttribute('data-var-label') || 'Variantes';
        const inp = document.getElementById('prod-etiqueta-variante');
        if (inp) inp.value = val;
        sincronizarChipsEtiquetaVariante(val);
        actualizarVistaPreviaVariantes();
    });

    document.getElementById('prod-etiqueta-variante')?.addEventListener('input', (e) => {
        sincronizarChipsEtiquetaVariante(e.target.value);
        actualizarVistaPreviaVariantes();
    });

    document.getElementById('prod-variantes').addEventListener('input', actualizarVistaPreviaVariantes);
    inicializarEventosConstructorCombo();

    document.getElementById('btn-gen-sku').addEventListener('click', () => {
        document.getElementById('prod-sku').value = generarSkuAleatorio();
    });

    document.getElementById('btn-scan-sku').addEventListener('click', () => {
        alert('Escáner por cámara web disponible al conectar el módulo de lectura de códigos de barras.');
    });

    const imgTabs = document.querySelectorAll('.img-tab');
    imgTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            imgTabs.forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.img-mode-panel').forEach(p => p.classList.remove('active'));

            tab.classList.add('active');
            const mode = tab.getAttribute('data-img-mode');
            document.getElementById(`panel-img-${mode}`).classList.add('active');
        });
    });

    const inputFiles = document.getElementById('input-file-imagenes');
    inputFiles.addEventListener('change', async (e) => {
        await procesarArchivosImagenParaGaleria(e.target.files, 'tu equipo');
        inputFiles.value = '';
    });

    const dropzone = document.getElementById('dropzone-imagenes');
    if (dropzone) {
        dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.style.borderColor = '#0f766e';
            dropzone.style.background = '#f0fdfa';
        });
        dropzone.addEventListener('dragleave', () => {
            dropzone.style.borderColor = '';
            dropzone.style.background = '';
        });
        dropzone.addEventListener('drop', async (e) => {
            e.preventDefault();
            dropzone.style.borderColor = '';
            dropzone.style.background = '';
            if (e.dataTransfer?.files?.length) {
                await procesarArchivosImagenParaGaleria(e.dataTransfer.files, 'arrastrar y soltar');
            }
        });
    }

    registrarListenerPegadoGlobal();

    const btnAgregarUrl = document.getElementById('btn-agregar-url');
    btnAgregarUrl.addEventListener('click', async () => {
        const inputUrl = document.getElementById('input-url-imagen');
        const url = inputUrl.value.trim();
        if (!url) return;

        if (galeriaImagenes.length >= MAX_IMAGENES_WEB) {
            mostrarEstadoCargaImagen('warn', `⚠️ Límite alcanzado: máximo ${MAX_IMAGENES_WEB} imágenes por producto.`);
            return;
        }

        const txtOriginal = btnAgregarUrl.textContent;
        btnAgregarUrl.disabled = true;
        btnAgregarUrl.textContent = '⏳...';
        mostrarEstadoCargaImagen('info', '⏳ Descargando y guardando imagen en tu Bóveda Local...');

        try {
            const dataUrlLocal = await intentarLocalizarUrlExterna(url);
            if (dataUrlLocal) {
                galeriaImagenes.push(dataUrlLocal);
                inputUrl.value = '';
                renderizarGaleriaSlots();
                mostrarEstadoCargaImagen('success', '✅ Imagen descargada y guardada en tu Bóveda Local (exporta perfecto en PDF y PNG).');
            } else {
                mostrarEstadoCargaImagen(
                    'error',
                    '🚫 Esta web bloquea descargas externas (no se podría exportar a PNG/PDF).<br><strong>Solución rápida (2 seg):</strong> haz clic derecho en la foto original → <em>"Copiar imagen"</em> y pégala aquí con <strong>Ctrl + V</strong>.'
                );
            }
        } finally {
            btnAgregarUrl.disabled = false;
            btnAgregarUrl.textContent = txtOriginal;
        }
    });

    asegurarBloqueMayoristaModalProd();
    ['prod-precio-normal', 'prod-precio-oferta', 'prod-precio-costo', 'prod-precio-mayorista'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', () => {
            calcularRentabilidadEnVivo();
            if (familiaActiva === 'combo') actualizarResumenAhorroCombo();
        });
    });

    // Evitar guardado/cierre accidental con Enter (especialmente al escanear con lector USB)
    form.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        const target = e.target;
        if (!target) return;

        // Respetar saltos de línea en descripción y confirmación de categoría rápida
        if (target.tagName === 'TEXTAREA' || target.id === 'input-cat-rapida') return;

        // Permitir Enter solo si el usuario enfocó explícitamente un botón
        if (target.tagName === 'BUTTON' || (target.tagName === 'INPUT' && (target.type === 'submit' || target.type === 'button'))) {
            return;
        }

        e.preventDefault();

        // Si el Enter vino del campo SKU (lectora USB), dar aviso visual y saltar al siguiente campo vacío
        if (target.id === 'prod-sku') {
            window.CatAlogoAjustes?.reproducirBeepScanner?.();
            target.style.transition = 'box-shadow 0.2s ease, border-color 0.2s ease';
            target.style.borderColor = '#10b981';
            target.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.22)';
            setTimeout(() => {
                target.style.borderColor = '';
                target.style.boxShadow = '';
            }, 900);

            const siguienteVacio = ['prod-nombre', 'prod-precio-normal', 'prod-stock']
                .map(id => document.getElementById(id))
                .find(el => el && !String(el.value || '').trim());

            if (siguienteVacio) {
                siguienteVacio.focus();
            } else {
                target.blur();
            }
        }
    });

    form.addEventListener('submit', guardarProductoFormulario);
}

function obtenerOpcionesComponentesCombo(termino = '') {
    const q = String(termino || '').trim().toLowerCase();
    const lista = Array.isArray(window.bovedaProductos) ? window.bovedaProductos : [];
    const resultados = [];

    for (const p of lista) {
        if (!p || String(p.id) === String(productoEditandoId)) continue;
        if (window.CatAlogoCombos.esCombo(p)) continue; // Anti-bucle: sin combos dentro de combos

        const abrev = window.obtenerAbrevUnidad(p.unidadMedida);
        const vars = Array.isArray(p.variantesDetalle)
            ? p.variantesDetalle.filter(v => v && String(v.nombre || '').trim() !== '')
            : [];

        if (vars.length > 0) {
            vars.forEach((v, idx) => {
                const corpus = `${p.nombre || ''} ${p.sku || ''} ${v.nombre || ''} ${v.sku || ''}`.toLowerCase();
                if (q && !corpus.includes(q)) return;
                const pNorm = Number(v.precio) > 0 ? Number(v.precio) : (Number(p.precioNormal) || 0);
                const pOf = Number(v.precioOferta) || 0;
                resultados.push({
                    key: `${p.id}::${v.sku || idx}`,
                    prodId: String(p.id),
                    varIdx: idx,
                    varSku: String(v.sku || ''),
                    varNombre: String(v.nombre || ''),
                    nombre: `${p.nombre} (${v.nombre})`,
                    sku: v.sku || p.sku || '',
                    unidad: abrev,
                    stock: Math.max(0, Number(v.stock) || 0),
                    precio: (pOf > 0 && pOf < pNorm) ? pOf : pNorm
                });
            });
        } else {
            const corpus = `${p.nombre || ''} ${p.sku || ''} ${p.categoria || ''}`.toLowerCase();
            if (q && !corpus.includes(q)) continue;
            resultados.push({
                key: `${p.id}::main`,
                prodId: String(p.id),
                varIdx: null,
                varSku: '',
                varNombre: '',
                nombre: p.nombre || 'Producto',
                sku: p.sku || '',
                unidad: abrev,
                stock: Math.max(0, Number(p.stock) || 0),
                precio: obtenerPrecioBaseProducto(p)
            });
        }
        }
    resultados.sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base' }));
    return resultados.slice(0, 250);
}

function actualizarResumenAhorroCombo() {
    const metricas = window.CatAlogoCombos.calcularMetricasCombo(comboItemsDraft, window.bovedaProductos);
    const normal = parseFloat(document.getElementById('prod-precio-normal')?.value) || 0;
    const oferta = parseFloat(document.getElementById('prod-precio-oferta')?.value) || 0;
    const precioCombo = (oferta > 0 && oferta < normal) ? oferta : normal;

    const elAhorro = document.getElementById('combo-sum-ahorro');
    if (elAhorro) {
        if (metricas.precioSeparado > 0 && precioCombo > 0 && precioCombo < metricas.precioSeparado) {
            const ahorro = Math.round((metricas.precioSeparado - precioCombo) * 100) / 100;
            const pct = Math.round((ahorro / metricas.precioSeparado) * 100);
            elAhorro.textContent = `-$${ahorro.toLocaleString('es-AR')} (${pct}%)`;
            elAhorro.style.color = '#059669';
        } else if (precioCombo > 0 && precioCombo >= metricas.precioSeparado && metricas.precioSeparado > 0) {
            elAhorro.textContent = 'Sin ahorro';
            elAhorro.style.color = '#d97706';
        } else {
            elAhorro.textContent = '—';
            elAhorro.style.color = '#7c3aed';
        }
    }
}

function renderizarConstructorCombo() {
    const listEl = document.getElementById('combo-items-list');
    if (!listEl) return;

    const metricas = window.CatAlogoCombos.calcularMetricasCombo(comboItemsDraft, window.bovedaProductos);

    if (comboItemsDraft.length === 0) {
        listEl.innerHTML = `<div style="text-align:center; padding:0.75rem; border-radius:9px; border:1px dashed #c4b5fd; color:#6d28d9; font-size:0.74rem; background:#ffffff;">Buscá y agregá al menos 2 productos (o 1 producto con cantidad mayor a 1) para armar este combo.</div>`;
    } else {
        listEl.innerHTML = metricas.detalle.map((d, idx) => {
            const esFracc = ['kg', 'g', 'l', 'ml', 'm', 'cm', 'm²'].includes(String(d.unidad || '').toLowerCase());
            const minAttr = esFracc ? '0' : '1';
            const stepAttr = esFracc ? 'any' : '1';
            return `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; padding:0.42rem 0.6rem; border-radius:9px; background:#ffffff; border:1px solid ${d.faltante ? '#fca5a5' : '#ddd6fe'}; font-size:0.75rem;">
                <div style="min-width:0; flex:1;">
                    <strong style="display:block; color:${d.faltante ? '#b91c1c' : '#0f172a'}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                        ${d.faltante ? '⚠️ ' : ''}${escaparHtml(d.nombre)}
                    </strong>
                    <span style="font-size:0.68rem; color:#64748b;">
                        ${d.faltante ? 'Componente eliminado del inventario' : `Stock: ${d.stockDisp} ${escaparHtml(d.unidad)} • Unit: $${d.precioVenta.toLocaleString('es-AR')}`}
                    </span>
                </div>
                <div style="display:flex; align-items:center; gap:0.3rem; flex-shrink:0;">
                    <input type="number" class="combo-item-qty" data-cidx="${idx}" min="${minAttr}" step="${stepAttr}" value="${d.cantidad}" style="width:62px; padding:0.25rem 0.35rem; border:1px solid #cbd5e1; border-radius:7px; text-align:center; font-weight:800; font-size:0.76rem;">
                    <span style="font-size:0.7rem; font-weight:700; color:#64748b; min-width:22px;">${escaparHtml(d.unidad)}</span>
                    <button type="button" class="combo-item-del" data-cidx="${idx}" style="border:none; background:#fee2e2; color:#b91c1c; width:24px; height:24px; border-radius:6px; font-weight:800; cursor:pointer;">✕</button>
                </div>
            </div>
        `;
        }).join('');
    }

    const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    setTxt('combo-sum-stock', `${metricas.stockArmable} pack(s)`);
    setTxt('combo-sum-costo', `$${metricas.costoTotal.toLocaleString('es-AR', { maximumFractionDigits: 2 })}`);
    setTxt('combo-sum-separado', `$${metricas.precioSeparado.toLocaleString('es-AR', { maximumFractionDigits: 2 })}`);

    if (familiaActiva === 'combo') {
        const inpStock = document.getElementById('prod-stock');
        const inpCosto = document.getElementById('prod-precio-costo');
        if (inpStock) inpStock.value = metricas.stockArmable;
        if (inpCosto) inpCosto.value = metricas.costoTotal > 0 ? metricas.costoTotal : '';
        calcularRentabilidadEnVivo();
        actualizarResumenAhorroCombo();

        const summary = document.getElementById('modal-save-summary');
        if (summary && !productoEditandoId) {
            summary.innerHTML = comboItemsDraft.length > 0
                ? `🎁 Combo con <strong>${comboItemsDraft.length} componente(s)</strong> • Stock armable: <strong>${metricas.stockArmable}</strong>`
                : '⚠️ Agregá los productos que integran este Combo / Pack';
        }
    }
}

function inicializarEventosConstructorCombo() {
    const inpSearch = document.getElementById('combo-search-input');
    const resultsEl = document.getElementById('combo-search-results');
    const listEl = document.getElementById('combo-items-list');
    if (!inpSearch || !resultsEl || !listEl || inpSearch.dataset.comboBound) return;
    inpSearch.dataset.comboBound = '1';

    const mostrarResultados = () => {
        const opts = obtenerOpcionesComponentesCombo(inpSearch.value);
        if (opts.length === 0) {
            resultsEl.innerHTML = `<div style="padding:0.65rem; font-size:0.74rem; color:#64748b; text-align:center;">No se encontraron productos disponibles.</div>`;
        } else {
            const headerCnt = `<div style="position:sticky; top:0; padding:0.35rem 0.65rem; background:#f5f3ff; border-bottom:1px solid #ddd6fe; font-size:0.68rem; font-weight:700; color:#5b21b6;">Mostrando ${opts.length} opciones (A-Z) • escribí para filtrar</div>`;
            resultsEl.innerHTML = headerCnt + opts.map(o => `
                <button type="button" class="combo-pick-opt"
                    data-prod-id="${escaparHtml(o.prodId)}"
                    data-var-idx="${o.varIdx === null ? '' : o.varIdx}"
                    data-var-sku="${escaparHtml(o.varSku)}"
                    data-var-nombre="${escaparHtml(o.varNombre)}"
                    data-nombre="${escaparHtml(o.nombre)}"
                    data-sku="${escaparHtml(o.sku)}"
                    data-unidad="${escaparHtml(o.unidad)}"
                    style="width:100%; display:flex; align-items:center; justify-content:space-between; gap:0.5rem; padding:0.48rem 0.65rem; border:none; border-bottom:1px solid #f1f5f9; background:#ffffff; text-align:left; cursor:pointer; font-size:0.75rem;">
                    <div style="min-width:0; flex:1;">
                        <strong style="display:block; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escaparHtml(o.nombre)}</strong>
                        <span style="font-size:0.68rem; color:#64748b;">SKU: ${escaparHtml(o.sku || '—')} • Stock: ${o.stock} ${escaparHtml(o.unidad)}</span>
                    </div>
                    <strong style="color:#059669; flex-shrink:0;">$${o.precio.toLocaleString('es-AR')}</strong>
                </button>
            `).join('');
        }
        resultsEl.style.display = 'block';
    };

    inpSearch.addEventListener('focus', mostrarResultados);
    inpSearch.addEventListener('input', mostrarResultados);

    resultsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('.combo-pick-opt');
        if (!btn) return;
        const prodId = btn.getAttribute('data-prod-id');
        const varIdxRaw = btn.getAttribute('data-var-idx');
        const varIdx = varIdxRaw !== '' ? parseInt(varIdxRaw, 10) : null;
        const varSku = btn.getAttribute('data-var-sku') || '';
        const varNombre = btn.getAttribute('data-var-nombre') || '';
        const nombre = btn.getAttribute('data-nombre') || 'Producto';
        const sku = btn.getAttribute('data-sku') || '';
        const unidad = btn.getAttribute('data-unidad') || 'u.';

        const existente = comboItemsDraft.find(c =>
            String(c.prodId) === String(prodId) &&
            (c.varIdx ?? null) === varIdx &&
            String(c.varSku || '') === varSku
        );

        if (existente) {
            existente.cantidad = Math.round(((Number(existente.cantidad) || 1) + 1) * 1000) / 1000;
        } else {
            comboItemsDraft.push({ prodId, varIdx, varSku, varNombre, nombre, sku, unidad, cantidad: 1 });
        }

        inpSearch.value = '';
        resultsEl.style.display = 'none';
        renderizarConstructorCombo();
    });

    document.addEventListener('click', (e) => {
        if (resultsEl.style.display === 'block' && !resultsEl.contains(e.target) && e.target !== inpSearch) {
            resultsEl.style.display = 'none';
        }
    });

    listEl.addEventListener('input', (e) => {
        const inp = e.target.closest('.combo-item-qty');
        if (!inp) return;
        const idx = parseInt(inp.getAttribute('data-cidx'), 10);
        if (!comboItemsDraft[idx]) return;
        const val = parseFloat(inp.value);
        if (!isNaN(val) && val > 0) {
            comboItemsDraft[idx].cantidad = Math.round(val * 1000) / 1000;
            const m = window.CatAlogoCombos.calcularMetricasCombo(comboItemsDraft, window.bovedaProductos);
            document.getElementById('combo-sum-stock').textContent = `${m.stockArmable} pack(s)`;
            document.getElementById('combo-sum-costo').textContent = `$${m.costoTotal.toLocaleString('es-AR', { maximumFractionDigits: 2 })}`;
            document.getElementById('combo-sum-separado').textContent = `$${m.precioSeparado.toLocaleString('es-AR', { maximumFractionDigits: 2 })}`;
            const inpStock = document.getElementById('prod-stock');
            const inpCosto = document.getElementById('prod-precio-costo');
            if (inpStock) inpStock.value = m.stockArmable;
            if (inpCosto) inpCosto.value = m.costoTotal > 0 ? m.costoTotal : '';
            calcularRentabilidadEnVivo();
            actualizarResumenAhorroCombo();
        }
    });

    listEl.addEventListener('click', (e) => {
        const btnDel = e.target.closest('.combo-item-del');
        if (!btnDel) return;
        const idx = parseInt(btnDel.getAttribute('data-cidx'), 10);
        comboItemsDraft.splice(idx, 1);
        renderizarConstructorCombo();
    });

    document.getElementById('btn-combo-copiar-desc')?.addEventListener('click', () => {
        const m = window.CatAlogoCombos.calcularMetricasCombo(comboItemsDraft, window.bovedaProductos);
        if (m.detalle.length === 0) return;
        const descEl = document.getElementById('prod-descripcion');
        if (descEl) descEl.value = window.CatAlogoCombos.construirTextoDescripcion(m.detalle);
    });

    document.getElementById('btn-combo-sugerir-precio')?.addEventListener('click', () => {
        const m = window.CatAlogoCombos.calcularMetricasCombo(comboItemsDraft, window.bovedaProductos);
        if (m.precioSeparado <= 0) return;
        const sugerido = Math.round((m.precioSeparado * 0.9) * 100) / 100;
        const inpNormal = document.getElementById('prod-precio-normal');
        if (inpNormal) {
            inpNormal.value = sugerido;
            calcularRentabilidadEnVivo();
            actualizarResumenAhorroCombo();
        }
    });
}

function actualizarSegunFamilia(familia) {
    const config = UNIDADES_POR_FAMILIA[familia] || UNIDADES_POR_FAMILIA.unidad;
    const selectUnidad = document.getElementById('prod-unidad');
    const inputStock = document.getElementById('prod-stock');
    const inputCosto = document.getElementById('prod-precio-costo');
    const labelStock = document.getElementById('label-stock');
    const boxVariantes = document.getElementById('box-variantes');
    const boxCombo = document.getElementById('box-combo');

    selectUnidad.innerHTML = config.opciones
        .map(u => `<option value="${u}">${u}</option>`)
        .join('');

    inputStock.step = config.step;
    inputStock.readOnly = (familia === 'combo');
    inputStock.style.background = (familia === 'combo') ? '#f1f5f9' : '';
    if (inputCosto) {
        inputCosto.readOnly = (familia === 'combo');
        inputCosto.style.background = (familia === 'combo') ? '#f1f5f9' : '';
    }
    labelStock.textContent = config.label;
    boxVariantes.style.display = familia === 'variantes' ? 'flex' : 'none';
    if (boxCombo) boxCombo.style.display = familia === 'combo' ? 'flex' : 'none';

    const wrapMayComb = document.getElementById('wrap-prod-may-combinar');
    if (wrapMayComb) wrapMayComb.style.display = familia === 'variantes' ? 'flex' : 'none';

    if (familia === 'combo') {
        renderizarConstructorCombo();
    } else {
        actualizarVistaPreviaVariantes();
    }
}

function actualizarVistaPreviaVariantes() {
    const chipsContainer = document.getElementById('variantes-chips');
    const summary = document.getElementById('modal-save-summary');

    if (familiaActiva !== 'variantes') {
        chipsContainer.innerHTML = '';
        if (!productoEditandoId) {
            summary.innerHTML = '💾 Se guardará <strong>1 producto</strong> en la Bóveda Local';
        }
        return;
    }

    const raw = document.getElementById('prod-variantes').value;
    const lista = raw.split(',').map(v => v.trim()).filter(Boolean);
    const etiqueta = (document.getElementById('prod-etiqueta-variante')?.value || 'Variantes').trim() || 'Variantes';

    chipsContainer.innerHTML = lista
        .map(v => `<span class="var-chip">${escaparHtml(v)}</span>`)
        .join('');

    if (!productoEditandoId) {
        summary.innerHTML = lista.length > 0
            ? `🧩 Se crearán <strong>${lista.length} ${escaparHtml(etiqueta)}</strong> vinculadas automáticamente`
            : '⚠️ Ingresa al menos una opción separada por coma (ej: S, M, L o 150 g., 300 g.)';
    }
}

function renderizarGaleriaSlots() {
    const container = document.getElementById('gallery-slots');
    const counter = document.getElementById('img-counter');
    counter.textContent = `${galeriaImagenes.length} / ${MAX_IMAGENES_WEB} fotos`;
    container.innerHTML = '';

    for (let i = 0; i < MAX_IMAGENES_WEB; i++) {
        const slot = document.createElement('div');
        const imgSrc = galeriaImagenes[i];

        if (imgSrc) {
            const esExterna = /^https?:\/\//i.test(String(imgSrc));
            slot.className = `img-slot filled ${i === 0 ? 'is-cover' : ''}`;
            slot.title = i === 0 ? 'Foto de portada' : 'Haz clic para usar como portada';
            slot.innerHTML = `
                <img src="${imgSrc}" alt="Foto ${i + 1}">
                ${i === 0 ? '<span class="slot-cover-tag">PORTADA</span>' : ''}
                ${esExterna ? `<span title="Enlace externo: puede fallar en PNG/PDF" style="position:absolute;bottom:${i === 0 ? '20px' : '5px'};left:4px;background:rgba(180,83,9,0.92);color:#fff;font-size:9px;padding:1px 4px;border-radius:4px;font-weight:700;z-index:2;">🌐 URL</span>` : ''}
                <button type="button" class="slot-edit-btn" title="Editar foto (Recortar, Rotar, Luz, Color, Marca de agua y Sellos)">🎨</button>
                <button type="button" class="slot-bg-btn" title="Quitar fondo con IA local (auto-centra 1:1 y optimiza WebP)">🪄</button>
                <button type="button" class="slot-remove-btn" title="Quitar foto">✕</button>
            `;

            slot.addEventListener('click', (e) => {
                if (e.target.closest('.slot-remove-btn, .slot-bg-btn, .slot-edit-btn')) return;
                if (i > 0) {
                    const seleccionada = galeriaImagenes.splice(i, 1)[0];
                    galeriaImagenes.unshift(seleccionada);
                    renderizarGaleriaSlots();
                }
            });

            slot.querySelector('.slot-edit-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                if (!window.CatAlogoEditorFoto || typeof window.CatAlogoEditorFoto.abrir !== 'function') {
                    mostrarEstadoCargaImagen('error', '⚠️ Editor de fotos no cargado. Recargá con Ctrl + F5.');
                    return;
                }
                window.CatAlogoEditorFoto.abrir(galeriaImagenes[i], (dataUrlEditada) => {
                    galeriaImagenes[i] = dataUrlEditada;
                    renderizarGaleriaSlots();
                    mostrarEstadoCargaImagen('success', '✅ Foto editada y optimizada en WebP en tu Bóveda Local.');
                });
            });

            slot.querySelector('.slot-bg-btn').addEventListener('click', async (e) => {
                e.stopPropagation();
                if (!window.CatAlogoBgRemover) {
                    mostrarEstadoCargaImagen('error', '⚠️ Motor IA local no cargado. Recargá con Ctrl + F5.');
                    return;
                }
                const btnMagia = e.currentTarget;
                btnMagia.disabled = true;
                btnMagia.textContent = '⏳';
                try {
                    const recortePng = await window.CatAlogoBgRemover.quitarFondoLocal(
                        galeriaImagenes[i],
                        (pct, msg) => mostrarEstadoCargaImagen('info', `🪄 ${msg} (${pct}%)`)
                    );
                    const finalWebp = await window.CatAlogoBgRemover.procesarRecorteEstudio(recortePng, {
                        fondo: 'transparent',
                        autoCentrar: true,
                        margenPct: 8,
                        sombraSuave: false,
                        formato: 'image/webp',
                        calidad: 0.86,
                        maxLado: 900
                    });
                    const fotoAnterior = galeriaImagenes[i];
                    galeriaImagenes[i] = finalWebp;
                    renderizarGaleriaSlots();
                    mostrarEstadoCargaImagen(
                        'success',
                        `✅ Fondo eliminado y optimizado en WebP. <button type="button" id="btn-undo-bg-slot" style="margin-left:8px;padding:2px 8px;border-radius:6px;border:1px solid #047857;background:#ffffff;color:#047857;font-weight:700;cursor:pointer;">↩️ Deshacer</button>`
                    );
                    const btnUndoBg = document.getElementById('btn-undo-bg-slot');
                    if (btnUndoBg) {
                        btnUndoBg.addEventListener('click', () => {
                            galeriaImagenes[i] = fotoAnterior;
                            renderizarGaleriaSlots();
                            mostrarEstadoCargaImagen('info', '↩️ Se restauró la foto original.');
                        });
                    }
                } catch (err) {
                    console.error(err);
                    mostrarEstadoCargaImagen('error', `❌ ${err?.message || 'No se pudo quitar el fondo.'}`);
                } finally {
                    btnMagia.disabled = false;
                    btnMagia.textContent = '🪄';
                }
            });

            slot.querySelector('.slot-remove-btn').addEventListener('click', () => {
                galeriaImagenes.splice(i, 1);
                renderizarGaleriaSlots();
            });
        } else {
            slot.className = 'img-slot';
            slot.textContent = `Foto ${i + 1}`;
        }

        container.appendChild(slot);
    }
}

function calcularRentabilidadEnVivo() {
    const normal = parseFloat(document.getElementById('prod-precio-normal').value) || 0;
    const oferta = parseFloat(document.getElementById('prod-precio-oferta').value) || 0;
    const costo = parseFloat(document.getElementById('prod-precio-costo').value) || 0;

    const precioVenta = oferta > 0 && oferta < normal ? oferta : normal;
    const elGanancia = document.getElementById('calc-ganancia');
    const elMargen = document.getElementById('calc-margen');
    const elDescuento = document.getElementById('calc-descuento');

    if (precioVenta > 0 && costo > 0) {
        const ganancia = precioVenta - costo;
        const margen = (ganancia / precioVenta) * 100;
        elGanancia.textContent = `$${ganancia.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        elMargen.textContent = `${margen.toFixed(1)}%`;
        elMargen.className = margen >= 20 ? 'badge-margin-good' : (margen < 0 ? 'badge-margin-bad' : 'badge-margin-neutral');
    } else {
        elGanancia.textContent = '$0.00';
        elMargen.textContent = '0%';
        elMargen.className = 'badge-margin-neutral';
    }

    if (normal > 0 && oferta > 0 && oferta < normal) {
        const dto = ((normal - oferta) / normal) * 100;
        elDescuento.textContent = `-${dto.toFixed(0)}% OFF`;
        elDescuento.className = 'badge-margin-good';
    } else {
        elDescuento.textContent = '—';
        elDescuento.className = '';
    }

    // Bloque en vivo de Rentabilidad Mayorista
    const mayorista = parseFloat(document.getElementById('prod-precio-mayorista')?.value) || 0;
    const boxMay = document.getElementById('box-reglas-mayorista');
    if (boxMay) {
        boxMay.style.display = mayorista > 0 ? 'flex' : 'none';
        const wrapComb = document.getElementById('wrap-prod-may-combinar');
        if (wrapComb) wrapComb.style.display = familiaActiva === 'variantes' ? 'flex' : 'none';

        const elAhorro = document.getElementById('calc-may-ahorro-txt');
        if (elAhorro) {
            if (normal > 0 && mayorista > 0 && mayorista < normal) {
                const dif = Math.round((normal - mayorista) * 100) / 100;
                const pct = Math.round((dif / normal) * 100);
                elAhorro.textContent = `-$${dif.toLocaleString('es-AR')} (-${pct}%)`;
                elAhorro.style.color = '#3730a3';
            } else if (mayorista >= normal && normal > 0) {
                elAhorro.textContent = '⚠️ Mayor o igual al normal';
                elAhorro.style.color = '#b45309';
            } else {
                elAhorro.textContent = '—';
            }
        }

        const badgeMargen = document.getElementById('calc-may-margen-badge');
        if (badgeMargen) {
            const ev = window.CatAlogoMayorista.evaluarMargenMayorista(mayorista, costo);
            if (ev.estado === 'sin_costo') {
                badgeMargen.textContent = 'Sin costo cargado';
                badgeMargen.style.background = '#ffffff';
                badgeMargen.style.color = '#64748b';
                badgeMargen.style.borderColor = '#cbd5e1';
            } else if (ev.estado === 'perdida') {
                badgeMargen.textContent = `🔴 PÉRDIDA (${ev.margenPct}%)`;
                badgeMargen.style.background = '#fef2f2';
                badgeMargen.style.color = '#b91c1c';
                badgeMargen.style.borderColor = '#fca5a5';
            } else if (ev.estado === 'bajo') {
                badgeMargen.textContent = `⚠️ Margen bajo: ${ev.margenPct}% (+$${ev.ganancia.toLocaleString('es-AR')})`;
                badgeMargen.style.background = '#fffbeb';
                badgeMargen.style.color = '#b45309';
                badgeMargen.style.borderColor = '#fcd34d';
            } else {
                badgeMargen.textContent = `✅ Margen May.: ${ev.margenPct}% (+$${ev.ganancia.toLocaleString('es-AR')})`;
                badgeMargen.style.background = '#ecfdf5';
                badgeMargen.style.color = '#047857';
                badgeMargen.style.borderColor = '#a7f3d0';
            }
        }
    }
}

function guardarProductoFormulario(e) {
    e.preventDefault();

    const nombre = document.getElementById('prod-nombre').value.trim();
    const sku = document.getElementById('prod-sku').value.trim() || generarSkuAleatorio();

    let rawCategoria = document.getElementById('prod-categoria').value;
    if (rawCategoria === '__nueva__') {
        rawCategoria = document.getElementById('input-cat-rapida')?.value.trim() || 'General';
    }
    const categoria = typeof registrarCategoriaSiNoExiste === 'function'
        ? registrarCategoriaSiNoExiste(rawCategoria)
        : rawCategoria;

    const descripcion = document.getElementById('prod-descripcion').value.trim();
    const precioNormal = parseFloat(document.getElementById('prod-precio-normal').value) || 0;
    const precioOferta = parseFloat(document.getElementById('prod-precio-oferta').value) || 0;
    const precioCosto = parseFloat(document.getElementById('prod-precio-costo').value) || 0;
    const precioMayorista = parseFloat(document.getElementById('prod-precio-mayorista').value) || 0;
    const mayoristaMinRaw = parseFloat(document.getElementById('prod-mayorista-min')?.value);
    const mayoristaMinCant = (!isNaN(mayoristaMinRaw) && mayoristaMinRaw > 0)
        ? Math.round(mayoristaMinRaw * 1000) / 1000
        : 0;
    const mayoristaCombinarVariantes = document.getElementById('prod-mayorista-combinar')
        ? document.getElementById('prod-mayorista-combinar').checked
        : true;
    const unidad = document.getElementById('prod-unidad').value;
    const proveedor = document.getElementById('prod-proveedor').value || 'Sin proveedor';
    const stockInput = Math.round((parseFloat(document.getElementById('prod-stock').value) || 0) * 1000) / 1000;
    const umbral = document.getElementById('prod-umbral').value ? parseFloat(document.getElementById('prod-umbral').value) : null;
    const publicarWeb = document.getElementById('prod-publicar-web').checked;
    const incluirPdf = document.getElementById('prod-incluir-pdf').checked;

    const variantes = familiaActiva === 'variantes'
        ? document.getElementById('prod-variantes').value.split(',').map(v => v.trim()).filter(Boolean)
        : [];
    const etiquetaVariante = familiaActiva === 'variantes'
        ? ((document.getElementById('prod-etiqueta-variante')?.value || 'Variantes').trim() || 'Variantes')
        : '';

    if (familiaActiva === 'variantes' && variantes.length === 0) {
        alert('Ingresa al menos una opción o variante (ej: S, M, L o 150 g., 300 g.).');
        return;
    }

    const esCombo = familiaActiva === 'combo';
    let comboItemsFinal = [];
    let precioSeparadoFinal = 0;
    let precioCostoFinal = precioCosto;

    if (esCombo) {
        const cantTotalItems = comboItemsDraft.reduce((acc, it) => acc + (Number(it.cantidad) || 0), 0);
        if (comboItemsDraft.length === 0 || (comboItemsDraft.length === 1 && cantTotalItems <= 1)) {
            alert('Un Combo / Pack debe incluir al menos 2 productos distintos o 1 producto con cantidad mayor a 1.');
            return;
        }
        const mCombo = window.CatAlogoCombos.calcularMetricasCombo(comboItemsDraft, window.bovedaProductos);
        comboItemsFinal = mCombo.detalle.map(d => ({
            prodId: String(d.prodId),
            varIdx: d.varIdx,
            varSku: d.varSku,
            varNombre: d.varNombre,
            nombre: d.nombre,
            sku: d.sku,
            unidad: d.unidad,
            cantidad: d.cantidad
        }));
        precioSeparadoFinal = mCombo.precioSeparado;
        precioCostoFinal = mCombo.costoTotal;
    }

    if (precioMayorista > 0 && precioCostoFinal > 0 && precioMayorista < precioCostoFinal) {
        const okPerdida = confirm(
            `⚠️ ALERTA DE RENTABILIDAD\n\n` +
            `El Precio Mayorista ($${precioMayorista.toLocaleString('es-AR')}) es menor al Precio de Costo ($${precioCostoFinal.toLocaleString('es-AR')}).\n\n` +
            `¿Querés guardarlo igualmente?`
        );
        if (!okPerdida) return;
    }

    const prodPrevio = productoEditandoId
        ? window.bovedaProductos.find(p => String(p.id) === String(productoEditandoId))
        : null;

    const precioBaseNuevo = (precioOferta > 0 && precioOferta < precioNormal) ? precioOferta : precioNormal;
    let variantesDetalle = [];
    let stockFinal = stockInput;

    if (variantes.length > 0) {
        const previos = (prodPrevio && Array.isArray(prodPrevio.variantesDetalle)) ? prodPrevio.variantesDetalle : [];
        const cambioPrecioPadre = prodPrevio && previos.length > 0 && (
            Number(prodPrevio.precioNormal) !== precioNormal ||
            Number(prodPrevio.precioOferta || 0) !== precioOferta
        );
        const actualizarTodasVariantes = cambioPrecioPadre
            ? confirm(
                `Este producto tiene ${previos.length} variante(s) con precios propios.\n\n` +
                `¿Querés actualizar también el precio de TODAS sus variantes a $${precioBaseNuevo.toLocaleString('es-AR')}?\n\n` +
                `• Aceptar: actualiza todas las variantes.\n` +
                `• Cancelar: mantiene el precio individual de cada variante.`
            )
            : false;

        variantesDetalle = variantes.map((nombreVar, idx) => {
            const match = previos.find(v => v.nombre.toLowerCase() === nombreVar.toLowerCase());
            return {
                nombre: nombreVar,
                sku: match ? match.sku : `${sku}-${nombreVar.toUpperCase().replace(/[^A-Z0-9]/g, '')}`,
                stock: match ? match.stock : stockInput,
                precio: actualizarTodasVariantes
                    ? precioNormal
                    : ((match && typeof match.precio === 'number') ? match.precio : precioBaseNuevo),
                precioOferta: actualizarTodasVariantes
                    ? precioOferta
                    : ((match && Number(match.precioOferta) > 0) ? Number(match.precioOferta) : 0),
                precioCosto: (match && match.precioCosto !== undefined) ? match.precioCosto : (precioCosto > 0 ? precioCosto : null),
                precioMayorista: (match && Number(match.precioMayorista) > 0) ? Number(match.precioMayorista) : 0,
                color: (match && match.color) ? match.color : COLORES_VARIANTES_DEFAULT[idx % COLORES_VARIANTES_DEFAULT.length],
                imagen_url: (match && typeof match.imagen_url === 'string') ? match.imagen_url : ''
            };
        });
        stockFinal = Math.round(variantesDetalle.reduce((acc, v) => acc + (Number(v.stock) || 0), 0) * 1000) / 1000;
    }

    const datosProducto = {
        id: productoEditandoId || Date.now(),
        sku,
        nombre,
        categoria,
        descripcion,
        familia: familiaActiva,
        familiaMedicion: familiaActiva,
        unidadMedida: unidad,
        precioNormal,
        precioOferta,
        precioCosto: precioCostoFinal,
        precioMayorista,
        mayoristaMinCant,
        mayoristaCombinarVariantes,
        precioSeparado: esCombo ? precioSeparadoFinal : 0,
        esCombo,
        comboItems: comboItemsFinal,
        proveedor,
        stock: esCombo ? window.CatAlogoCombos.calcularMetricasCombo(comboItemsFinal, window.bovedaProductos).stockArmable : stockFinal,
        umbralCritico: umbral,
        etiquetaVariante,
        variantes,
        variantesDetalle,
        imagenes: [...galeriaImagenes],
        publicarWeb,
        visible: publicarWeb,
        visibleWeb: publicarWeb,
        publicado: publicarWeb,
        incluirPdf,
        visiblePdf: incluirPdf,
        enCatalogo: incluirPdf,
        actualizadoEn: new Date().toISOString()
    };

    if (productoEditandoId) {
        const idx = window.bovedaProductos.findIndex(p => String(p.id) === String(productoEditandoId));
        if (idx !== -1) {
            window.bovedaProductos[idx] = datosProducto;
        }
    } else {
        window.bovedaProductos.unshift(datosProducto);
    }

    guardarBovedaLocal();
    renderizarProductosCreados();
    cerrarModalNuevoProducto();
}

window.generarHtmlTarjetaProductoInv = function (prod) {
    asegurarVariantesDetalle(prod);

    const placeholderSvg = window.CAT_PLACEHOLDER_PRODUCTO_SVG || '../img/producto.png';
    const rawPortada = (prod.imagenes && prod.imagenes[0]) ? String(prod.imagenes[0]).trim() : '';
    const fotoPortada = (rawPortada && !rawPortada.includes('producto.png')) ? rawPortada : placeholderSvg;

    const tieneOferta = prod.precioOferta > 0 && prod.precioOferta < prod.precioNormal;
    const precioFinal = tieneOferta ? prod.precioOferta : prod.precioNormal;
    const precioFinalTxt = `$${precioFinal.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
    const precioNormalTxt = `$${prod.precioNormal.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
    const abrevUnidad = window.obtenerAbrevUnidad(prod.unidadMedida);
    const unidadPrecioHtml = `<span style="font-size:0.72em; font-weight:600; opacity:0.72; margin-left:2px;">/ ${escaparHtml(abrevUnidad)}</span>`;
    const stockFormateado = window.formatearStockProducto(prod.stock, prod.familiaMedicion, prod.unidadMedida);
    const margenPct = prod.precioCosto > 0 && precioFinal > 0
        ? (((precioFinal - prod.precioCosto) / precioFinal) * 100).toFixed(1)
        : null;
    const pMayCard = Number(prod.precioMayorista) || 0;
    const minMayCard = Number(prod.mayoristaMinCant) || 0;
    const badgeMayInv = pMayCard > 0
        ? `<span class="sku-tag" style="background:#eef2ff; color:#3730a3; border-color:#c7d2fe;">🏷️ May: $${pMayCard.toLocaleString('es-AR')}${minMayCard > 0 ? ` (${minMayCard}+ ${escaparHtml(abrevUnidad)})` : ''}</span>`
        : '';

    const badgeFotos = prod.imagenes && prod.imagenes.length > 1
        ? `<span class="sku-tag">📸 ${prod.imagenes.length} fotos</span>`
        : '';
    const badgeSinStock = prod.stock <= 0
        ? '<span class="badge-danger-solid">SIN STOCK</span>'
        : '';
    const catLimpia = (prod.categoria || 'General').toLowerCase();
    const incluirEnPdf = prod.incluirPdf !== false;
    const dataCat = `${catLimpia} ${tieneOferta ? 'oferta' : ''} ${prod.stock <= 0 ? 'sinstock' : ''} ${!prod.publicarWeb ? 'ocultos' : ''}`;

    // TARJETA EXPANDIDA (PRODUCTOS CON VARIANTES / TALLES / PRESENTACIONES)
    if (prod.variantesDetalle && prod.variantesDetalle.length > 0) {
        const etiquetaVar = obtenerEtiquetaVarianteProd(prod);

        const variantesHtml = prod.variantesDetalle.map((v, idx) => {
            const colorDot = v.color || COLORES_VARIANTES_DEFAULT[idx % COLORES_VARIANTES_DEFAULT.length];
            const precioVar = typeof v.precio === 'number' ? v.precio : precioFinal;
            const ofertaVar = Number(v.precioOferta) || 0;
            const tieneOfertaVar = ofertaVar > 0 && ofertaVar < precioVar;
            const precioVarTxt = `$${precioVar.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
            const ofertaVarTxt = `$${ofertaVar.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
            const fotoVarHtml = v.imagen_url
                ? `<img src="${escaparHtml(v.imagen_url)}" alt="${escaparHtml(v.nombre)}" loading="lazy" decoding="async" style="width:28px; height:28px; border-radius:6px; object-fit:cover; border:1px solid #e2e8f0; flex-shrink:0;">`
                : '';

            return `
                <div class="variant-card">
                    <div class="variant-top">
                        <div style="display:flex; align-items:center; gap:0.45rem; min-width:0;">
                            ${fotoVarHtml}
                            <div style="min-width:0;">
                                <span class="color-dot" style="background:${escaparHtml(colorDot)};"></span>
                                <strong>${escaparHtml(v.nombre)}</strong>
                                <div class="variant-sku">${escaparHtml(v.sku)}</div>
                            </div>
                        </div>
                        <button type="button" class="variant-price btn-editar-variante"
                            data-prod-id="${prod.id}"
                            data-var-idx="${idx}"
                            title="Clic para editar precio, oferta, foto, color, código y stock de esta opción"
                            style="display:flex; flex-direction:column; align-items:flex-end; line-height:1.15;">
                            ${tieneOfertaVar
                                ? `<span style="color:#dc2626; font-weight:800;">${ofertaVarTxt}</span><del style="font-size:0.72em; color:#94a3b8; font-weight:600;">${precioVarTxt}</del>`
                                : precioVarTxt}
                        </button>
                    </div>
                    <div class="variant-stock-ctrl">
                        <span>Stock rápido</span>
                        <div class="stepper">
                            <button type="button" class="step-btn" data-action="minus" data-prod-id="${prod.id}" data-var-idx="${idx}">−</button>
                            <span class="step-val" data-var-idx="${idx}">${v.stock}</span>
                            <button type="button" class="step-btn" data-action="plus" data-prod-id="${prod.id}" data-var-idx="${idx}">+</button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        return `
            <article class="inv-product-card expanded" data-prod-id="${prod.id}" data-prod-cat="${escaparHtml(catLimpia)}" data-category="${escaparHtml(dataCat)}">
                <div class="prod-main-row">
                    <div class="prod-thumb-wrap">
                        <span class="thumb-badge ${tieneOferta ? 'badge-amber-solid' : 'badge-dark'}">
                            ${prod.variantesDetalle.length} ${escaparHtml(etiquetaVar)}
                        </span>
                        <img src="${fotoPortada}" alt="${escaparHtml(prod.nombre)}" loading="lazy" decoding="async">
                    </div>

                    <div class="prod-details">
                        <div class="prod-top-line">
                            <div>
                                <h3 class="prod-name">
                                    ${escaparHtml(prod.nombre)}
                                    <span class="sku-tag">${escaparHtml(prod.sku)}</span>
                                    ${badgeFotos}
                                    ${badgeSinStock}
                                    ${badgeMayInv}
                                </h3>
                                <p class="prod-sub">🏷️ ${escaparHtml(prod.categoria)} • 🏭 ${escaparHtml(prod.proveedor || 'Sin proveedor')}</p>
                            </div>
                            <div class="visibility-pills-group">
                                <button type="button" class="visibility-pill btn-toggle-visibilidad ${prod.publicarWeb ? 'visible' : 'hidden'}" data-id="${prod.id}" title="Cambiar visibilidad en Catálogo Web">
                                    ${prod.publicarWeb ? '👁️ Visible en Web' : '🚫 Oculto en Web'}
                                </button>
                                <button type="button" class="visibility-pill btn-toggle-pdf ${incluirEnPdf ? 'pdf-visible' : 'hidden'}" data-id="${prod.id}" title="Incluir o quitar del Catálogo PDF">
                                    ${incluirEnPdf ? '📄 En Catálogo PDF' : '🚫 Oculto en PDF'}
                                </button>
                            </div>
                        </div>

                        <div class="prod-metrics-grid">
                            <div class="metric-box">
                                <span class="metric-label">P. PÚBLICO</span>
                                <div class="metric-val">${precioFinalTxt}${unidadPrecioHtml} ${tieneOferta ? `<del>${precioNormalTxt}</del>` : ''}</div>
                            </div>
                            <div class="metric-box">
                                <span class="metric-label">COSTO INTERNO</span>
                                <div class="metric-val">${prod.precioCosto > 0 ? `$${prod.precioCosto.toLocaleString('es-AR')} 🔒` : '—'}</div>
                            </div>
                            <div class="metric-box">
                                <span class="metric-label">MARGEN BRUTO</span>
                                <div class="metric-val">
                                    ${margenPct !== null ? `<span class="badge-margin">${margenPct}% GANANCIA</span>` : '<span class="cost-pill">Sin costo</span>'}
                                </div>
                            </div>
                            <div class="metric-box">
                                <span class="metric-label">STOCK TOTAL</span>
                                <div class="metric-val prod-total-stock-val">${stockFormateado} ${escaparHtml(abrevUnidad)}</div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="variants-drawer">
                    <div class="variants-header">
                        <span>🧩 <strong>${prod.variantesDetalle.length} ${escaparHtml(etiquetaVar)}</strong> (clic en el precio para editar foto, oferta y stock) &nbsp;|&nbsp; Suma: <strong class="prod-variants-sum">${stockFormateado} ${escaparHtml(abrevUnidad)}</strong></span>
                        <button type="button" class="link-btn btn-add-variante" data-id="${prod.id}">+ Añadir Opción</button>
                    </div>
                    <div class="variants-grid">
                        ${variantesHtml}
                    </div>
                </div>

                <div class="prod-footer-actions">
                    <div class="left-btns">
                        <button type="button" class="mini-btn btn-editar-prod" data-id="${prod.id}">✏️ Editar Ficha</button>
                        <button type="button" class="mini-btn btn-danger-soft btn-eliminar-prod" data-id="${prod.id}">🗑️ Eliminar</button>
                    </div>
                    <button type="button" class="mini-btn btn-story-trigger"
                        data-id="${prod.id}"
                        data-title="${escaparHtml(prod.nombre)}"
                        data-price="${precioFinalTxt}"
                        data-old="${tieneOferta ? precioNormalTxt : ''}"
                        data-img="${fotoPortada}">
                        ✨ Estudio IA
                    </button>
                </div>
            </article>
        `;
    }

    // TARJETA COMPACTA (PRODUCTOS SIMPLES Y COMBOS / PACKS)
    const esComboCard = window.CatAlogoCombos?.esCombo?.(prod);
    const mComboCard = esComboCard ? window.CatAlogoCombos.calcularMetricasCombo(prod, window.bovedaProductos) : null;
    const stockCardTxt = esComboCard ? `${mComboCard.stockArmable} armables` : `${stockFormateado} ${abrevUnidad}`;
    const costoCardVal = esComboCard ? mComboCard.costoTotal : (Number(prod.precioCosto) || 0);
    const margenCardPct = costoCardVal > 0 && precioFinal > 0
        ? (((precioFinal - costoCardVal) / precioFinal) * 100).toFixed(1)
        : null;
    const margenTxt = margenCardPct !== null
        ? `Costo: $${costoCardVal.toLocaleString('es-AR')} (Margen: ${Math.round(margenCardPct)}%)`
        : 'Sin costo cargado';
    const ahorroComboPct = (esComboCard && mComboCard.precioSeparado > precioFinal && mComboCard.precioSeparado > 0)
        ? Math.round(((mComboCard.precioSeparado - precioFinal) / mComboCard.precioSeparado) * 100)
        : 0;
    const comboDetalleHtml = esComboCard
        ? `<div style="margin-top:4px; font-size:0.71rem; color:${mComboCard.faltantes.length > 0 ? '#b91c1c' : '#5b21b6'}; background:${mComboCard.faltantes.length > 0 ? '#fef2f2' : '#f5f3ff'}; border:1px solid ${mComboCard.faltantes.length > 0 ? '#fecaca' : '#ddd6fe'}; border-radius:7px; padding:2px 7px; display:inline-block;">
                🎁 ${mComboCard.faltantes.length > 0 ? `Falta componente: ${escaparHtml(mComboCard.faltantes.join(', '))}` : escaparHtml(mComboCard.detalle.map(d => `${d.cantidad}× ${d.nombre}`).join(' + '))}
           </div>`
        : '';

    return `
        <article class="inv-product-card compact" data-prod-id="${prod.id}" data-prod-cat="${escaparHtml(catLimpia)}" data-category="${escaparHtml(dataCat)}">
            <div class="compact-left">
                <div class="compact-thumb">
                    ${esComboCard ? '<span class="thumb-badge" style="background:#7c3aed;color:#fff;">🎁 COMBO</span>' : (tieneOferta ? '<span class="thumb-badge badge-amber-solid">OFERTA</span>' : '')}
                    <img src="${fotoPortada}" alt="${escaparHtml(prod.nombre)}" loading="lazy" decoding="async">
                </div>
                <div>
                    <h4 class="prod-name">
                        ${escaparHtml(prod.nombre)}
                        ${ahorroComboPct > 0 ? `<span class="sku-tag" style="background:#ecfdf5;color:#047857;border-color:#a7f3d0;">Ahorro ${ahorroComboPct}%</span>` : ''}
                        ${badgeFotos}
                        ${(esComboCard ? mComboCard.stockArmable <= 0 : prod.stock <= 0) ? '<span class="badge-danger-solid">SIN STOCK</span>' : ''}
                    </h4>
                    <p class="prod-sub">SKU: ${escaparHtml(prod.sku)} • ${escaparHtml(prod.categoria)} • Stock: <strong>${escaparHtml(stockCardTxt)}</strong></p>
                    <div class="compact-pricing">
                        <strong>${precioFinalTxt}${unidadPrecioHtml}</strong>
                        ${tieneOferta ? `<del>${precioNormalTxt}</del>` : (esComboCard && mComboCard.precioSeparado > precioFinal ? `<del title="Precio por separado">$${mComboCard.precioSeparado.toLocaleString('es-AR')}</del>` : '')}
                        <span class="cost-pill">${margenTxt}</span>
                        ${badgeMayInv}
                    </div>
                    ${comboDetalleHtml}
                </div>
            </div>
            <div class="compact-actions">
                <div class="visibility-pills-group compact-pills">
                    <button type="button" class="visibility-pill btn-toggle-visibilidad ${prod.publicarWeb ? 'visible' : 'hidden'}" data-id="${prod.id}" title="Cambiar visibilidad en Catálogo Web">
                        ${prod.publicarWeb ? '👁️ Visible en Web' : '🚫 Oculto en Web'}
                    </button>
                    <button type="button" class="visibility-pill btn-toggle-pdf ${incluirEnPdf ? 'pdf-visible' : 'hidden'}" data-id="${prod.id}" title="Incluir o quitar del Catálogo PDF">
                        ${incluirEnPdf ? '📄 En Catálogo PDF' : '🚫 Oculto en PDF'}
                    </button>
                </div>
                <button type="button" class="mini-btn btn-editar-prod" data-id="${prod.id}">✏️ Editar</button>
                <button type="button" class="mini-btn btn-danger-soft btn-eliminar-prod" data-id="${prod.id}" title="Eliminar producto">🗑️ Eliminar</button>
                <button type="button" class="mini-btn btn-story-trigger"
                    data-id="${prod.id}"
                    data-title="${escaparHtml(prod.nombre)}"
                    data-price="${precioFinalTxt}"
                    data-old="${tieneOferta ? precioNormalTxt : ''}"
                    data-img="${fotoPortada}">
                    ✨ Estudio IA
                </button>
            </div>
        </article>
    `;
};

function renderizarProductosCreados() {
    const contenedor = document.getElementById('inv-productos-creados');
    if (!contenedor) return;

    // En modo paginado real (Inventario Pro), no generamos HTML de todo el inventario:
    // solo actualizamos categorías, stats y delegamos el render de la página visible.
    if (!window._invProRenderPaginadoActivo) {
        const productosOrdenados = obtenerProductosOrdenados(window.bovedaProductos);
        contenedor.innerHTML = productosOrdenados.map(window.generarHtmlTarjetaProductoInv).join('');
    }

    if (typeof sincronizarUIconCategorias === 'function') {
        sincronizarUIconCategorias();
    }

    actualizarEstadisticasEncabezadoInventario();
    aplicarFiltrosYPaginacionInventario(false);
}

function obtenerProductosOrdenados(lista) {
    const copia = Array.isArray(lista) ? [...lista] : [];
    const criterio = window.ordenInventarioActual || 'recientes';

    const tieneOferta = (p) => Number(p.precioOferta) > 0 && Number(p.precioOferta) < Number(p.precioNormal);
    const sinStock = (p) => Number(p.stock) <= 0;

    return copia.sort((a, b) => {
        const precioA = obtenerPrecioBaseProducto(a);
        const precioB = obtenerPrecioBaseProducto(b);
        const nombreA = String(a.nombre || '');
        const nombreB = String(b.nombre || '');
        const catA = String(a.categoria || 'General');
        const catB = String(b.categoria || 'General');

        switch (criterio) {
            case 'precio-desc':
                return precioB - precioA;
            case 'precio-asc':
                return precioA - precioB;
            case 'nombre-asc':
                return nombreA.localeCompare(nombreB, 'es', { sensitivity: 'base' });
            case 'nombre-desc':
                return nombreB.localeCompare(nombreA, 'es', { sensitivity: 'base' });
            case 'categoria-asc': {
                const cmpCat = catA.localeCompare(catB, 'es', { sensitivity: 'base' });
                return cmpCat !== 0 ? cmpCat : nombreA.localeCompare(nombreB, 'es', { sensitivity: 'base' });
            }
            case 'oferta-primero':
                return (tieneOferta(b) ? 1 : 0) - (tieneOferta(a) ? 1 : 0);
            case 'oferta-final':
                return (tieneOferta(a) ? 1 : 0) - (tieneOferta(b) ? 1 : 0);
            case 'stock0-primero':
                return (sinStock(b) ? 1 : 0) - (sinStock(a) ? 1 : 0);
            case 'stock0-final':
                return (sinStock(a) ? 1 : 0) - (sinStock(b) ? 1 : 0);
            case 'recientes':
            default:
                return (Number(b.id) || 0) - (Number(a.id) || 0);
        }
    });
}

const STORAGE_KEY_POR_PAGINA = 'cat_alogo_inv_por_pagina';
window.paginaActualInventario = 1;
window.productosPorPagina = parseInt(localStorage.getItem(STORAGE_KEY_POR_PAGINA) || '30', 10) || 30;

function aplicarFiltrosYPaginacionInventario(resetearPagina = false) {
    if (resetearPagina) {
        window.paginaActualInventario = 1;
    }

    const filtroActivo = document.querySelector('#inv-filters .filter-chip.active')?.getAttribute('data-filter') || 'todos';
    const terminoBusqueda = (document.getElementById('inv-search-input')?.value || '').trim().toLowerCase();

    const todasLasTarjetas = Array.from(document.querySelectorAll('#inv-productos-creados .inv-product-card'));
    const tarjetasCoincidentes = [];

    todasLasTarjetas.forEach(card => {
        let coincideFiltro = true;

        if (filtroActivo !== 'todos') {
            if (filtroActivo.startsWith('cat:')) {
                const catBuscada = filtroActivo.slice(4);
                const cardCat = (card.getAttribute('data-prod-cat') || '').toLowerCase();
                coincideFiltro = cardCat === catBuscada;
            } else {
                const cats = (card.getAttribute('data-category') || '').toLowerCase();
                coincideFiltro = cats.includes(filtroActivo);
            }
        }

        const coincideTexto = !terminoBusqueda || card.textContent.toLowerCase().includes(terminoBusqueda);

        if (coincideFiltro && coincideTexto) {
            tarjetasCoincidentes.push(card);
        }
    });

    const porPagina = Math.max(1, Number(window.productosPorPagina) || 30);
    const totalCoincidentes = tarjetasCoincidentes.length;
    const totalPaginas = Math.max(1, Math.ceil(totalCoincidentes / porPagina));

    if (window.paginaActualInventario > totalPaginas) {
        window.paginaActualInventario = totalPaginas;
    }
    if (window.paginaActualInventario < 1) {
        window.paginaActualInventario = 1;
    }

    const paginaActual = window.paginaActualInventario;
    const inicio = (paginaActual - 1) * porPagina;
    const fin = inicio + porPagina;

    todasLasTarjetas.forEach(card => { card.style.display = 'none'; });
    const tarjetasPagina = tarjetasCoincidentes.slice(inicio, fin);
    tarjetasPagina.forEach(card => { card.style.display = ''; });

    const elInfo = document.getElementById('inv-page-info');
    if (elInfo) {
        const cant = tarjetasPagina.length;
        elInfo.innerHTML = `Página <strong>${paginaActual}</strong> de <strong>${totalPaginas}</strong> • <strong>${cant}</strong> ${cant === 1 ? 'producto' : 'productos'}`;
    }

    actualizarPiePaginacionInventario();
    renderizarControlesPaginacion(paginaActual, totalPaginas);
}

function actualizarPiePaginacionInventario() {
    const elFooterStats = document.getElementById('inv-footer-stats');
    if (!elFooterStats) return;

    const productos = Array.isArray(window.bovedaProductos) ? window.bovedaProductos : [];
    const total = productos.length;
    const enWeb = productos.filter(p => !!p.publicarWeb).length;
    const enPdf = productos.filter(p => p.incluirPdf !== false).length;

    elFooterStats.innerHTML = `
        <span>🌐 N° de productos en catálogo Web: <strong>${enWeb.toLocaleString('es-AR')}</strong> de <strong>${total.toLocaleString('es-AR')}</strong> productos</span>
        <span>📄 N° de productos en catálogo PDF: <strong>${enPdf.toLocaleString('es-AR')}</strong> de <strong>${total.toLocaleString('es-AR')}</strong> productos</span>
    `;
}

function renderizarControlesPaginacion(paginaActual, totalPaginas) {
    const contenedor = document.getElementById('inv-page-controls');
    if (!contenedor) return;

    let html = `<button type="button" class="page-btn" data-page="${paginaActual - 1}" ${paginaActual <= 1 ? 'disabled' : ''}>Anterior</button>`;

    const paginasAMostrar = [];
    if (totalPaginas <= 7) {
        for (let i = 1; i <= totalPaginas; i++) paginasAMostrar.push(i);
    } else {
        paginasAMostrar.push(1);
        if (paginaActual > 3) paginasAMostrar.push('...');
        const desde = Math.max(2, paginaActual - 1);
        const hasta = Math.min(totalPaginas - 1, paginaActual + 1);
        for (let i = desde; i <= hasta; i++) paginasAMostrar.push(i);
        if (paginaActual < totalPaginas - 2) paginasAMostrar.push('...');
        paginasAMostrar.push(totalPaginas);
    }

    paginasAMostrar.forEach(item => {
        if (item === '...') {
            html += `<span class="page-ellipsis">…</span>`;
        } else {
            html += `<button type="button" class="page-btn ${item === paginaActual ? 'active' : ''}" data-page="${item}">${item}</button>`;
        }
    });

    html += `<button type="button" class="page-btn" data-page="${paginaActual + 1}" ${paginaActual >= totalPaginas ? 'disabled' : ''}>Siguiente</button>`;

    contenedor.innerHTML = html;

    contenedor.querySelectorAll('.page-btn:not(:disabled)').forEach(btn => {
        btn.addEventListener('click', () => {
            const nuevaPagina = parseInt(btn.getAttribute('data-page'), 10);
            if (!isNaN(nuevaPagina)) {
                window.paginaActualInventario = nuevaPagina;
                aplicarFiltrosYPaginacionInventario(false);
                document.querySelector('.inv-list-column')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });
}

function actualizarEstadisticasEncabezadoInventario() {
    const productos = Array.isArray(window.bovedaProductos) ? window.bovedaProductos : [];

    const total = productos.length;
    const visiblesPdf = productos.filter(p => p.incluirPdf !== false).length;
    const visiblesWeb = productos.filter(p => !!p.publicarWeb).length;

    const elTotal = document.getElementById('stat-total-articulos');
    const elPdf = document.getElementById('stat-visibles-pdf');
    const elWeb = document.getElementById('stat-visibles-web');

    if (elTotal) elTotal.textContent = total.toLocaleString('es-AR');
    if (elPdf) elPdf.textContent = visiblesPdf.toLocaleString('es-AR');
    if (elWeb) elWeb.textContent = visiblesWeb.toLocaleString('es-AR');
}

function resetearFormularioProducto() {
    const form = document.getElementById('form-nuevo-producto');
    if (form) form.reset();

    familiaActiva = 'unidad';
    galeriaImagenes = [];
    comboItemsDraft = [];
    mostrarEstadoCargaImagen('', '');
    const comboSearch = document.getElementById('combo-search-input');
    if (comboSearch) comboSearch.value = '';
    const comboRes = document.getElementById('combo-search-results');
    if (comboRes) comboRes.style.display = 'none';

    const inpEtiqueta = document.getElementById('prod-etiqueta-variante');
    if (inpEtiqueta) inpEtiqueta.value = 'Variantes';
    sincronizarChipsEtiquetaVariante('Variantes');

    document.querySelectorAll('.family-card').forEach(c => c.classList.remove('active'));
    const defaultFam = document.querySelector('.family-card[data-family="unidad"]');
    if (defaultFam) defaultFam.classList.add('active');

    document.getElementById('prod-sku').value = generarSkuAleatorio();
    asegurarBloqueMayoristaModalProd();
    const inpMayMin = document.getElementById('prod-mayorista-min');
    if (inpMayMin) inpMayMin.value = '';
    const chkMayComb = document.getElementById('prod-mayorista-combinar');
    if (chkMayComb) chkMayComb.checked = true;
    actualizarSegunFamilia('unidad');
    renderizarGaleriaSlots();
    calcularRentabilidadEnVivo();

    const boxCatRapida = document.getElementById('box-nueva-cat-rapida');
    if (boxCatRapida) boxCatRapida.style.display = 'none';
    if (typeof sincronizarUIconCategorias === 'function') {
        sincronizarUIconCategorias('General');
    }
}

function generarSkuAleatorio() {
    return 'PRD-' + Math.floor(10000 + Math.random() * 90000);
}
