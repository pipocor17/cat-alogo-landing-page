/* ==========================================================================
   MÓDULO: CAT-WEB • VIDRIERA ONLINE, PERSONALIZACIÓN Y VISTA PREVIA (ETAPAS 1-4)
   ========================================================================== */

const STORAGE_KEY_CW_CONFIG = 'cat_alogo_web_config_v1';
const STORAGE_KEY_CW_PEDIDOS = 'cat_alogo_web_pedidos_v1';
const CW_PC_DEVICE_KEY = 'cat_alogo_pc_device_id_v1';

const CW_ICONOS_RAPIDOS = ['🍔', '👗', '🔧', '🐾', '💻', '☕', '🛒', '🍓', '💈', '📱', '🏋️', '🪴', '🎸', '🧸', '🏪'];

const CW_PLACEHOLDER_SVG =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160">' +
        '<rect width="200" height="160" fill="#f1f5f9"/>' +
        '<g fill="none" stroke="#94a3b8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">' +
        '<rect x="52" y="34" width="96" height="78" rx="10"/>' +
        '<circle cx="80" cy="62" r="8"/>' +
        '<path d="M148 92l-26-26-50 46"/>' +
        '</g></svg>'
    );

window.cwState = {
    previewCat: 'todos',
    previewSearch: '',
    previewDevice: 'mobile',
    previewCart: [],
    draftBanner: '',
    draftLogo: '',
    draftIcono: '🏪',
    draftEnvioTipo: 'fijo',
    draftQrMp: '',
    draftCuponesWeb: []
};

function obtenerPcDeviceIdCw() {
    let id = localStorage.getItem(CW_PC_DEVICE_KEY);
    if (!id) {
        id = 'pc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
        localStorage.setItem(CW_PC_DEVICE_KEY, id);
    }
    return id;
}

function obtenerAuthContextoCw() {
    const authState = window.CatAlogoAuth?.getState?.();
    const db = window.CatAlogoAuth?.getDb?.() || null;
    const storage = window.CatAlogoAuth?.getStorage?.() || null;
    const uid = authState?.uid || null;
    return { db, storage, uid };
}

function obtenerConfigCatWeb() {
    let nombreDef = 'Mi Comercio';
    try {
        const pdfCfg = JSON.parse(localStorage.getItem('cat_alogo_pdf_config_v1') || 'null');
        if (pdfCfg?.headerNombre) nombreDef = pdfCfg.headerNombre;
    } catch { /* fallback */ }

    const defaults = {
        baseUrl: 'https://cat-alogo.com',
        slug: nombreDef.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '') || 'mitienda',
        nombre: nombreDef,
        descripcion: 'Días y Horario de atención: Lunes a sábado 9 a 20 hs.',
        whatsapp: '+5493510000000',
        colorPrimario: '#059669',
        bannerImg: '',
        logoImg: '',
        iconoRapido: '🏪',
        envioTipo: 'fijo', // 'gratis' | 'fijo' | 'porcentaje'
        envioValor: 0,
        ocultarSinStock: true,
        activarMayoristaWeb: false,
        tiendaAbierta: true,
        mensajeCerrado: 'Estamos cerrados por el momento. ¡Volvemos pronto!',
        horarioAutoActivo: false,
        horaApertura: '09:00',
        horaCierre: '20:00',
        pagoAliasCbu: '',
        pagoTitular: '',
        pagoLinkMp: '',
        pagoQrMpImg: '',
        cuponesWeb: [],
        metaPixelId: '',
        gruposMenu: [],
        ultimaSync: null
    };

    try {
        const mpRaw = JSON.parse(localStorage.getItem('cat_alogo_medios_pago_v1') || 'null');
        const dc = mpRaw?.datosCobro || mpRaw?.datosTransferencia || mpRaw || {};
        const aliasMp = String(dc.alias || '').trim();
        const cbuMp = String(dc.cbu || dc.cvu || '').trim();
        const titMp = String(dc.titular || '').trim();
        const bancoMp = String(dc.banco || dc.billetera || '').trim();
        defaults.pagoAliasCbu = aliasMp || cbuMp || '';
        defaults.pagoTitular = [titMp, bancoMp].filter(Boolean).join(' • ');
    } catch { /* sin datos previos */ }

    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_CW_CONFIG) || 'null');
        if (!raw) return defaults;
        const cfgFinal = {
            ...defaults,
            ...raw,
            pagoAliasCbu: raw.pagoAliasCbu !== undefined ? raw.pagoAliasCbu : defaults.pagoAliasCbu,
            pagoTitular: raw.pagoTitular !== undefined ? raw.pagoTitular : defaults.pagoTitular
        };
        if (!cfgFinal.baseUrl || /catalogo-web-chi\.vercel\.app/i.test(cfgFinal.baseUrl)) {
            cfgFinal.baseUrl = 'https://cat-alogo.com';
            localStorage.setItem(STORAGE_KEY_CW_CONFIG, JSON.stringify(cfgFinal));
        }
        return cfgFinal;
    } catch {
        return defaults;
    }
}

function guardarConfigCatWeb(cfg) {
    localStorage.setItem(STORAGE_KEY_CW_CONFIG, JSON.stringify(cfg));
}

function obtenerUrlPublicaCatWeb(cfgOpt) {
    const cfg = cfgOpt || obtenerConfigCatWeb();
    const base = String(cfg.baseUrl || 'https://cat-alogo.com').replace(/\/+$/, '');
    const slug = String(cfg.slug || 'mitienda').replace(/^\/+/, '');
    return `${base}/${slug}`;
}

function obtenerProductosCatWeb() {
    try {
        const arr = JSON.parse(localStorage.getItem('cat_alogo_productos_v1') || '[]');
        return Array.isArray(arr) ? arr : [];
    } catch {
        return [];
    }
}

function guardarProductosCatWeb(lista) {
    window.bovedaProductos = lista;
    localStorage.setItem('cat_alogo_productos_v1', JSON.stringify(lista));
}

function obtenerPedidosCatWeb() {
    try {
        const arr = JSON.parse(localStorage.getItem(STORAGE_KEY_CW_PEDIDOS) || '[]');
        return Array.isArray(arr) ? arr : [];
    } catch {
        return [];
    }
}

function escaparHtmlCw(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatearArsCw(v) {
    const n = Number(v) || 0;
    return `$${n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function esProductoVisibleWebCw(prod, cfg) {
    const vis = prod.publicarWeb !== undefined ? !!prod.publicarWeb : prod.visible !== false;
    if (!vis) return false;
    if (cfg.ocultarSinStock && (Number(prod.stock) || 0) <= 0) return false;
    return true;
}

function obtenerPlantillasWebActivasCw() {
    try {
        const peCfg = JSON.parse(localStorage.getItem('cat_alogo_especiales_cfg_v1') || 'null');
        if (!peCfg || peCfg.habilitado === false || !Array.isArray(peCfg.plantillas)) return [];
        const hoyYmd = new Date().toISOString().slice(0, 10);
        return peCfg.plantillas
            .filter(pl => pl && pl.publicarWeb && !pl.archivada && (!pl.vigenciaHasta || String(pl.vigenciaHasta) >= hoyYmd))
            .map(pl => ({
                id: `pe_tpl_${pl.id}`,
                nombre: pl.nombre || 'Por Encargo',
                categoria: '📋 Por Encargo',
                precioNormal: Math.max(0, Number(pl.precioUnit) || 0),
                precioOferta: 0,
                stock: 999,
                esEncargo: true,
                demoraTxt: String(pl.demoraTxt || '').trim(),
                campana: String(pl.categoria || '').trim(),
                imagenes: []
            }));
    } catch {
        return [];
    }
}

function inyectarEstilosPreviewProCw() {
    if (document.getElementById('cw-preview-pro-styles')) return;
    const st = document.createElement('style');
    st.id = 'cw-preview-pro-styles';
    st.textContent = `
        #cw-device-frame #cw-prev-banner {
            height: 78px !important;
            min-height: 78px !important;
            padding: 0 !important;
            background-size: cover !important;
            background-position: center !important;
            position: relative !important;
            border-bottom: 1px solid rgba(15, 23, 42, 0.08);
        }
        #cw-device-frame #cw-prev-banner::after {
            content: '';
            position: absolute;
            inset: 0;
            background: linear-gradient(180deg, rgba(15, 23, 42, 0.06) 0%, rgba(15, 23, 42, 0.34) 100%);
            pointer-events: none;
        }
        .cw-prev-identity-card {
            background: #ffffff;
            padding: 0 12px 10px;
            display: flex;
            align-items: flex-start;
            gap: 10px;
            border-bottom: 1px solid #f1f5f9;
            position: relative;
            z-index: 2;
        }
        .cw-prev-identity-card #cw-prev-logo {
            margin-top: -24px !important;
            width: 52px !important;
            height: 52px !important;
            min-width: 52px !important;
            border-radius: 50% !important;
            background: #ffffff !important;
            border: 3px solid #ffffff !important;
            box-shadow: 0 4px 12px rgba(15, 23, 42, 0.16) !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            overflow: hidden !important;
            font-size: 1.35rem !important;
        }
        .cw-prev-identity-card #cw-prev-logo img {
            width: 100% !important;
            height: 100% !important;
            object-fit: cover !important;
        }
        .cw-prev-id-texts {
            padding-top: 6px;
            min-width: 0;
            flex: 1;
        }
        .cw-prev-id-texts #cw-prev-nombre {
            color: #0f172a !important;
            font-size: 0.92rem !important;
            font-weight: 800 !important;
            line-height: 1.2 !important;
            margin: 0 !important;
            text-shadow: none !important;
        }
        .cw-prev-id-texts #cw-prev-desc {
            color: #475569 !important;
            font-size: 0.68rem !important;
            line-height: 1.32 !important;
            margin: 3px 0 0 !important;
            text-shadow: none !important;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
        }
        #cw-device-frame .cw-sprod-img {
            height: 106px !important;
            background: #f8fafc !important;
        }
        #cw-device-frame .cw-sprod-img img {
            width: 100% !important;
            height: 100% !important;
            object-fit: cover !important;
        }
        .cw-sprod-encargo-cover {
            width: 100%;
            height: 100%;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 4px;
            background: linear-gradient(135deg, #eef2ff 0%, #f5f3ff 100%);
            color: #4338ca;
            padding: 8px;
            text-align: center;
        }
        .cw-sprod-encargo-pill {
            position: absolute;
            top: 6px;
            left: 6px;
            background: #4f46e5;
            color: #ffffff;
            font-size: 0.6rem;
            font-weight: 800;
            padding: 2px 6px;
            border-radius: 6px;
        }
        .cw-prev-status-pill {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            font-size: 0.62rem;
            font-weight: 800;
            padding: 2px 7px;
            border-radius: 999px;
            margin-left: 6px;
            vertical-align: middle;
        }
        .cw-prev-status-pill.is-open { background: #dcfce7; color: #166534; }
        .cw-prev-status-pill.is-closed { background: #fee2e2; color: #991b1b; }
        .cw-prev-closed-banner {
            margin: 6px 10px 2px;
            padding: 7px 10px;
            border-radius: 9px;
            background: #fef2f2;
            border: 1px solid #fecaca;
            color: #991b1b;
            font-size: 0.68rem;
            font-weight: 700;
            line-height: 1.3;
        }
        #btn-cw-sincronizar {
            position: relative;
        }
        #btn-cw-sincronizar.is-dirty {
            box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.55) !important;
        }
        .cw-dirty-dot {
            display: inline-block;
            width: 9px;
            height: 9px;
            border-radius: 50%;
            background: #fbbf24;
            border: 1.5px solid #ffffff;
            margin-right: 6px;
            vertical-align: middle;
            animation: cwDirtyPulse 1.5s infinite;
        }
        @keyframes cwDirtyPulse {
            0%, 100% { transform: scale(1); opacity: 1; }
            50% { transform: scale(1.35); opacity: 0.65; }
        }
        #modal-cw-prev-wa {
            position: fixed;
            inset: 0;
            z-index: 99990;
            background: rgba(15, 23, 42, 0.65);
            backdrop-filter: blur(4px);
            display: none;
            align-items: center;
            justify-content: center;
            padding: 1rem;
        }
        #modal-cw-prev-wa.active { display: flex; }
        .cw-prev-wa-card {
            width: 100%;
            max-width: 440px;
            background: #ffffff;
            color: #0f172a;
            border-radius: 18px;
            padding: 1.15rem;
            box-shadow: 0 24px 55px rgba(15, 23, 42, 0.35);
            display: flex;
            flex-direction: column;
            gap: 0.75rem;
        }
        .cw-prev-wa-bubble {
            background: #d9fdd3;
            color: #111b21;
            border-radius: 12px;
            padding: 0.75rem 0.9rem;
            font-size: 0.78rem;
            line-height: 1.45;
            white-space: pre-wrap;
            max-height: 46vh;
            overflow-y: auto;
            border: 1px solid #bbf7d0;
        }
    `;
    document.head.appendChild(st);
}

const STORAGE_KEY_CW_DIRTY = 'cat_alogo_web_dirty_v1';

function estaTiendaAbiertaAhoraCw(cfgOpt) {
    const cfg = cfgOpt || obtenerConfigCatWeb();
    if (cfg.tiendaAbierta === false) {
        return { abierta: false, motivo: 'manual' };
    }
    if (cfg.horarioAutoActivo && cfg.horaApertura && cfg.horaCierre) {
        const ahora = new Date();
        const hm = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
        const ap = String(cfg.horaApertura);
        const ci = String(cfg.horaCierre);
        const dentro = ci >= ap ? (hm >= ap && hm <= ci) : (hm >= ap || hm <= ci);
        return { abierta: dentro, motivo: dentro ? 'horario' : 'fuera_horario' };
    }
    return { abierta: true, motivo: 'manual' };
}

function actualizarIndicadorCambiosCw() {
    const btn = document.getElementById('btn-cw-sincronizar');
    if (!btn || btn.disabled) return;
    const hayPendientes = localStorage.getItem(STORAGE_KEY_CW_DIRTY) === '1';
    btn.classList.toggle('is-dirty', hayPendientes);

    let dot = btn.querySelector('.cw-dirty-dot');
    if (hayPendientes) {
        if (!dot) {
            dot = document.createElement('span');
            dot.className = 'cw-dirty-dot';
            btn.prepend(dot);
        }
        btn.title = 'Tenés cambios locales (precios, stock, plantillas o diseño) pendientes de publicar en Cat-Web.';
    } else {
        if (dot) dot.remove();
        btn.title = 'Tu tienda Cat-Web está al día.';
    }
}

window.marcarCambiosCatWebPendientes = function (pendiente = true) {
    if (pendiente) localStorage.setItem(STORAGE_KEY_CW_DIRTY, '1');
    else localStorage.removeItem(STORAGE_KEY_CW_DIRTY);
    actualizarIndicadorCambiosCw();
};

function resolverIndiceVarianteCw(prod, item) {
    if (!prod || !Array.isArray(prod.variantesDetalle) || prod.variantesDetalle.length === 0) return -1;
    const det = prod.variantesDetalle;

    const skuBuscado = String(item?.varSku || item?.sku || '').trim().toLowerCase();
    if (skuBuscado) {
        const porSku = det.findIndex(v => String(v?.sku || '').trim().toLowerCase() === skuBuscado);
        if (porSku !== -1) return porSku;
    }

    const idx = item?.varIdx;
    const nomBuscado = String(item?.varNombre || item?.variante || '').trim().toLowerCase();
    if (idx !== null && idx !== undefined && det[idx]) {
        if (!nomBuscado || String(det[idx].nombre || '').trim().toLowerCase() === nomBuscado) {
            return idx;
        }
    }

    if (nomBuscado) {
        const porNom = det.findIndex(v => String(v?.nombre || '').trim().toLowerCase() === nomBuscado);
        if (porNom !== -1) return porNom;
    }

    if (idx !== null && idx !== undefined && det[idx]) return idx;
    return -1;
}

/* ==========================================================================
   INICIALIZACIÓN Y RENDER PRINCIPAL
   ========================================================================== */
function inicializarCatWeb() {
    if (!document.getElementById('catweb-module-root')) return;

    enlazarEventosCatWeb();
    renderizarTodoCatWeb();
}

function renderizarTodoCatWeb() {
    const cfg = obtenerConfigCatWeb();
    const productos = obtenerProductosCatWeb();
    window.CatAlogoCombos?.recalcularCombosEnBoveda?.(productos);
    const pedidos = obtenerPedidosCatWeb();
    const visibles = productos.filter(p => esProductoVisibleWebCw(p, cfg));

    const urlPublica = obtenerUrlPublicaCatWeb(cfg);
    const elUrl = document.getElementById('cw-public-url-display');
    if (elUrl) {
        elUrl.textContent = urlPublica;
        elUrl.title = urlPublica;
    }

    const elSync = document.getElementById('cw-last-sync-lbl');
    if (elSync) {
        elSync.textContent = cfg.ultimaSync
            ? `Última sincronización: ${new Date(cfg.ultimaSync).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
            : 'Última sincronización: Pendiente de publicar';
    }

    const hoyStr = new Date().toISOString().slice(0, 10);
    const pedidosHoy = pedidos.filter(p => String(p.fecha || '').slice(0, 10) === hoyStr && p.estado !== 'cancelado');
    const montoHoy = pedidosHoy.reduce((a, p) => a + (Number(p.total) || 0), 0);
    const pendientes = pedidos.filter(p => ['nuevo', 'preparando', 'listo', 'en_camino'].includes(obtenerEstadoLogisticoPedidoCw(p)));
    const montoPend = pendientes.reduce((a, p) => a + (Number(p.total) || 0), 0);

    const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    setTxt('cw-kpi-hoy', `${pedidosHoy.length} ${pedidosHoy.length === 1 ? 'Pedido' : 'Pedidos'}`);
    setTxt('cw-kpi-hoy-sub', `${formatearArsCw(montoHoy)} en ventas online hoy`);
    setTxt('cw-kpi-pendientes', `${pendientes.length} ${pendientes.length === 1 ? 'Pendiente' : 'Pendientes'}`);
    setTxt('cw-kpi-pendientes-sub', pendientes.length > 0 ? `${formatearArsCw(montoPend)} por procesar` : 'Sin pedidos pendientes de procesar');
    const encargosWeb = obtenerPlantillasWebActivasCw();
    setTxt('cw-kpi-visibles', `${visibles.length + encargosWeb.length} Visibles`);
    setTxt(
        'cw-kpi-visibles-sub',
        encargosWeb.length > 0
            ? `${visibles.length} de stock + ${encargosWeb.length} por encargo`
            : `de ${productos.length} productos en Bóveda Local`
    );
    setTxt('cw-q-vis-sub', `${visibles.length} de ${productos.length} productos online`);

    renderizarCategoriasToggleCw(productos);
    renderizarResumenMarcaBlancaCw(cfg);
    renderizarVistaPreviaTiendaCw(cfg, visibles);
    actualizarIndicadorCambiosCw();
}

function renderizarCategoriasToggleCw(productos) {
    const cont = document.getElementById('cw-cats-toggle-list');
    const pill = document.getElementById('cw-cats-count-pill');
    if (!cont) return;

    const mapa = {};
    productos.forEach(p => {
        const cat = (p.categoria || 'General').trim() || 'General';
        if (!mapa[cat]) mapa[cat] = { total: 0, visibles: 0 };
        mapa[cat].total++;
        const vis = p.publicarWeb !== undefined ? !!p.publicarWeb : p.visible !== false;
        if (vis) mapa[cat].visibles++;
    });

    const nombres = Object.keys(mapa).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
    if (pill) pill.textContent = `${nombres.length} ${nombres.length === 1 ? 'categoría' : 'categorías'}`;

    if (nombres.length === 0) {
        cont.innerHTML = `<div style="text-align:center; padding:1.2rem; color:#64748b; font-size:0.78rem;">Carga productos en Inventario para gestionar su publicación por categoría.</div>`;
        return;
    }

    cont.innerHTML = nombres.map(cat => {
        const info = mapa[cat];
        const activa = info.visibles > 0;
        return `
            <div class="cw-cat-row">
                <div>
                    <strong>${escaparHtmlCw(cat)}</strong>
                    <small>${info.visibles} de ${info.total} productos visibles online</small>
                </div>
                <label class="cw-toggle" title="Activar o pausar toda la categoría en la web">
                    <input type="checkbox" class="cw-cat-switch" data-cat-name="${escaparHtmlCw(cat)}" ${activa ? 'checked' : ''}>
                    <span class="cw-toggle-slider"></span>
                </label>
            </div>
        `;
    }).join('');
}

function renderizarResumenMarcaBlancaCw(cfg) {
    const cont = document.getElementById('cw-brand-summary');
    if (!cont) return;

    const envioTxt = cfg.envioTipo === 'gratis'
        ? 'Envío Gratis'
        : (cfg.envioTipo === 'porcentaje' ? `${cfg.envioValor}% del pedido` : `Monto fijo ${formatearArsCw(cfg.envioValor)}`);

    let mediosChips = '<span class="cw-chip-mini">Efectivo</span><span class="cw-chip-mini">Transferencia</span>';
    if (window.MediosPagoEngine) {
        const hab = window.MediosPagoEngine.obtenerMediosHabilitados();
        if (hab.length > 0) {
            mediosChips = hab.map(m => {
                let extra = '';
                if (m.modo === 'descuento' && m.porcentaje > 0) extra = ` (-${m.porcentaje}%)`;
                if (m.modo === 'recargo' && m.porcentaje > 0) extra = ` (+${m.porcentaje}%)`;
                return `<span class="cw-chip-mini">${escaparHtmlCw(m.nombre)}${extra}</span>`;
            }).join('');
        }
    }

    cont.innerHTML = `
        <div class="cw-brand-box">
            <small>Identidad y Color</small>
            <strong style="display:flex; align-items:center; gap:0.4rem;">
                <span style="display:inline-block; width:13px; height:13px; border-radius:50%; background:${escaparHtmlCw(cfg.colorPrimario)};"></span>
                ${escaparHtmlCw(cfg.nombre)}
            </strong>
            <div style="font-size:0.7rem; color:#64748b; margin-top:3px;">WhatsApp: ${escaparHtmlCw(cfg.whatsapp || 'Sin configurar')}</div>
        </div>
        <div class="cw-brand-box">
            <small>Logística y Disponibilidad</small>
            <strong>${escaparHtmlCw(envioTxt)} • ${estaTiendaAbiertaAhoraCw(cfg).abierta ? '🟢 Abierta' : '🔴 Cerrada'}</strong>
            <div style="font-size:0.7rem; color:#64748b; margin-top:3px;">
                ${cfg.horarioAutoActivo ? `🕒 Auto ${escaparHtmlCw(cfg.horaApertura)}–${escaparHtmlCw(cfg.horaCierre)} • ` : ''}
                ${cfg.ocultarSinStock ? 'Oculta stock 0' : 'Muestra stock 0'}
            </div>
        </div>
        <div class="cw-brand-box" style="grid-column: 1 / -1;">
            <small>Medios de Pago Habilitados en Cat-Web (desde Bóveda Central)</small>
            <div class="cw-chip-list">${mediosChips}</div>
        </div>
    `;
}

/* ==========================================================================
   VISTA PREVIA INTERACTIVA DE LA TIENDA WEB (MÓVIL / DESKTOP)
   ========================================================================== */
