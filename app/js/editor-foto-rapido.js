/* ==========================================================================
   EDITOR RÁPIDO DE FOTOS DE PRODUCTO (100% LOCAL • CANVAS HTML5 • WEBP)
   Fase 1: Recorte (Original / 1:1 / 4:5 / Libre), Rotar 90°, Espejo,
           Brillo / Contraste / Saturación, Auto-Mejorar, Fondo y Margen.
   Fase 2: Marca de Agua automática del negocio (Texto / Logo) y Sellos Promo.
   ========================================================================== */
(function () {
    const STYLE_ID = 'cat-editor-foto-styles';
    const MODAL_ID = 'cat-modal-editor-foto';

    const SELLOS_PRESETS = [
        { label: 'OFERTA',       bg: '#dc2626', fg: '#ffffff' },
        { label: 'NUEVO',        bg: '#059669', fg: '#ffffff' },
        { label: 'ENVÍO GRATIS', bg: '#2563eb', fg: '#ffffff' },
        { label: '2x1',          bg: '#7c3aed', fg: '#ffffff' },
        { label: 'ÚLTIMAS U.',   bg: '#d97706', fg: '#ffffff' },
        { label: 'SIN TACC',     bg: '#16a34a', fg: '#ffffff' },
        { label: 'MAYORISTA',    bg: '#0f172a', fg: '#ffffff' }
    ];

    const state = {
        imgOriginal: null,
        srcOriginal: '',
        corsBloqueado: false,
        onGuardar: null,
        tabActiva: 'ajustes',    // 'ajustes' | 'marca'

        // Fase 1: Geometría, Luz y Fondo
        rotacion: 0,             // 0, 90, 180, 270
        flipH: false,
        brillo: 100,             // 50..150
        contraste: 100,          // 50..150
        saturacion: 100,         // 0..200
        autoMejorado: false,
        fondo: 'transparent',    // 'transparent' | hex
        margenPct: 0,            // 0..20
        ratioMode: 'original',   // 'original' | '1:1' | '4:5' | 'libre'
        crop: { x: 0, y: 0, w: 1, h: 1 },
        viendoOriginal: false,
        drag: null,
        viewBox: { x: 0, y: 0, w: 1, h: 1, tmpW: 1, tmpH: 1 },

        // Fase 2A: Marca de Agua
        wmActiva: false,
        wmTipo: 'texto',         // 'texto' | 'logo' | 'ambos'
        wmTexto: '',
        wmPosicion: 'br',        // 'tl' | 'tr' | 'bl' | 'br' | 'center'
        wmColor: 'light',        // 'light' | 'dark'
        wmOpacidad: 55,          // 15..95
        wmTamano: 100,           // 60..160
        logoNegocioSrc: '',
        logoNegocioImg: null,

        // Fase 2B: Sello Promocional
        selloActivo: false,
        selloTexto: 'OFERTA',
        selloEstilo: 'pill',     // 'pill' | 'tag' | 'circle'
        selloBg: '#dc2626',
        selloFg: '#ffffff',
        selloPosicion: 'tl',     // 'tl' | 'tr' | 'bl' | 'br'
        selloTamano: 100,        // 70..140

        // Fase 3: Tapar / Censurar (Blur o Bloque Sólido)
        taparModoDibujo: false,
        taparTipo: 'blur',       // 'blur' | 'solid'
        taparBlur: 12,           // 4..24
        taparColor: '#ffffff',
        mascaras: [],            // [{ tipo, x, y, w, h, intensidad, color }]
        mascaraEnCurso: null
    };

    function leerJsonSeguro(key) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }

    function esSrcImagenValido(val) {
        if (typeof val !== 'string') return false;
        const s = val.trim();
        return s.startsWith('data:image/') || /^https?:\/\//i.test(s) || s.startsWith('blob:');
    }

    function buscarLogoEnObjeto(obj, profundidad = 0) {
        if (!obj || typeof obj !== 'object' || profundidad > 4) return '';

        // 1) Prioridad: claves que contengan "logo" (evitando avatar/foto de usuario)
        for (const [k, v] of Object.entries(obj)) {
            if (/usuario|avatar|user/i.test(k)) continue;
            if (/logo/i.test(k) && esSrcImagenValido(v)) {
                return v.trim();
            }
        }

        // 2) Búsqueda recursiva en sub-objetos del negocio (negocio, comercio, empresa, etc.)
        for (const [k, v] of Object.entries(obj)) {
            if (/usuario|avatar|user/i.test(k)) continue;
            if (v && typeof v === 'object' && !Array.isArray(v)) {
                const encontrado = buscarLogoEnObjeto(v, profundidad + 1);
                if (encontrado) return encontrado;
            }
        }

        // 3) Respaldo: cualquier data:image dentro de un sub-objeto explícito de negocio
        const subNeg = obj.negocio || obj.perfilNegocio || obj.comercio || obj.empresa;
        if (subNeg && typeof subNeg === 'object') {
            for (const v of Object.values(subNeg)) {
                if (esSrcImagenValido(v)) return v.trim();
            }
        }
        return '';
    }

    function obtenerDatosNegocioLocal() {
        const sysCfg = leerJsonSeguro('cat_alogo_sistema_cfg_v1') || {};
        const pdfCfg = leerJsonSeguro('cat_alogo_pdf_config_v1') || {};
        const webCfg = leerJsonSeguro('cat_alogo_web_config_v1') || {};

        const nombre = String(
            sysCfg?.negocio?.nombre ||
            sysCfg?.perfilNegocio?.nombre ||
            sysCfg?.nombreNegocio ||
            pdfCfg?.headerNombre ||
            webCfg?.nombre ||
            'Mi Comercio'
        ).trim();

        let logoSrc =
            buscarLogoEnObjeto(sysCfg) ||
            buscarLogoEnObjeto(pdfCfg) ||
            buscarLogoEnObjeto(webCfg);

        // Respaldo: revisar otras claves de configuración de Cat-Alogo en localStorage
        if (!logoSrc) {
            try {
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i) || '';
                    if (!/^cat_alogo_/i.test(key)) continue;
                    if (/productos|ventas|turnos|clientes|movimientos|cobranzas|pedidos/i.test(key)) continue;
                    const raw = localStorage.getItem(key) || '';
                    if (!raw) continue;
                    if (/logo/i.test(key) && esSrcImagenValido(raw)) {
                        logoSrc = raw.trim();
                        break;
                    }
                    if (raw.startsWith('{')) {
                        const encontrado = buscarLogoEnObjeto(leerJsonSeguro(key));
                        if (encontrado) {
                            logoSrc = encontrado;
                            break;
                        }
                    }
                }
            } catch (_) { /* ignorar */ }
        }

        return { nombre, logoSrc };
    }

    function cargarLogoNegocioSiExiste(src) {
        state.logoNegocioSrc = src || '';
        state.logoNegocioImg = null;
        if (!src) {
            actualizarDisponibilidadLogoUI();
            return;
        }

        const esHttp = /^https?:\/\//i.test(src);
        const candidatos = esHttp
            ? [src, `https://wsrv.nl/?url=${encodeURIComponent(src)}&output=png`]
            : [src];

        const intentar = (idx) => {
            if (idx >= candidatos.length) {
                console.warn('[EditorFoto] No se pudo cargar el logo para canvas:', src);
                state.logoNegocioImg = null;
                actualizarDisponibilidadLogoUI();
                return;
            }
            const img = new Image();
            if (/^https?:\/\//i.test(candidatos[idx])) img.crossOrigin = 'anonymous';
            img.onload = () => {
                state.logoNegocioImg = img;
                actualizarDisponibilidadLogoUI();
                if (state.wmActiva) dibujarVistaPrevia();
            };
            img.onerror = () => intentar(idx + 1);
            img.src = candidatos[idx];
        };

        intentar(0);
    }

    function actualizarDisponibilidadLogoUI() {
        const tieneLogo = Boolean(state.logoNegocioImg);
        const btnLogo = document.querySelector('#cef-wm-tipo-group [data-wmtipo="logo"]');
        const btnAmbos = document.querySelector('#cef-wm-tipo-group [data-wmtipo="ambos"]');
        const aviso = document.getElementById('cef-wm-nologo-hint');

        if (btnLogo) btnLogo.disabled = !tieneLogo;
        if (btnAmbos) btnAmbos.disabled = !tieneLogo;
        if (aviso) aviso.style.display = tieneLogo ? 'none' : 'block';

        if (!tieneLogo && (state.wmTipo === 'logo' || state.wmTipo === 'ambos')) {
            state.wmTipo = 'texto';
            document.querySelectorAll('#cef-wm-tipo-group .cef-pill').forEach(b => {
                b.classList.toggle('active', b.getAttribute('data-wmtipo') === 'texto');
            });
        }
    }

    function inyectarEstilos() {
        if (document.getElementById(STYLE_ID)) return;
        const st = document.createElement('style');
        st.id = STYLE_ID;
        st.textContent = `
            .cef-overlay {
                position: fixed;
                inset: 0;
                z-index: 10050;
                background: rgba(15, 23, 42, 0.72);
                backdrop-filter: blur(4px);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 1rem;
                font-family: Inter, system-ui, -apple-system, sans-serif;
            }
            .cef-overlay.active { display: flex; }

            .cef-modal {
                width: 100%;
                max-width: 960px;
                max-height: 92vh;
                background: #ffffff;
                border-radius: 18px;
                box-shadow: 0 24px 60px rgba(15, 23, 42, 0.35);
                display: flex;
                flex-direction: column;
                overflow: hidden;
                border: 1px solid #e2e8f0;
            }

            .cef-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 0.9rem 1.2rem;
                border-bottom: 1px solid #e2e8f0;
                background: #f8fafc;
            }
            .cef-header h3 {
                margin: 0;
                font-size: 1rem;
                font-weight: 800;
                color: #0f172a;
            }
            .cef-header p {
                margin: 2px 0 0;
                font-size: 0.74rem;
                color: #64748b;
            }
            .cef-close {
                width: 32px;
                height: 32px;
                border-radius: 999px;
                border: 1px solid #cbd5e1;
                background: #ffffff;
                color: #475569;
                font-weight: 800;
                cursor: pointer;
            }
            .cef-close:hover { background: #f1f5f9; color: #0f172a; }

            .cef-body {
                display: grid;
                grid-template-columns: 1.2fr 1fr;
                gap: 0;
                overflow: hidden;
                flex: 1;
                min-height: 0;
            }
            @media (max-width: 820px) {
                .cef-body { grid-template-columns: 1fr; overflow-y: auto; }
            }

            .cef-stage-col {
                background: #0f172a;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                padding: 1rem;
                position: relative;
                min-height: 390px;
            }
            .cef-canvas-wrap {
                position: relative;
                display: flex;
                align-items: center;
                justify-content: center;
                width: 100%;
                height: 100%;
                min-height: 330px;
            }
            #cef-preview-canvas {
                max-width: 100%;
                max-height: 420px;
                border-radius: 10px;
                touch-action: none;
                cursor: grab;
                box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
            }
            #cef-preview-canvas:active { cursor: grabbing; }

            .cef-stage-bar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                width: 100%;
                margin-top: 0.75rem;
                gap: 0.5rem;
                flex-wrap: wrap;
            }
            .cef-stage-hint {
                font-size: 0.72rem;
                color: #94a3b8;
            }
            .cef-compare-btn {
                border: 1px solid #334155;
                background: #1e293b;
                color: #e2e8f0;
                font-size: 0.74rem;
                font-weight: 700;
                padding: 0.38rem 0.75rem;
                border-radius: 8px;
                cursor: pointer;
                user-select: none;
            }
            .cef-compare-btn:hover { background: #334155; }

            .cef-cors-warn {
                display: none;
                width: 100%;
                margin-bottom: 0.65rem;
                padding: 0.6rem 0.75rem;
                border-radius: 10px;
                background: #fef3c7;
                border: 1px solid #f59e0b;
                color: #92400e;
                font-size: 0.74rem;
                line-height: 1.4;
                font-weight: 600;
            }

            .cef-controls-col {
                padding: 0.9rem 1.1rem;
                overflow-y: auto;
                display: flex;
                flex-direction: column;
                gap: 0.8rem;
                background: #ffffff;
            }

            .cef-tabs {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 5px;
                padding: 4px;
                background: #f1f5f9;
                border-radius: 12px;
                flex-shrink: 0;
            }
            #cef-preview-canvas.is-drawing {
                cursor: crosshair !important;
            }
            .cef-tab-btn {
                border: none;
                background: transparent;
                color: #475569;
                font-size: 0.78rem;
                font-weight: 800;
                padding: 0.5rem 0.65rem;
                border-radius: 9px;
                cursor: pointer;
                font-family: inherit;
                transition: all 0.15s ease;
            }
            .cef-tab-btn.active {
                background: #ffffff;
                color: #047857;
                box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
            }
            .cef-tab-panel { display: none; flex-direction: column; gap: 0.8rem; }
            .cef-tab-panel.active { display: flex; }

            .cef-section {
                border: 1px solid #e2e8f0;
                border-radius: 12px;
                padding: 0.75rem 0.85rem;
                background: #f8fafc;
            }
            .cef-sec-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 0.5rem;
                margin-bottom: 0.55rem;
            }
            .cef-sec-head strong {
                font-size: 0.76rem;
                color: #0f172a;
                text-transform: uppercase;
                letter-spacing: 0.03em;
            }

            .cef-toggle-lbl {
                display: inline-flex;
                align-items: center;
                gap: 0.4rem;
                font-size: 0.74rem;
                font-weight: 800;
                color: #047857;
                cursor: pointer;
                user-select: none;
            }
            .cef-toggle-lbl input {
                width: 15px;
                height: 15px;
                accent-color: #047857;
                cursor: pointer;
            }

            .cef-auto-btn {
                width: 100%;
                padding: 0.58rem 0.8rem;
                border-radius: 10px;
                border: 1.5px solid #4f46e5;
                background: #eef2ff;
                color: #3730a3;
                font-weight: 800;
                font-size: 0.8rem;
                cursor: pointer;
                transition: all 0.15s ease;
            }
            .cef-auto-btn.active {
                background: #4f46e5;
                color: #ffffff;
            }

            .cef-btn-row {
                display: flex;
                gap: 0.38rem;
                flex-wrap: wrap;
            }
            .cef-pill {
                flex: 1;
                min-width: 58px;
                padding: 0.4rem 0.45rem;
                border-radius: 8px;
                border: 1px solid #cbd5e1;
                background: #ffffff;
                color: #334155;
                font-size: 0.72rem;
                font-weight: 700;
                cursor: pointer;
                text-align: center;
            }
            .cef-pill:hover:not(:disabled) { border-color: #94a3b8; }
            .cef-pill:disabled { opacity: 0.45; cursor: not-allowed; }
            .cef-pill.active {
                background: #047857;
                border-color: #047857;
                color: #ffffff;
            }

            .cef-text-inp {
                width: 100%;
                box-sizing: border-box;
                padding: 0.48rem 0.65rem;
                border-radius: 8px;
                border: 1px solid #cbd5e1;
                background: #ffffff;
                color: #0f172a;
                font-size: 0.78rem;
                font-weight: 700;
                outline: none;
                font-family: inherit;
            }
            .cef-text-inp:focus {
                border-color: #047857;
                box-shadow: 0 0 0 2px rgba(4, 120, 87, 0.15);
            }

            .cef-field-lbl {
                display: block;
                font-size: 0.71rem;
                font-weight: 700;
                color: #475569;
                margin: 0.5rem 0 0.25rem;
            }

            .cef-slider-row {
                display: flex;
                flex-direction: column;
                gap: 3px;
                margin-top: 0.45rem;
            }
            .cef-slider-row:first-of-type { margin-top: 0; }
            .cef-slider-lbl {
                display: flex;
                justify-content: space-between;
                font-size: 0.73rem;
                font-weight: 700;
                color: #334155;
            }
            .cef-slider-row input[type="range"] {
                width: 100%;
                accent-color: #047857;
                cursor: pointer;
            }

            .cef-bg-swatches {
                display: flex;
                align-items: center;
                gap: 0.42rem;
                flex-wrap: wrap;
            }
            .cef-swatch {
                width: 26px;
                height: 26px;
                border-radius: 8px;
                border: 2px solid #cbd5e1;
                cursor: pointer;
                padding: 0;
                transition: transform 0.12s ease, border-color 0.12s ease;
            }
            .cef-swatch.active {
                border-color: #047857;
                transform: scale(1.1);
                box-shadow: 0 0 0 2px rgba(4, 120, 87, 0.25);
            }
            .cef-swatch-checker {
                background-image:
                    linear-gradient(45deg, #cbd5e1 25%, transparent 25%),
                    linear-gradient(-45deg, #cbd5e1 25%, transparent 25%),
                    linear-gradient(45deg, transparent 75%, #cbd5e1 75%),
                    linear-gradient(-45deg, transparent 75%, #cbd5e1 75%);
                background-size: 10px 10px;
                background-position: 0 0, 0 5px, 5px -5px, -5px 0;
                background-color: #ffffff;
            }
            .cef-color-custom {
                width: 30px;
                height: 26px;
                border: 1px solid #cbd5e1;
                border-radius: 8px;
                padding: 2px;
                background: #ffffff;
                cursor: pointer;
            }

            .cef-presets-grid {
                display: flex;
                flex-wrap: wrap;
                gap: 0.35rem;
                margin-bottom: 0.5rem;
            }
            .cef-preset-chip {
                border: none;
                border-radius: 999px;
                padding: 0.28rem 0.62rem;
                font-size: 0.68rem;
                font-weight: 800;
                cursor: pointer;
                color: #ffffff;
                opacity: 0.86;
                transition: transform 0.12s ease, opacity 0.12s ease;
            }
            .cef-preset-chip:hover { opacity: 1; transform: translateY(-1px); }
            .cef-preset-chip.active {
                opacity: 1;
                box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px #0f172a;
            }

            .cef-sub-body.is-disabled {
                opacity: 0.48;
                pointer-events: none;
            }
            .cef-mini-hint {
                font-size: 0.68rem;
                color: #64748b;
                margin-top: 0.35rem;
                line-height: 1.35;
            }

            .cef-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 0.85rem 1.2rem;
                border-top: 1px solid #e2e8f0;
                background: #f8fafc;
                gap: 0.6rem;
                flex-wrap: wrap;
            }
            .cef-btn {
                border-radius: 10px;
                padding: 0.55rem 1rem;
                font-size: 0.8rem;
                font-weight: 800;
                cursor: pointer;
                border: 1px solid transparent;
                font-family: inherit;
            }
            .cef-btn-light {
                background: #ffffff;
                border-color: #cbd5e1;
                color: #334155;
            }
            .cef-btn-light:hover { background: #f1f5f9; }
            .cef-btn-primary {
                background: #047857;
                color: #ffffff;
            }
            .cef-btn-primary:hover { background: #065f46; }
            .cef-btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
        `;
        document.head.appendChild(st);
    }

    function asegurarModal() {
        inyectarEstilos();
        let modal = document.getElementById(MODAL_ID);
        if (modal) return modal;

        const presetsHtml = SELLOS_PRESETS.map((p, idx) =>
            `<button type="button" class="cef-preset-chip ${idx === 0 ? 'active' : ''}" data-sello-preset="${idx}" style="background:${p.bg}; color:${p.fg};">${p.label}</button>`
        ).join('');

        const wrap = document.createElement('div');
        wrap.innerHTML = `
            <div class="cef-overlay" id="${MODAL_ID}" aria-hidden="true">
                <div class="cef-modal" role="dialog" aria-labelledby="cef-title">
                    <header class="cef-header">
                        <div>
                            <h3 id="cef-title">🎨 Editor Rápido de Foto</h3>
                            <p>Ajusta encuadre, luz, color, marca de agua y sellos. Al guardar se optimiza en WebP.</p>
                        </div>
                        <button type="button" class="cef-close" id="cef-btn-close">✕</button>
                    </header>

                    <div class="cef-body">
                        <div class="cef-stage-col">
                            <div class="cef-cors-warn" id="cef-cors-warn">
                                ⚠️ Esta imagen proviene de una web externa que bloquea la edición directa (CORS).<br>
                                Copiá la imagen (clic derecho → Copiar imagen) y pegala con <strong>Ctrl + V</strong> en la ficha del producto para editarla y guardarla en tu Bóveda.
                            </div>
                            <div class="cef-canvas-wrap">
                                <canvas id="cef-preview-canvas" width="460" height="380"></canvas>
                            </div>
                            <div class="cef-stage-bar">
                                <span class="cef-stage-hint">Arrastra el recuadro para mover o la esquina verde para redimensionar.</span>
                                <button type="button" class="cef-compare-btn" id="cef-btn-compare">👁️ Mantener: Ver Original</button>
                            </div>
                        </div>

                        <div class="cef-controls-col">
                            <div class="cef-tabs" id="cef-tabs-nav">
                                <button type="button" class="cef-tab-btn active" data-ceftab="ajustes">🛠️ Ajustes</button>
                                <button type="button" class="cef-tab-btn" data-ceftab="marca">🏷️ Marca</button>
                                <button type="button" class="cef-tab-btn" data-ceftab="tapar">🙈 Tapar</button>
                            </div>

                            <!-- PESTAÑA 1: AJUSTES, RECORTE Y FONDO -->
                            <div class="cef-tab-panel active" id="cef-panel-ajustes">
                                <button type="button" class="cef-auto-btn" id="cef-btn-auto">✨ Auto-Mejorar Foto (1 Clic)</button>

                                <div class="cef-section">
                                    <div class="cef-sec-head">
                                        <strong>📐 Recorte y Rotación</strong>
                                    </div>
                                    <div class="cef-btn-row" id="cef-ratio-group">
                                        <button type="button" class="cef-pill active" data-ratio="original">Original</button>
                                        <button type="button" class="cef-pill" data-ratio="1:1">1:1</button>
                                        <button type="button" class="cef-pill" data-ratio="4:5">4:5</button>
                                        <button type="button" class="cef-pill" data-ratio="libre">Libre</button>
                                    </div>
                                    <div class="cef-btn-row" style="margin-top:0.5rem;">
                                        <button type="button" class="cef-pill" id="cef-btn-rot-izq">↺ -90°</button>
                                        <button type="button" class="cef-pill" id="cef-btn-rot-der">↻ +90°</button>
                                        <button type="button" class="cef-pill" id="cef-btn-flip">⇄ Espejo</button>
                                    </div>
                                </div>

                                <div class="cef-section">
                                    <div class="cef-sec-head">
                                        <strong>☀️ Luz y Color</strong>
                                    </div>
                                    <div class="cef-slider-row">
                                        <div class="cef-slider-lbl"><span>Brillo</span><span id="cef-val-brillo">100%</span></div>
                                        <input type="range" id="cef-rng-brillo" min="50" max="150" value="100">
                                    </div>
                                    <div class="cef-slider-row">
                                        <div class="cef-slider-lbl"><span>Contraste</span><span id="cef-val-contraste">100%</span></div>
                                        <input type="range" id="cef-rng-contraste" min="50" max="150" value="100">
                                    </div>
                                    <div class="cef-slider-row">
                                        <div class="cef-slider-lbl"><span>Saturación</span><span id="cef-val-saturacion">100%</span></div>
                                        <input type="range" id="cef-rng-saturacion" min="0" max="200" value="100">
                                    </div>
                                </div>

                                <div class="cef-section">
                                    <div class="cef-sec-head">
                                        <strong>🎨 Fondo y Margen</strong>
                                    </div>
                                    <div class="cef-bg-swatches" id="cef-bg-swatches">
                                        <button type="button" class="cef-swatch cef-swatch-checker active" data-bg="transparent" title="Transparente"></button>
                                        <button type="button" class="cef-swatch" data-bg="#ffffff" style="background:#ffffff;" title="Blanco Estudio"></button>
                                        <button type="button" class="cef-swatch" data-bg="#f1f5f9" style="background:#f1f5f9;" title="Gris Claro"></button>
                                        <button type="button" class="cef-swatch" data-bg="#fef3c7" style="background:#fef3c7;" title="Crema Cálido"></button>
                                        <button type="button" class="cef-swatch" data-bg="#0f172a" style="background:#0f172a;" title="Oscuro Premium"></button>
                                        <input type="color" id="cef-bg-custom" class="cef-color-custom" value="#ffffff" title="Elegir cualquier color">
                                    </div>
                                    <div class="cef-slider-row" style="margin-top:0.65rem;">
                                        <div class="cef-slider-lbl"><span>Margen / Aire alrededor</span><span id="cef-val-margen">0%</span></div>
                                        <input type="range" id="cef-rng-margen" min="0" max="20" value="0">
                                    </div>
                                </div>
                            </div>

                            <!-- PESTAÑA 2: MARCA DE AGUA Y SELLOS PROMOCIONALES -->
                            <div class="cef-tab-panel" id="cef-panel-marca">
                                <div class="cef-section">
                                    <div class="cef-sec-head">
                                        <strong>🛡️ Marca de Agua del Negocio</strong>
                                        <label class="cef-toggle-lbl">
                                            <input type="checkbox" id="cef-chk-wm">
                                            <span>Activar</span>
                                        </label>
                                    </div>

                                    <div class="cef-sub-body is-disabled" id="cef-wm-body">
                                        <div class="cef-btn-row" id="cef-wm-tipo-group">
                                            <button type="button" class="cef-pill active" data-wmtipo="texto">Texto</button>
                                            <button type="button" class="cef-pill" data-wmtipo="logo">Solo Logo</button>
                                            <button type="button" class="cef-pill" data-wmtipo="ambos">Logo + Texto</button>
                                        </div>
                                        <div class="cef-mini-hint" id="cef-wm-nologo-hint" style="display:none;">
                                            💡 No se detectó un logotipo compatible. Cargalo en <strong>Ajustes → Negocio</strong> o elegilo ahora:
                                        </div>
                                        <div style="margin-top:0.45rem; display:flex; align-items:center; gap:0.45rem;">
                                            <label class="cef-pill" for="cef-file-wm-logo" style="flex:0 1 auto; cursor:pointer;">🖼️ Subir / Cambiar Logo</label>
                                            <input type="file" id="cef-file-wm-logo" accept="image/*" hidden>
                                        </div>

                                        <label class="cef-field-lbl" for="cef-inp-wm-texto">Texto de marca de agua</label>
                                        <input type="text" id="cef-inp-wm-texto" class="cef-text-inp" maxlength="40" placeholder="Nombre de tu comercio...">

                                        <label class="cef-field-lbl">Posición</label>
                                        <div class="cef-btn-row" id="cef-wm-pos-group">
                                            <button type="button" class="cef-pill" data-wmpos="tl" title="Arriba Izquierda">↖</button>
                                            <button type="button" class="cef-pill" data-wmpos="tr" title="Arriba Derecha">↗</button>
                                            <button type="button" class="cef-pill" data-wmpos="bl" title="Abajo Izquierda">↙</button>
                                            <button type="button" class="cef-pill active" data-wmpos="br" title="Abajo Derecha">↘</button>
                                            <button type="button" class="cef-pill" data-wmpos="center" title="Diagonal Centrada">╱ Centro</button>
                                        </div>

                                        <label class="cef-field-lbl">Tono del texto</label>
                                        <div class="cef-btn-row" id="cef-wm-color-group">
                                            <button type="button" class="cef-pill active" data-wmcolor="light">⚪ Claro (Blanco)</button>
                                            <button type="button" class="cef-pill" data-wmcolor="dark">⚫ Oscuro (Negro)</button>
                                        </div>

                                        <div class="cef-slider-row">
                                            <div class="cef-slider-lbl"><span>Opacidad</span><span id="cef-val-wm-opac">55%</span></div>
                                            <input type="range" id="cef-rng-wm-opac" min="15" max="95" value="55">
                                        </div>
                                        <div class="cef-slider-row">
                                            <div class="cef-slider-lbl"><span>Tamaño</span><span id="cef-val-wm-size">100%</span></div>
                                            <input type="range" id="cef-rng-wm-size" min="60" max="160" value="100">
                                        </div>
                                    </div>
                                </div>

                                <div class="cef-section">
                                    <div class="cef-sec-head">
                                        <strong>🏷️ Sello Promocional</strong>
                                        <label class="cef-toggle-lbl">
                                            <input type="checkbox" id="cef-chk-sello">
                                            <span>Activar</span>
                                        </label>
                                    </div>

                                    <div class="cef-sub-body is-disabled" id="cef-sello-body">
                                        <div class="cef-presets-grid" id="cef-sello-presets">
                                            ${presetsHtml}
                                        </div>

                                        <label class="cef-field-lbl" for="cef-inp-sello-texto">Texto del sello (editable)</label>
                                        <input type="text" id="cef-inp-sello-texto" class="cef-text-inp" maxlength="22" value="OFERTA" placeholder="Ej: 20% OFF, CUOTAS...">

                                        <label class="cef-field-lbl">Estilo y Color</label>
                                        <div class="cef-btn-row" id="cef-sello-estilo-group" style="margin-bottom:0.45rem;">
                                            <button type="button" class="cef-pill active" data-sestilo="pill">Pastilla</button>
                                            <button type="button" class="cef-pill" data-sestilo="tag">Etiqueta</button>
                                            <button type="button" class="cef-pill" data-sestilo="circle">Círculo</button>
                                        </div>
                                        <div class="cef-bg-swatches" id="cef-sello-colors">
                                            <button type="button" class="cef-swatch active" data-sbg="#dc2626" style="background:#dc2626;" title="Rojo Oferta"></button>
                                            <button type="button" class="cef-swatch" data-sbg="#059669" style="background:#059669;" title="Verde Nuevo"></button>
                                            <button type="button" class="cef-swatch" data-sbg="#2563eb" style="background:#2563eb;" title="Azul Envío"></button>
                                            <button type="button" class="cef-swatch" data-sbg="#d97706" style="background:#d97706;" title="Ámbar Destacado"></button>
                                            <button type="button" class="cef-swatch" data-sbg="#7c3aed" style="background:#7c3aed;" title="Violeta Promo"></button>
                                            <button type="button" class="cef-swatch" data-sbg="#0f172a" style="background:#0f172a;" title="Negro Premium"></button>
                                            <input type="color" id="cef-sello-custom" class="cef-color-custom" value="#dc2626" title="Color personalizado">
                                        </div>

                                        <label class="cef-field-lbl">Esquina</label>
                                        <div class="cef-btn-row" id="cef-sello-pos-group">
                                            <button type="button" class="cef-pill active" data-spos="tl">↖ Arriba Izq</button>
                                            <button type="button" class="cef-pill" data-spos="tr">↗ Arriba Der</button>
                                            <button type="button" class="cef-pill" data-spos="bl">↙ Abajo Izq</button>
                                            <button type="button" class="cef-pill" data-spos="br">↘ Abajo Der</button>
                                        </div>

                                        <div class="cef-slider-row">
                                            <div class="cef-slider-lbl"><span>Tamaño del sello</span><span id="cef-val-sello-size">100%</span></div>
                                            <input type="range" id="cef-rng-sello-size" min="70" max="140" value="100">
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- PESTAÑA 3: TAPAR / CENSURAR (BLUR O BLOQUE SÓLIDO) -->
                            <div class="cef-tab-panel" id="cef-panel-tapar">
                                <div class="cef-section">
                                    <div class="cef-sec-head">
                                        <strong>🙈 Tapar Precios o Códigos</strong>
                                        <span id="cef-tapar-count" style="font-size:0.72rem; font-weight:800; color:#047857;">0 zonas</span>
                                    </div>
                                    <p class="cef-mini-hint" style="margin-top:0; margin-bottom:0.55rem;">
                                        Arrastrá directamente sobre la foto para crear recuadros que oculten precios viejos, códigos o datos del fondo.
                                    </p>

                                    <label class="cef-field-lbl">Tipo de cobertura</label>
                                    <div class="cef-btn-row" id="cef-tapar-tipo-group">
                                        <button type="button" class="cef-pill active" data-ttipo="blur">🌫️ Borroneo (Blur)</button>
                                        <button type="button" class="cef-pill" data-ttipo="solid">⬛ Bloque Sólido</button>
                                    </div>

                                    <div id="cef-tapar-blur-box" class="cef-slider-row" style="margin-top:0.65rem;">
                                        <div class="cef-slider-lbl"><span>Intensidad del borroneo</span><span id="cef-val-tapar-blur">12 px</span></div>
                                        <input type="range" id="cef-rng-tapar-blur" min="4" max="24" value="12">
                                    </div>

                                    <div id="cef-tapar-color-box" style="display:none; margin-top:0.65rem;">
                                        <label class="cef-field-lbl" style="margin-top:0;">Color del bloque</label>
                                        <div class="cef-bg-swatches" id="cef-tapar-colors">
                                            <button type="button" class="cef-swatch active" data-tcol="#ffffff" style="background:#ffffff;" title="Blanco (ideal fondos blancos)"></button>
                                            <button type="button" class="cef-swatch" data-tcol="#f1f5f9" style="background:#f1f5f9;" title="Gris Claro"></button>
                                            <button type="button" class="cef-swatch" data-tcol="#0f172a" style="background:#0f172a;" title="Negro"></button>
                                            <button type="button" class="cef-swatch" data-tcol="#fef3c7" style="background:#fef3c7;" title="Crema"></button>
                                            <input type="color" id="cef-tapar-custom" class="cef-color-custom" value="#ffffff" title="Elegir cualquier color">
                                        </div>
                                    </div>

                                    <div class="cef-btn-row" style="margin-top:0.75rem;">
                                        <button type="button" class="cef-pill" id="cef-btn-tapar-undo">↩️ Deshacer último</button>
                                        <button type="button" class="cef-pill" id="cef-btn-tapar-clear">🗑️ Borrar todos</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <footer class="cef-footer">
                        <button type="button" class="cef-btn cef-btn-light" id="cef-btn-reset">↺ Restablecer</button>
                        <div style="display:flex; gap:0.5rem;">
                            <button type="button" class="cef-btn cef-btn-light" id="cef-btn-cancel">Cancelar</button>
                            <button type="button" class="cef-btn cef-btn-primary" id="cef-btn-save">✅ Aplicar Foto Editada</button>
                        </div>
                    </footer>
                </div>
            </div>
        `;

        modal = wrap.firstElementChild;
        document.body.appendChild(modal);
        enlazarEventos(modal);
        return modal;
    }

    function construirCanvasRotado() {
        const img = state.imgOriginal;
        if (!img) return null;
        const natW = img.naturalWidth || img.width || 1;
        const natH = img.naturalHeight || img.height || 1;
        const girado90 = Math.abs(state.rotacion % 180) === 90;

        const c = document.createElement('canvas');
        c.width = girado90 ? natH : natW;
        c.height = girado90 ? natW : natH;
        const ctx = c.getContext('2d');

        ctx.translate(c.width / 2, c.height / 2);
        ctx.rotate((state.rotacion * Math.PI) / 180);
        ctx.scale(state.flipH ? -1 : 1, 1);
        ctx.drawImage(img, -natW / 2, -natH / 2, natW, natH);
        return c;
    }

    function dibujarRectRedondeado(ctx, x, y, w, h, r) {
        const rad = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.arcTo(x + w, y, x + w, y + h, rad);
        ctx.arcTo(x + w, y + h, x, y + h, rad);
        ctx.arcTo(x, y + h, x, y, rad);
        ctx.arcTo(x, y, x + w, y, rad);
        ctx.closePath();
    }

    function colorTextoContraste(hex) {
        const clean = String(hex || '').replace('#', '');
        if (clean.length !== 6) return '#ffffff';
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return lum > 0.65 ? '#0f172a' : '#ffffff';
    }

    /* --- DIBUJO DE MARCA DE AGUA (DENTRO DEL ÁREA DE RECORTE) --- */
    function dibujarMarcaDeAgua(ctx, rx, ry, rw, rh) {
        if (!state.wmActiva) return;

        const texto = String(state.wmTexto || '').trim();
        const usarLogo = (state.wmTipo === 'logo' || state.wmTipo === 'ambos') && Boolean(state.logoNegocioImg);
        const usarTexto = (state.wmTipo === 'texto' || state.wmTipo === 'ambos') && texto.length > 0;
        if (!usarLogo && !usarTexto) return;

        const base = Math.min(rw, rh);
        const factor = state.wmTamano / 100;
        const fontSize = Math.max(10, Math.round(base * 0.052 * factor));
        const margin = Math.max(8, Math.round(base * 0.04));

        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, ry, rw, rh);
        ctx.clip();

        ctx.globalAlpha = Math.max(0.1, Math.min(1, state.wmOpacidad / 100));
        ctx.font = `800 ${fontSize}px Inter, system-ui, sans-serif`;
        ctx.textBaseline = 'middle';

        const logoH = usarLogo ? Math.round(fontSize * 1.65) : 0;
        const logoW = usarLogo
            ? Math.round(logoH * ((state.logoNegocioImg.naturalWidth || 1) / Math.max(1, state.logoNegocioImg.naturalHeight || 1)))
            : 0;
        const gap = (usarLogo && usarTexto) ? Math.round(fontSize * 0.45) : 0;
        const textW = usarTexto ? Math.ceil(ctx.measureText(texto).width) : 0;
        const totalW = logoW + gap + textW;
        const totalH = Math.max(logoH, fontSize);

        const dibujarContenido = (cx, cy) => {
            const startX = cx - totalW / 2;
            if (usarLogo) {
                ctx.drawImage(state.logoNegocioImg, startX, cy - logoH / 2, logoW, logoH);
            }
            if (usarTexto) {
                const esOscuro = state.wmColor === 'dark';
                ctx.fillStyle = esOscuro ? '#0f172a' : '#ffffff';
                ctx.shadowColor = esOscuro ? 'rgba(255,255,255,0.65)' : 'rgba(15,23,42,0.75)';
                ctx.shadowBlur = Math.max(2, Math.round(fontSize * 0.16));
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 1;
                ctx.textAlign = 'left';
                ctx.fillText(texto, startX + logoW + gap, cy);
            }
        };

        if (state.wmPosicion === 'center') {
            ctx.translate(rx + rw / 2, ry + rh / 2);
            ctx.rotate((-24 * Math.PI) / 180);
            dibujarContenido(0, 0);
        } else {
            let cx = rx + rw - margin - totalW / 2;
            let cy = ry + rh - margin - totalH / 2;
            if (state.wmPosicion === 'tl') {
                cx = rx + margin + totalW / 2;
                cy = ry + margin + totalH / 2;
            } else if (state.wmPosicion === 'tr') {
                cx = rx + rw - margin - totalW / 2;
                cy = ry + margin + totalH / 2;
            } else if (state.wmPosicion === 'bl') {
                cx = rx + margin + totalW / 2;
                cy = ry + rh - margin - totalH / 2;
            }
            dibujarContenido(cx, cy);
        }

        ctx.restore();
    }

    /* --- DIBUJO DE SELLO PROMOCIONAL (DENTRO DEL ÁREA DE RECORTE) --- */
    function dibujarSelloPromo(ctx, rx, ry, rw, rh) {
        if (!state.selloActivo) return;
        const texto = String(state.selloTexto || '').trim().toUpperCase();
        if (!texto) return;

        const base = Math.min(rw, rh);
        const factor = state.selloTamano / 100;
        const margin = Math.max(8, Math.round(base * 0.04));
        const fgColor = colorTextoContraste(state.selloBg);

        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, ry, rw, rh);
        ctx.clip();

        ctx.shadowColor = 'rgba(15, 23, 42, 0.32)';
        ctx.shadowBlur = Math.max(4, Math.round(base * 0.02));
        ctx.shadowOffsetY = 2;

        if (state.selloEstilo === 'circle') {
            const radius = Math.max(22, Math.round(base * 0.115 * factor));
            let cx = rx + margin + radius;
            let cy = ry + margin + radius;
            if (state.selloPosicion === 'tr') { cx = rx + rw - margin - radius; cy = ry + margin + radius; }
            else if (state.selloPosicion === 'bl') { cx = rx + margin + radius; cy = ry + rh - margin - radius; }
            else if (state.selloPosicion === 'br') { cx = rx + rw - margin - radius; cy = ry + rh - margin - radius; }

            ctx.fillStyle = state.selloBg;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.fill();

            ctx.shadowColor = 'transparent';
            ctx.strokeStyle = 'rgba(255,255,255,0.45)';
            ctx.lineWidth = Math.max(1.5, radius * 0.06);
            ctx.beginPath();
            ctx.arc(cx, cy, radius * 0.86, 0, Math.PI * 2);
            ctx.stroke();

            const fontSize = Math.max(9, Math.round(radius * 0.36));
            ctx.font = `900 ${fontSize}px Inter, system-ui, sans-serif`;
            ctx.fillStyle = fgColor;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(texto, cx, cy, radius * 1.55);
        } else {
            const fontSize = Math.max(10, Math.round(base * 0.046 * factor));
            ctx.font = `900 ${fontSize}px Inter, system-ui, sans-serif`;
            const textW = Math.ceil(ctx.measureText(texto).width);
            const padX = Math.round(fontSize * 0.72);
            const padY = Math.round(fontSize * 0.42);
            const boxW = Math.min(rw - margin * 2, textW + padX * 2);
            const boxH = fontSize + padY * 2;
            const rad = state.selloEstilo === 'pill' ? boxH / 2 : Math.round(fontSize * 0.35);

            let bx = rx + margin;
            let by = ry + margin;
            if (state.selloPosicion === 'tr') { bx = rx + rw - margin - boxW; by = ry + margin; }
            else if (state.selloPosicion === 'bl') { bx = rx + margin; by = ry + rh - margin - boxH; }
            else if (state.selloPosicion === 'br') { bx = rx + rw - margin - boxW; by = ry + rh - margin - boxH; }

            ctx.fillStyle = state.selloBg;
            dibujarRectRedondeado(ctx, bx, by, boxW, boxH, rad);
            ctx.fill();

            ctx.shadowColor = 'transparent';
            ctx.fillStyle = fgColor;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(texto, bx + boxW / 2, by + boxH / 2 + 0.5, boxW - padX);
        }

        ctx.restore();
    }

    function aplicarRatioPreset(modo) {
        state.ratioMode = modo;
        const tmp = construirCanvasRotado();
        if (!tmp) return;

        if (modo === 'original') {
            state.crop = { x: 0, y: 0, w: 1, h: 1 };
        } else if (modo === '1:1' || modo === '4:5') {
            const targetRatio = modo === '1:1' ? 1 : (4 / 5);
            const imgRatio = tmp.width / tmp.height;
            let cw, ch;
            if (imgRatio > targetRatio) {
                ch = 1;
                cw = targetRatio / imgRatio;
            } else {
                cw = 1;
                ch = imgRatio / targetRatio;
            }
            state.crop = { x: (1 - cw) / 2, y: (1 - ch) / 2, w: cw, h: ch };
        } else if (modo === 'libre') {
            if (state.crop.w > 0.98 && state.crop.h > 0.98) {
                state.crop = { x: 0.08, y: 0.08, w: 0.84, h: 0.84 };
            }
        }

        document.querySelectorAll('#cef-ratio-group .cef-pill').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-ratio') === modo);
        });
        dibujarVistaPrevia();
    }

    function dibujarCheckerboard(ctx, x, y, w, h) {
        const sz = 10;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#e2e8f0';
        for (let py = y; py < y + h; py += sz) {
            for (let px = x; px < x + w; px += sz) {
                if (((Math.floor((px - x) / sz) + Math.floor((py - y) / sz)) % 2) === 0) {
                    ctx.fillRect(px, py, sz, sz);
                }
            }
        }
        ctx.restore();
    }

    function dibujarVistaPrevia() {
        const canvas = document.getElementById('cef-preview-canvas');
        if (!canvas || !state.imgOriginal) return;
        const ctx = canvas.getContext('2d');

        const tmp = state.viendoOriginal ? (() => {
            const c = document.createElement('canvas');
            c.width = state.imgOriginal.naturalWidth || 1;
            c.height = state.imgOriginal.naturalHeight || 1;
            c.getContext('2d').drawImage(state.imgOriginal, 0, 0);
            return c;
        })() : construirCanvasRotado();

        if (!tmp) return;

        const maxW = 460;
        const maxH = 380;
        const scale = Math.min(maxW / tmp.width, maxH / tmp.height);
        const drawW = Math.max(1, Math.round(tmp.width * scale));
        const drawH = Math.max(1, Math.round(tmp.height * scale));

        canvas.width = drawW;
        canvas.height = drawH;
        state.viewBox = { x: 0, y: 0, w: drawW, h: drawH, tmpW: tmp.width, tmpH: tmp.height };

        ctx.clearRect(0, 0, drawW, drawH);

        // 1. Fondo
        if (state.viendoOriginal || state.fondo === 'transparent') {
            dibujarCheckerboard(ctx, 0, 0, drawW, drawH);
        } else {
            ctx.fillStyle = state.fondo;
            ctx.fillRect(0, 0, drawW, drawH);
        }

        // 2. Imagen con margen y filtros
        const padPx = state.viendoOriginal ? 0 : Math.round(Math.min(drawW, drawH) * (state.margenPct / 100));
        const imgW = drawW - padPx * 2;
        const imgH = drawH - padPx * 2;
        state.viewBox.imgX = padPx;
        state.viewBox.imgY = padPx;
        state.viewBox.imgW = Math.max(1, imgW);
        state.viewBox.imgH = Math.max(1, imgH);

        ctx.save();
        if (!state.viendoOriginal) {
            ctx.filter = `brightness(${state.brillo}%) contrast(${state.contraste}%) saturate(${state.saturacion}%)`;
        }
        ctx.drawImage(tmp, padPx, padPx, imgW, imgH);
        ctx.restore();

        // 2B. Máscaras de borroneo / bloque sólido
        if (!state.viendoOriginal) {
            dibujarMascarasSobreRect(ctx, tmp, padPx, padPx, imgW, imgH, state.mascaras, state.mascaraEnCurso);
        }

        // Área activa (completa o recortada) para previsualizar marca y sello en su posición real
        const cx = state.ratioMode === 'original' ? 0 : Math.round(state.crop.x * drawW);
        const cy = state.ratioMode === 'original' ? 0 : Math.round(state.crop.y * drawH);
        const cw = state.ratioMode === 'original' ? drawW : Math.round(state.crop.w * drawW);
        const ch = state.ratioMode === 'original' ? drawH : Math.round(state.crop.h * drawH);

        // 3. Marca de agua y Sello promocional
        if (!state.viendoOriginal) {
            dibujarMarcaDeAgua(ctx, cx, cy, cw, ch);
            dibujarSelloPromo(ctx, cx, cy, cw, ch);
        }

        // 4. Superposición de recorte
        if (!state.viendoOriginal && state.ratioMode !== 'original') {
            ctx.save();
            ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
            ctx.fillRect(0, 0, drawW, cy);
            ctx.fillRect(0, cy + ch, drawW, drawH - (cy + ch));
            ctx.fillRect(0, cy, cx, ch);
            ctx.fillRect(cx + cw, cy, drawW - (cx + cw), ch);

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.strokeRect(cx + 1, cy + 1, Math.max(1, cw - 2), Math.max(1, ch - 2));

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(cx + cw / 3, cy); ctx.lineTo(cx + cw / 3, cy + ch);
            ctx.moveTo(cx + (cw * 2) / 3, cy); ctx.lineTo(cx + (cw * 2) / 3, cy + ch);
            ctx.moveTo(cx, cy + ch / 3); ctx.lineTo(cx + cw, cy + ch / 3);
            ctx.moveTo(cx, cy + (ch * 2) / 3); ctx.lineTo(cx + cw, cy + (ch * 2) / 3);
            ctx.stroke();

            const hSz = 16;
            ctx.fillStyle = '#10b981';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.fillRect(cx + cw - hSz, cy + ch - hSz, hSz, hSz);
            ctx.strokeRect(cx + cw - hSz, cy + ch - hSz, hSz, hSz);
            ctx.restore();
        }
    }

    function dibujarMascarasSobreRect(ctx, srcImgCanvas, ox, oy, ow, oh, mascaras, enCurso) {
        const lista = enCurso ? [...mascaras, enCurso] : mascaras;
        if (!lista || lista.length === 0) return;

        const escalaBlur = Math.min(ow, oh) / 380;

        lista.forEach((m) => {
            const rx = ox + m.x * ow;
            const ry = oy + m.y * oh;
            const rw = m.w * ow;
            const rh = m.h * oh;
            if (rw < 2 || rh < 2) return;

            ctx.save();
            if (m.tipo === 'blur') {
                dibujarRectRedondeado(ctx, rx, ry, rw, rh, 4);
                ctx.clip();
                const blurPx = Math.max(2, Math.round((m.intensidad || 12) * escalaBlur));
                ctx.filter = `brightness(${state.brillo}%) contrast(${state.contraste}%) saturate(${state.saturacion}%) blur(${blurPx}px)`;
                ctx.drawImage(srcImgCanvas, ox, oy, ow, oh);
            } else {
                ctx.fillStyle = m.color || '#ffffff';
                dibujarRectRedondeado(ctx, rx, ry, rw, rh, 4);
                ctx.fill();
            }

            if (m === enCurso) {
                ctx.filter = 'none';
                ctx.strokeStyle = '#10b981';
                ctx.lineWidth = 2;
                ctx.setLineDash([5, 3]);
                ctx.strokeRect(rx, ry, rw, rh);
            }
            ctx.restore();
        });
    }

    function generarWebpFinal() {
        const tmp = construirCanvasRotado();
        if (!tmp) return null;

        // Aplicar filtros + máscaras sobre la imagen rotada completa antes del recorte
        const tmpProcesado = document.createElement('canvas');
        tmpProcesado.width = tmp.width;
        tmpProcesado.height = tmp.height;
        const tctx = tmpProcesado.getContext('2d');
        tctx.filter = `brightness(${state.brillo}%) contrast(${state.contraste}%) saturate(${state.saturacion}%)`;
        tctx.drawImage(tmp, 0, 0);
        tctx.filter = 'none';
        if (state.mascaras.length > 0) {
            dibujarMascarasSobreRect(tctx, tmp, 0, 0, tmp.width, tmp.height, state.mascaras, null);
        }

        const sx = Math.round(state.crop.x * tmpProcesado.width);
        const sy = Math.round(state.crop.y * tmpProcesado.height);
        const sw = Math.max(1, Math.round(state.crop.w * tmpProcesado.width));
        const sh = Math.max(1, Math.round(state.crop.h * tmpProcesado.height));

        const maxLado = 1000;
        const escala = Math.min(1, maxLado / Math.max(sw, sh));
        const outW = Math.max(1, Math.round(sw * escala));
        const outH = Math.max(1, Math.round(sh * escala));

        const out = document.createElement('canvas');
        out.width = outW;
        out.height = outH;
        const ctx = out.getContext('2d');

        if (state.fondo !== 'transparent') {
            ctx.fillStyle = state.fondo;
            ctx.fillRect(0, 0, outW, outH);
        }

        const padPx = Math.round(Math.min(outW, outH) * (state.margenPct / 100));
        ctx.drawImage(tmpProcesado, sx, sy, sw, sh, padPx, padPx, outW - padPx * 2, outH - padPx * 2);

        // Estampar marca de agua y sello promocional en alta resolución
        dibujarMarcaDeAgua(ctx, 0, 0, outW, outH);
        dibujarSelloPromo(ctx, 0, 0, outW, outH);

        const webp = out.toDataURL('image/webp', 0.88);
        return webp.startsWith('data:image/webp') ? webp : out.toDataURL('image/png');
    }

    function sincronizarUI() {
        const setRng = (id, val, lblId, suf = '%') => {
            const el = document.getElementById(id);
            const lbl = document.getElementById(lblId);
            if (el) el.value = val;
            if (lbl) lbl.textContent = `${val}${suf}`;
        };

        setRng('cef-rng-brillo', state.brillo, 'cef-val-brillo');
        setRng('cef-rng-contraste', state.contraste, 'cef-val-contraste');
        setRng('cef-rng-saturacion', state.saturacion, 'cef-val-saturacion');
        setRng('cef-rng-margen', state.margenPct, 'cef-val-margen');
        setRng('cef-rng-wm-opac', state.wmOpacidad, 'cef-val-wm-opac');
        setRng('cef-rng-wm-size', state.wmTamano, 'cef-val-wm-size');
        setRng('cef-rng-sello-size', state.selloTamano, 'cef-val-sello-size');

        const btnAuto = document.getElementById('cef-btn-auto');
        if (btnAuto) {
            btnAuto.classList.toggle('active', state.autoMejorado);
            btnAuto.textContent = state.autoMejorado ? '✨ Auto-Mejorar Activo ✓' : '✨ Auto-Mejorar Foto (1 Clic)';
        }

        document.querySelectorAll('#cef-bg-swatches .cef-swatch').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-bg') === state.fondo);
        });

        // Marca de agua UI
        const chkWm = document.getElementById('cef-chk-wm');
        const wmBody = document.getElementById('cef-wm-body');
        if (chkWm) chkWm.checked = state.wmActiva;
        if (wmBody) wmBody.classList.toggle('is-disabled', !state.wmActiva);

        const inpWm = document.getElementById('cef-inp-wm-texto');
        if (inpWm && document.activeElement !== inpWm) inpWm.value = state.wmTexto;

        document.querySelectorAll('#cef-wm-tipo-group .cef-pill').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-wmtipo') === state.wmTipo);
        });
        document.querySelectorAll('#cef-wm-pos-group .cef-pill').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-wmpos') === state.wmPosicion);
        });
        document.querySelectorAll('#cef-wm-color-group .cef-pill').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-wmcolor') === state.wmColor);
        });

        // Sello promocional UI
        const chkSello = document.getElementById('cef-chk-sello');
        const selloBody = document.getElementById('cef-sello-body');
        if (chkSello) chkSello.checked = state.selloActivo;
        if (selloBody) selloBody.classList.toggle('is-disabled', !state.selloActivo);

        const inpSello = document.getElementById('cef-inp-sello-texto');
        if (inpSello && document.activeElement !== inpSello) inpSello.value = state.selloTexto;

        const inpSelloColor = document.getElementById('cef-sello-custom');
        if (inpSelloColor) inpSelloColor.value = state.selloBg;

        document.querySelectorAll('#cef-sello-estilo-group .cef-pill').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-sestilo') === state.selloEstilo);
        });
        document.querySelectorAll('#cef-sello-pos-group .cef-pill').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-spos') === state.selloPosicion);
        });
        document.querySelectorAll('#cef-sello-colors .cef-swatch').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-sbg') === state.selloBg);
        });
        document.querySelectorAll('#cef-sello-presets .cef-preset-chip').forEach((b, idx) => {
            const p = SELLOS_PRESETS[idx];
            b.classList.toggle('active', p && p.label === state.selloTexto.toUpperCase());
        });

        // Controles Tapar / Censurar
        setRng('cef-rng-tapar-blur', state.taparBlur, 'cef-val-tapar-blur', ' px');
        document.querySelectorAll('#cef-tapar-tipo-group .cef-pill').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-ttipo') === state.taparTipo);
        });
        const blurBox = document.getElementById('cef-tapar-blur-box');
        const colBox = document.getElementById('cef-tapar-color-box');
        if (blurBox) blurBox.style.display = state.taparTipo === 'blur' ? 'flex' : 'none';
        if (colBox) colBox.style.display = state.taparTipo === 'solid' ? 'block' : 'none';

        document.querySelectorAll('#cef-tapar-colors .cef-swatch').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-tcol') === state.taparColor);
        });
        const inpTapCol = document.getElementById('cef-tapar-custom');
        if (inpTapCol) inpTapCol.value = state.taparColor;

        const cntEl = document.getElementById('cef-tapar-count');
        if (cntEl) cntEl.textContent = `${state.mascaras.length} ${state.mascaras.length === 1 ? 'zona' : 'zonas'}`;

        const btnUndo = document.getElementById('cef-btn-tapar-undo');
        const btnClear = document.getElementById('cef-btn-tapar-clear');
        if (btnUndo) btnUndo.disabled = state.mascaras.length === 0;
        if (btnClear) btnClear.disabled = state.mascaras.length === 0;

        actualizarDisponibilidadLogoUI();
    }

    function cambiarTab(tab) {
        state.tabActiva = ['ajustes', 'marca', 'tapar'].includes(tab) ? tab : 'ajustes';
        state.taparModoDibujo = state.tabActiva === 'tapar';

        document.querySelectorAll('#cef-tabs-nav .cef-tab-btn').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-ceftab') === state.tabActiva);
        });
        document.querySelectorAll('.cef-tab-panel').forEach(p => {
            p.classList.toggle('active', p.id === `cef-panel-${state.tabActiva}`);
        });

        const canvas = document.getElementById('cef-preview-canvas');
        if (canvas) canvas.classList.toggle('is-drawing', state.taparModoDibujo);

        const hint = document.querySelector('.cef-stage-hint');
        if (hint) {
            hint.textContent = state.taparModoDibujo
                ? '🙈 Modo Tapar activo: arrastrá sobre la foto para cubrir precios o códigos.'
                : 'Arrastra el recuadro para mover o la esquina verde para redimensionar.';
        }
    }

    function restablecerEstado() {
        const datosNeg = obtenerDatosNegocioLocal();
        state.rotacion = 0;
        state.flipH = false;
        state.brillo = 100;
        state.contraste = 100;
        state.saturacion = 100;
        state.autoMejorado = false;
        state.fondo = 'transparent';
        state.margenPct = 0;
        state.ratioMode = 'original';
        state.crop = { x: 0, y: 0, w: 1, h: 1 };
        state.viendoOriginal = false;

        state.wmActiva = false;
        state.wmTipo = 'texto';
        state.wmTexto = datosNeg.nombre;
        state.wmPosicion = 'br';
        state.wmColor = 'light';
        state.wmOpacidad = 55;
        state.wmTamano = 100;

        state.selloActivo = false;
        state.selloTexto = 'OFERTA';
        state.selloEstilo = 'pill';
        state.selloBg = '#dc2626';
        state.selloPosicion = 'tl';
        state.selloTamano = 100;

        state.taparModoDibujo = false;
        state.taparTipo = 'blur';
        state.taparBlur = 12;
        state.taparColor = '#ffffff';
        state.mascaras = [];
        state.mascaraEnCurso = null;

        cargarLogoNegocioSiExiste(datosNeg.logoSrc);
        cambiarTab('ajustes');
        sincronizarUI();
        aplicarRatioPreset('original');
    }

    function cerrar() {
        const modal = document.getElementById(MODAL_ID);
        if (!modal) return;
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
        state.onGuardar = null;
        state.drag = null;
    }

    function enlazarEventos(modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal || e.target.closest('#cef-btn-close') || e.target.closest('#cef-btn-cancel')) {
                cerrar();
                return;
            }

            const tabBtn = e.target.closest('.cef-tab-btn');
            if (tabBtn) {
                cambiarTab(tabBtn.getAttribute('data-ceftab'));
                return;
            }

            const ratioBtn = e.target.closest('#cef-ratio-group .cef-pill');
            if (ratioBtn) {
                aplicarRatioPreset(ratioBtn.getAttribute('data-ratio'));
                return;
            }

            if (e.target.closest('#cef-btn-rot-izq')) {
                state.rotacion = (state.rotacion + 270) % 360;
                aplicarRatioPreset(state.ratioMode);
                return;
            }
            if (e.target.closest('#cef-btn-rot-der')) {
                state.rotacion = (state.rotacion + 90) % 360;
                aplicarRatioPreset(state.ratioMode);
                return;
            }
            if (e.target.closest('#cef-btn-flip')) {
                state.flipH = !state.flipH;
                dibujarVistaPrevia();
                return;
            }

            if (e.target.closest('#cef-btn-auto')) {
                state.autoMejorado = !state.autoMejorado;
                if (state.autoMejorado) {
                    state.brillo = 106;
                    state.contraste = 114;
                    state.saturacion = 116;
                } else {
                    state.brillo = 100;
                    state.contraste = 100;
                    state.saturacion = 100;
                }
                sincronizarUI();
                dibujarVistaPrevia();
                return;
            }

            const sw = e.target.closest('#cef-bg-swatches .cef-swatch');
            if (sw) {
                state.fondo = sw.getAttribute('data-bg');
                sincronizarUI();
                dibujarVistaPrevia();
                return;
            }

            // Controles Marca de Agua
            const wmTipoBtn = e.target.closest('#cef-wm-tipo-group .cef-pill');
            if (wmTipoBtn && !wmTipoBtn.disabled) {
                state.wmTipo = wmTipoBtn.getAttribute('data-wmtipo');
                sincronizarUI();
                dibujarVistaPrevia();
                return;
            }
            const wmPosBtn = e.target.closest('#cef-wm-pos-group .cef-pill');
            if (wmPosBtn) {
                state.wmPosicion = wmPosBtn.getAttribute('data-wmpos');
                sincronizarUI();
                dibujarVistaPrevia();
                return;
            }
            const wmColorBtn = e.target.closest('#cef-wm-color-group .cef-pill');
            if (wmColorBtn) {
                state.wmColor = wmColorBtn.getAttribute('data-wmcolor');
                sincronizarUI();
                dibujarVistaPrevia();
                return;
            }

            // Controles Sello Promocional
            const presetBtn = e.target.closest('#cef-sello-presets .cef-preset-chip');
            if (presetBtn) {
                const idx = parseInt(presetBtn.getAttribute('data-sello-preset'), 10);
                const preset = SELLOS_PRESETS[idx];
                if (preset) {
                    state.selloTexto = preset.label;
                    state.selloBg = preset.bg;
                    sincronizarUI();
                    dibujarVistaPrevia();
                }
                return;
            }
            const sEstBtn = e.target.closest('#cef-sello-estilo-group .cef-pill');
            if (sEstBtn) {
                state.selloEstilo = sEstBtn.getAttribute('data-sestilo');
                sincronizarUI();
                dibujarVistaPrevia();
                return;
            }
            const sPosBtn = e.target.closest('#cef-sello-pos-group .cef-pill');
            if (sPosBtn) {
                state.selloPosicion = sPosBtn.getAttribute('data-spos');
                sincronizarUI();
                dibujarVistaPrevia();
                return;
            }
            const sColBtn = e.target.closest('#cef-sello-colors .cef-swatch');
            if (sColBtn) {
                state.selloBg = sColBtn.getAttribute('data-sbg');
                sincronizarUI();
                dibujarVistaPrevia();
                return;
            }

            // Controles Tapar / Censurar
            const tTipoBtn = e.target.closest('#cef-tapar-tipo-group .cef-pill');
            if (tTipoBtn) {
                state.taparTipo = tTipoBtn.getAttribute('data-ttipo');
                sincronizarUI();
                return;
            }
            const tColBtn = e.target.closest('#cef-tapar-colors .cef-swatch');
            if (tColBtn) {
                state.taparColor = tColBtn.getAttribute('data-tcol');
                sincronizarUI();
                return;
            }
            if (e.target.closest('#cef-btn-tapar-undo')) {
                state.mascaras.pop();
                sincronizarUI();
                dibujarVistaPrevia();
                return;
            }
            if (e.target.closest('#cef-btn-tapar-clear')) {
                state.mascaras = [];
                sincronizarUI();
                dibujarVistaPrevia();
                return;
            }

            if (e.target.closest('#cef-btn-reset')) {
                restablecerEstado();
                return;
            }

            if (e.target.closest('#cef-btn-save')) {
                if (state.corsBloqueado) {
                    alert('Esta imagen externa bloquea el guardado directo. Copiala y pegala con Ctrl + V en la ficha para editarla.');
                    return;
                }
                try {
                    const dataUrl = generarWebpFinal();
                    if (dataUrl && typeof state.onGuardar === 'function') {
                        state.onGuardar(dataUrl);
                    }
                    cerrar();
                } catch (err) {
                    console.error('Error exportando foto editada:', err);
                    alert('No se pudo exportar la foto por restricciones CORS de la imagen original.');
                }
            }
        });

        // Checkboxes de activación y carga directa de logo
        modal.addEventListener('change', (e) => {
            if (e.target.id === 'cef-chk-wm') {
                state.wmActiva = e.target.checked;
                sincronizarUI();
                dibujarVistaPrevia();
            } else if (e.target.id === 'cef-chk-sello') {
                state.selloActivo = e.target.checked;
                sincronizarUI();
                dibujarVistaPrevia();
            } else if (e.target.id === 'cef-file-wm-logo') {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (ev) => {
                    const dataUrl = String(ev.target.result || '');
                    if (!dataUrl) return;
                    cargarLogoNegocioSiExiste(dataUrl);
                    state.wmActiva = true;
                    if (state.wmTipo === 'texto') state.wmTipo = 'ambos';
                    sincronizarUI();
                };
                reader.readAsDataURL(file);
            }
        });

        // Sliders, textos y selectores de color
        modal.addEventListener('input', (e) => {
            const id = e.target.id;
            if (id === 'cef-rng-brillo') {
                state.brillo = parseInt(e.target.value, 10) || 100;
                state.autoMejorado = false;
            } else if (id === 'cef-rng-contraste') {
                state.contraste = parseInt(e.target.value, 10) || 100;
                state.autoMejorado = false;
            } else if (id === 'cef-rng-saturacion') {
                state.saturacion = parseInt(e.target.value, 10) || 100;
                state.autoMejorado = false;
            } else if (id === 'cef-rng-margen') {
                state.margenPct = parseInt(e.target.value, 10) || 0;
            } else if (id === 'cef-bg-custom') {
                state.fondo = e.target.value;
            } else if (id === 'cef-inp-wm-texto') {
                state.wmTexto = e.target.value;
            } else if (id === 'cef-rng-wm-opac') {
                state.wmOpacidad = parseInt(e.target.value, 10) || 55;
            } else if (id === 'cef-rng-wm-size') {
                state.wmTamano = parseInt(e.target.value, 10) || 100;
            } else if (id === 'cef-inp-sello-texto') {
                state.selloTexto = e.target.value;
            } else if (id === 'cef-sello-custom') {
                state.selloBg = e.target.value;
            } else if (id === 'cef-rng-sello-size') {
                state.selloTamano = parseInt(e.target.value, 10) || 100;
            } else if (id === 'cef-rng-tapar-blur') {
                state.taparBlur = parseInt(e.target.value, 10) || 12;
            } else if (id === 'cef-tapar-custom') {
                state.taparColor = e.target.value;
            } else {
                return;
            }
            sincronizarUI();
            dibujarVistaPrevia();
        });

        // Comparador "Antes / Después"
        const btnCmp = modal.querySelector('#cef-btn-compare');
        if (btnCmp) {
            const verOrig = () => { state.viendoOriginal = true; dibujarVistaPrevia(); };
            const verEdit = () => { state.viendoOriginal = false; dibujarVistaPrevia(); };
            btnCmp.addEventListener('pointerdown', verOrig);
            btnCmp.addEventListener('pointerup', verEdit);
            btnCmp.addEventListener('pointerleave', verEdit);
            btnCmp.addEventListener('pointercancel', verEdit);
        }

        // Arrastre y redimensionado del recorte sobre el canvas
        const canvas = modal.querySelector('#cef-preview-canvas');
        if (canvas) {
            const getNormPos = (ev) => {
                const r = canvas.getBoundingClientRect();
                return {
                    nx: (ev.clientX - r.left) / Math.max(1, r.width),
                    ny: (ev.clientY - r.top) / Math.max(1, r.height)
                };
            };

            const getImgNormPos = (ev) => {
                const r = canvas.getBoundingClientRect();
                const px = ((ev.clientX - r.left) / Math.max(1, r.width)) * state.viewBox.w;
                const py = ((ev.clientY - r.top) / Math.max(1, r.height)) * state.viewBox.h;
                const ix = (px - (state.viewBox.imgX || 0)) / Math.max(1, state.viewBox.imgW || state.viewBox.w);
                const iy = (py - (state.viewBox.imgY || 0)) / Math.max(1, state.viewBox.imgH || state.viewBox.h);
                return {
                    tx: Math.max(0, Math.min(1, ix)),
                    ty: Math.max(0, Math.min(1, iy))
                };
            };

            canvas.addEventListener('pointerdown', (ev) => {
                if (state.taparModoDibujo) {
                    const { tx, ty } = getImgNormPos(ev);
                    canvas.setPointerCapture(ev.pointerId);
                    state.drag = { tipo: 'mask', startX: tx, startY: ty };
                    state.mascaraEnCurso = {
                        tipo: state.taparTipo,
                        color: state.taparColor,
                        intensidad: state.taparBlur,
                        x: tx,
                        y: ty,
                        w: 0,
                        h: 0
                    };
                    return;
                }

                if (state.ratioMode === 'original') return;
                const { nx, ny } = getNormPos(ev);
                const c = state.crop;
                const nearBR = Math.abs(nx - (c.x + c.w)) < 0.08 && Math.abs(ny - (c.y + c.h)) < 0.08;
                const inside = nx >= c.x && nx <= c.x + c.w && ny >= c.y && ny <= c.y + c.h;

                if (!nearBR && !inside) return;
                canvas.setPointerCapture(ev.pointerId);
                state.drag = {
                    tipo: nearBR ? 'resize' : 'move',
                    startX: nx,
                    startY: ny,
                    orig: { ...c }
                };
            });

            canvas.addEventListener('pointermove', (ev) => {
                if (!state.drag) return;

                if (state.drag.tipo === 'mask' && state.mascaraEnCurso) {
                    const { tx, ty } = getImgNormPos(ev);
                    state.mascaraEnCurso.x = Math.min(state.drag.startX, tx);
                    state.mascaraEnCurso.y = Math.min(state.drag.startY, ty);
                    state.mascaraEnCurso.w = Math.abs(tx - state.drag.startX);
                    state.mascaraEnCurso.h = Math.abs(ty - state.drag.startY);
                    dibujarVistaPrevia();
                    return;
                }

                const { nx, ny } = getNormPos(ev);
                const dx = nx - state.drag.startX;
                const dy = ny - state.drag.startY;
                const o = state.drag.orig;

                if (state.drag.tipo === 'move') {
                    state.crop.x = Math.max(0, Math.min(1 - o.w, o.x + dx));
                    state.crop.y = Math.max(0, Math.min(1 - o.h, o.y + dy));
                } else {
                    const minS = 0.15;
                    let nw = Math.max(minS, Math.min(1 - o.x, o.w + dx));
                    let nh = Math.max(minS, Math.min(1 - o.y, o.h + dy));

                    if (state.ratioMode === '1:1' || state.ratioMode === '4:5') {
                        const targetRatio = state.ratioMode === '1:1' ? 1 : (4 / 5);
                        const imgRatio = state.viewBox.tmpW / state.viewBox.tmpH;
                        nh = (nw * imgRatio) / targetRatio;
                        if (o.y + nh > 1) {
                            nh = 1 - o.y;
                            nw = (nh * targetRatio) / imgRatio;
                        }
                    }
                    state.crop.w = Math.max(minS, nw);
                    state.crop.h = Math.max(minS, nh);
                }
                dibujarVistaPrevia();
            });

            const finDrag = () => {
                if (state.drag?.tipo === 'mask' && state.mascaraEnCurso) {
                    if (state.mascaraEnCurso.w > 0.015 && state.mascaraEnCurso.h > 0.015) {
                        state.mascaras.push({ ...state.mascaraEnCurso });
                    }
                    state.mascaraEnCurso = null;
                    sincronizarUI();
                    dibujarVistaPrevia();
                }
                state.drag = null;
            };
            canvas.addEventListener('pointerup', finDrag);
            canvas.addEventListener('pointercancel', finDrag);
        }
    }

    function abrir(srcImagen, onGuardar) {
        const src = String(srcImagen || '').trim();
        if (!src) {
            alert('No hay una imagen válida para editar.');
            return;
        }

        const modal = asegurarModal();
        const warnEl = document.getElementById('cef-cors-warn');
        const saveBtn = document.getElementById('cef-btn-save');

        state.srcOriginal = src;
        state.onGuardar = onGuardar;
        state.corsBloqueado = false;
        if (warnEl) warnEl.style.display = 'none';
        if (saveBtn) saveBtn.disabled = false;

        const cargar = (conCors) => {
            const img = new Image();
            if (conCors && src.startsWith('http')) img.crossOrigin = 'anonymous';
            img.onload = () => {
                try {
                    const testC = document.createElement('canvas');
                    testC.width = 1; testC.height = 1;
                    const tctx = testC.getContext('2d');
                    tctx.drawImage(img, 0, 0, 1, 1);
                    tctx.getImageData(0, 0, 1, 1);
                    state.corsBloqueado = false;
                } catch {
                    state.corsBloqueado = true;
                }

                state.imgOriginal = img;
                if (warnEl) warnEl.style.display = state.corsBloqueado ? 'block' : 'none';
                if (saveBtn) saveBtn.disabled = state.corsBloqueado;

                restablecerEstado();
                modal.classList.add('active');
                modal.setAttribute('aria-hidden', 'false');
            };
            img.onerror = () => {
                if (conCors && src.startsWith('http')) {
                    cargar(false);
                } else {
                    alert('No se pudo cargar la imagen para editar.');
                }
            };
            img.src = src;
        };

        cargar(true);
    }

    window.CatAlogoEditorFoto = { abrir, cerrar };
})();

