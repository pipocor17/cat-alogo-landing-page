/* ==========================================================================
   MÓDULO: ESTUDIO DE DISEÑO PDF (WYSIWYG) - COMPLETO (ETAPAS 1 A 4 + VARIANTES)
   ========================================================================== */

const STORAGE_KEY_PDF_CONFIG = 'cat_alogo_pdf_config_v1';
const STORAGE_KEY_PDF_PLANTILLAS = 'cat_alogo_pdf_plantillas_v1';

const ETIQUETAS_CAPAS_PDF = {
    imagen: '🖼️ Fotografía del Producto',
    titulo: '🏷️ Título y Código SKU',
    descripcion: '📝 Descripción Corta',
    precio: '💲 Precio y Oferta',
    mayorista: '💼 Precio Mayorista',
    stock: '📦 Stock Disponible'
};

function obtenerFechaIsoOffsetPdf(dias = 0) {
    const d = new Date();
    d.setDate(d.getDate() + dias);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function formatearFechaVisiblePdf(isoStr) {
    if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return '';
    const [y, m, d] = isoStr.split('-');
    return `${d}/${m}/${y}`;
}

function svgADataUrlPdf(svgStr) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr.trim())}`;
}

function esColorOscuroPdf(hexColor) {
    const hex = String(hexColor || '#ffffff').replace('#', '').trim();
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) return false;
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminancia < 0.52;
}

const LOGOS_GENERICOS_PDF = {
    tienda: {
        nombre: 'Tienda',
        dataUrl: svgADataUrlPdf(`
            <svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 100 100">
                <rect width="100" height="100" rx="22" fill="#0f766e"/>
                <path d="M28 38h44l-4 40H32l-4-40z" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linejoin="round"/>
                <path d="M38 38v-6a12 12 0 0 1 24 0v6" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round"/>
                <circle cx="42" cy="52" r="3" fill="#ffffff"/>
                <circle cx="58" cy="52" r="3" fill="#ffffff"/>
            </svg>
        `)
    },
    natural: {
        nombre: 'Natural',
        dataUrl: svgADataUrlPdf(`
            <svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 100 100">
                <rect width="100" height="100" rx="22" fill="#16a34a"/>
                <path d="M26 70c2-26 18-42 48-44-2 30-18 46-44 46" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M28 72L56 44" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>
            </svg>
        `)
    },
    estrella: {
        nombre: 'Destacado',
        dataUrl: svgADataUrlPdf(`
            <svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 100 100">
                <rect width="100" height="100" rx="22" fill="#d97706"/>
                <polygon points="50,20 59,39 80,42 65,56 69,77 50,67 31,77 35,56 20,42 41,39" fill="#ffffff"/>
            </svg>
        `)
    },
    boutique: {
        nombre: 'Boutique',
        dataUrl: svgADataUrlPdf(`
            <svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 100 100">
                <rect width="100" height="100" rx="22" fill="#2563eb"/>
                <polygon points="32,28 68,28 80,45 50,78 20,45" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linejoin="round"/>
                <line x1="20" y1="45" x2="80" y2="45" stroke="#ffffff" stroke-width="4.5"/>
                <polyline points="38,28 50,45 62,28" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linejoin="round"/>
            </svg>
        `)
    },
    mayorista: {
        nombre: 'Mayorista',
        dataUrl: svgADataUrlPdf(`
            <svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 100 100">
                <rect width="100" height="100" rx="22" fill="#1e293b"/>
                <polygon points="50,20 78,35 78,65 50,80 22,65 22,35" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linejoin="round"/>
                <polyline points="22,35 50,50 78,35" fill="none" stroke="#ffffff" stroke-width="5" stroke-linejoin="round"/>
                <line x1="50" y1="50" x2="50" y2="80" stroke="#ffffff" stroke-width="5"/>
            </svg>
        `)
    }
};

const PDF_CONFIG_BASE = {
    // Contenido
    precioModo: 'publico',
    orden: 'categoria',
    ocultarSinStock: false,
    soloOfertas: false,
    ocultarSinMayorista: false,
    showCatHeaders: false,
    categoriasExcluidas: [],
    modoVariantes: 'compacto',      // 'compacto' | 'expandido' | 'oculto'
    variantesExcluidas: [],         // claves `${prodId}::${varSku || varIdx}`

    // Geometría e imagen
    orientacion: 'portrait',
    columnas: 3,
    margenMm: 12,
    gapPx: 12,
    imgHeightPx: 145,
    imgWidthPct: 40,
    radiusPx: 8,
    imgRadiusPx: 6,
    escalaGlobal: 100,
    aspectoFoto: 'contain',
    imgAlign: 'center',
    textAlign: 'left',
    colorImgBg: '#f8fafc',

    // Tipografía y colores
    fontFamily: "'Inter', sans-serif",
    sizeTitulo: 13,
    sizePrecio: 16,
    sizeDesc: 10,
    sizeSku: 9,
    sizeStock: 9,
    sizeMayorista: 10,
    colorTitulo: '#0f172a',
    colorPrecio: '#0f766e',
    colorDesc: '#64748b',
    colorSku: '#475569',
    colorStock: '#047857',
    colorStockBg: '#ecfdf5',
    colorMayorista: '#3730a3',
    colorMayoristaBg: '#eef2ff',

    // Branding, Fondos Avanzados y B&N
    modoGrises: false,
    colorAcento: '#0f766e',
    colorHoja: '#ffffff',
    hojaBgTipo: 'solid',
    colorHoja2: '#e2e8f0',
    hojaGradDir: '180deg',
    hojaBgImg: '',
    hojaBgOpacity: 40,
    colorCard: '#ffffff',
    cardBgTipo: 'solid',
    colorCard2: '#f1f5f9',
    cardGradDir: '180deg',
    cardBgImg: '',
    cardBgOpacity: 40,
    colorBorde: '#e2e8f0',
    borderStyle: 'solid',
    borderWidth: 1,

    // Capas, cabecera y pie
    showSku: true,
    showDesc: true,
    showStock: true,
    showOferta: true,
    showUnitPrice: true,
    showMayorista: false,
    showCondicionMayorista: true,
    ordenCapas: ['imagen', 'titulo', 'descripcion', 'precio', 'mayorista', 'stock'],
    headerNombre: 'CAT-ALOGO STORE',
    headerSub: 'CATÁLOGO COMERCIAL & PRECIOS VIGENTES',
    headerContacto: 'WhatsApp: +54 9 351 000-0000 • Envíos a todo el país',
    headerValidez: 'Precios vigentes • Sujeto a stock',
    footerTexto: 'Catálogo generado en Bóveda Local',

    // Carátula, logos, fechas y colores independientes
    logoDataUrl: '',
    logoOrigen: '',
    fechaCreacion: obtenerFechaIsoOffsetPdf(0),
    fechaValidez: obtenerFechaIsoOffsetPdf(30),

    // Portada (Hoja 1)
    incluirPortada: false,
    portadaEstilo: 'moderna',
    colorPortadaTitulo: '#0f172a',
    colorPortadaTexto: '#475569',
    portadaTitulo: 'Catálogo de Productos',
    portadaSub: 'Nueva Colección & Lista de Precios',
    portadaEslogan: '¡Calidad garantizada y atención personalizada!',
    portadaBadge: '',
    portadaShowBadge: false,
    portadaShowFechas: true,
    portadaShowEslogan: true,
    portadaShowMeta: true,
    portadaAlign: 'auto',
    portadaValign: 'center',
    portadaLogoSize: 110,
    portadaLogoModo: 'marco',
    portadaTitleSize: 46,
    portadaBgTipo: 'inherit',
    portadaBgColor1: '#0f172a',
    portadaBgColor2: '#0f766e',
    portadaBgGradDir: '135deg',
    portadaBgImg: '',
    portadaBgOverlay: 45,

    // Hoja de Cierre
    incluirCierre: false,
    cierreEstilo: 'tarjeta',
    cierreBgTipo: 'inherit',
    cierreBgColor1: '#0f172a',
    cierreBgColor2: '#0f766e',
    cierreBgGradDir: '135deg',
    cierreBgImg: '',
    cierreBgOverlay: 40,
    cierreLogoSize: 85,
    colorCierreTitulo: '#0f172a',
    colorCierreTexto: '#475569',
    colorCierreCard: '#ffffff',
    colorCierreBorde: '#e2e8f0',
    cierreTitulo: '¡Gracias por elegirnos!',
    cierreMensaje: 'Consultá disponibilidad y realizá tu pedido directo por WhatsApp. Envíos rápidos y atención personalizada.',
    cierrePagos: 'Efectivo, Transferencia (Alias: MiTienda.OK) y Tarjetas',
    cierreEnvios: 'Envíos a domicilio en el día • Retiro por local sin cargo',
    cierreHorarios: '',
    cierreMayorista: '',
    cierreRedes: 'Instagram: @mitienda • Web: cat-alogo.store',
    cierreShowCta: true,
    cierreCtaTexto: '💬 Hacé tu pedido directo por WhatsApp',
    cierreQrWa: false,
    cierreQrWaNum: '',
    cierreQrWeb: false,
    cierreQrWebUrl: '',
    cierreQrPago: false
};

const PLANTILLAS_PREDEFINIDAS_PDF = {
    comercial: {
        nombre: '📄 Comercial Estándar',
        cambios: {
            orientacion: 'portrait', columnas: 3, aspectoFoto: 'contain', imgHeightPx: 145,
            radiusPx: 8, modoGrises: false, colorAcento: '#0f766e', colorPrecio: '#0f766e',
            colorHoja: '#ffffff', hojaBgTipo: 'solid', colorCard: '#ffffff', cardBgTipo: 'solid',
            fontFamily: "'Inter', sans-serif", borderStyle: 'solid', borderWidth: 1,
            incluirPortada: false, incluirCierre: false
        }
    },
    mayorista: {
        nombre: '📋 Lista Mayorista Compacta',
        cambios: {
            orientacion: 'portrait', columnas: 1, aspectoFoto: 'none', precioModo: 'mayorista',
            showCatHeaders: true, orden: 'categoria', gapPx: 6, radiusPx: 6,
            modoGrises: false, colorAcento: '#1e3a8a', colorPrecio: '#1e3a8a',
            hojaBgTipo: 'solid', cardBgTipo: 'solid', borderStyle: 'solid', borderWidth: 1,
            fontFamily: "monospace"
        }
    },
    editorial: {
        nombre: '✨ Editorial Boutique (Con Portada)',
        cambios: {
            orientacion: 'portrait', columnas: 2, aspectoFoto: 'cover', imgHeightPx: 195,
            radiusPx: 14, gapPx: 16, colorAcento: '#1e293b', colorPrecio: '#b45309',
            colorHoja: '#fafaf9', hojaBgTipo: 'solid', colorCard: '#ffffff', cardBgTipo: 'solid',
            fontFamily: "'Playfair Display', serif", borderStyle: 'solid', borderWidth: 1,
            colorPortadaTitulo: '#ffffff', colorPortadaTexto: '#e2e8f0',
            colorCierreTitulo: '#1e293b', colorCierreTexto: '#475569',
            colorCierreCard: '#ffffff', colorCierreBorde: '#e2e8f0',
            incluirPortada: true, portadaEstilo: 'editorial', incluirCierre: true, modoGrises: false
        }
    },
    economica: {
        nombre: '🖨️ Impresión Económica (B&N)',
        cambios: {
            orientacion: 'portrait', columnas: 3, aspectoFoto: 'contain', imgHeightPx: 120,
            modoGrises: true, colorHoja: '#ffffff', hojaBgTipo: 'solid', colorCard: '#ffffff', cardBgTipo: 'solid',
            colorBorde: '#cbd5e1', colorAcento: '#111827', colorPrecio: '#111827',
            borderStyle: 'solid', borderWidth: 1, incluirPortada: false, incluirCierre: false
        }
    }
};

window.pdfConfig = { ...PDF_CONFIG_BASE };

window.pdfViewerState = {
    paginaActual: 1,
    totalPaginas: 1,
    hojasVisibles: 1,
    zoom: 75
};

window.pdfHistory = {
    stack: [],
    index: -1,
    timer: null
};

let pdfShortcutsRegistrados = false;

/* ==========================================================================
   HELPERS DE VARIANTES Y ESTILOS DINÁMICOS PARA EL PDF
   ========================================================================== */
function asegurarEstilosVariantesPdf() {
    if (document.getElementById('cat-alogo-pdf-variantes-css')) return;
    const st = document.createElement('style');
    st.id = 'cat-alogo-pdf-variantes-css';
    st.textContent = `
        .a4-var-block { margin-top: 2px; display: flex; flex-direction: column; gap: 3px; }
        .a4-var-label { font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; opacity: 0.72; }
        .a4-var-pills { display: flex; flex-wrap: wrap; gap: 3px; }
        .text-align-center .a4-var-pills { justify-content: center; }
        .text-align-right .a4-var-pills { justify-content: flex-end; }
        .a4-var-pill {
            display: inline-flex; align-items: center; gap: 3px;
            padding: 1.5px 6px; border-radius: 5px;
            border: 1px solid #cbd5e1; background: #f8fafc;
            color: #1e293b; font-weight: 700; line-height: 1.25;
        }
        .a4-var-pill.is-out { opacity: 0.45; text-decoration: line-through; background: #f1f5f9; }
        .a4-var-dot { width: 6px; height: 6px; border-radius: 50%; display: inline-block; flex-shrink: 0; }
        .a4-var-rows { display: flex; flex-direction: column; gap: 2.5px; margin-top: 1px; }
        .a4-var-row {
            display: flex; align-items: center; justify-content: space-between; gap: 6px;
            padding: 2px 5px; border-radius: 5px;
            background: rgba(15, 23, 42, 0.035); border: 1px solid rgba(15, 23, 42, 0.07);
            line-height: 1.2;
        }
        .a4-var-row.is-out { opacity: 0.48; }
        .a4-var-row-name { display: inline-flex; align-items: center; gap: 4px; font-weight: 700; color: #1e293b; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .a4-var-row-price { font-weight: 800; white-space: nowrap; flex-shrink: 0; }
        .a4-var-row-old { text-decoration: line-through; opacity: 0.55; font-weight: 500; margin-right: 3px; font-size: 0.85em; }
        .a4-var-tag-expanded {
            display: inline-flex; align-items: center; gap: 4px;
            padding: 1.5px 6px; border-radius: 5px;
            background: rgba(15, 118, 110, 0.1); color: #0f766e;
            font-weight: 800; margin-bottom: 2px;
        }
        .pdf-var-box {
            margin-top: 0.75rem; padding-top: 0.75rem;
            border-top: 1px solid #e2e8f0; display: flex; flex-direction: column; gap: 0.55rem;
        }
        .pdf-var-prod-item {
            border: 1px solid #e2e8f0; border-radius: 9px; background: #f8fafc;
            padding: 0.45rem 0.55rem; display: flex; flex-direction: column; gap: 0.35rem;
        }
        .pdf-var-prod-head {
            display: flex; align-items: center; justify-content: space-between; gap: 0.4rem;
            font-size: 0.74rem; font-weight: 700; color: #1e293b;
        }
        .pdf-var-prod-actions { display: flex; gap: 0.35rem; font-size: 0.68rem; }
        .pdf-var-prod-actions button {
            border: none; background: none; color: #2563eb; cursor: pointer;
            font-weight: 700; padding: 0; font-size: 0.68rem;
        }
        .pdf-var-checks { display: flex; flex-wrap: wrap; gap: 0.3rem; }
        .pdf-var-chk-chip {
            display: inline-flex; align-items: center; gap: 0.25rem;
            padding: 0.18rem 0.45rem; border-radius: 6px;
            border: 1px solid #cbd5e1; background: #ffffff;
            font-size: 0.7rem; font-weight: 600; color: #334155; cursor: pointer;
        }
        .pdf-var-chk-chip input { margin: 0; accent-color: #0f766e; }
        .a4-may-dual-pill {
            display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap;
            margin-top: 3px; padding: 2px 7px; border-radius: 6px;
            background: #eef2ff; border: 1px solid #c7d2fe; color: #3730a3;
            font-weight: 800; line-height: 1.25;
        }
        .a4-may-cond {
            font-weight: 700; color: #4338ca; opacity: 0.9; margin-top: 2px; line-height: 1.2;
        }
        .grayscale-mode .a4-may-dual-pill {
            background: #f1f5f9 !important; border-color: #475569 !important; color: #0f172a !important;
        }
        .grayscale-mode .a4-may-cond { color: #1e293b !important; }
    `;
    document.head.appendChild(st);
}

function obtenerEtiquetaVariantePdf(prod) {
    const custom = String(prod?.etiquetaVariante || '').trim();
    if (custom) return custom;
    return 'Variantes';
}

function obtenerClaveVariantePdf(prodId, v, idx) {
    return `${String(prodId)}::${String(v?.sku || idx)}`;
}

function obtenerPreciosVariantePdf(prod, v) {
    const c = window.pdfConfig;
    const pNormBase = Number(prod.precioNormal) || 0;
    const pMayVar = Number(v?.precioMayorista) || 0;
    const pMayBase = pMayVar > 0 ? pMayVar : (Number(prod.precioMayorista) || 0);

    if (c.precioModo === 'mayorista') {
        const val = pMayBase > 0 ? pMayBase : ((Number(v?.precio) > 0) ? Number(v.precio) : pNormBase);
        return { precioNormal: val, precioOferta: 0, tieneOferta: false, precioFinal: val, esMayorista: pMayBase > 0 };
    }

    const pNorm = (v && Number(v.precio) > 0) ? Number(v.precio) : pNormBase;
    const pOf = v ? (Number(v.precioOferta) || 0) : (Number(prod.precioOferta) || 0);
    const tieneOferta = pOf > 0 && pOf < pNorm;
    return {
        precioNormal: pNorm,
        precioOferta: pOf,
        tieneOferta,
        precioFinal: tieneOferta ? pOf : pNorm,
        esMayorista: false
    };
}

function inyectarControlesVariantesEnPanelContenidoPdf() {
    const panel = document.getElementById('pdf-panel-contenido');
    if (!panel || document.getElementById('pdf-variantes-config-box')) return;

    const box = document.createElement('div');
    box.id = 'pdf-variantes-config-box';
    box.className = 'pdf-var-box';
    box.innerHTML = `
        <div class="pdf-field" style="margin-bottom:0;">
            <label for="pdf-modo-variantes">🧩 Mostrar Variantes / Talles</label>
            <select id="pdf-modo-variantes" class="pdf-select">
                <option value="compacto">Compacto (dentro de la misma tarjeta)</option>
                <option value="expandido">Expandido (1 tarjeta por cada variante)</option>
                <option value="oculto">Ocultar variantes (solo producto padre)</option>
            </select>
        </div>
        <div id="pdf-variantes-selector-wrap" style="display:none; flex-direction:column; gap:0.4rem;">
            <label style="font-size:0.72rem; font-weight:700; color:#475569;">Elegir variantes a incluir en PDF</label>
            <div id="pdf-variantes-checklist" style="display:flex; flex-direction:column; gap:0.45rem; max-height:190px; overflow-y:auto; padding-right:2px;"></div>
        </div>
    `;

    panel.appendChild(box);

    document.getElementById('pdf-modo-variantes')?.addEventListener('change', (e) => {
        window.pdfConfig.modoVariantes = e.target.value;
        guardarConfigPdf(true);
        renderizarSelectorVariantesPdf();
        renderizarVisorPdf();
    });

    // 1. Inyectar modo "Público + Mayorista (Dual)" en el selector de precio
    const selPrecio = document.getElementById('pdf-precio-modo');
    if (selPrecio && !selPrecio.querySelector('option[value="dual"]')) {
        const optDual = document.createElement('option');
        optDual.value = 'dual';
        optDual.textContent = 'Público + Mayorista (Dual)';
        const optMay = selPrecio.querySelector('option[value="mayorista"]');
        if (optMay) optMay.insertAdjacentElement('afterend', optDual);
        else selPrecio.appendChild(optDual);
    }

    // 2. Casilla "Ocultar productos sin precio mayorista" (visible en modo Solo Mayorista)
    if (selPrecio && !document.getElementById('pdf-ocultar-sin-mayorista')) {
        const campoSel = selPrecio.closest('.pdf-field') || selPrecio.parentElement;
        const wrap = document.createElement('label');
        wrap.id = 'pdf-wrap-ocultar-sin-may';
        wrap.style.cssText = 'display:none; align-items:center; justify-content:space-between; gap:0.5rem; margin:0.45rem 0 0.6rem; padding:0.45rem 0.65rem; border-radius:9px; background:#eef2ff; border:1px solid #c7d2fe; font-size:0.74rem; font-weight:700; color:#3730a3; cursor:pointer;';
        wrap.innerHTML = `
            <span>🏷️ Ocultar productos sin precio mayorista</span>
            <input type="checkbox" id="pdf-ocultar-sin-mayorista">
        `;
        campoSel?.insertAdjacentElement('afterend', wrap);
        wrap.querySelector('#pdf-ocultar-sin-mayorista')?.addEventListener('change', (e) => {
            window.pdfConfig.ocultarSinMayorista = e.target.checked;
            guardarConfigPdf(true);
            renderizarVisorPdf();
        });
    }

    // 3. Interruptores "Mostrar Precio Mayorista" y "Mostrar condición mayorista" en pestaña Capas
    const chkUnit = document.getElementById('pdf-show-unit-price');
    if (chkUnit && !document.getElementById('pdf-show-mayorista')) {
        const rowUnit = chkUnit.closest('label, .pdf-switch-row, .pdf-check-row') || chkUnit.parentElement;
        if (rowUnit && rowUnit.parentElement) {
            const crearFilaSwitch = (idNuevo, textoNuevo, checkedInit) => {
                const clone = rowUnit.cloneNode(true);
                const inp = clone.querySelector('input[type="checkbox"]');
                if (inp) {
                    inp.id = idNuevo;
                    inp.checked = !!checkedInit;
                }
                const spanTxt = clone.querySelector('span');
                if (spanTxt) spanTxt.textContent = textoNuevo;
                else clone.childNodes.forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) n.textContent = ` ${textoNuevo}`; });
                return clone;
            };

            const rowMay = crearFilaSwitch(
                'pdf-show-mayorista',
                'Mostrar Precio Mayorista',
                window.pdfConfig.showMayorista || window.pdfConfig.precioModo === 'dual' || window.pdfConfig.precioModo === 'mayorista'
            );
            const rowCond = crearFilaSwitch(
                'pdf-show-cond-may',
                'Mostrar condición mayorista (Mín. X u.)',
                window.pdfConfig.showCondicionMayorista !== false
            );

            rowUnit.insertAdjacentElement('afterend', rowMay);
            rowMay.insertAdjacentElement('afterend', rowCond);

            rowMay.querySelector('#pdf-show-mayorista')?.addEventListener('change', (e) => {
                const activo = e.target.checked;
                window.pdfConfig.showMayorista = activo;
                const selP = document.getElementById('pdf-precio-modo');
                if (activo && window.pdfConfig.precioModo === 'publico') {
                    window.pdfConfig.precioModo = 'dual';
                    if (selP) selP.value = 'dual';
                } else if (!activo && window.pdfConfig.precioModo === 'dual') {
                    window.pdfConfig.precioModo = 'publico';
                    if (selP) selP.value = 'publico';
                }
                guardarConfigPdf(true);
                renderizarVisorPdf();
            });

            rowCond.querySelector('#pdf-show-cond-may')?.addEventListener('change', (e) => {
                window.pdfConfig.showCondicionMayorista = e.target.checked;
                guardarConfigPdf(true);
                renderizarVisorPdf();
            });
        }
    }

    // 4. Deslizador "Tamaño Precio Mayorista" y colores "Texto / Fondo Mayorista" en pestaña Textos
    const reemplazarTextoNodo = (rootEl, buscar, nuevo) => {
        const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = walker.nextNode())) {
            if (n.textContent.toLowerCase().includes(buscar.toLowerCase())) {
                n.textContent = n.textContent.replace(new RegExp(buscar, 'i'), nuevo);
                return;
            }
        }
    };

    const inpSizeStock = document.getElementById('pdf-size-stock');
    if (inpSizeStock && !document.getElementById('pdf-size-mayorista')) {
        const fieldStock = inpSizeStock.closest('.pdf-field, .pdf-range-group, .pdf-slider-field') || inpSizeStock.parentElement;
        if (fieldStock && fieldStock.parentElement) {
            const cloneSize = fieldStock.cloneNode(true);
            const rangeInp = cloneSize.querySelector('input[type="range"]');
            if (rangeInp) {
                rangeInp.id = 'pdf-size-mayorista';
                rangeInp.min = '7';
                rangeInp.max = '22';
                rangeInp.value = String(window.pdfConfig.sizeMayorista ?? 10);
            }
            const valSpan = cloneSize.querySelector('#val-size-stock');
            if (valSpan) {
                valSpan.id = 'val-size-mayorista';
                valSpan.textContent = `${window.pdfConfig.sizeMayorista ?? 10} px`;
            }
            const lbl = cloneSize.querySelector('label[for="pdf-size-stock"]');
            if (lbl) lbl.htmlFor = 'pdf-size-mayorista';
            reemplazarTextoNodo(cloneSize, 'Tamaño Stock', 'Tamaño Precio Mayorista');
            fieldStock.insertAdjacentElement('afterend', cloneSize);
        }
    }

    const inpColStock = document.getElementById('pdf-color-stock');
    const inpColStockBg = document.getElementById('pdf-color-stock-bg');
    if (inpColStock && inpColStockBg && !document.getElementById('pdf-color-mayorista')) {
        const boxStock = inpColStock.closest('label, .pdf-color-item, .pdf-color-pill, .pdf-color-field') || inpColStock.parentElement;
        const boxStockBg = inpColStockBg.closest('label, .pdf-color-item, .pdf-color-pill, .pdf-color-field') || inpColStockBg.parentElement;
        if (boxStock && boxStockBg && boxStockBg.parentElement) {
            const clonarColor = (orig, idOrig, idNuevo, txtOrig, txtNuevo, valInit) => {
                const cl = orig.cloneNode(true);
                const inp = cl.querySelector(`#${idOrig}`) || cl.querySelector('input[type="color"]');
                if (inp) {
                    inp.id = idNuevo;
                    inp.value = valInit;
                }
                if (cl.tagName === 'LABEL' && cl.htmlFor === idOrig) cl.htmlFor = idNuevo;
                const lbl = cl.querySelector(`label[for="${idOrig}"]`);
                if (lbl) lbl.htmlFor = idNuevo;
                reemplazarTextoNodo(cl, txtOrig, txtNuevo);
                return cl;
            };

            const boxMay = clonarColor(boxStock, 'pdf-color-stock', 'pdf-color-mayorista', 'Texto Stock', 'Texto Mayorista', window.pdfConfig.colorMayorista || '#3730a3');
            const boxMayBg = clonarColor(boxStockBg, 'pdf-color-stock-bg', 'pdf-color-mayorista-bg', 'Fondo Stock', 'Fondo Mayorista', window.pdfConfig.colorMayoristaBg || '#eef2ff');

            boxStockBg.insertAdjacentElement('afterend', boxMay);
            boxMay.insertAdjacentElement('afterend', boxMayBg);
        }
    }
}