function renderizarCardPreviewProductoCw(p) {
    if (p.esEncargo) {
        const precioFinal = Number(p.precioNormal) || 0;
        return `
            <article class="cw-sprod-card" style="border-color:#c7d2fe;">
                <div class="cw-sprod-img">
                    <span class="cw-sprod-encargo-pill">📋 Por Encargo</span>
                    <div class="cw-sprod-encargo-cover">
                        <span style="font-size:1.45rem;">📌</span>
                        <span style="font-size:0.64rem; font-weight:800;">${escaparHtmlCw(p.demoraTxt || p.campana || 'A pedido')}</span>
                    </div>
                </div>
                <div class="cw-sprod-body">
                    <span class="cw-sprod-name">${escaparHtmlCw(p.nombre)}</span>
                    <div><span class="cw-sprod-price">${formatearArsCw(precioFinal)}</span></div>
                    <button type="button" class="cw-sprod-add" data-prev-add="${escaparHtmlCw(p.id)}" data-prev-name="${escaparHtmlCw(p.nombre)}" data-prev-encargo="1" data-prev-price="${precioFinal}" style="background:#4f46e5;">
                        📋 Encargar
                    </button>
                </div>
            </article>
        `;
    }

    const fotoRaw = (p.imagenes && p.imagenes[0]) ? p.imagenes[0] : '';
    const foto = (fotoRaw && !fotoRaw.includes('producto.png')) ? fotoRaw : CW_PLACEHOLDER_SVG;
    const pNorm = Number(p.precioNormal) || 0;
    const pOfe = Number(p.precioOferta) || 0;
    const hayOferta = pOfe > 0 && pOfe < pNorm;
    const precioFinal = hayOferta ? pOfe : pNorm;
    const cantVar = Array.isArray(p.variantesDetalle) ? p.variantesDetalle.length : 0;

    return `
        <article class="cw-sprod-card">
            <div class="cw-sprod-img">
                ${hayOferta ? '<span class="cw-sprod-offer">OFERTA</span>' : ''}
                ${window.CatAlogoCombos?.esCombo?.(p)
                    ? `<span style="position:absolute; top:6px; left:6px; background:#7c3aed; color:#fff; font-size:0.62rem; font-weight:800; padding:2px 6px; border-radius:6px;">🎁 COMBO</span>`
                    : (cantVar > 0 ? `<span style="position:absolute; top:6px; left:6px; background:rgba(15,23,42,0.84); color:#fff; font-size:0.62rem; font-weight:800; padding:2px 6px; border-radius:6px;">🧩 ${cantVar} talles</span>` : '')}
                <img src="${foto}" alt="${escaparHtmlCw(p.nombre)}">
            </div>
            <div class="cw-sprod-body">
                <span class="cw-sprod-name">${escaparHtmlCw(p.nombre)}</span>
                <div>
                    <span class="cw-sprod-price">${formatearArsCw(precioFinal)}</span>
                    ${hayOferta ? `<span class="cw-sprod-old">${formatearArsCw(pNorm)}</span>` : ''}
                </div>
                ${(() => {
                    const cfgPrev = obtenerConfigCatWeb();
                    const pMay = Number(p.precioMayorista) || 0;
                    const minMay = Number(p.mayoristaMinCant) || 0;
                    if (!cfgPrev.activarMayoristaWeb || pMay <= 0 || minMay < 2) return '';
                    return `<div style="font-size:0.62rem; font-weight:800; color:#3730a3; background:#eef2ff; border:1px solid #c7d2fe; border-radius:5px; padding:1px 5px; width:fit-content; margin-top:2px;">🏷️ ${minMay}+: ${formatearArsCw(pMay)}</div>`;
                })()}
                <button type="button" class="cw-sprod-add" data-prev-add="${escaparHtmlCw(p.id)}" data-prev-name="${escaparHtmlCw(p.nombre)}" data-prev-encargo="0" data-prev-price="${precioFinal}">
                    ${cantVar > 0 ? '🧩 Ver talles' : '+ Agregar'}
                </button>
            </div>
        </article>
    `;
}

function renderizarVistaPreviaTiendaCw(cfg, visibles) {
    const frame = document.getElementById('cw-device-frame');
    if (!frame) return;

    inyectarEstilosPreviewProCw();
    frame.style.setProperty('--cw-primary', cfg.colorPrimario || '#059669');
    frame.classList.toggle('is-mobile', window.cwState.previewDevice === 'mobile');
    frame.classList.toggle('is-desktop', window.cwState.previewDevice === 'desktop');

    const banner = document.getElementById('cw-prev-banner');
    if (banner) {
        banner.style.backgroundImage = cfg.bannerImg
            ? `url("${cfg.bannerImg}")`
            : `linear-gradient(135deg, ${cfg.colorPrimario || '#059669'} 0%, #0f172a 100%)`;

        // Mover logo, nombre y horario debajo del banner para legibilidad 100% limpia
        if (!document.getElementById('cw-prev-identity-card')) {
            const idCard = document.createElement('div');
            idCard.id = 'cw-prev-identity-card';
            idCard.className = 'cw-prev-identity-card';
            const txtBox = document.createElement('div');
            txtBox.className = 'cw-prev-id-texts';

            const elLogo = document.getElementById('cw-prev-logo');
            const elNom = document.getElementById('cw-prev-nombre');
            const elDesc = document.getElementById('cw-prev-desc');
            if (elLogo) idCard.appendChild(elLogo);
            if (elNom) txtBox.appendChild(elNom);
            if (elDesc) txtBox.appendChild(elDesc);
            idCard.appendChild(txtBox);
            banner.insertAdjacentElement('afterend', idCard);
        }
    }

    const encargosWeb = obtenerPlantillasWebActivasCw();
    visibles = [...encargosWeb, ...(Array.isArray(visibles) ? visibles : [])];

    const logoEl = document.getElementById('cw-prev-logo');
    if (logoEl) {
        logoEl.innerHTML = cfg.logoImg
            ? `<img src="${cfg.logoImg}" alt="Logo">`
            : escaparHtmlCw(cfg.iconoRapido || '🏪');
    }

    const estTienda = estaTiendaAbiertaAhoraCw(cfg);
    const elNomPrev = document.getElementById('cw-prev-nombre');
    if (elNomPrev) {
        elNomPrev.innerHTML = `${escaparHtmlCw(cfg.nombre || 'Mi Tienda')}<span class="cw-prev-status-pill ${estTienda.abierta ? 'is-open' : 'is-closed'}">${estTienda.abierta ? '● Abierta' : '● Cerrada'}</span>`;
    }
    document.getElementById('cw-prev-desc').textContent = cfg.descripcion || '';

    document.getElementById('cw-prev-closed-banner')?.remove();
    if (!estTienda.abierta) {
        const idCard = document.getElementById('cw-prev-identity-card') || banner;
        if (idCard) {
            const aviso = document.createElement('div');
            aviso.id = 'cw-prev-closed-banner';
            aviso.className = 'cw-prev-closed-banner';
            const extraHor = estTienda.motivo === 'fuera_horario' ? ` (Horario: ${cfg.horaApertura} a ${cfg.horaCierre} hs)` : '';
            aviso.textContent = `🔴 ${cfg.mensajeCerrado || 'Tienda cerrada temporalmente.'}${extraHor}`;
            idCard.insertAdjacentElement('afterend', aviso);
        }
    }

    const badgesEl = document.getElementById('cw-prev-badges');
    if (badgesEl) {
        const list = [];
        list.push(cfg.envioTipo === 'gratis'
            ? '🛵 Envío Gratis'
            : (cfg.envioTipo === 'porcentaje' ? `🛵 Envío ${cfg.envioValor}%` : `🛵 Envío ${formatearArsCw(cfg.envioValor)}`));
        list.push('🏪 Retiro en Local Gratis');

        if (window.MediosPagoEngine) {
            const descMed = window.MediosPagoEngine.obtenerMediosHabilitados().find(m => m.modo === 'descuento' && m.porcentaje > 0);
            if (descMed) list.push(`🏷️ ${descMed.porcentaje}% OFF en ${descMed.nombre}`);
        }
        badgesEl.innerHTML = list.map(t => `<span class="cw-store-badge">${escaparHtmlCw(t)}</span>`).join('');
    }

    const cats = [...new Set(visibles.map(p => (p.categoria || 'General').trim() || 'General'))].sort();
    const catsEl = document.getElementById('cw-prev-cats');
    if (catsEl) {
        let htmlC = `<button type="button" class="cw-scat-pill ${window.cwState.previewCat === 'todos' ? 'active' : ''}" data-pcat="todos">Todos (${visibles.length})</button>`;
        cats.forEach(c => {
            htmlC += `<button type="button" class="cw-scat-pill ${window.cwState.previewCat === c ? 'active' : ''}" data-pcat="${escaparHtmlCw(c)}">${escaparHtmlCw(c)}</button>`;
        });
        catsEl.innerHTML = htmlC;
    }

    const q = (window.cwState.previewSearch || '').trim().toLowerCase();
    const filtrados = visibles.filter(p => {
        if (window.cwState.previewCat !== 'todos' && ((p.categoria || 'General').trim() || 'General') !== window.cwState.previewCat) {
            return false;
        }
        if (q) {
            const varTxt = Array.isArray(p.variantesDetalle)
                ? p.variantesDetalle.map(v => `${v.nombre || ''} ${v.sku || ''}`).join(' ')
                : '';
            if (!`${p.nombre || ''} ${p.sku || ''} ${p.categoria || ''} ${varTxt}`.toLowerCase().includes(q)) {
                return false;
            }
        }
        return true;
    });

    const gridEl = document.getElementById('cw-prev-grid');
    if (gridEl) {
        if (filtrados.length === 0) {
            gridEl.innerHTML = `<div style="grid-column:1 / -1; text-align:center; padding:2rem 0.6rem; color:#64748b; font-size:0.76rem;">No hay productos visibles para mostrar con este filtro.</div>`;
        } else {
            gridEl.innerHTML = filtrados.slice(0, 24).map(renderizarCardPreviewProductoCw).join('');
        }
    }

    actualizarBarraCarritoPreviewCw();
}

function construirTextoPedidoPreviewCw(modalidad = 'retiro') {
    const cfg = obtenerConfigCatWeb();
    const cart = window.cwState.previewCart || [];
    const subtotal = Math.round(cart.reduce((a, i) => a + i.precio * i.cant, 0) * 100) / 100;
    let envio = 0;
    if (modalidad === 'envio') {
        if (cfg.envioTipo === 'fijo') envio = Number(cfg.envioValor) || 0;
        else if (cfg.envioTipo === 'porcentaje') envio = Math.round(subtotal * ((Number(cfg.envioValor) || 0) / 100));
    }
    const total = Math.round((subtotal + envio) * 100) / 100;
    const lineas = cart.map(i => `• ${i.cant}× ${i.esEncargo ? '📋 ' : ''}${i.nombre || 'Producto'} — *${formatearArsCw(i.precio * i.cant)}*`);

    return [
        `🛍️ *NUEVO PEDIDO — ${cfg.nombre || 'Mi Tienda'}*`,
        `────────────────`,
        ...lineas,
        `────────────────`,
        `Subtotal: ${formatearArsCw(subtotal)}`,
        modalidad === 'envio'
            ? `🛵 Envío a domicilio: ${envio > 0 ? formatearArsCw(envio) : 'Gratis'}`
            : `🏪 Retiro en local: Gratis`,
        `💰 *TOTAL: ${formatearArsCw(total)}*`,
        `────────────────`,
        `_(Vista previa de prueba desde Cat-Alogo PC)_`
    ].join('\n');
}

function abrirModalPruebaWhatsappPreviewCw() {
    let modal = document.getElementById('modal-cw-prev-wa');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modal-cw-prev-wa';
        modal.innerHTML = `
            <div class="cw-prev-wa-card" role="dialog">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <strong style="font-size:0.95rem;">💬 Simulador de Pedido WhatsApp</strong>
                    <button type="button" id="btn-cw-pwa-close" style="border:none; background:#f1f5f9; width:28px; height:28px; border-radius:50%; cursor:pointer; font-weight:800;">✕</button>
                </div>
                <div style="display:flex; gap:6px;">
                    <button type="button" class="cw-btn cw-btn-primary cw-btn-sm" id="btn-cw-pwa-retiro" style="flex:1;">🏪 Retiro en Local</button>
                    <button type="button" class="cw-btn cw-btn-light cw-btn-sm" id="btn-cw-pwa-envio" style="flex:1;">🛵 Envío a Domicilio</button>
                </div>
                <div class="cw-prev-wa-bubble" id="cw-pwa-bubble"></div>
                <div style="display:flex; gap:8px;">
                    <button type="button" class="cw-btn cw-btn-light" id="btn-cw-pwa-copiar" style="flex:1;">📋 Copiar mensaje</button>
                    <button type="button" class="cw-btn cw-btn-primary" id="btn-cw-pwa-abrir" style="flex:1;">💬 Probar en WhatsApp</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        let modo = 'retiro';
        const refrescar = () => {
            const txt = construirTextoPedidoPreviewCw(modo);
            const bub = modal.querySelector('#cw-pwa-bubble');
            if (bub) bub.innerHTML = escaparHtmlCw(txt).replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>').replace(/_([^_\n]+)_/g, '<em>$1</em>');
            modal.querySelector('#btn-cw-pwa-retiro').className = `cw-btn cw-btn-sm ${modo === 'retiro' ? 'cw-btn-primary' : 'cw-btn-light'}`;
            modal.querySelector('#btn-cw-pwa-envio').className = `cw-btn cw-btn-sm ${modo === 'envio' ? 'cw-btn-primary' : 'cw-btn-light'}`;
            modal.dataset.textoActual = txt;
        };

        modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('active'); });
        modal.querySelector('#btn-cw-pwa-close').addEventListener('click', () => modal.classList.remove('active'));
        modal.querySelector('#btn-cw-pwa-retiro').addEventListener('click', () => { modo = 'retiro'; refrescar(); });
        modal.querySelector('#btn-cw-pwa-envio').addEventListener('click', () => { modo = 'envio'; refrescar(); });
        modal.querySelector('#btn-cw-pwa-copiar').addEventListener('click', async (e) => {
            const txt = modal.dataset.textoActual || '';
            try {
                await navigator.clipboard.writeText(txt);
                e.target.textContent = '✅ Copiado';
                setTimeout(() => { e.target.textContent = '📋 Copiar mensaje'; }, 1400);
            } catch {
                prompt('Copiá el mensaje:', txt);
            }
        });
        modal.querySelector('#btn-cw-pwa-abrir').addEventListener('click', () => {
            const cfg = obtenerConfigCatWeb();
            const tel = String(cfg.whatsapp || '').replace(/[^\d]/g, '');
            const txt = modal.dataset.textoActual || '';
            const url = tel ? `https://wa.me/${tel}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`;
            window.open(url, '_blank', 'noopener');
        });
        modal._refrescar = refrescar;
    }

    modal._refrescar?.();
    modal.classList.add('active');
}

function actualizarBarraCarritoPreviewCw() {
    const bar = document.getElementById('cw-prev-cart-bar');
    const info = document.getElementById('cw-prev-cart-info');
    if (!bar || !info) return;

    const cart = window.cwState.previewCart || [];
    if (cart.length === 0) {
        bar.style.display = 'none';
        return;
    }
    const cant = cart.reduce((a, i) => a + i.cant, 0);
    const total = cart.reduce((a, i) => a + i.precio * i.cant, 0);
    info.textContent = `🛒 ${cant} ${cant === 1 ? 'ítem' : 'ítems'} • ${formatearArsCw(total)}`;

    if (!document.getElementById('btn-cw-prev-test-wa')) {
        const btnWa = document.createElement('button');
        btnWa.type = 'button';
        btnWa.id = 'btn-cw-prev-test-wa';
        btnWa.textContent = '💬 Probar';
        btnWa.style.cssText = 'border:none; background:#ffffff; color:#065f46; font-weight:800; font-size:0.68rem; padding:4px 8px; border-radius:7px; cursor:pointer; margin-left:auto; margin-right:6px;';
        btnWa.addEventListener('click', abrirModalPruebaWhatsappPreviewCw);
        const btnClear = document.getElementById('btn-cw-prev-clear-cart');
        if (btnClear && btnClear.parentNode === bar) bar.insertBefore(btnWa, btnClear);
        else bar.appendChild(btnWa);
    }

    bar.style.display = 'flex';
}

/* ==========================================================================
   MODAL PERSONALIZAR TIENDA WEB
   ========================================================================== */
