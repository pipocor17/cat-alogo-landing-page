/* ==========================================================================
   MÓDULO: FICHA / DETALLE DE PRODUCTO EN PUNTO DE VENTA (MODO MOSTRADOR)
   - Galería vertical + Visor con Zoom interactivo (clic y paneo)
   - Selector visual de Variantes en chips (color, precio, oferta y stock)
   - Simulador automático de precios por Medio de Pago (MediosPagoEngine)
   - Descripción, Ficha Técnica y Compartir por WhatsApp (con link Cat-Web)
   - Bloque "Info Interna" oculto por defecto (respeta permisos de Modo Equipo)
   - Agregar directo al Ticket (enteros o balanza decimal) + Navegación ← / →
   ========================================================================== */
(function () {
    const STYLE_ID = 'cat-pos-detalle-styles';
    const MODAL_ID = 'modal-pos-detalle-prod';

    const st = {
        prodId: null,
        varIdx: null,
        imgIdx: 0,
        imagenes: [],
        cantidad: 1,
        zoomActivo: false,
        listaIds: [],
        onAgregar: null
    };

    function esc(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function fmtMoneda(val) {
        const n = Number(val) || 0;
        return `$${n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
    }

    function obtenerProductos() {
        if (Array.isArray(window.bovedaProductos) && window.bovedaProductos.length > 0) {
            return window.bovedaProductos;
        }
        try {
            return JSON.parse(localStorage.getItem('cat_alogo_productos_v1') || '[]');
        } catch {
            return [];
        }
    }

    function abrevUnidad(u) {
        if (typeof window.obtenerAbrevUnidad === 'function') return window.obtenerAbrevUnidad(u);
        return 'u.';
    }

    function fmtCant(val, fam, u) {
        if (typeof window.formatearStockProducto === 'function') {
            return window.formatearStockProducto(val, fam, u);
        }
        return String(Math.round((Number(val) || 0) * 1000) / 1000);
    }

    function esBalanza(prod) {
        const fam = String(prod?.familiaMedicion || prod?.familia || '').toLowerCase();
        if (['peso', 'longitud', 'volumen', 'superficie'].includes(fam)) return true;
        const ab = String(abrevUnidad(prod?.unidadMedida) || '').toLowerCase();
        return ['kg', 'g', 'l', 'ml', 'm', 'cm', 'm²', 'm2'].includes(ab);
    }

    function puedeVerInfoInterna() {
        const eq = window.CatAlogoEquipo;
        if (!eq || typeof eq.estaActivo !== 'function' || !eq.estaActivo()) return true;
        const op = eq.obtenerOperadorActivo?.();
        if (!op) return false;
        const rol = String(op.rol || op.tipo || '').toLowerCase();
        if (rol === 'dueno' || rol === 'dueño' || rol === 'admin' || op.esDueno) return true;
        if (typeof eq.tienePermiso === 'function') {
            return Boolean(eq.tienePermiso('verFinanzas') || eq.tienePermiso('verCostos'));
        }
        return false;
    }

    function obtenerInfoActual(prod, varIdx) {
        const fallback = window.CAT_PLACEHOLDER_PRODUCTO_SVG || '../img/producto.png';
        const normP = Number(prod?.precioNormal ?? prod?.precio) || 0;
        const ofP = Number(prod?.precioOferta) || 0;
        const costoP = Math.max(0, Number(prod?.precioCosto ?? prod?.precio_costo) || 0);

        if (varIdx !== null && varIdx !== undefined && Array.isArray(prod?.variantesDetalle) && prod.variantesDetalle[varIdx]) {
            const v = prod.variantesDetalle[varIdx];
            const pvNorm = (v.precio !== undefined && v.precio !== null && !isNaN(Number(v.precio)) && Number(v.precio) > 0)
                ? Number(v.precio)
                : normP;
            const pvOf = Number(v.precioOferta) || 0;
            const tieneOferta = pvOf > 0 && pvOf < pvNorm;
            const costoV = (v.precioCosto !== undefined && v.precioCosto !== null && Number(v.precioCosto) > 0)
                ? Number(v.precioCosto)
                : costoP;
            return {
                variante: v,
                sku: v.sku || prod.sku || '—',
                precioNormal: pvNorm,
                precioOferta: pvOf,
                tieneOferta,
                precioFinal: tieneOferta ? pvOf : pvNorm,
                costoUnit: costoV,
                stock: Math.max(0, Number(v.stock) || 0),
                imgPropia: (typeof v.imagen_url === 'string' && v.imagen_url.trim()) ? v.imagen_url.trim() : '',
                fallback
            };
        }

        function obtenerInfoActual(prod, varIdx) {
        const fallback = window.CAT_PLACEHOLDER_PRODUCTO_SVG || '../img/producto.png';
        const normP = Number(prod?.precioNormal ?? prod?.precio) || 0;
        const ofP = Number(prod?.precioOferta) || 0;
        const costoP = Math.max(0, Number(prod?.precioCosto ?? prod?.precio_costo) || 0);
        const mayP = Math.max(0, Number(prod?.precioMayorista) || 0);
        const mayMin = Math.max(0, Number(prod?.mayoristaMinCant) || 0);
        const mayComb = prod?.mayoristaCombinarVariantes !== false;

        if (varIdx !== null && varIdx !== undefined && Array.isArray(prod?.variantesDetalle) && prod.variantesDetalle[varIdx]) {
            const v = prod.variantesDetalle[varIdx];
            const pvNorm = (v.precio !== undefined && v.precio !== null && !isNaN(Number(v.precio)) && Number(v.precio) > 0)
                ? Number(v.precio)
                : normP;
            const pvOf = Number(v.precioOferta) || 0;
            const tieneOferta = pvOf > 0 && pvOf < pvNorm;
            const costoV = (v.precioCosto !== undefined && v.precioCosto !== null && Number(v.precioCosto) > 0)
                ? Number(v.precioCosto)
                : costoP;
            const mayV = (Number(v.precioMayorista) > 0) ? Number(v.precioMayorista) : mayP;
            return {
                variante: v,
                sku: v.sku || prod.sku || '—',
                precioNormal: pvNorm,
                precioOferta: pvOf,
                tieneOferta,
                precioFinal: tieneOferta ? pvOf : pvNorm,
                precioMayorista: mayV,
                mayoristaMinCant: mayMin,
                mayoristaCombinarVariantes: mayComb,
                costoUnit: costoV,
                stock: Math.max(0, Number(v.stock) || 0),
                imgPropia: (typeof v.imagen_url === 'string' && v.imagen_url.trim()) ? v.imagen_url.trim() : '',
                fallback
            };
        }

        const tieneOfertaP = ofP > 0 && ofP < normP;
        return {
            variante: null,
            sku: prod?.sku || '—',
            precioNormal: normP,
            precioOferta: ofP,
            tieneOferta: tieneOfertaP,
            precioFinal: tieneOfertaP ? ofP : normP,
            precioMayorista: mayP,
            mayoristaMinCant: mayMin,
            mayoristaCombinarVariantes: mayComb,
            costoUnit: costoP,
            stock: Math.max(0, Number(prod?.stock) || 0),
            imgPropia: '',
            fallback
        };
    }

    function obtenerClienteActualPos() {
        const cid = window.posState?.clienteId;
        if (!cid) return null;
        try {
            const lista = JSON.parse(localStorage.getItem('cat_alogo_clientes_v1') || '[]');
            return Array.isArray(lista) ? (lista.find(c => String(c.id) === String(cid)) || null) : null;
        } catch {
            return null;
        }
    }

    function calcularSubtotalCta(prod, info) {
        if (window.CatAlogoMayorista?.resolverTarifaItem) {
            const res = window.CatAlogoMayorista.resolverTarifaItem({
                prod,
                varIdx: st.varIdx,
                cantidad: st.cantidad,
                cliente: obtenerClienteActualPos(),
                modoManual: null
            });
            return {
                precioUnit: res.precioFinal,
                esMayorista: res.esMayorista,
                subtotal: Math.round(res.precioFinal * st.cantidad * 100) / 100
            };
        }
        return {
            precioUnit: info.precioFinal,
            esMayorista: false,
            subtotal: Math.round(info.precioFinal * st.cantidad * 100) / 100
        };
        }
    }

    function construirListaImagenes(prod, varIdx) {
        const fallback = window.CAT_PLACEHOLDER_PRODUCTO_SVG || '../img/producto.png';
        const esValida = (s) => {
            const t = String(s || '').trim();
            return t.length > 0 && !t.includes('producto.png');
        };

        const urls = [];
        const agregarUnica = (u) => {
            if (esValida(u) && !urls.includes(u.trim())) urls.push(u.trim());
        };

        // 1. Foto propia de la variante seleccionada (si tiene)
        if (varIdx !== null && Array.isArray(prod?.variantesDetalle) && prod.variantesDetalle[varIdx]) {
            agregarUnica(prod.variantesDetalle[varIdx].imagen_url);
        }
        // 2. Galería principal del producto
        if (Array.isArray(prod?.imagenes)) {
            prod.imagenes.forEach(agregarUnica);
        }
        agregarUnica(prod?.imagen_url);
        // 3. Otras fotos de variantes
        if (Array.isArray(prod?.variantesDetalle)) {
            prod.variantesDetalle.forEach(v => agregarUnica(v?.imagen_url));
        }

        return urls.length > 0 ? urls : [fallback];
    }

    function obtenerLinkCatWebProducto() {
        try {
            const webCfg = JSON.parse(localStorage.getItem('cat_alogo_web_config_v1') || 'null');
            if (!webCfg) return '';
            const rawDom = String(webCfg.baseUrl || webCfg.dominio || '').trim();
            const dom = (rawDom && !/catalogo-web-chi\.vercel\.app/i.test(rawDom) ? rawDom : 'https://cat-alogo.com').replace(/\/+$/, '');
            const slug = String(webCfg.slug || '').trim();
            if (!slug) return '';
            return `${dom}/${slug}`;
        } catch {
            return '';
        }
    }

    function inyectarEstilos() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            /* Botón "Ver" (ficha de producto) en las tarjetas del catálogo POS */
            .pos-prod-card {
                position: relative;
            }
            .pos-prod-card .pos-info-btn {
                position: absolute;
                top: 86px;
                left: 8px;
                z-index: 4;
                height: 26px;
                padding: 0 9px;
                border-radius: 999px;
                border: 1px solid rgba(203, 213, 225, 0.95);
                background: rgba(255, 255, 255, 0.94);
                color: #0f172a;
                font-family: Inter, system-ui, -apple-system, sans-serif;
                font-size: 11px;
                font-weight: 800;
                letter-spacing: 0.01em;
                line-height: 1;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 4px;
                cursor: pointer;
                backdrop-filter: blur(6px);
                box-shadow: 0 2px 8px rgba(15, 23, 42, 0.16);
                transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease, transform 0.14s ease;
            }
            .pos-prod-card .pos-info-btn svg {
                flex-shrink: 0;
            }
            .pos-prod-card .pos-info-btn:hover {
                background: #047857;
                border-color: #047857;
                color: #ffffff;
                transform: translateY(-1px);
                box-shadow: 0 4px 10px rgba(4, 120, 87, 0.28);
            }
            /* Vista Lista: integrado en la fila a la izquierda, 100% separado de Agregar */
            .pos-products-grid.view-list .pos-info-btn {
                position: static;
                transform: none;
                height: 26px;
                width: 26px;
                padding: 0;
                flex-shrink: 0;
                box-shadow: none;
            }
            .pos-products-grid.view-list .pos-info-btn:hover {
                transform: scale(1.08);
            }

            /* Vista Cuadrícula Rápida (sin foto): al lado del pin arriba a la derecha */
            .pos-products-grid.view-compact .pos-info-btn {
                top: 6px;
                bottom: auto;
                left: auto;
                right: 32px;
                transform: none;
                height: 22px;
                width: 22px;
                padding: 0;
                box-shadow: none;
            }
            .pos-products-grid.view-compact .pos-info-btn:hover {
                transform: scale(1.08);
            }

            /* Vista Recuadros Mini (4-5 por fila): botón compacto sobre la esquina inferior izquierda de la foto */
            .pos-products-grid.view-grid-mini .pos-info-btn {
                top: 58px;
                left: 6px;
                height: 22px;
                width: 22px;
                padding: 0;
            }

            .pos-products-grid.view-list .pos-info-btn span,
            .pos-products-grid.view-compact .pos-info-btn span,
            .pos-products-grid.view-grid-mini .pos-info-btn span {
                display: none;
            }
            body.cat-dark-mode .pos-prod-card .pos-info-btn {
                background: rgba(15, 23, 42, 0.88);
                border-color: #475569;
                color: #f8fafc;
            }
            body.cat-dark-mode .pos-prod-card .pos-info-btn:hover {
                background: #047857;
                border-color: #10b981;
                color: #ffffff;
            }
            .pos-prod-card .pos-prod-img-wrap,
            .pos-prod-card .pos-prod-name {
                cursor: pointer;
            }
            .pos-prod-card .pos-prod-name:hover {
                color: #047857;
            }

            /* Modal de Detalle de Producto */
            .pdet-overlay {
                position: fixed;
                inset: 0;
                z-index: 10040;
                background: rgba(15, 23, 42, 0.7);
                backdrop-filter: blur(4px);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 1rem;
                font-family: Inter, system-ui, -apple-system, sans-serif;
            }
            .pdet-overlay.active { display: flex; }

            .pdet-modal {
                width: 100%;
                max-width: 980px;
                max-height: 92vh;
                background: #ffffff;
                border-radius: 20px;
                box-shadow: 0 26px 70px rgba(15, 23, 42, 0.35);
                border: 1px solid #e2e8f0;
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }

            .pdet-topbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 0.75rem 1.15rem;
                background: #f8fafc;
                border-bottom: 1px solid #e2e8f0;
                gap: 0.6rem;
            }
            .pdet-breadcrumb {
                display: flex;
                align-items: center;
                gap: 0.45rem;
                font-size: 0.75rem;
                font-weight: 700;
                color: #64748b;
                flex-wrap: wrap;
            }
            .pdet-cat-pill {
                background: #e0e7ff;
                color: #3730a3;
                padding: 2px 9px;
                border-radius: 999px;
                font-size: 0.72rem;
                font-weight: 800;
            }
            .pdet-top-actions {
                display: flex;
                align-items: center;
                gap: 0.4rem;
            }
            .pdet-nav-btn {
                height: 30px;
                padding: 0 0.65rem;
                border-radius: 8px;
                border: 1px solid #cbd5e1;
                background: #ffffff;
                color: #334155;
                font-size: 0.75rem;
                font-weight: 800;
                cursor: pointer;
                font-family: inherit;
            }
            .pdet-nav-btn:hover:not(:disabled) { background: #f1f5f9; border-color: #94a3b8; }
            .pdet-nav-btn:disabled { opacity: 0.4; cursor: not-allowed; }
            .pdet-close-btn {
                width: 32px;
                height: 32px;
                border-radius: 999px;
                border: 1px solid #cbd5e1;
                background: #ffffff;
                color: #475569;
                font-weight: 800;
                cursor: pointer;
            }
            .pdet-close-btn:hover { background: #fee2e2; color: #b91c1c; border-color: #fca5a5; }

            .pdet-body {
                display: grid;
                grid-template-columns: 1.08fr 1fr;
                overflow: hidden;
                flex: 1;
                min-height: 0;
            }

            /* Columna izquierda: Galería vertical + Visor */
            .pdet-gallery-col {
                display: flex;
                gap: 0.75rem;
                padding: 1.15rem;
                background: #f8fafc;
                border-right: 1px solid #e2e8f0;
                align-items: flex-start;
                min-height: 0;
                overflow-y: auto;
            }
            @media (max-width: 820px) {
                .pdet-body {
                    grid-template-columns: 1fr;
                    overflow-y: auto;
                }
                .pdet-gallery-col {
                    border-right: none;
                    border-bottom: 1px solid #e2e8f0;
                    overflow-y: visible;
                }
                .pdet-info-col {
                    overflow-y: visible;
                }
            }
            @media (max-width: 600px) {
                .pdet-gallery-col { flex-direction: column-reverse; min-height: auto; }
            }

            .pdet-thumbs-col {
                display: flex;
                flex-direction: column;
                gap: 0.5rem;
                width: 66px;
                max-height: 430px;
                overflow-y: auto;
                flex-shrink: 0;
            }
            @media (max-width: 600px) {
                .pdet-thumbs-col { flex-direction: row; width: 100%; overflow-x: auto; }
            }
            .pdet-thumb-btn {
                width: 62px;
                height: 62px;
                padding: 3px;
                border-radius: 10px;
                border: 2px solid #cbd5e1;
                background: #ffffff;
                cursor: pointer;
                overflow: hidden;
                flex-shrink: 0;
                transition: border-color 0.15s ease, transform 0.12s ease;
            }
            .pdet-thumb-btn img {
                width: 100%;
                height: 100%;
                object-fit: cover;
                border-radius: 6px;
            }
            .pdet-thumb-btn.active {
                border-color: #047857;
                box-shadow: 0 0 0 2px rgba(4, 120, 87, 0.22);
            }

            .pdet-stage-wrap {
                flex: 1;
                display: flex;
                flex-direction: column;
                gap: 0.55rem;
                width: 100%;
            }
            .pdet-main-img-box {
                position: relative;
                width: 100%;
                aspect-ratio: 1 / 1;
                max-height: 430px;
                background: #ffffff;
                border: 1px solid #e2e8f0;
                border-radius: 14px;
                overflow: hidden;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: zoom-in;
            }
            .pdet-main-img-box.is-zoomed { cursor: zoom-out; }
            .pdet-main-img-box img {
                max-width: 100%;
                max-height: 100%;
                object-fit: contain;
                transition: transform 0.2s ease;
                user-select: none;
            }
            .pdet-main-img-box.is-zoomed img {
                transform: scale(2.05);
            }
            .pdet-zoom-hint {
                position: absolute;
                bottom: 8px;
                right: 8px;
                background: rgba(15, 23, 42, 0.68);
                color: #ffffff;
                font-size: 0.68rem;
                font-weight: 700;
                padding: 3px 8px;
                border-radius: 999px;
                pointer-events: none;
            }
            .pdet-offer-badge {
                position: absolute;
                top: 10px;
                left: 10px;
                background: #dc2626;
                color: #ffffff;
                font-size: 0.72rem;
                font-weight: 900;
                padding: 4px 10px;
                border-radius: 999px;
                box-shadow: 0 3px 10px rgba(220, 38, 38, 0.3);
            }

            /* Columna derecha: Información, Variantes, Medios de Pago y CTA */
            .pdet-info-col {
                padding: 1.15rem 1.3rem;
                overflow-y: auto;
                overscroll-behavior: contain;
                min-height: 0;
                display: flex;
                flex-direction: column;
                gap: 0.85rem;
                background: #ffffff;
            }
            .pdet-info-col > * {
                flex-shrink: 0;
            }
            .pdet-title-block h2 {
                margin: 0;
                font-size: 1.28rem;
                font-weight: 900;
                color: #0f172a;
                line-height: 1.22;
            }
            .pdet-meta-row {
                display: flex;
                align-items: center;
                gap: 0.5rem;
                flex-wrap: wrap;
                margin-top: 0.35rem;
                font-size: 0.74rem;
                color: #64748b;
                font-weight: 600;
            }
            .pdet-stock-pill {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 2px 9px;
                border-radius: 999px;
                font-size: 0.72rem;
                font-weight: 800;
            }
            .pdet-stock-pill.ok  { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
            .pdet-stock-pill.low { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
            .pdet-stock-pill.out { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }

            .pdet-price-block {
                display: flex;
                align-items: baseline;
                gap: 0.55rem;
                flex-wrap: wrap;
                padding: 0.75rem 0.9rem;
                border-radius: 12px;
                background: #f0fdf4;
                border: 1px solid #bbf7d0;
            }
            .pdet-price-main {
                font-size: 1.7rem;
                font-weight: 900;
                color: #047857;
                line-height: 1;
            }
            .pdet-price-unit {
                font-size: 0.82rem;
                font-weight: 700;
                color: #475569;
            }
            .pdet-price-old {
                font-size: 0.95rem;
                color: #94a3b8;
                text-decoration: line-through;
                font-weight: 700;
            }
            .pdet-mayorista-tag {
                width: 100%;
                margin-top: 0.25rem;
                font-size: 0.74rem;
                font-weight: 700;
                color: #1d4ed8;
            }

            .pdet-sec-label {
                display: block;
                font-size: 0.72rem;
                font-weight: 800;
                color: #475569;
                text-transform: uppercase;
                letter-spacing: 0.04em;
                margin-bottom: 0.4rem;
            }

            /* Variantes en chips visuales */
            .pdet-vars-grid {
                display: flex;
                flex-wrap: wrap;
                gap: 0.42rem;
            }
            .pdet-var-chip {
                display: inline-flex;
                align-items: center;
                gap: 0.4rem;
                padding: 0.42rem 0.72rem;
                border-radius: 10px;
                border: 1.5px solid #cbd5e1;
                background: #ffffff;
                color: #0f172a;
                font-size: 0.77rem;
                font-weight: 700;
                cursor: pointer;
                font-family: inherit;
                transition: all 0.14s ease;
            }
            .pdet-var-chip:hover:not(:disabled) { border-color: #047857; }
            .pdet-var-chip.active {
                background: #0f172a;
                border-color: #0f172a;
                color: #ffffff;
            }
            .pdet-var-chip.is-out {
                opacity: 0.48;
                text-decoration: line-through;
            }
            .pdet-var-dot {
                width: 10px;
                height: 10px;
                border-radius: 999px;
                border: 1px solid rgba(0, 0, 0, 0.2);
                flex-shrink: 0;
            }
            .pdet-var-sub {
                font-size: 0.68rem;
                opacity: 0.8;
                font-weight: 600;
            }

            /* Simulador de precios por Medio de Pago */
            .pdet-medios-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
                gap: 0.45rem;
            }
            .pdet-medio-card {
                padding: 0.48rem 0.65rem;
                border-radius: 10px;
                border: 1px solid #e2e8f0;
                background: #f8fafc;
                display: flex;
                flex-direction: column;
                gap: 2px;
            }
            .pdet-medio-card small {
                font-size: 0.69rem;
                color: #64748b;
                font-weight: 700;
            }
            .pdet-medio-card strong {
                font-size: 0.88rem;
                color: #0f172a;
                font-weight: 900;
            }
            .pdet-medio-card .tag-desc { color: #059669; font-size: 0.67rem; font-weight: 800; }
            .pdet-medio-card .tag-rec  { color: #d97706; font-size: 0.67rem; font-weight: 800; }

            /* Acción principal: Cantidad + Agregar al Ticket */
            .pdet-cta-box {
                display: flex;
                gap: 0.55rem;
                align-items: center;
                flex-wrap: wrap;
                padding-top: 0.25rem;
            }
            .pdet-stepper {
                display: inline-flex;
                align-items: center;
                border: 1.5px solid #cbd5e1;
                border-radius: 10px;
                overflow: hidden;
                background: #ffffff;
            }
            .pdet-stepper button {
                width: 34px;
                height: 40px;
                border: none;
                background: #f8fafc;
                color: #0f172a;
                font-size: 1rem;
                font-weight: 800;
                cursor: pointer;
            }
            .pdet-stepper button:hover { background: #e2e8f0; }
            .pdet-stepper input {
                width: 58px;
                height: 40px;
                border: none;
                text-align: center;
                font-size: 0.9rem;
                font-weight: 800;
                color: #0f172a;
                outline: none;
                font-family: inherit;
            }
            .pdet-balanza-presets {
                display: flex;
                gap: 0.35rem;
                width: 100%;
            }
            .pdet-bal-chip {
                padding: 3px 9px;
                border-radius: 999px;
                border: 1px solid #cbd5e1;
                background: #f8fafc;
                color: #334155;
                font-size: 0.72rem;
                font-weight: 700;
                cursor: pointer;
            }
            .pdet-bal-chip:hover { border-color: #047857; color: #047857; }

            .pdet-add-btn {
                flex: 1;
                min-width: 180px;
                height: 42px;
                border-radius: 11px;
                border: none;
                background: #047857;
                color: #ffffff;
                font-size: 0.9rem;
                font-weight: 800;
                cursor: pointer;
                font-family: inherit;
                box-shadow: 0 4px 12px rgba(4, 120, 87, 0.25);
                transition: background 0.15s ease, transform 0.12s ease;
            }
            .pdet-add-btn:hover:not(:disabled) { background: #065f46; transform: translateY(-1px); }
            .pdet-add-btn:disabled { opacity: 0.45; cursor: not-allowed; }

            .pdet-wa-btn {
                height: 42px;
                padding: 0 0.9rem;
                border-radius: 11px;
                border: 1.5px solid #cbd5e1;
                background: #ffffff;
                color: #0f172a;
                font-size: 0.8rem;
                font-weight: 800;
                cursor: pointer;
                font-family: inherit;
            }
            .pdet-wa-btn:hover { background: #ecfdf5; border-color: #10b981; color: #047857; }

            /* Acordeones (Descripción, Ficha e Info Interna) */
            .pdet-acc {
                border: 1px solid #e2e8f0;
                border-radius: 12px;
                overflow: hidden;
            }
            .pdet-acc summary {
                list-style: none;
                padding: 0.65rem 0.85rem;
                background: #f8fafc;
                font-size: 0.78rem;
                font-weight: 800;
                color: #0f172a;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: space-between;
                user-select: none;
            }
            .pdet-acc summary::-webkit-details-marker { display: none; }
            .pdet-acc summary::after { content: '＋'; color: #64748b; font-weight: 900; }
            .pdet-acc[open] summary::after { content: '－'; }
            .pdet-acc-body {
                padding: 0.72rem 0.85rem;
                font-size: 0.8rem;
                color: #334155;
                line-height: 1.5;
                border-top: 1px solid #e2e8f0;
                background: #ffffff;
            }
            .pdet-spec-list {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 0.4rem 0.75rem;
                font-size: 0.76rem;
            }
            .pdet-spec-list div {
                display: flex;
                justify-content: space-between;
                gap: 0.4rem;
                border-bottom: 1px dashed #e2e8f0;
                padding-bottom: 3px;
            }
            .pdet-spec-list span { color: #64748b; }
            .pdet-spec-list strong { color: #0f172a; }

            .pdet-acc.is-internal summary {
                background: #fffbeb;
                color: #92400e;
            }
            .pdet-acc.is-internal {
                border-color: #fde68a;
            }

            /* Soporte Modo Oscuro Global */
            body.cat-dark-mode .pdet-modal,
            body.cat-dark-mode .pdet-info-col,
            body.cat-dark-mode .pdet-acc-body {
                background: #0f172a;
                color: #e2e8f0;
                border-color: #334155;
            }
            body.cat-dark-mode .pdet-topbar,
            body.cat-dark-mode .pdet-gallery-col,
            body.cat-dark-mode .pdet-acc summary,
            body.cat-dark-mode .pdet-medio-card {
                background: #1e293b;
                border-color: #334155;
                color: #f8fafc;
            }
            body.cat-dark-mode .pdet-title-block h2,
            body.cat-dark-mode .pdet-medio-card strong,
            body.cat-dark-mode .pdet-spec-list strong {
                color: #f8fafc;
            }
            body.cat-dark-mode .pdet-main-img-box,
            body.cat-dark-mode .pdet-thumb-btn,
            body.cat-dark-mode .pdet-var-chip,
            body.cat-dark-mode .pdet-nav-btn,
            body.cat-dark-mode .pdet-wa-btn,
            body.cat-dark-mode .pdet-stepper,
            body.cat-dark-mode .pdet-stepper input {
                background: #1e293b;
                border-color: #475569;
                color: #f8fafc;
            }
            body.cat-dark-mode .pdet-var-chip.active {
                background: #047857;
                border-color: #10b981;
            }
            body.cat-dark-mode .pdet-price-block {
                background: rgba(4, 120, 87, 0.16);
                border-color: rgba(16, 185, 129, 0.35);
            }
            body.cat-dark-mode .pdet-price-main { color: #34d399; }
        `;
        document.head.appendChild(style);
    }

    function asegurarModal() {
        inyectarEstilos();
        let modal = document.getElementById(MODAL_ID);
        if (modal) return modal;

        const wrap = document.createElement('div');
        wrap.innerHTML = `
            <div class="pdet-overlay" id="${MODAL_ID}" aria-hidden="true">
                <div class="pdet-modal" role="dialog" aria-labelledby="pdet-title">
                    <header class="pdet-topbar">
                        <div class="pdet-breadcrumb">
                            <span class="pdet-cat-pill" id="pdet-cat-lbl">Categoría</span>
                            <span id="pdet-sku-top">SKU</span>
                            <span id="pdet-pos-counter" style="opacity:0.75;"></span>
                        </div>
                        <div class="pdet-top-actions">
                            <button type="button" class="pdet-nav-btn" id="pdet-btn-prev" title="Producto anterior (←)">← Anterior</button>
                            <button type="button" class="pdet-nav-btn" id="pdet-btn-next" title="Producto siguiente (→)">Siguiente →</button>
                            <button type="button" class="pdet-close-btn" id="pdet-btn-close" title="Cerrar (Esc)">✕</button>
                        </div>
                    </header>

                    <div class="pdet-body">
                        <!-- IZQUIERDA: GALERÍA VERTICAL + VISOR CON ZOOM -->
                        <div class="pdet-gallery-col">
                            <div class="pdet-thumbs-col" id="pdet-thumbs-col"></div>
                            <div class="pdet-stage-wrap">
                                <div class="pdet-main-img-box" id="pdet-main-img-box" title="Clic para activar/desactivar zoom">
                                    <span class="pdet-offer-badge" id="pdet-offer-badge" style="display:none;">OFERTA</span>
                                    <img id="pdet-main-img" src="" alt="Producto">
                                    <span class="pdet-zoom-hint" id="pdet-zoom-hint">🔍 Clic para zoom</span>
                                </div>
                            </div>
                        </div>

                        <!-- DERECHA: DETALLES, VARIANTES, MEDIOS DE PAGO Y AGREGAR -->
                        <div class="pdet-info-col" id="pdet-info-col"></div>
                    </div>
                </div>
            </div>
        `;

        modal = wrap.firstElementChild;
        document.body.appendChild(modal);
        enlazarEventos(modal);
        return modal;
    }

    function renderizarGaleria(prod) {
        const thumbsEl = document.getElementById('pdet-thumbs-col');
        const mainImg = document.getElementById('pdet-main-img');
        const imgBox = document.getElementById('pdet-main-img-box');
        const badgeOf = document.getElementById('pdet-offer-badge');

        const info = obtenerInfoActual(prod, st.varIdx);
        st.zoomActivo = false;
        if (imgBox) imgBox.classList.remove('is-zoomed');

        if (mainImg) {
            mainImg.src = st.imagenes[st.imgIdx] || st.imagenes[0] || info.fallback;
            mainImg.alt = prod.nombre || 'Producto';
            mainImg.style.transformOrigin = '50% 50%';
        }

        if (badgeOf) {
            if (info.tieneOferta && info.precioNormal > 0) {
                const pct = Math.round(((info.precioNormal - info.precioOferta) / info.precioNormal) * 100);
                badgeOf.textContent = `-${pct}% OFF`;
                badgeOf.style.display = 'inline-block';
            } else {
                badgeOf.style.display = 'none';
            }
        }

        if (thumbsEl) {
            thumbsEl.style.display = st.imagenes.length > 1 ? 'flex' : 'none';
            thumbsEl.innerHTML = st.imagenes.map((src, idx) => `
                <button type="button" class="pdet-thumb-btn ${idx === st.imgIdx ? 'active' : ''}" data-thumb-idx="${idx}">
                    <img src="${esc(src)}" alt="Foto ${idx + 1}">
                </button>
            `).join('');
        }
    }

    function construirHtmlMediosPago(precioBase, tieneOferta) {
        if (!window.MediosPagoEngine || precioBase <= 0) return '';
        const medios = window.MediosPagoEngine.obtenerMediosHabilitados();
        if (!Array.isArray(medios) || medios.length === 0) return '';

        const cards = medios.map(m => {
            const aj = window.MediosPagoEngine.calcularAjusteMedio(precioBase, m.nombre, {
                aplicarReglaAutomatica: true,
                tieneDescuentoManual: false,
                montoElegibleSinOfertas: tieneOferta ? 0 : precioBase
            });
            let tag = '<span style="font-size:0.66rem; color:#64748b;">Precio lista</span>';
            if (aj.delta < 0) tag = `<span class="tag-desc">-${aj.porcentaje}% ahorro</span>`;
            else if (aj.delta > 0) tag = `<span class="tag-rec">+${aj.porcentaje}% recargo</span>`;

            return `
                <div class="pdet-medio-card">
                    <small>${esc(m.nombre)}</small>
                    <strong>${fmtMoneda(aj.totalFinal)}</strong>
                    ${tag}
                </div>
            `;
        }).join('');

        return `
            <div>
                <span class="pdet-sec-label">💳 Precios según Medio de Pago</span>
                <div class="pdet-medios-grid">${cards}</div>
            </div>
        `;
    }

    function renderizarContenido() {
        const prod = obtenerProductos().find(p => String(p.id) === String(st.prodId));
        if (!prod) { cerrar(); return; }

        const info = obtenerInfoActual(prod, st.varIdx);
        const abrev = abrevUnidad(prod.unidadMedida);
        const balanza = esBalanza(prod);
        const tieneVars = Array.isArray(prod.variantesDetalle) && prod.variantesDetalle.length > 0;
        const etiquetaVar = String(prod.etiquetaVariante || 'Variantes').trim() || 'Variantes';

        // Barra superior y flechas
        const catEl = document.getElementById('pdet-cat-lbl');
        const skuEl = document.getElementById('pdet-sku-top');
        const cntEl = document.getElementById('pdet-pos-counter');
        const btnPrev = document.getElementById('pdet-btn-prev');
        const btnNext = document.getElementById('pdet-btn-next');

        if (catEl) catEl.textContent = prod.categoria || 'General';
        if (skuEl) skuEl.textContent = `SKU: ${info.sku}`;

        const posIdx = st.listaIds.indexOf(String(prod.id));
        if (cntEl) {
            cntEl.textContent = posIdx >= 0 && st.listaIds.length > 1
                ? `• ${posIdx + 1} de ${st.listaIds.length}`
                : '';
        }
        if (btnPrev) btnPrev.disabled = posIdx <= 0;
        if (btnNext) btnNext.disabled = posIdx < 0 || posIdx >= st.listaIds.length - 1;

        renderizarGaleria(prod);

        // Semáforo de stock
        const umbral = Number(prod.umbralCritico ?? prod.stockMinimo) || 5;
        const sinStock = info.stock <= 0;
        const stockCls = sinStock ? 'out' : (info.stock <= umbral ? 'low' : 'ok');
        const stockTxt = sinStock
            ? '🔴 Sin stock'
            : `● ${fmtCant(info.stock, prod.familiaMedicion, prod.unidadMedida)} ${abrev} disponibles`;

        // Variantes en chips
        let varsHtml = '';
        if (tieneVars) {
            const chips = prod.variantesDetalle.map((v, idx) => {
                const vInfo = obtenerInfoActual(prod, idx);
                const vOut = vInfo.stock <= 0;
                const dot = v.color || '#1e3a8a';
                return `
                    <button type="button"
                        class="pdet-var-chip ${idx === st.varIdx ? 'active' : ''} ${vOut ? 'is-out' : ''}"
                        data-pdet-vidx="${idx}">
                        <span class="pdet-var-dot" style="background:${esc(dot)};"></span>
                        <span>${esc(v.nombre)}</span>
                        <span class="pdet-var-sub">${fmtMoneda(vInfo.precioFinal)} • ${fmtCant(vInfo.stock, prod.familiaMedicion, prod.unidadMedida)}</span>
                    </button>
                `;
            }).join('');

            varsHtml = `
                <div>
                    <span class="pdet-sec-label">🧩 Elegir ${esc(etiquetaVar)}</span>
                    <div class="pdet-vars-grid">${chips}</div>
                </div>
            `;
        }

        // Cantidad y subtotal en botón CTA
        if (!balanza) {
            st.cantidad = Math.max(1, Math.round(st.cantidad || 1));
        } else {
            st.cantidad = Math.max(0.001, Math.round((st.cantidad || 0.5) * 1000) / 1000);
        }
        const ctaCalc = calcularSubtotalCta(prod, info);
        const subtotalCta = ctaCalc.subtotal;
        const tagMayBtn = ctaCalc.esMayorista ? ' • 🏷️ May.' : '';

        const balPresetsHtml = balanza ? `
            <div class="pdet-balanza-presets">
                <button type="button" class="pdet-bal-chip" data-bal="0.25">0.25 ${esc(abrev)}</button>
                <button type="button" class="pdet-bal-chip" data-bal="0.5">0.5 ${esc(abrev)}</button>
                <button type="button" class="pdet-bal-chip" data-bal="1">1 ${esc(abrev)}</button>
                <button type="button" class="pdet-bal-chip" data-bal="2">2 ${esc(abrev)}</button>
            </div>
        ` : '';

        // Bloque de Info Interna (oculto por defecto y solo para perfiles autorizados)
        let internaHtml = '';
        if (puedeVerInfoInterna()) {
            const margenPct = info.costoUnit > 0 && info.precioFinal > 0
                ? (((info.precioFinal - info.costoUnit) / info.precioFinal) * 100).toFixed(1)
                : null;
            const ganUnit = info.costoUnit > 0 ? (info.precioFinal - info.costoUnit) : null;
            internaHtml = `
                <details class="pdet-acc is-internal">
                    <summary>🔒 Info Interna (Solo Vendedor — Clic para ver)</summary>
                    <div class="pdet-acc-body">
                        <div class="pdet-spec-list">
                            <div><span>Costo Unit.:</span><strong>${info.costoUnit > 0 ? fmtMoneda(info.costoUnit) : 'Sin cargar'}</strong></div>
                            ${(info.precioMayorista > 0 && info.costoUnit > 0) ? (() => {
                                const evM = window.CatAlogoMayorista?.evaluarMargenMayorista?.(info.precioMayorista, info.costoUnit);
                                if (!evM) return '';
                                const colM = evM.estado === 'perdida' ? '#dc2626' : (evM.estado === 'bajo' ? '#d97706' : '#059669');
                                return `<div><span>Margen May.:</span><strong style="color:${colM};">${evM.margenPct}% (${fmtMoneda(evM.ganancia)})</strong></div>`;
                            })() : ''}
                            <div><span>Proveedor:</span><strong>${esc(prod.proveedor || 'Sin proveedor')}</strong></div>
                            <div><span>Umbral Crítico:</span><strong>${umbral} ${esc(abrev)}</strong></div>
                            <div><span>Catálogo Web:</span><strong>${prod.publicarWeb ? '👁️ Publicado' : '🚫 Oculto'}</strong></div>
                            <div><span>Catálogo PDF:</span><strong>${prod.incluirPdf !== false ? '📄 Incluido' : '🚫 Oculto'}</strong></div>
                        </div>
                    </div>
                </details>
            `;
        }

        const descTxt = String(prod.descripcion || '').trim();
        const condMayPartes = [];
        if (info.mayoristaMinCant > 0) {
            condMayPartes.push(`Desde ${info.mayoristaMinCant} ${abrev}`);
            if (tieneVars && info.mayoristaCombinarVariantes) condMayPartes.push('combinable entre variantes');
        } else {
            condMayPartes.push('aplicación manual en POS');
        }
        const mayoristaHtml = info.precioMayorista > 0
            ? `<div class="pdet-mayorista-tag" style="margin-top:0.4rem; padding:0.4rem 0.65rem; border-radius:8px; background:#eef2ff; border:1px solid #c7d2fe; color:#3730a3; display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap;">
                    <span>🏷️ Precio Mayorista: <strong>${fmtMoneda(info.precioMayorista)}</strong> / ${esc(abrev)}</span>
                    <span style="font-size:0.7rem; font-weight:700; opacity:0.9;">${esc(condMayPartes.join(' • '))}</span>
                </div>`
            : '';

        const infoCol = document.getElementById('pdet-info-col');
        if (!infoCol) return;

        infoCol.innerHTML = `
            <div class="pdet-title-block">
                <h2 id="pdet-title">${esc(prod.nombre)}</h2>
                <div class="pdet-meta-row">
                    <span class="pdet-stock-pill ${stockCls}">${esc(stockTxt)}</span>
                    ${tieneVars ? `<span>• Stock total: <strong>${fmtCant(prod.stock, prod.familiaMedicion, prod.unidadMedida)} ${esc(abrev)}</strong></span>` : ''}
                    ${balanza ? `<span>• ⚖️ Venta fraccionada (${esc(prod.unidadMedida || abrev)})</span>` : ''}
                </div>
            </div>

            <div class="pdet-price-block">
                <span class="pdet-price-main">${fmtMoneda(info.precioFinal)}</span>
                <span class="pdet-price-unit">/ ${esc(abrev)}</span>
                ${info.tieneOferta ? `<span class="pdet-price-old">${fmtMoneda(info.precioNormal)}</span>` : ''}
                ${mayoristaHtml}
            </div>

            ${varsHtml}

            <div class="pdet-cta-box">
                <div class="pdet-stepper">
                    <button type="button" id="pdet-qty-minus">−</button>
                    <input type="number" id="pdet-qty-inp" min="${balanza ? '0.001' : '1'}" step="${balanza ? '0.001' : '1'}" value="${st.cantidad}">
                    <button type="button" id="pdet-qty-plus">+</button>
                </div>
                <button type="button" class="pdet-add-btn" id="pdet-btn-add" ${sinStock ? 'disabled' : ''}>
                    ${sinStock ? 'Sin Stock Disponible' : `🛒 Agregar al Ticket (${fmtMoneda(subtotalCta)}${tagMayBtn})`}
                </button>
                <button type="button" class="pdet-wa-btn" id="pdet-btn-wa" title="Enviar ficha del producto por WhatsApp">
                    💬 WhatsApp
                </button>
                ${balPresetsHtml}
            </div>

            ${construirHtmlMediosPago(info.precioFinal, info.tieneOferta)}

            <details class="pdet-acc" open>
                <summary>📝 Descripción del Producto</summary>
                <div class="pdet-acc-body">
                    ${descTxt
                        ? esc(descTxt).replace(/\n/g, '<br>')
                        : '<span style="color:#94a3b8; font-style:italic;">Este producto no tiene descripción cargada aún. Podés agregarla desde Inventario → Editar Ficha.</span>'}
                </div>
            </details>

            <details class="pdet-acc">
                <summary>📋 Ficha Técnica</summary>
                <div class="pdet-acc-body">
                    <div class="pdet-spec-list">
                        <div><span>Código SKU:</span><strong>${esc(info.sku)}</strong></div>
                        <div><span>Categoría:</span><strong>${esc(prod.categoria || 'General')}</strong></div>
                        <div><span>Unidad:</span><strong>${esc(prod.unidadMedida || 'Unidad')}</strong></div>
                        <div><span>Presentación:</span><strong>${tieneVars ? `${prod.variantesDetalle.length} ${esc(etiquetaVar)}` : 'Producto simple'}</strong></div>
                    </div>
                </div>
            </details>

            ${internaHtml}
        `;
    }

    function actualizarBotonSubtotal() {
        const prod = obtenerProductos().find(p => String(p.id) === String(st.prodId));
        if (!prod) return;
        const info = obtenerInfoActual(prod, st.varIdx);
        const btnAdd = document.getElementById('pdet-btn-add');
        if (!btnAdd || info.stock <= 0) return;
        const calc = calcularSubtotalCta(prod, info);
        btnAdd.textContent = `🛒 Agregar al Ticket (${fmtMoneda(calc.subtotal)}${calc.esMayorista ? ' • 🏷️ May.' : ''})`;
    }

    function compartirWhatsApp() {
        const prod = obtenerProductos().find(p => String(p.id) === String(st.prodId));
        if (!prod) return;
        const info = obtenerInfoActual(prod, st.varIdx);
        const abrev = abrevUnidad(prod.unidadMedida);
        const varTxt = info.variante ? ` (${info.variante.nombre})` : '';
        const linkWeb = prod.publicarWeb ? obtenerLinkCatWebProducto() : '';

        let msg = `✨ *${prod.nombre}${varTxt}*\n`;
        msg += `💲 Precio: *${fmtMoneda(info.precioFinal)}* / ${abrev}`;
        if (info.tieneOferta) msg += ` (Antes: ${fmtMoneda(info.precioNormal)})`;
        msg += `\n`;
        if (prod.descripcion) msg += `\n📝 ${String(prod.descripcion).trim()}\n`;
        if (info.stock > 0) msg += `✅ Disponible en stock\n`;
        if (linkWeb) msg += `\n🌐 Ver catálogo online: ${linkWeb}`;

        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    }

    function navegarRelativo(delta) {
        if (!st.listaIds.length) return;
        const idx = st.listaIds.indexOf(String(st.prodId));
        const nuevoIdx = idx + delta;
        if (nuevoIdx < 0 || nuevoIdx >= st.listaIds.length) return;
        abrir(st.listaIds[nuevoIdx], {
            listaIds: st.listaIds,
            onAgregar: st.onAgregar
        });
    }

    function cerrar() {
        const modal = document.getElementById(MODAL_ID);
        if (!modal) return;
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
        st.zoomActivo = false;
    }

    function enlazarEventos(modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal || e.target.closest('#pdet-btn-close')) {
                cerrar();
                return;
            }
            if (e.target.closest('#pdet-btn-prev')) { navegarRelativo(-1); return; }
            if (e.target.closest('#pdet-btn-next')) { navegarRelativo(1); return; }

            // Cambio de miniatura
            const thumb = e.target.closest('.pdet-thumb-btn');
            if (thumb) {
                st.imgIdx = parseInt(thumb.getAttribute('data-thumb-idx'), 10) || 0;
                const prod = obtenerProductos().find(p => String(p.id) === String(st.prodId));
                if (prod) renderizarGaleria(prod);
                return;
            }

            // Zoom en imagen principal
            const imgBox = e.target.closest('#pdet-main-img-box');
            if (imgBox) {
                st.zoomActivo = !st.zoomActivo;
                imgBox.classList.toggle('is-zoomed', st.zoomActivo);
                const hint = document.getElementById('pdet-zoom-hint');
                if (hint) hint.textContent = st.zoomActivo ? '🔍 Clic para alejar' : '🔍 Clic para zoom';
                return;
            }

            // Selección de variante
            const vChip = e.target.closest('.pdet-var-chip');
            if (vChip) {
                const prod = obtenerProductos().find(p => String(p.id) === String(st.prodId));
                if (!prod) return;
                st.varIdx = parseInt(vChip.getAttribute('data-pdet-vidx'), 10);
                st.imagenes = construirListaImagenes(prod, st.varIdx);
                st.imgIdx = 0;
                renderizarContenido();
                return;
            }

            // Stepper cantidad
            if (e.target.closest('#pdet-qty-minus') || e.target.closest('#pdet-qty-plus')) {
                const prod = obtenerProductos().find(p => String(p.id) === String(st.prodId));
                const bal = esBalanza(prod);
                const paso = bal ? 0.25 : 1;
                const delta = e.target.closest('#pdet-qty-plus') ? paso : -paso;
                st.cantidad = Math.max(bal ? 0.05 : 1, Math.round((st.cantidad + delta) * 1000) / 1000);
                const inp = document.getElementById('pdet-qty-inp');
                if (inp) inp.value = String(st.cantidad);
                actualizarBotonSubtotal();
                return;
            }

            // Presets de balanza
            const balChip = e.target.closest('.pdet-bal-chip');
            if (balChip) {
                st.cantidad = parseFloat(balChip.getAttribute('data-bal')) || 0.5;
                const inp = document.getElementById('pdet-qty-inp');
                if (inp) inp.value = String(st.cantidad);
                actualizarBotonSubtotal();
                return;
            }

            // Agregar directo al Ticket
            if (e.target.closest('#pdet-btn-add')) {
                if (typeof st.onAgregar === 'function') {
                    st.onAgregar(st.prodId, st.cantidad, st.varIdx);
                }
                cerrar();
                return;
            }

            // Compartir por WhatsApp
            if (e.target.closest('#pdet-btn-wa')) {
                compartirWhatsApp();
            }
        });

        modal.addEventListener('input', (e) => {
            if (e.target.id === 'pdet-qty-inp') {
                const val = parseFloat(e.target.value);
                if (!isNaN(val) && val > 0) {
                    st.cantidad = Math.round(val * 1000) / 1000;
                    actualizarBotonSubtotal();
                }
            }
        });

        // Paneo suave del zoom al mover el mouse
        modal.addEventListener('mousemove', (e) => {
            if (!st.zoomActivo) return;
            const imgBox = document.getElementById('pdet-main-img-box');
            const mainImg = document.getElementById('pdet-main-img');
            if (!imgBox || !mainImg || !imgBox.contains(e.target)) return;
            const rect = imgBox.getBoundingClientRect();
            const px = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
            const py = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
            mainImg.style.transformOrigin = `${px.toFixed(1)}% ${py.toFixed(1)}%`;
        });

        if (!window._pdetKeyBound) {
            document.addEventListener('keydown', (e) => {
                const m = document.getElementById(MODAL_ID);
                if (!m || !m.classList.contains('active')) return;
                if (e.key === 'Escape') { cerrar(); return; }
                if (document.activeElement?.tagName === 'INPUT') return;
                if (e.key === 'ArrowLeft') navegarRelativo(-1);
                else if (e.key === 'ArrowRight') navegarRelativo(1);
            });
            window._pdetKeyBound = true;
        }
    }

    function abrir(prodId, opciones = {}) {
        const prod = obtenerProductos().find(p => String(p.id) === String(prodId));
        if (!prod) return;

        const modal = asegurarModal();
        const tieneVars = Array.isArray(prod.variantesDetalle) && prod.variantesDetalle.length > 0;
        let varInicial = null;

        if (tieneVars) {
            if (opciones.varIdx !== null && opciones.varIdx !== undefined && prod.variantesDetalle[opciones.varIdx]) {
                varInicial = parseInt(opciones.varIdx, 10);
            } else {
                const disp = prod.variantesDetalle.findIndex(v => (Number(v?.stock) || 0) > 0);
                varInicial = disp >= 0 ? disp : 0;
            }
        }

        st.prodId = String(prod.id);
        st.varIdx = varInicial;
        st.imagenes = construirListaImagenes(prod, varInicial);
        st.imgIdx = 0;
        st.cantidad = esBalanza(prod) ? 0.5 : 1;
        st.listaIds = Array.isArray(opciones.listaIds) && opciones.listaIds.length > 0
            ? opciones.listaIds.map(String)
            : [String(prod.id)];
        st.onAgregar = typeof opciones.onAgregar === 'function' ? opciones.onAgregar : null;

        renderizarContenido();
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', inyectarEstilos, { once: true });
    } else {
        inyectarEstilos();
    }

    window.CatAlogoPosDetalle = { abrir, cerrar };
})();