function renderizarSelectorVariantesPdf() {
    const wrap = document.getElementById('pdf-variantes-selector-wrap');
    const cont = document.getElementById('pdf-variantes-checklist');
    if (!wrap || !cont) return;

    const c = window.pdfConfig;
    if (c.modoVariantes === 'oculto') {
        wrap.style.display = 'none';
        return;
    }

    const excluidasCat = (c.categoriasExcluidas || []).map(x => x.toLowerCase());
    const prodsConVar = obtenerProductosBasePdf().filter(p =>
        Array.isArray(p.variantesDetalle) &&
        p.variantesDetalle.length > 0 &&
        !excluidasCat.includes((p.categoria || 'General').toLowerCase())
    );

    if (prodsConVar.length === 0) {
        wrap.style.display = 'none';
        return;
    }

    wrap.style.display = 'flex';
    const excluidasSet = new Set(Array.isArray(c.variantesExcluidas) ? c.variantesExcluidas : []);

    cont.innerHTML = prodsConVar.map(p => {
        const chips = p.variantesDetalle.map((v, idx) => {
            const key = obtenerClaveVariantePdf(p.id, v, idx);
            const checked = v.incluirPdf !== false && !excluidasSet.has(key);
            return `
                <label class="pdf-var-chk-chip">
                    <input type="checkbox" class="pdf-var-checkbox" data-var-key="${escaparHtmlPdf(key)}" ${checked ? 'checked' : ''}>
                    <span>${escaparHtmlPdf(v.nombre)}</span>
                </label>
            `;
        }).join('');

        return `
            <div class="pdf-var-prod-item" data-var-prod-id="${escaparHtmlPdf(p.id)}">
                <div class="pdf-var-prod-head">
                    <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escaparHtmlPdf(p.nombre)}</span>
                    <div class="pdf-var-prod-actions">
                        <button type="button" class="btn-pdf-var-all" data-pid="${escaparHtmlPdf(p.id)}">Todas</button>
                        <button type="button" class="btn-pdf-var-none" data-pid="${escaparHtmlPdf(p.id)}">Ninguna</button>
                    </div>
                </div>
                <div class="pdf-var-checks">${chips}</div>
            </div>
        `;
    }).join('');

    cont.querySelectorAll('.pdf-var-checkbox').forEach(chk => {
        chk.addEventListener('change', () => {
            const key = chk.getAttribute('data-var-key');
            const set = new Set(Array.isArray(window.pdfConfig.variantesExcluidas) ? window.pdfConfig.variantesExcluidas : []);
            if (chk.checked) set.delete(key);
            else set.add(key);
            window.pdfConfig.variantesExcluidas = Array.from(set);
            guardarConfigPdf(true);
            renderizarVisorPdf();
        });
    });

    cont.querySelectorAll('.btn-pdf-var-all, .btn-pdf-var-none').forEach(btn => {
        btn.addEventListener('click', () => {
            const pid = btn.getAttribute('data-pid');
            const marcar = btn.classList.contains('btn-pdf-var-all');
            const set = new Set(Array.isArray(window.pdfConfig.variantesExcluidas) ? window.pdfConfig.variantesExcluidas : []);
            cont.querySelectorAll(`.pdf-var-prod-item[data-var-prod-id="${pid}"] .pdf-var-checkbox`).forEach(chk => {
                chk.checked = marcar;
                const key = chk.getAttribute('data-var-key');
                if (marcar) set.delete(key);
                else set.add(key);
            });
            window.pdfConfig.variantesExcluidas = Array.from(set);
            guardarConfigPdf(true);
            renderizarVisorPdf();
        });
    });
}

function inicializarDisenoPdf() {
    asegurarGoogleFontsPdf();
    asegurarEstilosVariantesPdf();
    cargarConfigPdfGuardada();
    inyectarControlesVariantesEnPanelContenidoPdf();
    reiniciarHistorialPdf();
    renderizarLogosGenericosPdf();
    sincronizarControlesDesdeConfig();
    renderizarSelectorPlantillasPdf();
    renderizarChecklistCategoriasPdf();
    renderizarSelectorVariantesPdf();
    renderizarListaOrdenCapasPdf();
    inicializarEventosDisenoPdf();
    renderizarVisorPdf();
}

function asegurarGoogleFontsPdf() {
    if (document.getElementById('cat-alogo-google-fonts-pdf')) return;
    const link = document.createElement('link');
    link.id = 'cat-alogo-google-fonts-pdf';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Lato:wght@400;700&family=Montserrat:wght@400;600;700&family=Playfair+Display:wght@500;700&family=Poppins:wght@400;600;700&family=Roboto:wght@400;500;700&display=swap';
    document.head.appendChild(link);
}

function clonarConfigPdf(cfg) {
    return JSON.parse(JSON.stringify(cfg));
}

function cargarConfigPdfGuardada() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_PDF_CONFIG) || 'null');
        if (saved && typeof saved === 'object') {
            window.pdfConfig = { ...PDF_CONFIG_BASE, ...saved };
            if (!Array.isArray(window.pdfConfig.ordenCapas)) {
                window.pdfConfig.ordenCapas = [...PDF_CONFIG_BASE.ordenCapas];
            } else {
                if (!window.pdfConfig.ordenCapas.includes('mayorista')) {
                    const idxPrecio = window.pdfConfig.ordenCapas.indexOf('precio');
                    if (idxPrecio >= 0) window.pdfConfig.ordenCapas.splice(idxPrecio + 1, 0, 'mayorista');
                    else window.pdfConfig.ordenCapas.push('mayorista');
                }
                if (window.pdfConfig.ordenCapas.length !== 6) {
                    window.pdfConfig.ordenCapas = [...PDF_CONFIG_BASE.ordenCapas];
                }
            }
            if (window.pdfConfig.precioModo === 'dual') {
                window.pdfConfig.showMayorista = true;
            }
            if (!Array.isArray(window.pdfConfig.categoriasExcluidas)) {
                window.pdfConfig.categoriasExcluidas = [];
            }
            if (!Array.isArray(window.pdfConfig.variantesExcluidas)) {
                window.pdfConfig.variantesExcluidas = [];
            }
            if (!['compacto', 'expandido', 'oculto'].includes(window.pdfConfig.modoVariantes)) {
                window.pdfConfig.modoVariantes = 'compacto';
            }
        }
    } catch (err) {
        console.warn('No se pudo leer configuración previa de PDF:', err);
    }
}

function guardarConfigPdf(registrarEnHistorial = true) {
    try {
        localStorage.setItem(STORAGE_KEY_PDF_CONFIG, JSON.stringify(window.pdfConfig));
    } catch (err) {
        console.warn('No se pudo guardar configuración de PDF:', err);
    }
    if (registrarEnHistorial) {
        programarSnapshotHistorialPdf();
    }
}

/* ==========================================================================
   LOGOS GENÉRICOS (5 ESTILOS) Y VISTA PREVIA EN VIVO
   ========================================================================== */
function renderizarLogosGenericosPdf() {
    const grid = document.getElementById('pdf-generic-logos-grid');
    if (!grid) return;

    grid.innerHTML = Object.entries(LOGOS_GENERICOS_PDF).map(([key, item]) => `
        <button type="button" class="pdf-generic-logo-btn" data-logo-key="${key}" title="Usar logo ${escaparHtmlPdf(item.nombre)}">
            <img src="${item.dataUrl}" alt="${escaparHtmlPdf(item.nombre)}">
            <span>${escaparHtmlPdf(item.nombre)}</span>
        </button>
    `).join('');

    grid.querySelectorAll('.pdf-generic-logo-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const key = btn.getAttribute('data-logo-key');
            const item = LOGOS_GENERICOS_PDF[key];
            if (!item) return;

            window.pdfConfig.logoDataUrl = item.dataUrl;
            window.pdfConfig.logoOrigen = `generic:${key}`;
            actualizarVistaPreviaLogoPdf();
            guardarConfigPdf(true);
            renderizarVisorPdf();
        });
    });
}

function actualizarVistaPreviaLogoPdf() {
    const c = window.pdfConfig;
    const imgEl = document.getElementById('pdf-logo-preview-img');
    const emptyEl = document.getElementById('pdf-logo-preview-empty');
    const statusEl = document.getElementById('pdf-logo-preview-status');
    const btnQuitar = document.getElementById('btn-pdf-quitar-logo');

    const tieneLogo = !!c.logoDataUrl;
    if (imgEl) {
        imgEl.style.display = tieneLogo ? 'block' : 'none';
        imgEl.src = tieneLogo ? c.logoDataUrl : '';
    }
    if (emptyEl) emptyEl.style.display = tieneLogo ? 'none' : 'inline';
    if (btnQuitar) btnQuitar.style.display = tieneLogo ? 'inline-flex' : 'none';

    if (statusEl) {
        if (!tieneLogo) {
            statusEl.textContent = 'Sin logo (ícono por defecto)';
        } else if (String(c.logoOrigen || '').startsWith('generic:')) {
            const k = c.logoOrigen.slice(8);
            const nom = LOGOS_GENERICOS_PDF[k]?.nombre || 'Genérico';
            statusEl.textContent = `Logo genérico: ${nom}`;
        } else {
            statusEl.textContent = 'Logo personalizado (Galería)';
        }
    }

    document.querySelectorAll('#pdf-generic-logos-grid .pdf-generic-logo-btn').forEach(btn => {
        const key = btn.getAttribute('data-logo-key');
        const activo = tieneLogo && c.logoOrigen === `generic:${key}`;
        btn.classList.toggle('active', activo);
    });
}

/* ==========================================================================
   HISTORIAL DESHACER / REHACER (UNDO / REDO)
   ========================================================================== */
function reiniciarHistorialPdf() {
    window.pdfHistory.stack = [clonarConfigPdf(window.pdfConfig)];
    window.pdfHistory.index = 0;
    actualizarBotonesHistorialPdf();
}

function programarSnapshotHistorialPdf() {
    clearTimeout(window.pdfHistory.timer);
    window.pdfHistory.timer = setTimeout(() => {
        const actualStr = JSON.stringify(window.pdfConfig);
        const ultimoStr = JSON.stringify(window.pdfHistory.stack[window.pdfHistory.index]);
        if (actualStr === ultimoStr) return;

        window.pdfHistory.stack = window.pdfHistory.stack.slice(0, window.pdfHistory.index + 1);
        window.pdfHistory.stack.push(clonarConfigPdf(window.pdfConfig));
        if (window.pdfHistory.stack.length > 35) {
            window.pdfHistory.stack.shift();
        }
        window.pdfHistory.index = window.pdfHistory.stack.length - 1;
        actualizarBotonesHistorialPdf();
    }, 300);
}

function deshacerCambioPdf() {
    if (window.pdfHistory.index <= 0) return;
    window.pdfHistory.index--;
    window.pdfConfig = clonarConfigPdf(window.pdfHistory.stack[window.pdfHistory.index]);
    guardarConfigPdf(false);
    sincronizarControlesDesdeConfig();
    renderizarChecklistCategoriasPdf();
    renderizarSelectorVariantesPdf();
    renderizarListaOrdenCapasPdf();
    renderizarVisorPdf();
    actualizarBotonesHistorialPdf();
}

function rehacerCambioPdf() {
    if (window.pdfHistory.index >= window.pdfHistory.stack.length - 1) return;
    window.pdfHistory.index++;
    window.pdfConfig = clonarConfigPdf(window.pdfHistory.stack[window.pdfHistory.index]);
    guardarConfigPdf(false);
    sincronizarControlesDesdeConfig();
    renderizarChecklistCategoriasPdf();
    renderizarSelectorVariantesPdf();
    renderizarListaOrdenCapasPdf();
    renderizarVisorPdf();
    actualizarBotonesHistorialPdf();
}

function actualizarBotonesHistorialPdf() {
    const btnUndo = document.getElementById('btn-pdf-undo');
    const btnRedo = document.getElementById('btn-pdf-redo');
    if (btnUndo) btnUndo.disabled = window.pdfHistory.index <= 0;
    if (btnRedo) btnRedo.disabled = window.pdfHistory.index >= window.pdfHistory.stack.length - 1;
}

/* ==========================================================================
   PLANTILLAS PROPIAS Y PREDEFINIDAS
   ========================================================================== */
function obtenerPlantillasUsuarioPdf() {
    try {
        const arr = JSON.parse(localStorage.getItem(STORAGE_KEY_PDF_PLANTILLAS) || '[]');
        return Array.isArray(arr) ? arr : [];
    } catch {
        return [];
    }
}

function guardarPlantillasUsuarioPdf(lista) {
    localStorage.setItem(STORAGE_KEY_PDF_PLANTILLAS, JSON.stringify(lista));
}

function renderizarSelectorPlantillasPdf(valorSeleccionado = null) {
    const sel = document.getElementById('pdf-select-plantilla');
    const btnDel = document.getElementById('btn-pdf-borrar-plantilla');
    if (!sel) return;

    const prev = valorSeleccionado || sel.value || 'preset:comercial';
    const propias = obtenerPlantillasUsuarioPdf();

    let html = `<optgroup label="Plantillas del Sistema">`;
    Object.entries(PLANTILLAS_PREDEFINIDAS_PDF).forEach(([key, tpl]) => {
        html += `<option value="preset:${key}">${escaparHtmlPdf(tpl.nombre)}</option>`;
    });
    html += `</optgroup>`;

    if (propias.length > 0) {
        html += `<optgroup label="Mis Plantillas Guardadas">`;
        propias.forEach(tpl => {
            html += `<option value="user:${tpl.id}">⭐ ${escaparHtmlPdf(tpl.nombre)}</option>`;
        });
        html += `</optgroup>`;
    }

    sel.innerHTML = html;
    if (Array.from(sel.options).some(o => o.value === prev)) {
        sel.value = prev;
    }

    if (btnDel) {
        btnDel.style.display = sel.value.startsWith('user:') ? 'inline-flex' : 'none';
    }
}