function abrirModalPersonalizarCw() {
    const modal = document.getElementById('modal-cw-personalizar');
    if (!modal) return;

    const cfg = obtenerConfigCatWeb();
    window.cwState.draftBanner = cfg.bannerImg || '';
    window.cwState.draftLogo = cfg.logoImg || '';
    window.cwState.draftIcono = cfg.iconoRapido || '🏪';
    window.cwState.draftEnvioTipo = cfg.envioTipo || 'fijo';
    window.cwState.draftQrMp = cfg.pagoQrMpImg || '';
    window.cwState.draftCuponesWeb = Array.isArray(cfg.cuponesWeb)
        ? cfg.cuponesWeb.map(c => ({ ...c }))
        : [];

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v ?? ''; };
    const DEFAULT_BASE_URL_CW = 'https://cat-alogo.com';
    setVal('cw-inp-base-url', (cfg.baseUrl || '').trim() || DEFAULT_BASE_URL_CW);
    setVal('cw-inp-slug', cfg.slug);

    const inpBaseUrl = document.getElementById('cw-inp-base-url');
    if (inpBaseUrl && !document.getElementById('btn-cw-reset-base-url')) {
        const rowWrap = document.createElement('div');
        rowWrap.style.cssText = 'display:flex; align-items:center; gap:0.4rem; width:100%;';
        inpBaseUrl.parentNode.insertBefore(rowWrap, inpBaseUrl);
        inpBaseUrl.style.flex = '1';
        inpBaseUrl.style.minWidth = '0';
        rowWrap.appendChild(inpBaseUrl);

        const btnResetUrl = document.createElement('button');
        btnResetUrl.type = 'button';
        btnResetUrl.id = 'btn-cw-reset-base-url';
        btnResetUrl.className = 'cw-btn cw-btn-light cw-btn-sm';
        btnResetUrl.style.cssText = 'white-space:nowrap; flex-shrink:0;';
        btnResetUrl.textContent = '↺ Restablecer';
        btnResetUrl.title = `Volver al dominio oficial (${DEFAULT_BASE_URL_CW})`;

        const actualizarEstadoBtnReset = () => {
            const actual = (inpBaseUrl.value || '').trim().replace(/\/+$/, '');
            const distinto = actual !== DEFAULT_BASE_URL_CW;
            btnResetUrl.style.borderColor = distinto ? '#f59e0b' : '';
            btnResetUrl.style.background = distinto ? '#fffbeb' : '';
            btnResetUrl.style.color = distinto ? '#b45309' : '';
        };

        btnResetUrl.addEventListener('click', () => {
            inpBaseUrl.value = DEFAULT_BASE_URL_CW;
            actualizarEstadoBtnReset();
            btnResetUrl.textContent = '✅ Restaurado';
            setTimeout(() => { btnResetUrl.textContent = '↺ Restablecer'; }, 1300);
        });

        inpBaseUrl.addEventListener('input', actualizarEstadoBtnReset);
        rowWrap.appendChild(btnResetUrl);
        inpBaseUrl._actualizarEstadoBtnReset = actualizarEstadoBtnReset;
    }
    inpBaseUrl?._actualizarEstadoBtnReset?.();
    setVal('cw-inp-color', cfg.colorPrimario);
    setVal('cw-inp-nombre', cfg.nombre);
    setVal('cw-inp-whatsapp', cfg.whatsapp);
    setVal('cw-inp-desc', cfg.descripcion);
    setVal('cw-inp-envio-val', cfg.envioValor);

    const chkStock = document.getElementById('cw-chk-ocultar-sin-stock');
    if (chkStock) {
        chkStock.checked = !!cfg.ocultarSinStock;

        // Inyectar bloque Abierto/Cerrado + Horario Automático una sola vez
        if (!document.getElementById('cw-estado-tienda-box')) {
            const box = document.createElement('div');
            box.id = 'cw-estado-tienda-box';
            box.style.cssText = 'margin-top:0.75rem; padding:0.75rem; border-radius:12px; background:#f8fafc; border:1px solid #cbd5e1; display:flex; flex-direction:column; gap:0.55rem;';
            box.innerHTML = `
                <label style="display:flex; align-items:center; gap:0.5rem; font-size:0.8rem; font-weight:700; cursor:pointer;">
                    <input type="checkbox" id="cw-chk-tienda-abierta">
                    <span>🟢 Tienda Abierta (desmarcá para pausar pedidos online en feriados o vacaciones)</span>
                </label>
                <label style="display:flex; align-items:center; gap:0.5rem; font-size:0.76rem; font-weight:600; cursor:pointer; color:#334155;">
                    <input type="checkbox" id="cw-chk-horario-auto">
                    <span>🕒 Activar horario automático diario</span>
                </label>
                <div id="cw-horario-auto-fields" style="display:none; grid-template-columns:1fr 1fr; gap:0.5rem;">
                    <div>
                        <label style="display:block; font-size:0.7rem; font-weight:700; color:#64748b; margin-bottom:2px;">Hora de apertura</label>
                        <input type="time" id="cw-inp-hora-ap" class="cw-input" style="width:100%;">
                    </div>
                    <div>
                        <label style="display:block; font-size:0.7rem; font-weight:700; color:#64748b; margin-bottom:2px;">Hora de cierre</label>
                        <input type="time" id="cw-inp-hora-ci" class="cw-input" style="width:100%;">
                    </div>
                </div>
                <div>
                    <label style="display:block; font-size:0.72rem; font-weight:700; color:#475569; margin-bottom:2px;">Mensaje cuando esté cerrada</label>
                    <input type="text" id="cw-inp-msg-cerrado" class="cw-input" style="width:100%;" placeholder="Ej: Volvemos el lunes a las 9 hs">
                </div>
            `;
            const contChk = chkStock.closest('label') || chkStock.parentElement;
            contChk?.insertAdjacentElement('afterend', box);
            box.querySelector('#cw-chk-horario-auto')?.addEventListener('change', (ev) => {
                const wrapH = document.getElementById('cw-horario-auto-fields');
                if (wrapH) wrapH.style.display = ev.target.checked ? 'grid' : 'none';
            });
        }

        const chkAb = document.getElementById('cw-chk-tienda-abierta');
        const chkHor = document.getElementById('cw-chk-horario-auto');
        const wrapHor = document.getElementById('cw-horario-auto-fields');
        if (chkAb) chkAb.checked = cfg.tiendaAbierta !== false;
        if (chkHor) chkHor.checked = !!cfg.horarioAutoActivo;
        if (wrapHor) wrapHor.style.display = cfg.horarioAutoActivo ? 'grid' : 'none';
        setVal('cw-inp-hora-ap', cfg.horaApertura || '09:00');
        setVal('cw-inp-hora-ci', cfg.horaCierre || '20:00');
        setVal('cw-inp-msg-cerrado', cfg.mensajeCerrado || 'Estamos cerrados por el momento. ¡Volvemos pronto!');

        // Inyectar bloque de Datos de Cobro Online (Alias/CBU + Link/QR MP) una sola vez
        if (!document.getElementById('cw-cobro-online-box')) {
            const boxCobro = document.createElement('div');
            boxCobro.id = 'cw-cobro-online-box';
            boxCobro.style.cssText = 'margin-top:0.75rem; padding:0.75rem; border-radius:12px; background:#f8fafc; border:1px solid #cbd5e1; display:flex; flex-direction:column; gap:0.55rem;';
            boxCobro.innerHTML = `
                <div style="font-size:0.78rem; font-weight:800; color:#0f172a;">💳 Datos de Cobro Online (Cat-Web)</div>
                <div style="font-size:0.7rem; color:#64748b; margin-top:-4px;">Se muestran en el checkout cuando el cliente elige Transferencia o Pago Online.</div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
                    <div>
                        <label style="display:block; font-size:0.7rem; font-weight:700; color:#475569; margin-bottom:2px;">Alias o CBU / CVU</label>
                        <input type="text" id="cw-inp-pago-alias" class="cw-input" style="width:100%;" placeholder="Ej: mitienda.mp">
                    </div>
                    <div>
                        <label style="display:block; font-size:0.7rem; font-weight:700; color:#475569; margin-bottom:2px;">Titular / Banco</label>
                        <input type="text" id="cw-inp-pago-titular" class="cw-input" style="width:100%;" placeholder="Ej: Juan Pérez • Galicia">
                    </div>
                </div>
                <div>
                    <label style="display:block; font-size:0.7rem; font-weight:700; color:#475569; margin-bottom:2px;">Link fijo de Mercado Pago / Pago Online (opcional)</label>
                    <input type="url" id="cw-inp-pago-linkmp" class="cw-input" style="width:100%;" placeholder="https://link.mercadopago.com.ar/...">
                </div>
                <div style="display:flex; align-items:center; gap:0.65rem; flex-wrap:wrap; padding-top:2px;">
                    <div id="cw-pers-qr-mp-prev" style="width:52px; height:52px; border-radius:10px; border:1px solid #cbd5e1; background:#ffffff; display:flex; align-items:center; justify-content:center; overflow:hidden; font-size:0.68rem; color:#94a3b8; font-weight:700;">Sin QR</div>
                    <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
                        <label for="cw-file-qr-mp" class="cw-btn cw-btn-light cw-btn-sm" style="cursor:pointer;">📱 Subir QR de Cobro</label>
                        <input type="file" id="cw-file-qr-mp" accept="image/*" hidden>
                        <button type="button" id="btn-cw-quitar-qr-mp" class="cw-btn cw-btn-light cw-btn-sm">Quitar QR</button>
                    </div>
                </div>
            `;
            document.getElementById('cw-estado-tienda-box')?.insertAdjacentElement('afterend', boxCobro);

            boxCobro.querySelector('#cw-file-qr-mp')?.addEventListener('change', (ev) => {
                const file = ev.target.files?.[0];
                ev.target.value = '';
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (eLoad) => {
                    window.cwState.draftQrMp = eLoad.target.result;
                    actualizarPreviewImagenesModalCw();
                };
                reader.readAsDataURL(file);
            });
            boxCobro.querySelector('#btn-cw-quitar-qr-mp')?.addEventListener('click', () => {
                window.cwState.draftQrMp = '';
                actualizarPreviewImagenesModalCw();
            });
        }

        setVal('cw-inp-pago-alias', cfg.pagoAliasCbu || '');
        setVal('cw-inp-pago-titular', cfg.pagoTitular || '');
        setVal('cw-inp-pago-linkmp', cfg.pagoLinkMp || '');

        // Inyectar bloque Cupones de Descuento + Píxel de Meta una sola vez
        if (!document.getElementById('cw-marketing-box')) {
            const boxMkt = document.createElement('div');
            boxMkt.id = 'cw-marketing-box';
            boxMkt.style.cssText = 'margin-top:0.75rem; padding:0.75rem; border-radius:12px; background:#f8fafc; border:1px solid #cbd5e1; display:flex; flex-direction:column; gap:0.55rem;';
            boxMkt.innerHTML = `
                <div style="font-size:0.78rem; font-weight:800; color:#0f172a;">🏷️ Cupones de Descuento y Píxel de Meta</div>
                <div style="display:grid; grid-template-columns:1.2fr 0.8fr 0.8fr 0.9fr auto; gap:0.35rem; align-items:end;">
                    <div>
                        <label style="display:block; font-size:0.66rem; font-weight:700; color:#475569; margin-bottom:2px;">Código</label>
                        <input type="text" id="cw-cup-cod" class="cw-input" style="width:100%; text-transform:uppercase;" placeholder="BIENVENIDO10">
                    </div>
                    <div>
                        <label style="display:block; font-size:0.66rem; font-weight:700; color:#475569; margin-bottom:2px;">Tipo</label>
                        <select id="cw-cup-tipo" class="cw-input" style="width:100%;">
                            <option value="pct">% OFF</option>
                            <option value="fijo">$ Fijo</option>
                        </select>
                    </div>
                    <div>
                        <label style="display:block; font-size:0.66rem; font-weight:700; color:#475569; margin-bottom:2px;">Valor</label>
                        <input type="number" id="cw-cup-val" class="cw-input" style="width:100%;" min="1" step="any" placeholder="10">
                    </div>
                    <div>
                        <label style="display:block; font-size:0.66rem; font-weight:700; color:#475569; margin-bottom:2px;">Mínimo ($)</label>
                        <input type="number" id="cw-cup-min" class="cw-input" style="width:100%;" min="0" step="any" placeholder="0">
                    </div>
                    <button type="button" id="btn-cw-add-cupon" class="cw-btn cw-btn-primary cw-btn-sm" style="height:34px;">+ Sumar</button>
                </div>
                <div id="cw-cupones-list" style="display:flex; flex-direction:column; gap:0.35rem;"></div>
                <div style="border-top:1px dashed #cbd5e1; padding-top:0.5rem; margin-top:0.15rem;">
                    <label style="display:block; font-size:0.7rem; font-weight:700; color:#475569; margin-bottom:2px;">📊 ID del Píxel de Meta / Facebook (opcional, solo números)</label>
                    <input type="text" id="cw-inp-meta-pixel" class="cw-input" style="width:100%;" placeholder="Ej: 123456789012345 (dejalo vacío si no usás anuncios)">
                </div>
            `;
            document.getElementById('cw-cobro-online-box')?.insertAdjacentElement('afterend', boxMkt);

            const renderCuponesDraftCw = () => {
                const listEl = document.getElementById('cw-cupones-list');
                if (!listEl) return;
                const lista = window.cwState.draftCuponesWeb || [];
                if (lista.length === 0) {
                    listEl.innerHTML = `<div style="font-size:0.71rem; color:#94a3b8; font-style:italic;">Sin cupones creados todavía.</div>`;
                    return;
                }
                listEl.innerHTML = lista.map((c, idx) => `
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; padding:0.4rem 0.6rem; border-radius:9px; background:#ffffff; border:1px solid ${c.activo ? '#cbd5e1' : '#e2e8f0'}; opacity:${c.activo ? '1' : '0.6'}; font-size:0.74rem;">
                        <div>
                            <strong style="font-family:monospace; color:#0f172a;">${escaparHtmlCw(c.codigo)}</strong>
                            <span style="margin-left:6px; font-weight:700; color:#059669;">${c.tipo === 'fijo' ? `-${formatearArsCw(c.valor)}` : `-${c.valor}%`}</span>
                            ${Number(c.montoMinimo) > 0 ? `<span style="margin-left:6px; color:#64748b; font-size:0.68rem;">(mín. ${formatearArsCw(c.montoMinimo)})</span>` : ''}
                        </div>
                        <div style="display:flex; align-items:center; gap:0.35rem;">
                            <button type="button" data-cup-toggle="${idx}" class="cw-btn cw-btn-light cw-btn-sm" style="padding:2px 7px; font-size:0.68rem;">${c.activo ? '🟢 Activo' : '⚪ Pausado'}</button>
                            <button type="button" data-cup-del="${idx}" class="cw-btn cw-btn-danger-soft cw-btn-sm" style="padding:2px 7px; font-size:0.68rem;">✕</button>
                        </div>
                    </div>
                `).join('');
            };
            boxMkt._renderCupones = renderCuponesDraftCw;

            boxMkt.querySelector('#btn-cw-add-cupon')?.addEventListener('click', () => {
                const cod = String(document.getElementById('cw-cup-cod')?.value || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
                const tipo = document.getElementById('cw-cup-tipo')?.value === 'fijo' ? 'fijo' : 'pct';
                const valor = Math.max(0, parseFloat(document.getElementById('cw-cup-val')?.value) || 0);
                const montoMinimo = Math.max(0, parseFloat(document.getElementById('cw-cup-min')?.value) || 0);
                if (!cod || valor <= 0) {
                    alert('Ingresá un código (ej: BIENVENIDO10) y un valor mayor a 0.');
                    return;
                }
                if (tipo === 'pct' && valor > 95) {
                    alert('El porcentaje de descuento no puede superar el 95%.');
                    return;
                }
                window.cwState.draftCuponesWeb = [
                    ...(window.cwState.draftCuponesWeb || []).filter(c => c.codigo !== cod),
                    { codigo: cod, tipo, valor, montoMinimo, activo: true }
                ];
                setVal('cw-cup-cod', '');
                setVal('cw-cup-val', '');
                setVal('cw-cup-min', '');
                renderCuponesDraftCw();
            });

            boxMkt.querySelector('#cw-cupones-list')?.addEventListener('click', (ev) => {
                const btnTog = ev.target.closest('[data-cup-toggle]');
                const btnDel = ev.target.closest('[data-cup-del]');
                if (btnTog) {
                    const idx = Number(btnTog.getAttribute('data-cup-toggle'));
                    if (window.cwState.draftCuponesWeb[idx]) {
                        window.cwState.draftCuponesWeb[idx].activo = !window.cwState.draftCuponesWeb[idx].activo;
                        renderCuponesDraftCw();
                    }
                } else if (btnDel) {
                    const idx = Number(btnDel.getAttribute('data-cup-del'));
                    window.cwState.draftCuponesWeb.splice(idx, 1);
                    renderCuponesDraftCw();
                }
            });
        }

        document.getElementById('cw-marketing-box')?._renderCupones?.();
        setVal('cw-inp-meta-pixel', cfg.metaPixelId || '');

        // Interruptor de privacidad para precios mayoristas por volumen en Cat-Web
        if (!document.getElementById('cw-mayorista-web-box')) {
            const boxMay = document.createElement('div');
            boxMay.id = 'cw-mayorista-web-box';
            boxMay.style.cssText = 'margin-top:0.75rem; padding:0.75rem; border-radius:12px; background:#eef2ff; border:1px solid #c7d2fe; display:flex; flex-direction:column; gap:0.35rem;';
            boxMay.innerHTML = `
                <label style="display:flex; align-items:center; gap:0.5rem; font-size:0.8rem; font-weight:800; color:#312e81; cursor:pointer;">
                    <input type="checkbox" id="cw-chk-mayorista-web">
                    <span>🏷️ Activar precios mayoristas por cantidad en Cat-Web</span>
                </label>
                <div style="font-size:0.7rem; color:#4338ca; line-height:1.35;">
                    <strong>Privacidad protegida:</strong> apagado por defecto (no sube ningún precio mayorista a internet). Si lo encendés, solo se publican los productos que tengan un <strong>Mín. Mayorista ≥ 2</strong>; los mayoristas manuales siguen siendo privados de tu POS.
                </div>
            `;
            document.getElementById('cw-marketing-box')?.insertAdjacentElement('afterend', boxMay);
        }
        const chkMayWeb = document.getElementById('cw-chk-mayorista-web');
        if (chkMayWeb) chkMayWeb.checked = !!cfg.activarMayoristaWeb;
    }

    document.querySelectorAll('#cw-color-swatches .cw-swatch').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-color').toLowerCase() === String(cfg.colorPrimario).toLowerCase());
    });

    const iconsGrid = document.getElementById('cw-icons-grid');
    if (iconsGrid) {
        iconsGrid.innerHTML = CW_ICONOS_RAPIDOS.map(ico =>
            `<button type="button" class="cw-icon-opt ${!cfg.logoImg && cfg.iconoRapido === ico ? 'active' : ''}" data-cw-ico="${ico}">${ico}</button>`
        ).join('');
    }

    actualizarPreviewImagenesModalCw();
    actualizarUiEnvioModalCw();
    modal.classList.add('active');
}

function actualizarPreviewImagenesModalCw() {
    const bPrev = document.getElementById('cw-pers-banner-prev');
    if (bPrev) {
        if (window.cwState.draftBanner) {
            bPrev.style.backgroundImage = `url("${window.cwState.draftBanner}")`;
            bPrev.innerHTML = '';
        } else {
            bPrev.style.backgroundImage = 'none';
            bPrev.innerHTML = '<span>Sin portada (usa color principal)</span>';
        }
    }

    const lPrev = document.getElementById('cw-pers-logo-prev');
    if (lPrev) {
        lPrev.innerHTML = window.cwState.draftLogo
            ? `<img src="${window.cwState.draftLogo}" alt="Logo">`
            : escaparHtmlCw(window.cwState.draftIcono || '🏪');
    }

    const qrPrev = document.getElementById('cw-pers-qr-mp-prev');
    if (qrPrev) {
        qrPrev.innerHTML = window.cwState.draftQrMp
            ? `<img src="${window.cwState.draftQrMp}" alt="QR Cobro" style="width:100%;height:100%;object-fit:contain;">`
            : 'Sin QR';
    }
}

function actualizarUiEnvioModalCw() {
    const tipo = window.cwState.draftEnvioTipo;
    document.querySelectorAll('#cw-ship-modes .cw-ship-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-ship') === tipo);
    });
    const wrap = document.getElementById('cw-ship-val-wrap');
    const lbl = document.getElementById('cw-lbl-envio-val');
    if (wrap) wrap.style.display = tipo === 'gratis' ? 'none' : 'block';
    if (lbl) lbl.textContent = tipo === 'porcentaje' ? 'Porcentaje de envío sobre el pedido (%)' : 'Monto fijo de envío ($ ARS)';
}

async function guardarPersonalizacionCw(e) {
    e.preventDefault();
    const actual = obtenerConfigCatWeb();
    const nombreNuevo = (document.getElementById('cw-inp-nombre')?.value || 'Mi Tienda').trim();
    const slugInput = (document.getElementById('cw-inp-slug')?.value || '').trim();
    const slugFinal = slugInput
        ? slugInput.toLowerCase().replace(/[^a-z0-9-]+/g, '')
        : (actual.slug || nombreNuevo.toLowerCase().replace(/[^a-z0-9]/g, '') || 'mitienda');

    const nuevo = {
        ...actual,
        baseUrl: (document.getElementById('cw-inp-base-url')?.value || '').trim().replace(/\/+$/, '') || 'https://cat-alogo.com',
        slug: slugFinal,
        colorPrimario: document.getElementById('cw-inp-color')?.value || '#059669',
        bannerImg: window.cwState.draftBanner,
        logoImg: window.cwState.draftLogo,
        iconoRapido: window.cwState.draftIcono,
        nombre: nombreNuevo,
        whatsapp: (document.getElementById('cw-inp-whatsapp')?.value || '').trim(),
        descripcion: (document.getElementById('cw-inp-desc')?.value || '').trim(),
        envioTipo: window.cwState.draftEnvioTipo,
        envioValor: window.cwState.draftEnvioTipo === 'gratis' ? 0 : Math.max(0, parseFloat(document.getElementById('cw-inp-envio-val')?.value) || 0),
        ocultarSinStock: !!document.getElementById('cw-chk-ocultar-sin-stock')?.checked,
        activarMayoristaWeb: !!document.getElementById('cw-chk-mayorista-web')?.checked,
        tiendaAbierta: document.getElementById('cw-chk-tienda-abierta') ? !!document.getElementById('cw-chk-tienda-abierta').checked : (actual.tiendaAbierta !== false),
        horarioAutoActivo: !!document.getElementById('cw-chk-horario-auto')?.checked,
        horaApertura: document.getElementById('cw-inp-hora-ap')?.value || '09:00',
        horaCierre: document.getElementById('cw-inp-hora-ci')?.value || '20:00',
        mensajeCerrado: (document.getElementById('cw-inp-msg-cerrado')?.value || '').trim() || 'Estamos cerrados por el momento. ¡Volvemos pronto!',
        pagoAliasCbu: (document.getElementById('cw-inp-pago-alias')?.value || '').trim(),
        pagoTitular: (document.getElementById('cw-inp-pago-titular')?.value || '').trim(),
        pagoLinkMp: (document.getElementById('cw-inp-pago-linkmp')?.value || '').trim(),
        pagoQrMpImg: window.cwState.draftQrMp || '',
        cuponesWeb: Array.isArray(window.cwState.draftCuponesWeb) ? window.cwState.draftCuponesWeb : [],
        metaPixelId: String(document.getElementById('cw-inp-meta-pixel')?.value || '').replace(/[^\d]/g, '').trim()
    };

    const btnSubmit = document.querySelector('#form-cw-personalizar button[type="submit"]');
    const txtOrig = btnSubmit ? btnSubmit.textContent : '';
    if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.textContent = '⏳ Guardando y sincronizando...';
    }

    try {
        const cambioMayWeb = Boolean(actual.activarMayoristaWeb) !== Boolean(nuevo.activarMayoristaWeb);
        guardarConfigCatWeb(nuevo);
        if (cambioMayWeb) window.marcarCambiosCatWebPendientes?.(true);
        const synced = await publicarPersonalizacionEnVendorsCw(nuevo);
        if (synced) {
            nuevo.ultimaSync = new Date().toISOString();
            guardarConfigCatWeb(nuevo);
        }
        document.getElementById('modal-cw-personalizar')?.classList.remove('active');
        renderizarTodoCatWeb();
    } catch (err) {
        console.error('Error sincronizando personalización web:', err);
        alert(`⚠️ Se guardó en tu PC, pero falló la subida a la nube: ${err.message || err}`);
    } finally {
        if (btnSubmit) {
            btnSubmit.disabled = false;
            btnSubmit.textContent = txtOrig;
        }
    }
}

/* ==========================================================================
   MODAL CÓDIGO QR
   ========================================================================== */
function abrirModalQrCatWeb() {
    const modal = document.getElementById('modal-cw-qr');
    if (!modal) return;
    const cfg = obtenerConfigCatWeb();
    const url = obtenerUrlPublicaCatWeb(cfg);
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=8&data=${encodeURIComponent(url)}`;

    document.getElementById('cw-qr-store-name').textContent = cfg.nombre;
    document.getElementById('cw-qr-url-lbl').textContent = url;
    const img = document.getElementById('cw-qr-img');
    if (img) img.src = qrUrl;

    modal.classList.add('active');
}

/* ==========================================================================
   EVENTOS DEL MÓDULO CAT-WEB
   ========================================================================== */
function enlazarEventosCatWeb() {
    const root = document.getElementById('catweb-module-root');
    if (!root || root.dataset.cwBound) return;
    root.dataset.cwBound = '1';

    document.getElementById('btn-cw-copiar-url')?.addEventListener('click', async () => {
        const url = obtenerUrlPublicaCatWeb();
        try {
            await navigator.clipboard.writeText(url);
            const btn = document.getElementById('btn-cw-copiar-url');
            if (btn) { const t = btn.textContent; btn.textContent = '✅ Copiado'; setTimeout(() => btn.textContent = t, 1400); }
        } catch {
            prompt('Copia el enlace de tu tienda:', url);
        }
    });

    document.getElementById('btn-cw-compartir-url')?.addEventListener('click', () => {
        const cfg = obtenerConfigCatWeb();
        const msg = `🛍️ ¡Hola! Te comparto nuestro catálogo online de *${cfg.nombre}* para que veas precios y hagas tu pedido:\n${obtenerUrlPublicaCatWeb(cfg)}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    });

    document.getElementById('btn-cw-visitar-url')?.addEventListener('click', () => {
        window.open(obtenerUrlPublicaCatWeb(), '_blank', 'noopener');
    });

    document.getElementById('btn-cw-abrir-qr')?.addEventListener('click', abrirModalQrCatWeb);

    document.getElementById('btn-cw-personalizar')?.addEventListener('click', abrirModalPersonalizarCw);
    document.getElementById('btn-cw-abrir-personalizar-card')?.addEventListener('click', abrirModalPersonalizarCw);
    document.getElementById('btn-cw-abrir-visibilidad')?.addEventListener('click', () => {
        if (typeof abrirModalVisibilidadCatWeb === 'function') {
            abrirModalVisibilidadCatWeb();
        } else {
            document.getElementById('cw-cats-toggle-list')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    });
    document.getElementById('btn-cw-abrir-menu')?.addEventListener('click', () => {
        if (typeof abrirModalOrganizarMenuCatWeb === 'function') {
            abrirModalOrganizarMenuCatWeb();
        }
    });

    document.getElementById('cw-cats-toggle-list')?.addEventListener('change', (e) => {
        if (!e.target.classList.contains('cw-cat-switch')) return;
        const cat = e.target.getAttribute('data-cat-name');
        const activar = e.target.checked;
        const productos = obtenerProductosCatWeb();
        productos.forEach(p => {
            if (((p.categoria || 'General').trim() || 'General') === cat) {
                p.visible = activar;
                p.publicarWeb = activar;
                p.visibleWeb = activar;
                p.publicado = activar;
            }
        });
        guardarProductosCatWeb(productos);
        renderizarTodoCatWeb();
    });

    document.querySelectorAll('.cw-dev-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.cw-dev-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            window.cwState.previewDevice = btn.getAttribute('data-cw-dev');
            renderizarTodoCatWeb();
        });
    });

    document.getElementById('cw-prev-search')?.addEventListener('input', (e) => {
        window.cwState.previewSearch = e.target.value;
        const cfg = obtenerConfigCatWeb();
        renderizarVistaPreviaTiendaCw(cfg, obtenerProductosCatWeb().filter(p => esProductoVisibleWebCw(p, cfg)));
    });

    document.getElementById('cw-prev-cats')?.addEventListener('click', (e) => {
        const pill = e.target.closest('.cw-scat-pill');
        if (!pill) return;
        window.cwState.previewCat = pill.getAttribute('data-pcat');
        const cfg = obtenerConfigCatWeb();
        renderizarVistaPreviaTiendaCw(cfg, obtenerProductosCatWeb().filter(p => esProductoVisibleWebCw(p, cfg)));
    });

    document.getElementById('cw-prev-grid')?.addEventListener('click', (e) => {
        const btnAdd = e.target.closest('.cw-sprod-add');
        if (!btnAdd) return;
        const id = btnAdd.getAttribute('data-prev-add');
        const nombre = btnAdd.getAttribute('data-prev-name') || 'Producto';
        const esEncargo = btnAdd.getAttribute('data-prev-encargo') === '1';
        const precio = parseFloat(btnAdd.getAttribute('data-prev-price')) || 0;
        const ex = window.cwState.previewCart.find(i => i.id === id);
        if (ex) ex.cant++;
        else window.cwState.previewCart.push({ id, nombre, esEncargo, precio, cant: 1 });
        actualizarBarraCarritoPreviewCw();
    });

    document.getElementById('btn-cw-prev-clear-cart')?.addEventListener('click', () => {
        window.cwState.previewCart = [];
        actualizarBarraCarritoPreviewCw();
    });

    const modalPers = document.getElementById('modal-cw-personalizar');
    const cerrarPers = () => modalPers?.classList.remove('active');
    document.getElementById('btn-cw-cerrar-pers')?.addEventListener('click', cerrarPers);
    document.getElementById('btn-cw-cancelar-pers')?.addEventListener('click', cerrarPers);
    modalPers?.addEventListener('click', (e) => { if (e.target === modalPers) cerrarPers(); });
    document.getElementById('form-cw-personalizar')?.addEventListener('submit', guardarPersonalizacionCw);

    document.getElementById('cw-color-swatches')?.addEventListener('click', (e) => {
        const sw = e.target.closest('.cw-swatch');
        if (!sw) return;
        const color = sw.getAttribute('data-color');
        document.getElementById('cw-inp-color').value = color;
        document.querySelectorAll('#cw-color-swatches .cw-swatch').forEach(b => b.classList.remove('active'));
        sw.classList.add('active');
    });

    document.getElementById('cw-icons-grid')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.cw-icon-opt');
        if (!btn) return;
        window.cwState.draftLogo = '';
        window.cwState.draftIcono = btn.getAttribute('data-cw-ico');
        document.querySelectorAll('#cw-icons-grid .cw-icon-opt').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        actualizarPreviewImagenesModalCw();
    });

    const leerImagenArchivoCw = (inputId, destinoProp) => {
        document.getElementById(inputId)?.addEventListener('change', (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                window.cwState[destinoProp] = ev.target.result;
                actualizarPreviewImagenesModalCw();
            };
            reader.readAsDataURL(file);
            e.target.value = '';
        });
    };
    leerImagenArchivoCw('cw-file-banner', 'draftBanner');
    leerImagenArchivoCw('cw-file-logo', 'draftLogo');

    document.getElementById('btn-cw-quitar-banner')?.addEventListener('click', () => {
        window.cwState.draftBanner = '';
        actualizarPreviewImagenesModalCw();
    });
    document.getElementById('btn-cw-quitar-logo')?.addEventListener('click', () => {
        window.cwState.draftLogo = '';
        actualizarPreviewImagenesModalCw();
    });

    document.getElementById('cw-ship-modes')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.cw-ship-btn');
        if (!btn) return;
        window.cwState.draftEnvioTipo = btn.getAttribute('data-ship');
        actualizarUiEnvioModalCw();
    });

    const modalQr = document.getElementById('modal-cw-qr');
    const cerrarQr = () => modalQr?.classList.remove('active');
    document.getElementById('btn-cw-cerrar-qr')?.addEventListener('click', cerrarQr);
    modalQr?.addEventListener('click', (e) => { if (e.target === modalQr) cerrarQr(); });

    document.getElementById('btn-cw-qr-descargar')?.addEventListener('click', () => {
        const img = document.getElementById('cw-qr-img');
        if (!img?.src) return;
        window.open(img.src, '_blank', 'noopener');
    });

    document.getElementById('btn-cw-qr-imprimir')?.addEventListener('click', () => {
        const area = document.getElementById('cw-qr-print-area');
        if (!area) return;
        const w = window.open('', '_blank', 'width=420,height=520');
        if (!w) return;
        w.document.write(`<html><head><title>QR Cat-Web</title><style>body{font-family:Inter,Arial,sans-serif;text-align:center;padding:30px;}img{width:240px;height:240px;margin:16px 0;}</style></head><body>${area.innerHTML}<script>window.onload=()=>{window.print();}</script></body></html>`);
        w.document.close();
    });
}

