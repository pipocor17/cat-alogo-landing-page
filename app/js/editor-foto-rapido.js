/* ==========================================================================
   EDITOR RÁPIDO DE FOTOS DE PRODUCTO (100% LOCAL • CANVAS HTML5 • WEBP)
   Funciones v1: Recorte (Original / 1:1 / 4:5 / Libre), Rotar 90°, Espejo,
   Brillo / Contraste / Saturación, Auto-Mejorar, Fondo de color y Margen.
   ========================================================================== */
(function () {
    const STYLE_ID = 'cat-editor-foto-styles';
    const MODAL_ID = 'cat-modal-editor-foto';

    const state = {
        imgOriginal: null,
        srcOriginal: '',
        corsBloqueado: false,
        onGuardar: null,
        rotacion: 0,         // 0, 90, 180, 270
        flipH: false,
        brillo: 100,         // 50..150
        contraste: 100,      // 50..150
        saturacion: 100,     // 0..200
        autoMejorado: false,
        fondo: 'transparent', // 'transparent' | hex
        margenPct: 0,        // 0..20
        ratioMode: 'original', // 'original' | '1:1' | '4:5' | 'libre'
        crop: { x: 0, y: 0, w: 1, h: 1 }, // normalizado 0..1 sobre imagen rotada
        viendoOriginal: false,
        drag: null,
        // Geometría actual del lienzo de vista previa
        viewBox: { x: 0, y: 0, w: 1, h: 1, tmpW: 1, tmpH: 1 }
    };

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
                max-width: 920px;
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
                grid-template-columns: 1.25fr 1fr;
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
                min-height: 380px;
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
                max-height: 410px;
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
                padding: 1rem 1.15rem;
                overflow-y: auto;
                display: flex;
                flex-direction: column;
                gap: 0.9rem;
                background: #ffffff;
            }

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
                margin-bottom: 0.55rem;
            }
            .cef-sec-head strong {
                font-size: 0.78rem;
                color: #0f172a;
                text-transform: uppercase;
                letter-spacing: 0.03em;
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
                gap: 0.4rem;
                flex-wrap: wrap;
            }
            .cef-pill {
                flex: 1;
                min-width: 64px;
                padding: 0.42rem 0.5rem;
                border-radius: 8px;
                border: 1px solid #cbd5e1;
                background: #ffffff;
                color: #334155;
                font-size: 0.74rem;
                font-weight: 700;
                cursor: pointer;
                text-align: center;
            }
            .cef-pill:hover { border-color: #94a3b8; }
            .cef-pill.active {
                background: #047857;
                border-color: #047857;
                color: #ffffff;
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
                font-size: 0.74rem;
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
                gap: 0.45rem;
                flex-wrap: wrap;
            }
            .cef-swatch {
                width: 28px;
                height: 28px;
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
                width: 32px;
                height: 28px;
                border: 1px solid #cbd5e1;
                border-radius: 8px;
                padding: 2px;
                background: #ffffff;
                cursor: pointer;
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
            .cef-btn-primary:disabled {
                opacity: 0.5;
                cursor: not-allowed;
            }
        `;
        document.head.appendChild(st);
    }

    function asegurarModal() {
        inyectarEstilos();
        let modal = document.getElementById(MODAL_ID);
        if (modal) return modal;

        const wrap = document.createElement('div');
        wrap.innerHTML = `
            <div class="cef-overlay" id="${MODAL_ID}" aria-hidden="true">
                <div class="cef-modal" role="dialog" aria-labelledby="cef-title">
                    <header class="cef-header">
                        <div>
                            <h3 id="cef-title">🎨 Editor Rápido de Foto</h3>
                            <p>Ajusta encuadre, luz, color y fondo. Al guardar se optimiza en WebP en tu Bóveda Local.</p>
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
                                <span class="cef-stage-hint" id="cef-stage-hint">Arrastra el recuadro para mover o la esquina verde para redimensionar.</span>
                                <button type="button" class="cef-compare-btn" id="cef-btn-compare">👁️ Mantener: Ver Original</button>
                            </div>
                        </div>

                        <div class="cef-controls-col">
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
                                    <div class="cef-slider-lbl">
                                        <span>Brillo</span>
                                        <span id="cef-val-brillo">100%</span>
                                    </div>
                                    <input type="range" id="cef-rng-brillo" min="50" max="150" value="100">
                                </div>
                                <div class="cef-slider-row">
                                    <div class="cef-slider-lbl">
                                        <span>Contraste</span>
                                        <span id="cef-val-contraste">100%</span>
                                    </div>
                                    <input type="range" id="cef-rng-contraste" min="50" max="150" value="100">
                                </div>
                                <div class="cef-slider-row">
                                    <div class="cef-slider-lbl">
                                        <span>Saturación</span>
                                        <span id="cef-val-saturacion">100%</span>
                                    </div>
                                    <input type="range" id="cef-rng-saturacion" min="0" max="200" value="100">
                                </div>
                            </div>

                            <div class="cef-section">
                                <div class="cef-sec-head">
                                    <strong>🎨 Fondo y Margen</strong>
                                </div>
                                <div class="cef-bg-swatches" id="cef-bg-swatches">
                                    <button type="button" class="cef-swatch cef-swatch-checker active" data-bg="transparent" title="Transparente (ideal PNG sin fondo)"></button>
                                    <button type="button" class="cef-swatch" data-bg="#ffffff" style="background:#ffffff;" title="Blanco Estudio"></button>
                                    <button type="button" class="cef-swatch" data-bg="#f1f5f9" style="background:#f1f5f9;" title="Gris Claro"></button>
                                    <button type="button" class="cef-swatch" data-bg="#fef3c7" style="background:#fef3c7;" title="Crema Cálido"></button>
                                    <button type="button" class="cef-swatch" data-bg="#0f172a" style="background:#0f172a;" title="Oscuro Premium"></button>
                                    <input type="color" id="cef-bg-custom" class="cef-color-custom" value="#ffffff" title="Elegir cualquier color de fondo">
                                </div>
                                <div class="cef-slider-row" style="margin-top:0.65rem;">
                                    <div class="cef-slider-lbl">
                                        <span>Margen / Aire alrededor</span>
                                        <span id="cef-val-margen">0%</span>
                                    </div>
                                    <input type="range" id="cef-rng-margen" min="0" max="20" value="0">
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
            state.crop = {
                x: (1 - cw) / 2,
                y: (1 - ch) / 2,
                w: cw,
                h: ch
            };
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
        ctx.save();
        if (!state.viendoOriginal) {
            ctx.filter = `brightness(${state.brillo}%) contrast(${state.contraste}%) saturate(${state.saturacion}%)`;
        }
        ctx.drawImage(tmp, padPx, padPx, drawW - padPx * 2, drawH - padPx * 2);
        ctx.restore();

        // 3. Superposición de recorte si no es "Original" ni viendo original
        if (!state.viendoOriginal && state.ratioMode !== 'original') {
            const cx = Math.round(state.crop.x * drawW);
            const cy = Math.round(state.crop.y * drawH);
            const cw = Math.round(state.crop.w * drawW);
            const ch = Math.round(state.crop.h * drawH);

            ctx.save();
            ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
            ctx.fillRect(0, 0, drawW, cy);
            ctx.fillRect(0, cy + ch, drawW, drawH - (cy + ch));
            ctx.fillRect(0, cy, cx, ch);
            ctx.fillRect(cx + cw, cy, drawW - (cx + cw), ch);

            // Borde del recorte + regla de tercios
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

            // Tirador inferior derecho (verde) para redimensionar
            const hSz = 16;
            ctx.fillStyle = '#10b981';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.fillRect(cx + cw - hSz, cy + ch - hSz, hSz, hSz);
            ctx.strokeRect(cx + cw - hSz, cy + ch - hSz, hSz, hSz);
            ctx.restore();
        }
    }

    function generarWebpFinal() {
        const tmp = construirCanvasRotado();
        if (!tmp) return null;

        const sx = Math.round(state.crop.x * tmp.width);
        const sy = Math.round(state.crop.y * tmp.height);
        const sw = Math.max(1, Math.round(state.crop.w * tmp.width));
        const sh = Math.max(1, Math.round(state.crop.h * tmp.height));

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
        ctx.filter = `brightness(${state.brillo}%) contrast(${state.contraste}%) saturate(${state.saturacion}%)`;
        ctx.drawImage(tmp, sx, sy, sw, sh, padPx, padPx, outW - padPx * 2, outH - padPx * 2);
        ctx.filter = 'none';

        const webp = out.toDataURL('image/webp', 0.88);
        return webp.startsWith('data:image/webp') ? webp : out.toDataURL('image/png');
    }

    function sincronizarSlidersUI() {
        const set = (id, val, lblId, suf = '%') => {
            const el = document.getElementById(id);
            const lbl = document.getElementById(lblId);
            if (el) el.value = val;
            if (lbl) lbl.textContent = `${val}${suf}`;
        };
        set('cef-rng-brillo', state.brillo, 'cef-val-brillo');
        set('cef-rng-contraste', state.contraste, 'cef-val-contraste');
        set('cef-rng-saturacion', state.saturacion, 'cef-val-saturacion');
        set('cef-rng-margen', state.margenPct, 'cef-val-margen');

        const btnAuto = document.getElementById('cef-btn-auto');
        if (btnAuto) {
            btnAuto.classList.toggle('active', state.autoMejorado);
            btnAuto.textContent = state.autoMejorado ? '✨ Auto-Mejorar Activo ✓' : '✨ Auto-Mejorar Foto (1 Clic)';
        }

        document.querySelectorAll('#cef-bg-swatches .cef-swatch').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-bg') === state.fondo);
        });
    }

    function restablecerEstado() {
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

        sincronizarSlidersUI();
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
                sincronizarSlidersUI();
                dibujarVistaPrevia();
                return;
            }

            const sw = e.target.closest('#cef-bg-swatches .cef-swatch');
            if (sw) {
                state.fondo = sw.getAttribute('data-bg');
                sincronizarSlidersUI();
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

        // Sliders y color personalizado
        modal.addEventListener('input', (e) => {
            if (e.target.id === 'cef-rng-brillo') {
                state.brillo = parseInt(e.target.value, 10) || 100;
                state.autoMejorado = false;
                sincronizarSlidersUI();
                dibujarVistaPrevia();
            } else if (e.target.id === 'cef-rng-contraste') {
                state.contraste = parseInt(e.target.value, 10) || 100;
                state.autoMejorado = false;
                sincronizarSlidersUI();
                dibujarVistaPrevia();
            } else if (e.target.id === 'cef-rng-saturacion') {
                state.saturacion = parseInt(e.target.value, 10) || 100;
                state.autoMejorado = false;
                sincronizarSlidersUI();
                dibujarVistaPrevia();
            } else if (e.target.id === 'cef-rng-margen') {
                state.margenPct = parseInt(e.target.value, 10) || 0;
                sincronizarSlidersUI();
                dibujarVistaPrevia();
            } else if (e.target.id === 'cef-bg-custom') {
                state.fondo = e.target.value;
                sincronizarSlidersUI();
                dibujarVistaPrevia();
            }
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

            canvas.addEventListener('pointerdown', (ev) => {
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
                        // Relación en coordenadas normalizadas: (nw * tmpW) / (nh * tmpH) = targetRatio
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

            const finDrag = () => { state.drag = null; };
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
                // Verificar si el canvas queda habilitado para exportar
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
                    // Reintento sin CORS solo para mostrar aviso claro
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