function aplicarPlantillaSeleccionadaPdf(valor) {
    const btnDel = document.getElementById('btn-pdf-borrar-plantilla');
    if (btnDel) btnDel.style.display = valor.startsWith('user:') ? 'inline-flex' : 'none';

    if (valor.startsWith('preset:')) {
        const key = valor.slice(7);
        const preset = PLANTILLAS_PREDEFINIDAS_PDF[key];
        if (!preset) return;
        window.pdfConfig = { ...window.pdfConfig, ...preset.cambios };
    } else if (valor.startsWith('user:')) {
        const id = valor.slice(5);
        const tpl = obtenerPlantillasUsuarioPdf().find(t => String(t.id) === String(id));
        if (!tpl) return;
        window.pdfConfig = { ...PDF_CONFIG_BASE, ...clonarConfigPdf(tpl.config) };
    }

    guardarConfigPdf(true);
    sincronizarControlesDesdeConfig();
    renderizarChecklistCategoriasPdf();
    renderizarSelectorVariantesPdf();
    renderizarListaOrdenCapasPdf();
    renderizarVisorPdf();
}

function guardarComoPlantillaPropiaPdf() {
    const nombre = prompt('Nombre para tu nueva plantilla de catálogo PDF:', 'Mi Plantilla Comercial');
    if (!nombre || !nombre.trim()) return;

    const propias = obtenerPlantillasUsuarioPdf();
    const nueva = {
        id: Date.now(),
        nombre: nombre.trim(),
        config: clonarConfigPdf(window.pdfConfig)
    };
    propias.unshift(nueva);
    guardarPlantillasUsuarioPdf(propias);
    renderizarSelectorPlantillasPdf(`user:${nueva.id}`);
    alert(`✅ Plantilla "${nueva.nombre}" guardada en tu Bóveda Local.`);
}

function eliminarPlantillaPropiaPdf() {
    const sel = document.getElementById('pdf-select-plantilla');
    if (!sel || !sel.value.startsWith('user:')) return;

    const id = sel.value.slice(5);
    const propias = obtenerPlantillasUsuarioPdf();
    const actual = propias.find(t => String(t.id) === String(id));
    if (!actual) return;

    if (!confirm(`¿Eliminar tu plantilla guardada "${actual.nombre}"?`)) return;

    const restantes = propias.filter(t => String(t.id) !== String(id));
    guardarPlantillasUsuarioPdf(restantes);
    renderizarSelectorPlantillasPdf('preset:comercial');
}

/* ==========================================================================
   PRODUCTOS, FILTRADO POR VARIANTES Y ORDENAMIENTO
   ========================================================================== */
function obtenerProductosBasePdf() {
    const productos = Array.isArray(window.bovedaProductos)
        ? window.bovedaProductos
        : JSON.parse(localStorage.getItem('cat_alogo_productos_v1') || '[]');

    return productos.filter(p => p.incluirPdf !== false);
}

function obtenerPrecioEfectivoPdf(prod) {
    const c = window.pdfConfig;
    if (Array.isArray(prod._variantesVisiblesPdf) && prod._variantesVisiblesPdf.length > 0 && c.precioModo !== 'mayorista') {
        const precios = prod._variantesVisiblesPdf.map(v => obtenerPreciosVariantePdf(prod, v).precioFinal);
        return Math.min(...precios);
    }
    if (c.precioModo === 'mayorista') {
        const may = Number(prod.precioMayorista) || 0;
        return may > 0 ? may : (Number(prod.precioNormal) || 0);
    }
    const tieneOferta = Number(prod.precioOferta) > 0 && Number(prod.precioOferta) < Number(prod.precioNormal);
    return tieneOferta ? Number(prod.precioOferta) : (Number(prod.precioNormal) || 0);
}

function obtenerProductosFiltradosYOrdenadosPdf() {
    const c = window.pdfConfig;
    let base = [...obtenerProductosBasePdf()];

    if (c.categoriasExcluidas.length > 0) {
        const excluidas = c.categoriasExcluidas.map(x => x.toLowerCase());
        base = base.filter(p => !excluidas.includes((p.categoria || 'General').toLowerCase()));
    }

    const excluidasVarSet = new Set(Array.isArray(c.variantesExcluidas) ? c.variantesExcluidas : []);
    const modoVar = c.modoVariantes || 'compacto';
    const lista = [];

    base.forEach(p => {
        const tieneVariantes = Array.isArray(p.variantesDetalle) && p.variantesDetalle.length > 0;

        if (!tieneVariantes || modoVar === 'oculto') {
            if (c.ocultarSinStock && (Number(p.stock) || 0) <= 0) return;
            if (c.soloOfertas && !(Number(p.precioOferta) > 0 && Number(p.precioOferta) < Number(p.precioNormal))) return;
            if (c.precioModo === 'mayorista' && c.ocultarSinMayorista && !(Number(p.precioMayorista) > 0)) return;
            lista.push(p);
            return;
        }

        // Filtrar variantes según selección manual, stock 0 y ofertas
        const variantesActivas = [];
        p.variantesDetalle.forEach((v, idx) => {
            if (!v || !String(v.nombre || '').trim()) return;
            const key = obtenerClaveVariantePdf(p.id, v, idx);
            if (v.incluirPdf === false || excluidasVarSet.has(key)) return;
            if (c.ocultarSinStock && (Number(v.stock) || 0) <= 0) return;
            const pr = obtenerPreciosVariantePdf(p, v);
            if (c.soloOfertas && !pr.tieneOferta) return;
            if (c.precioModo === 'mayorista' && c.ocultarSinMayorista && !pr.esMayorista) return;
            variantesActivas.push({ ...v, _varIdxOriginal: idx });
        });

        if (variantesActivas.length === 0) return;

        const etiquetaVar = obtenerEtiquetaVariantePdf(p);

        if (modoVar === 'expandido') {
            variantesActivas.forEach(v => {
                const pr = obtenerPreciosVariantePdf(p, v);
                const imgVar = (typeof v.imagen_url === 'string' && v.imagen_url.trim()) ? v.imagen_url.trim() : '';
                const imagenesExp = imgVar
                    ? [imgVar, ...(Array.isArray(p.imagenes) ? p.imagenes : [])]
                    : (Array.isArray(p.imagenes) ? p.imagenes : []);

                lista.push({
                    ...p,
                    id: `${p.id}::${v.sku || v._varIdxOriginal}`,
                    nombre: `${p.nombre} — ${v.nombre}`,
                    sku: v.sku || p.sku,
                    precioNormal: pr.precioNormal,
                    precioOferta: pr.precioOferta,
                    precioMayorista: Number(v.precioMayorista) > 0 ? Number(v.precioMayorista) : (Number(p.precioMayorista) || 0),
                    stock: Math.max(0, Number(v.stock) || 0),
                    imagenes: imagenesExp,
                    variantesDetalle: [],
                    _esTarjetaVariante: true,
                    _varNombre: v.nombre,
                    _varColor: v.color || '',
                    _etiquetaVar: etiquetaVar
                });
            });
        } else {
            // Modo compacto: 1 tarjeta con las variantes filtradas adjuntas
            const stockSuma = Math.round(variantesActivas.reduce((acc, v) => acc + (Number(v.stock) || 0), 0) * 1000) / 1000;
            lista.push({
                ...p,
                stock: stockSuma,
                _variantesVisiblesPdf: variantesActivas,
                _etiquetaVar: etiquetaVar
            });
        }
    });

    lista.sort((a, b) => {
        const nomA = String(a.nombre || '');
        const nomB = String(b.nombre || '');
        const catA = String(a.categoria || 'General');
        const catB = String(b.categoria || 'General');

        switch (c.orden) {
            case 'nombre-asc':
                return nomA.localeCompare(nomB, 'es', { sensitivity: 'base' });
            case 'precio-asc':
                return obtenerPrecioEfectivoPdf(a) - obtenerPrecioEfectivoPdf(b);
            case 'precio-desc':
                return obtenerPrecioEfectivoPdf(b) - obtenerPrecioEfectivoPdf(a);
            case 'recientes':
                return (Number(String(b.id).split('::')[0]) || 0) - (Number(String(a.id).split('::')[0]) || 0);
            case 'categoria':
            default: {
                const cmp = catA.localeCompare(catB, 'es', { sensitivity: 'base' });
                return cmp !== 0 ? cmp : nomA.localeCompare(nomB, 'es', { sensitivity: 'base' });
            }
        }
    });

    return lista;
}

function renderizarChecklistCategoriasPdf() {
    const cont = document.getElementById('pdf-cats-checklist');
    if (!cont) return;

    const base = obtenerProductosBasePdf();
    const conteo = {};

    base.forEach(p => {
        const cat = (p.categoria || 'General').trim() || 'General';
        conteo[cat] = (conteo[cat] || 0) + 1;
    });

    const categorias = Object.keys(conteo).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

    if (categorias.length === 0) {
        cont.innerHTML = `<div style="font-size:0.75rem; color:#64748b; padding:0.35rem;">No hay productos habilitados para PDF.</div>`;
        return;
    }

    const excluidasLower = window.pdfConfig.categoriasExcluidas.map(x => x.toLowerCase());

    cont.innerHTML = categorias.map(cat => {
        const checked = !excluidasLower.includes(cat.toLowerCase());
        return `
            <div class="pdf-cat-check-item">
                <label>
                    <input type="checkbox" class="pdf-cat-checkbox" value="${escaparHtmlPdf(cat)}" ${checked ? 'checked' : ''}>
                    <span>${escaparHtmlPdf(cat)}</span>
                </label>
                <span class="pdf-badge-soft">${conteo[cat]}</span>
            </div>
        `;
    }).join('');

    cont.querySelectorAll('.pdf-cat-checkbox').forEach(chk => {
        chk.addEventListener('change', actualizarCategoriasExcluidasDesdeUI);
    });
}

function actualizarCategoriasExcluidasDesdeUI() {
    const excluidas = [];
    document.querySelectorAll('#pdf-cats-checklist .pdf-cat-checkbox').forEach(chk => {
        if (!chk.checked) excluidas.push(chk.value);
    });
    window.pdfConfig.categoriasExcluidas = excluidas;
    guardarConfigPdf(true);
    renderizarSelectorVariantesPdf();
    renderizarVisorPdf();
}

function renderizarListaOrdenCapasPdf() {
    const cont = document.getElementById('pdf-layers-order-list');
    if (!cont) return;

    const orden = window.pdfConfig.ordenCapas;
    cont.innerHTML = orden.map((key, idx) => `
        <div class="pdf-layer-item">
            <span>${ETIQUETAS_CAPAS_PDF[key] || key}</span>
            <div class="pdf-layer-btns">
                <button type="button" class="pdf-layer-move" data-idx="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Subir">▲</button>
                <button type="button" class="pdf-layer-move" data-idx="${idx}" data-dir="1" ${idx === orden.length - 1 ? 'disabled' : ''} title="Bajar">▼</button>
            </div>
        </div>
    `).join('');

    cont.querySelectorAll('.pdf-layer-move').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.getAttribute('data-idx'), 10);
            const dir = parseInt(btn.getAttribute('data-dir'), 10);
            const destino = idx + dir;
            if (destino < 0 || destino >= window.pdfConfig.ordenCapas.length) return;

            const copia = [...window.pdfConfig.ordenCapas];
            const temp = copia[idx];
            copia[idx] = copia[destino];
            copia[destino] = temp;

            window.pdfConfig.ordenCapas = copia;
            guardarConfigPdf(true);
            renderizarListaOrdenCapasPdf();
            renderizarVisorPdf();
        });
    });
}

/* ==========================================================================
   SINCRONIZACIÓN DE CONTROLES Y FONDOS AVANZADOS
   ========================================================================== */
function sincronizarControlesDesdeConfig() {
    const c = window.pdfConfig;

    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };

    // Contenido
    setVal('pdf-precio-modo', c.precioModo);
    setVal('pdf-orden-productos', c.orden);
    setVal('pdf-modo-variantes', c.modoVariantes || 'compacto');
    setChk('pdf-ocultar-sinstock', c.ocultarSinStock);
    setChk('pdf-solo-ofertas', c.soloOfertas);
    setChk('pdf-show-cat-headers', c.showCatHeaders);
    setChk('pdf-ocultar-sin-mayorista', c.ocultarSinMayorista);
    const wrapSinMay = document.getElementById('pdf-wrap-ocultar-sin-may');
    if (wrapSinMay) wrapSinMay.style.display = c.precioModo === 'mayorista' ? 'flex' : 'none';

    // Layout e Imagen
    setVal('pdf-range-margen', c.margenMm);
    setVal('pdf-range-gap', c.gapPx);
    setVal('pdf-range-img-height', c.imgHeightPx);
    setVal('pdf-range-img-width', c.imgWidthPct);
    setVal('pdf-range-radius', c.radiusPx);
    setVal('pdf-range-img-radius', c.imgRadiusPx);
    setVal('pdf-color-img-bg', c.colorImgBg);
    setTxt('val-pdf-margen', `${c.margenMm} mm`);
    setTxt('val-pdf-gap', `${c.gapPx} px`);
    setTxt('val-pdf-img-height', `${c.imgHeightPx} px`);
    setTxt('val-pdf-img-width', `${c.imgWidthPct}%`);
    setTxt('val-pdf-radius', `${c.radiusPx} px`);
    setTxt('val-pdf-img-radius', `${c.imgRadiusPx} px`);

    const fieldImgWidth = document.getElementById('pdf-field-img-width');
    if (fieldImgWidth) {
        fieldImgWidth.style.display = (c.imgAlign === 'left' || c.imgAlign === 'right') ? 'block' : 'none';
    }

    // Tipografía y Textos
    setVal('pdf-font-family', c.fontFamily);
    setVal('pdf-size-titulo', c.sizeTitulo);
    setVal('pdf-size-precio', c.sizePrecio);
    setVal('pdf-size-desc', c.sizeDesc);
    setVal('pdf-size-sku', c.sizeSku);
    setVal('pdf-size-stock', c.sizeStock);
    setVal('pdf-size-mayorista', c.sizeMayorista ?? 10);
    setTxt('val-size-titulo', `${c.sizeTitulo} px`);
    setTxt('val-size-precio', `${c.sizePrecio} px`);
    setTxt('val-size-desc', `${c.sizeDesc} px`);
    setTxt('val-size-sku', `${c.sizeSku} px`);
    setTxt('val-size-stock', `${c.sizeStock} px`);
    setTxt('val-size-mayorista', `${c.sizeMayorista ?? 10} px`);
    setVal('pdf-color-titulo', c.colorTitulo);
    setVal('pdf-color-precio', c.colorPrecio);
    setVal('pdf-color-desc', c.colorDesc);
    setVal('pdf-color-sku', c.colorSku);
    setVal('pdf-color-stock', c.colorStock);
    setVal('pdf-color-stock-bg', c.colorStockBg);
    setVal('pdf-color-mayorista', c.colorMayorista || '#3730a3');
    setVal('pdf-color-mayorista-bg', c.colorMayoristaBg || '#eef2ff');

    // Estilo, Fondos Avanzados y B&N
    setChk('pdf-modo-grises', c.modoGrises);
    setVal('pdf-color-acento', c.colorAcento);
    setVal('pdf-color-hoja', c.colorHoja);
    setVal('pdf-hoja-bg-tipo', c.hojaBgTipo || 'solid');
    setVal('pdf-color-hoja-2', c.colorHoja2 || '#e2e8f0');
    setVal('pdf-hoja-grad-dir', c.hojaGradDir || '180deg');
    setVal('pdf-hoja-bg-opacity', c.hojaBgOpacity ?? 40);
    setTxt('val-pdf-hoja-bg-opacity', `${c.hojaBgOpacity ?? 40}%`);

    setVal('pdf-color-card', c.colorCard);
    setVal('pdf-card-bg-tipo', c.cardBgTipo || 'solid');
    setVal('pdf-color-card-2', c.colorCard2 || '#f1f5f9');
    setVal('pdf-card-grad-dir', c.cardGradDir || '180deg');
    setVal('pdf-card-bg-opacity', c.cardBgOpacity ?? 40);
    setTxt('val-pdf-card-bg-opacity', `${c.cardBgOpacity ?? 40}%`);

    setVal('pdf-color-borde', c.colorBorde);
    setVal('pdf-border-width', c.borderWidth);
    setTxt('val-pdf-border-width', `${c.borderWidth} px`);

    actualizarVisibilidadControlesFondoPdf();

    document.querySelectorAll('#pdf-border-style-group .border-style-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-val') === c.borderStyle);
    });

    // Capas y Cabecera/Pie
    setChk('pdf-show-sku', c.showSku);
    setChk('pdf-show-desc', c.showDesc);
    setChk('pdf-show-stock', c.showStock);
    setChk('pdf-show-oferta', c.showOferta);
    setChk('pdf-show-unit-price', c.showUnitPrice);
    setChk('pdf-show-mayorista', c.showMayorista || c.precioModo === 'dual' || c.precioModo === 'mayorista');
    setChk('pdf-show-cond-may', c.showCondicionMayorista !== false);
    setVal('pdf-header-nombre', c.headerNombre);
    setVal('pdf-header-sub', c.headerSub);
    setVal('pdf-header-contacto', c.headerContacto);
    setVal('pdf-header-validez', c.headerValidez);
    setVal('pdf-footer-texto', c.footerTexto);

    // Fechas, Portada y Hoja de Cierre
    setVal('pdf-fecha-creacion', c.fechaCreacion || '');
    setVal('pdf-fecha-validez', c.fechaValidez || '');

    setChk('pdf-incluir-portada', c.incluirPortada);
    setVal('pdf-portada-estilo', c.portadaEstilo);
    setVal('pdf-color-portada-titulo', c.colorPortadaTitulo || '#0f172a');
    setVal('pdf-color-portada-texto', c.colorPortadaTexto || '#475569');
    setVal('pdf-portada-titulo', c.portadaTitulo);
    setVal('pdf-portada-sub', c.portadaSub);
    setVal('pdf-portada-eslogan', c.portadaEslogan || '');
    setVal('pdf-portada-badge', c.portadaBadge || '');
    setChk('pdf-portada-show-badge', c.portadaShowBadge);
    setChk('pdf-portada-show-fechas', c.portadaShowFechas !== false);
    setChk('pdf-portada-show-eslogan', c.portadaShowEslogan !== false);
    setChk('pdf-portada-show-meta', c.portadaShowMeta !== false);
    setVal('pdf-portada-logo-size', c.portadaLogoSize ?? 110);
    setTxt('val-pdf-portada-logo', `${c.portadaLogoSize ?? 110} px`);
    setVal('pdf-portada-title-size', c.portadaTitleSize ?? 46);
    setTxt('val-pdf-portada-title', `${c.portadaTitleSize ?? 46} px`);
    setVal('pdf-portada-bg-tipo', c.portadaBgTipo || 'inherit');
    setVal('pdf-portada-bg-c1', c.portadaBgColor1 || '#0f172a');
    setVal('pdf-portada-bg-c2', c.portadaBgColor2 || '#0f766e');
    setVal('pdf-portada-bg-dir', c.portadaBgGradDir || '135deg');
    setVal('pdf-portada-bg-overlay', c.portadaBgOverlay ?? 45);
    setTxt('val-pdf-portada-overlay', `${c.portadaBgOverlay ?? 45}%`);

    document.querySelectorAll('#pdf-portada-align-group .seg-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-val') === (c.portadaAlign || 'auto'));
    });
    document.querySelectorAll('#pdf-portada-valign-group .seg-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-val') === (c.portadaValign || 'center'));
    });

    document.querySelectorAll('#pdf-portada-logo-modo-group .seg-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-val') === (c.portadaLogoModo || 'marco'));
    });

    setChk('pdf-incluir-cierre', c.incluirCierre);
    setVal('pdf-cierre-estilo', c.cierreEstilo || 'tarjeta');
    setVal('pdf-cierre-bg-tipo', c.cierreBgTipo || 'inherit');
    setVal('pdf-cierre-bg-c1', c.cierreBgColor1 || '#0f172a');
    setVal('pdf-cierre-bg-c2', c.cierreBgColor2 || '#0f766e');
    setVal('pdf-cierre-bg-dir', c.cierreBgGradDir || '135deg');
    setVal('pdf-cierre-bg-overlay', c.cierreBgOverlay ?? 40);
    setTxt('val-pdf-cierre-overlay', `${c.cierreBgOverlay ?? 40}%`);
    setVal('pdf-cierre-logo-size', c.cierreLogoSize ?? 85);
    setTxt('val-pdf-cierre-logo', `${c.cierreLogoSize ?? 85} px`);
    setVal('pdf-color-cierre-titulo', c.colorCierreTitulo || '#0f172a');
    setVal('pdf-color-cierre-texto', c.colorCierreTexto || '#475569');
    setVal('pdf-color-cierre-card', c.colorCierreCard || '#ffffff');
    setVal('pdf-color-cierre-borde', c.colorCierreBorde || '#e2e8f0');
    setVal('pdf-cierre-titulo', c.cierreTitulo);
    setVal('pdf-cierre-mensaje', c.cierreMensaje);
    setVal('pdf-cierre-pagos', c.cierrePagos || '');
    setVal('pdf-cierre-envios', c.cierreEnvios || '');
    setVal('pdf-cierre-horarios', c.cierreHorarios || '');
    setVal('pdf-cierre-mayorista', c.cierreMayorista || '');
    setVal('pdf-cierre-redes', c.cierreRedes);
    setChk('pdf-cierre-show-cta', c.cierreShowCta !== false);
    setVal('pdf-cierre-cta-texto', c.cierreCtaTexto || '💬 Hacé tu pedido directo por WhatsApp');
    setChk('pdf-cierre-qr-wa', c.cierreQrWa);
    setVal('pdf-cierre-qr-wa-num', c.cierreQrWaNum || '');
    setChk('pdf-cierre-qr-web', c.cierreQrWeb);
    setVal('pdf-cierre-qr-web-url', c.cierreQrWebUrl || '');
    setChk('pdf-cierre-qr-pago', c.cierreQrPago);

    actualizarVistaPreviaLogoPdf();

    document.querySelectorAll('#pdf-orientacion-group .seg-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-val') === c.orientacion);
    });
    document.querySelectorAll('#pdf-columnas-group .seg-btn').forEach(b => {
        b.classList.toggle('active', parseInt(b.getAttribute('data-val'), 10) === c.columnas);
    });
    document.querySelectorAll('#pdf-aspecto-group .seg-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-val') === c.aspectoFoto);
    });
    document.querySelectorAll('#pdf-img-align-group .seg-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-val') === c.imgAlign);
    });
    document.querySelectorAll('#pdf-text-align-group .seg-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-val') === c.textAlign);
    });
    document.querySelectorAll('#pdf-escala-group .seg-btn').forEach(b => {
        b.classList.toggle('active', parseInt(b.getAttribute('data-val'), 10) === Number(c.escalaGlobal || 100));
    });
}