if (!window._cwMediosListener) {
    window.addEventListener('cat-alogo:medios-pago-actualizados', () => {
        if (document.getElementById('catweb-module-root')) renderizarTodoCatWeb();
    });
    window._cwMediosListener = true;
}

/* ==========================================================================
   ETAPA 2 CAT-WEB: VISIBILIDAD EN ACORDEÓN, MENÚ POR GRUPOS Y RADAR → POS
   ========================================================================== */
Object.assign(window.cwState, {
    radarTab: 'todos',
    sonidoActivo: true,
    visSearch: '',
    visAbiertas: {},
    draftGruposMenu: [],
    ticketActivoId: null
});

function guardarPedidosCatWeb(lista) {
    localStorage.setItem(STORAGE_KEY_CW_PEDIDOS, JSON.stringify(lista));
}

function reproducirBeepCatWeb() {
    if (!window.cwState.sonidoActivo) return;
    try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        const ctx = new Ctx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.setValueAtTime(1174, ctx.currentTime + 0.11);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.34);
    } catch { /* sin audio */ }
}

window.abrirModalVisibilidadCatWeb = function () {
    const modal = document.getElementById('modal-cw-visibilidad');
    if (!modal) return;
    window.cwState.visSearch = '';
    const inp = document.getElementById('cw-vis-search');
    if (inp) inp.value = '';
    renderizarAcordeonVisibilidadCw();
    modal.classList.add('active');
};

function renderizarAcordeonVisibilidadCw() {
    const cont = document.getElementById('cw-vis-accordion');
    const pill = document.getElementById('cw-vis-resumen-pill');
    if (!cont) return;

    const productos = obtenerProductosCatWeb();
    const esVis = (p) => p.publicarWeb !== undefined ? !!p.publicarWeb : p.visible !== false;
    const totalVis = productos.filter(esVis).length;
    if (pill) pill.textContent = `${totalVis} de ${productos.length} visibles`;

    const q = (window.cwState.visSearch || '').trim().toLowerCase();
    const grupos = {};

    productos.forEach(p => {
        const cat = (p.categoria || 'General').trim() || 'General';
        if (q && !`${p.nombre || ''} ${p.sku || ''} ${cat}`.toLowerCase().includes(q)) return;
        if (!grupos[cat]) grupos[cat] = [];
        grupos[cat].push(p);
    });

    const cats = Object.keys(grupos).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
    if (cats.length === 0) {
        cont.innerHTML = `<div style="text-align:center; padding:1.8rem; color:#64748b; font-size:0.8rem;">No se encontraron productos con ese filtro.</div>`;
        return;
    }

    cont.innerHTML = cats.map((cat, idx) => {
        const lista = grupos[cat];
        const visCat = lista.filter(esVis).length;
        const abierta = q ? true : (window.cwState.visAbiertas[cat] ?? (idx === 0));

        const itemsHtml = lista.map(p => {
            const online = esVis(p);
            const fotoRaw = (p.imagenes && p.imagenes[0]) ? p.imagenes[0] : '';
            const foto = (fotoRaw && !fotoRaw.includes('producto.png')) ? fotoRaw : CW_PLACEHOLDER_SVG;
            return `
                <div class="cw-vis-prod-row">
                    <div class="cw-vis-prod-left">
                        <img src="${foto}" alt="${escaparHtmlCw(p.nombre)}" class="cw-vis-thumb">
                        <div style="min-width:0;">
                            <strong>${escaparHtmlCw(p.nombre)}</strong>
                            <span class="${online ? 'cw-status-online' : 'cw-status-oculto'}">${online ? 'ONLINE' : 'OCULTO'}</span>
                            <span style="font-size:0.68rem; color:#64748b; margin-left:6px;">Stock: ${Number(p.stock) || 0}</span>
                        </div>
                    </div>
                    <label class="cw-toggle">
                        <input type="checkbox" class="cw-vis-prod-switch" data-prod-id="${escaparHtmlCw(p.id)}" ${online ? 'checked' : ''}>
                        <span class="cw-toggle-slider"></span>
                    </label>
                </div>
            `;
        }).join('');

        return `
            <div class="cw-acc-item ${abierta ? 'is-open' : ''}" data-acc-cat="${escaparHtmlCw(cat)}">
                <div class="cw-acc-head">
                    <div class="cw-acc-head-left">
                        <span class="cw-acc-chevron">▼</span>
                        <div>
                            <strong>${escaparHtmlCw(cat)}</strong>
                            <small>${visCat} de ${lista.length} visibles</small>
                        </div>
                    </div>
                    <label class="cw-toggle" onclick="event.stopPropagation()">
                        <input type="checkbox" class="cw-vis-cat-switch" data-cat-name="${escaparHtmlCw(cat)}" ${visCat > 0 ? 'checked' : ''}>
                        <span class="cw-toggle-slider"></span>
                    </label>
                </div>
                <div class="cw-acc-body">${itemsHtml}</div>
            </div>
        `;
    }).join('');
}

window.abrirModalOrganizarMenuCatWeb = function () {
    const modal = document.getElementById('modal-cw-menu');
    if (!modal) return;
    const cfg = obtenerConfigCatWeb();
    window.cwState.draftGruposMenu = JSON.parse(JSON.stringify(Array.isArray(cfg.gruposMenu) ? cfg.gruposMenu : []));
    renderizarGruposMenuModalCw();
    modal.classList.add('active');
};

function renderizarGruposMenuModalCw() {
    const cont = document.getElementById('cw-menu-groups-list');
    if (!cont) return;

    const productos = obtenerProductosCatWeb();
    const todasCats = [...new Set(productos.map(p => (p.categoria || 'General').trim() || 'General'))]
        .sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

    const grupos = window.cwState.draftGruposMenu;
    if (grupos.length === 0) {
        cont.innerHTML = `
            <div style="text-align:center; padding:1.6rem; background:#f8fafc; border:1.5px dashed #cbd5e1; border-radius:12px; color:#64748b; font-size:0.79rem;">
                Todavía no creaste grupos. Escribe un nombre arriba (ej: <strong>Almacén</strong>) para agrupar varias categorías juntas en el menú de tu tienda.
            </div>
        `;
        return;
    }

    cont.innerHTML = grupos.map((g, gIdx) => {
        const pillsHtml = (g.categorias || []).length > 0
            ? g.categorias.map(c => `<span class="cw-menu-pill">${escaparHtmlCw(c)}</span>`).join('')
            : `<span style="font-size:0.72rem; color:#94a3b8;">Marca abajo las categorías que van dentro de este grupo</span>`;

        const checksHtml = todasCats.map(cat => {
            const checked = (g.categorias || []).includes(cat);
            return `
                <label class="cw-menu-chk-item">
                    <input type="checkbox" class="cw-menu-cat-chk" data-gidx="${gIdx}" data-cat="${escaparHtmlCw(cat)}" ${checked ? 'checked' : ''}>
                    <span>${escaparHtmlCw(cat)}</span>
                </label>
            `;
        }).join('');

        return `
            <div class="cw-menu-group-card">
                <div class="cw-menu-group-top">
                    <strong>📁 ${escaparHtmlCw(g.nombre)}</strong>
                    <button type="button" class="cw-btn cw-btn-danger-soft cw-btn-sm btn-cw-del-group" data-gidx="${gIdx}">🗑️ Eliminar</button>
                </div>
                <div class="cw-menu-pills">${pillsHtml}</div>
                <div class="cw-menu-checks-grid">${checksHtml}</div>
            </div>
        `;
    }).join('');
}

function simularPedidoWebPruebaCw() {
    const cfg = obtenerConfigCatWeb();
    const productos = obtenerProductosCatWeb().filter(p => esProductoVisibleWebCw(p, cfg));
    const existentes = obtenerPedidosCatWeb();
    const numSec = 1040 + existentes.length + 1;

    const clientesDemo = [
        { nombre: 'Sofía Martínez', tel: '+5493514521988', dir: 'Av. Colón 1420', tipo: 'DEPARTAMENTO Piso 4, Dpto B', ref: 'Edificio frente a la plaza' },
        { nombre: 'Lucas Benítez', tel: '+5493516123456', dir: '', tipo: 'Retiro en Local', ref: 'Pasa por la tarde' },
        { nombre: 'Valeria Rossi', tel: '+5493515987654', dir: 'Bv. San Juan 850', tipo: 'CASA', ref: 'Portón negro' }
    ];
    const cli = clientesDemo[existentes.length % clientesDemo.length];
    const esEnvio = !!cli.dir;

    const elegidos = productos.length > 0 ? productos.slice(0, Math.min(2, productos.length)) : [];
    const items = elegidos.length > 0
        ? elegidos.map(p => {
            const tieneVar = Array.isArray(p.variantesDetalle) && p.variantesDetalle.length > 0;
            const vDispIdx = tieneVar ? Math.max(0, p.variantesDetalle.findIndex(v => (Number(v.stock) || 0) > 0)) : null;
            const vObj = tieneVar ? p.variantesDetalle[vDispIdx] : null;
            const pNorm = vObj && Number(vObj.precio) > 0 ? Number(vObj.precio) : (Number(p.precioNormal) || 0);
            const pOfe = vObj ? (Number(vObj.precioOferta) || 0) : (Number(p.precioOferta) || 0);
            const precioUnit = (pOfe > 0 && pOfe < pNorm) ? pOfe : pNorm;
            const costoUnit = vObj && Number(vObj.precioCosto) > 0 ? Number(vObj.precioCosto) : Math.max(0, Number(p.precioCosto) || 0);

            return {
                prodId: String(p.id),
                varIdx: vDispIdx,
                varNombre: vObj ? String(vObj.nombre || '') : '',
                varSku: vObj ? String(vObj.sku || '') : '',
                nombre: vObj ? `${p.nombre} (${vObj.nombre})` : p.nombre,
                sku: vObj ? (vObj.sku || p.sku || '') : (p.sku || ''),
                precioUnit,
                costoUnit,
                cantidad: 1,
                unidadMedida: p.unidadMedida || 'Unidad',
                familiaMedicion: p.familiaMedicion || 'unidad'
            };
        })
        : [{ prodId: null, varIdx: null, varNombre: '', varSku: '', nombre: 'Producto de Prueba Web', sku: 'DEMO-01', precioUnit: 8500, costoUnit: 5000, cantidad: 2, unidadMedida: 'Unidad', familiaMedicion: 'unidad' }];

    const subtotal = Math.round(items.reduce((a, i) => a + i.precioUnit * i.cantidad, 0) * 100) / 100;
    let costoEnvio = 0;
    if (esEnvio && cfg.envioTipo === 'fijo') costoEnvio = Number(cfg.envioValor) || 0;
    if (esEnvio && cfg.envioTipo === 'porcentaje') costoEnvio = Math.round(subtotal * ((Number(cfg.envioValor) || 0) / 100));
    const total = Math.round((subtotal + costoEnvio) * 100) / 100;

    let medioPago = 'Efectivo';
    if (window.MediosPagoEngine) {
        const hab = window.MediosPagoEngine.obtenerMediosHabilitados();
        if (hab.length > 0) medioPago = hab[existentes.length % hab.length].nombre;
    }

    const nuevoPedido = {
        id: 'web-' + Date.now(),
        codigo: `#WEB-${numSec}`,
        fecha: new Date().toISOString(),
        estado: 'nuevo',
        clienteNombre: cli.nombre,
        clienteTelefono: cli.tel,
        modalidad: esEnvio ? 'envio' : 'retiro',
        direccion: cli.dir,
        tipoVivienda: cli.tipo,
        referencia: cli.ref,
        medioPago,
        items,
        subtotal,
        costoEnvio,
        total,
        ticketPosNumero: null
    };

    existentes.unshift(nuevoPedido);
    guardarPedidosCatWeb(existentes);
    reproducirBeepCatWeb();
    renderizarTodoCatWeb();
}

const STORAGE_KEY_CW_WA_TEMPLATES = 'cat_alogo_catweb_mensajes_v1';

const CW_WA_PRESETS = {
    directo: {
        preparando: '¡Hola {cliente}! 👋 Recibimos tu pedido *{codigo}* en *{comercio}* por *{total}*. Ya lo estamos preparando 🙌',
        listo: '¡Hola {cliente}! 🏪 Tu pedido *{codigo}* de *{comercio}* ya está *LISTO para retirar* por el local.\nTotal: *{total}* ({estado_pago}) 👍',
        en_camino: '¡Hola {cliente}! 🛵 Tu pedido *{codigo}* de *{comercio}* ya *salió en camino* hacia *{direccion}*.\nTotal: *{total}* ({estado_pago}).',
        pago: '¡Hola {cliente}! 💳 Te pasamos los datos para abonar tu pedido *{codigo}* en *{comercio}*:\nTotal: *{total}*\nAlias / CBU: *{alias}*\nCuando transfieras, envianos el comprobante por acá 🙌',
        entregado: '¡Hola {cliente}! ✅ Gracias por tu compra en *{comercio}* (Pedido *{codigo}*). ¡Esperamos volver a verte pronto!\nCatálogo: {link_tienda}'
    },
    formal: {
        preparando: 'Estimado/a {cliente}, confirmamos la recepción de su pedido *{codigo}* en *{comercio}* por un total de *{total}*. Actualmente se encuentra en preparación.',
        listo: 'Estimado/a {cliente}, le informamos que su pedido *{codigo}* de *{comercio}* ya se encuentra disponible para retirar en nuestro local. Importe: *{total}* ({estado_pago}).',
        en_camino: 'Estimado/a {cliente}, su pedido *{codigo}* de *{comercio}* ya fue despachado hacia *{direccion}*. Importe: *{total}* ({estado_pago}).',
        pago: 'Estimado/a {cliente}, para confirmar su pedido *{codigo}* en *{comercio}* por *{total}*, puede realizar la transferencia a:\n*{alias}*\nAguardamos su comprobante. Muchas gracias.',
        entregado: 'Estimado/a {cliente}, agradecemos su compra en *{comercio}* (Pedido *{codigo}*). Quedamos a su disposición en {link_tienda}.'
    },
    detallado: {
        preparando: '¡Hola {cliente}! 👋 Confirmamos tu pedido *{codigo}* en *{comercio}*.\n\n*Detalle:*\n{productos}\n\n💰 Total: *{total}* • Medio: {medio_pago}\n🍳 Ya lo estamos preparando 🙌',
        listo: '¡Hola {cliente}! 🏪 Tu pedido *{codigo}* en *{comercio}* ya está *LISTO PARA RETIRAR*.\n\n*Resumen:*\n{productos}\n\n💰 Total: *{total}*\n📌 Estado: {estado_pago}{vuelto}\n¡Te esperamos!',
        en_camino: '¡Hola {cliente}! 🛵 Tu pedido *{codigo}* de *{comercio}* ya *salió en camino*.\n📍 Destino: *{direccion}*\n💰 Total: *{total}* ({estado_pago}){vuelto}\n¡En minutos llega!',
        pago: '¡Hola {cliente}! 💳 Para avanzar con tu pedido *{codigo}* en *{comercio}*:\n\n{productos}\n\n💰 Total a abonar: *{total}*\n🏦 Alias / CBU: *{alias}*\nEnvianos el comprobante por este chat 🙌',
        entregado: '¡Hola {cliente}! ✅ Tu pedido *{codigo}* de *{comercio}* fue entregado.\n¡Muchas gracias por elegirnos! 🙌\nPodés ver novedades y hacer nuevos pedidos en: {link_tienda}'
    }
};

function obtenerPlantillasWaCatWeb() {
    const base = { ...CW_WA_PRESETS.directo };
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_CW_WA_TEMPLATES) || 'null');
        if (raw && typeof raw === 'object') {
            Object.keys(base).forEach(k => {
                if (typeof raw[k] === 'string' && raw[k].trim()) base[k] = raw[k];
            });
        }
    } catch { /* defaults */ }
    return base;
}

function guardarPlantillasWaCatWeb(tpls) {
    const clean = {
        ...CW_WA_PRESETS.directo,
        ...(tpls || {}),
        updatedAtMs: Date.now()
    };
    localStorage.setItem(STORAGE_KEY_CW_WA_TEMPLATES, JSON.stringify(clean));
    return clean;
}

function obtenerEstadoCobroPedidoCw(p) {
    if (!p) return 'pendiente';
    if (p.estadoCobro === 'cobrado') return 'cobrado';
    if (p.ticketPosNumero) return 'cobrado';
    if (p.estado === 'facturado') return 'cobrado';
    return 'pendiente';
}

function obtenerEstadoLogisticoPedidoCw(p) {
    if (!p) return 'nuevo';
    const est = String(p.estado || 'nuevo').toLowerCase();
    if (est === 'facturado') return p.estadoLogistico || 'listo';
    if (['nuevo', 'preparando', 'listo', 'en_camino', 'despachado', 'cancelado'].includes(est)) return est;
    return 'nuevo';
}

function renderizarMensajeWaCatWeb(clave, pedido) {
    const cfg = obtenerConfigCatWeb();
    const tpls = obtenerPlantillasWaCatWeb();
    const raw = tpls[clave] || CW_WA_PRESETS.directo[clave] || CW_WA_PRESETS.directo.preparando;

    const cobrado = obtenerEstadoCobroPedidoCw(pedido) === 'cobrado';
    const estadoPagoTxt = cobrado
        ? 'Pagado ✅'
        : (pedido.modalidad === 'envio' ? 'A abonar al recibir' : 'A abonar al retirar');

    const pagaCon = Number(pedido.pagaCon ?? pedido.pagoCon) || 0;
    const totalNum = Number(pedido.total) || 0;
    const vueltoTxt = (pagaCon > totalNum && String(pedido.medioPago || '').toLowerCase().includes('efectivo'))
        ? `\n💵 Paga con ${formatearArsCw(pagaCon)} • Vuelto: ${formatearArsCw(pagaCon - totalNum)}`
        : '';

    const productosTxt = (pedido.items || [])
        .map(it => `• ${it.cantidad}× ${it.nombre}`)
        .join('\n') || '• Pedido Cat-Web';

    const aliasTxt = cfg.pagoAliasCbu
        ? `${cfg.pagoAliasCbu}${cfg.pagoTitular ? ` (${cfg.pagoTitular})` : ''}`
        : 'Consultar alias en este chat';

    const mapa = {
        '{cliente}': pedido.clienteNombre || 'Cliente',
        '{codigo}': pedido.codigo || '#WEB',
        '{comercio}': cfg.nombre || 'Nuestra Tienda',
        '{total}': formatearArsCw(totalNum),
        '{medio_pago}': pedido.medioPago || 'Efectivo',
        '{estado_pago}': estadoPagoTxt,
        '{direccion}': pedido.direccion || 'tu domicilio',
        '{vuelto}': vueltoTxt,
        '{alias}': aliasTxt,
        '{productos}': productosTxt,
        '{link_tienda}': obtenerUrlPublicaCatWeb(cfg)
    };

    let salida = raw;
    Object.entries(mapa).forEach(([k, v]) => {
        salida = salida.split(k).join(String(v));
    });
    return salida;
}

function abrirModalTicketWebCw(pedidoId) {
    const pedido = obtenerPedidosCatWeb().find(p => p.id === pedidoId);
    const modal = document.getElementById('modal-cw-ticket');
    if (!pedido || !modal) return;

    window.cwState.ticketActivoId = pedidoId;
    document.getElementById('cw-tk-num').textContent = `Pedido ${pedido.codigo}`;

    const itemsHtml = (pedido.items || []).map(it => {
        const notaIt = String(it.notaItem || it.nota || '').trim();
        return `
            <div style="padding:0.3rem 0; border-bottom:1px solid #e2e8f0;">
                <div class="cw-order-item-line">
                    <span><strong>${it.cantidad}</strong> ${escaparHtmlCw(it.nombre)}${it.tipoTarifa === 'mayorista' ? ' <span style="display:inline-block;padding:1px 5px;border-radius:999px;background:#eef2ff;color:#3730a3;border:1px solid #c7d2fe;font-size:0.65rem;font-weight:800;">🏷️ May.</span>' : ''}</span>
                    <strong>${formatearArsCw(it.precioUnit * it.cantidad)}</strong>
                </div>
                ${notaIt ? `<div style="margin-top:3px; padding:3px 8px; border-radius:6px; background:#fffbeb; border:1px solid #fde68a; color:#92400e; font-size:0.74rem; font-weight:700;">📝 Aclaración: ${escaparHtmlCw(notaIt)}</div>` : ''}
            </div>
        `;
    }).join('');

    document.getElementById('cw-tk-body').innerHTML = `
        <div class="cw-tk-card">
            <span class="cw-tk-card-lbl">👤 Cliente</span>
            <strong style="font-size:0.95rem;">${escaparHtmlCw(pedido.clienteNombre)}</strong>
            <span style="color:#059669; font-weight:700;">💬 ${escaparHtmlCw(pedido.clienteTelefono || 'Sin teléfono')}</span>
        </div>

        <div class="cw-tk-card">
            <span class="cw-tk-card-lbl">📍 Logística</span>
            <strong style="color:#4338ca;">${pedido.modalidad === 'envio' ? '🛵 Envío a Domicilio' : '🏪 Retiro en Local'}</strong>
            ${pedido.direccion ? `<span><strong>Dir:</strong> ${escaparHtmlCw(pedido.direccion)}</span>` : ''}
            ${pedido.tipoVivienda ? `<span><strong>Tipo:</strong> ${escaparHtmlCw(pedido.tipoVivienda)}</span>` : ''}
            ${pedido.referencia ? `<span><strong>Ref:</strong> ${escaparHtmlCw(pedido.referencia)}</span>` : ''}
        </div>

        <div class="cw-tk-card">
            <span class="cw-tk-card-lbl">🛒 Detalle del Pedido</span>
            ${itemsHtml}
            ${pedido.costoEnvio > 0 ? `<div class="cw-order-item-line" style="padding-top:0.3rem;"><span>🛵 Costo de Envío</span><strong>+${formatearArsCw(pedido.costoEnvio)}</strong></div>` : ''}
        </div>
        ${pedido.notas ? `
        <div class="cw-tk-card" style="background:#fffbeb; border-color:#fde68a;">
            <span class="cw-tk-card-lbl" style="color:#92400e;">📝 Nota General del Pedido</span>
            <span style="color:#78350f; font-weight:700;">${escaparHtmlCw(pedido.notas)}</span>
        </div>` : ''}

        <div class="cw-tk-total-bar">
            <div>
                <span class="cw-tk-card-lbl">Medio de Pago</span>
                <strong style="font-size:0.88rem; color:#059669; display:block;">${escaparHtmlCw(pedido.medioPago || 'Efectivo')}</strong>
            </div>
            <div style="text-align:right;">
                <span class="cw-tk-card-lbl">Total a Cobrar</span>
                <strong>${formatearArsCw(pedido.total)}</strong>
            </div>
        </div>
    `;

    const estLog = obtenerEstadoLogisticoPedidoCw(pedido);
    const cobrado = obtenerEstadoCobroPedidoCw(pedido) === 'cobrado';
    const cerrado = estLog === 'despachado' || estLog === 'cancelado';
    const lblListo = pedido.modalidad === 'envio' ? '🛵 Salió en Camino' : '🔔 Listo para Retirar';
    const actListo = pedido.modalidad === 'envio' ? 'en_camino' : 'listo';

    document.getElementById('cw-tk-footer').innerHTML = `
        ${!cerrado ? `<button type="button" class="cw-btn cw-btn-danger-soft" data-tk-act="cancelar">✕ Cancelar</button>` : ''}
        <button type="button" class="cw-btn cw-btn-light" data-tk-act="wa-smart">💬 Avisar WhatsApp</button>
        ${estLog === 'nuevo' ? `<button type="button" class="cw-btn cw-btn-light" data-tk-act="preparar">👍 Preparar</button>` : ''}
        ${estLog === 'preparando' ? `<button type="button" class="cw-btn cw-btn-blue" data-tk-act="${actListo}">${lblListo}</button>` : ''}
        ${!cerrado && !pedido.pedidoEspecialCodigo ? `<button type="button" class="cw-btn cw-btn-light" data-tk-act="a-especiales">📋 A Especiales</button>` : ''}
        ${!cerrado && !cobrado && (estLog === 'nuevo' || estLog === 'preparando') ? `<button type="button" class="cw-btn cw-btn-primary" data-tk-act="facturar">🏪 Facturar en POS</button>` : ''}
        ${(estLog === 'listo' || estLog === 'en_camino') && !cobrado ? `<button type="button" class="cw-btn cw-btn-primary" data-tk-act="cobrar_despachar">🏪 Cobrar y Despachar</button>` : ''}
        ${(estLog === 'listo' || estLog === 'en_camino') && cobrado ? `<button type="button" class="cw-btn cw-btn-indigo" data-tk-act="despachar">📦 Marcar Despachado</button>` : ''}
    `;

    modal.classList.add('active');
}

