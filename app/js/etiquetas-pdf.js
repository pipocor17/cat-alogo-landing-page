/* ==========================================================================
   MÓDULO: GENERADOR DE ETIQUETAS CON CÓDIGO DE BARRAS (A4 Y TÉRMICO 80/58MM)
   ========================================================================== */
(function () {
    const STYLE_ID = 'cat-etiquetas-pdf-styles';
    const MODAL_ID = 'modal-cat-etiquetas';

    const FORMATOS_ETIQUETAS = {
        a4_24:   { label: 'A4 Estándar (3×8 • 24 etiq. • 64×34 mm)', tipo: 'a4', cols: 3, rows: 8, mx: 9, my: 12.5 },
        a4_40:   { label: 'A4 Compacta (4×10 • 40 etiq. • 48×27 mm)', tipo: 'a4', cols: 4, rows: 10, mx: 9, my: 13.5 },
        a4_12:   { label: 'A4 Góndola (2×6 • 12 etiq. • 95×45 mm)', tipo: 'a4', cols: 2, rows: 6, mx: 10, my: 13.5 },
        term_80: { label: 'Rollo Térmico 80 mm (continuo)', tipo: 'termico', anchoMm: 80, altoEtiq: 36 },
        term_58: { label: 'Rollo Térmico 58 mm (mini POS)', tipo: 'termico', anchoMm: 58, altoEtiq: 34 }
    };

    const st = {
        busqueda: '',
        categoria: 'todas',
        cola: [], // [{ key, prodId, varIdx, nombre, variante, sku, precio, precioNormal, tieneOferta, stock, cantidad }]
        formato: 'a4_24',
        mostrarComercio: true,
        mostrarPrecio: true,
        mostrarBarcode: true,
        mostrarGuias: true
    };

    /* --- HELPERS --- */
    function escEtq(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function fmtArsEtq(val) {
        const n = Number(val) || 0;
        return `$${n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
    }

    function leerProductosEtq() {
        try {
            const arr = JSON.parse(localStorage.getItem('cat_alogo_productos_v1') || '[]');
            return Array.isArray(arr) ? arr : [];
        } catch {
            return [];
        }
    }

    function obtenerComercioEtq() {
        try {
            const sis = JSON.parse(localStorage.getItem('cat_alogo_sistema_cfg_v1') || 'null');
            if (sis?.negocio?.nombre) return String(sis.negocio.nombre).trim();
            const pdf = JSON.parse(localStorage.getItem('cat_alogo_pdf_config_v1') || 'null');
            if (pdf?.headerNombre) return String(pdf.headerNombre).trim();
        } catch { /* fallback */ }
        return 'Mi Comercio';
    }

    function expandirCatalogoItemsEtq() {
        const prods = leerProductosEtq();
        const lista = [];

        prods.forEach((p) => {
            if (!p) return;
            const cat = (p.categoria || 'General').trim() || 'General';
            const vars = Array.isArray(p.variantesDetalle)
                ? p.variantesDetalle.filter(v => v && String(v.nombre || '').trim() !== '')
                : [];

            if (vars.length > 0) {
                vars.forEach((v, idx) => {
                    const pNorm = Number(v.precio) > 0 ? Number(v.precio) : (Number(p.precioNormal) || 0);
                    const pOf = Number(v.precioOferta) || 0;
                    const tieneOferta = pOf > 0 && pOf < pNorm;
                    const sku = String(v.sku || p.sku || p.id || '').trim();
                    lista.push({
                        key: `${p.id}::${idx}`,
                        prodId: String(p.id),
                        varIdx: idx,
                        nombre: String(p.nombre || 'Producto').trim(),
                        variante: String(v.nombre || '').trim(),
                        categoria: cat,
                        sku,
                        precio: tieneOferta ? pOf : pNorm,
                        precioNormal: pNorm,
                        tieneOferta,
                        stock: Math.max(0, Math.floor(Number(v.stock) || 0))
                    });
                });
            } else {
                const pNorm = Number(p.precioNormal) || 0;
                const pOf = Number(p.precioOferta) || 0;
                const tieneOferta = pOf > 0 && pOf < pNorm;
                const sku = String(p.sku || p.id || '').trim();
                lista.push({
                    key: `${p.id}::main`,
                    prodId: String(p.id),
                    varIdx: null,
                    nombre: String(p.nombre || 'Producto').trim(),
                    variante: '',
                    categoria: cat,
                    sku,
                    precio: tieneOferta ? pOf : pNorm,
                    precioNormal: pNorm,
                    tieneOferta,
                    stock: Math.max(0, Math.floor(Number(p.stock) || 0))
                });
            }
        });

        return lista;
    }

    function generarBarcodeDataUrl(codigoRaw) {
        const codigo = String(codigoRaw || '').trim();
        if (!codigo || typeof window.JsBarcode !== 'function') return null;

        try {
            const canvas = document.createElement('canvas');
            const esEan13 = /^\d{13}$/.test(codigo);
            try {
                window.JsBarcode(canvas, codigo, {
                    format: esEan13 ? 'EAN13' : 'CODE128',
                    displayValue: false,
                    margin: 0,
                    height: 48,
                    width: 2,
                    background: '#ffffff',
                    lineColor: '#000000'
                });
            } catch {
                window.JsBarcode(canvas, codigo, {
                    format: 'CODE128',
                    displayValue: false,
                    margin: 0,
                    height: 48,
                    width: 2,
                    background: '#ffffff',
                    lineColor: '#000000'
                });
            }
            return canvas.toDataURL('image/png');
        } catch (err) {
            console.warn('No se pudo renderizar código de barras:', codigo, err);
            return null;
        }
    }

    /* --- ESTILOS Y MODAL --- */
    function asegurarEstilosEtq() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            #${MODAL_ID} {
                position: fixed;
                inset: 0;
                z-index: 99980;
                background: rgba(15, 23, 42, 0.62);
                backdrop-filter: blur(3px);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 1rem;
            }
            #${MODAL_ID}.active { display: flex; }
            .etq-box {
                width: min(1040px, 96vw);
                max-height: 92vh;
                background: #ffffff;
                color: #0f172a;
                border-radius: 20px;
                border: 1px solid #e2e8f0;
                box-shadow: 0 24px 60px rgba(15, 23, 42, 0.32);
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }
            .etq-head {
                padding: 1rem 1.35rem;
                border-bottom: 1px solid #e2e8f0;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 0.75rem;
            }
            .etq-head h3 { margin: 0; font-size: 1.05rem; font-weight: 800; }
            .etq-head small { display: block; font-size: 0.75rem; color: #64748b; margin-top: 2px; }
            .etq-close {
                width: 34px; height: 34px; border-radius: 10px;
                border: 1px solid #cbd5e1; background: #f8fafc; color: #334155;
                font-weight: 800; cursor: pointer;
            }
            .etq-close:hover { background: #e2e8f0; }

            .etq-body {
                flex: 1;
                min-height: 0;
                display: grid;
                grid-template-columns: 1.15fr 1fr;
                gap: 1rem;
                padding: 1rem 1.35rem;
                overflow-y: auto;
            }
            @media (max-width: 840px) {
                .etq-body { grid-template-columns: 1fr; }
            }
            .etq-col {
                display: flex;
                flex-direction: column;
                gap: 0.65rem;
                min-height: 0;
            }
            .etq-panel-title {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 0.5rem;
                font-size: 0.78rem;
                font-weight: 800;
                color: #334155;
                text-transform: uppercase;
                letter-spacing: 0.03em;
            }
            .etq-filters {
                display: flex;
                gap: 0.45rem;
                flex-wrap: wrap;
            }
            .etq-input {
                padding: 0.46rem 0.7rem;
                border: 1.5px solid #cbd5e1;
                border-radius: 10px;
                font-size: 0.8rem;
                background: #ffffff;
                color: #0f172a;
                outline: none;
                font-family: inherit;
            }
            .etq-input:focus { border-color: #4f46e5; }
            .etq-list {
                flex: 1;
                min-height: 240px;
                max-height: 410px;
                overflow-y: auto;
                border: 1px solid #e2e8f0;
                border-radius: 12px;
                background: #f8fafc;
                padding: 0.45rem;
                display: flex;
                flex-direction: column;
                gap: 0.4rem;
            }
            .etq-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 0.55rem;
                padding: 0.5rem 0.65rem;
                border-radius: 10px;
                background: #ffffff;
                border: 1px solid #e2e8f0;
                font-size: 0.78rem;
            }
            .etq-row.in-queue { border-color: #6366f1; background: #eef2ff; }
            .etq-row-info { min-width: 0; flex: 1; }
            .etq-row-info strong { display: block; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .etq-row-info small { display: block; color: #64748b; font-size: 0.71rem; }

            .etq-qty-ctrl {
                display: inline-flex;
                align-items: center;
                gap: 3px;
                flex-shrink: 0;
            }
            .etq-qty-ctrl input {
                width: 48px;
                text-align: center;
                padding: 3px 4px;
                border: 1px solid #cbd5e1;
                border-radius: 7px;
                font-weight: 800;
                font-size: 0.78rem;
            }
            .etq-btn {
                border: 1px solid #cbd5e1;
                background: #ffffff;
                color: #1e293b;
                font-weight: 700;
                font-size: 0.75rem;
                padding: 0.42rem 0.75rem;
                border-radius: 9px;
                cursor: pointer;
                font-family: inherit;
                transition: all 0.14s ease;
            }
            .etq-btn:hover { background: #f1f5f9; }
            .etq-btn-xs { padding: 0.25rem 0.55rem; font-size: 0.71rem; }
            .etq-btn-primary {
                background: #0f172a;
                border-color: #0f172a;
                color: #ffffff;
            }
            .etq-btn-primary:hover { background: #1e293b; }
            .etq-btn-emerald {
                background: #059669;
                border-color: #047857;
                color: #ffffff;
            }
            .etq-btn-emerald:hover { background: #047857; }
            .etq-btn-danger {
                background: #fef2f2;
                border-color: #fecaca;
                color: #b91c1c;
            }

            .etq-opts-card {
                border: 1px solid #e2e8f0;
                border-radius: 12px;
                background: #f8fafc;
                padding: 0.75rem;
                display: flex;
                flex-direction: column;
                gap: 0.55rem;
            }
            .etq-checks {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 0.4rem;
                font-size: 0.75rem;
                font-weight: 600;
                color: #334155;
            }
            .etq-checks label { display: flex; align-items: center; gap: 0.4rem; cursor: pointer; }

            .etq-foot {
                padding: 0.85rem 1.35rem;
                border-top: 1px solid #e2e8f0;
                background: #f8fafc;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 0.65rem;
                flex-wrap: wrap;
            }
            .etq-foot-summary { font-size: 0.8rem; font-weight: 700; color: #334155; }

            body.cat-dark-mode .etq-box { background: #0f172a; color: #f8fafc; border-color: #334155; }
            body.cat-dark-mode .etq-head,
            body.cat-dark-mode .etq-foot { background: #0f172a; border-color: #1e293b; }
            body.cat-dark-mode .etq-list,
            body.cat-dark-mode .etq-opts-card { background: #1e293b; border-color: #334155; }
            body.cat-dark-mode .etq-row { background: #0f172a; border-color: #334155; }
            body.cat-dark-mode .etq-row.in-queue { background: rgba(99, 102, 241, 0.2); border-color: #818cf8; }
            body.cat-dark-mode .etq-row-info strong,
            body.cat-dark-mode .etq-panel-title,
            body.cat-dark-mode .etq-checks,
            body.cat-dark-mode .etq-foot-summary { color: #f1f5f9; }
            body.cat-dark-mode .etq-input { background: #0f172a; border-color: #475569; color: #f8fafc; }
            body.cat-dark-mode .etq-btn { background: #1e293b; border-color: #475569; color: #e2e8f0; }
        `;
        document.head.appendChild(style);
    }

    function asegurarModalEtq() {
        asegurarEstilosEtq();
        let modal = document.getElementById(MODAL_ID);
        if (modal) return modal;

        const optsFormato = Object.entries(FORMATOS_ETIQUETAS)
            .map(([k, f]) => `<option value="${k}">${escEtq(f.label)}</option>`)
            .join('');

        modal = document.createElement('div');
        modal.id = MODAL_ID;
        modal.setAttribute('aria-hidden', 'true');
        modal.innerHTML = `
            <div class="etq-box" role="dialog" aria-labelledby="etq-modal-title">
                <header class="etq-head">
                    <div>
                        <h3 id="etq-modal-title">🏷️ Generador de Etiquetas con Código de Barras</h3>
                        <small>Armá tu lote por producto, variante o categoría y generá PDF A4 autoadhesivo o rollo térmico (80/58 mm).</small>
                    </div>
                    <button type="button" class="etq-close" id="btn-etq-cerrar">✕</button>
                </header>

                <div class="etq-body">
                    <!-- COLUMNA IZQUIERDA: SELECTOR DE PRODUCTOS Y VARIANTES -->
                    <div class="etq-col">
                        <div class="etq-panel-title">
                            <span>1. Elegir Productos / Variantes</span>
                            <button type="button" class="etq-btn etq-btn-xs" id="btn-etq-add-visibles">+ Sumar filtrados</button>
                        </div>
                        <div class="etq-filters">
                            <input type="text" id="etq-search" class="etq-input" style="flex:1; min-width:160px;" placeholder="🔍 Buscar nombre, variante o SKU...">
                            <select id="etq-cat-sel" class="etq-input" style="min-width:140px;"></select>
                        </div>
                        <div class="etq-list" id="etq-catalogo-list"></div>
                    </div>

                    <!-- COLUMNA DERECHA: LOTE A IMPRIMIR + FORMATO -->
                    <div class="etq-col">
                        <div class="etq-panel-title">
                            <span>2. Lote a Imprimir (<span id="etq-cola-count">0</span>)</span>
                            <div style="display:flex; gap:0.35rem;">
                                <button type="button" class="etq-btn etq-btn-xs" id="btn-etq-igualar-stock" title="Ajusta la cantidad de cada etiqueta al stock disponible">📦 Igualar a stock</button>
                                <button type="button" class="etq-btn etq-btn-danger etq-btn-xs" id="btn-etq-vaciar">Limpiar</button>
                            </div>
                        </div>

                        <div class="etq-list" id="etq-cola-list" style="max-height:230px; min-height:140px;"></div>

                        <div class="etq-opts-card">
                            <div>
                                <label for="etq-formato-sel" style="display:block; font-size:0.72rem; font-weight:800; margin-bottom:4px;">3. Formato de Hoja / Rollo</label>
                                <select id="etq-formato-sel" class="etq-input" style="width:100%;">${optsFormato}</select>
                            </div>
                            <div class="etq-checks">
                                <label><input type="checkbox" id="etq-chk-comercio" checked> Nombre del comercio</label>
                                <label><input type="checkbox" id="etq-chk-precio" checked> Mostrar precio</label>
                                <label><input type="checkbox" id="etq-chk-barcode" checked> Código de barras + SKU</label>
                                <label><input type="checkbox" id="etq-chk-guias" checked> Líneas guía de corte</label>
                            </div>
                        </div>
                    </div>
                </div>

                <footer class="etq-foot">
                    <span class="etq-foot-summary" id="etq-foot-summary">0 etiquetas en el lote</span>
                    <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
                        <button type="button" class="etq-btn" id="btn-etq-cancelar">Cerrar</button>
                        <button type="button" class="etq-btn etq-btn-primary" id="btn-etq-imprimir">🖨️ Imprimir</button>
                        <button type="button" class="etq-btn etq-btn-emerald" id="btn-etq-pdf">📄 Descargar PDF</button>
                    </div>
                </footer>
            </div>
        `;
        document.body.appendChild(modal);

        const cerrar = () => { modal.classList.remove('active'); modal.setAttribute('aria-hidden', 'true'); };
        modal.addEventListener('click', (e) => { if (e.target === modal) cerrar(); });
        modal.querySelector('#btn-etq-cerrar').addEventListener('click', cerrar);
        modal.querySelector('#btn-etq-cancelar').addEventListener('click', cerrar);

        modal.querySelector('#etq-search').addEventListener('input', (e) => {
            st.busqueda = e.target.value || '';
            renderizarCatalogoEtq();
        });
        modal.querySelector('#etq-cat-sel').addEventListener('change', (e) => {
            st.categoria = e.target.value || 'todas';
            renderizarCatalogoEtq();
        });

        modal.querySelector('#etq-catalogo-list').addEventListener('click', (e) => {
            const btn = e.target.closest('[data-etq-add]');
            if (!btn) return;
            agregarItemAColaEtq(btn.getAttribute('data-etq-add'), 1);
        });

        modal.querySelector('#btn-etq-add-visibles').addEventListener('click', () => {
            const visibles = obtenerItemsFiltradosEtq();
            if (visibles.length === 0) return;
            visibles.slice(0, 60).forEach(it => agregarItemAColaEtq(it.key, 1, true));
            renderizarTodoModalEtq();
        });

        modal.querySelector('#btn-etq-igualar-stock').addEventListener('click', () => {
            if (st.cola.length === 0) return;
            st.cola.forEach(item => {
                item.cantidad = Math.max(1, Math.min(200, item.stock || 1));
            });
            renderizarColaEtq();
        });

        modal.querySelector('#btn-etq-vaciar').addEventListener('click', () => {
            st.cola = [];
            renderizarTodoModalEtq();
        });

        modal.querySelector('#etq-cola-list').addEventListener('click', (e) => {
            const btnDel = e.target.closest('[data-etq-del]');
            if (btnDel) {
                const k = btnDel.getAttribute('data-etq-del');
                st.cola = st.cola.filter(x => x.key !== k);
                renderizarTodoModalEtq();
                return;
            }
            const btnStep = e.target.closest('[data-etq-step]');
            if (btnStep) {
                const k = btnStep.getAttribute('data-etq-key');
                const delta = Number(btnStep.getAttribute('data-etq-step')) || 0;
                const item = st.cola.find(x => x.key === k);
                if (!item) return;
                item.cantidad = Math.max(1, Math.min(500, (Number(item.cantidad) || 1) + delta));
                renderizarColaEtq();
            }
        });

        modal.querySelector('#etq-cola-list').addEventListener('input', (e) => {
            const inp = e.target.closest('[data-etq-qty-inp]');
            if (!inp) return;
            const k = inp.getAttribute('data-etq-qty-inp');
            const item = st.cola.find(x => x.key === k);
            if (!item) return;
            item.cantidad = Math.max(1, Math.min(500, parseInt(inp.value, 10) || 1));
            actualizarResumenPieEtq();
        });

        modal.querySelector('#etq-formato-sel').addEventListener('change', (e) => {
            st.formato = e.target.value;
            actualizarResumenPieEtq();
        });
        modal.querySelector('#etq-chk-comercio').addEventListener('change', (e) => { st.mostrarComercio = e.target.checked; });
        modal.querySelector('#etq-chk-precio').addEventListener('change', (e) => { st.mostrarPrecio = e.target.checked; });
        modal.querySelector('#etq-chk-barcode').addEventListener('change', (e) => { st.mostrarBarcode = e.target.checked; });
        modal.querySelector('#etq-chk-guias').addEventListener('change', (e) => { st.mostrarGuias = e.target.checked; });

        modal.querySelector('#btn-etq-pdf').addEventListener('click', () => generarDocumentoEtiquetas(false));
        modal.querySelector('#btn-etq-imprimir').addEventListener('click', () => generarDocumentoEtiquetas(true));

        return modal;
    }

    function obtenerItemsFiltradosEtq() {
        const todos = expandirCatalogoItemsEtq();
        const q = st.busqueda.trim().toLowerCase();
        return todos.filter(it => {
            if (st.categoria !== 'todas' && it.categoria !== st.categoria) return false;
            if (q && !`${it.nombre} ${it.variante} ${it.sku} ${it.categoria}`.toLowerCase().includes(q)) return false;
            return true;
        });
    }

    function agregarItemAColaEtq(key, cant = 1, silencioso = false) {
        const todos = expandirCatalogoItemsEtq();
        const item = todos.find(x => x.key === key);
        if (!item) return;

        const existente = st.cola.find(x => x.key === key);
        if (existente) {
            existente.cantidad = Math.min(500, (Number(existente.cantidad) || 1) + cant);
        } else {
            st.cola.push({ ...item, cantidad: Math.max(1, cant) });
        }
        if (!silencioso) renderizarTodoModalEtq();
    }

    function poblarCategoriasEtq() {
        const sel = document.getElementById('etq-cat-sel');
        if (!sel) return;
        const cats = [...new Set(expandirCatalogoItemsEtq().map(i => i.categoria))].sort((a, b) => a.localeCompare(b, 'es'));
        sel.innerHTML = `<option value="todas">Todas las categorías</option>` +
            cats.map(c => `<option value="${escEtq(c)}">${escEtq(c)}</option>`).join('');
        if (Array.from(sel.options).some(o => o.value === st.categoria)) sel.value = st.categoria;
        else st.categoria = 'todas';
    }

    function renderizarCatalogoEtq() {
        const cont = document.getElementById('etq-catalogo-list');
        if (!cont) return;
        const visibles = obtenerItemsFiltradosEtq();
        const enCola = new Set(st.cola.map(x => x.key));

        if (visibles.length === 0) {
            cont.innerHTML = `<div style="text-align:center; padding:1.5rem; color:#64748b; font-size:0.78rem;">No se encontraron productos con ese filtro.</div>`;
            return;
        }

        cont.innerHTML = visibles.slice(0, 120).map(it => `
            <div class="etq-row ${enCola.has(it.key) ? 'in-queue' : ''}">
                <div class="etq-row-info">
                    <strong>${escEtq(it.nombre)}${it.variante ? ` <span style="color:#4f46e5;">(${escEtq(it.variante)})</span>` : ''}</strong>
                    <small>SKU: ${escEtq(it.sku || 'Sin SKU')} • ${fmtArsEtq(it.precio)} • Stock: ${it.stock}</small>
                </div>
                <button type="button" class="etq-btn etq-btn-xs ${enCola.has(it.key) ? 'etq-btn-primary' : ''}" data-etq-add="${escEtq(it.key)}">
                    ${enCola.has(it.key) ? '+1 Más' : '+ Agregar'}
                </button>
            </div>
        `).join('');
    }

    function actualizarResumenPieEtq() {
        const totalEtiq = st.cola.reduce((acc, x) => acc + (Math.max(1, Number(x.cantidad) || 1)), 0);
        const cntEl = document.getElementById('etq-cola-count');
        const sumEl = document.getElementById('etq-foot-summary');
        if (cntEl) cntEl.textContent = String(totalEtiq);

        const fmt = FORMATOS_ETIQUETAS[st.formato] || FORMATOS_ETIQUETAS.a4_24;
        if (sumEl) {
            if (totalEtiq === 0) {
                sumEl.textContent = 'Agregá al menos un producto al lote para generar etiquetas.';
            } else if (fmt.tipo === 'a4') {
                const porHoja = fmt.cols * fmt.rows;
                const hojas = Math.ceil(totalEtiq / porHoja);
                sumEl.textContent = `${totalEtiq} etiqueta(s) • ${hojas} hoja(s) A4 (${porHoja}/hoja)`;
            } else {
                sumEl.textContent = `${totalEtiq} etiqueta(s) • Rollo térmico ${fmt.anchoMm} mm`;
            }
        }
    }

    function renderizarColaEtq() {
        const cont = document.getElementById('etq-cola-list');
        if (!cont) return;

        if (st.cola.length === 0) {
            cont.innerHTML = `<div style="text-align:center; padding:1.4rem; color:#64748b; font-size:0.78rem;">Todavía no agregaste productos al lote.</div>`;
            actualizarResumenPieEtq();
            return;
        }

        cont.innerHTML = st.cola.map(it => `
            <div class="etq-row">
                <div class="etq-row-info">
                    <strong>${escEtq(it.nombre)}${it.variante ? ` (${escEtq(it.variante)})` : ''}</strong>
                    <small>SKU: ${escEtq(it.sku || '—')} • ${fmtArsEtq(it.precio)}</small>
                </div>
                <div class="etq-qty-ctrl">
                    <button type="button" class="etq-btn etq-btn-xs" data-etq-key="${escEtq(it.key)}" data-etq-step="-1">−</button>
                    <input type="number" min="1" max="500" value="${it.cantidad}" data-etq-qty-inp="${escEtq(it.key)}">
                    <button type="button" class="etq-btn etq-btn-xs" data-etq-key="${escEtq(it.key)}" data-etq-step="1">+</button>
                    <button type="button" class="etq-btn etq-btn-danger etq-btn-xs" data-etq-del="${escEtq(it.key)}" title="Quitar">✕</button>
                </div>
            </div>
        `).join('');

        actualizarResumenPieEtq();
    }

    function renderizarTodoModalEtq() {
        renderizarCatalogoEtq();
        renderizarColaEtq();
    }

    /* --- MOTOR PDF (A4 Y ROLLO TÉRMICO 80MM / 58MM) --- */
    function dibujarUnaEtiquetaPdf(doc, etq, x, y, w, h, comercio, barcodeCache) {
        const pad = 2.2;
        const innerW = w - pad * 2;
        const cx = x + w / 2;

        if (st.mostrarGuias) {
            doc.setDrawColor(203, 213, 225);
            doc.setLineWidth(0.2);
            doc.rect(x, y, w, h);
        }

        let cy = y + 3.6;

        // 1. Nombre del comercio
        if (st.mostrarComercio && comercio) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(w < 52 ? 5.8 : 6.6);
            doc.setTextColor(100, 116, 139);
            doc.text(comercio.toUpperCase().slice(0, 26), cx, cy, { align: 'center' });
            cy += 3.1;
        }

        // 2. Nombre del producto (+ variante)
        const titulo = etq.variante ? `${etq.nombre} (${etq.variante})` : etq.nombre;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(w < 52 ? 7.2 : (h >= 40 ? 9 : 8));
        doc.setTextColor(15, 23, 42);
        const lineasTit = doc.splitTextToSize(titulo, innerW).slice(0, 2);
        doc.text(lineasTit, cx, cy, { align: 'center' });
        cy += lineasTit.length * (w < 52 ? 2.9 : 3.3) + 0.6;

        // 3. Precio
        if (st.mostrarPrecio) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(w < 52 ? 10 : (h >= 40 ? 14 : 11.5));
            doc.setTextColor(15, 23, 42);
            doc.text(fmtArsEtq(etq.precio), cx, cy + 1.8, { align: 'center' });
            cy += (h >= 40 ? 5.6 : 4.6);
        }

        // 4. Código de barras + texto SKU
        if (st.mostrarBarcode && etq.sku) {
            const cacheKey = etq.sku;
            if (!barcodeCache.has(cacheKey)) {
                barcodeCache.set(cacheKey, generarBarcodeDataUrl(cacheKey));
            }
            const imgData = barcodeCache.get(cacheKey);
            const espacioDisp = Math.max(6, (y + h - 4.2) - cy);
            const barH = Math.min(h >= 40 ? 14 : 10.5, espacioDisp);
            const barW = Math.min(innerW - 2, w * 0.84);

            if (imgData && barH >= 5) {
                doc.addImage(imgData, 'PNG', cx - barW / 2, cy, barW, barH);
            }
            doc.setFont('courier', 'bold');
            doc.setFontSize(w < 52 ? 6.2 : 7);
            doc.setTextColor(30, 41, 59);
            doc.text(String(etq.sku).slice(0, 24), cx, y + h - 1.6, { align: 'center' });
        }
    }

    async function generarDocumentoEtiquetas(abrirImpresion = false) {
        if (st.cola.length === 0) {
            alert('Agregá al menos un producto al lote antes de generar las etiquetas.');
            return;
        }
        const jsPDFCtor = window.jspdf?.jsPDF;
        if (!jsPDFCtor) {
            alert('No se cargó jsPDF en el sistema.');
            return;
        }
        if (st.mostrarBarcode && typeof window.JsBarcode !== 'function') {
            alert('No se cargó la librería JsBarcode. Verificá la línea en app/dashboard.html y recargá con Ctrl + F5.');
            return;
        }

        const expandidas = [];
        st.cola.forEach(item => {
            const cant = Math.max(1, Math.min(500, parseInt(item.cantidad, 10) || 1));
            for (let i = 0; i < cant; i++) expandidas.push(item);
        });

        const fmt = FORMATOS_ETIQUETAS[st.formato] || FORMATOS_ETIQUETAS.a4_24;
        const comercio = obtenerComercioEtq();
        const barcodeCache = new Map();
        let doc = null;

        if (fmt.tipo === 'a4') {
            doc = new jsPDFCtor({ orientation: 'p', unit: 'mm', format: 'a4' });
            const cellW = (210 - fmt.mx * 2) / fmt.cols;
            const cellH = (297 - fmt.my * 2) / fmt.rows;
            const porHoja = fmt.cols * fmt.rows;

            expandidas.forEach((etq, idx) => {
                if (idx > 0 && idx % porHoja === 0) doc.addPage();
                const pos = idx % porHoja;
                const col = pos % fmt.cols;
                const row = Math.floor(pos / fmt.cols);
                const x = fmt.mx + col * cellW;
                const y = fmt.my + row * cellH;
                dibujarUnaEtiquetaPdf(doc, etq, x, y, cellW, cellH, comercio, barcodeCache);
            });
        } else {
            const porPagina = 35;
            const w = fmt.anchoMm;
            const h = fmt.altoEtiq;
            const totalPags = Math.ceil(expandidas.length / porPagina);

            for (let p = 0; p < totalPags; p++) {
                const slice = expandidas.slice(p * porPagina, (p + 1) * porPagina);
                const altoPag = Math.max(h + 4, slice.length * h + 4);
                if (p === 0) {
                    doc = new jsPDFCtor({ orientation: 'p', unit: 'mm', format: [w, altoPag] });
                } else {
                    doc.addPage([w, altoPag], 'p');
                }
                slice.forEach((etq, idx) => {
                    const y = 2 + idx * h;
                    dibujarUnaEtiquetaPdf(doc, etq, 2, y, w - 4, h - 1.5, comercio, barcodeCache);
                });
            }
        }

        const stamp = new Date().toISOString().slice(0, 10);
        const nombreArchivo = `etiquetas-${st.formato}-${stamp}.pdf`;

        if (abrirImpresion) {
            const blobUrl = doc.output('bloburl');
            window.open(blobUrl, '_blank', 'noopener');
            return;
        }

        if (window.CatAlogoDescargas?.guardarBlob) {
            const blob = doc.output('blob');
            await window.CatAlogoDescargas.guardarBlob(blob, nombreArchivo, 'Etiquetas');
        } else {
            doc.save(nombreArchivo);
        }
    }

    /* --- API PÚBLICA --- */
    function abrirModalEtiquetas(prodIdOpcional = null) {
        const modal = asegurarModalEtq();
        poblarCategoriasEtq();

        if (prodIdOpcional) {
            const todos = expandirCatalogoItemsEtq();
            const matches = todos.filter(x => String(x.prodId) === String(prodIdOpcional));
            if (matches.length > 0) {
                matches.forEach(m => {
                    if (!st.cola.some(c => c.key === m.key)) {
                        st.cola.push({ ...m, cantidad: Math.max(1, Math.min(50, m.stock || 1)) });
                    }
                });
            }
        }

        renderizarTodoModalEtq();
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
    }

    window.CatAlogoEtiquetas = {
        abrirModal: abrirModalEtiquetas
    };
})();