function actualizarVisibilidadControlesFondoPdf() {
    const c = window.pdfConfig;
    const toggle = (id, show) => {
        const el = document.getElementById(id);
        if (el) el.style.display = show ? '' : 'none';
    };

    const hTipo = c.hojaBgTipo || 'solid';
    toggle('pdf-hoja-grad-c2-wrap', hTipo === 'gradient');
    toggle('pdf-hoja-grad-dir-wrap', hTipo === 'gradient');
    toggle('pdf-hoja-img-controls', hTipo === 'image');
    toggle('btn-pdf-quitar-hoja-bg', !!c.hojaBgImg);

    const cTipo = c.cardBgTipo || 'solid';
    toggle('pdf-card-grad-c2-wrap', cTipo === 'gradient');
    toggle('pdf-card-grad-dir-wrap', cTipo === 'gradient');
    toggle('pdf-card-img-controls', cTipo === 'image');
    toggle('btn-pdf-quitar-card-bg', !!c.cardBgImg);

    const pTipo = c.portadaBgTipo || 'inherit';
    toggle('pdf-portada-bg-colors-wrap', pTipo === 'solid' || pTipo === 'gradient');
    toggle('pdf-portada-bg-c2-wrap', pTipo === 'gradient');
    toggle('pdf-portada-bg-dir-wrap', pTipo === 'gradient');
    toggle('pdf-portada-bg-img-wrap', pTipo === 'image');
    toggle('btn-pdf-quitar-portada-bg', !!c.portadaBgImg);

    const ciTipo = c.cierreBgTipo || 'inherit';
    toggle('pdf-cierre-bg-colors-wrap', ciTipo === 'solid' || ciTipo === 'gradient');
    toggle('pdf-cierre-bg-c2-wrap', ciTipo === 'gradient');
    toggle('pdf-cierre-bg-dir-wrap', ciTipo === 'gradient');
    toggle('pdf-cierre-bg-img-wrap', ciTipo === 'image');
    toggle('btn-pdf-quitar-cierre-bg', !!c.cierreBgImg);

    toggle('pdf-cierre-qr-wa-wrap', !!c.cierreQrWa);
    toggle('pdf-cierre-qr-web-wrap', !!c.cierreQrWeb);
}

function comprimirFondoImagenPdf(file, maxLado = 1000, calidad = 0.8) {
    return new Promise((resolve, reject) => {
        const urlObj = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(urlObj);
            const esc = Math.min(1, maxLado / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * esc));
            canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * esc));
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            let out = '';
            try { out = canvas.toDataURL('image/webp', calidad); } catch (_) {}
            if (!out || !out.startsWith('data:image/webp')) {
                out = canvas.toDataURL('image/jpeg', calidad);
            }
            resolve(out);
        };
        img.onerror = () => {
            URL.revokeObjectURL(urlObj);
            reject(new Error('No se pudo cargar la imagen de fondo'));
        };
        img.src = urlObj;
    });
}

function obtenerEstiloFondoHojaPdf() {
    const c = window.pdfConfig;
    if (c.hojaBgTipo === 'gradient') {
        return `background: linear-gradient(${c.hojaGradDir || '180deg'}, ${c.colorHoja}, ${c.colorHoja2 || '#e2e8f0'});`;
    }
    return `background: ${c.colorHoja};`;
}

function obtenerCapaImagenFondoHojaPdf() {
    const c = window.pdfConfig;
    if (c.hojaBgTipo !== 'image' || !c.hojaBgImg) return '';
    const op = Math.max(0.05, Math.min(1, (Number(c.hojaBgOpacity ?? 40)) / 100));
    return `<div class="a4-bg-layer" style="opacity: ${op};"><img src="${c.hojaBgImg}" alt="Fondo Hoja" style="object-fit: cover; object-position: center center;"></div>`;
}

function obtenerEstiloFondoTarjetaPdf() {
    const c = window.pdfConfig;
    if (c.cardBgTipo === 'gradient') {
        return `background: linear-gradient(${c.cardGradDir || '180deg'}, ${c.colorCard}, ${c.colorCard2 || '#f1f5f9'});`;
    }
    return `background: ${c.colorCard};`;
}

function obtenerCapaImagenFondoTarjetaPdf() {
    const c = window.pdfConfig;
    if (c.cardBgTipo !== 'image' || !c.cardBgImg) return '';
    const op = Math.max(0.05, Math.min(1, (Number(c.cardBgOpacity ?? 40)) / 100));
    return `<div class="a4-bg-layer" style="opacity: ${op};"><img src="${c.cardBgImg}" alt="Fondo Tarjeta" style="object-fit: cover; object-position: center center;"></div>`;
}

function obtenerTextoFechasCabeceraPdf() {
    const c = window.pdfConfig;
    const fIni = formatearFechaVisiblePdf(c.fechaCreacion);
    const fFin = formatearFechaVisiblePdf(c.fechaValidez);
    if (fIni && fFin) return `Vigencia: ${fIni} al ${fFin}`;
    if (fFin) return `Válido hasta: ${fFin}`;
    if (fIni) return `Elaborado: ${fIni}`;
    return 'Catálogo Digital';
}

function inicializarEventosDisenoPdf() {
    document.querySelectorAll('#pdf-tabs-nav .pdf-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#pdf-tabs-nav .pdf-tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.pdf-tab-panel').forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(`pdf-panel-${btn.getAttribute('data-pdf-tab')}`)?.classList.add('active');
        });
    });

    document.getElementById('pdf-select-plantilla')?.addEventListener('change', (e) => {
        aplicarPlantillaSeleccionadaPdf(e.target.value);
    });
    document.getElementById('btn-pdf-guardar-plantilla')?.addEventListener('click', guardarComoPlantillaPropiaPdf);
    document.getElementById('btn-pdf-borrar-plantilla')?.addEventListener('click', eliminarPlantillaPropiaPdf);
    document.getElementById('btn-pdf-undo')?.addEventListener('click', deshacerCambioPdf);
    document.getElementById('btn-pdf-redo')?.addEventListener('click', rehacerCambioPdf);

    if (!pdfShortcutsRegistrados) {
        document.addEventListener('keydown', (e) => {
            if (!document.getElementById('pdf-studio-root')) return;
            const tag = (document.activeElement?.tagName || '').toLowerCase();
            if (tag === 'input' || tag === 'textarea') return;

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
                e.preventDefault();
                deshacerCambioPdf();
            } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
                e.preventDefault();
                rehacerCambioPdf();
            }
        });
        pdfShortcutsRegistrados = true;
    }

    document.getElementById('btn-pdf-page-prev')?.addEventListener('click', () => {
        if (window.pdfViewerState.paginaActual > 1) {
            window.pdfViewerState.paginaActual = Math.max(1, window.pdfViewerState.paginaActual - window.pdfViewerState.hojasVisibles);
            renderizarVisorPdf();
        }
    });
    document.getElementById('btn-pdf-page-next')?.addEventListener('click', () => {
        if (window.pdfViewerState.paginaActual + window.pdfViewerState.hojasVisibles <= window.pdfViewerState.totalPaginas) {
            window.pdfViewerState.paginaActual += window.pdfViewerState.hojasVisibles;
            renderizarVisorPdf();
        }
    });

    document.querySelectorAll('.pdf-view-mode .view-mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.pdf-view-mode .view-mode-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            window.pdfViewerState.hojasVisibles = parseInt(btn.getAttribute('data-spread'), 10) || 1;
            if (window.pdfViewerState.hojasVisibles === 2 && window.pdfViewerState.zoom > 55) {
                window.pdfViewerState.zoom = 50;
            }
            renderizarVisorPdf();
        });
    });

    document.getElementById('btn-pdf-zoom-out')?.addEventListener('click', () => {
        window.pdfViewerState.zoom = Math.max(35, window.pdfViewerState.zoom - 10);
        aplicarZoomVisorPdf();
    });
    document.getElementById('btn-pdf-zoom-in')?.addEventListener('click', () => {
        window.pdfViewerState.zoom = Math.min(130, window.pdfViewerState.zoom + 10);
        aplicarZoomVisorPdf();
    });
    document.getElementById('btn-pdf-zoom-fit')?.addEventListener('click', ajustarZoomAutomaticoPdf);

    const btnFullscreen = document.getElementById('btn-pdf-fullscreen');
    const rootEl = document.getElementById('pdf-studio-root');
    if (btnFullscreen && rootEl) {
        btnFullscreen.addEventListener('click', () => {
            const activo = rootEl.classList.toggle('is-fullscreen');
            btnFullscreen.textContent = activo ? '✕ Salir Pantalla Completa' : '⛶ Pantalla Completa';
            setTimeout(ajustarZoomAutomaticoPdf, 60);
        });
    }

    const enlazarSelect = (id, prop) => {
        document.getElementById(id)?.addEventListener('change', (e) => {
            window.pdfConfig[prop] = e.target.value;
            guardarConfigPdf(true);
            renderizarVisorPdf();
        });
    };
    const enlazarCheckbox = (id, prop) => {
        document.getElementById(id)?.addEventListener('change', (e) => {
            window.pdfConfig[prop] = e.target.checked;
            guardarConfigPdf(true);
            renderizarVisorPdf();
        });
    };
    const enlazarSegmentado = (groupId, prop, esNumero = false) => {
        document.querySelectorAll(`#${groupId} .seg-btn`).forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll(`#${groupId} .seg-btn`).forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const val = btn.getAttribute('data-val');
                window.pdfConfig[prop] = esNumero ? parseInt(val, 10) : val;
                guardarConfigPdf(true);
                renderizarVisorPdf();
            });
        });
    };
    const enlazarRange = (id, labelId, prop, sufijo) => {
        document.getElementById(id)?.addEventListener('input', (e) => {
            const val = parseInt(e.target.value, 10);
            window.pdfConfig[prop] = val;
            const lbl = document.getElementById(labelId);
            if (lbl) lbl.textContent = `${val}${sufijo}`;
            guardarConfigPdf(true);
            renderizarVisorPdf();
        });
    };
    const enlazarColor = (id, prop) => {
        document.getElementById(id)?.addEventListener('input', (e) => {
            window.pdfConfig[prop] = e.target.value;
            guardarConfigPdf(true);
            renderizarVisorPdf();
        });
    };
    const enlazarTexto = (id, prop) => {
        document.getElementById(id)?.addEventListener('input', (e) => {
            window.pdfConfig[prop] = e.target.value;
            guardarConfigPdf(true);
            renderizarVisorPdf();
        });
    };

    document.getElementById('pdf-precio-modo')?.addEventListener('change', (e) => {
        const modo = e.target.value;
        window.pdfConfig.precioModo = modo;
        window.pdfConfig.showMayorista = (modo === 'dual' || modo === 'mayorista');
        const chkMay = document.getElementById('pdf-show-mayorista');
        if (chkMay) chkMay.checked = window.pdfConfig.showMayorista;
        const wrapSinMay = document.getElementById('pdf-wrap-ocultar-sin-may');
        if (wrapSinMay) wrapSinMay.style.display = modo === 'mayorista' ? 'flex' : 'none';
        guardarConfigPdf(true);
        renderizarVisorPdf();
    });
    enlazarSelect('pdf-orden-productos', 'orden');
    enlazarCheckbox('pdf-ocultar-sinstock', 'ocultarSinStock');
    enlazarCheckbox('pdf-solo-ofertas', 'soloOfertas');
    enlazarCheckbox('pdf-show-cat-headers', 'showCatHeaders');

    document.getElementById('btn-pdf-cats-all')?.addEventListener('click', () => {
        document.querySelectorAll('#pdf-cats-checklist .pdf-cat-checkbox').forEach(chk => { chk.checked = true; });
        actualizarCategoriasExcluidasDesdeUI();
    });
    document.getElementById('btn-pdf-cats-none')?.addEventListener('click', () => {
        document.querySelectorAll('#pdf-cats-checklist .pdf-cat-checkbox').forEach(chk => { chk.checked = false; });
        actualizarCategoriasExcluidasDesdeUI();
    });

    enlazarSegmentado('pdf-orientacion-group', 'orientacion', false);
    enlazarSegmentado('pdf-columnas-group', 'columnas', true);
    enlazarSegmentado('pdf-escala-group', 'escalaGlobal', true);
    enlazarSegmentado('pdf-aspecto-group', 'aspectoFoto', false);
    enlazarSegmentado('pdf-text-align-group', 'textAlign', false);
    enlazarRange('pdf-range-margen', 'val-pdf-margen', 'margenMm', ' mm');
    enlazarRange('pdf-range-gap', 'val-pdf-gap', 'gapPx', ' px');
    enlazarRange('pdf-range-img-height', 'val-pdf-img-height', 'imgHeightPx', ' px');
    enlazarRange('pdf-range-img-width', 'val-pdf-img-width', 'imgWidthPct', '%');
    enlazarRange('pdf-range-radius', 'val-pdf-radius', 'radiusPx', ' px');
    enlazarRange('pdf-range-img-radius', 'val-pdf-img-radius', 'imgRadiusPx', ' px');
    enlazarColor('pdf-color-img-bg', 'colorImgBg');

    document.querySelectorAll('#pdf-img-align-group .seg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#pdf-img-align-group .seg-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const val = btn.getAttribute('data-val');
            window.pdfConfig.imgAlign = val;
            const fieldW = document.getElementById('pdf-field-img-width');
            if (fieldW) fieldW.style.display = (val === 'left' || val === 'right') ? 'block' : 'none';
            guardarConfigPdf(true);
            renderizarVisorPdf();
        });
    });

    enlazarSelect('pdf-font-family', 'fontFamily');
    enlazarRange('pdf-size-titulo', 'val-size-titulo', 'sizeTitulo', ' px');
    enlazarRange('pdf-size-precio', 'val-size-precio', 'sizePrecio', ' px');
    enlazarRange('pdf-size-desc', 'val-size-desc', 'sizeDesc', ' px');
    enlazarRange('pdf-size-sku', 'val-size-sku', 'sizeSku', ' px');
    enlazarRange('pdf-size-stock', 'val-size-stock', 'sizeStock', ' px');
    enlazarRange('pdf-size-mayorista', 'val-size-mayorista', 'sizeMayorista', ' px');
    enlazarColor('pdf-color-titulo', 'colorTitulo');
    enlazarColor('pdf-color-precio', 'colorPrecio');
    enlazarColor('pdf-color-desc', 'colorDesc');
    enlazarColor('pdf-color-sku', 'colorSku');
    enlazarColor('pdf-color-stock', 'colorStock');
    enlazarColor('pdf-color-stock-bg', 'colorStockBg');
    enlazarColor('pdf-color-mayorista', 'colorMayorista');
    enlazarColor('pdf-color-mayorista-bg', 'colorMayoristaBg');

    enlazarCheckbox('pdf-modo-grises', 'modoGrises');
    enlazarColor('pdf-color-acento', 'colorAcento');
    enlazarColor('pdf-color-hoja', 'colorHoja');
    enlazarColor('pdf-color-hoja-2', 'colorHoja2');
    enlazarSelect('pdf-hoja-grad-dir', 'hojaGradDir');
    enlazarRange('pdf-hoja-bg-opacity', 'val-pdf-hoja-bg-opacity', 'hojaBgOpacity', '%');

    enlazarColor('pdf-color-card', 'colorCard');
    enlazarColor('pdf-color-card-2', 'colorCard2');
    enlazarSelect('pdf-card-grad-dir', 'cardGradDir');
    enlazarRange('pdf-card-bg-opacity', 'val-pdf-card-bg-opacity', 'cardBgOpacity', '%');

    enlazarColor('pdf-color-borde', 'colorBorde');
    enlazarRange('pdf-border-width', 'val-pdf-border-width', 'borderWidth', ' px');

    document.getElementById('pdf-hoja-bg-tipo')?.addEventListener('change', (e) => {
        window.pdfConfig.hojaBgTipo = e.target.value;
        actualizarVisibilidadControlesFondoPdf();
        guardarConfigPdf(true);
        renderizarVisorPdf();
    });
    document.getElementById('pdf-card-bg-tipo')?.addEventListener('change', (e) => {
        window.pdfConfig.cardBgTipo = e.target.value;
        actualizarVisibilidadControlesFondoPdf();
        guardarConfigPdf(true);
        renderizarVisorPdf();
    });

    const inputHojaBg = document.getElementById('pdf-input-hoja-bg-img');
    if (inputHojaBg) {
        inputHojaBg.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
                window.pdfConfig.hojaBgImg = await comprimirFondoImagenPdf(file, 1000, 0.8);
                actualizarVisibilidadControlesFondoPdf();
                guardarConfigPdf(true);
                renderizarVisorPdf();
            } catch (err) {
                console.warn(err);
            }
            inputHojaBg.value = '';
        });
    }
    document.getElementById('btn-pdf-quitar-hoja-bg')?.addEventListener('click', () => {
        window.pdfConfig.hojaBgImg = '';
        actualizarVisibilidadControlesFondoPdf();
        guardarConfigPdf(true);
        renderizarVisorPdf();
    });

    const inputCardBg = document.getElementById('pdf-input-card-bg-img');
    if (inputCardBg) {
        inputCardBg.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
                window.pdfConfig.cardBgImg = await comprimirFondoImagenPdf(file, 600, 0.8);
                actualizarVisibilidadControlesFondoPdf();
                guardarConfigPdf(true);
                renderizarVisorPdf();
            } catch (err) {
                console.warn(err);
            }
            inputCardBg.value = '';
        });
    }
    document.getElementById('btn-pdf-quitar-card-bg')?.addEventListener('click', () => {
        window.pdfConfig.cardBgImg = '';
        actualizarVisibilidadControlesFondoPdf();
        guardarConfigPdf(true);
        renderizarVisorPdf();
    });

    document.querySelectorAll('#pdf-border-style-group .border-style-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#pdf-border-style-group .border-style-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const estilo = btn.getAttribute('data-val');
            window.pdfConfig.borderStyle = estilo;

            if (['double', 'groove', 'ridge', 'inset'].includes(estilo) && Number(window.pdfConfig.borderWidth) < 3) {
                window.pdfConfig.borderWidth = 3;
                const inpW = document.getElementById('pdf-border-width');
                const lblW = document.getElementById('val-pdf-border-width');
                if (inpW) inpW.value = 3;
                if (lblW) lblW.textContent = '3 px';
            }

            guardarConfigPdf(true);
            renderizarVisorPdf();
        });
    });

    enlazarCheckbox('pdf-show-sku', 'showSku');
    enlazarCheckbox('pdf-show-desc', 'showDesc');
    enlazarCheckbox('pdf-show-stock', 'showStock');
    enlazarCheckbox('pdf-show-oferta', 'showOferta');
    enlazarCheckbox('pdf-show-unit-price', 'showUnitPrice');
    enlazarTexto('pdf-header-nombre', 'headerNombre');
    enlazarTexto('pdf-header-sub', 'headerSub');
    enlazarTexto('pdf-header-contacto', 'headerContacto');
    enlazarTexto('pdf-header-validez', 'headerValidez');
    enlazarTexto('pdf-footer-texto', 'footerTexto');

    enlazarSelect('pdf-fecha-creacion', 'fechaCreacion');
    enlazarSelect('pdf-fecha-validez', 'fechaValidez');

    // Sub-pestañas Portada / Cierre con salto automático de hoja en el visor A4
    document.querySelectorAll('#pdf-caratula-subtabs .pdf-subtab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.getAttribute('data-subtab');
            document.querySelectorAll('#pdf-caratula-subtabs .pdf-subtab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('#pdf-panel-caratula .pdf-subpanel').forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(`pdf-subpanel-${target}`)?.classList.add('active');

            if (target === 'portada' && window.pdfConfig.incluirPortada) {
                window.pdfViewerState.paginaActual = 1;
                renderizarVisorPdf();
            } else if (target === 'cierre' && window.pdfConfig.incluirCierre) {
                const { hojas } = construirListaCompletaHojasPdf();
                window.pdfViewerState.paginaActual = Math.max(1, hojas.length);
                renderizarVisorPdf();
            }
        });
    });

    // Botón Autocompletar desde Mi Negocio / Cat-Web
    document.getElementById('btn-pdf-autofill-negocio')?.addEventListener('click', () => {
        try {
            const sis = JSON.parse(localStorage.getItem('cat_alogo_sistema_cfg_v1') || '{}');
            const web = JSON.parse(localStorage.getItem('cat_alogo_web_config_v1') || '{}');
            const neg = sis.negocio || {};

            const nombre = String(neg.nombre || web.nombreNegocio || '').trim();
            const wa = String(neg.whatsapp || web.whatsapp || neg.telefono || '').trim();
            const dir = String(neg.direccion || web.direccion || '').trim();
            const ig = String(neg.instagram || web.instagram || '').trim();
            const slug = String(web.slug || '').trim();
            const domRaw = String(web.baseUrl || web.dominio || '').trim();
            const dom = (domRaw && !/catalogo-web-chi\.vercel\.app/i.test(domRaw) ? domRaw : 'https://cat-alogo.com').replace(/\/+$/, '');
            const webUrl = slug ? `${dom}/${slug}` : '';
            const alias = String(web.pagoAliasCbu || '').trim();
            const logoAuto = String(neg.logo || web.logoNegocio || '').trim();

            if (nombre) window.pdfConfig.headerNombre = nombre;
            const contactoPartes = [];
            if (wa) contactoPartes.push(`WhatsApp: ${wa}`);
            if (dir) contactoPartes.push(dir);
            if (contactoPartes.length > 0) window.pdfConfig.headerContacto = contactoPartes.join(' • ');

            const redesPartes = [];
            if (ig) redesPartes.push(`Instagram: ${ig.startsWith('@') ? ig : '@' + ig}`);
            if (webUrl) redesPartes.push(`Web: ${webUrl}`);
            if (dir) redesPartes.push(dir);
            if (redesPartes.length > 0) window.pdfConfig.cierreRedes = redesPartes.join(' • ');

            if (alias) {
                window.pdfConfig.cierrePagos = `Efectivo, Transferencia (Alias: ${alias}) y Tarjetas`;
            }
            if (wa) {
                window.pdfConfig.cierreQrWaNum = wa.replace(/[^0-9]/g, '');
            }
            if (webUrl) {
                window.pdfConfig.cierreQrWebUrl = webUrl;
            }
            const horariosAuto = String(web.horarios || web.horarioAtencion || (web.horarioAutoActivo && web.horaApertura && web.horaCierre ? `${web.horaApertura} a ${web.horaCierre} hs` : '')).trim();
            if (horariosAuto) {
                window.pdfConfig.cierreHorarios = horariosAuto;
            }
            if (!window.pdfConfig.logoDataUrl && logoAuto && !logoAuto.startsWith('EMOJI:')) {
                window.pdfConfig.logoDataUrl = logoAuto;
                window.pdfConfig.logoOrigen = 'custom';
            }

            guardarConfigPdf(true);
            sincronizarControlesDesdeConfig();
            renderizarVisorPdf();
            alert('✅ Datos importados desde Mi Negocio / Cat-Web.');
        } catch (err) {
            console.warn('Error autocompletando datos del negocio:', err);
        }
    });

    document.getElementById('pdf-incluir-portada')?.addEventListener('change', (e) => {
        window.pdfConfig.incluirPortada = e.target.checked;
        if (e.target.checked) window.pdfViewerState.paginaActual = 1;
        guardarConfigPdf(true);
        renderizarVisorPdf();
    });
    enlazarSelect('pdf-portada-estilo', 'portadaEstilo');
    enlazarColor('pdf-color-portada-titulo', 'colorPortadaTitulo');
    enlazarColor('pdf-color-portada-texto', 'colorPortadaTexto');
    enlazarTexto('pdf-portada-titulo', 'portadaTitulo');
    enlazarTexto('pdf-portada-sub', 'portadaSub');
    enlazarTexto('pdf-portada-eslogan', 'portadaEslogan');
    enlazarTexto('pdf-portada-badge', 'portadaBadge');
    enlazarCheckbox('pdf-portada-show-badge', 'portadaShowBadge');
    enlazarCheckbox('pdf-portada-show-fechas', 'portadaShowFechas');
    enlazarCheckbox('pdf-portada-show-eslogan', 'portadaShowEslogan');
    enlazarCheckbox('pdf-portada-show-meta', 'portadaShowMeta');
    enlazarSegmentado('pdf-portada-align-group', 'portadaAlign', false);
    enlazarSegmentado('pdf-portada-valign-group', 'portadaValign', false);
    enlazarRange('pdf-portada-logo-size', 'val-pdf-portada-logo', 'portadaLogoSize', ' px');
    enlazarSegmentado('pdf-portada-logo-modo-group', 'portadaLogoModo', false);
    enlazarRange('pdf-portada-title-size', 'val-pdf-portada-title', 'portadaTitleSize', ' px');
    enlazarColor('pdf-portada-bg-c1', 'portadaBgColor1');
    enlazarColor('pdf-portada-bg-c2', 'portadaBgColor2');
    enlazarSelect('pdf-portada-bg-dir', 'portadaBgGradDir');
    enlazarRange('pdf-portada-bg-overlay', 'val-pdf-portada-overlay', 'portadaBgOverlay', '%');

    document.getElementById('pdf-portada-bg-tipo')?.addEventListener('change', (e) => {
        window.pdfConfig.portadaBgTipo = e.target.value;
        actualizarVisibilidadControlesFondoPdf();
        guardarConfigPdf(true);
        renderizarVisorPdf();
    });

    const inputPortadaBg = document.getElementById('pdf-input-portada-bg-img');
    if (inputPortadaBg) {
        inputPortadaBg.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
                window.pdfConfig.portadaBgImg = await comprimirFondoImagenPdf(file, 1100, 0.82);
                actualizarVisibilidadControlesFondoPdf();
                guardarConfigPdf(true);
                renderizarVisorPdf();
            } catch (err) {
                console.warn(err);
            }
            inputPortadaBg.value = '';
        });
    }
    document.getElementById('btn-pdf-quitar-portada-bg')?.addEventListener('click', () => {
        window.pdfConfig.portadaBgImg = '';
        actualizarVisibilidadControlesFondoPdf();
        guardarConfigPdf(true);
        renderizarVisorPdf();
    });

    document.getElementById('pdf-incluir-cierre')?.addEventListener('change', (e) => {
        window.pdfConfig.incluirCierre = e.target.checked;
        guardarConfigPdf(true);
        if (e.target.checked) {
            const { hojas } = construirListaCompletaHojasPdf();
            window.pdfViewerState.paginaActual = Math.max(1, hojas.length);
        }
        renderizarVisorPdf();
    });
    enlazarSelect('pdf-cierre-estilo', 'cierreEstilo');
    enlazarRange('pdf-cierre-logo-size', 'val-pdf-cierre-logo', 'cierreLogoSize', ' px');
    enlazarColor('pdf-color-cierre-titulo', 'colorCierreTitulo');
    enlazarColor('pdf-color-cierre-texto', 'colorCierreTexto');
    enlazarColor('pdf-color-cierre-card', 'colorCierreCard');
    enlazarColor('pdf-color-cierre-borde', 'colorCierreBorde');
    enlazarTexto('pdf-cierre-titulo', 'cierreTitulo');
    enlazarTexto('pdf-cierre-mensaje', 'cierreMensaje');
    enlazarTexto('pdf-cierre-pagos', 'cierrePagos');
    enlazarTexto('pdf-cierre-envios', 'cierreEnvios');
    enlazarTexto('pdf-cierre-horarios', 'cierreHorarios');
    enlazarTexto('pdf-cierre-mayorista', 'cierreMayorista');
    enlazarTexto('pdf-cierre-redes', 'cierreRedes');
    enlazarCheckbox('pdf-cierre-show-cta', 'cierreShowCta');
    enlazarTexto('pdf-cierre-cta-texto', 'cierreCtaTexto');
    enlazarTexto('pdf-cierre-qr-wa-num', 'cierreQrWaNum');
    enlazarTexto('pdf-cierre-qr-web-url', 'cierreQrWebUrl');
    enlazarCheckbox('pdf-cierre-qr-pago', 'cierreQrPago');
    enlazarColor('pdf-cierre-bg-c1', 'cierreBgColor1');
    enlazarColor('pdf-cierre-bg-c2', 'cierreBgColor2');
    enlazarSelect('pdf-cierre-bg-dir', 'cierreBgGradDir');
    enlazarRange('pdf-cierre-bg-overlay', 'val-pdf-cierre-overlay', 'cierreBgOverlay', '%');

    document.getElementById('pdf-cierre-qr-wa')?.addEventListener('change', (e) => {
        window.pdfConfig.cierreQrWa = e.target.checked;
        actualizarVisibilidadControlesFondoPdf();
        guardarConfigPdf(true);
        renderizarVisorPdf();
    });
    document.getElementById('pdf-cierre-qr-web')?.addEventListener('change', (e) => {
        window.pdfConfig.cierreQrWeb = e.target.checked;
        actualizarVisibilidadControlesFondoPdf();
        guardarConfigPdf(true);
        renderizarVisorPdf();
    });
    document.getElementById('pdf-cierre-bg-tipo')?.addEventListener('change', (e) => {
        window.pdfConfig.cierreBgTipo = e.target.value;
        actualizarVisibilidadControlesFondoPdf();
        guardarConfigPdf(true);
        renderizarVisorPdf();
    });

    const inputCierreBg = document.getElementById('pdf-input-cierre-bg-img');
    if (inputCierreBg) {
        inputCierreBg.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
                window.pdfConfig.cierreBgImg = await comprimirFondoImagenPdf(file, 1100, 0.82);
                actualizarVisibilidadControlesFondoPdf();
                guardarConfigPdf(true);
                renderizarVisorPdf();
            } catch (err) {
                console.warn(err);
            }
            inputCierreBg.value = '';
        });
    }
    document.getElementById('btn-pdf-quitar-cierre-bg')?.addEventListener('click', () => {
        window.pdfConfig.cierreBgImg = '';
        actualizarVisibilidadControlesFondoPdf();
        guardarConfigPdf(true);
        renderizarVisorPdf();
    });

    const inputLogo = document.getElementById('pdf-input-logo');
    const btnQuitarLogo = document.getElementById('btn-pdf-quitar-logo');
    if (inputLogo) {
        inputLogo.addEventListener('change', (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                window.pdfConfig.logoDataUrl = ev.target.result;
                window.pdfConfig.logoOrigen = 'custom';
                actualizarVistaPreviaLogoPdf();
                guardarConfigPdf(true);
                renderizarVisorPdf();
            };
            reader.readAsDataURL(file);
            inputLogo.value = '';
        });
    }
    if (btnQuitarLogo) {
        btnQuitarLogo.addEventListener('click', () => {
            window.pdfConfig.logoDataUrl = '';
            window.pdfConfig.logoOrigen = '';
            actualizarVistaPreviaLogoPdf();
            guardarConfigPdf(true);
            renderizarVisorPdf();
        });
    }

    document.getElementById('btn-export-pdf-hd')?.addEventListener('click', () => {
        exportarCatalogoPdf('hd');
    });
    document.getElementById('btn-export-pdf-wa')?.addEventListener('click', () => {
        exportarCatalogoPdf('whatsapp');
    });
    document.getElementById('pdf-png-page-select')?.addEventListener('change', actualizarEtiquetaBotonPngPdf);
    document.getElementById('btn-export-png-zip')?.addEventListener('click', () => {
        exportarCatalogoPngZip();
    });
}