function obtenerTurnoActivoCw() {
    try {
        const turnos = JSON.parse(localStorage.getItem('cat_alogo_pos_turnos_v1') || '[]');
        if (!Array.isArray(turnos)) return null;
        return turnos.find(t => t && (t.estado === 'abierto' || t.estado === 'abierta' || t.abierto === true)) || null;
    } catch {
        return null;
    }
}

function exigirCajaAbiertaCw(accionTexto, codigoPedido = '') {
    const refPed = codigoPedido ? ` el pedido ${codigoPedido}` : '';
    const irAPos = confirm(
        `🔒 Caja cerrada.\n\n` +
        `Para ${accionTexto}${refPed} primero debes abrir un turno en Punto de Venta (POS).\n\n` +
        `¿Querés ir a Punto de Venta ahora para abrir caja?`
    );
    if (irAPos) {
        document.getElementById('modal-cw-ticket')?.classList.remove('active');
        document.querySelector('.nav-link[data-vista="pos"]')?.click();
    }
}

function avanzarEstadoLogisticoCw(pedidoId, nuevoEstado, cerrarModal = false) {
    const pedidos = obtenerPedidosCatWeb();
    const ped = pedidos.find(p => p.id === pedidoId);
    if (!ped) return;

    ped.estado = nuevoEstado;
    ped.estadoLogistico = nuevoEstado;
    guardarPedidosCatWeb(pedidos);
    window.sincronizarEstadoPedidoEnNubeCw?.(ped);

    if (cerrarModal) document.getElementById('modal-cw-ticket')?.classList.remove('active');
    else if (window.cwState.ticketActivoId === pedidoId && document.getElementById('modal-cw-ticket')?.classList.contains('active')) {
        abrirModalTicketWebCw(pedidoId);
    }
    renderizarTodoCatWeb();
}

async function despacharPedidoWebCw(pedidoId, cerrarModal = false) {
    const pedidos = obtenerPedidosCatWeb();
    const ped = pedidos.find(p => p.id === pedidoId);
    if (!ped) return;

    const yaCobrado = obtenerEstadoCobroPedidoCw(ped) === 'cobrado';
    if (!yaCobrado) {
        const cobrarAhora = confirm(
            `⏳ El pedido ${ped.codigo} (${formatearArsCw(ped.total)}) todavía figura SIN COBRAR en POS.\n\n` +
            `• Aceptar: Cobrar en POS, descontar stock y marcar Despachado ahora.\n` +
            `• Cancelar: No hacer cambios.`
        );
        if (cobrarAhora) {
            await facturarPedidoWebEnPosCw(pedidoId, { despacharAlTerminar: true, cerrarModal });
        }
        return;
    }

    avanzarEstadoLogisticoCw(pedidoId, 'despachado', cerrarModal);
}

function cancelarPedidoWebSeguroCw(pedidoId, cerrarModal = false) {
    const pedidos = obtenerPedidosCatWeb();
    const ped = pedidos.find(p => p.id === pedidoId);
    if (!ped) return;

    const yaCobrado = obtenerEstadoCobroPedidoCw(ped) === 'cobrado';
    if (yaCobrado) {
        const okCob = confirm(
            `⚠️ ATENCIÓN: El pedido ${ped.codigo} ya fue COBRADO en POS (${ped.ticketPosNumero || 'Ticket emitido'}).\n\n` +
            `Cancelarlo aquí solo lo marcará como cancelado en el Radar, pero NO anula el ticket ni devuelve el dinero en Finanzas.\n` +
            `Recordá anular el ticket ${ped.ticketPosNumero || ''} desde Finanzas si corresponde.\n\n¿Continuar y marcarlo como cancelado en el Radar?`
        );
        if (!okCob) return;
    } else {
        if (!confirm(`¿Cancelar el pedido ${ped.codigo}?\n(No se descontó stock ni se sumó dinero a la caja).`)) return;
    }

    ped.estado = 'cancelado';
    ped.estadoLogistico = 'cancelado';
    guardarPedidosCatWeb(pedidos);
    window.sincronizarEstadoPedidoEnNubeCw?.(ped);
    if (cerrarModal) document.getElementById('modal-cw-ticket')?.classList.remove('active');
    renderizarTodoCatWeb();
}

async function facturarPedidoWebEnPosCw(pedidoId, opciones = {}) {
    const pedidos = obtenerPedidosCatWeb();
    const pedido = pedidos.find(p => p.id === pedidoId);
    if (!pedido || obtenerEstadoCobroPedidoCw(pedido) === 'cobrado') return;

    const turnoActivo = obtenerTurnoActivoCw();
    if (!turnoActivo) {
        exigirCajaAbiertaCw('confirmar y facturar', pedido.codigo);
        return;
    }

    const avisoTurno = `Se registrará en el Turno activo #${turnoActivo.numero} (${turnoActivo.operador || 'Cajero'}).`;

    const ok = confirm(
        `🏪 ¿Confirmar y Facturar ${pedido.codigo} por ${formatearArsCw(pedido.total)}?\n\n` +
        `• Se descontará el stock automáticamente en Inventario (incluyendo variantes/talles).\n` +
        `• ${avisoTurno}\n` +
        `• Aparecerá en Finanzas bajo el filtro "🌐 Ventas Cat-Web".`
    );
    if (!ok) return;

    const ventasPrev = JSON.parse(localStorage.getItem('cat_alogo_pos_ventas_v1') || '[]');
    const numTicket = `T-${String(ventasPrev.length + 1).padStart(4, '0')}`;

    // 🛡️ Escudo anti-doble cobro en Firestore (evita cobrar 2 veces entre App y PC)
    if (pedido.origenNube && window.CatWebMirror?.reservarFacturacionPedido) {
        const resReserva = await window.CatWebMirror.reservarFacturacionPedido(pedido.id, numTicket, {
            despacharAlTerminar: Boolean(opciones.despacharAlTerminar)
        });
        if (!resReserva.ok) {
            const msg = resReserva.motivo === 'ya_facturado'
                ? '⚠️ Este pedido ya fue cobrado desde la App Android. No se descontó stock ni se duplicó el cobro.'
                : (resReserva.motivo === 'cancelado'
                    ? '⚠️ Este pedido ya fue cancelado desde otro dispositivo.'
                    : `⚠️ No se pudo verificar el pedido en la nube (${resReserva.error || resReserva.motivo}).`);
            alert(msg);
            renderizarTodoCatWeb();
            return;
        }
    }

    const productos = obtenerProductosCatWeb();
    let costoTotal = 0;

    (pedido.items || []).forEach(it => {
        const cant = Math.max(0, Number(it.cantidad) || 1);
        const esEncargoIt = Boolean(it.esEncargo || it.sinStock || String(it.prodId || '').startsWith('pe_tpl_'));
        const prod = (!esEncargoIt && it.prodId) ? productos.find(p => String(p.id) === String(it.prodId)) : null;

        let costoUnit = Number(it.costoUnit) || 0;
        if (prod && window.CatAlogoCombos?.esCombo?.(prod)) {
            const mCombo = window.CatAlogoCombos.calcularMetricasCombo(prod, productos);
            it.esCombo = true;
            it.comboItems = mCombo.detalle.map(d => ({
                prodId: String(d.prodId),
                varIdx: d.varIdx,
                varSku: d.varSku,
                varNombre: d.varNombre,
                nombre: d.nombre,
                sku: d.sku,
                unidad: d.unidad,
                cantidad: d.cantidad
            }));
            if (costoUnit <= 0) costoUnit = mCombo.costoTotal;

            mCombo.detalle.forEach(comp => {
                const cantComp = Math.round((Number(comp.cantidad) || 1) * cant * 1000) / 1000;
                const pComp = productos.find(x => String(x.id) === String(comp.prodId));
                if (!pComp) return;
                const vIdxComp = resolverIndiceVarianteCw(pComp, comp);
                if (vIdxComp !== -1 && Array.isArray(pComp.variantesDetalle) && pComp.variantesDetalle[vIdxComp]) {
                    const actualVar = Number(pComp.variantesDetalle[vIdxComp].stock) || 0;
                    pComp.variantesDetalle[vIdxComp].stock = Math.round(Math.max(0, actualVar - cantComp) * 1000) / 1000;
                    pComp.stock = Math.round(pComp.variantesDetalle.reduce((acc, v) => acc + (Number(v.stock) || 0), 0) * 1000) / 1000;
                } else {
                    const actual = Number(pComp.stock) || 0;
                    pComp.stock = Math.round(Math.max(0, actual - cantComp) * 1000) / 1000;
                }
                pComp.actualizadoEn = new Date().toISOString();
            });
        } else if (prod) {
            const vIdxReal = resolverIndiceVarianteCw(prod, it);
            if (vIdxReal !== -1 && Array.isArray(prod.variantesDetalle) && prod.variantesDetalle[vIdxReal]) {
                const vObj = prod.variantesDetalle[vIdxReal];
                const actualVar = Number(vObj.stock) || 0;
                vObj.stock = Math.round(Math.max(0, actualVar - cant) * 1000) / 1000;
                prod.stock = Math.round(prod.variantesDetalle.reduce((acc, v) => acc + (Number(v.stock) || 0), 0) * 1000) / 1000;
                if (costoUnit <= 0) {
                    costoUnit = (Number(vObj.precioCosto) > 0) ? Number(vObj.precioCosto) : (Number(prod.precioCosto) || 0);
                }
            } else {
                const actual = Number(prod.stock) || 0;
                prod.stock = Math.round(Math.max(0, actual - cant) * 1000) / 1000;
                if (costoUnit <= 0) {
                    costoUnit = Number(prod.precioCosto) || 0;
                }
            }
            prod.actualizadoEn = new Date().toISOString();
        }

        costoTotal += costoUnit * cant;
    });
    window.CatAlogoCombos?.recalcularCombosEnBoveda?.(productos);
    // Dispara sync-privada.js -> sincroniza componentes, variantesDetalle[] y combos a Firestore
    guardarProductosCatWeb(productos);

    const medioRaw = String(pedido.medioPago || 'Efectivo').trim().toLowerCase();
    const medioFinal = medioRaw === 'efectivo'
        ? 'Efectivo'
        : (medioRaw === 'transferencia' ? 'QR / Transferencia' : (medioRaw === 'online' ? 'Pago Online' : (pedido.medioPago || 'Efectivo')));

    const ventas = JSON.parse(localStorage.getItem('cat_alogo_pos_ventas_v1') || '[]');
    const nuevaVenta = {
        id: 'vta-web-' + Date.now(),
        numeroTicket: numTicket,
        fecha: new Date().toISOString(),
        canal: 'web',
        pedidoWebCodigo: pedido.codigo,
        turnoId: turnoActivo.id,
        turnoNumero: turnoActivo.numero,
        operador: turnoActivo.operador || 'Cat-Web',
        clienteId: null,
        clienteNombre: pedido.clienteNombre || 'Cliente Web',
        clienteTelefono: pedido.clienteTelefono || '',
        items: pedido.items || [],
        subtotal: pedido.subtotal,
        descuentoPct: 0,
        descuentoMonto: 0,
        recargoPct: 0,
        recargoMonto: 0,
        total: pedido.total,
        costoTotal: Math.round(costoTotal * 100) / 100,
        gananciaBruta: Math.round((pedido.total - costoTotal) * 100) / 100,
        tieneItemsMayorista: (pedido.items || []).some(it => it.tipoTarifa === 'mayorista'),
        totalMayorista: Math.round((pedido.items || []).filter(it => it.tipoTarifa === 'mayorista').reduce((a, it) => a + (Number(it.precioUnit) || 0) * (Number(it.cantidad) || 1), 0) * 100) / 100,
        totalMinorista: Math.round((pedido.items || []).filter(it => it.tipoTarifa !== 'mayorista').reduce((a, it) => a + (Number(it.precioUnit) || 0) * (Number(it.cantidad) || 1), 0) * 100) / 100,
        ahorroMayoristaTotal: Math.round((pedido.items || []).reduce((a, it) => a + (Number(it.ahorroMayorista) || 0), 0) * 100) / 100,
        pagos: [{ medio: medioFinal, monto: pedido.total, pagaCon: pedido.total, vuelto: 0, referencia: pedido.codigo }],
        vueltoTotal: 0,
        nota: `Pedido Cat-Web ${pedido.codigo}${pedido.costoEnvio > 0 ? ` (Envío ${formatearArsCw(pedido.costoEnvio)})` : ''}`,
        estado: 'completada'
    };
    ventas.unshift(nuevaVenta);
    localStorage.setItem('cat_alogo_pos_ventas_v1', JSON.stringify(ventas));

    const estLogPrevio = obtenerEstadoLogisticoPedidoCw(pedido);
    pedido.estadoCobro = 'cobrado';
    pedido.ticketPosNumero = numTicket;
    pedido.facturadoEn = new Date().toISOString();
    pedido.estado = opciones.despacharAlTerminar ? 'despachado' : estLogPrevio;
    pedido.estadoLogistico = pedido.estado;
    guardarPedidosCatWeb(pedidos);
    window.sincronizarEstadoPedidoEnNubeCw?.(pedido);

    if (window.CatWebMirror?.descontarStockPublicoAtomico) {
        window.CatWebMirror.descontarStockPublicoAtomico(pedido.items);
    }

    if (opciones.cerrarModal !== false) {
        document.getElementById('modal-cw-ticket')?.classList.remove('active');
    }
    renderizarTodoCatWeb();
    alert(
        opciones.despacharAlTerminar
            ? `✅ Pedido ${pedido.codigo} cobrado (${numTicket}) y marcado como DESPACHADO.\nStock descontado y registrado en POS y Finanzas.`
            : `✅ Pedido ${pedido.codigo} cobrado en POS como Ticket ${numTicket}.\nEl estado logístico continúa en "${pedido.estado.toUpperCase()}" para que lo despaches cuando corresponda.`
    );
}

function enviarPedidoWebAPedidosEspecialesCw(pedidoId) {
    const pedidosWeb = obtenerPedidosCatWeb();
    const ped = pedidosWeb.find(p => String(p.id) === String(pedidoId));
    if (!ped) return;

    if (ped.pedidoEspecialCodigo) {
        alert(`ℹ️ Este pedido ya fue enviado a Pedidos Especiales como ${ped.pedidoEspecialCodigo}.`);
        return;
    }

    const ok = confirm(
        `📋 ¿Enviar el pedido web ${ped.codigo} (${ped.clienteNombre}) a Pedidos Especiales?\n\n` +
        `• Se creará en estado "Pendiente" con cliente, WhatsApp, dirección e ítems.\n` +
        `• Se sincronizará automáticamente con tu App Android para gestionar seña y fecha de entrega.`
    );
    if (!ok) return;

    let listaPe = [];
    try {
        listaPe = JSON.parse(localStorage.getItem('cat_alogo_pedidos_especiales_v1') || '[]');
        if (!Array.isArray(listaPe)) listaPe = [];
    } catch {
        listaPe = [];
    }

    const peCfg = (() => {
        try { return JSON.parse(localStorage.getItem('cat_alogo_especiales_cfg_v1') || 'null') || {}; }
        catch { return {}; }
    })();
    const plantillasPe = Array.isArray(peCfg.plantillas) ? peCfg.plantillas : [];
    const prodsLocal = obtenerProductosCatWeb();

    const itemsPe = (ped.items || []).map(it => {
        const esEnc = Boolean(it.esEncargo || it.sinStock || String(it.prodId || '').startsWith('pe_tpl_'));
        const cant = Math.max(0.001, Number(it.cantidad) || 1);
        const precio = Math.max(0, Number(it.precioUnit) || 0);
        let costo = Math.max(0, Number(it.costoUnit) || 0);

        if (esEnc) {
            const tplId = String(it.prodId || '').replace(/^pe_tpl_/, '');
            const tpl = plantillasPe.find(t => String(t.id) === tplId);
            if (tpl && costo <= 0) costo = Number(tpl.costoUnit) || 0;
        } else if (it.prodId && costo <= 0) {
            const pr = prodsLocal.find(x => String(x.id) === String(it.prodId));
            if (pr) costo = Number(pr.precioCosto) || 0;
        }

        return {
            tipo: esEnc ? 'plantilla' : (it.prodId ? 'inventario' : 'libre'),
            prodId: esEnc ? null : (it.prodId || null),
            varIdx: it.varIdx !== undefined ? it.varIdx : null,
            sku: it.sku || '',
            descripcion: it.nombre || 'Ítem Cat-Web',
            cantidad: cant,
            unidad: it.unidadMedida || 'u.',
            precioUnit: precio,
            costoUnit: costo,
            subtotal: Math.round(cant * precio * 100) / 100
        };
    });

    if (Number(ped.costoEnvio) > 0) {
        itemsPe.push({
            tipo: 'libre',
            prodId: null,
            descripcion: 'Envío a domicilio (Cat-Web)',
            cantidad: 1,
            unidad: 'u.',
            precioUnit: Number(ped.costoEnvio),
            costoUnit: 0,
            subtotal: Number(ped.costoEnvio)
        });
    }

    const totalPe = Math.round(itemsPe.reduce((a, i) => a + i.subtotal, 0) * 100) / 100;
    const costoPe = Math.round(itemsPe.reduce((a, i) => a + (i.cantidad * i.costoUnit), 0) * 100) / 100;
    const maxNumPe = listaPe.reduce((max, item) => {
        const m = String(item?.codigo || '').match(/PE-(\d+)/i);
        return m ? Math.max(max, parseInt(m[1], 10) || 0) : max;
    }, 0);
    const codigoPe = `PE-${String(maxNumPe + 1).padStart(4, '0')}`;
    const ahoraIso = new Date().toISOString();

    const detallesEnvio = ped.modalidad === 'envio'
        ? `🛵 Envío: ${[ped.direccion, ped.tipoVivienda, ped.referencia].filter(Boolean).join(' • ')}`
        : '🏪 Retiro en local';
    const notasItems = (ped.items || [])
        .filter(i => String(i.notaItem || '').trim())
        .map(i => `${i.nombre}: ${i.notaItem}`)
        .join(' | ');
    const espec = [detallesEnvio, ped.notas ? `Nota: ${ped.notas}` : '', notasItems].filter(Boolean).join(' • ');

    let rubroIdDerivado = '';
    for (const it of (ped.items || [])) {
        if (String(it.prodId || '').startsWith('pe_tpl_')) {
            const tplId = String(it.prodId).replace(/^pe_tpl_/, '');
            const tplMatch = plantillasPe.find(t => String(t.id) === tplId);
            if (tplMatch?.rubroId) { rubroIdDerivado = String(tplMatch.rubroId); break; }
        }
    }
    if (!rubroIdDerivado && window.CatAlogoPedidosEspeciales?.obtenerRubroDefault) {
        rubroIdDerivado = window.CatAlogoPedidosEspeciales.obtenerRubroDefault(peCfg);
    }
    const rubroNombreDerivado = (rubroIdDerivado && window.CatAlogoPedidosEspeciales?.resolverInfoRubro)
        ? window.CatAlogoPedidosEspeciales.resolverInfoRubro(rubroIdDerivado, '', peCfg).label
        : '';

    const nuevoPe = {
        id: `pe-${Date.now()}`,
        codigo: codigoPe,
        fechaCreacion: ahoraIso,
        fechaEntrega: null,
        estadoOperativo: 'pendiente',
        estadoFinanciero: 'sin_pago',
        clienteId: null,
        clienteNombre: ped.clienteNombre || 'Cliente Web',
        clienteWhatsapp: ped.clienteTelefono || '',
        origen: 'web',
        rubroId: rubroIdDerivado,
        rubroNombre: rubroNombreDerivado,
        responsable: 'Cat-Web',
        titulo: itemsPe[0]?.descripcion ? `${itemsPe[0].descripcion}${itemsPe.length > 1 ? ` (+${itemsPe.length - 1})` : ''}` : `Pedido Web ${ped.codigo}`,
        especificaciones: espec,
        refArchivo: `Cat-Web ${ped.codigo} • Pago: ${ped.medioPago || 'A coordinar'}`,
        notaInterna: '',
        items: itemsPe,
        stockDescontado: false,
        total: totalPe,
        costoEstimado: costoPe,
        montoPagado: 0,
        saldoPendiente: totalPe,
        saldoEnCtaCte: 0,
        pagos: [],
        historial: [{ fecha: ahoraIso, accion: `Derivado desde Cat-Web (${ped.codigo})` }],
        archivado: false,
        updatedAtMs: Date.now()
    };

    listaPe.unshift(nuevoPe);
    localStorage.setItem('cat_alogo_pedidos_especiales_v1', JSON.stringify(listaPe));
    window.actualizarBadgePedidosEspeciales?.();

    ped.pedidoEspecialCodigo = codigoPe;
    if (ped.estado === 'nuevo') ped.estado = 'preparando';
    guardarPedidosCatWeb(pedidosWeb);
    window.sincronizarEstadoPedidoEnNubeCw?.(ped);

    document.getElementById('modal-cw-ticket')?.classList.remove('active');
    renderizarTodoCatWeb();

    if (confirm(`✅ Pedido creado como ${codigoPe} en Pedidos Especiales.\n\n¿Querés ir a Pedidos Especiales ahora para poner fecha de entrega o cobrar seña?`)) {
        document.querySelector('.nav-link[data-vista="pedidos-especiales"]')?.click();
    }
}

function imprimirComandaDepositoCw(pedido) {
    if (!pedido) return;
    const cfg = obtenerConfigCatWeb();
    const w = window.open('', '_blank', 'width=400,height=560');
    if (!w) return;
    const filas = (pedido.items || []).map(i => {
        const notaIt = String(i.notaItem || i.nota || '').trim();
        const tagMay = i.tipoTarifa === 'mayorista' ? ' [MAY.]' : '';
        return `<li><strong>${i.cantidad}×</strong> ${escaparHtmlCw(i.nombre)}${tagMay} ${i.sku ? `(${escaparHtmlCw(i.sku)})` : ''}${notaIt ? `<div style="margin-top:3px;padding:2px 6px;border-left:3px solid #000;font-weight:bold;">↳ ACLARACIÓN: ${escaparHtmlCw(notaIt)}</div>` : ''}</li>`;
    }).join('');
    w.document.write(`
        <html><head><title>Comanda ${pedido.codigo}</title>
        <style>body{font-family:monospace;padding:18px;font-size:13px;}h2,p{margin:4px 0;}ul{padding-left:18px;}li{margin:7px 0;}</style>
        </head><body>
        <h2>COMANDA DE ARMADO — ${escaparHtmlCw(cfg.nombre)}</h2>
        <p><strong>Pedido:</strong> ${escaparHtmlCw(pedido.codigo)} • ${new Date(pedido.fecha).toLocaleString('es-AR')}</p>
        <p><strong>Cliente:</strong> ${escaparHtmlCw(pedido.clienteNombre)} (${escaparHtmlCw(pedido.clienteTelefono)})</p>
        <p><strong>Entrega:</strong> ${pedido.modalidad === 'envio' ? `ENVÍO — ${escaparHtmlCw(pedido.direccion)} (${escaparHtmlCw(pedido.referencia)})` : 'RETIRO EN LOCAL'}</p>
        <hr><ul>${filas}</ul>
        ${pedido.notas ? `<p style="margin-top:8px;padding:6px;border:1px dashed #000;"><strong>NOTA GENERAL:</strong> ${escaparHtmlCw(pedido.notas)}</p>` : ''}
        <hr>
        <p><strong>Medio:</strong> ${escaparHtmlCw(pedido.medioPago)} | <strong>Total:</strong> ${formatearArsCw(pedido.total)}</p>
        <script>window.onload=()=>{window.print();}</script></body></html>
    `);
    w.document.close();
}