/* ==========================================================================
   MOTOR DE HOJAS A4 (PORTADA + PRODUCTOS + CIERRE) Y VISOR EN VIVO
   ========================================================================== */
function aplicarZoomVisorPdf() {
    const viewport = document.getElementById('pdf-sheets-viewport');
    const lblZoom = document.getElementById('pdf-zoom-val');
    const zoom = window.pdfViewerState.zoom;

    if (viewport) viewport.style.transform = `scale(${zoom / 100})`;
    if (lblZoom) lblZoom.textContent = `${zoom}%`;
}

function ajustarZoomAutomaticoPdf() {
    const stage = document.getElementById('pdf-stage');
    if (!stage) return;

    const anchoHoja = window.pdfConfig.orientacion === 'landscape' ? 1123 : 794;
    const anchoTotal = anchoHoja * window.pdfViewerState.hojasVisibles + (window.pdfViewerState.hojasVisibles === 2 ? 24 : 0);
    const anchoDisponible = Math.max(320, stage.clientWidth - 48);

    window.pdfViewerState.zoom = Math.min(100, Math.max(35, Math.floor((anchoDisponible / anchoTotal) * 100)));
    aplicarZoomVisorPdf();
}

function construirListaCompletaHojasPdf() {
    const c = window.pdfConfig;
    const productosPdf = obtenerProductosFiltradosYOrdenadosPdf();
    const esLista = c.columnas === 1 || c.aspectoFoto === 'none';
    const cols = esLista ? 1 : Math.max(1, c.columnas);

    const hojas = [];
    if (c.incluirPortada) {
        hojas.push({ tipo: 'portada' });
    }

    if (productosPdf.length === 0) {
        hojas.push({ tipo: 'productos', items: [] });
        if (c.incluirCierre) hojas.push({ tipo: 'cierre' });
        return { hojas, totalProductos: 0 };
    }

    const bloques = [];
    let filaActual = [];
    let ultimaCat = null;

    const cerrarFila = () => {
        if (filaActual.length > 0) {
            bloques.push({ tipo: 'fila', items: filaActual });
            filaActual = [];
        }
    };

    productosPdf.forEach(prod => {
        const catActual = (prod.categoria || 'General').trim() || 'General';

        if (c.showCatHeaders && catActual.toLowerCase() !== (ultimaCat || '').toLowerCase()) {
            cerrarFila();
            bloques.push({ tipo: 'separador', categoria: catActual });
            ultimaCat = catActual;
        }

        filaActual.push(prod);
        if (filaActual.length >= cols) {
            cerrarFila();
        }
    });
    cerrarFila();

    const anchoHoja = c.orientacion === 'landscape' ? 1123 : 794;
    const altoHoja = c.orientacion === 'landscape' ? 794 : 1123;
    const padPx = Math.round(c.margenMm * 3.2);
    const gap = Math.max(0, Number(c.gapPx) || 12);

    const medidor = document.createElement('div');
    medidor.className = obtenerClasesBaseHojaA4();
    medidor.style.position = 'fixed';
    medidor.style.left = '-10000px';
    medidor.style.top = '0';
    medidor.style.visibility = 'hidden';
    medidor.style.pointerEvents = 'none';
    medidor.style.height = 'auto';
    medidor.style.minHeight = '0';
    medidor.style.overflow = 'visible';
    medidor.style.padding = `${padPx}px`;
    medidor.style.fontFamily = c.fontFamily;
    medidor.style.width = `${anchoHoja}px`;

    const logoCabecera = c.logoDataUrl
        ? `<img src="${c.logoDataUrl}" alt="Logo" class="a4-brand-logo-img">`
        : `<div class="a4-brand-icon" style="background: ${c.colorAcento};">📦</div>`;

    const bloquesHtml = bloques.map((b, idx) => {
        if (b.tipo === 'separador') {
            return `<div class="a4-measure-row" data-bidx="${idx}" style="overflow:hidden;">
                <div class="a4-cat-separator" style="border-left-color: ${c.colorAcento};">${escaparHtmlPdf(b.categoria)}</div>
            </div>`;
        }
        return `<div class="a4-measure-row a4-grid" data-bidx="${idx}" style="grid-template-columns: repeat(${cols}, minmax(0, 1fr)); gap: ${gap}px;">
            ${b.items.map(p => construirHtmlTarjetaA4(p, esLista)).join('')}
        </div>`;
    }).join('');

    medidor.innerHTML = `
        <header class="a4-header" style="border-bottom-color: ${c.colorAcento};">
            <div class="a4-brand-left">
                ${logoCabecera}
                <div>
                    <h3 class="a4-brand-name" style="color: ${c.colorTitulo};">${escaparHtmlPdf(c.headerNombre)}</h3>
                    <p class="a4-brand-sub" style="color: ${c.colorAcento};">${escaparHtmlPdf(c.headerSub)}</p>
                    <p class="a4-brand-contact">${escaparHtmlPdf(c.headerContacto)}</p>
                </div>
            </div>
            <div class="a4-header-right">
                <strong>${escaparHtmlPdf(c.headerValidez)}</strong>
                <span>${escaparHtmlPdf(obtenerTextoFechasCabeceraPdf())}</span>
            </div>
        </header>
        <div class="a4-measure-body">${bloquesHtml}</div>
        <footer class="a4-footer">
            <span>${escaparHtmlPdf(c.headerNombre)} • ${escaparHtmlPdf(c.footerTexto)}</span>
            <strong>Página 1 de 1</strong>
        </footer>
    `;

    document.body.appendChild(medidor);

    const headerEl = medidor.querySelector('.a4-header');
    const footerEl = medidor.querySelector('.a4-footer');
    const headerMarginBottom = headerEl ? parseFloat(getComputedStyle(headerEl).marginBottom) || 0 : 0;
    const altoHeader = (headerEl ? headerEl.getBoundingClientRect().height : 80) + headerMarginBottom;
    const altoFooter = footerEl ? footerEl.getBoundingClientRect().height : 32;
    const altoDisponible = Math.max(200, altoHoja - (padPx * 2) - altoHeader - altoFooter - 14);

    let altoSeparadorBase = 30;
    medidor.querySelectorAll('.a4-measure-row').forEach(el => {
        const idx = parseInt(el.getAttribute('data-bidx'), 10);
        const h = Math.ceil(el.getBoundingClientRect().height);
        if (bloques[idx]) {
            bloques[idx].alto = h;
            if (bloques[idx].tipo === 'separador') altoSeparadorBase = h;
        }
    });

    document.body.removeChild(medidor);

    let itemsHoja = [];
    let altoUsado = 0;

    for (let i = 0; i < bloques.length; i++) {
        const bloque = bloques[i];

        if (bloque.tipo === 'separador') {
            const siguienteFila = (bloques[i + 1] && bloques[i + 1].tipo === 'fila') ? bloques[i + 1] : null;
            const gapAntes = altoUsado > 0 ? gap : 0;
            const altoNecesario = gapAntes + bloque.alto + (siguienteFila ? gap + siguienteFila.alto : 0);

            if (itemsHoja.length > 0 && altoUsado + altoNecesario > altoDisponible) {
                hojas.push({ tipo: 'productos', items: itemsHoja });
                itemsHoja = [];
                altoUsado = 0;
            }

            altoUsado += (altoUsado > 0 ? gap : 0) + bloque.alto;
            continue;
        }

        const gapAntes = altoUsado > 0 ? gap : 0;
        if (itemsHoja.length > 0 && altoUsado + gapAntes + bloque.alto > altoDisponible) {
            hojas.push({ tipo: 'productos', items: itemsHoja });
            itemsHoja = [];
            altoUsado = c.showCatHeaders ? altoSeparadorBase : 0;
        }

        itemsHoja.push(...bloque.items);
        altoUsado += (altoUsado > 0 ? gap : 0) + bloque.alto;
    }

    if (itemsHoja.length > 0) {
        hojas.push({ tipo: 'productos', items: itemsHoja });
    }

    if (c.incluirCierre) {
        hojas.push({ tipo: 'cierre' });
    }

    return { hojas, totalProductos: productosPdf.length };
}