function enviarAvisoWhatsAppPedidoCw(pedido, tipo = 'auto') {
    if (!pedido) return;
    let clave = tipo;
    if (!clave || clave === 'auto') {
        const estLog = obtenerEstadoLogisticoPedidoCw(pedido);
        if (estLog === 'nuevo' || estLog === 'preparando') clave = 'preparando';
        else if (estLog === 'listo') clave = 'listo';
        else if (estLog === 'en_camino') clave = 'en_camino';
        else if (estLog === 'despachado') clave = 'entregado';
        else clave = pedido.modalidad === 'envio' ? 'en_camino' : 'listo';
    } else if (clave === 'prep') {
        clave = 'preparando';
    } else if (clave === 'camino') {
        clave = pedido.modalidad === 'envio' ? 'en_camino' : 'listo';
    }

    const texto = renderizarMensajeWaCatWeb(clave, pedido);
    const tel = String(pedido.clienteTelefono || '').replace(/[^\d]/g, '');
    const waUrl = tel
        ? `https://api.whatsapp.com/send?phone=${tel}&text=${encodeURIComponent(texto)}`
        : `https://api.whatsapp.com/send?text=${encodeURIComponent(texto)}`;

    window.open(waUrl, '_blank', 'noopener,noreferrer');
}

const _renderizarVistaPreviaE1 = renderizarVistaPreviaTiendaCw;
renderizarVistaPreviaTiendaCw = function (cfg, visibles) {
    _renderizarVistaPreviaE1(cfg, visibles);

    const grupos = Array.isArray(cfg.gruposMenu) ? cfg.gruposMenu.filter(g => (g.categorias || []).length > 0) : [];
    if (grupos.length === 0) return;
    visibles = [...obtenerPlantillasWebActivasCw(), ...(Array.isArray(visibles) ? visibles : [])];

    const catsEl = document.getElementById('cw-prev-cats');
    if (catsEl) {
        const agrupadas = new Set(grupos.flatMap(g => g.categorias));
        const sueltas = [...new Set(visibles.map(p => (p.categoria || 'General').trim() || 'General'))]
            .filter(c => !agrupadas.has(c)).sort();

        let html = `<button type="button" class="cw-scat-pill ${window.cwState.previewCat === 'todos' ? 'active' : ''}" data-pcat="todos">Todos (${visibles.length})</button>`;
        grupos.forEach(g => {
            const key = `grp::${g.nombre}`;
            html += `<button type="button" class="cw-scat-pill ${window.cwState.previewCat === key ? 'active' : ''}" data-pcat="${escaparHtmlCw(key)}">📁 ${escaparHtmlCw(g.nombre)}</button>`;
        });
        sueltas.forEach(c => {
            html += `<button type="button" class="cw-scat-pill ${window.cwState.previewCat === c ? 'active' : ''}" data-pcat="${escaparHtmlCw(c)}">${escaparHtmlCw(c)}</button>`;
        });
        catsEl.innerHTML = html;
    }

    if (String(window.cwState.previewCat || '').startsWith('grp::')) {
        const nomG = window.cwState.previewCat.slice(5);
        const grp = grupos.find(g => g.nombre === nomG);
        if (grp) {
            const q = (window.cwState.previewSearch || '').trim().toLowerCase();
            const filtrados = visibles.filter(p => {
                const cat = (p.categoria || 'General').trim() || 'General';
                if (!grp.categorias.includes(cat)) return false;
                if (q && !`${p.nombre || ''} ${p.sku || ''} ${cat}`.toLowerCase().includes(q)) return false;
                return true;
            });
            const gridEl = document.getElementById('cw-prev-grid');
            if (gridEl) {
                gridEl.innerHTML = filtrados.length === 0
                    ? `<div style="grid-column:1/-1; text-align:center; padding:2rem 0.6rem; color:#64748b; font-size:0.76rem;">No hay productos visibles en este grupo.</div>`
                    : filtrados.slice(0, 24).map(renderizarCardPreviewProductoCw).join('');
            }
        }
    }
};

function enlazarEventosCatWebEtapa2() {
    const root = document.getElementById('catweb-module-root');
    if (!root || root.dataset.cwE2Bound) return;
    root.dataset.cwE2Bound = '1';

    document.getElementById('cw-chk-sonido')?.addEventListener('change', (e) => {
        window.cwState.sonidoActivo = e.target.checked;
    });
    document.getElementById('btn-cw-simular-pedido')?.addEventListener('click', simularPedidoWebPruebaCw);

    document.getElementById('cw-radar-tabs')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.cw-rtab');
        if (!btn) return;
        document.querySelectorAll('#cw-radar-tabs .cw-rtab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        window.cwState.radarTab = btn.getAttribute('data-rtab');
        renderizarRadarPedidosCw();
    });

    document.getElementById('cw-radar-list')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-oact]');
        if (!btn) return;
        const oid = btn.closest('.cw-order-card')?.getAttribute('data-oid');
        if (!oid) return;
        const act = btn.getAttribute('data-oact');
        const pedidos = obtenerPedidosCatWeb();
        const ped = pedidos.find(p => p.id === oid);
        if (!ped) return;

        if (act === 'ticket') abrirModalTicketWebCw(oid);
        else if (act === 'comanda') imprimirComandaDepositoCw(ped);
        else if (act === 'wa-auto') enviarAvisoWhatsAppPedidoCw(ped, 'auto');
        else if (act === 'wa-menu-toggle') {
            const wrap = btn.closest('.cw-wa-split');
            const estabaAbierto = wrap?.classList.contains('is-open');
            document.querySelectorAll('.cw-wa-split.is-open').forEach(el => el.classList.remove('is-open'));
            if (wrap && !estabaAbierto) wrap.classList.add('is-open');
            return;
        } else if (act.startsWith('wa-tpl:')) {
            document.querySelectorAll('.cw-wa-split.is-open').forEach(el => el.classList.remove('is-open'));
            enviarAvisoWhatsAppPedidoCw(ped, act.slice(7));
        } else if (act === 'preparar') avanzarEstadoLogisticoCw(oid, 'preparando');
        else if (act === 'listo') avanzarEstadoLogisticoCw(oid, 'listo');
        else if (act === 'en_camino') avanzarEstadoLogisticoCw(oid, 'en_camino');
        else if (act === 'a-especiales') enviarPedidoWebAPedidosEspecialesCw(oid);
        else if (act === 'facturar') facturarPedidoWebEnPosCw(oid, { despacharAlTerminar: false });
        else if (act === 'cobrar_despachar') facturarPedidoWebEnPosCw(oid, { despacharAlTerminar: true });
        else if (act === 'despachar') despacharPedidoWebCw(oid, false);
        else if (act === 'cancelar') cancelarPedidoWebSeguroCw(oid, false);
    });

    const modalVis = document.getElementById('modal-cw-visibilidad');
    const cerrarVis = () => modalVis?.classList.remove('active');
    document.getElementById('btn-cw-cerrar-vis')?.addEventListener('click', cerrarVis);
    document.getElementById('btn-cw-vis-listo')?.addEventListener('click', cerrarVis);
    modalVis?.addEventListener('click', (e) => { if (e.target === modalVis) cerrarVis(); });

    document.getElementById('cw-vis-search')?.addEventListener('input', (e) => {
        window.cwState.visSearch = e.target.value;
        renderizarAcordeonVisibilidadCw();
    });

    document.getElementById('cw-vis-accordion')?.addEventListener('click', (e) => {
        const head = e.target.closest('.cw-acc-head');
        if (!head) return;
        const item = head.closest('.cw-acc-item');
        const cat = item?.getAttribute('data-acc-cat');
        if (!cat) return;
        const abierto = !item.classList.contains('is-open');
        item.classList.toggle('is-open', abierto);
        window.cwState.visAbiertas[cat] = abierto;
    });

    document.getElementById('cw-vis-accordion')?.addEventListener('change', (e) => {
        const productos = obtenerProductosCatWeb();
        if (e.target.classList.contains('cw-vis-cat-switch')) {
            const cat = e.target.getAttribute('data-cat-name');
            const val = e.target.checked;
            productos.forEach(p => {
                if (((p.categoria || 'General').trim() || 'General') === cat) {
                    p.visible = val;
                    p.publicarWeb = val;
                    p.visibleWeb = val;
                    p.publicado = val;
                }
            });
        } else if (e.target.classList.contains('cw-vis-prod-switch')) {
            const pid = e.target.getAttribute('data-prod-id');
            const prod = productos.find(p => String(p.id) === String(pid));
            if (prod) {
                const val = e.target.checked;
                prod.visible = val;
                prod.publicarWeb = val;
                prod.visibleWeb = val;
                prod.publicado = val;
            }
        } else {
            return;
        }
        guardarProductosCatWeb(productos);
        renderizarAcordeonVisibilidadCw();
        renderizarTodoCatWeb();
    });

    const modalMenu = document.getElementById('modal-cw-menu');
    const cerrarMenu = () => modalMenu?.classList.remove('active');
    document.getElementById('btn-cw-cerrar-menu')?.addEventListener('click', cerrarMenu);
    document.getElementById('btn-cw-cancelar-menu')?.addEventListener('click', cerrarMenu);
    modalMenu?.addEventListener('click', (e) => { if (e.target === modalMenu) cerrarMenu(); });

    document.getElementById('btn-cw-menu-add-group')?.addEventListener('click', () => {
        const inp = document.getElementById('cw-menu-new-name');
        const nom = (inp?.value || '').trim();
        if (!nom) { inp?.focus(); return; }
        window.cwState.draftGruposMenu.push({ id: 'grp-' + Date.now(), nombre: nom, categorias: [] });
        if (inp) inp.value = '';
        renderizarGruposMenuModalCw();
    });

    document.getElementById('cw-menu-groups-list')?.addEventListener('click', (e) => {
        const btnDel = e.target.closest('.btn-cw-del-group');
        if (!btnDel) return;
        const gIdx = parseInt(btnDel.getAttribute('data-gidx'), 10);
        window.cwState.draftGruposMenu.splice(gIdx, 1);
        renderizarGruposMenuModalCw();
    });

    document.getElementById('cw-menu-groups-list')?.addEventListener('change', (e) => {
        if (!e.target.classList.contains('cw-menu-cat-chk')) return;
        const gIdx = parseInt(e.target.getAttribute('data-gidx'), 10);
        const cat = e.target.getAttribute('data-cat');
        const grp = window.cwState.draftGruposMenu[gIdx];
        if (!grp) return;
        if (e.target.checked) {
            if (!grp.categorias.includes(cat)) grp.categorias.push(cat);
        } else {
            grp.categorias = grp.categorias.filter(c => c !== cat);
        }
        renderizarGruposMenuModalCw();
    });

    document.getElementById('btn-cw-guardar-menu')?.addEventListener('click', async () => {
        const cfg = obtenerConfigCatWeb();
        cfg.gruposMenu = window.cwState.draftGruposMenu;
        guardarConfigCatWeb(cfg);
        cerrarMenu();
        renderizarTodoCatWeb();
        try {
            await publicarPersonalizacionEnVendorsCw(cfg);
        } catch (err) {
            console.warn('Error subiendo grupos de menú a vendors:', err);
        }
    });

    const modalTk = document.getElementById('modal-cw-ticket');
    const cerrarTk = () => modalTk?.classList.remove('active');
    document.getElementById('btn-cw-cerrar-tk')?.addEventListener('click', cerrarTk);
    modalTk?.addEventListener('click', (e) => { if (e.target === modalTk) cerrarTk(); });

    document.getElementById('cw-tk-footer')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-tk-act]');
        if (!btn || !window.cwState.ticketActivoId) return;
        const act = btn.getAttribute('data-tk-act');
        const pedidos = obtenerPedidosCatWeb();
        const ped = pedidos.find(p => p.id === window.cwState.ticketActivoId);
        if (!ped) return;

        if (act === 'a-especiales') enviarPedidoWebAPedidosEspecialesCw(ped.id);
        else if (act === 'facturar') facturarPedidoWebEnPosCw(ped.id, { despacharAlTerminar: false, cerrarModal: true });
        else if (act === 'cobrar_despachar') facturarPedidoWebEnPosCw(ped.id, { despacharAlTerminar: true, cerrarModal: true });
        else if (act === 'preparar') avanzarEstadoLogisticoCw(ped.id, 'preparando', false);
        else if (act === 'listo') avanzarEstadoLogisticoCw(ped.id, 'listo', false);
        else if (act === 'en_camino') avanzarEstadoLogisticoCw(ped.id, 'en_camino', false);
        else if (act === 'wa-smart' || act === 'wa-prep') enviarAvisoWhatsAppPedidoCw(ped, 'auto');
        else if (act === 'despachar') despacharPedidoWebCw(ped.id, true);
        else if (act === 'cancelar') cancelarPedidoWebSeguroCw(ped.id, true);
    });
}

/* ==========================================================================
   ETAPA 3 & 4: PUENTE BIDIRECCIONAL VENDORS/{UID} (PC ↔ APP ↔ CATÁLOGO WEB)
   ========================================================================== */
const STORAGE_KEY_CW_FIREBASE = 'cat_alogo_firebase_cfg_v1';

let cwFirestoreDb = null;
let cwRadarUnsubscribe = null;
let cwVendorUnsubscribe = null;
let cwRadarPrimeraCarga = true;

function obtenerConfigFirebaseCw() {
    const def = {
        apiKey: '',
        authDomain: '',
        projectId: '',
        appId: '',
        uid: '',
        colTiendas: 'vendors',
        colPedidos: 'orders',
        webpActivo: true,
        webpMaxKb: 80
    };
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_CW_FIREBASE) || 'null');
        return raw ? { ...def, ...raw } : def;
    } catch {
        return def;
    }
}

function guardarConfigFirebaseCw(cfg) {
    localStorage.setItem(STORAGE_KEY_CW_FIREBASE, JSON.stringify(cfg));
}

function tieneCredencialesFirebaseCw(cfgOpt) {
    const c = cfgOpt || obtenerConfigFirebaseCw();
    return Boolean(c.apiKey && c.projectId && c.uid);
}

function tamanoDataUrlKbCw(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return 0;
    const base64 = dataUrl.split(',')[1] || '';
    return Math.round(((base64.length * 3) / 4 / 1024) * 10) / 10;
}

function comprimirImagenWebpCw(src, maxAncho = 800, maxKb = 80) {
    return new Promise((resolve) => {
        if (!src || typeof src !== 'string' || src.includes('producto.png') || src.startsWith('data:image/svg+xml')) {
            resolve({ dataUrl: src || '', kbAntes: 0, kbDespues: 0 });
            return;
        }
        if (src.startsWith('http://') || src.startsWith('https://')) {
            resolve({ dataUrl: src, kbAntes: 0, kbDespues: 0 });
            return;
        }

        const kbAntes = tamanoDataUrlKbCw(src);
        const img = new Image();
        img.onload = () => {
            try {
                const ratio = Math.min(1, maxAncho / Math.max(img.width, img.height, 1));
                const w = Math.max(1, Math.round(img.width * ratio));
                const h = Math.max(1, Math.round(img.height * ratio));

                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);

                let calidad = 0.82;
                let resultado = canvas.toDataURL('image/webp', calidad);
                while (tamanoDataUrlKbCw(resultado) > maxKb && calidad > 0.32) {
                    calidad -= 0.12;
                    resultado = canvas.toDataURL('image/webp', calidad);
                }

                const kbDespues = tamanoDataUrlKbCw(resultado);
                resolve({ dataUrl: resultado, kbAntes, kbDespues });
            } catch {
                resolve({ dataUrl: src, kbAntes, kbDespues: kbAntes });
            }
        };
        img.onerror = () => resolve({ dataUrl: src, kbAntes, kbDespues: kbAntes });
        img.src = src;
    });
}

async function subirDataUrlAStorageVendorCw(storage, uid, nombreArchivo, dataUrl, maxAncho = 900, maxKb = 95) {
    if (!dataUrl || typeof dataUrl !== 'string') return '';
    if (dataUrl.startsWith('http://') || dataUrl.startsWith('https://') || dataUrl.startsWith('EMOJI:')) return dataUrl;
    if (!dataUrl.startsWith('data:image/') || !storage || !uid) return dataUrl;

    try {
        const { dataUrl: webpUrl } = await comprimirImagenWebpCw(dataUrl, maxAncho, maxKb);
        const resp = await fetch(webpUrl);
        const blob = await resp.blob();
        const ref = storage.ref().child(`vendors/${uid}/${nombreArchivo}`);
        await ref.put(blob, { contentType: blob.type || 'image/webp' });
        return await ref.getDownloadURL();
    } catch (err) {
        console.warn(`No se pudo subir ${nombreArchivo} a Storage:`, err);
        return dataUrl;
    }
}

async function publicarPersonalizacionEnVendorsCw(cfgInput) {
    const { db, storage, uid } = obtenerAuthContextoCw();
    if (!db || !uid) return false;

    const cfg = { ...(cfgInput || obtenerConfigCatWeb()) };

    if (cfg.bannerImg && cfg.bannerImg.startsWith('data:image/')) {
        cfg.bannerImg = await subirDataUrlAStorageVendorCw(storage, uid, 'portadaNegocio.webp', cfg.bannerImg, 1200, 120);
    }
    if (cfg.logoImg && cfg.logoImg.startsWith('data:image/')) {
        cfg.logoImg = await subirDataUrlAStorageVendorCw(storage, uid, 'logoNegocio.webp', cfg.logoImg, 400, 60);
    }
    if (cfg.pagoQrMpImg && cfg.pagoQrMpImg.startsWith('data:image/')) {
        cfg.pagoQrMpImg = await subirDataUrlAStorageVendorCw(storage, uid, 'pagoQrMp.webp', cfg.pagoQrMpImg, 512, 80);
    }
    guardarConfigCatWeb(cfg);

    const logoFinal = cfg.logoImg
        ? cfg.logoImg
        : (cfg.iconoRapido ? `EMOJI:${cfg.iconoRapido}` : '');
    const tipoEnvio = cfg.envioTipo || 'gratis';
    const valorEnvio = tipoEnvio === 'gratis' ? 0 : (Number(cfg.envioValor) || 0);
    const agrupacionesWeb = Array.isArray(cfg.gruposMenu)
        ? cfg.gruposMenu.map(g => ({
            id: g.id || ('grp_' + Date.now()),
            nombre: g.nombre || 'Grupo',
            hijas: Array.isArray(g.categorias) ? g.categorias : (Array.isArray(g.hijas) ? g.hijas : [])
        }))
        : [];

    const payloadVendor = {
        nombreNegocio: cfg.nombre || 'Mi Tienda',
        descripcion: cfg.descripcion || '',
        whatsapp: cfg.whatsapp || '',
        logoNegocio: logoFinal,
        logo_url: logoFinal,
        portadaNegocio: cfg.bannerImg || '',
        portada_url: cfg.bannerImg || '',
        colorPrimario: cfg.colorPrimario || '#059669',
        tipoEnvio,
        valorEnvio,
        ocultarSinStock: !!cfg.ocultarSinStock,
        activarMayoristaWeb: !!cfg.activarMayoristaWeb,
        tiendaAbierta: cfg.tiendaAbierta !== false,
        mensajeCerrado: cfg.mensajeCerrado || 'Estamos cerrados por el momento. ¡Volvemos pronto!',
        horarioAutoActivo: !!cfg.horarioAutoActivo,
        horaApertura: cfg.horaApertura || '09:00',
        horaCierre: cfg.horaCierre || '20:00',
        pagoAliasCbu: cfg.pagoAliasCbu || '',
        pagoTitular: cfg.pagoTitular || '',
        pagoLinkMp: cfg.pagoLinkMp || '',
        pagoQrMpImg: cfg.pagoQrMpImg || '',
        cuponesWeb: Array.isArray(cfg.cuponesWeb) ? cfg.cuponesWeb : [],
        metaPixelId: String(cfg.metaPixelId || '').replace(/[^\d]/g, ''),
        slug: cfg.slug || (cfg.nombre || uid).toLowerCase().replace(/[^a-z0-9]/g, ''),
        updatedAt: new Date().toISOString(),
        updatedAtMs: Date.now(),
        updatedBy: 'web_pc',
        deviceId: obtenerPcDeviceIdCw(),
        general: {
            nombreNegocio: cfg.nombre || 'Mi Tienda',
            descripcionNegocio: cfg.descripcion || '',
            whatsapp: cfg.whatsapp || '',
            colorPrimario: cfg.colorPrimario || '#059669',
            logoNegocio: logoFinal,
            logo_url: logoFinal,
            portadaNegocio: cfg.bannerImg || '',
            portada_url: cfg.bannerImg || '',
            tipoEnvio,
            valorEnvio,
            ocultarSinStock: !!cfg.ocultarSinStock,
            activarMayoristaWeb: !!cfg.activarMayoristaWeb,
            pagoAliasCbu: cfg.pagoAliasCbu || '',
            pagoTitular: cfg.pagoTitular || '',
            pagoLinkMp: cfg.pagoLinkMp || '',
            pagoQrMpImg: cfg.pagoQrMpImg || '',
            cuponesWeb: Array.isArray(cfg.cuponesWeb) ? cfg.cuponesWeb : [],
            metaPixelId: String(cfg.metaPixelId || '').replace(/[^\d]/g, ''),
            agrupacionesWeb
        }
    };

    await db.collection('vendors').doc(uid).set(payloadVendor, { merge: true });
    return true;
}