function renderizarVisorPdf() {
    const viewport = document.getElementById('pdf-sheets-viewport');
    const stage = document.getElementById('pdf-stage');
    if (!viewport) return;

    const scrollPrevioY = stage ? stage.scrollTop : 0;
    const scrollPrevioX = stage ? stage.scrollLeft : 0;

    const { hojas, totalProductos } = construirListaCompletaHojasPdf();
    const totalPaginas = hojas.length;

    window.pdfViewerState.totalPaginas = totalPaginas;
    if (window.pdfViewerState.paginaActual > totalPaginas) {
        window.pdfViewerState.paginaActual = totalPaginas;
    }
    if (window.pdfViewerState.paginaActual < 1) {
        window.pdfViewerState.paginaActual = 1;
    }

    const indices = [window.pdfViewerState.paginaActual - 1];
    if (window.pdfViewerState.hojasVisibles === 2 && window.pdfViewerState.paginaActual < totalPaginas) {
        indices.push(window.pdfViewerState.paginaActual);
    }

    viewport.innerHTML = indices.map(idx => {
        const hoja = hojas[idx];
        const numPag = idx + 1;
        if (hoja.tipo === 'portada') return construirHtmlPortadaA4(numPag, totalPaginas);
        if (hoja.tipo === 'cierre') return construirHtmlCierreA4(numPag, totalPaginas);
        return construirHtmlHojaA4(hoja.items, numPag, totalPaginas);
    }).join('');

    actualizarMetricasYControlesVisor(totalProductos, hojas);
    aplicarZoomVisorPdf();

    if (stage) {
        stage.scrollTop = scrollPrevioY;
        stage.scrollLeft = scrollPrevioX;
    }
}

function obtenerClasesBaseHojaA4(extra = '') {
    const c = window.pdfConfig;
    return [
        'pdf-sheet-a4',
        c.orientacion === 'landscape' ? 'landscape' : '',
        c.modoGrises ? 'grayscale-mode' : '',
        extra
    ].filter(Boolean).join(' ');
}

function obtenerFondoPropioPortadaPdf() {
    const c = window.pdfConfig;
    const tipo = c.portadaBgTipo || 'inherit';
    if (tipo === 'inherit') {
        return {
            tieneCustom: false,
            styleBg: obtenerEstiloFondoHojaPdf(),
            capaImg: obtenerCapaImagenFondoHojaPdf(),
            capaOverlay: ''
        };
    }
    if (tipo === 'solid') {
        return {
            tieneCustom: true,
            styleBg: `background: ${c.portadaBgColor1 || '#0f172a'};`,
            capaImg: '',
            capaOverlay: ''
        };
    }
    if (tipo === 'gradient') {
        return {
            tieneCustom: true,
            styleBg: `background: linear-gradient(${c.portadaBgGradDir || '135deg'}, ${c.portadaBgColor1 || '#0f172a'}, ${c.portadaBgColor2 || '#0f766e'});`,
            capaImg: '',
            capaOverlay: ''
        };
    }
    if (tipo === 'image') {
        const ov = Math.max(0, Math.min(0.85, (Number(c.portadaBgOverlay ?? 45)) / 100));
        return {
            tieneCustom: true,
            styleBg: `background: ${c.portadaBgColor1 || '#0f172a'};`,
            capaImg: c.portadaBgImg
                ? `<div class="a4-bg-layer" style="opacity:1;"><img src="${c.portadaBgImg}" alt="Fondo Portada" style="object-fit:cover; object-position:center center;"></div>`
                : '',
            capaOverlay: c.portadaBgImg && ov > 0
                ? `<div class="a4-cover-overlay" style="background: rgba(15, 23, 42, ${ov});"></div>`
                : ''
        };
    }
    return { tieneCustom: false, styleBg: obtenerEstiloFondoHojaPdf(), capaImg: obtenerCapaImagenFondoHojaPdf(), capaOverlay: '' };
}

function construirHtmlPortadaA4(numPagina, totalPaginas) {
    const c = window.pdfConfig;
    const padPx = Math.round(c.margenMm * 3.2);
    const colTit = c.colorPortadaTitulo || '#0f172a';
    const colTxt = c.colorPortadaTexto || '#475569';
    const estilo = c.portadaEstilo || 'moderna';
    const logoSz = Math.max(48, Math.min(460, Number(c.portadaLogoSize) || 110));
    const logoModo = c.portadaLogoModo || 'marco';
    const titleSz = Math.max(24, Math.min(68, Number(c.portadaTitleSize) || 46));
    const alignCls = (c.portadaAlign && c.portadaAlign !== 'auto') ? `cover-align-${c.portadaAlign}` : '';
    const valign = c.portadaValign || 'center';

    const fondo = obtenerFondoPropioPortadaPdf();

    const logoStyle = logoModo === 'banner'
        ? `height:${logoSz}px; width:100%;`
        : `height:${logoSz}px; width:auto;`;
    const logoHtml = c.logoDataUrl
        ? `<img src="${c.logoDataUrl}" alt="Logo" class="a4-cover-logo logo-modo-${logoModo}" style="${logoStyle}">`
        : '';

    const badgeHtml = (c.portadaShowBadge && String(c.portadaBadge || '').trim())
        ? `<span class="a4-cover-campaign-badge">${escaparHtmlPdf(c.portadaBadge)}</span>`
        : '';

    const esloganHtml = (c.portadaShowEslogan !== false && c.portadaEslogan && c.portadaEslogan.trim())
        ? `<p class="a4-cover-slogan" style="color: ${colTxt};">${escaparHtmlPdf(c.portadaEslogan)}</p>`
        : '';

    const fIni = formatearFechaVisiblePdf(c.fechaCreacion);
    const fFin = formatearFechaVisiblePdf(c.fechaValidez);
    const fechasHtml = (c.portadaShowFechas !== false && (fIni || fFin))
        ? `
            <div class="a4-cover-dates" style="color: ${colTxt};">
                ${fIni ? `<span class="a4-cover-date-pill">📅 Elaborado: ${fIni}</span>` : ''}
                ${fFin ? `<span class="a4-cover-date-pill">⏳ Válido hasta: ${fFin}</span>` : ''}
            </div>
        `
        : '';

    const metaHtml = c.portadaShowMeta !== false
        ? `
            <div class="a4-cover-meta" style="color: ${colTxt};">
                <strong style="color: ${colTit};">${escaparHtmlPdf(c.headerValidez)}</strong>
                <span>${escaparHtmlPdf(c.headerContacto)}</span>
            </div>
        `
        : '';

    const clases = obtenerClasesBaseHojaA4(
        `a4-cover-sheet cover-${estilo} ${alignCls} ${fondo.tieneCustom ? 'has-custom-bg' : ''}`.trim()
    );

    // Layout 5: Corporativa Split (2 columnas)
    if (estilo === 'split') {
        return `
            <article class="${clases}" style="${fondo.styleBg} font-family: ${c.fontFamily}; --cover-accent: ${c.colorAcento};">
                ${fondo.capaImg}${fondo.capaOverlay}
                <div class="a4-cover-split-aside">
                    <div style="display:flex; flex-direction:column; align-items:center; gap:14px; margin-top:auto;">
                        ${logoHtml}
                        <span style="font-size:14px; font-weight:800; letter-spacing:0.08em; text-transform:uppercase;">${escaparHtmlPdf(c.headerNombre)}</span>
                    </div>
                    <div style="font-size:11px; opacity:0.9; margin-top:auto; line-height:1.5;">
                        ${c.portadaShowMeta !== false ? `<div>${escaparHtmlPdf(c.headerContacto)}</div>` : ''}
                    </div>
                </div>
                <div class="a4-cover-split-main" style="justify-content: ${valign};">
                    ${badgeHtml}
                    <h1 class="a4-cover-title" style="color: ${colTit}; font-size:${titleSz}px;">${escaparHtmlPdf(c.portadaTitulo)}</h1>
                    <div class="a4-cover-divider" style="margin:6px 0;"></div>
                    <p class="a4-cover-sub" style="color: ${colTxt};">${escaparHtmlPdf(c.portadaSub)}</p>
                    ${esloganHtml}
                    ${fechasHtml}
                    ${c.portadaShowMeta !== false ? `<div style="margin-top:20px; font-size:12px; font-weight:700; color:${colTit};">${escaparHtmlPdf(c.headerValidez)}</div>` : ''}
                </div>
            </article>
        `;
    }

    // Layout 6: Revista (Cabecera de color + base limpia)
    if (estilo === 'revista') {
        return `
            <article class="${clases}" style="${fondo.styleBg} font-family: ${c.fontFamily}; --cover-accent: ${c.colorAcento};">
                ${fondo.capaImg}${fondo.capaOverlay}
                <div class="a4-cover-revista-hero">
                    ${logoHtml}
                    <span style="font-size:13px; font-weight:800; letter-spacing:0.14em; text-transform:uppercase; opacity:0.92;">${escaparHtmlPdf(c.headerNombre)}</span>
                    ${badgeHtml}
                </div>
                <div class="a4-cover-revista-body" style="justify-content: ${valign};">
                    <h1 class="a4-cover-title" style="color: ${colTit}; font-size:${titleSz}px;">${escaparHtmlPdf(c.portadaTitulo)}</h1>
                    <div class="a4-cover-divider"></div>
                    <p class="a4-cover-sub" style="color: ${colTxt};">${escaparHtmlPdf(c.portadaSub)}</p>
                    ${esloganHtml}
                    ${fechasHtml}
                    ${metaHtml}
                </div>
            </article>
        `;
    }

    // Layout 7: Collage Automático (toma las primeras 4 fotos válidas del catálogo)
    let collageHtml = '';
    if (estilo === 'collage') {
        const prodsFotos = obtenerProductosFiltradosYOrdenadosPdf()
            .map(p => (Array.isArray(p.imagenes) && p.imagenes[0]) ? p.imagenes[0] : (p.imagen_url || ''))
            .filter(u => typeof u === 'string' && u.trim() !== '' && !u.includes('producto.png'))
            .slice(0, 4);

        if (prodsFotos.length > 0) {
            collageHtml = `
                <div class="a4-cover-collage-grid" style="grid-template-columns: repeat(${Math.min(4, prodsFotos.length)}, 1fr);">
                    ${prodsFotos.map((src, i) => `<div class="a4-cover-collage-cell"><img src="${src}" alt="Destacado ${i + 1}"></div>`).join('')}
                </div>
            `;
        }
    }

    return `
        <article class="${clases}"
            style="padding: ${padPx}px; justify-content: ${valign}; ${fondo.styleBg} font-family: ${c.fontFamily}; --cover-accent: ${c.colorAcento};">
            ${fondo.capaImg}${fondo.capaOverlay}
            <div class="a4-cover-inner">
                ${logoHtml}
                ${badgeHtml}
                <span class="a4-cover-kicker" style="color: ${colTxt};">${escaparHtmlPdf(c.headerNombre)}</span>
                <h1 class="a4-cover-title" style="color: ${colTit}; font-size:${titleSz}px;">${escaparHtmlPdf(c.portadaTitulo)}</h1>
                <div class="a4-cover-divider"></div>
                <p class="a4-cover-sub" style="color: ${colTxt};">${escaparHtmlPdf(c.portadaSub)}</p>
                ${esloganHtml}
                ${collageHtml}
                ${fechasHtml}
                ${metaHtml}
            </div>
        </article>
    `;
}

const _qrCachePdf = new Map();

function generarQrDataUrlPdf(texto) {
    const val = String(texto || '').trim();
    if (!val || typeof window.qrcode !== 'function') return '';
    if (_qrCachePdf.has(val)) return _qrCachePdf.get(val);
    try {
        const qr = window.qrcode(0, 'M');
        qr.addData(val);
        qr.make();
        const count = qr.getModuleCount();
        const cell = 6;
        const margin = 12;
        const size = count * cell + margin * 2;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.fillStyle = '#0f172a';
        for (let r = 0; r < count; r++) {
            for (let col = 0; col < count; col++) {
                if (qr.isDark(r, col)) {
                    ctx.fillRect(margin + col * cell, margin + r * cell, cell, cell);
                }
            }
        }
        const url = canvas.toDataURL('image/png');
        _qrCachePdf.set(val, url);
        return url;
    } catch (err) {
        console.warn('No se pudo generar QR:', err);
        return '';
    }
}

function obtenerFondoPropioCierrePdf() {
    const c = window.pdfConfig;
    const tipo = c.cierreBgTipo || 'inherit';
    if (tipo === 'portada') return obtenerFondoPropioPortadaPdf();
    if (tipo === 'inherit') {
        return { styleBg: obtenerEstiloFondoHojaPdf(), capaImg: obtenerCapaImagenFondoHojaPdf(), capaOverlay: '' };
    }
    if (tipo === 'solid') {
        return { styleBg: `background: ${c.cierreBgColor1 || '#0f172a'};`, capaImg: '', capaOverlay: '' };
    }
    if (tipo === 'gradient') {
        return {
            styleBg: `background: linear-gradient(${c.cierreBgGradDir || '135deg'}, ${c.cierreBgColor1 || '#0f172a'}, ${c.cierreBgColor2 || '#0f766e'});`,
            capaImg: '',
            capaOverlay: ''
        };
    }
    if (tipo === 'image') {
        const ov = Math.max(0, Math.min(0.85, (Number(c.cierreBgOverlay ?? 40)) / 100));
        return {
            styleBg: `background: ${c.cierreBgColor1 || '#0f172a'};`,
            capaImg: c.cierreBgImg
                ? `<div class="a4-bg-layer" style="opacity:1;"><img src="${c.cierreBgImg}" alt="Fondo Cierre" style="object-fit:cover; object-position:center center;"></div>`
                : '',
            capaOverlay: c.cierreBgImg && ov > 0
                ? `<div class="a4-cover-overlay" style="background: rgba(15, 23, 42, ${ov});"></div>`
                : ''
        };
    }
    return { styleBg: obtenerEstiloFondoHojaPdf(), capaImg: obtenerCapaImagenFondoHojaPdf(), capaOverlay: '' };
}

function construirBloqueQrsCierrePdf() {
    const c = window.pdfConfig;
    const qrs = [];

    if (c.cierreQrWa) {
        let num = String(c.cierreQrWaNum || '').replace(/[^0-9]/g, '');
        if (!num) {
            try {
                const sis = JSON.parse(localStorage.getItem('cat_alogo_sistema_cfg_v1') || '{}');
                const web = JSON.parse(localStorage.getItem('cat_alogo_web_config_v1') || '{}');
                num = String(sis.negocio?.whatsapp || web.whatsapp || sis.negocio?.telefono || '').replace(/[^0-9]/g, '');
            } catch { /* ignore */ }
        }
        if (num) {
            const msg = `Hola! Vi el catálogo PDF de ${c.headerNombre || 'tu tienda'} y quiero hacer un pedido.`;
            const dataUrl = generarQrDataUrlPdf(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`);
            if (dataUrl) qrs.push({ src: dataUrl, label: '💬 Pedir por WhatsApp' });
        }
    }

    if (c.cierreQrWeb) {
        let urlWeb = String(c.cierreQrWebUrl || '').trim();
        if (!urlWeb) {
            try {
                const web = JSON.parse(localStorage.getItem('cat_alogo_web_config_v1') || '{}');
                if (web.slug) urlWeb = `https://cat-alogo.com/${String(web.slug).trim()}`;
            } catch { /* ignore */ }
        }
        if (urlWeb) {
            if (!/^https?:\/\//i.test(urlWeb)) urlWeb = `https://${urlWeb}`;
            const dataUrl = generarQrDataUrlPdf(urlWeb);
            if (dataUrl) qrs.push({ src: dataUrl, label: '🌐 Tienda Online' });
        }
    }

    if (c.cierreQrPago) {
        try {
            const web = JSON.parse(localStorage.getItem('cat_alogo_web_config_v1') || '{}');
            const qrImg = String(web.pagoQrMpImg || '').trim();
            if (qrImg) qrs.push({ src: qrImg, label: '💳 QR de Pago' });
        } catch { /* ignore */ }
    }

    if (qrs.length === 0) return '';
    return `
        <div class="a4-closing-qr-row">
            ${qrs.map(q => `
                <div class="a4-closing-qr-box">
                    <img src="${q.src}" alt="${escaparHtmlPdf(q.label)}">
                    <span>${escaparHtmlPdf(q.label)}</span>
                </div>
            `).join('')}
        </div>
    `;
}

function construirHtmlCierreA4(numPagina, totalPaginas) {
    const c = window.pdfConfig;
    const padPx = Math.round(c.margenMm * 3.2);
    const estilo = c.cierreEstilo || 'tarjeta';
    const colTit = c.colorCierreTitulo || '#0f172a';
    const colTxt = c.colorCierreTexto || '#475569';
    const colCardBg = c.colorCierreCard || '#ffffff';
    const colCardBorder = c.colorCierreBorde || '#e2e8f0';
    const logoSz = Math.max(45, Math.min(220, Number(c.cierreLogoSize) || 85));

    const fondo = obtenerFondoPropioCierrePdf();
    const cardEsOscura = estilo === 'tarjeta' ? esColorOscuroPdf(colCardBg) : false;
    const subBoxBg = cardEsOscura ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.045)';
    const contactBoxBorder = cardEsOscura ? 'rgba(255, 255, 255, 0.16)' : 'rgba(15, 23, 42, 0.1)';

    const logoHtml = c.logoDataUrl
        ? `<img src="${c.logoDataUrl}" alt="Logo" class="a4-cover-logo" style="height:${logoSz}px; width:auto;">`
        : `<div class="a4-brand-icon" style="width:${Math.min(72, logoSz)}px; height:${Math.min(72, logoSz)}px; font-size:1.6rem; background: ${c.colorAcento};">📦</div>`;

    const bloquesInfo = [];
    if (c.cierrePagos) bloquesInfo.push({ icon: '💳', titulo: 'Medios de Pago', txt: c.cierrePagos });
    if (c.cierreEnvios) bloquesInfo.push({ icon: '🚚', titulo: 'Métodos de Envío', txt: c.cierreEnvios });
    if (c.cierreHorarios) bloquesInfo.push({ icon: '🕒', titulo: 'Horarios de Atención', txt: c.cierreHorarios });
    if (c.cierreMayorista) bloquesInfo.push({ icon: '🏷️', titulo: 'Condiciones Mayoristas', txt: c.cierreMayorista });

    const itemsInfoHtml = bloquesInfo.map(b => `
        <div class="a4-closing-info-item" style="background: ${subBoxBg}; border-left-color: ${c.colorAcento};">
            <span>${b.icon}</span>
            <div>
                <strong style="color: ${colTit};">${b.titulo}</strong>
                <span>${escaparHtmlPdf(b.txt)}</span>
            </div>
        </div>
    `).join('');

    const bloqueComercial = bloquesInfo.length > 0
        ? `<div class="${estilo === 'corporativa' ? 'a4-closing-grid-2col' : 'a4-closing-commercial-grid'}" style="color: ${colTxt};">${itemsInfoHtml}</div>`
        : '';

    const qrsHtml = construirBloqueQrsCierrePdf();
    const ctaHtml = (c.cierreShowCta !== false && String(c.cierreCtaTexto || '').trim())
        ? `<div class="a4-closing-cta-pill">${escaparHtmlPdf(c.cierreCtaTexto)}</div>`
        : '';

    const fechasTxt = obtenerTextoFechasCabeceraPdf();

    // Layout 2: Corporativa (Cabecera Marca + Grilla 2 Columnas)
    if (estilo === 'corporativa') {
        return `
            <article class="${obtenerClasesBaseHojaA4('a4-closing-sheet closing-corporativa')}"
                style="${fondo.styleBg} font-family: ${c.fontFamily}; --cover-accent: ${c.colorAcento};">
                ${fondo.capaImg}${fondo.capaOverlay}
                <div class="a4-closing-corp-hero">
                    ${logoHtml}
                    <h2>${escaparHtmlPdf(c.cierreTitulo)}</h2>
                    <p>${escaparHtmlPdf(c.cierreMensaje)}</p>
                </div>
                <div class="a4-closing-corp-body">
                    ${bloqueComercial}
                    ${qrsHtml}
                    ${ctaHtml}
                    <div class="a4-closing-contact-box" style="max-width:660px; background: rgba(255,255,255,0.86); border-color: ${colCardBorder}; color: ${colTxt};">
                        <span style="color: ${colTit}; font-weight: 700;">${escaparHtmlPdf(c.headerNombre)}</span>
                        <span>${escaparHtmlPdf(c.headerContacto)}</span>
                        <span>${escaparHtmlPdf(c.cierreRedes)}</span>
                    </div>
                    <small style="color: ${colTxt}; opacity: 0.78;">${escaparHtmlPdf(fechasTxt)} • Página ${numPagina} de ${totalPaginas}</small>
                </div>
            </article>
        `;
    }

    // Layout 1 (Tarjeta) y Layout 3 (Minimalista)
    return `
        <article class="${obtenerClasesBaseHojaA4(`a4-closing-sheet closing-${estilo}`)}"
            style="padding: ${padPx}px; ${fondo.styleBg} font-family: ${c.fontFamily}; --cover-accent: ${c.colorAcento};">
            ${fondo.capaImg}${fondo.capaOverlay}
            <div class="a4-closing-card" style="background: ${colCardBg}; border-color: ${colCardBorder};">
                ${logoHtml}
                <h2 style="color: ${colTit};">${escaparHtmlPdf(c.cierreTitulo)}</h2>
                <p style="color: ${colTxt};">${escaparHtmlPdf(c.cierreMensaje)}</p>
                ${bloqueComercial}
                ${qrsHtml}
                ${ctaHtml}
                <div class="a4-closing-contact-box" style="background: ${subBoxBg}; border-color: ${contactBoxBorder}; color: ${colTxt};">
                    <span style="color: ${colTit}; font-weight: 700;">${escaparHtmlPdf(c.headerNombre)}</span>
                    <span>${escaparHtmlPdf(c.headerContacto)}</span>
                    <span>${escaparHtmlPdf(c.cierreRedes)}</span>
                </div>
                <small style="color: ${colTxt}; opacity: 0.78; margin-top:4px;">${escaparHtmlPdf(fechasTxt)} • Página ${numPagina} de ${totalPaginas}</small>
            </div>
        </article>
    `;
}