function iniciarEscuchaVendorCatWebCw() {
    if (typeof cwVendorUnsubscribe === 'function') {
        cwVendorUnsubscribe();
        cwVendorUnsubscribe = null;
    }

    const { db, uid } = obtenerAuthContextoCw();
    if (!db || !uid) return;

    const myDeviceId = obtenerPcDeviceIdCw();
    cwVendorUnsubscribe = db.collection('vendors').doc(uid).onSnapshot((snap) => {
        if (!snap.exists || snap.metadata.hasPendingWrites) return;
        const d = snap.data() || {};
        if (d.deviceId && d.deviceId === myDeviceId) return;

        const actual = obtenerConfigCatWeb();
        const gen = d.general || {};

        const logoRaw = String(d.logoNegocio ?? d.logo_url ?? gen.logoNegocio ?? '').trim();
        let logoImg = actual.logoImg;
        let iconoRapido = actual.iconoRapido;
        if (logoRaw.startsWith('EMOJI:')) {
            logoImg = '';
            iconoRapido = logoRaw.replace('EMOJI:', '');
        } else if (logoRaw) {
            logoImg = logoRaw;
        }

        const bannerRaw = d.portadaNegocio ?? d.portada_url ?? gen.portadaNegocio;
        const tipoEnvio = gen.tipoEnvio ?? d.tipoEnvio ?? actual.envioTipo;
        const valorEnvioRaw = gen.valorEnvio ?? d.valorEnvio;
        const valorEnvio = tipoEnvio === 'gratis'
            ? 0
            : (valorEnvioRaw !== undefined && valorEnvioRaw !== '' ? (Number(valorEnvioRaw) || 0) : actual.envioValor);

        const agrupRemotas = Array.isArray(gen.agrupacionesWeb) ? gen.agrupacionesWeb : null;
        const gruposMenu = agrupRemotas !== null
            ? agrupRemotas.map(g => ({
                id: g.id || ('grp-' + Date.now()),
                nombre: g.nombre || 'Grupo',
                categorias: Array.isArray(g.hijas) ? g.hijas : (Array.isArray(g.categorias) ? g.categorias : [])
            }))
            : actual.gruposMenu;

        const actualizado = {
            ...actual,
            slug: d.slug || actual.slug,
            nombre: d.nombreNegocio || gen.nombreNegocio || actual.nombre,
            descripcion: (gen.descripcionNegocio !== undefined ? gen.descripcionNegocio : (d.descripcion !== undefined ? d.descripcion : actual.descripcion)),
            whatsapp: d.whatsapp || gen.whatsapp || actual.whatsapp,
            colorPrimario: d.colorPrimario || gen.colorPrimario || actual.colorPrimario,
            bannerImg: bannerRaw !== undefined ? bannerRaw : actual.bannerImg,
            logoImg,
            iconoRapido,
            envioTipo: tipoEnvio || 'gratis',
            envioValor: valorEnvio,
            ocultarSinStock: (gen.ocultarSinStock !== undefined ? !!gen.ocultarSinStock : (d.ocultarSinStock !== undefined ? !!d.ocultarSinStock : actual.ocultarSinStock)),
            activarMayoristaWeb: (gen.activarMayoristaWeb !== undefined ? !!gen.activarMayoristaWeb : (d.activarMayoristaWeb !== undefined ? !!d.activarMayoristaWeb : !!actual.activarMayoristaWeb)),
            pagoAliasCbu: (d.pagoAliasCbu ?? gen.pagoAliasCbu ?? actual.pagoAliasCbu ?? ''),
            pagoTitular: (d.pagoTitular ?? gen.pagoTitular ?? actual.pagoTitular ?? ''),
            pagoLinkMp: (d.pagoLinkMp ?? gen.pagoLinkMp ?? actual.pagoLinkMp ?? ''),
            pagoQrMpImg: (d.pagoQrMpImg ?? gen.pagoQrMpImg ?? actual.pagoQrMpImg ?? ''),
            cuponesWeb: Array.isArray(d.cuponesWeb) ? d.cuponesWeb : (Array.isArray(gen.cuponesWeb) ? gen.cuponesWeb : (actual.cuponesWeb || [])),
            metaPixelId: String(d.metaPixelId ?? gen.metaPixelId ?? actual.metaPixelId ?? '').replace(/[^\d]/g, ''),
            gruposMenu,
            ultimaSync: d.updatedAt || actual.ultimaSync
        };

        guardarConfigCatWeb(actualizado);
        actualizarBadgeEstadoNubeCw(true);
        if (document.getElementById('catweb-module-root')) {
            renderizarTodoCatWeb();
        }
    }, (err) => {
        console.warn('Error escuchando vendors/{uid} desde PC:', err);
    });
}

function actualizarBadgeEstadoNubeCw(conectado, textoExtra = '') {
    const badge = document.getElementById('cw-sync-badge');
    const authCtx = obtenerAuthContextoCw();
    const fbCfg = obtenerConfigFirebaseCw();
    const uidMostrar = authCtx.uid || fbCfg.uid;
    if (!badge) return;

    if ((conectado || authCtx.uid) && uidMostrar) {
        badge.classList.add('is-cloud');
        badge.textContent = `● SINCRONIZADO CON CATÁLOGO WEB (UID: ${uidMostrar})${textoExtra ? ' • ' + textoExtra : ''}`;
    } else {
        badge.classList.remove('is-cloud');
        badge.textContent = '● MODO LOCAL-FIRST LISTO PARA NUBE';
    }
}

function conectarPuenteFirebaseCw() {
    const authCtx = obtenerAuthContextoCw();
    const authState = window.CatAlogoAuth?.getState?.();
    const usaAuthUnificado = Boolean(
        window.CAT_ALOGO_CLOUD_CONFIG?.firebaseConfig?.apiKey ||
        (authState && !authState.modoLocalSinFirebase)
    );

    if (authCtx.db && authCtx.uid) {
        if (typeof cwRadarUnsubscribe === 'function') {
            cwRadarUnsubscribe();
            cwRadarUnsubscribe = null;
        }
        cwFirestoreDb = authCtx.db;
        iniciarEscuchaVendorCatWebCw();
        actualizarBadgeEstadoNubeCw(true);
        return true;
    }

    if (usaAuthUnificado) {
        if (typeof cwRadarUnsubscribe === 'function') {
            cwRadarUnsubscribe();
            cwRadarUnsubscribe = null;
        }
        if (typeof cwVendorUnsubscribe === 'function') {
            cwVendorUnsubscribe();
            cwVendorUnsubscribe = null;
        }
        actualizarBadgeEstadoNubeCw(false);
        return false;
    }

    const fbCfg = obtenerConfigFirebaseCw();
    if (!tieneCredencialesFirebaseCw(fbCfg)) {
        actualizarBadgeEstadoNubeCw(false);
        return false;
    }

    if (typeof window.firebase === 'undefined' || typeof window.firebase.firestore !== 'function') {
        actualizarBadgeEstadoNubeCw(false);
        return false;
    }

    try {
        const appName = 'catAlogoCloudBridge';
        const existente = window.firebase.apps.find(a => a.name === appName);
        if (existente) {
            cwFirestoreDb = existente.firestore();
        } else {
            const app = window.firebase.initializeApp({
                apiKey: fbCfg.apiKey,
                authDomain: fbCfg.authDomain || `${fbCfg.projectId}.firebaseapp.com`,
                projectId: fbCfg.projectId,
                appId: fbCfg.appId || undefined
            }, appName);
            cwFirestoreDb = app.firestore();
        }

        iniciarEscuchaRadarFirestoreCw(fbCfg);
        actualizarBadgeEstadoNubeCw(true);
        return true;
    } catch (err) {
        console.error('Error conectando Firebase:', err);
        actualizarBadgeEstadoNubeCw(false);
        return false;
    }
}

function iniciarEscuchaRadarFirestoreCw(fbCfg) {
    if (!cwFirestoreDb) return;
    if (typeof cwRadarUnsubscribe === 'function') {
        cwRadarUnsubscribe();
        cwRadarUnsubscribe = null;
    }

    cwRadarPrimeraCarga = true;
    const refPedidos = cwFirestoreDb
        .collection(fbCfg.colTiendas || 'vendors')
        .doc(fbCfg.uid)
        .collection(fbCfg.colPedidos || 'orders');

    cwRadarUnsubscribe = refPedidos.onSnapshot(
        (snapshot) => {
            const locales = obtenerPedidosCatWeb();
            const mapa = new Map(locales.map(p => [p.id, p]));
            let entroNuevo = false;

            snapshot.docChanges().forEach((change) => {
                const d = change.doc.data() || {};
                const id = change.doc.id;
                if (change.type === 'removed') return;

                const previo = mapa.get(id);
                if (!previo && !cwRadarPrimeraCarga) entroNuevo = true;

                mapa.set(id, {
                    id,
                    codigo: d.codigo || `#${id.slice(-4).toUpperCase()}`,
                    fecha: d.fecha || d.fechaIso || new Date().toISOString(),
                    estado: d.estado || 'nuevo',
                    clienteNombre: d.clienteNombre || d.cliente || 'Cliente Web',
                    clienteTelefono: d.clienteTelefono || d.telefono || '',
                    modalidad: d.modalidad || d.metodoEntrega || (d.direccion ? 'envio' : 'retiro'),
                    direccion: d.direccion || '',
                    tipoVivienda: d.tipoVivienda || d.tipoEdificacion || '',
                    referencia: d.referencia || d.referencias || '',
                    medioPago: d.medioPago || d.formaPago || 'Efectivo',
                    items: Array.isArray(d.items) ? d.items : (Array.isArray(d.carrito) ? d.carrito : []),
                    subtotal: Number(d.subtotal) || Number(d.total ?? d.totalLiquidado) || 0,
                    costoEnvio: Number(d.costoEnvio) || 0,
                    total: Number(d.total ?? d.totalLiquidado) || 0,
                    ticketPosNumero: d.ticketPosNumero || previo?.ticketPosNumero || null,
                    origenNube: true
                });
            });

            cwRadarPrimeraCarga = false;
            const listaFinal = Array.from(mapa.values()).sort(
                (a, b) => (new Date(b.fecha).getTime() || 0) - (new Date(a.fecha).getTime() || 0)
            );
            guardarPedidosCatWeb(listaFinal);

            if (entroNuevo) reproducirBeepCatWeb();
            if (document.getElementById('catweb-module-root')) {
                renderizarTodoCatWeb();
            }
        },
        (err) => {
            console.warn('Error en listener de pedidos Firestore:', err);
        }
    );
}

async function sincronizarEstadoPedidoEnNubeCw(pedido) {
    if (!cwFirestoreDb || !pedido || !pedido.origenNube) return;
    const fbCfg = obtenerConfigFirebaseCw();
    try {
        await cwFirestoreDb
            .collection(fbCfg.colTiendas || 'vendors')
            .doc(fbCfg.uid)
            .collection(fbCfg.colPedidos || 'orders')
            .doc(pedido.id)
            .set({
                estado: obtenerEstadoLogisticoPedidoCw(pedido),
                estadoCobro: obtenerEstadoCobroPedidoCw(pedido),
                ticketPosNumero: pedido.ticketPosNumero || null,
                facturadoEn: pedido.facturadoEn || null,
                actualizadoEn: new Date().toISOString()
            }, { merge: true });
    } catch (err) {
        console.warn('No se pudo reflejar el cambio de estado en Firestore:', err);
    }
}

async function ejecutarSincronizacionBovedaNubeCw() {
    if (window.CatWebMirror?.publicarCatalogo) {
        return window.CatWebMirror.publicarCatalogo();
    }

    const btn = document.getElementById('btn-cw-sincronizar');
    const txtOrig = btn ? btn.textContent : '☁️ Sincronizar Bóveda → Nube';

    const authCtx = obtenerAuthContextoCw();
    const cfg = obtenerConfigCatWeb();
    const productos = obtenerProductosCatWeb();
    const visibles = productos.filter(p => esProductoVisibleWebCw(p, cfg));

    if (!authCtx.db || !authCtx.uid) {
        alert('☁️ Inicia sesión con tu cuenta en Ajustes → Nube & Sincronización para publicar tu tienda en el catálogo web.');
        return;
    }

    if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ Publicando tienda y productos...';
    }

    try {
        await publicarPersonalizacionEnVendorsCw(cfg);

        const productsCol = authCtx.db.collection('vendors').doc(authCtx.uid).collection('products');
        const ahoraIso = new Date().toISOString();

        for (let i = 0; i < productos.length; i += 350) {
            const chunk = productos.slice(i, i + 350);
            const batch = authCtx.db.batch();

            for (const p of chunk) {
                const esVis = esProductoVisibleWebCw(p, cfg);
                const pRef = productsCol.doc(String(p.id));

                if (!esVis) {
                    batch.set(pRef, { publicado: false, updatedAt: ahoraIso }, { merge: true });
                    continue;
                }

                let imgUrl = (Array.isArray(p.imagenes) && p.imagenes[0]) ? p.imagenes[0] : (p.imagen_url || '');
                if (imgUrl && imgUrl.startsWith('data:image/')) {
                    imgUrl = await subirDataUrlAStorageVendorCw(authCtx.storage, authCtx.uid, `products/${p.id}.webp`, imgUrl, 800, 80);
                }

                const variantesPublicas = Array.isArray(p.variantesDetalle)
                    ? p.variantesDetalle
                        .filter(v => v && String(v.nombre || '').trim() !== '')
                        .map(v => ({
                            nombre: String(v.nombre).trim(),
                            sku: String(v.sku || '').trim(),
                            precio: Number(v.precio) > 0 ? Number(v.precio) : (Number(p.precioNormal) || 0),
                            precioOferta: Math.max(0, Number(v.precioOferta) || 0),
                            stock: Math.max(0, Math.round((Number(v.stock) || 0) * 1000) / 1000),
                            color: String(v.color || ''),
                            imagen_url: (typeof v.imagen_url === 'string' && v.imagen_url.startsWith('http')) ? v.imagen_url.trim() : ''
                        }))
                    : [];

                const fam = variantesPublicas.length > 0 ? 'variantes' : String(p.familiaMedicion || 'unidad').toLowerCase();
                batch.set(pRef, {
                    id: String(p.id),
                    sku: String(p.sku || '').trim(),
                    nombre: p.nombre || 'Producto',
                    descripcion: p.descripcion || '',
                    precio: Number(p.precioNormal) || 0,
                    precioOferta: Number(p.precioOferta) || 0,
                    stock: Number(p.stock) || 0,
                    categoria: (p.categoria || 'General').trim() || 'General',
                    familia: fam,
                    familiaMedicion: fam,
                    variantes: variantesPublicas.map(v => v.nombre),
                    variantesDetalle: variantesPublicas,
                    imagen_url: imgUrl,
                    imagenUrl: imgUrl,
                    unidadMedida: p.unidadMedida || 'Unidad',
                    unidadVenta: p.unidadMedida || 'Unidad',
                    aceptaDecimales: fam === 'peso' || fam === 'longitud',
                    publicado: true,
                    updatedAt: ahoraIso
                }, { merge: true });
            }

            await batch.commit();
        }

        cfg.ultimaSync = ahoraIso;
        guardarConfigCatWeb(cfg);
        renderizarTodoCatWeb();
        actualizarBadgeEstadoNubeCw(true);

        alert(`☁️ ¡Tienda Web actualizada con éxito!\n• Personalización y envío publicados en vendors/${authCtx.uid}\n• ${visibles.length} productos visibles online.`);
    } catch (err) {
        console.error('Error al sincronizar Cat-Web:', err);
        alert(`⚠️ Error al sincronizar con Firebase:\n${err.message || err}`);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = txtOrig;
        }
    }
}

function abrirModalNubeCw() {
    const modal = document.getElementById('modal-cw-nube');
    if (!modal) return;

    const c = obtenerConfigFirebaseCw();
    const authCtx = obtenerAuthContextoCw();
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v ?? ''; };
    setVal('cw-fb-json', '');
    setVal('cw-fb-apikey', c.apiKey);
    setVal('cw-fb-projectid', c.projectId);
    setVal('cw-fb-authdomain', c.authDomain);
    setVal('cw-fb-appid', c.appId);
    setVal('cw-fb-uid', authCtx.uid || c.uid);
    setVal('cw-fb-col-tiendas', c.colTiendas || 'vendors');
    setVal('cw-fb-col-pedidos', c.colPedidos || 'orders');
    setVal('cw-fb-webp-maxkb', c.webpMaxKb || 80);

    const chkWebp = document.getElementById('cw-fb-webp-activo');
    if (chkWebp) chkWebp.checked = c.webpActivo !== false;

    const box = document.getElementById('cw-cloud-status-box');
    if (box) {
        if (authCtx.uid) {
            box.className = 'cw-cloud-log is-ok';
            box.textContent = `✅ Conectado automáticamente con tu cuenta (vendors/${authCtx.uid}).`;
        } else if (cwFirestoreDb && tieneCredencialesFirebaseCw(c)) {
            box.className = 'cw-cloud-log is-ok';
            box.textContent = `✅ Conectado a Firestore (${c.projectId}) • Ruta: ${c.colTiendas}/${c.uid}`;
        } else {
            box.className = 'cw-cloud-log';
            box.textContent = 'Estado: Modo Local-First (inicia sesión en Ajustes → Nube para conectar automáticamente).';
        }
    }

    modal.classList.add('active');
}

function enlazarEventosCatWebEtapa3() {
    const root = document.getElementById('catweb-module-root');
    if (!root || root.dataset.cwE3Bound) return;
    root.dataset.cwE3Bound = '1';

    const btnSync = document.getElementById('btn-cw-sincronizar');
    if (btnSync) {
        const clon = btnSync.cloneNode(true);
        btnSync.parentNode.replaceChild(clon, btnSync);
        clon.addEventListener('click', ejecutarSincronizacionBovedaNubeCw);
    }

    document.getElementById('btn-cw-config-nube')?.addEventListener('click', abrirModalNubeCw);

    const modal = document.getElementById('modal-cw-nube');
    const cerrar = () => modal?.classList.remove('active');
    document.getElementById('btn-cw-cerrar-nube')?.addEventListener('click', cerrar);
    document.getElementById('btn-cw-cancelar-nube')?.addEventListener('click', cerrar);
    modal?.addEventListener('click', (e) => { if (e.target === modal) cerrar(); });

    document.getElementById('cw-fb-json')?.addEventListener('input', (e) => {
        const raw = e.target.value.trim();
        if (!raw.startsWith('{')) return;
        try {
            const parsed = JSON.parse(raw);
            if (parsed.apiKey) document.getElementById('cw-fb-apikey').value = parsed.apiKey;
            if (parsed.projectId) document.getElementById('cw-fb-projectid').value = parsed.projectId;
            if (parsed.authDomain) document.getElementById('cw-fb-authdomain').value = parsed.authDomain;
            if (parsed.appId) document.getElementById('cw-fb-appid').value = parsed.appId;
        } catch { /* esperando JSON */ }
    });

    document.getElementById('form-cw-nube')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const nuevaCfg = {
            apiKey: (document.getElementById('cw-fb-apikey')?.value || '').trim(),
            projectId: (document.getElementById('cw-fb-projectid')?.value || '').trim(),
            authDomain: (document.getElementById('cw-fb-authdomain')?.value || '').trim(),
            appId: (document.getElementById('cw-fb-appid')?.value || '').trim(),
            uid: (document.getElementById('cw-fb-uid')?.value || '').trim(),
            colTiendas: (document.getElementById('cw-fb-col-tiendas')?.value || 'vendors').trim(),
            colPedidos: (document.getElementById('cw-fb-col-pedidos')?.value || 'orders').trim(),
            webpActivo: !!document.getElementById('cw-fb-webp-activo')?.checked,
            webpMaxKb: Math.max(25, parseInt(document.getElementById('cw-fb-webp-maxkb')?.value, 10) || 80)
        };

        guardarConfigFirebaseCw(nuevaCfg);
        const ok = conectarPuenteFirebaseCw();
        cerrar();

        if (ok) {
            alert(`✅ Puente Firebase conectado correctamente.\nYa puedes presionar "☁️ Sincronizar Bóveda → Nube" para publicar tu catálogo.`);
        } else {
            alert('⚠️ Configuración guardada, pero faltan campos obligatorios.');
        }
    });

    document.getElementById('btn-cw-fb-desconectar')?.addEventListener('click', () => {
        if (!confirm('¿Desconectar Firebase manual?')) return;
        if (typeof cwRadarUnsubscribe === 'function') {
            cwRadarUnsubscribe();
            cwRadarUnsubscribe = null;
        }
        cwFirestoreDb = null;
        localStorage.removeItem(STORAGE_KEY_CW_FIREBASE);
        actualizarBadgeEstadoNubeCw(false);
        cerrar();
    });
}

/* ==========================================================================
   RADAR PRO: BORRADO SEGURO, FILTRO HOY+PENDIENTES, COMPACTOS Y PAGINACIÓN
   ========================================================================== */
Object.assign(window.cwState, {
    radarRango: 'hoy_pendientes',
    radarSearch: '',
    radarLimite: 10
});

function fechaLocalYmdCw(isoStr) {
    const d = new Date(isoStr || Date.now());
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-CA');
}

function esPedidoActivoProtegidoCw(pedido) {
    if (!pedido) return false;
    const est = obtenerEstadoLogisticoPedidoCw(pedido);
    return est !== 'despachado' && est !== 'cancelado';
}

function puedeEliminarPedidoCw(pedido) {
    return pedido && (pedido.estado === 'cancelado' || pedido.estado === 'despachado');
}

async function borrarDocumentoPedidoNubeCw(pedido) {
    if (!cwFirestoreDb || !pedido || !pedido.origenNube) return;
    const fbCfg = obtenerConfigFirebaseCw();
    try {
        await cwFirestoreDb
            .collection(fbCfg.colTiendas || 'vendors')
            .doc(fbCfg.uid)
            .collection(fbCfg.colPedidos || 'orders')
            .doc(pedido.id)
            .delete();
    } catch (err) {
        console.warn('No se pudo eliminar el pedido en Firestore:', err);
    }
}

async function eliminarPedidoRadarCw(pedidoId) {
    const pedidos = obtenerPedidosCatWeb();
    const ped = pedidos.find(p => p.id === pedidoId);
    if (!ped) return;

    if (!puedeEliminarPedidoCw(ped)) {
        alert('🔒 Por seguridad, solo puedes eliminar pedidos que ya estén CANCELADOS o DESPACHADOS.');
        return;
    }

    const avisoContable = ped.estado === 'despachado'
        ? '\n\nNota: El ticket y el dinero registrados en POS y Finanzas NO se borran; solo se limpia del Radar.'
        : '';

    if (!confirm(`🗑️ ¿Eliminar ${ped.codigo} (${ped.clienteNombre}) de la lista del Radar?${avisoContable}`)) {
        return;
    }

    const restantes = pedidos.filter(p => p.id !== pedidoId);
    guardarPedidosCatWeb(restantes);
    await window.borrarDocumentoPedidoNubeCw?.(ped);

    document.getElementById('modal-cw-ticket')?.classList.remove('active');
    renderizarTodoCatWeb();
}

async function limpiarPedidosCerradosRadarCw() {
    const pedidos = obtenerPedidosCatWeb();
    const cancelados = pedidos.filter(p => p.estado === 'cancelado');
    const despachados = pedidos.filter(p => p.estado === 'despachado');

    if (cancelados.length === 0 && despachados.length === 0) {
        alert('✅ No hay pedidos cancelados ni despachados para limpiar. Los pedidos activos están protegidos.');
        return;
    }

    const opcion = prompt(
        `🧹 LIMPIEZA SEGURA DEL RADAR\n` +
        `(Los pedidos Nuevos, Preparando y Facturados NUNCA se borran)\n\n` +
        `Escribe el número de opción:\n` +
        `1 — Borrar solo CANCELADOS (${cancelados.length})\n` +
        `2 — Borrar solo DESPACHADOS (${despachados.length})\n` +
        `3 — Borrar TODOS los cerrados (${cancelados.length + despachados.length})`,
        cancelados.length > 0 ? '1' : '2'
    );
    if (!opcion) return;

    const op = opcion.trim();
    let aBorrar = [];
    if (op === '1') aBorrar = cancelados;
    else if (op === '2') aBorrar = despachados;
    else if (op === '3') aBorrar = [...cancelados, ...despachados];
    else return;

    if (aBorrar.length === 0) {
        alert('No había pedidos en esa categoría para limpiar.');
        return;
    }

    const idsBorrar = new Set(aBorrar.map(p => p.id));
    const restantes = pedidos.filter(p => !idsBorrar.has(p.id));
    guardarPedidosCatWeb(restantes);

    for (const p of aBorrar) {
        if (p.origenNube) await window.borrarDocumentoPedidoNubeCw?.(p);
    }

    renderizarTodoCatWeb();
    alert(`✅ Se limpiaron ${aBorrar.length} pedido(s) del Radar.`);
}