function construirHtmlHojaA4(productosHoja, numPagina, totalPaginas) {
    const c = window.pdfConfig;
    const padPx = Math.round(c.margenMm * 3.2);
    const esLista = c.columnas === 1 || c.aspectoFoto === 'none';

    const logoCabecera = c.logoDataUrl
        ? `<img src="${c.logoDataUrl}" alt="Logo" class="a4-brand-logo-img">`
        : `<div class="a4-brand-icon" style="background: ${c.colorAcento};">📦</div>`;

    let contenidoGrid = '';
    if (productosHoja.length === 0) {
        contenidoGrid = `
            <div class="a4-empty-state">
                <div style="font-size: 2rem;">📄</div>
                <strong>No hay productos para mostrar con los filtros actuales</strong>
                <span>Revisa las categorías seleccionadas o los filtros de stock y oferta en la pestaña Contenido.</span>
            </div>
        `;
    } else {
        let ultimaCat = null;
        const itemsHtml = productosHoja.map(p => {
            let sep = '';
            const catActual = (p.categoria || 'General').trim() || 'General';
            if (c.showCatHeaders && catActual.toLowerCase() !== (ultimaCat || '').toLowerCase()) {
                sep = `<div class="a4-cat-separator" style="border-left-color: ${c.colorAcento};">${escaparHtmlPdf(catActual)}</div>`;
                ultimaCat = catActual;
            }
            return sep + construirHtmlTarjetaA4(p, esLista);
        }).join('');

        contenidoGrid = `
            <div class="a4-grid" style="grid-template-columns: repeat(${esLista ? 1 : c.columnas}, minmax(0, 1fr)); gap: ${c.gapPx}px;">
                ${itemsHtml}
            </div>
        `;
    }

    return `
        <article class="${obtenerClasesBaseHojaA4()}" style="padding: ${padPx}px; ${obtenerEstiloFondoHojaPdf()} font-family: ${c.fontFamily};">
            ${obtenerCapaImagenFondoHojaPdf()}
            <header class="a4-header" style="border-bottom-color: ${c.colorAcento};">
                <div class="a4-brand-left">
                    ${logoCabecera}
                    <div>
                        <h3 class="a4-brand-name" style="color: ${c.colorTitulo};">${escaparHtmlPdf(c.headerNombre)}</h3>
                        <p class="a4-brand-sub" style="color: ${c.colorAcento};">${escaparHtmlPdf(c.headerSub)}</p>
                        <p class="a4-brand-contact">${escaparHtmlPdf(c.headerContacto)}</p>
                    </div>
                </div>
                <div class="a4-header-right">
                    <strong>${escaparHtmlPdf(c.headerValidez)}</strong>
                    <span>${escaparHtmlPdf(obtenerTextoFechasCabeceraPdf())}</span>
                </div>
            </header>

            ${contenidoGrid}

            <footer class="a4-footer">
                <span>${escaparHtmlPdf(c.headerNombre)} • ${escaparHtmlPdf(c.footerTexto)}</span>
                <strong>Página ${numPagina} de ${totalPaginas}</strong>
            </footer>
        </article>
    `;
}

function obtenerAbrevUnidadPdf(unidadMedida) {
    if (typeof window.obtenerAbrevUnidad === 'function') {
        return window.obtenerAbrevUnidad(unidadMedida);
    }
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
}

function formatearStockPdf(valor, familiaMedicion = 'unidad', unidadMedida = 'Unidad') {
    if (typeof window.formatearStockProducto === 'function') {
        return window.formatearStockProducto(valor, familiaMedicion, unidadMedida);
    }
    const num = Math.round((Number(valor) || 0) * 1000) / 1000;
    const abrev = obtenerAbrevUnidadPdf(unidadMedida);
    const esFraccionable3Dec = ['kg', 'L', 'm', 'm²'].includes(abrev) || familiaMedicion === 'peso' || familiaMedicion === 'longitud';
    if (num === 0) return '0';
    if (esFraccionable3Dec && !Number.isInteger(num)) return num.toFixed(3);
    return String(num);
}

function construirBloqueVariantesCompactoPdf(prod, sizeDescEsc, sizeStockEsc) {
    const c = window.pdfConfig;
    const vars = Array.isArray(prod._variantesVisiblesPdf) ? prod._variantesVisiblesPdf : [];
    if (vars.length === 0) return { html: '', preciosDistintos: false, precioMin: 0, hayOfertaEnVars: false };

    const preciosVars = vars.map(v => obtenerPreciosVariantePdf(prod, v));
    const valoresUnicos = new Set(preciosVars.map(p => p.precioFinal));
    const preciosDistintos = c.precioModo !== 'oculto' && valoresUnicos.size > 1;
    const precioMin = Math.min(...preciosVars.map(p => p.precioFinal));
    const hayOfertaEnVars = preciosVars.some(p => p.tieneOferta);
    const etiqueta = prod._etiquetaVar || obtenerEtiquetaVariantePdf(prod);
    const fz = Math.max(7.5, Math.min(10.5, sizeDescEsc * 0.92));

    if (preciosDistintos && c.precioModo !== 'oculto') {
        const filasHtml = vars.map((v, idx) => {
            const pr = preciosVars[idx];
            const out = (Number(v.stock) || 0) <= 0;
            const pTxt = `$${pr.precioFinal.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
            const oldTxt = pr.tieneOferta
                ? `<span class="a4-var-row-old">$${pr.precioNormal.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>`
                : '';
            const dot = v.color ? `<span class="a4-var-dot" style="background:${escaparHtmlPdf(v.color)};"></span>` : '';
            return `
                <div class="a4-var-row ${out ? 'is-out' : ''}" style="font-size: ${fz}px;">
                    <span class="a4-var-row-name">${dot}${escaparHtmlPdf(v.nombre)}</span>
                    <span class="a4-var-row-price" style="color: ${c.colorPrecio};">${oldTxt}${pTxt}</span>
                </div>
            `;
        }).join('');

        return {
            html: `
                <div class="a4-var-block">
                    <span class="a4-var-label" style="font-size: ${Math.max(6.8, fz - 1)}px; color: ${c.colorSku};">${escaparHtmlPdf(etiqueta)}:</span>
                    <div class="a4-var-rows">${filasHtml}</div>
                </div>
            `,
            preciosDistintos: true,
            precioMin,
            hayOfertaEnVars
        };
    }

    const pillsHtml = vars.map(v => {
        const out = (Number(v.stock) || 0) <= 0;
        const dot = v.color ? `<span class="a4-var-dot" style="background:${escaparHtmlPdf(v.color)};"></span>` : '';
        return `<span class="a4-var-pill ${out ? 'is-out' : ''}" style="font-size: ${Math.max(7, sizeStockEsc)}px;">${dot}${escaparHtmlPdf(v.nombre)}</span>`;
    }).join('');

    return {
        html: `
            <div class="a4-var-block">
                <span class="a4-var-label" style="font-size: ${Math.max(6.8, fz - 1)}px; color: ${c.colorSku};">${escaparHtmlPdf(etiqueta)}:</span>
                <div class="a4-var-pills">${pillsHtml}</div>
            </div>
        `,
        preciosDistintos: false,
        precioMin,
        hayOfertaEnVars
    };
}

function construirHtmlTarjetaA4(prod, esLista) {
    const c = window.pdfConfig;
    const esc = Math.max(0.5, Math.min(1, (Number(c.escalaGlobal) || 100) / 100));
    const alignClass = `text-align-${c.textAlign || 'left'}`;
    const esLateral = !esLista && c.aspectoFoto !== 'none' && (c.imgAlign === 'left' || c.imgAlign === 'right');
    const layoutClass = esLateral ? `layout-${c.imgAlign}` : '';

    const borderCss = (c.borderStyle === 'none' || Number(c.borderWidth) <= 0)
        ? 'border: none;'
        : `border: ${c.borderWidth}px ${c.borderStyle} ${c.colorBorde};`;
    const cardBgLayer = obtenerCapaImagenFondoTarjetaPdf();
    const cardStyle = `border-radius: ${c.radiusPx}px; ${obtenerEstiloFondoTarjetaPdf()} ${borderCss}`;

    const padBody = Math.max(5, Math.round(10 * esc));
    const gapBody = Math.max(3, Math.round(6 * esc));
    const bodyStyle = `padding: ${padBody}px; gap: ${gapBody}px;`;

    const sizeTituloEsc = Math.max(8, Math.round(c.sizeTitulo * esc * 10) / 10);
    const sizePrecioEsc = Math.max(9, Math.round(c.sizePrecio * esc * 10) / 10);
    const sizeDescEsc = Math.max(7, Math.round(c.sizeDesc * esc * 10) / 10);
    const sizeSkuEsc = Math.max(6.5, Math.round(c.sizeSku * esc * 10) / 10);
    const sizeStockEsc = Math.max(6.5, Math.round(c.sizeStock * esc * 10) / 10);
    const sizeMayEsc = Math.max(6.5, Math.round((Number(c.sizeMayorista) || 10) * esc * 10) / 10);
    const colMayTxt = c.colorMayorista || '#3730a3';
    const colMayBg = c.colorMayoristaBg || '#eef2ff';
    const imgHeightEsc = Math.max(48, Math.round(c.imgHeightPx * esc));
    const imgRadius = Math.max(0, Number(c.imgRadiusPx ?? 6));

    const foto = (Array.isArray(prod.imagenes) && prod.imagenes.find(u => typeof u === 'string' && u.trim() !== ''))
        || (typeof prod.imagen_url === 'string' && prod.imagen_url.trim())
        || (typeof prod.imagen === 'string' && prod.imagen.trim())
        || '../img/producto.png';
    const varInfo = construirBloqueVariantesCompactoPdf(prod, sizeDescEsc, sizeStockEsc);
    const tieneOferta = varInfo.hayOfertaEnVars || (Number(prod.precioOferta) > 0 && Number(prod.precioOferta) < Number(prod.precioNormal));
    const sinStock = Number(prod.stock) <= 0;

    const abrevUnidad = obtenerAbrevUnidadPdf(prod.unidadMedida);
    const unidadPrecioHtml = c.showUnitPrice
        ? `<span class="a4-price-unit">/ ${escaparHtmlPdf(abrevUnidad)}</span>`
        : '';
    const stockFormateado = formatearStockPdf(prod.stock, prod.familiaMedicion, prod.unidadMedida);

    const precioMayProd = Number(prod.precioMayorista) || 0;
    const minMayProd = Number(prod.mayoristaMinCant) || 0;
    const tieneVarsCompact = Array.isArray(prod._variantesVisiblesPdf) && prod._variantesVisiblesPdf.length > 0;
    const combVarsMay = prod.mayoristaCombinarVariantes !== false;
    const condMayTxt = (c.showCondicionMayorista !== false && precioMayProd > 0 && minMayProd > 0)
        ? `Mín. ${minMayProd} ${abrevUnidad}${(tieneVarsCompact && combVarsMay) ? ' • Combinable' : ''}`
        : '';

    let precioHtml = '';
    if (c.precioModo === 'mayorista') {
        const valor = precioMayProd > 0 ? precioMayProd : (varInfo.preciosDistintos ? varInfo.precioMin : (Number(prod.precioNormal) || 0));
        const prefDesde = (precioMayProd <= 0 && varInfo.preciosDistintos) ? `<span style="font-size:${Math.max(7.5, Math.round(sizePrecioEsc * 0.58))}px; font-weight:700; opacity:0.78; margin-right:3px;">Desde</span>` : '';
        const txt = `$${valor.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
        precioHtml = `
            <div>
                <div class="a4-price-wrap">
                    <span class="a4-price-main" style="font-size: ${sizePrecioEsc}px; color: ${c.colorPrecio};">${prefDesde}${txt}${unidadPrecioHtml}</span>
                    ${precioMayProd > 0 ? '<span class="a4-price-tag">MAYORISTA</span>' : ''}
                </div>
                ${condMayTxt ? `<div class="a4-may-cond" style="font-size: ${sizeMayEsc}px; color: ${colMayTxt};">🏷️ ${escaparHtmlPdf(condMayTxt)}</div>` : ''}
            </div>
        `;
    } else if (c.precioModo === 'publico' || c.precioModo === 'dual') {
        let publicoInner = '';
        if (varInfo.preciosDistintos) {
            const txtMin = `$${varInfo.precioMin.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
            publicoInner = `
                <div class="a4-price-wrap">
                    <span class="a4-price-main" style="font-size: ${sizePrecioEsc}px; color: ${c.colorPrecio};">
                        <span style="font-size:${Math.max(7.5, Math.round(sizePrecioEsc * 0.58))}px; font-weight:700; opacity:0.78; margin-right:3px;">Desde</span>${txtMin}${unidadPrecioHtml}
                    </span>
                </div>
            `;
        } else {
            const finalVal = (Number(prod.precioOferta) > 0 && Number(prod.precioOferta) < Number(prod.precioNormal))
                ? Number(prod.precioOferta)
                : (Number(prod.precioNormal) || 0);
            const precioTxt = `$${finalVal.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
            const oldTxt = `$${(Number(prod.precioNormal) || 0).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
            const hayOfSimple = Number(prod.precioOferta) > 0 && Number(prod.precioOferta) < Number(prod.precioNormal);
            publicoInner = `
                <div class="a4-price-wrap">
                    <span class="a4-price-main" style="font-size: ${sizePrecioEsc}px; color: ${c.colorPrecio};">${precioTxt}${unidadPrecioHtml}</span>
                    ${hayOfSimple ? `<span class="a4-price-old" style="font-size: ${Math.max(7, Math.round(sizePrecioEsc * 0.65))}px;">${oldTxt}</span>` : ''}
                </div>
            `;
        }

        precioHtml = `<div>${publicoInner}</div>`;
    }

    let bloqueMayorista = '';
    const mostrarCapaMay = (c.precioModo === 'dual' || (c.precioModo === 'publico' && c.showMayorista)) && precioMayProd > 0;
    if (mostrarCapaMay) {
        const mayTxt = `$${precioMayProd.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
        const condInline = (c.showCondicionMayorista !== false && minMayProd > 0)
            ? ` (${minMayProd}+ ${escaparHtmlPdf(abrevUnidad)}${(tieneVarsCompact && combVarsMay) ? ' comb.' : ''})`
            : '';
        bloqueMayorista = `
            <div>
                <span class="a4-may-dual-pill" style="font-size: ${sizeMayEsc}px; color: ${colMayTxt}; background: ${colMayBg}; border-color: ${colMayTxt}33;">
                    🏷️ May.${condInline}: ${mayTxt}
                </span>
            </div>
        `;
    }

    const imgBoxStyle = esLateral
        ? `width: ${c.imgWidthPct || 40}%; min-height: ${imgHeightEsc}px; background: ${c.colorImgBg}; border-radius: ${imgRadius}px; overflow: hidden;`
        : `height: ${imgHeightEsc}px; background: ${c.colorImgBg}; border-radius: ${imgRadius}px; overflow: hidden;`;

    const bloqueImagen = c.aspectoFoto === 'none'
        ? ''
        : `
            <div class="a4-card-img-box" style="${imgBoxStyle}">
                ${(tieneOferta && c.showOferta && (c.precioModo === 'publico' || c.precioModo === 'dual')) ? '<span class="a4-badge-offer">OFERTA</span>' : ''}
                <img src="${foto}" alt="${escaparHtmlPdf(prod.nombre)}" style="object-fit: ${c.aspectoFoto}; object-position: center center; border-radius: ${imgRadius}px;">
            </div>
        `;

    const tagExpandidaHtml = prod._esTarjetaVariante
        ? `<div class="a4-var-tag-expanded" style="font-size: ${Math.max(6.8, sizeSkuEsc)}px; color: ${c.colorAcento};">${prod._varColor ? `<span class="a4-var-dot" style="background:${escaparHtmlPdf(prod._varColor)};"></span>` : ''}${escaparHtmlPdf(prod._etiquetaVar || 'Variante')}: ${escaparHtmlPdf(prod._varNombre)}</div>`
        : '';

    const bloqueTitulo = `
        <div>
            ${tagExpandidaHtml}
            ${c.showSku ? `<div class="a4-sku" style="font-size: ${sizeSkuEsc}px; color: ${c.colorSku};">SKU: ${escaparHtmlPdf(prod.sku)}</div>` : ''}
            <h4 class="a4-prod-name" style="font-size: ${sizeTituloEsc}px; color: ${c.colorTitulo};">${escaparHtmlPdf(prod.nombre)}</h4>
        </div>
    `;

    const bloqueDesc = ((c.showDesc && prod.descripcion) || varInfo.html)
        ? `<div>${(c.showDesc && prod.descripcion) ? `<p class="a4-prod-desc" style="font-size: ${sizeDescEsc}px; color: ${c.colorDesc};">${escaparHtmlPdf(prod.descripcion)}</p>` : ''}${varInfo.html}</div>`
        : '';

    const estiloStock = sinStock
        ? `font-size: ${sizeStockEsc}px;`
        : `font-size: ${sizeStockEsc}px; color: ${c.colorStock}; background: ${c.colorStockBg};`;

    const bloqueStock = c.showStock
        ? `<div><span class="a4-stock-pill ${sinStock ? 'out' : ''}" style="${estiloStock}">${sinStock ? 'Sin stock' : `${stockFormateado} ${escaparHtmlPdf(abrevUnidad)}`}</span></div>`
        : '';

    if (esLista) {
        return `
            <div class="a4-card list-row ${alignClass}" style="${cardStyle}">
                ${cardBgLayer}
                ${bloqueImagen}
                <div class="a4-card-body" style="${bodyStyle}">
                    <div style="flex:1; min-width:0;">
                        ${bloqueTitulo}
                        ${bloqueDesc}
                    </div>
                    <div style="display:flex; align-items:center; gap:10px; flex-shrink:0;">
                        <div style="display:flex; flex-direction:column; align-items:flex-end; gap:2px;">
                            ${precioHtml}
                            ${bloqueMayorista}
                        </div>
                        ${bloqueStock}
                    </div>
                </div>
            </div>
        `;
    }

    const mapaCapas = {
        imagen: bloqueImagen,
        titulo: bloqueTitulo,
        descripcion: bloqueDesc,
        precio: precioHtml,
        mayorista: bloqueMayorista,
        stock: bloqueStock
    };

    const orden = window.pdfConfig.ordenCapas;

    if (esLateral) {
        const restoSinImagen = orden.filter(k => k !== 'imagen').map(k => mapaCapas[k] || '').join('');
        return `
            <div class="a4-card ${layoutClass} ${alignClass}" style="${cardStyle}">
                ${cardBgLayer}
                ${bloqueImagen}
                <div class="a4-card-body" style="${bodyStyle}">${restoSinImagen}</div>
            </div>
        `;
    }

    if (orden[0] === 'imagen') {
        const resto = orden.slice(1).map(k => mapaCapas[k] || '').join('');
        return `
            <div class="a4-card ${alignClass}" style="${cardStyle}">
                ${cardBgLayer}
                ${bloqueImagen}
                <div class="a4-card-body" style="${bodyStyle}">${resto}</div>
            </div>
        `;
    }

    const todoEnOrden = orden.map(k => mapaCapas[k] || '').join('');
    return `
        <div class="a4-card ${alignClass}" style="${cardStyle}">
            ${cardBgLayer}
            <div class="a4-card-body" style="${bodyStyle}">${todoEnOrden}</div>
        </div>
    `;
}

function actualizarMetricasYControlesVisor(totalProductos, hojas) {
    const listaHojas = Array.isArray(hojas) ? hojas : [];
    const totalPaginas = Math.max(1, listaHojas.length);
    const totalHabilitados = obtenerProductosBasePdf().length;
    const pagActual = window.pdfViewerState.paginaActual;
    const spread = window.pdfViewerState.hojasVisibles;

    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };

    setTxt('pdf-stat-top-count', totalHabilitados.toLocaleString('es-AR'));
    setTxt('pdf-filtered-badge', `${totalProductos} incluidos`);

    const elIndicator = document.getElementById('pdf-page-indicator');
    if (elIndicator) elIndicator.innerHTML = `Hoja <strong>${pagActual}</strong> de <strong>${totalPaginas}</strong>`;

    const btnPrev = document.getElementById('btn-pdf-page-prev');
    const btnNext = document.getElementById('btn-pdf-page-next');
    if (btnPrev) btnPrev.disabled = pagActual <= 1;
    if (btnNext) btnNext.disabled = pagActual + spread > totalPaginas;

    setTxt('pdf-metric-pages', `${totalPaginas} ${totalPaginas === 1 ? 'Página' : 'Páginas'} A4`);
    setTxt('pdf-metric-color', window.pdfConfig.modoGrises ? 'Escala de Grises (B&N)' : 'Color (RGB)');
    setTxt('pdf-metric-items', `${totalProductos.toLocaleString('es-AR')} Visibles`);

    const mbEstimado = Math.max(0.2, (totalPaginas * 0.35 + totalProductos * 0.04)).toFixed(1);
    setTxt('pdf-metric-weight', `~${mbEstimado} MB`);

    const selPng = document.getElementById('pdf-png-page-select');
    if (selPng) {
        const valorPrevio = selPng.value || 'all';
        const opciones = [
            `<option value="all">Todas las páginas (ZIP • ${totalPaginas} ${totalPaginas === 1 ? 'hoja' : 'hojas'})</option>`
        ];

        listaHojas.forEach((hoja, idx) => {
            const num = idx + 1;
            const tipoTxt = hoja.tipo === 'portada'
                ? 'Portada'
                : (hoja.tipo === 'cierre' ? 'Hoja de Cierre' : 'Productos');
            opciones.push(`<option value="${num}">Página ${num} — ${tipoTxt}</option>`);
        });

        selPng.innerHTML = opciones.join('');
        if (Array.from(selPng.options).some(o => o.value === valorPrevio)) {
            selPng.value = valorPrevio;
        } else {
            selPng.value = 'all';
        }
        actualizarEtiquetaBotonPngPdf();
    }
}

function actualizarEtiquetaBotonPngPdf() {
    const selPng = document.getElementById('pdf-png-page-select');
    const btnPng = document.getElementById('btn-export-png-zip');
    const badgePng = document.getElementById('pdf-png-mode-badge');
    if (!selPng || !btnPng) return;

    const val = selPng.value || 'all';
    if (val === 'all') {
        btnPng.textContent = '📦 Exportar todas en ZIP';
        btnPng.dataset.originalText = btnPng.textContent;
        if (badgePng) badgePng.textContent = 'ZIP';
    } else {
        btnPng.textContent = `🖼️ Descargar Página ${val} (PNG HD)`;
        btnPng.dataset.originalText = btnPng.textContent;
        if (badgePng) badgePng.textContent = 'PNG HD';
    }
}

function escaparHtmlPdf(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/* ==========================================================================
   ETAPA 4: MOTOR REAL DE EXPORTACIÓN (PDF HD, PDF WHATSAPP Y PNGs EN ZIP/HD)
   CON SISTEMA ANTI-FALLO DE IMÁGENES (SIN REEMPLAZOS FALSOS)
   ========================================================================== */
let exportacionEnCurso = false;

function obtenerSlugCatalogoPdf() {
    const base = (window.pdfConfig.headerNombre || 'catalogo')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    return base || 'catalogo';
}

function alternarEstadoBotonesExportacion(deshabilitar, btnActivo = null, textoActivo = '') {
    const ids = ['btn-export-pdf-hd', 'btn-export-pdf-wa', 'btn-export-png-zip'];
    ids.forEach(id => {
        const btn = document.getElementById(id);
        if (!btn) return;
        if (deshabilitar) {
            if (!btn.dataset.originalText) btn.dataset.originalText = btn.textContent;
            btn.disabled = true;
            if (btn === btnActivo && textoActivo) btn.textContent = textoActivo;
        } else {
            btn.disabled = false;
            if (btn.dataset.originalText) btn.textContent = btn.dataset.originalText;
        }
    });
}

function cargarElementoImagen(url, usarCors = false) {
    return new Promise((resolve) => {
        if (!url) return resolve(null);

        const img = new Image();
        if (usarCors) img.crossOrigin = 'anonymous';

        const timeout = setTimeout(() => resolve(null), 9000);

        img.onload = async () => {
            clearTimeout(timeout);
            try {
                if (typeof img.decode === 'function') await img.decode();
            } catch (_) { /* continuar */ }
            resolve(img.naturalWidth > 0 ? img : null);
        };

        img.onerror = () => {
            clearTimeout(timeout);
            resolve(null);
        };

        img.src = url;
    });
}

async function descargarImagenComoDataUrl(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);

    try {
        const resp = await fetch(url, { mode: 'cors', signal: controller.signal });
        if (!resp.ok) return null;

        const blob = await resp.blob();
        if (!blob || blob.size === 0) return null;

        if (blob.type && !blob.type.startsWith('image/') && blob.type !== 'application/octet-stream') {
            return null;
        }

        return await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
        });
    } catch (_) {
        return null;
    } finally {
        clearTimeout(timeout);
    }
}

async function cargarImagenSeguraParaCanvas(src, cacheImagenes = null) {
    if (!src) return null;

    if (cacheImagenes && cacheImagenes.has(src)) {
        return cacheImagenes.get(src);
    }

    let resultado = null;

    if (src.startsWith('data:') || src.startsWith('blob:')) {
        resultado = await cargarElementoImagen(src, false);
        if (cacheImagenes) cacheImagenes.set(src, resultado);
        return resultado;
    }

    let urlAbsoluta = src;
    try {
        urlAbsoluta = new URL(src, window.location.href).href;
    } catch (_) { /* mantener src */ }

    if (urlAbsoluta.startsWith(window.location.origin)) {
        resultado = await cargarElementoImagen(urlAbsoluta, false);
        if (cacheImagenes) cacheImagenes.set(src, resultado);
        return resultado;
    }

    const dataDirecta = await descargarImagenComoDataUrl(urlAbsoluta);
    if (dataDirecta) {
        resultado = await cargarElementoImagen(dataDirecta, false);
    }
    if (!resultado) {
        resultado = await cargarElementoImagen(urlAbsoluta, true);
    }

    if (!resultado && /^https?:\/\//i.test(urlAbsoluta)) {
        const puentes = [
            `https://wsrv.nl/?url=${encodeURIComponent(urlAbsoluta)}&output=png`,
            `https://corsproxy.io/?${encodeURIComponent(urlAbsoluta)}`
        ];

        for (const urlPuente of puentes) {
            const dataPuente = await descargarImagenComoDataUrl(urlPuente);
            if (!dataPuente) continue;

            const imgPuente = await cargarElementoImagen(dataPuente, false);
            if (imgPuente) {
                resultado = imgPuente;
                break;
            }
        }
    }

    if (cacheImagenes) cacheImagenes.set(src, resultado);
    return resultado;
}

async function prepararImagenesParaExportacion(sheetEl, escala, cacheImagenes, erroresImagenes) {
    const imgs = Array.from(sheetEl.querySelectorAll('img'));
    const factor = Math.min(3, Math.max(1.5, Number(escala) || 2));

    for (const imgEl of imgs) {
        const srcOriginal = imgEl.getAttribute('src');
        if (!srcOriginal) continue;

        const imgCargada = await cargarImagenSeguraParaCanvas(srcOriginal, cacheImagenes);

        if (!imgCargada) {
            const nombreRef = imgEl.getAttribute('alt') || 'Imagen externa';
            console.warn('No se pudo exportar la imagen original:', nombreRef, srcOriginal);
            if (erroresImagenes) erroresImagenes.add(nombreRef);
            imgEl.style.display = 'none';
            continue;
        }

        const natW = imgCargada.naturalWidth;
        const natH = imgCargada.naturalHeight;
        if (!natW || !natH) continue;

        const estilos = getComputedStyle(imgEl);
        const padX = (parseFloat(estilos.paddingLeft) || 0) + (parseFloat(estilos.paddingRight) || 0);
        const padY = (parseFloat(estilos.paddingTop) || 0) + (parseFloat(estilos.paddingBottom) || 0);
        let rect = imgEl.getBoundingClientRect();
        let boxW = Math.round(rect.width - padX);
        let boxH = Math.round(rect.height - padY);

        if ((boxW <= 2 || boxH <= 2) && imgEl.parentElement) {
            const pRect = imgEl.parentElement.getBoundingClientRect();
            const pEst = getComputedStyle(imgEl.parentElement);
            const pPadX = (parseFloat(pEst.paddingLeft) || 0) + (parseFloat(pEst.paddingRight) || 0);
            const pPadY = (parseFloat(pEst.paddingTop) || 0) + (parseFloat(pEst.paddingBottom) || 0);
            if (boxW <= 2) boxW = Math.round(pRect.width - pPadX);
            if (boxH <= 2) boxH = Math.round(pRect.height - pPadY);
        }

        if (boxW <= 2 || boxH <= 2) {
            const maxW = parseFloat(estilos.maxWidth) || natW;
            const maxH = parseFloat(estilos.maxHeight) || natH;
            const escAuto = Math.min(1, maxW / natW, maxH / natH);
            boxW = Math.max(1, Math.round(natW * escAuto));
            boxH = Math.max(1, Math.round(natH * escAuto));
        }

        const fit = estilos.objectFit || 'contain';
        const pos = (estilos.objectPosition || '50% 50%').toLowerCase();

        const ratio = fit === 'cover'
            ? Math.max(boxW / natW, boxH / natH)
            : Math.min(boxW / natW, boxH / natH);

        const drawW = natW * ratio;
        const drawH = natH * ratio;

        let dx = (boxW - drawW) / 2;
        if (pos.startsWith('0%') || pos.startsWith('left')) {
            dx = 0;
        } else if (pos.startsWith('100%') || pos.startsWith('right')) {
            dx = boxW - drawW;
        }
        const dy = (boxH - drawH) / 2;

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(boxW * factor));
        canvas.height = Math.max(1, Math.round(boxH * factor));

        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(
            imgCargada,
            dx * factor,
            dy * factor,
            drawW * factor,
            drawH * factor
        );

        try {
            const dataUrlEncuadrada = canvas.toDataURL('image/png');
            await new Promise((resolve) => {
                imgEl.onload = resolve;
                imgEl.onerror = resolve;
                imgEl.style.display = 'block';
                imgEl.style.width = `${boxW}px`;
                imgEl.style.height = `${boxH}px`;
                imgEl.style.objectFit = 'fill';
                imgEl.style.objectPosition = 'center center';
                imgEl.src = dataUrlEncuadrada;
            });
            try {
                if (typeof imgEl.decode === 'function') await imgEl.decode();
            } catch (_) { /* continuar */ }
        } catch (err) {
            console.warn('No se pudo convertir imagen a DataURL encuadrado:', err);
            const nombreRef = imgEl.getAttribute('alt') || 'Imagen externa';
            if (erroresImagenes) erroresImagenes.add(nombreRef);
            imgEl.style.display = 'none';
        }
    }
}

function convertirCanvasAEscalaDeGrises(canvas) {
    const ctx = canvas.getContext('2d');
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    for (let i = 0; i < data.length; i += 4) {
        let gris = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        gris = Math.min(255, Math.max(0, (gris - 128) * 1.06 + 128));
        data[i] = gris;
        data[i + 1] = gris;
        data[i + 2] = gris;
    }

    ctx.putImageData(imgData, 0, 0);
}

async function capturarTodasLasHojasEnCanvas(escala, onProgreso, indicesSeleccionados = null) {
    if (typeof html2canvas !== 'function') {
        throw new Error('No se cargó la librería html2canvas. Verifica tu conexión a internet.');
    }

    const { hojas } = construirListaCompletaHojasPdf();
    const totalPaginas = hojas.length;
    const indicesAProcesar = Array.isArray(indicesSeleccionados)
        ? indicesSeleccionados.filter(idx => idx >= 0 && idx < totalPaginas)
        : hojas.map((_, idx) => idx);

    const sandbox = document.createElement('div');
    sandbox.style.position = 'fixed';
    sandbox.style.left = '-10000px';
    sandbox.style.top = '0';
    sandbox.style.zIndex = '-1';
    sandbox.style.pointerEvents = 'none';
    document.body.appendChild(sandbox);

    const canvases = [];
    const cacheImagenes = new Map();
    const erroresImagenes = new Set();

    try {
        for (let k = 0; k < indicesAProcesar.length; k++) {
            const idxHoja = indicesAProcesar[k];
            if (typeof onProgreso === 'function') onProgreso(k + 1, indicesAProcesar.length);

            const hoja = hojas[idxHoja];
            const numPag = idxHoja + 1;
            let htmlHoja = '';

            if (hoja.tipo === 'portada') htmlHoja = construirHtmlPortadaA4(numPag, totalPaginas);
            else if (hoja.tipo === 'cierre') htmlHoja = construirHtmlCierreA4(numPag, totalPaginas);
            else htmlHoja = construirHtmlHojaA4(hoja.items, numPag, totalPaginas);

            sandbox.innerHTML = htmlHoja;
            const sheetEl = sandbox.firstElementChild;
            if (!sheetEl) continue;

            sheetEl.classList.remove('grayscale-mode');
            sheetEl.style.boxShadow = 'none';
            sheetEl.style.borderRadius = '0';

            await prepararImagenesParaExportacion(sheetEl, escala, cacheImagenes, erroresImagenes);

            const canvas = await html2canvas(sheetEl, {
                scale: escala,
                useCORS: true,
                allowTaint: false,
                backgroundColor: window.pdfConfig.colorHoja || '#ffffff',
                logging: false
            });

            if (window.pdfConfig.modoGrises) {
                convertirCanvasAEscalaDeGrises(canvas);
            }

            canvases.push(canvas);
        }
    } finally {
        document.body.removeChild(sandbox);
    }

    return { canvases, imagenesFallidas: Array.from(erroresImagenes) };
}

function notificarImagenesFallidasSiHubo(imagenesFallidas) {
    if (!imagenesFallidas || imagenesFallidas.length === 0) return;
    alert(
        `⚠️ El archivo se exportó, pero no se pudo acceder a la imagen externa de:\n\n• ${imagenesFallidas.join('\n• ')}\n\nSolución: edita esos productos en Inventario y sube o pega la imagen desde tu equipo para guardarla en Bóveda Local.`
    );
}

async function exportarCatalogoPdf(modo) {
    if (exportacionEnCurso) return;

    const jsPDFCtor = window.jspdf?.jsPDF;
    if (!jsPDFCtor) {
        alert('No se cargó la librería jsPDF. Recarga la página con conexión a internet.');
        return;
    }

    const esWhatsApp = modo === 'whatsapp';
    const btnActivo = document.getElementById(esWhatsApp ? 'btn-export-pdf-wa' : 'btn-export-pdf-hd');
    const escala = esWhatsApp ? 1.35 : 2.1;
    const calidadJpeg = esWhatsApp ? 0.72 : 0.94;
    const orientacion = window.pdfConfig.orientacion === 'landscape' ? 'l' : 'p';

    exportacionEnCurso = true;
    alternarEstadoBotonesExportacion(true, btnActivo, '⏳ Preparando catálogo...');

    try {
        const { canvases, imagenesFallidas } = await capturarTodasLasHojasEnCanvas(escala, (actual, total) => {
            if (btnActivo) btnActivo.textContent = `⏳ Generando hoja ${actual} de ${total}...`;
        });

        if (canvases.length === 0) {
            alert('No hay hojas para exportar.');
            return;
        }

        const pdf = new jsPDFCtor({
            orientation: orientacion,
            unit: 'mm',
            format: 'a4',
            compress: true
        });

        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();

        canvases.forEach((canvas, idx) => {
            if (idx > 0) pdf.addPage('a4', orientacion);
            const imgData = canvas.toDataURL('image/jpeg', calidadJpeg);
            pdf.addImage(imgData, 'JPEG', 0, 0, pageW, pageH, undefined, esWhatsApp ? 'FAST' : 'SLOW');
        });

        const sufijoBn = window.pdfConfig.modoGrises ? '-bn' : '';
        const sufijoModo = esWhatsApp ? '-whatsapp' : '-hd';
        const nombreArchivo = `catalogo-${obtenerSlugCatalogoPdf()}${sufijoModo}${sufijoBn}.pdf`;

        pdf.save(nombreArchivo);
        notificarImagenesFallidasSiHubo(imagenesFallidas);
    } catch (err) {
        console.error('Error exportando PDF:', err);
        alert('No se pudo generar el PDF. Revisa la consola (F12) para ver el detalle.');
    } finally {
        exportacionEnCurso = false;
        alternarEstadoBotonesExportacion(false);
        actualizarEtiquetaBotonPngPdf();
    }
}

async function exportarCatalogoPngZip() {
    if (exportacionEnCurso) return;

    const selPng = document.getElementById('pdf-png-page-select');
    const seleccion = selPng ? selPng.value : 'all';
    const esHojaUnica = seleccion !== 'all';
    const numPaginaElegida = esHojaUnica ? parseInt(seleccion, 10) : null;

    if (!esHojaUnica && typeof JSZip !== 'function') {
        alert('No se cargó la librería JSZip. Recarga la página con conexión a internet.');
        return;
    }

    const btnActivo = document.getElementById('btn-export-png-zip');
    exportacionEnCurso = true;
    alternarEstadoBotonesExportacion(
        true,
        btnActivo,
        esHojaUnica ? `⏳ Generando Página ${numPaginaElegida} HD...` : '⏳ Capturando láminas...'
    );

    try {
        const escala = esHojaUnica ? 2.5 : 2;
        const indices = esHojaUnica ? [numPaginaElegida - 1] : null;

        const { canvases, imagenesFallidas } = await capturarTodasLasHojasEnCanvas(
            escala,
            (actual, total) => {
                if (btnActivo) {
                    btnActivo.textContent = esHojaUnica
                        ? `⏳ Renderizando Página ${numPaginaElegida} HD...`
                        : `⏳ Exportando PNG ${actual} de ${total}...`;
                }
            },
            indices
        );

        if (canvases.length === 0) {
            alert('No hay hojas para exportar.');
            return;
        }

        const sufijoBn = window.pdfConfig.modoGrises ? '-bn' : '';

        if (esHojaUnica) {
            const blob = await new Promise(resolve => canvases[0].toBlob(resolve, 'image/png'));
            const numStr = String(numPaginaElegida).padStart(2, '0');
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = `catalogo-${obtenerSlugCatalogoPdf()}-pagina-${numStr}${sufijoBn}.png`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 5000);
            notificarImagenesFallidasSiHubo(imagenesFallidas);
            return;
        }

        if (btnActivo) btnActivo.textContent = '📦 Comprimiendo ZIP...';
        const zip = new JSZip();
        const carpeta = zip.folder(`catalogo-${obtenerSlugCatalogoPdf()}`);

        for (let i = 0; i < canvases.length; i++) {
            const blob = await new Promise(resolve => canvases[i].toBlob(resolve, 'image/png'));
            const num = String(i + 1).padStart(2, '0');
            carpeta.file(`pagina-${num}.png`, blob);
        }

        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(zipBlob);
        link.download = `catalogo-${obtenerSlugCatalogoPdf()}-pngs${sufijoBn}.zip`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 5000);
        notificarImagenesFallidasSiHubo(imagenesFallidas);
    } catch (err) {
        console.error('Error exportando PNG:', err);
        alert('No se pudo generar la exportación PNG. Revisa la consola (F12) para ver el detalle.');
    } finally {
        exportacionEnCurso = false;
        alternarEstadoBotonesExportacion(false);
        actualizarEtiquetaBotonPngPdf();
    }
}