function renderizarRadarPedidosCw() {
    const listEl = document.getElementById('cw-radar-list');
    if (!listEl) return;

    const todosPedidos = obtenerPedidosCatWeb();
    const rango = window.cwState.radarRango || 'hoy_pendientes';
    const q = (window.cwState.radarSearch || '').trim().toLowerCase();
    const tab = window.cwState.radarTab || 'todos';
    const hoyYmd = fechaLocalYmdCw(new Date().toISOString());
    const ahoraMs = Date.now();
    const cajaAbierta = Boolean(obtenerTurnoActivoCw());

    const bannerCajaCerrada = !cajaAbierta
        ? `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; padding:10px 14px; margin-bottom:10px; background:#fef2f2; border:1px solid #fca5a5; border-radius:12px; color:#991b1b; font-size:0.78rem;">
                <span>🔒 <strong>Caja cerrada:</strong> los pedidos siguen entrando, pero debes abrir un turno en el POS para confirmar, facturar o despachar.</span>
                <button type="button" class="cw-btn cw-btn-primary cw-btn-sm" id="btn-cw-abrir-caja-pos">🔓 Ir a Abrir Caja</button>
            </div>
        `
        : '';

    const base = todosPedidos.filter(p => {
        if (rango === 'hoy_pendientes') {
            if (!esPedidoActivoProtegidoCw(p) && fechaLocalYmdCw(p.fecha) !== hoyYmd) return false;
        } else if (rango === '7dias') {
            const ts = new Date(p.fecha).getTime() || 0;
            if (!esPedidoActivoProtegidoCw(p) && (ahoraMs - ts) > 7 * 86400000) return false;
        }

        if (q) {
            const corpus = `${p.codigo || ''} ${p.clienteNombre || ''} ${p.clienteTelefono || ''} ${p.ticketPosNumero || ''}`.toLowerCase();
            if (!corpus.includes(q)) return false;
        }
        return true;
    });

    const cntPend = base.filter(p => {
        const e = obtenerEstadoLogisticoPedidoCw(p);
        return e === 'nuevo' || e === 'preparando';
    }).length;
    const cntListos = base.filter(p => {
        const e = obtenerEstadoLogisticoPedidoCw(p);
        return e === 'listo' || e === 'en_camino';
    }).length;
    const cntSinCobrar = base.filter(p => {
        const e = obtenerEstadoLogisticoPedidoCw(p);
        return e !== 'cancelado' && obtenerEstadoCobroPedidoCw(p) !== 'cobrado';
    }).length;
    const cntDesp = base.filter(p => obtenerEstadoLogisticoPedidoCw(p) === 'despachado').length;
    const cntCanc = base.filter(p => obtenerEstadoLogisticoPedidoCw(p) === 'cancelado').length;

    const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    setTxt('cw-rcnt-todos', base.length);
    setTxt('cw-rcnt-pendientes', cntPend);
    setTxt('cw-rcnt-listos', cntListos);
    setTxt('cw-rcnt-sincobrar', cntSinCobrar);
    setTxt('cw-rcnt-despachados', cntDesp);
    setTxt('cw-rcnt-cancelados', cntCanc);

    const filtrados = base.filter(p => {
        const e = obtenerEstadoLogisticoPedidoCw(p);
        if (tab === 'pendientes') return e === 'nuevo' || e === 'preparando';
        if (tab === 'listos') return e === 'listo' || e === 'en_camino';
        if (tab === 'sin_cobrar') return e !== 'cancelado' && obtenerEstadoCobroPedidoCw(p) !== 'cobrado';
        if (tab === 'despachados') return e === 'despachado';
        if (tab === 'cancelados') return e === 'cancelado';
        return true;
    });

    if (filtrados.length === 0) {
        listEl.innerHTML = bannerCajaCerrada + `
            <div class="cw-empty-radar">
                <div class="cw-empty-ico">📡</div>
                <strong>No hay pedidos en esta vista</strong>
                <p>Prueba cambiar el rango de fecha arriba o presiona <strong>🧪 Simular Pedido</strong> para generar una orden de prueba.</p>
            </div>
        `;
        return;
    }

    const etiquetasEstado = {
        nuevo: 'NUEVO',
        preparando: 'PREPARANDO',
        listo: 'LISTO PARA RETIRAR',
        en_camino: 'EN CAMINO',
        facturado: 'COBRADO POS',
        despachado: 'DESPACHADO',
        cancelado: 'CANCELADO'
    };

    const limite = Math.max(10, window.cwState.radarLimite || 10);
    const visibles = filtrados.slice(0, limite);
    const restantes = filtrados.length - visibles.length;

    let html = bannerCajaCerrada + visibles.map(p => {
        const horaTxt = new Date(p.fecha).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

        if (puedeEliminarPedidoCw(p)) {
            return `
                <article class="cw-order-compact st-${escaparHtmlCw(p.estado)}" data-oid="${escaparHtmlCw(p.id)}">
                    <div class="cw-compact-left">
                        <strong>${escaparHtmlCw(p.codigo)}</strong>
                        <span class="cw-st-pill st-${escaparHtmlCw(p.estado)}">${etiquetasEstado[p.estado]}</span>
                        ${p.ticketPosNumero ? `<span class="cw-soft-pill">🧾 ${escaparHtmlCw(p.ticketPosNumero)}</span>` : ''}
                        ${p.pedidoEspecialCodigo ? `<span class="cw-soft-pill" style="background:#eef2ff;color:#4338ca;border-color:#c7d2fe;">📋 ${escaparHtmlCw(p.pedidoEspecialCodigo)}</span>` : ''}
                        ${(p.items || []).some(i => i.esEncargo || String(i.prodId || '').startsWith('pe_tpl_')) ? `<span class="cw-soft-pill" style="background:#faf5ff;color:#7e22ce;border-color:#e9d5ff;">📌 Incluye Encargo</span>` : ''}
                        <span class="cw-compact-meta"><strong>${escaparHtmlCw(p.clienteNombre)}</strong> • ${horaTxt} • ${(p.items || []).length} ítem(s)</span>
                    </div>
                    <div class="cw-compact-right">
                        <span class="cw-compact-total">${formatearArsCw(p.total)}</span>
                        <button type="button" class="cw-btn cw-btn-light cw-btn-xs-compact" data-oact="ticket">🧾 Ticket</button>
                        <button type="button" class="cw-btn cw-btn-danger-soft cw-btn-xs-compact" data-oact="eliminar" title="Eliminar del Radar">🗑️ Eliminar</button>
                    </div>
                </article>
            `;
        }

        const estLog = obtenerEstadoLogisticoPedidoCw(p);
        const cobrado = obtenerEstadoCobroPedidoCw(p) === 'cobrado';
        const lblSiguienteLog = estLog === 'nuevo'
            ? '👍 Preparar'
            : (estLog === 'preparando'
                ? (p.modalidad === 'envio' ? '🛵 Salió en Camino' : '🔔 Listo para Retirar')
                : '');
        const actSiguienteLog = estLog === 'nuevo'
            ? 'preparar'
            : (estLog === 'preparando' ? (p.modalidad === 'envio' ? 'en_camino' : 'listo') : '');

        const itemsHtml = (p.items || []).map(it => {
            const notaIt = String(it.notaItem || it.nota || '').trim();
            return `
                <div class="cw-order-item-line">
                    <span>
                        ${it.cantidad}× ${escaparHtmlCw(it.nombre)}${it.tipoTarifa === 'mayorista' ? ' <span style="display:inline-block;padding:0px 5px;border-radius:999px;background:#eef2ff;color:#3730a3;border:1px solid #c7d2fe;font-size:0.64rem;font-weight:800;">🏷️ May.</span>' : ''}
                        ${notaIt ? `<span style="display:block; margin-top:2px; padding:2px 7px; border-radius:6px; background:#fffbeb; border:1px solid #fde68a; color:#92400e; font-size:0.72rem; font-weight:700; width:fit-content;">📝 ${escaparHtmlCw(notaIt)}</span>` : ''}
                    </span>
                    <strong>${formatearArsCw(it.precioUnit * it.cantidad)}</strong>
                </div>
            `;
        }).join('');

        return `
            <article class="cw-order-card st-${escaparHtmlCw(estLog)}" data-oid="${escaparHtmlCw(p.id)}">
                <div class="cw-order-top">
                    <div class="cw-order-id-group">
                        <strong>${escaparHtmlCw(p.codigo)}</strong>
                        <span class="cw-st-pill st-${escaparHtmlCw(estLog)}">${etiquetasEstado[estLog] || estLog}</span>
                        <span class="cw-pay-pill ${cobrado ? 'is-paid' : 'is-unpaid'}">
                            ${cobrado ? `✅ Cobrado ${escaparHtmlCw(p.ticketPosNumero || 'POS')}` : '⏳ Sin cobrar'}
                        </span>
                        ${p.pedidoEspecialCodigo ? `<span class="cw-soft-pill" style="background:#eef2ff;color:#4338ca;border-color:#c7d2fe;">📋 ${escaparHtmlCw(p.pedidoEspecialCodigo)}</span>` : ''}
                        ${(p.items || []).some(i => i.esEncargo || String(i.prodId || '').startsWith('pe_tpl_')) ? `<span class="cw-soft-pill" style="background:#faf5ff;color:#7e22ce;border-color:#e9d5ff;">📌 Incluye Encargo</span>` : ''}
                        <span style="font-size:0.71rem; color:#64748b;">🕒 ${horaTxt}</span>
                    </div>
                    <div class="cw-order-total-box">
                        <strong>${formatearArsCw(p.total)}</strong>
                        <small>${escaparHtmlCw(p.medioPago || 'Efectivo')}</small>
                    </div>
                </div>

                <div class="cw-order-meta-grid">
                    <div>
                        <small>Cliente</small>
                        <strong>${escaparHtmlCw(p.clienteNombre)}</strong> • ${escaparHtmlCw(p.clienteTelefono || 'Sin tel.')}
                    </div>
                    <div>
                        <small>Logística</small>
                        ${p.modalidad === 'envio'
                            ? `🛵 <strong>Envío:</strong> ${escaparHtmlCw(p.direccion)} ${p.costoEnvio > 0 ? `(+${formatearArsCw(p.costoEnvio)})` : '(Gratis)'}`
                            : `🏪 <strong>Retiro en Local</strong>`}
                    </div>
                </div>

                <div class="cw-order-items-mini">${itemsHtml}</div>
                ${p.notas ? `<div style="padding:6px 10px; border-radius:8px; background:#fffbeb; border:1px solid #fde68a; color:#92400e; font-size:0.75rem; font-weight:700;">📝 Nota del pedido: ${escaparHtmlCw(p.notas)}</div>` : ''}

                <div class="cw-order-actions">
                    <div class="cw-order-actions-left">
                        <button type="button" class="cw-btn cw-btn-light cw-btn-sm" data-oact="ticket">🧾 Ver Ticket</button>
                        <button type="button" class="cw-btn cw-btn-light cw-btn-sm" data-oact="comanda">🖨️ Comanda</button>
                        <div class="cw-wa-split">
                            <button type="button" class="cw-btn cw-btn-light cw-btn-sm cw-wa-main-btn" data-oact="wa-auto">💬 Avisar WhatsApp</button>
                            <button type="button" class="cw-btn cw-btn-light cw-btn-sm cw-wa-caret-btn" data-oact="wa-menu-toggle" title="Elegir plantilla de mensaje">▾</button>
                            <div class="cw-wa-menu">
                                <button type="button" class="cw-wa-menu-item" data-oact="wa-tpl:preparando">🍳 En preparación</button>
                                <button type="button" class="cw-wa-menu-item" data-oact="wa-tpl:listo">🏪 Listo para retirar</button>
                                <button type="button" class="cw-wa-menu-item" data-oact="wa-tpl:en_camino">🛵 Salió en camino</button>
                                <button type="button" class="cw-wa-menu-item" data-oact="wa-tpl:pago">💳 Solicitar pago / Alias</button>
                                <button type="button" class="cw-wa-menu-item" data-oact="wa-tpl:entregado">✅ Gracias / Entregado</button>
                            </div>
                        </div>
                    </div>
                    <div class="cw-order-actions-right">
                        <button type="button" class="cw-btn cw-btn-danger-soft cw-btn-sm" data-oact="cancelar">✕ Cancelar</button>
                        ${!p.pedidoEspecialCodigo ? `<button type="button" class="cw-btn cw-btn-light cw-btn-sm" data-oact="a-especiales" title="Gestionar con seña y fecha de entrega en Pedidos Especiales">📋 A Especiales</button>` : ''}
                        ${lblSiguienteLog ? `<button type="button" class="cw-btn cw-btn-blue cw-btn-sm" data-oact="${actSiguienteLog}">${lblSiguienteLog}</button>` : ''}
                        ${!cobrado && (estLog === 'nuevo' || estLog === 'preparando') ? `<button type="button" class="cw-btn cw-btn-primary cw-btn-sm" data-oact="facturar">🏪 Facturar en POS</button>` : ''}
                        ${(estLog === 'listo' || estLog === 'en_camino') && !cobrado ? `<button type="button" class="cw-btn cw-btn-primary cw-btn-sm" data-oact="cobrar_despachar">🏪 Cobrar y Despachar</button>` : ''}
                        ${(estLog === 'listo' || estLog === 'en_camino') && cobrado ? `<button type="button" class="cw-btn cw-btn-indigo cw-btn-sm" data-oact="despachar">📦 Marcar Despachado</button>` : ''}
                    </div>
                </div>
            </article>
        `;
    }).join('');

    if (restantes > 0) {
        html += `
            <div class="cw-radar-more-wrap">
                <button type="button" class="cw-btn cw-btn-light cw-btn-sm" id="btn-cw-radar-ver-mas">
                    ⬇️ Ver más pedidos (${restantes} restantes)
                </button>
            </div>
        `;
    }

    listEl.innerHTML = html;
}

const _abrirModalTicketE2 = abrirModalTicketWebCw;
abrirModalTicketWebCw = function (pedidoId) {
    _abrirModalTicketE2(pedidoId);
    const ped = obtenerPedidosCatWeb().find(p => p.id === pedidoId);
    const foot = document.getElementById('cw-tk-footer');
    if (ped && foot && puedeEliminarPedidoCw(ped)) {
        const btnDel = document.createElement('button');
        btnDel.type = 'button';
        btnDel.className = 'cw-btn cw-btn-danger-soft';
        btnDel.setAttribute('data-tk-act', 'eliminar');
        btnDel.textContent = '🗑️ Eliminar del Radar';
        foot.prepend(btnDel);
    }
};

function enlazarEventosRadarProCw() {
    const root = document.getElementById('catweb-module-root');
    if (!root || root.dataset.cwRadarProBound) return;
    root.dataset.cwRadarProBound = '1';

    document.getElementById('btn-cw-limpiar-cerrados')?.addEventListener('click', limpiarPedidosCerradosRadarCw);

    const selRango = document.getElementById('cw-radar-rango');
    if (selRango) {
        selRango.value = window.cwState.radarRango || 'hoy_pendientes';
        selRango.addEventListener('change', (e) => {
            window.cwState.radarRango = e.target.value;
            window.cwState.radarLimite = 10;
            renderizarRadarPedidosCw();
        });
    }

    const inpSearch = document.getElementById('cw-radar-search');
    if (inpSearch) {
        inpSearch.value = window.cwState.radarSearch || '';
        inpSearch.addEventListener('input', (e) => {
            window.cwState.radarSearch = e.target.value;
            window.cwState.radarLimite = 10;
            renderizarRadarPedidosCw();
        });
    }

    document.getElementById('cw-radar-list')?.addEventListener('click', (e) => {
        if (e.target.closest('#btn-cw-abrir-caja-pos')) {
            document.querySelector('.nav-link[data-vista="pos"]')?.click();
            return;
        }

        if (e.target.closest('#btn-cw-radar-ver-mas')) {
            window.cwState.radarLimite = (window.cwState.radarLimite || 10) + 10;
            renderizarRadarPedidosCw();
            return;
        }

        const btn = e.target.closest('[data-oact]');
        if (!btn) return;
        const oid = btn.closest('[data-oid]')?.getAttribute('data-oid');
        if (!oid) return;
        const act = btn.getAttribute('data-oact');

        if (act === 'eliminar') {
            eliminarPedidoRadarCw(oid);
        } else if (act === 'ticket' && btn.closest('.cw-order-compact')) {
            abrirModalTicketWebCw(oid);
        }
    });

    document.getElementById('cw-tk-footer')?.addEventListener('click', (e) => {
        const btnDel = e.target.closest('[data-tk-act="eliminar"]');
        if (btnDel && window.cwState.ticketActivoId) {
            eliminarPedidoRadarCw(window.cwState.ticketActivoId);
        }
    });
}

const _renderizarTodoCwBase = renderizarTodoCatWeb;
renderizarTodoCatWeb = function () {
    _renderizarTodoCwBase();
    renderizarRadarPedidosCw();
};

const _inicializarCatWebBase = inicializarCatWeb;
inicializarCatWeb = function () {
    _inicializarCatWebBase();
    enlazarEventosCatWebEtapa2();
    enlazarEventosCatWebEtapa3();
    enlazarEventosRadarProCw();
    conectarPuenteFirebaseCw();
    renderizarRadarPedidosCw();
};

if (!window._cwAuthVendorListener) {
    window.addEventListener('cat-alogo:auth-cambiado', conectarPuenteFirebaseCw);
    window.addEventListener('cat-alogo:suscripcion-actualizada', conectarPuenteFirebaseCw);
    window.addEventListener('cat-alogo:turno-actualizado', () => {
        if (document.getElementById('catweb-module-root')) renderizarRadarPedidosCw();
    });
    document.addEventListener('DOMContentLoaded', conectarPuenteFirebaseCw);

    // Detector automático de cambios sin publicar en Cat-Web
    if (!window._cwDirtyObserverBound) {
        const CLAVES_PUBLICAS_CW = new Set([
            'cat_alogo_productos_v1',
            'cat_alogo_especiales_cfg_v1',
            'cat_alogo_medios_pago_v1'
        ]);
        const _origSetItemDirty = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
            const r = _origSetItemDirty.call(this, key, value);
            if (this === window.localStorage && CLAVES_PUBLICAS_CW.has(key)) {
                _origSetItemDirty.call(this, STORAGE_KEY_CW_DIRTY, '1');
                if (document.getElementById('btn-cw-sincronizar')) {
                    actualizarIndicadorCambiosCw();
                }
            }
            return r;
        };
        window._cwDirtyObserverBound = true;
    }

    window._cwAuthVendorListener = true;
}

/* ==========================================================================
   ETAPA 3 OMS PRO: EDITOR DE PLANTILLAS DE WHATSAPP (SOLO PC → SYNC A APP)
   ========================================================================== */
function inicializarEditorPlantillasWaCw() {
    const root = document.getElementById('catweb-module-root');
    if (!root || root.dataset.cwWaEditorBound) return;
    root.dataset.cwWaEditorBound = '1';

    let tabActiva = 'preparando';
    let draftTpls = obtenerPlantillasWaCatWeb();

    const modal = document.getElementById('modal-cw-wa-templates');
    const txtArea = document.getElementById('cw-wa-tpl-textarea');
    const previewEl = document.getElementById('cw-wa-tpl-preview');

    const pedidoEjemplo = {
        codigo: '#TBEF',
        clienteNombre: 'María López',
        modalidad: 'envio',
        direccion: 'Av. Colón 1420',
        medioPago: 'QR / Transferencia',
        estadoCobro: 'pendiente',
        total: 41500,
        pagaCon: 50000,
        items: [
            { cantidad: 1, nombre: 'Lentes de sol SHOOTER' },
            { cantidad: 2, nombre: 'Estuche rígido' }
        ]
    };

    const formatearBurbujaWa = (texto) => {
        return escaparHtmlCw(texto)
            .replace(/```([^`]+)```/g, '<code>$1</code>')
            .replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>')
            .replace(/_([^_\n]+)_/g, '<em>$1</em>')
            .replace(/~([^~\n]+)~/g, '<s>$1</s>');
    };

    const actualizarVistaPrevia = () => {
        if (!txtArea || !previewEl) return;
        draftTpls[tabActiva] = txtArea.value;
        const cfg = obtenerConfigCatWeb();
        const aliasTxt = cfg.pagoAliasCbu
            ? `${cfg.pagoAliasCbu}${cfg.pagoTitular ? ` (${cfg.pagoTitular})` : ''}`
            : 'MiTienda.MP';

        const mapaDemo = {
            '{cliente}': pedidoEjemplo.clienteNombre,
            '{codigo}': pedidoEjemplo.codigo,
            '{comercio}': cfg.nombre || 'Mi Tienda',
            '{total}': formatearArsCw(pedidoEjemplo.total),
            '{medio_pago}': pedidoEjemplo.medioPago,
            '{estado_pago}': tabActiva === 'entregado' ? 'Pagado ✅' : 'A abonar al retirar',
            '{direccion}': pedidoEjemplo.direccion,
            '{vuelto}': '\n💵 Paga con $50.000 • Vuelto: $8.500',
            '{alias}': aliasTxt,
            '{productos}': '• 1× Lentes de sol SHOOTER\n• 2× Estuche rígido',
            '{link_tienda}': obtenerUrlPublicaCatWeb(cfg)
        };

        let render = draftTpls[tabActiva] || '';
        Object.entries(mapaDemo).forEach(([k, v]) => { render = render.split(k).join(v); });
        previewEl.innerHTML = formatearBurbujaWa(render);
    };

    const abrirModalWa = () => {
        draftTpls = obtenerPlantillasWaCatWeb();
        tabActiva = 'preparando';
        document.querySelectorAll('#cw-wa-editor-tabs .cw-wa-etab').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-watab') === tabActiva);
        });
        if (txtArea) txtArea.value = draftTpls[tabActiva] || '';
        actualizarVistaPrevia();
        modal?.classList.add('active');
    };

    const cerrarModalWa = () => modal?.classList.remove('active');

    document.getElementById('btn-cw-plantillas-wa')?.addEventListener('click', abrirModalWa);
    document.getElementById('btn-cw-cerrar-wa-tpl')?.addEventListener('click', cerrarModalWa);
    document.getElementById('btn-cw-cancelar-wa-tpl')?.addEventListener('click', cerrarModalWa);
    modal?.addEventListener('click', (e) => { if (e.target === modal) cerrarModalWa(); });

    document.getElementById('cw-wa-editor-tabs')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.cw-wa-etab');
        if (!btn) return;
        if (txtArea) draftTpls[tabActiva] = txtArea.value;
        tabActiva = btn.getAttribute('data-watab') || 'preparando';
        document.querySelectorAll('#cw-wa-editor-tabs .cw-wa-etab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (txtArea) txtArea.value = draftTpls[tabActiva] || '';
        actualizarVistaPrevia();
    });

    txtArea?.addEventListener('input', actualizarVistaPrevia);

    const insertarEnCursor = (antes, despues = '') => {
        if (!txtArea) return;
        const start = txtArea.selectionStart ?? txtArea.value.length;
        const end = txtArea.selectionEnd ?? txtArea.value.length;
        const sel = txtArea.value.slice(start, end);
        const nuevo = txtArea.value.slice(0, start) + antes + sel + despues + txtArea.value.slice(end);
        txtArea.value = nuevo;
        const pos = start + antes.length + sel.length + despues.length;
        txtArea.focus();
        txtArea.setSelectionRange(pos, pos);
        actualizarVistaPrevia();
    };

    modal?.addEventListener('click', (e) => {
        const btnFmt = e.target.closest('[data-wafmt]');
        if (btnFmt) {
            const sym = btnFmt.getAttribute('data-wafmt');
            insertarEnCursor(sym, sym);
            return;
        }
        const btnEmo = e.target.closest('[data-waemoji]');
        if (btnEmo) {
            insertarEnCursor(btnEmo.getAttribute('data-waemoji'));
            return;
        }
        const btnVar = e.target.closest('[data-wavar]');
        if (btnVar) {
            insertarEnCursor(btnVar.getAttribute('data-wavar'));
            return;
        }
        const btnPre = e.target.closest('[data-wapreset]');
        if (btnPre) {
            const estilo = btnPre.getAttribute('data-wapreset');
            const textoPre = CW_WA_PRESETS[estilo]?.[tabActiva];
            if (textoPre && txtArea) {
                txtArea.value = textoPre;
                actualizarVistaPrevia();
            }
        }
    });

    document.getElementById('btn-cw-wa-reset')?.addEventListener('click', () => {
        if (!txtArea) return;
        txtArea.value = CW_WA_PRESETS.directo[tabActiva] || '';
        actualizarVistaPrevia();
    });

    document.getElementById('btn-cw-guardar-wa-tpl')?.addEventListener('click', () => {
        if (txtArea) draftTpls[tabActiva] = txtArea.value;
        guardarPlantillasWaCatWeb(draftTpls);
        cerrarModalWa();
        alert('✅ Plantillas de WhatsApp guardadas.\nSe sincronizan automáticamente con tu App Android.');
    });

    // Cerrar desplegable de WhatsApp al hacer clic fuera
    if (!window._cwWaOutsideClickBound) {
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.cw-wa-split')) {
                document.querySelectorAll('.cw-wa-split.is-open').forEach(el => el.classList.remove('is-open'));
            }
        });
        window._cwWaOutsideClickBound = true;
    }
}

const _inicializarCatWebConWa = inicializarCatWeb;
inicializarCatWeb = function () {
    _inicializarCatWebConWa();
    inicializarEditorPlantillasWaCw();
};

