/* ==========================================================================
   MÓDULO: CONTROL DE STOCK, REABASTECIMIENTO Y PROVEEDORES (ETAPAS 1 A 4 + VARIANTES)
   ========================================================================== */

const STORAGE_KEY_PROVEEDORES = 'cat_alogo_proveedores_v1';
const STORAGE_KEY_PEDIDOS = 'cat_alogo_pedidos_v1';
const STORAGE_KEY_CUENTAS_PAGAR = 'cat_alogo_cuentas_pagar_v1';
const STORAGE_KEY_UMBRAL_GLOBAL = 'cat_alogo_stock_umbral_global_v1';
const STORAGE_KEY_STOCK_UI_PREFS = 'cat_alogo_stock_ui_prefs_v1';

function leerPrefsUiStock() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY_STOCK_UI_PREFS) || '{}') || {};
    } catch {
        return {};
    }
}

function guardarPrefsUiStock() {
    localStorage.setItem(STORAGE_KEY_STOCK_UI_PREFS, JSON.stringify({
        catMode: window.stockState.catMode,
        porPagina: window.stockState.porPagina
    }));
}

const PROVEEDORES_DEFAULT_SEED = [
    { id: 'prov-1', nombre: 'Hilandería Norte S.A.', rubro: 'Textil & Indumentaria', whatsapp: '+54 9 351 5432-8890', entrega: 'Entrega 24 hs', alias: 'Hilanderia.Norte', notas: '' },
    { id: 'prov-2', nombre: 'Distribuidora Gourmet Sur', rubro: 'Almacén & Frescos', whatsapp: '+54 9 351 4981-2210', entrega: 'Entrega 48 hs', alias: 'GourmetSur.OK', notas: '' },
    { id: 'prov-3', nombre: 'Mayorista Central', rubro: 'Polirrubro Mayorista', whatsapp: '+54 9 351 654-1122', entrega: 'Programado', alias: 'Mayorista.Central', notas: '' }
];

const _stkUiPrefs = leerPrefsUiStock();

window.stockState = {
    filtroActivo: 'todos',
    categoriaActiva: 'todos',
    catMode: _stkUiPrefs.catMode || 'dropdown', // 'dropdown' | 'chips'
    catDropdownSearch: '',
    proveedorFiltro: 'todos',
    auditoriaFiltro: 'todos',                   // 'todos' | 'agotados' | 'criticos' | 'preventivos' | 'sin_prov' | 'sin_costo' | 'variantes' | 'transito'
    sortCol: '',                                // '' | 'nombre' | 'sku' | 'categoria' | 'costo' | 'venta' | 'margen' | 'stock' | 'proveedor'
    sortDir: '',                                // '' | 'asc' | 'desc'
    busqueda: '',
    paginaActual: 1,
    porPagina: Number(_stkUiPrefs.porPagina) || 15,
    umbralGlobal: parseFloat(localStorage.getItem(STORAGE_KEY_UMBRAL_GLOBAL) || '5') || 5,
    expandidos: new Set(),
    ajusteRef: null,
    // Etapa 2: Agenda de Proveedores
    provEditandoId: null,
    provSeleccionProductos: new Set(),
    provFiltroProductos: 'todos',
    provBusquedaProductos: '',
    // Etapa 3: Generador de Pedidos
    pedProveedorNombre: '',
    pedVerTodos: false,
    pedBusqueda: '',
    pedItemsMap: new Map(),
    pedMensajeEditadoManual: false,
    // Etapa 4: Recepción en Tránsito, Filtros y Pagos
    recTabActiva: 'en_espera',
    recPedidoActivoId: null,
    recBusqueda: '',
    recFiltroProv: 'todos',
    recFiltroPago: 'todos',
    recFiltroPeriodo: 'todos',
    recOrden: 'recientes',
    recLimiteVisible: 25,
    pagoPedidoId: null
};

let stockF8Registrado = false;

/* ==========================================================================
   HELPERS DE BÓVEDA LOCAL, VARIANTES Y FORMATO
   ========================================================================== */
function obtenerProductosStock() {
    if (!Array.isArray(window.bovedaProductos) || window.bovedaProductos.length === 0) {
        window.bovedaProductos = JSON.parse(localStorage.getItem('cat_alogo_productos_v1') || '[]');
    }
    return window.bovedaProductos;
}

function guardarProductosStock() {
    if (typeof guardarBovedaLocal === 'function') {
        guardarBovedaLocal();
    } else {
        localStorage.setItem('cat_alogo_productos_v1', JSON.stringify(window.bovedaProductos || []));
    }
}

function guardarProveedoresStock(lista) {
    window.bovedaProveedores = lista;
    localStorage.setItem(STORAGE_KEY_PROVEEDORES, JSON.stringify(lista));
    sincronizarSelectProveedoresInventario();
}

function normalizarClaveProvStock(str) {
    return String(str || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function deduplicarProveedoresListaStock(listaRaw) {
    const mapa = new Map();
    let huboDuplicados = false;

    const puntaje = (pr) => {
        let pts = 0;
        if (String(pr?.whatsapp || pr?.telefono || '').trim()) pts += 4;
        if (String(pr?.alias || '').trim()) pts += 3;
        if (String(pr?.notas || '').trim()) pts += 1;
        if (Array.isArray(pr?.productosIds) && pr.productosIds.length > 0) pts += 5;
        if (String(pr?.rubro || '').trim() && String(pr.rubro).trim().toLowerCase() !== 'general') pts += 1;
        return pts;
    };

    (Array.isArray(listaRaw) ? listaRaw : []).forEach(pr => {
        if (!pr || typeof pr !== 'object') return;
        const nom = String(pr.nombre || '').trim();
        const clave = normalizarClaveProvStock(nom);
        if (!clave || clave === 'sin proveedor') {
            huboDuplicados = true;
            return;
        }
        if (!mapa.has(clave)) {
            mapa.set(clave, { ...pr, nombre: nom });
            return;
        }
        huboDuplicados = true;
        const prev = mapa.get(clave);
        const ganador = puntaje(pr) > puntaje(prev) ? { ...pr, nombre: nom } : prev;
        const perdedor = ganador === prev ? pr : prev;
        ganador.whatsapp = ganador.whatsapp || perdedor.whatsapp || perdedor.telefono || '';
        ganador.alias = ganador.alias || perdedor.alias || '';
        ganador.notas = ganador.notas || perdedor.notas || '';
        if ((!ganador.rubro || ganador.rubro === 'General') && perdedor.rubro) {
            ganador.rubro = perdedor.rubro;
        }
        const idsCombinados = Array.from(new Set([
            ...(Array.isArray(ganador.productosIds) ? ganador.productosIds.map(String) : []),
            ...(Array.isArray(perdedor.productosIds) ? perdedor.productosIds.map(String) : [])
        ]));
        if (idsCombinados.length > 0) ganador.productosIds = idsCombinados;
        mapa.set(clave, ganador);
    });

    return { listaLimpia: Array.from(mapa.values()), huboDuplicados };
}

function obtenerProveedoresStock() {
    let lista = [];
    try {
        lista = JSON.parse(localStorage.getItem(STORAGE_KEY_PROVEEDORES) || '[]');
    } catch {
        lista = [];
    }

    if (!Array.isArray(lista) || lista.length === 0) {
        lista = [...PROVEEDORES_DEFAULT_SEED];
        localStorage.setItem(STORAGE_KEY_PROVEEDORES, JSON.stringify(lista));
    }

    const dedup = deduplicarProveedoresListaStock(lista);
    lista = dedup.listaLimpia;
    let huboCambios = dedup.huboDuplicados;

    const productos = obtenerProductosStock();
    const clavesExistentes = new Set(lista.map(pr => normalizarClaveProvStock(pr?.nombre)));

    productos.forEach(p => {
        const nom = (p.proveedor || '').trim();
        const clave = normalizarClaveProvStock(nom);
        if (!clave || clave === 'sin proveedor') return;
        if (!clavesExistentes.has(clave)) {
            clavesExistentes.add(clave);
            const slugId = clave.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'general';
            lista.push({
                id: `prov-auto-${slugId}`,
                nombre: nom,
                rubro: p.categoria || 'General',
                whatsapp: '',
                entrega: 'Programado',
                alias: '',
                notas: ''
            });
            huboCambios = true;
        }
    });

    if (huboCambios) {
        localStorage.setItem(STORAGE_KEY_PROVEEDORES, JSON.stringify(lista));
    }

    window.bovedaProveedores = lista;
    return lista;
}

window.sincronizarSelectProveedoresInventario = function(valorSeleccionado = null) {
    const sel = document.getElementById('prod-proveedor');
    if (!sel) return;

    const actual = valorSeleccionado !== null ? valorSeleccionado : sel.value;
    const proveedores = obtenerProveedoresStock();
    const yaTieneProdPropia = proveedores.some(pr => normalizarClaveProvStock(pr?.nombre) === 'produccion propia');

    let html = `<option value="">Seleccionar Proveedor</option>`;
    proveedores.forEach(pr => {
        html += `<option value="${escaparHtmlStock(pr.nombre)}">${escaparHtmlStock(pr.nombre)}</option>`;
    });
    if (!yaTieneProdPropia) {
        html += `<option value="Producción Propia">Producción Propia</option>`;
    }

    sel.innerHTML = html;
    if (actual && Array.from(sel.options).some(o => o.value === actual)) {
        sel.value = actual;
    }
};

function obtenerPedidosStock() {
    try {
        const arr = JSON.parse(localStorage.getItem(STORAGE_KEY_PEDIDOS) || '[]');
        return Array.isArray(arr) ? arr : [];
    } catch {
        return [];
    }
}

function guardarPedidosStock(lista) {
    localStorage.setItem(STORAGE_KEY_PEDIDOS, JSON.stringify(lista));
    actualizarBadgeTransitoStock();
}

function obtenerCuentasPagarStock() {
    try {
        const arr = JSON.parse(localStorage.getItem(STORAGE_KEY_CUENTAS_PAGAR) || '[]');
        return Array.isArray(arr) ? arr : [];
    } catch {
        return [];
    }
}

function guardarCuentasPagarStock(lista) {
    localStorage.setItem(STORAGE_KEY_CUENTAS_PAGAR, JSON.stringify(lista));
}

function escaparHtmlStock(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function abrevUnidadStock(unidadMedida) {
    if (typeof window.obtenerAbrevUnidad === 'function') return window.obtenerAbrevUnidad(unidadMedida);
    return 'u.';
}

function esFraccionableStock(familia, unidad) {
    if (familia === 'peso' || familia === 'longitud') return true;
    const u = String(unidad || '').trim().toLowerCase();
    if (['kg', 'g', 'gr', 'l', 'ml', 'm', 'cm', 'm²', 'm2'].includes(u)) return true;
    return /kilogramo|gramo|litro|mililitro|metro|cent[ií]metro|m²|m2/.test(u);
}

function formatearCantidadStock(valor, familia, unidad) {
    if (typeof window.formatearStockProducto === 'function') {
        return window.formatearStockProducto(valor, familia, unidad);
    }
    return String(Math.round((Number(valor) || 0) * 1000) / 1000);
}

function formatearMonedaArs(valor) {
    const num = Number(valor) || 0;
    return `$${num.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function obtenerUmbralProducto(prod) {
    if (prod.umbralCritico !== null && prod.umbralCritico !== undefined && prod.umbralCritico !== '') {
        const val = Number(prod.umbralCritico);
        if (!isNaN(val) && val >= 0) return val;
    }
    return Math.max(0, Number(window.stockState.umbralGlobal) || 5);
}

function evaluarEstadoStock(stock, umbral) {
    const s = Number(stock) || 0;
    const u = Math.max(0, Number(umbral) || 0);
    if (s <= 0) return { nivel: 'danger', tag: 'AGOTADO', claseTag: 'tag-agotado', critico: true };
    if (s <= u) return { nivel: 'danger', tag: 'CRÍTICO', claseTag: 'tag-critico', critico: true };
    if (u > 0 && s <= u * 1.5) return { nivel: 'warning', tag: 'PREVENTIVO', claseTag: 'tag-preventivo', critico: false };
    return { nivel: 'ok', tag: '', claseTag: '', critico: false };
}

/**
 * Evalúa el estado de stock considerando variantes individuales (evita falsos "OK" cuando falta un talle)
 */
function evaluarEstadoProductoStock(prod) {
    const umbral = obtenerUmbralProducto(prod);
    const tieneVariantes = Array.isArray(prod?.variantesDetalle) && prod.variantesDetalle.length > 0;

    if (!tieneVariantes) {
        return evaluarEstadoStock(prod?.stock, umbral);
    }

    const totalStock = Number(prod.stock) || 0;
    const agotadas = prod.variantesDetalle.filter(v => (Number(v?.stock) || 0) <= 0).length;
    const criticas = prod.variantesDetalle.filter(v => (Number(v?.stock) || 0) <= umbral).length;
    const preventivas = prod.variantesDetalle.filter(v => {
        const s = Number(v?.stock) || 0;
        return s > umbral && umbral > 0 && s <= umbral * 1.5;
    }).length;

    if (totalStock <= 0) {
        return { nivel: 'danger', tag: 'AGOTADO', claseTag: 'tag-agotado', critico: true, agotadas, criticas };
    }
    if (agotadas > 0) {
        return {
            nivel: 'danger',
            tag: `${agotadas} ${agotadas === 1 ? 'VAR. AGOTADA' : 'VAR. AGOTADAS'}`,
            claseTag: 'tag-agotado',
            critico: true,
            agotadas,
            criticas
        };
    }
    if (criticas > 0) {
        return {
            nivel: 'danger',
            tag: `${criticas} ${criticas === 1 ? 'VAR. CRÍTICA' : 'VAR. CRÍTICAS'}`,
            claseTag: 'tag-critico',
            critico: true,
            agotadas: 0,
            criticas
        };
    }
    if (preventivas > 0) {
        return {
            nivel: 'warning',
            tag: `${preventivas} PREVENT.`,
            claseTag: 'tag-preventivo',
            critico: false,
            agotadas: 0,
            criticas: 0
        };
    }
    return { nivel: 'ok', tag: '', claseTag: '', critico: false, agotadas: 0, criticas: 0 };
}

function resolverIndiceVarianteStock(prod, itemPedido) {
    if (!prod || !Array.isArray(prod.variantesDetalle) || prod.variantesDetalle.length === 0) return -1;
    const det = prod.variantesDetalle;

    const skuBuscado = String(itemPedido?.varSku || itemPedido?.sku || '').trim().toLowerCase();
    if (skuBuscado) {
        const porSku = det.findIndex(v => String(v?.sku || '').trim().toLowerCase() === skuBuscado);
        if (porSku !== -1) return porSku;
    }

    const idx = itemPedido?.varIdx;
    const nomBuscado = String(itemPedido?.varNombre || '').trim().toLowerCase();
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

function obtenerNombreComercioLocal() {
    try {
        const pdfCfg = JSON.parse(localStorage.getItem('cat_alogo_pdf_config_v1') || 'null');
        if (pdfCfg && pdfCfg.headerNombre) return pdfCfg.headerNombre;
    } catch { /* fallback */ }
    return 'Mi Comercio';
}

/* ==========================================================================
   INICIALIZACIÓN DEL MÓDULO
   ========================================================================== */
function inicializarControlStock() {
    if (!document.getElementById('stock-module-root')) return;

    const inpUmbral = document.getElementById('stock-umbral-global');
    if (inpUmbral) inpUmbral.value = window.stockState.umbralGlobal;

    const selPerPage = document.getElementById('stock-per-page-select');
    if (selPerPage) selPerPage.value = String(window.stockState.porPagina || 15);

    inicializarEventosControlStock();
    renderizarTodoControlStock();
}

function refrescarModalesAbiertosStock() {
    // 1. Refrescar "Agenda de Proveedores y Asignación de Productos" en vivo si está abierta
    const modalAgenda = document.getElementById('modal-agenda-proveedores');
    if (modalAgenda && modalAgenda.classList.contains('active')) {
        const editId = window.stockState.provEditandoId;
        if (editId) {
            const prov = obtenerProveedoresStock().find(p => String(p.id) === String(editId));
            if (prov) {
                const productos = obtenerProductosStock();
                window.stockState.provSeleccionProductos = new Set(
                    productos
                        .filter(p => String(p.proveedor || '').trim().toLowerCase() === String(prov.nombre || '').trim().toLowerCase())
                        .map(p => String(p.id))
                );

                // Solo actualizar inputs si el usuario no está escribiendo en el formulario
                const form = document.getElementById('form-proveedor-agenda');
                const activeEl = document.activeElement;
                const escribiendoEnForm = form && form.contains(activeEl) &&
                    ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl?.tagName) &&
                    !activeEl?.classList?.contains('chk-prov-assign') &&
                    activeEl?.id !== 'prov-prod-search';

                if (!escribiendoEnForm) {
                    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
                    const heading = document.getElementById('prov-editor-heading');
                    if (heading) heading.textContent = `Editando: ${prov.nombre}`;
                    setVal('prov-nombre', prov.nombre || '');
                    setVal('prov-rubro', prov.rubro || '');
                    setVal('prov-whatsapp', prov.whatsapp || '');
                    setVal('prov-entrega', prov.entrega || 'Programado');
                    setVal('prov-alias', prov.alias || '');
                    setVal('prov-notas', prov.notas || '');
                }
            } else {
                const restantes = obtenerProveedoresStock();
                if (restantes.length > 0) {
                    seleccionarProveedorEnAgenda(restantes[0].id);
                    return;
                }
                prepararNuevoProveedorEnAgenda();
                return;
            }
        }
        renderizarListaLateralProveedores();
        renderizarChecklistAsignacionProductos();
    }

    // 2. Refrescar "Nueva Orden de Pedido a Proveedor" en vivo si está abierta
    const modalPed = document.getElementById('modal-pedido-proveedor');
    if (modalPed && modalPed.classList.contains('active')) {
        renderizarBarraAutoPedidoModal();
        renderizarListaItemsPedido();
        actualizarResumenYMensajePedido();
    }
}

function renderizarTodoControlStock() {
    renderizarKpisYAutoOrdenStock();
    renderizarDirectorioProveedoresStock();
    renderizarFiltrosControlStock();
    renderizarTablaControlStock();
    actualizarBadgeTransitoStock();
    refrescarModalesAbiertosStock();
}

function actualizarBadgeTransitoStock() {
    const badge = document.getElementById('stock-badge-transito');
    if (!badge) return;
    const pendientes = obtenerPedidosStock().filter(p => p.estado === 'en_espera').length;
    badge.textContent = pendientes;
    badge.style.display = pendientes > 0 ? 'inline-block' : 'none';
}

/* ==========================================================================
   KPIs Y TARJETA DE REPOSICIÓN AUTOMÁTICA 1-CLICK (CON VARIANTES)
   ========================================================================== */
function calcularGruposCriticosStock() {
    const lineas = construirLineasCatalogoParaPedido();
    const prodsMap = new Map(obtenerProductosStock().map(p => [String(p.id), p]));
    const gruposMap = new Map();
    let totalLineasCriticas = 0;
    let costoReordenTotal = 0;

    lineas.forEach(l => {
        if (l.stock > l.umbral) return;
        totalLineasCriticas++;

        const cantSug = sugerirCantidadPedidoLinea(l);
        const prodRef = prodsMap.get(String(l.prodId));
        const ventaRef = Number(prodRef?.precioOferta) > 0 && Number(prodRef?.precioOferta) < Number(prodRef?.precioNormal)
            ? Number(prodRef.precioOferta)
            : (Number(prodRef?.precioNormal) || 0);
        const costoUnitEst = l.costo > 0 ? l.costo : (ventaRef * 0.6);
        const costoLinea = Math.round(cantSug * costoUnitEst * 100) / 100;
        costoReordenTotal = Math.round((costoReordenTotal + costoLinea) * 100) / 100;

        const provRaw = (l.proveedor || '').trim();
        const sinProv = !provRaw || provRaw.toLowerCase() === 'sin proveedor';
        const key = sinProv ? '__sin_prov__' : provRaw.toLowerCase();

        if (!gruposMap.has(key)) {
            gruposMap.set(key, {
                key,
                nombre: sinProv ? 'Sin proveedor asignado' : provRaw,
                sinProveedor: sinProv,
                items: 0,
                costoEstimado: 0
            });
        }
        const grp = gruposMap.get(key);
        grp.items++;
        grp.costoEstimado = Math.round((grp.costoEstimado + costoLinea) * 100) / 100;
    });

    const grupos = Array.from(gruposMap.values()).sort((a, b) => {
        if (a.sinProveedor !== b.sinProveedor) return a.sinProveedor ? 1 : -1;
        return b.items - a.items;
    });

    return { grupos, totalLineasCriticas, costoReordenTotal };
}

function renderizarKpisYAutoOrdenStock() {
    const productos = obtenerProductosStock();
    const totalSkus = productos.length;

    let valorizadoDeposito = 0;
    let criticosCount = 0;
    let sumaMargenes = 0;
    let countConCosto = 0;
    let gananciaProyectada = 0;

    productos.forEach(p => {
        const costoBase = Math.max(0, Number(p.precioCosto) || 0);
        const tieneOfertaBase = Number(p.precioOferta) > 0 && Number(p.precioOferta) < Number(p.precioNormal);
        const ventaBase = tieneOfertaBase ? Number(p.precioOferta) : (Number(p.precioNormal) || 0);
        const tieneVariantes = Array.isArray(p.variantesDetalle) && p.variantesDetalle.length > 0;

        if (evaluarEstadoProductoStock(p).critico) criticosCount++;

        if (tieneVariantes) {
            p.variantesDetalle.forEach(v => {
                const vStock = Math.max(0, Number(v?.stock) || 0);
                const vCosto = (v?.precioCosto !== null && v?.precioCosto !== undefined && Number(v.precioCosto) > 0)
                    ? Number(v.precioCosto)
                    : costoBase;
                const vNorm = Number(v?.precio) > 0 ? Number(v.precio) : ventaBase;
                const vOf = Number(v?.precioOferta) || 0;
                const vVenta = (vOf > 0 && vOf < vNorm) ? vOf : vNorm;

                valorizadoDeposito += vStock * (vCosto > 0 ? vCosto : vVenta);

                if (vCosto > 0 && vVenta > 0) {
                    sumaMargenes += ((vVenta - vCosto) / vVenta) * 100;
                    countConCosto++;
                    gananciaProyectada += Math.max(0, vVenta - vCosto) * vStock;
                }
            });
        } else {
            const stock = Math.max(0, Number(p.stock) || 0);
            valorizadoDeposito += stock * (costoBase > 0 ? costoBase : ventaBase);

            if (costoBase > 0 && ventaBase > 0) {
                sumaMargenes += ((ventaBase - costoBase) / ventaBase) * 100;
                countConCosto++;
                gananciaProyectada += Math.max(0, ventaBase - costoBase) * stock;
            }
        }
    });

    const { grupos, totalLineasCriticas, costoReordenTotal } = calcularGruposCriticosStock();
    const margenProm = countConCosto > 0 ? (sumaMargenes / countConCosto).toFixed(1) : '0.0';
    const cantOrdenes = grupos.length;

    const provsObjTxt = grupos.length > 0
        ? grupos.map(g => g.sinProveedor ? `Sin asignar (${g.items})` : `${g.nombre} (${g.items})`).join(', ')
        : 'Sin faltantes';

    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };

    setTxt('kpi-stock-total-skus', totalSkus.toLocaleString('es-AR'));
    setTxt('kpi-stock-valorizado', `${formatearMonedaArs(valorizadoDeposito)} ARS`);
    setTxt('kpi-stock-criticos', criticosCount.toLocaleString('es-AR'));
    setTxt('kpi-stock-margen', `${margenProm}%`);
    setTxt('kpi-stock-ganancia', `+${formatearMonedaArs(gananciaProyectada)} ARS`);
    setTxt('kpi-stock-ordenes', cantOrdenes.toLocaleString('es-AR'));
    setTxt('kpi-stock-provs-obj', provsObjTxt);

    setTxt('auto-orden-count', totalLineasCriticas.toLocaleString('es-AR'));
    setTxt('auto-orden-estimado', `${formatearMonedaArs(costoReordenTotal)} ARS`);

    const kpiCardCritico = document.getElementById('kpi-card-critico');
    const kpiTag = document.getElementById('kpi-stock-critico-tag');
    if (kpiCardCritico) kpiCardCritico.classList.toggle('has-danger', criticosCount > 0);
    if (kpiTag) {
        kpiTag.textContent = criticosCount > 0 ? 'Urgente' : 'Saludable';
        kpiTag.classList.toggle('ok', criticosCount === 0);
    }

    // Desglose vivo dentro de la tarjeta verde "Reposición Automática 1-Click"
    const btnGen = document.getElementById('btn-stock-generar-todos');
    if (btnGen && btnGen.parentElement) {
        let boxDesglose = document.getElementById('auto-orden-desglose');
        if (!boxDesglose) {
            boxDesglose = document.createElement('div');
            boxDesglose.id = 'auto-orden-desglose';
            boxDesglose.style.cssText = 'display:flex; flex-direction:column; gap:0.4rem; margin:0.75rem 0; max-height:150px; overflow-y:auto;';
            btnGen.insertAdjacentElement('afterend', boxDesglose);

            boxDesglose.addEventListener('click', (e) => {
                const rowBtn = e.target.closest('[data-auto-prov]');
                if (!rowBtn) return;
                const provTarget = rowBtn.getAttribute('data-auto-prov');
                abrirModalPedidoProveedor({ modoAuto: true, proveedor: provTarget });
            });
        }

        if (grupos.length === 0) {
            boxDesglose.innerHTML = `
                <div style="padding:0.55rem 0.7rem; border-radius:9px; background:rgba(255,255,255,0.07); border:1px solid rgba(110,231,183,0.22); font-size:0.74rem; color:#a7f3d0;">
                    ✅ Todo tu inventario está por encima del umbral mínimo.
                </div>
            `;
        } else {
            boxDesglose.innerHTML = grupos.map(g => {
                const bg = g.sinProveedor ? 'rgba(245, 158, 11, 0.16)' : 'rgba(255, 255, 255, 0.08)';
                const bd = g.sinProveedor ? 'rgba(251, 191, 36, 0.45)' : 'rgba(110, 231, 183, 0.25)';
                const ico = g.sinProveedor ? '⚠️' : '🚚';
                const targetVal = g.sinProveedor ? '__sin_prov__' : g.nombre;
                return `
                    <button type="button" data-auto-prov="${escaparHtmlStock(targetVal)}"
                        style="width:100%; text-align:left; display:flex; justify-content:space-between; align-items:center; gap:0.5rem; padding:0.48rem 0.68rem; border-radius:9px; background:${bg}; border:1px solid ${bd}; color:#f8fafc; font-size:0.74rem; cursor:pointer; font-family:inherit;">
                        <span style="font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                            ${ico} ${escaparHtmlStock(g.nombre)}
                        </span>
                        <span style="white-space:nowrap; font-size:0.71rem; color:#a7f3d0; font-weight:700;">
                            ${g.items} ${g.items === 1 ? 'ítem' : 'ítems'} • ${formatearMonedaArs(g.costoEstimado)} ›
                        </span>
                    </button>
                `;
            }).join('');
        }
    }
}

/* ==========================================================================
   DIRECTORIO LOGÍSTICO DE PROVEEDORES (SIN LÍMITE DE 6, CON SCROLL VERTICAL)
   ========================================================================== */
function renderizarDirectorioProveedoresStock() {
    const grid = document.getElementById('stock-providers-grid');
    const lblInfo = document.getElementById('stock-prov-criticos-info');
    if (!grid) return;

    const proveedores = obtenerProveedoresStock();
    const productos = obtenerProductosStock();

    if (lblInfo) {
        lblInfo.textContent = `${proveedores.length} ${proveedores.length === 1 ? 'proveedor registrado' : 'proveedores registrados'}`;
    }

    const statsPorProv = new Map();
    for (let i = 0; i < productos.length; i++) {
        const p = productos[i];
        const keyProv = String(p.proveedor || '').trim().toLowerCase();
        if (!keyProv || keyProv === 'sin proveedor') continue;
        let entry = statsPorProv.get(keyProv);
        if (!entry) {
            entry = { total: 0, criticos: 0 };
            statsPorProv.set(keyProv, entry);
        }
        entry.total++;
        if (evaluarEstadoProductoStock(p).critico) entry.criticos++;
    }

    grid.innerHTML = proveedores.map(prov => {
        const stProv = statsPorProv.get(String(prov.nombre || '').trim().toLowerCase()) || { total: 0, criticos: 0 };
        const asignadosCount = stProv.total;
        const criticos = stProv.criticos;

        const entregaLower = (prov.entrega || '').toLowerCase();
        const badgeClass = entregaLower.includes('24') ? 'fast' : (entregaLower.includes('48') ? 'med' : 'prog');

        return `
            <article class="stk-prov-card">
                <div class="stk-prov-top">
                    <span class="stk-delivery-badge ${badgeClass}">${escaparHtmlStock(prov.entrega || 'Programado')}</span>
                    <span class="dot-emerald" title="Activo">●</span>
                </div>
                <h4 class="stk-prov-name">${escaparHtmlStock(prov.nombre)}</h4>
                <span class="stk-prov-rubro">${escaparHtmlStock(prov.rubro || 'Proveedor General')}</span>
                <span class="stk-prov-phone">📞 ${escaparHtmlStock(prov.whatsapp || 'Sin WhatsApp cargado')}</span>
                <span class="stk-prov-meta">
                    ${asignadosCount} ${asignadosCount === 1 ? 'producto' : 'productos'}
                    ${criticos > 0 ? `• <strong class="text-danger">${criticos} bajo mínimo</strong>` : ''}
                </span>
                <div class="stk-prov-card-actions">
                    <button type="button" class="stk-prov-btn btn-stk-solicitar-prov" data-prov="${escaparHtmlStock(prov.nombre)}">
                        ➤ Solicitar Stock
                    </button>
                    <button type="button" class="stk-prov-edit-mini btn-stk-editar-prov" data-prov-id="${escaparHtmlStock(prov.id)}" title="Editar proveedor y sus productos">
                        ✏️
                    </button>
                </div>
            </article>
        `;
    }).join('');
}

/* ==========================================================================
   ETAPA 2: MODAL AGENDA DE PROVEEDORES Y ASIGNACIÓN DE PRODUCTOS
   ========================================================================== */
function abrirModalAgendaProveedores(provIdSeleccionado = null) {
    const modal = document.getElementById('modal-agenda-proveedores');
    if (!modal) return;

    const proveedores = obtenerProveedoresStock();
    window.stockState.provFiltroProductos = 'todos';
    window.stockState.provBusquedaProductos = '';

    const inpSearch = document.getElementById('prov-prod-search');
    if (inpSearch) inpSearch.value = '';

    document.querySelectorAll('.stk-mini-filter[data-pfilter]').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-pfilter') === 'todos');
    });

    if (provIdSeleccionado) {
        seleccionarProveedorEnAgenda(provIdSeleccionado);
    } else if (proveedores.length > 0) {
        seleccionarProveedorEnAgenda(proveedores[0].id);
    } else {
        prepararNuevoProveedorEnAgenda();
    }

    modal.classList.add('active');
}

function cerrarModalAgendaProveedores() {
    document.getElementById('modal-agenda-proveedores')?.classList.remove('active');
}

function renderizarListaLateralProveedores() {
    const cont = document.getElementById('stk-prov-list');
    if (!cont) return;

    const proveedores = obtenerProveedoresStock();
    const productos = obtenerProductosStock();
    const activoId = window.stockState.provEditandoId;

    if (proveedores.length === 0) {
        cont.innerHTML = `<div style="font-size:0.78rem; color:#64748b; text-align:center; padding:1rem;">Sin proveedores aún. Crea el primero arriba.</div>`;
        return;
    }

    const conteoProv = new Map();
    for (let i = 0; i < productos.length; i++) {
        const k = String(productos[i]?.proveedor || '').trim().toLowerCase();
        if (k) conteoProv.set(k, (conteoProv.get(k) || 0) + 1);
    }

    cont.innerHTML = proveedores.map(pr => {
        const cant = conteoProv.get(String(pr.nombre || '').trim().toLowerCase()) || 0;
        return `
            <button type="button" class="stk-prov-list-item ${String(pr.id) === String(activoId) ? 'active' : ''}" data-prov-id="${escaparHtmlStock(pr.id)}">
                <strong>${escaparHtmlStock(pr.nombre)}</strong>
                <span>${escaparHtmlStock(pr.rubro || 'General')} • ${cant} prod.</span>
            </button>
        `;
    }).join('');
}

function seleccionarProveedorEnAgenda(provId) {
    const prov = obtenerProveedoresStock().find(p => String(p.id) === String(provId));
    if (!prov) return prepararNuevoProveedorEnAgenda();

    window.stockState.provEditandoId = prov.id;

    document.getElementById('prov-editor-heading').textContent = `Editando: ${prov.nombre}`;
    document.getElementById('btn-prov-eliminar').style.display = 'inline-flex';
    document.getElementById('prov-nombre').value = prov.nombre || '';
    document.getElementById('prov-rubro').value = prov.rubro || '';
    document.getElementById('prov-whatsapp').value = prov.whatsapp || '';
    document.getElementById('prov-entrega').value = prov.entrega || 'Programado';
    document.getElementById('prov-alias').value = prov.alias || '';
    document.getElementById('prov-notas').value = prov.notas || '';

    const productos = obtenerProductosStock();
    window.stockState.provSeleccionProductos = new Set(
        productos
            .filter(p => (p.proveedor || '').toLowerCase() === prov.nombre.toLowerCase())
            .map(p => String(p.id))
    );

    renderizarListaLateralProveedores();
    renderizarChecklistAsignacionProductos();
}

function prepararNuevoProveedorEnAgenda() {
    window.stockState.provEditandoId = null;
    window.stockState.provSeleccionProductos = new Set();

    document.getElementById('prov-editor-heading').textContent = 'Nuevo Proveedor';
    document.getElementById('btn-prov-eliminar').style.display = 'none';
    document.getElementById('form-proveedor-agenda')?.reset();
    document.getElementById('prov-entrega').value = 'Entrega 24 hs';

    renderizarListaLateralProveedores();
    renderizarChecklistAsignacionProductos();
    document.getElementById('prov-nombre')?.focus();
}

function renderizarChecklistAsignacionProductos() {
    const cont = document.getElementById('prov-assign-list');
    const badge = document.getElementById('prov-assigned-count');
    if (!cont) return;

    const productos = obtenerProductosStock();
    const seleccion = window.stockState.provSeleccionProductos;
    const filtro = window.stockState.provFiltroProductos;
    const q = (window.stockState.provBusquedaProductos || '').trim().toLowerCase();

    const provActual = window.stockState.provEditandoId
        ? obtenerProveedoresStock().find(p => String(p.id) === String(window.stockState.provEditandoId))
        : null;
    const nombreProvActual = provActual ? provActual.nombre.toLowerCase() : '';

    if (badge) {
        badge.textContent = `${seleccion.size} ${seleccion.size === 1 ? 'seleccionado' : 'seleccionados'}`;
    }

    const filtrados = productos.filter(p => {
        const idStr = String(p.id);
        const estaMarcado = seleccion.has(idStr);
        const provProd = (p.proveedor || '').trim();
        const sinProv = !provProd || provProd.toLowerCase() === 'sin proveedor';

        if (filtro === 'asignados' && !estaMarcado) return false;
        if (filtro === 'libres' && !sinProv) return false;

        if (q) {
            const varTxt = Array.isArray(p.variantesDetalle)
                ? p.variantesDetalle.map(v => `${v.nombre || ''} ${v.sku || ''}`).join(' ')
                : '';
            const txt = `${p.nombre || ''} ${p.sku || ''} ${p.categoria || ''} ${varTxt}`.toLowerCase();
            if (!txt.includes(q)) return false;
        }
        return true;
    });

    if (filtrados.length === 0) {
        cont.innerHTML = `<div style="font-size:0.78rem; color:#64748b; text-align:center; padding:1rem;">No hay productos para mostrar con este filtro.</div>`;
        return;
    }

    cont.innerHTML = filtrados.map(p => {
        const idStr = String(p.id);
        const checked = seleccion.has(idStr);
        const provProd = (p.proveedor || '').trim();
        const esOtroProv = provProd && provProd.toLowerCase() !== 'sin proveedor' && provProd.toLowerCase() !== nombreProvActual;
        const abrev = abrevUnidadStock(p.unidadMedida);
        const stockTxt = formatearCantidadStock(p.stock, p.familiaMedicion, p.unidadMedida);

        return `
            <label class="stk-assign-item ${checked ? 'checked' : ''}">
                <div class="stk-assign-left">
                    <input type="checkbox" class="chk-prov-assign" data-prod-id="${idStr}" ${checked ? 'checked' : ''}>
                    <div style="min-width:0;">
                        <div class="stk-assign-name">${escaparHtmlStock(p.nombre)}</div>
                        <div class="stk-assign-sub">${escaparHtmlStock(p.sku)} • ${escaparHtmlStock(p.categoria || 'General')} • Stock: ${stockTxt} ${escaparHtmlStock(abrev)}</div>
                    </div>
                </div>
                ${esOtroProv ? `<span class="stk-other-prov-tag" title="Actualmente asignado a otro proveedor">De: ${escaparHtmlStock(provProd)}</span>` : ''}
            </label>
        `;
    }).join('');
}

function guardarProveedorDesdeAgenda(e) {
    e.preventDefault();

    const nombre = document.getElementById('prov-nombre').value.trim();
    if (!nombre) {
        alert('Ingresa el nombre del proveedor.');
        return;
    }

    const rubro = document.getElementById('prov-rubro').value.trim() || 'General';
    const whatsapp = document.getElementById('prov-whatsapp').value.trim();
    const entrega = document.getElementById('prov-entrega').value;
    const alias = document.getElementById('prov-alias').value.trim();
    const notas = document.getElementById('prov-notas').value.trim();

    const proveedores = obtenerProveedoresStock();
    const editId = window.stockState.provEditandoId;

    const duplicado = proveedores.find(pr => pr.nombre.toLowerCase() === nombre.toLowerCase() && String(pr.id) !== String(editId));
    if (duplicado) {
        alert(`Ya existe un proveedor llamado "${duplicado.nombre}".`);
        return;
    }

    let nombreAnterior = '';
    let idGuardado = editId;

    if (editId) {
        const idx = proveedores.findIndex(pr => String(pr.id) === String(editId));
        if (idx !== -1) {
            nombreAnterior = proveedores[idx].nombre;
            proveedores[idx] = { ...proveedores[idx], nombre, rubro, whatsapp, entrega, alias, notas };
        }
    } else {
        idGuardado = 'prov-' + Date.now();
        proveedores.unshift({ id: idGuardado, nombre, rubro, whatsapp, entrega, alias, notas });
    }

    const productos = obtenerProductosStock();
    const seleccionados = window.stockState.provSeleccionProductos;

    productos.forEach(p => {
        const idStr = String(p.id);
        const eraDeEste = (p.proveedor || '').toLowerCase() === (nombreAnterior || nombre).toLowerCase()
            || (editId && String(p.proveedorId || '') === String(editId));

        if (seleccionados.has(idStr)) {
            p.proveedor = nombre;
            p.proveedorId = String(idGuardado);
            p.actualizadoEn = new Date().toISOString();
        } else if (eraDeEste) {
            p.proveedor = 'Sin proveedor';
            p.proveedorId = '';
            p.actualizadoEn = new Date().toISOString();
        }
    });

    // Mantener productosIds exacto en cada proveedor para disparar sincronización inmediata con la App
    proveedores.forEach(pr => {
        const nomLow = String(pr.nombre || '').trim().toLowerCase();
        pr.productosIds = productos
            .filter(p => String(p.proveedor || '').trim().toLowerCase() === nomLow)
            .map(p => String(p.id));
    });

    guardarProveedoresStock(proveedores);
    guardarProductosStock();
    renderizarTodoControlStock();
    seleccionarProveedorEnAgenda(idGuardado);
    alert(`✅ Proveedor "${nombre}" guardado con ${seleccionados.size} producto(s) asignado(s).`);
}

function eliminarProveedorActualAgenda() {
    const editId = window.stockState.provEditandoId;
    if (!editId) return;

    const proveedores = obtenerProveedoresStock();
    const actual = proveedores.find(pr => String(pr.id) === String(editId));
    if (!actual) return;

    if (!confirm(`¿Eliminar al proveedor "${actual.nombre}"? Sus productos quedarán como "Sin proveedor".`)) return;

    const restantes = proveedores.filter(pr => String(pr.id) !== String(editId));
    const productos = obtenerProductosStock();
    productos.forEach(p => {
        if ((p.proveedor || '').toLowerCase() === actual.nombre.toLowerCase()) {
            p.proveedor = 'Sin proveedor';
        }
    });

    guardarProveedoresStock(restantes);
    guardarProductosStock();
    renderizarTodoControlStock();

    if (restantes.length > 0) seleccionarProveedorEnAgenda(restantes[0].id);
    else prepararNuevoProveedorEnAgenda();
}

/* ==========================================================================
   ETAPA 3: GENERADOR DE PEDIDOS (WHATSAPP / PDF) Y PASO A "EN ESPERA"
   ========================================================================== */
function construirLineasCatalogoParaPedido() {
    const productos = obtenerProductosStock();
    const lineas = [];

    productos.forEach(p => {
        const umbral = obtenerUmbralProducto(p);
        const costoBase = Number(p.precioCosto) || 0;
        const tieneVariantes = Array.isArray(p.variantesDetalle) && p.variantesDetalle.length > 0;

        if (tieneVariantes) {
            p.variantesDetalle.forEach((v, vIdx) => {
                const stock = Number(v.stock) || 0;
                const vCosto = (v?.precioCosto !== null && v?.precioCosto !== undefined && Number(v.precioCosto) > 0)
                    ? Number(v.precioCosto)
                    : costoBase;
                const vSku = v.sku || p.sku || '';
                lineas.push({
                    key: `${p.id}::${vSku || vIdx}`,
                    prodId: String(p.id),
                    varIdx: vIdx,
                    varNombre: String(v.nombre || ''),
                    varSku: String(vSku),
                    nombre: `${p.nombre} (${v.nombre})`,
                    sku: vSku,
                    categoria: p.categoria || 'General',
                    proveedor: (p.proveedor || 'Sin proveedor').trim(),
                    unidadMedida: p.unidadMedida || 'Unidad',
                    familiaMedicion: p.familiaMedicion || 'variantes',
                    stock,
                    umbral,
                    costo: vCosto
                });
            });
        } else {
            const stock = Number(p.stock) || 0;
            lineas.push({
                key: `${p.id}::main`,
                prodId: String(p.id),
                varIdx: null,
                varNombre: '',
                varSku: '',
                nombre: p.nombre,
                sku: p.sku || '',
                categoria: p.categoria || 'General',
                proveedor: (p.proveedor || 'Sin proveedor').trim(),
                unidadMedida: p.unidadMedida || 'Unidad',
                familiaMedicion: p.familiaMedicion || 'unidad',
                stock,
                umbral,
                costo: costoBase
            });
        }
    });

    return lineas;
}

function sugerirCantidadPedidoLinea(linea) {
    const objetivo = Math.max(linea.umbral * 2, linea.umbral + 1, 5);
    const faltante = Math.max(1, objetivo - linea.stock);
    if (esFraccionableStock(linea.familiaMedicion, linea.unidadMedida)) {
        return Math.round(faltante * 1000) / 1000;
    }
    return Math.ceil(faltante);
}

function renderizarBarraAutoPedidoModal() {
    const listEl = document.getElementById('ped-items-list');
    if (!listEl) return;

    let wrap = document.getElementById('ped-auto-tabs-wrap');
    if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'ped-auto-tabs-wrap';
        wrap.style.cssText = 'display:none; flex-direction:column; gap:0.45rem; margin-bottom:0.55rem;';
        listEl.insertAdjacentElement('beforebegin', wrap);

        wrap.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-ped-autotab]');
            if (!btn) return;
            const target = btn.getAttribute('data-ped-autotab');
            abrirModalPedidoProveedor({ modoAuto: true, proveedor: target });
        });
    }

    const { grupos } = calcularGruposCriticosStock();
    if (grupos.length === 0) {
        wrap.style.display = 'none';
        return;
    }

    const activoKey = window.stockState.pedProveedorNombre === '__todos__'
        ? '__sin_prov__'
        : String(window.stockState.pedProveedorNombre || '').toLowerCase();

    const pillsHtml = grupos.map(g => {
        const isActive = g.key === activoKey;
        const target = g.sinProveedor ? '__sin_prov__' : g.nombre;
        const styleBtn = isActive
            ? 'background:#047857; color:#ffffff; border:1px solid #047857;'
            : (g.sinProveedor
                ? 'background:#fffbeb; color:#92400e; border:1px solid #fcd34d;'
                : 'background:#f1f5f9; color:#334155; border:1px solid #cbd5e1;');
        return `
            <button type="button" data-ped-autotab="${escaparHtmlStock(target)}"
                style="padding:0.26rem 0.65rem; border-radius:999px; font-size:0.72rem; font-weight:700; cursor:pointer; font-family:inherit; ${styleBtn}">
                ${g.sinProveedor ? '⚠️' : '🚚'} ${escaparHtmlStock(g.nombre)} (${g.items})
            </button>
        `;
    }).join('');

    const mostrarAvisoSinProv = window.stockState.pedProveedorNombre === '__todos__' && grupos.some(g => g.sinProveedor);
    const avisoHtml = mostrarAvisoSinProv
        ? `<div style="padding:0.48rem 0.7rem; border-radius:9px; background:#fffbeb; border:1px solid #fde68a; color:#92400e; font-size:0.73rem; line-height:1.35;">
               <strong>⚠️ Productos críticos sin proveedor asignado:</strong> ya fueron marcados con su cantidad sugerida. Elegí arriba en <strong>Proveedor Destino</strong> a quién querés enviarle este pedido.
           </div>`
        : '';

    wrap.style.display = 'flex';
    wrap.innerHTML = `
        <div style="display:flex; align-items:center; gap:0.35rem; flex-wrap:wrap;">
            <span style="font-size:0.68rem; font-weight:800; color:#64748b; text-transform:uppercase;">Faltantes:</span>
            ${pillsHtml}
        </div>
        ${avisoHtml}
    `;
}

function abrirModalPedidoProveedor(opciones = {}) {
    const modal = document.getElementById('modal-pedido-proveedor');
    if (!modal) return;

    const proveedores = obtenerProveedoresStock();
    const selProv = document.getElementById('ped-select-proveedor');
    if (!selProv) return;

    const { grupos } = calcularGruposCriticosStock();
    let provInicial = opciones.proveedor || '';
    const esModoSinProv = provInicial === '__sin_prov__';

    if (opciones.prodId) {
        const prod = obtenerProductosStock().find(p => String(p.id) === String(opciones.prodId));
        if (prod && prod.proveedor && prod.proveedor.toLowerCase() !== 'sin proveedor') {
            provInicial = prod.proveedor;
        }
    }

    if (opciones.modoAuto && !provInicial) {
        const primerConProv = grupos.find(g => !g.sinProveedor);
        if (primerConProv) {
            provInicial = primerConProv.nombre;
        } else if (grupos.some(g => g.sinProveedor)) {
            provInicial = '__todos__';
        }
    }

    if (esModoSinProv) {
        provInicial = '__todos__';
    } else if (!provInicial && proveedores.length > 0) {
        provInicial = proveedores[0].nombre;
    }

    let optsHtml = proveedores.map(pr =>
        `<option value="${escaparHtmlStock(pr.nombre)}">${escaparHtmlStock(pr.nombre)} (${escaparHtmlStock(pr.rubro || 'General')})</option>`
    ).join('');
    optsHtml += `<option value="__todos__">Todos los productos (Sin filtrar proveedor)</option>`;
    selProv.innerHTML = optsHtml;

    if (provInicial && Array.from(selProv.options).some(o => o.value === provInicial)) {
        selProv.value = provInicial;
    } else {
        selProv.value = '__todos__';
    }

    window.stockState.pedProveedorNombre = selProv.value;
    window.stockState.pedVerTodos = selProv.value === '__todos__';
    window.stockState.pedBusqueda = '';
    window.stockState.pedMensajeEditadoManual = false;
    window.stockState.pedItemsMap = new Map();

    const chkTodos = document.getElementById('ped-chk-ver-todos');
    if (chkTodos) chkTodos.checked = window.stockState.pedVerTodos;
    const inpBusc = document.getElementById('ped-buscar-item');
    if (inpBusc) inpBusc.value = '';
    const inpNota = document.getElementById('ped-nota-extra');
    if (inpNota) inpNota.value = '';

    const lineas = construirLineasCatalogoParaPedido();
    lineas.forEach(l => {
        const provLinea = (l.proveedor || '').trim();
        const lineaSinProv = !provLinea || provLinea.toLowerCase() === 'sin proveedor';
        const perteneceProv = window.stockState.pedProveedorNombre === '__todos__' ||
            provLinea.toLowerCase() === window.stockState.pedProveedorNombre.toLowerCase();
        const esCritico = l.stock <= l.umbral;

        let marcar = false;
        if (opciones.prodId && String(l.prodId) === String(opciones.prodId)) {
            const lineasMismoProd = lineas.filter(x => String(x.prodId) === String(opciones.prodId));
            const hayVarCritica = lineasMismoProd.some(x => x.stock <= x.umbral);
            marcar = hayVarCritica ? esCritico : true;
            if (!perteneceProv) {
                window.stockState.pedVerTodos = true;
                if (chkTodos) chkTodos.checked = true;
            }
        } else if (esModoSinProv) {
            marcar = esCritico && lineaSinProv;
        } else if (!opciones.prodId && perteneceProv && esCritico) {
            marcar = true;
        }

        window.stockState.pedItemsMap.set(l.key, {
            checked: marcar,
            cantidad: sugerirCantidadPedidoLinea(l),
            costo: l.costo
        });
    });

    renderizarBarraAutoPedidoModal();
    renderizarListaItemsPedido();
    actualizarResumenYMensajePedido();
    modal.classList.add('active');
}

function cerrarModalPedidoProveedor() {
    document.getElementById('modal-pedido-proveedor')?.classList.remove('active');
}

function obtenerLineasVisiblesPedido() {
    const todas = construirLineasCatalogoParaPedido();
    const provSel = window.stockState.pedProveedorNombre;
    const verTodos = window.stockState.pedVerTodos || provSel === '__todos__';
    const q = (window.stockState.pedBusqueda || '').trim().toLowerCase();

    return todas.filter(l => {
        if (!verTodos && l.proveedor.toLowerCase() !== provSel.toLowerCase()) return false;
        if (q) {
            const txt = `${l.nombre} ${l.sku} ${l.categoria} ${l.proveedor}`.toLowerCase();
            if (!txt.includes(q)) return false;
        }
        return true;
    }).sort((a, b) => {
        const critA = a.stock <= a.umbral ? 0 : 1;
        const critB = b.stock <= b.umbral ? 0 : 1;
        if (critA !== critB) return critA - critB;
        return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
    });
}

function renderizarListaItemsPedido() {
    const cont = document.getElementById('ped-items-list');
    if (!cont) return;

    const visibles = obtenerLineasVisiblesPedido();

    if (visibles.length === 0) {
        cont.innerHTML = `
            <div style="text-align:center; padding:2rem 1rem; color:#64748b; font-size:0.82rem;">
                Este proveedor todavía no tiene productos asignados.<br>
                Tilda <strong>"Mostrar también productos de otros proveedores"</strong> arriba o asígnalos desde <em>Agenda y Productos</em>.
            </div>
        `;
        return;
    }

    cont.innerHTML = visibles.map(l => {
        if (!window.stockState.pedItemsMap.has(l.key)) {
            window.stockState.pedItemsMap.set(l.key, {
                checked: false,
                cantidad: sugerirCantidadPedidoLinea(l),
                costo: l.costo
            });
        }
        const st = window.stockState.pedItemsMap.get(l.key);
        const abrev = abrevUnidadStock(l.unidadMedida);
        const estado = evaluarEstadoStock(l.stock, l.umbral);
        const stockTxt = formatearCantidadStock(l.stock, l.familiaMedicion, l.unidadMedida);
        const umbralTxt = formatearCantidadStock(l.umbral, l.familiaMedicion, l.unidadMedida);
        const esFracc = esFraccionableStock(l.familiaMedicion, l.unidadMedida);
        const stepCant = esFracc ? '0.001' : '1';
        const minCant = esFracc ? '0.001' : '1';

        return `
            <div class="stk-ped-item-row ${st.checked ? 'selected' : ''}" data-line-key="${escaparHtmlStock(l.key)}">
                <input type="checkbox" class="ped-item-chk" ${st.checked ? 'checked' : ''}>
                <div class="stk-ped-item-info">
                    <div class="stk-ped-item-title">
                        <span>${escaparHtmlStock(l.nombre)}</span>
                        ${estado.tag ? `<span class="stk-tag-status ${estado.claseTag}">${estado.tag}</span>` : ''}
                    </div>
                    <div class="stk-ped-item-meta">
                        SKU: ${escaparHtmlStock(l.sku)} • Stock: <strong>${stockTxt} ${escaparHtmlStock(abrev)}</strong> (Mín: ${umbralTxt})
                    </div>
                </div>
                <div class="stk-ped-num-col">
                    <span>Cant. (${escaparHtmlStock(abrev)})</span>
                    <input type="number" class="stk-ped-num-input ped-item-cant" min="${minCant}" step="${stepCant}" value="${st.cantidad}">
                </div>
                <div class="stk-ped-num-col">
                    <span>Costo u. ($)</span>
                    <input type="number" class="stk-ped-num-input ped-item-costo" min="0" step="0.01" value="${st.costo}">
                </div>
            </div>
        `;
    }).join('');
}

function obtenerItemsSeleccionadosPedido() {
    const todas = construirLineasCatalogoParaPedido();
    const provSel = String(window.stockState.pedProveedorNombre || '').toLowerCase();
    const verTodos = window.stockState.pedVerTodos || provSel === '__todos__';
    const seleccionados = [];

    todas.forEach(l => {
        if (!verTodos && String(l.proveedor || '').toLowerCase() !== provSel) return;
        const st = window.stockState.pedItemsMap.get(l.key);
        if (st && st.checked && Number(st.cantidad) > 0) {
            const cant = Math.round(Number(st.cantidad) * 1000) / 1000;
            const costo = Math.max(0, Number(st.costo) || 0);
            seleccionados.push({
                ...l,
                cantidadPedida: cant,
                costoUnitario: costo,
                subtotal: Math.round(cant * costo * 100) / 100
            });
        }
    });

    return seleccionados;
}

function construirTextoMensajePedido(provObj, items, notaExtra = '') {
    if (!Array.isArray(items) || items.length === 0) {
        return 'Selecciona al menos 1 producto de la lista izquierda para generar el mensaje de pedido.';
    }

    let plantilla = '';
    let comercio = obtenerNombreComercioLocal();
    try {
        const sisCfg = JSON.parse(localStorage.getItem('cat_alogo_sistema_cfg_v1') || 'null');
        if (sisCfg?.plantillaProveedor && sisCfg.plantillaProveedor.trim()) {
            plantilla = sisCfg.plantillaProveedor;
        }
        if (sisCfg?.negocio?.nombre) comercio = sisCfg.negocio.nombre;
    } catch { /* fallback */ }

    if (!plantilla) {
        plantilla = 'Hola {PROVEEDOR}, te paso nuestro pedido de reposición desde *{COMERCIO}* ({FECHA}):\n\n{PRODUCTOS}\n\n¡Muchas gracias! Quedo a la espera de confirmación.';
    }

    let opts = { estiloLista: 'num', mostrarSku: true, negritaItems: true, mostrarSubtotal: false };
    try {
        const rawOpts = JSON.parse(localStorage.getItem('cat_alogo_plantilla_prov_opts_v1') || 'null');
        if (rawOpts && typeof rawOpts === 'object') opts = { ...opts, ...rawOpts };
    } catch { /* defaults */ }

    const lineasProds = items.map((it, idx) => {
        const abrev = abrevUnidadStock(it.unidadMedida);
        const cantTxt = formatearCantidadStock(it.cantidadPedida, it.familiaMedicion, it.unidadMedida);
        const prefijo = opts.estiloLista === 'bullet' ? '• ' : (opts.estiloLista === 'dash' ? '- ' : `${idx + 1}. `);
        const nomFmt = opts.negritaItems ? `*${it.nombre}*` : it.nombre;
        const cantFmt = opts.negritaItems ? `*${cantTxt} ${abrev}*` : `${cantTxt} ${abrev}`;
        const skuTxt = (opts.mostrarSku && it.sku) ? ` (SKU: ${it.sku})` : '';
        const subTxt = (opts.mostrarSubtotal && Number(it.subtotal) > 0) ? ` [${formatearMonedaArs(it.subtotal)}]` : '';
        return `${prefijo}${nomFmt}${skuTxt} — ${cantFmt}${subTxt}`;
    }).join('\n');

    const nombreProv = provObj ? provObj.nombre : 'Proveedor';
    const ahora = new Date();
    const fechaHoy = ahora.toLocaleDateString('es-AR');
    const horaHoy = ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    const totalEstimado = items.reduce((acc, it) => acc + (Number(it.subtotal) || 0), 0);
    const notaLimpia = String(notaExtra || '').trim();

    const usaVarNota = /\{NOTA\}|\[NOTA\]/i.test(plantilla);
    const reemplazos = {
        PROVEEDOR: nombreProv,
        PRODUCTOS: lineasProds,
        COMERCIO: comercio,
        FECHA: fechaHoy,
        HORA: horaHoy,
        CANTIDAD_ITEMS: String(items.length),
        TOTAL_ESTIMADO: `${formatearMonedaArs(totalEstimado)} ARS`,
        NOTA: notaLimpia ? `📝 Nota: ${notaLimpia}` : ''
    };

    let msg = plantilla.replace(/[\{\[](PROVEEDOR|PRODUCTOS|COMERCIO|FECHA|HORA|CANTIDAD_ITEMS|TOTAL_ESTIMADO|NOTA)[\}\]]/gi, (_, key) => {
        return reemplazos[key.toUpperCase()] ?? '';
    });

    if (notaLimpia && !usaVarNota) {
        msg = `${msg.trim()}\n\n📝 *Nota:* ${notaLimpia}`;
    }

    return msg.replace(/\n{3,}/g, '\n\n').trim();
}

function actualizarResumenYMensajePedido() {
    const provNombre = window.stockState.pedProveedorNombre;
    const provObj = obtenerProveedoresStock().find(p => p.nombre.toLowerCase() === String(provNombre || '').toLowerCase()) || null;
    const items = obtenerItemsSeleccionadosPedido();
    const totalEstimado = items.reduce((acc, it) => acc + it.subtotal, 0);

    const elWa = document.getElementById('ped-info-whatsapp');
    const elCount = document.getElementById('ped-info-items-count');
    const elTotal = document.getElementById('ped-info-total');

    if (elWa) elWa.textContent = (provObj && provObj.whatsapp) ? provObj.whatsapp : 'Sin número cargado';
    if (elCount) elCount.textContent = `${items.length} ${items.length === 1 ? 'ítem' : 'ítems'}`;
    if (elTotal) {
        if (totalEstimado <= 0 && items.length > 0) {
            const prodsMap = new Map(obtenerProductosStock().map(p => [String(p.id), p]));
            const estRespaldo = items.reduce((acc, it) => {
                const pr = prodsMap.get(String(it.prodId));
                const vRef = Number(pr?.precioOferta) > 0 && Number(pr?.precioOferta) < Number(pr?.precioNormal)
                    ? Number(pr.precioOferta)
                    : (Number(pr?.precioNormal) || 0);
                return acc + (it.cantidadPedida * vRef * 0.6);
            }, 0);
            elTotal.textContent = estRespaldo > 0
                ? `$0 (Sin costos • Est. ~${formatearMonedaArs(Math.round(estRespaldo))})`
                : '$0 ARS';
        } else {
            elTotal.textContent = `${formatearMonedaArs(totalEstimado)} ARS`;
        }
    }

    const textarea = document.getElementById('ped-mensaje-preview');
    const notaExtra = document.getElementById('ped-nota-extra')?.value || '';
    if (textarea && !window.stockState.pedMensajeEditadoManual) {
        textarea.value = construirTextoMensajePedido(provObj, items, notaExtra);
    }
}

function registrarPedidoEnEspera(canalSalida) {
    const items = obtenerItemsSeleccionadosPedido();
    if (items.length === 0) {
        alert('Selecciona al menos 1 producto con cantidad mayor a 0.');
        return null;
    }

    const provNombreSel = window.stockState.pedProveedorNombre;
    const provObj = obtenerProveedoresStock().find(p => p.nombre.toLowerCase() === String(provNombreSel || '').toLowerCase()) || null;
    const proveedorFinal = provObj ? provObj.nombre : (items[0].proveedor || 'Proveedor General');
    const notaExtra = document.getElementById('ped-nota-extra')?.value.trim() || '';
    const mensajeFinal = document.getElementById('ped-mensaje-preview')?.value.trim() || '';
    const totalEstimado = Math.round(items.reduce((acc, it) => acc + it.subtotal, 0) * 100) / 100;

    const pedidos = obtenerPedidosStock();
    const numeroOrden = `OC-${1001 + pedidos.length}`;

    const nuevoPedido = {
        id: 'ped-' + Date.now(),
        codigo: numeroOrden,
        fechaCreacion: new Date().toISOString(),
        proveedorId: provObj ? provObj.id : null,
        proveedorNombre: proveedorFinal,
        proveedorWhatsapp: provObj ? (provObj.whatsapp || '') : '',
        proveedorAlias: provObj ? (provObj.alias || '') : '',
        estado: 'en_espera',
        canal: canalSalida,
        nota: notaExtra,
        mensaje: mensajeFinal,
        totalEstimado,
        items: items.map(it => ({
            prodId: String(it.prodId),
            varIdx: it.varIdx !== undefined ? it.varIdx : null,
            varNombre: String(it.varNombre || ''),
            varSku: String(it.varSku || ''),
            nombre: it.nombre,
            sku: it.sku,
            unidadMedida: it.unidadMedida,
            familiaMedicion: it.familiaMedicion,
            cantidadPedida: it.cantidadPedida,
            cantidadRecibida: it.cantidadPedida,
            costoUnitario: it.costoUnitario
        }))
    };

    pedidos.unshift(nuevoPedido);
    guardarPedidosStock(pedidos);
    return nuevoPedido;
}

function generarPdfOrdenCompra(pedido) {
    const jsPDFCtor = window.jspdf?.jsPDF;
    if (!jsPDFCtor) {
        alert('No se cargó la librería jsPDF. El pedido igual se guardó en estado "En Espera".');
        return;
    }

    const doc = new jsPDFCtor({ orientation: 'p', unit: 'mm', format: 'a4' });
    const comercio = obtenerNombreComercioLocal();
    const fechaTxt = new Date(pedido.fechaCreacion).toLocaleString('es-AR');

    doc.setFillColor(4, 120, 87);
    doc.rect(0, 0, 210, 28, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text('ORDEN DE COMPRA / PEDIDO', 14, 13);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`${comercio}  •  ${pedido.codigo}`, 14, 21);
    doc.text(`Fecha: ${fechaTxt}`, 196, 21, { align: 'right' });

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`Proveedor: ${pedido.proveedorNombre}`, 14, 39);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`WhatsApp: ${pedido.proveedorWhatsapp || 'No especificado'}`, 14, 45);
    doc.text(pedido.estado === 'recibido' ? 'Estado: RECIBIDO' : 'Estado: EN ESPERA DE RECEPCIÓN', 196, 39, { align: 'right' });

    let y = 55;
    doc.setFillColor(241, 245, 249);
    doc.rect(14, y - 5, 182, 8, 'F');
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('PRODUCTO', 16, y);
    doc.text('SKU', 105, y);
    doc.text('CANTIDAD', 140, y);
    doc.text('EST. SUBTOTAL', 194, y, { align: 'right' });

    y += 8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);

    pedido.items.forEach((it, idx) => {
        if (y > 268) {
            doc.addPage();
            y = 20;
        }
        const abrev = abrevUnidadStock(it.unidadMedida);
        const cantUsar = pedido.estado === 'recibido' ? (it.cantidadRecibida ?? it.cantidadPedida) : it.cantidadPedida;
        const cantTxt = `${formatearCantidadStock(cantUsar, it.familiaMedicion, it.unidadMedida)} ${abrev}`;
        const sub = Math.round(cantUsar * (Number(it.costoUnitario) || 0) * 100) / 100;

        const nombreCorto = it.nombre.length > 44 ? it.nombre.slice(0, 43) + '…' : it.nombre;
        doc.text(`${idx + 1}. ${nombreCorto}`, 16, y);
        doc.text(String(it.sku || ''), 105, y);
        doc.text(cantTxt, 140, y);
        doc.text(sub > 0 ? formatearMonedaArs(sub) : '—', 194, y, { align: 'right' });

        doc.setDrawColor(226, 232, 240);
        doc.line(14, y + 2.5, 196, y + 2.5);
        y += 8;
    });

    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(4, 120, 87);
    const totalPdf = pedido.pagoInfo?.totalGeneral ?? pedido.totalFinal ?? pedido.totalEstimado;
    doc.text(`Total: ${formatearMonedaArs(totalPdf)} ARS`, 194, y, { align: 'right' });

    if (pedido.nota) {
        y += 10;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(15, 23, 42);
        doc.text('Notas / Indicaciones:', 14, y);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        const lineasNota = doc.splitTextToSize(pedido.nota, 180);
        doc.text(lineasNota, 14, y + 5);
    }

    const slugProv = pedido.proveedorNombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'proveedor';
    doc.save(`orden-${pedido.codigo.toLowerCase()}-${slugProv}.pdf`);
}

function despacharPedidoWhatsApp() {
    const pedido = registrarPedidoEnEspera('whatsapp');
    if (!pedido) return;

    const telLimpio = String(pedido.proveedorWhatsapp || '').replace(/[^\d]/g, '');
    const urlWa = telLimpio
        ? `https://wa.me/${telLimpio}?text=${encodeURIComponent(pedido.mensaje)}`
        : `https://wa.me/?text=${encodeURIComponent(pedido.mensaje)}`;

    window.open(urlWa, '_blank', 'noopener');
    cerrarModalPedidoProveedor();
    alert(`✅ Pedido ${pedido.codigo} registrado en estado "En Espera" (${pedido.items.length} ítems).\nCuando llegue la mercadería, recíbela desde "Recepción en Tránsito (F8)".`);
}

function despacharPedidoPdf() {
    const pedido = registrarPedidoEnEspera('pdf');
    if (!pedido) return;

    generarPdfOrdenCompra(pedido);
    cerrarModalPedidoProveedor();
    alert(`✅ Orden ${pedido.codigo} descargada en PDF y guardada en estado "En Espera".`);
}

function despacharPedidoSoloGuardar() {
    const pedido = registrarPedidoEnEspera('manual');
    if (!pedido) return;

    cerrarModalPedidoProveedor();
    alert(`⏳ Pedido ${pedido.codigo} guardado en estado "En Espera". Podrás recibirlo desde "Recepción en Tránsito (F8)".`);
}

/* ==========================================================================
   ETAPA 4: RECEPCIÓN EN TRÁNSITO (F8) + BUSCADOR, FILTROS, ORDEN Y PAGOS
   ========================================================================== */
function abrirModalRecepcionTransito(tabInicial = null) {
    const modal = document.getElementById('modal-recepcion-transito');
    if (!modal) return;

    const pedidos = obtenerPedidosStock();
    const hayEspera = pedidos.some(p => p.estado === 'en_espera');
    window.stockState.recTabActiva = tabInicial || (hayEspera ? 'en_espera' : 'recibido');
    window.stockState.recLimiteVisible = 25;

    document.querySelectorAll('.stk-rec-tab').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-rectab') === window.stockState.recTabActiva);
    });

    renderizarBandejaRecepcion();
    modal.classList.add('active');
}

function cerrarModalRecepcionTransito() {
    document.getElementById('modal-recepcion-transito')?.classList.remove('active');
}

function obtenerOrdenesFiltradasYOrdenadasRecepcion(listaBase) {
    const st = window.stockState;
    const q = (st.recBusqueda || '').trim().toLowerCase();
    const ahora = new Date();
    const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).getTime();

    const filtradas = listaBase.filter(ped => {
        if (st.recFiltroProv !== 'todos') {
            if ((ped.proveedorNombre || '').toLowerCase() !== st.recFiltroProv.toLowerCase()) return false;
        }

        if (st.recTabActiva === 'recibido' && st.recFiltroPago !== 'todos') {
            const tienePago = !!ped.pagoInfo;
            const deuda = tienePago ? (Number(ped.pagoInfo.deudaPendiente) || 0) : 0;
            if (st.recFiltroPago === 'saldado' && !(tienePago && deuda <= 0)) return false;
            if (st.recFiltroPago === 'con_deuda' && !(tienePago && deuda > 0)) return false;
            if (st.recFiltroPago === 'sin_pago' && tienePago) return false;
        }

        if (st.recFiltroPeriodo !== 'todos') {
            const fechaRef = new Date(ped.fechaRecepcion || ped.fechaCreacion).getTime();
            if (st.recFiltroPeriodo === 'hoy' && fechaRef < inicioHoy) return false;
            if (st.recFiltroPeriodo === '7d' && (ahora.getTime() - fechaRef) > 7 * 86400000) return false;
            if (st.recFiltroPeriodo === '30d' && (ahora.getTime() - fechaRef) > 30 * 86400000) return false;
            if (st.recFiltroPeriodo === 'anio' && new Date(fechaRef).getFullYear() !== ahora.getFullYear()) return false;
        }

        if (q) {
            const itemsTxt = (ped.items || []).map(it => `${it.nombre || ''} ${it.sku || ''}`).join(' ');
            const pagoTxt = ped.pagoInfo ? `${ped.pagoInfo.comprobante || ''} ${ped.pagoInfo.medioPago || ''} ${ped.pagoInfo.notas || ''}` : '';
            const corpus = `${ped.codigo || ''} ${ped.proveedorNombre || ''} ${ped.nota || ''} ${itemsTxt} ${pagoTxt}`.toLowerCase();
            if (!corpus.includes(q)) return false;
        }

        return true;
    });

    const montoOrden = (p) => Number(p.pagoInfo?.totalGeneral ?? p.totalFinal ?? p.totalEstimado) || 0;
    const deudaOrden = (p) => Number(p.pagoInfo?.deudaPendiente) || 0;
    const fechaOrden = (p) => new Date(p.fechaRecepcion || p.fechaCreacion).getTime() || 0;

    filtradas.sort((a, b) => {
        switch (st.recOrden) {
            case 'antiguos':
                return fechaOrden(a) - fechaOrden(b);
            case 'monto_desc':
                return montoOrden(b) - montoOrden(a);
            case 'monto_asc':
                return montoOrden(a) - montoOrden(b);
            case 'deuda_desc':
                return deudaOrden(b) - deudaOrden(a);
            case 'prov_asc':
                return String(a.proveedorNombre || '').localeCompare(String(b.proveedorNombre || ''), 'es', { sensitivity: 'base' });
            case 'recientes':
            default:
                return fechaOrden(b) - fechaOrden(a);
        }
    });

    return filtradas;
}

function renderizarBandejaRecepcion() {
    const st = window.stockState;
    const pedidos = obtenerPedidosStock();
    const enEspera = pedidos.filter(p => p.estado === 'en_espera');
    const recibidos = pedidos.filter(p => p.estado === 'recibido');

    const elCE = document.getElementById('rec-tab-count-espera');
    const elCR = document.getElementById('rec-tab-count-recibidos');
    if (elCE) elCE.textContent = enEspera.length;
    if (elCR) elCR.textContent = recibidos.length;

    const listaBase = st.recTabActiva === 'en_espera' ? enEspera : recibidos;

    const selPago = document.getElementById('rec-filter-pago');
    if (selPago) selPago.style.display = st.recTabActiva === 'recibido' ? '' : 'none';

    const btnLimpiarSaldados = document.getElementById('btn-rec-limpiar-saldados');
    const cantSaldados = recibidos.filter(p => p.pagoInfo && (Number(p.pagoInfo.deudaPendiente) || 0) <= 0).length;
    if (btnLimpiarSaldados) {
        btnLimpiarSaldados.style.display = (st.recTabActiva === 'recibido' && cantSaldados > 0) ? 'inline-flex' : 'none';
        btnLimpiarSaldados.textContent = `🧹 Limpiar saldados (${cantSaldados})`;
    }

    const selProv = document.getElementById('rec-filter-prov');
    if (selProv) {
        const provsUnicos = Array.from(new Set(listaBase.map(p => (p.proveedorNombre || '').trim()).filter(Boolean)))
            .sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

        let opts = `<option value="todos">Todos los proveedores (${provsUnicos.length})</option>`;
        provsUnicos.forEach(pr => {
            opts += `<option value="${escaparHtmlStock(pr)}">${escaparHtmlStock(pr)}</option>`;
        });
        selProv.innerHTML = opts;
        if (st.recFiltroProv !== 'todos' && provsUnicos.some(p => p.toLowerCase() === st.recFiltroProv.toLowerCase())) {
            selProv.value = st.recFiltroProv;
        } else {
            st.recFiltroProv = 'todos';
            selProv.value = 'todos';
        }
    }

    const hayFiltros = !!(st.recBusqueda.trim() || st.recFiltroProv !== 'todos' || (st.recTabActiva === 'recibido' && st.recFiltroPago !== 'todos') || st.recFiltroPeriodo !== 'todos' || st.recOrden !== 'recientes');
    const btnClear = document.getElementById('btn-rec-clear-filters');
    if (btnClear) btnClear.style.display = hayFiltros ? 'inline-flex' : 'none';

    const listaFiltrada = obtenerOrdenesFiltradasYOrdenadasRecepcion(listaBase);

    const elSummary = document.getElementById('rec-filter-summary');
    if (elSummary) {
        const deudaFiltrada = listaFiltrada.reduce((acc, p) => acc + (Number(p.pagoInfo?.deudaPendiente) || 0), 0);
        const txtDeuda = (st.recTabActiva === 'recibido' && deudaFiltrada > 0)
            ? ` • Deuda: ${formatearMonedaArs(deudaFiltrada)}`
            : '';
        elSummary.textContent = `${listaFiltrada.length} de ${listaBase.length} ${listaBase.length === 1 ? 'orden' : 'órdenes'}${txtDeuda}`;
    }

    const sidebar = document.getElementById('rec-orders-list');
    const detail = document.getElementById('rec-order-detail');
    if (!sidebar || !detail) return;

    if (listaFiltrada.length === 0) {
        st.recPedidoActivoId = null;
        sidebar.innerHTML = `<div style="text-align:center; color:#64748b; font-size:0.8rem; padding:1.5rem 0.5rem;">Sin coincidencias.</div>`;
        detail.innerHTML = `
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%; color:#64748b; padding:2rem; text-align:center; gap:0.4rem;">
                <div style="font-size:2.2rem;">${hayFiltros ? '🔍' : '🚚'}</div>
                <strong>${hayFiltros ? 'Ninguna orden coincide con los filtros' : (st.recTabActiva === 'en_espera' ? 'No tienes pedidos pendientes de recepción' : 'Todavía no recibiste pedidos')}</strong>
                <span style="font-size:0.8rem;">${hayFiltros ? 'Prueba limpiar la búsqueda o cambiar los filtros superiores.' : 'Genera una orden a un proveedor desde Control de Stock para verla aquí.'}</span>
            </div>
        `;
        return;
    }

    if (!listaFiltrada.some(p => p.id === st.recPedidoActivoId)) {
        st.recPedidoActivoId = listaFiltrada[0].id;
    }

    const visibles = listaFiltrada.slice(0, st.recLimiteVisible);
    const restantes = listaFiltrada.length - visibles.length;

    let cardsHtml = visibles.map(ped => {
        const fechaTxt = new Date(ped.fechaRecepcion || ped.fechaCreacion).toLocaleDateString('es-AR');
        let badgeHtml = `<span class="stk-rec-badge espera">⏳ En Espera</span>`;
        if (ped.estado === 'recibido') {
            if (!ped.pagoInfo) {
                badgeHtml = `<span class="stk-rec-badge sinpago">💳 Pago Pendiente</span>`;
            } else if (Number(ped.pagoInfo.deudaPendiente) > 0) {
                badgeHtml = `<span class="stk-rec-badge deuda">Saldo: ${formatearMonedaArs(ped.pagoInfo.deudaPendiente)}</span>`;
            } else {
                badgeHtml = `<span class="stk-rec-badge pagado">✅ Saldado</span>`;
            }
        }

        const totalMostrar = ped.pagoInfo?.totalGeneral ?? ped.totalFinal ?? ped.totalEstimado;
        return `
            <button type="button" class="stk-rec-order-card ${ped.id === st.recPedidoActivoId ? 'active' : ''}" data-ped-id="${escaparHtmlStock(ped.id)}">
                <div class="stk-rec-order-top">
                    <strong>${escaparHtmlStock(ped.codigo)}</strong>
                    ${badgeHtml}
                </div>
                <div class="stk-rec-order-prov">${escaparHtmlStock(ped.proveedorNombre)}</div>
                <div class="stk-rec-order-meta">${fechaTxt} • ${ped.items.length} ítems • ${formatearMonedaArs(totalMostrar)}</div>
            </button>
        `;
    }).join('');

    if (restantes > 0) {
        cardsHtml += `
            <button type="button" class="stk-rec-load-more" id="btn-rec-cargar-mas">
                ⬇️ Cargar más órdenes (quedan ${restantes})
            </button>
        `;
    }

    sidebar.innerHTML = cardsHtml;

    const pedidoSel = listaFiltrada.find(p => p.id === st.recPedidoActivoId);
    renderizarDetalleOrdenRecepcion(pedidoSel);
}

function renderizarDetalleOrdenRecepcion(pedido) {
    const detail = document.getElementById('rec-order-detail');
    if (!detail || !pedido) return;

    const esEspera = pedido.estado === 'en_espera';
    const tienePago = !!pedido.pagoInfo;
    const deudaActual = tienePago ? (Number(pedido.pagoInfo.deudaPendiente) || 0) : 0;
    const estaSaldado = !esEspera && tienePago && deudaActual <= 0;
    const tieneDeuda = !esEspera && tienePago && deudaActual > 0;

    const fechaTxt = new Date(pedido.fechaCreacion).toLocaleString('es-AR');
    const fechaRecTxt = pedido.fechaRecepcion ? new Date(pedido.fechaRecepcion).toLocaleString('es-AR') : '';

    const filasHtml = pedido.items.map((it, idx) => {
        const abrev = abrevUnidadStock(it.unidadMedida);
        const pedTxt = formatearCantidadStock(it.cantidadPedida, it.familiaMedicion, it.unidadMedida);
        const recVal = it.cantidadRecibida ?? it.cantidadPedida;
        const costoVal = Number(it.costoUnitario) || 0;
        const sub = Math.round(recVal * costoVal * 100) / 100;
        const stepCant = esFraccionableStock(it.familiaMedicion, it.unidadMedida) ? '0.001' : '1';

        return `
            <tr data-rec-idx="${idx}">
                <td>
                    <strong>${escaparHtmlStock(it.nombre)}</strong>
                    <div style="font-size:0.7rem; color:#64748b;">SKU: ${escaparHtmlStock(it.sku)}</div>
                </td>
                <td>${pedTxt} ${escaparHtmlStock(abrev)}</td>
                <td>
                    ${esEspera
                        ? `<input type="number" class="stk-ped-num-input rec-inp-cant" min="0" step="${stepCant}" value="${recVal}" style="width:88px;">`
                        : `<strong>${formatearCantidadStock(recVal, it.familiaMedicion, it.unidadMedida)} ${escaparHtmlStock(abrev)}</strong>`
                    }
                </td>
                <td>
                    ${esEspera
                        ? `<input type="number" class="stk-ped-num-input rec-inp-costo" min="0" step="0.01" value="${costoVal}" style="width:96px;">`
                        : `${formatearMonedaArs(costoVal)}`
                    }
                </td>
                <td style="text-align:right; font-weight:700;" class="rec-row-sub">${formatearMonedaArs(sub)}</td>
            </tr>
        `;
    }).join('');

    const subtotalInicial = Math.round(pedido.items.reduce((acc, it) => acc + ((it.cantidadRecibida ?? it.cantidadPedida) * (Number(it.costoUnitario) || 0)), 0) * 100) / 100;

    let bloquePagoHistorial = '';
    if (!esEspera && pedido.pagoInfo) {
        const pi = pedido.pagoInfo;
        bloquePagoHistorial = `
            <div class="stk-rec-paid-summary">
                <div>
                    <span>Mercadería + Envío</span>
                    <strong>${formatearMonedaArs(pi.subtotalMercaderia)} + ${formatearMonedaArs(pi.costoEnvio)}</strong>
                </div>
                <div>
                    <span>Entregado (${escaparHtmlStock(pi.medioPago)})</span>
                    <strong class="text-emerald">${formatearMonedaArs(pi.montoEntregado)}</strong>
                </div>
                <div>
                    <span>Deuda en Finanzas</span>
                    <strong class="${pi.deudaPendiente > 0 ? 'text-danger' : 'text-emerald'}">${formatearMonedaArs(pi.deudaPendiente)}</strong>
                </div>
            </div>
        `;
    }

    let botonesFooterHtml = '';
    if (esEspera) {
        botonesFooterHtml = `
            <button type="button" class="stk-row-btn btn-danger-outline" id="btn-rec-cancelar-orden">🗑️ Cancelar Orden</button>
            <button type="button" class="stk-btn stk-btn-primary" id="btn-rec-confirmar-stock">
                ✅ Recibir Mercadería y Pasar a Pago
            </button>
        `;
    } else if (!tienePago) {
        botonesFooterHtml = `
            <span class="stk-lock-deuda-note">🔒 Pago sin registrar — No eliminable</span>
            <button type="button" class="stk-btn stk-btn-primary" id="btn-rec-abrir-pago">
                💳 Registrar Pago y Envío
            </button>
        `;
    } else if (tieneDeuda) {
        botonesFooterHtml = `
            <span class="stk-lock-deuda-note" title="Cancela el saldo pendiente desde Finanzas para habilitar la eliminación">
                🔒 Con deuda pendiente (${formatearMonedaArs(deudaActual)}) — No eliminable
            </span>
        `;
    } else if (estaSaldado) {
        botonesFooterHtml = `
            <button type="button" class="stk-row-btn btn-danger-outline" id="btn-rec-eliminar-historial">
                🗑️ Eliminar del Historial
            </button>
        `;
    }

    detail.innerHTML = `
        <div class="stk-rec-detail-scroll">
            <div class="stk-rec-head-card">
                <div>
                    <h4>${escaparHtmlStock(pedido.codigo)} • ${escaparHtmlStock(pedido.proveedorNombre)}</h4>
                    <p>Creado: ${fechaTxt}${fechaRecTxt ? ` • Recibido: ${fechaRecTxt}` : ''}</p>
                </div>
                <button type="button" class="stk-row-btn" id="btn-rec-descargar-pdf">📄 Ver PDF</button>
            </div>

            ${bloquePagoHistorial}

            <div style="overflow-x:auto;">
                <table class="stk-rec-items-table">
                    <thead>
                        <tr>
                            <th>PRODUCTO</th>
                            <th>PEDIDO</th>
                            <th>RECIBIDO REAL</th>
                            <th>COSTO UNIT. ($)</th>
                            <th style="text-align:right;">SUBTOTAL</th>
                        </tr>
                    </thead>
                    <tbody id="rec-items-tbody">
                        ${filasHtml}
                    </tbody>
                </table>
            </div>

            ${esEspera ? `
                <label class="stk-check-inline" style="margin-top:0.25rem;">
                    <input type="checkbox" id="rec-chk-actualizar-costos" checked>
                    <span>Actualizar también el <strong>Precio de Costo</strong> en Inventario si cambió en la factura</span>
                </label>
            ` : ''}
        </div>

        <footer class="stk-rec-footer">
            <div class="stk-rec-total-wrap">
                <span>Subtotal mercadería recibida</span>
                <strong id="rec-subtotal-live">${formatearMonedaArs(subtotalInicial)} ARS</strong>
            </div>
            <div class="stk-rec-footer-btns">
                ${botonesFooterHtml}
            </div>
        </footer>
    `;

    document.getElementById('btn-rec-descargar-pdf')?.addEventListener('click', () => generarPdfOrdenCompra(pedido));

    if (esEspera) {
        document.getElementById('rec-items-tbody')?.addEventListener('input', () => {
            let suma = 0;
            document.querySelectorAll('#rec-items-tbody tr').forEach(tr => {
                const cant = Math.max(0, parseFloat(tr.querySelector('.rec-inp-cant')?.value) || 0);
                const costo = Math.max(0, parseFloat(tr.querySelector('.rec-inp-costo')?.value) || 0);
                const sub = Math.round(cant * costo * 100) / 100;
                suma += sub;
                const cell = tr.querySelector('.rec-row-sub');
                if (cell) cell.textContent = formatearMonedaArs(sub);
            });
            const elSub = document.getElementById('rec-subtotal-live');
            if (elSub) elSub.textContent = `${formatearMonedaArs(Math.round(suma * 100) / 100)} ARS`;
        });

        document.getElementById('btn-rec-cancelar-orden')?.addEventListener('click', () => {
            if (!confirm(`¿Cancelar y eliminar la orden ${pedido.codigo} en espera?`)) return;
            const restantes = obtenerPedidosStock().filter(p => p.id !== pedido.id);
            guardarPedidosStock(restantes);
            renderizarBandejaRecepcion();
        });

        document.getElementById('btn-rec-confirmar-stock')?.addEventListener('click', () => {
            confirmarRecepcionMercaderia(pedido.id);
        });
    } else if (!tienePago) {
        document.getElementById('btn-rec-abrir-pago')?.addEventListener('click', () => {
            abrirModalPagoPedido(pedido.id);
        });
    } else if (estaSaldado) {
        document.getElementById('btn-rec-eliminar-historial')?.addEventListener('click', () => {
            if (!confirm(`¿Eliminar la orden saldada ${pedido.codigo} (${pedido.proveedorNombre}) del historial?\n\nEl stock de tus productos no se verá afectado.`)) return;
            const restantes = obtenerPedidosStock().filter(p => p.id !== pedido.id);
            guardarPedidosStock(restantes);
            window.stockState.recPedidoActivoId = null;
            renderizarBandejaRecepcion();
        });
    }
}

function confirmarRecepcionMercaderia(pedidoId) {
    const pedidos = obtenerPedidosStock();
    const pedido = pedidos.find(p => p.id === pedidoId);
    if (!pedido || pedido.estado !== 'en_espera') return;

    const actualizarCostos = document.getElementById('rec-chk-actualizar-costos')?.checked !== false;
    const filas = Array.from(document.querySelectorAll('#rec-items-tbody tr'));
    const productos = obtenerProductosStock();

    let subtotalFinal = 0;

    filas.forEach(tr => {
        const idx = parseInt(tr.getAttribute('data-rec-idx'), 10);
        const item = pedido.items[idx];
        if (!item) return;

        const cantRec = Math.round(Math.max(0, parseFloat(tr.querySelector('.rec-inp-cant')?.value) || 0) * 1000) / 1000;
        const costoReal = Math.max(0, parseFloat(tr.querySelector('.rec-inp-costo')?.value) || 0);

        item.cantidadRecibida = cantRec;
        item.costoUnitario = costoReal;
        subtotalFinal += cantRec * costoReal;

        const prod = productos.find(p => String(p.id) === String(item.prodId));
        if (prod && cantRec > 0) {
            const vIdxReal = resolverIndiceVarianteStock(prod, item);
            if (vIdxReal !== -1 && Array.isArray(prod.variantesDetalle) && prod.variantesDetalle[vIdxReal]) {
                const actualVar = Number(prod.variantesDetalle[vIdxReal].stock) || 0;
                prod.variantesDetalle[vIdxReal].stock = Math.round((actualVar + cantRec) * 1000) / 1000;
                if (actualizarCostos && costoReal > 0) {
                    prod.variantesDetalle[vIdxReal].precioCosto = costoReal;
                }
                prod.stock = Math.round(prod.variantesDetalle.reduce((acc, v) => acc + (Number(v.stock) || 0), 0) * 1000) / 1000;
            } else {
                const actual = Number(prod.stock) || 0;
                prod.stock = Math.round((actual + cantRec) * 1000) / 1000;
                if (actualizarCostos && costoReal > 0) {
                    prod.precioCosto = costoReal;
                }
            }
            prod.actualizadoEn = new Date().toISOString();
        }
    });

    pedido.estado = 'recibido';
    pedido.fechaRecepcion = new Date().toISOString();
    pedido.totalFinal = Math.round(subtotalFinal * 100) / 100;

    // Dispara sync-privada.js -> sincroniza variantesDetalle[], stock total y pedido recibido a Firestore
    guardarProductosStock();
    guardarPedidosStock(pedidos);
    renderizarTodoControlStock();
    cerrarModalRecepcionTransito();

    abrirModalPagoPedido(pedido.id);
}

/* ==========================================================================
   VENTANA DE PAGO (SUBTOTAL AUTO/MANUAL, PAGO ÚNICO / DIVIDIDO, ENVÍO Y DEUDA)
   ========================================================================== */
function obtenerTurnoActivoStock() {
    try {
        const turnos = JSON.parse(localStorage.getItem('cat_alogo_pos_turnos_v1') || '[]');
        if (!Array.isArray(turnos)) return null;
        return turnos.find(t => t && (t.estado === 'abierto' || t.estado === 'abierta' || t.abierto === true)) || null;
    } catch {
        return null;
    }
}

function renderizarBannerCajaCerradaPagoStock() {
    const form = document.getElementById('form-pago-pedido');
    if (!form) return;
    document.getElementById('stk-pago-caja-banner')?.remove();

    if (obtenerTurnoActivoStock()) return;

    const banner = document.createElement('div');
    banner.id = 'stk-pago-caja-banner';
    banner.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; padding:10px 12px; margin-bottom:12px; background:#fef2f2; border:1px solid #fca5a5; border-radius:10px; color:#991b1b; font-size:0.77rem; line-height:1.35;';
    banner.innerHTML = `
        <span style="flex:1; min-width:210px;">
            🔒 <strong>Caja cerrada:</strong> podés usar <em>Dejar pendiente</em> (o registrar deuda con $0 entregado), pero para pagar dinero ahora debés abrir un turno en el POS.
        </span>
        <button type="button" id="btn-stk-pago-abrir-caja" class="stk-btn stk-btn-primary" style="padding:6px 12px; font-size:0.75rem;">
            🔓 Ir a Abrir Caja
        </button>
    `;
    form.prepend(banner);

    banner.querySelector('#btn-stk-pago-abrir-caja')?.addEventListener('click', () => {
        cerrarModalPagoPedido();
        cerrarModalRecepcionTransito();
        document.querySelector('.nav-link[data-vista="pos"]')?.click();
    });
}

function abrirModalPagoPedido(pedidoId) {
    const pedido = obtenerPedidosStock().find(p => p.id === pedidoId);
    if (!pedido) return;

    window.stockState.pagoPedidoId = pedido.id;
    const subtotalCalculado = Math.round((Number(pedido.totalFinal ?? pedido.totalEstimado) || 0) * 100) / 100;
    window.stockState.pagoSubtotalCalculado = subtotalCalculado;

    document.getElementById('modal-pago-sub').textContent = `${pedido.codigo} • ${pedido.proveedorNombre}`;

    const inpSub = document.getElementById('pago-subtotal-input');
    if (inpSub) inpSub.value = subtotalCalculado;

    const aliasBox = document.getElementById('pago-alias-box');
    const aliasVal = document.getElementById('pago-alias-val');
    if (aliasBox && aliasVal) {
        if (pedido.proveedorAlias) {
            aliasVal.textContent = pedido.proveedorAlias;
            aliasBox.style.display = 'flex';
        } else {
            aliasBox.style.display = 'none';
        }
    }

    document.getElementById('pago-costo-envio').value = '0';
    document.getElementById('pago-comprobante').value = '';
    document.getElementById('pago-notas').value = '';
    document.getElementById('pago-medio').value = 'Efectivo';

    const radioUnico = document.querySelector('input[name="pago-modalidad"][value="unico"]');
    if (radioUnico) radioUnico.checked = true;
    document.getElementById('lbl-modo-unico')?.classList.add('active');
    document.getElementById('lbl-modo-dividido')?.classList.remove('active');

    const inpEntregado = document.getElementById('pago-monto-entregado');
    inpEntregado.value = subtotalCalculado;
    inpEntregado.readOnly = true;

    renderizarBannerCajaCerradaPagoStock();
    recalcularResumenPagoPedido();
    document.getElementById('modal-pago-pedido')?.classList.add('active');

    if (subtotalCalculado <= 0 && inpSub) {
        setTimeout(() => { inpSub.focus(); inpSub.select(); }, 80);
    }
}

function cerrarModalPagoPedido() {
    document.getElementById('modal-pago-pedido')?.classList.remove('active');
    window.stockState.pagoPedidoId = null;
}

function recalcularResumenPagoPedido() {
    const pedido = obtenerPedidosStock().find(p => p.id === window.stockState.pagoPedidoId);
    if (!pedido) return;

    const subtotalCalculado = Number(window.stockState.pagoSubtotalCalculado ?? pedido.totalFinal ?? pedido.totalEstimado) || 0;
    const inpSub = document.getElementById('pago-subtotal-input');
    const subtotal = Math.round(Math.max(0, parseFloat(inpSub?.value) || 0) * 100) / 100;
    const envio = Math.round(Math.max(0, parseFloat(document.getElementById('pago-costo-envio')?.value) || 0) * 100) / 100;
    const totalGeneral = Math.round((subtotal + envio) * 100) / 100;

    const diff = Math.round((subtotal - subtotalCalculado) * 100) / 100;
    const elHintSub = document.getElementById('pago-subtotal-hint');
    const btnRestaurar = document.getElementById('btn-pago-restaurar-sub');
    if (elHintSub) {
        if (subtotalCalculado <= 0) {
            elHintSub.textContent = subtotal > 0
                ? 'Monto manual de factura aplicado'
                : 'Sin costos en catálogo — ingresa el monto real de factura';
            elHintSub.style.color = subtotal > 0 ? '#047857' : '#b45309';
        } else if (Math.abs(diff) >= 0.01) {
            const signo = diff > 0 ? '+' : '-';
            elHintSub.textContent = `Catálogo: ${formatearMonedaArs(subtotalCalculado)} • Dif: ${signo}${formatearMonedaArs(Math.abs(diff))}`;
            elHintSub.style.color = '#b45309';
        } else {
            elHintSub.textContent = `Calculado por catálogo: ${formatearMonedaArs(subtotalCalculado)} ARS`;
            elHintSub.style.color = '#64748b';
        }
    }
    if (btnRestaurar) {
        btnRestaurar.style.display = (subtotalCalculado > 0 && Math.abs(diff) >= 0.01) ? 'inline-flex' : 'none';
    }

    const modalidad = document.querySelector('input[name="pago-modalidad"]:checked')?.value || 'unico';
    const inpEntregado = document.getElementById('pago-monto-entregado');

    if (modalidad === 'unico') {
        inpEntregado.value = totalGeneral;
        inpEntregado.readOnly = true;
    } else {
        inpEntregado.readOnly = false;
    }

    const entregado = Math.min(totalGeneral, Math.max(0, parseFloat(inpEntregado.value) || 0));
    const deuda = Math.round(Math.max(0, totalGeneral - entregado) * 100) / 100;

    document.getElementById('pago-total-general').textContent = `${formatearMonedaArs(totalGeneral)} ARS`;
    document.getElementById('pago-deuda-val').textContent = `${formatearMonedaArs(deuda)} ARS`;

    const boxDeuda = document.getElementById('pago-deuda-box');
    const lblHint = document.getElementById('pago-deuda-hint');
    if (boxDeuda) boxDeuda.classList.toggle('has-deuda', deuda > 0);
    if (lblHint) {
        lblHint.textContent = deuda > 0
            ? 'Este saldo quedará guardado en Cuentas por Pagar para cancelarlo desde Finanzas.'
            : 'Sin saldo pendiente. El pedido quedará marcado como saldado.';
    }
}

function guardarPagoPedidoFormulario(e) {
    e.preventDefault();

    const pedidos = obtenerPedidosStock();
    const pedido = pedidos.find(p => p.id === window.stockState.pagoPedidoId);
    if (!pedido) return;

    const subtotalCalculado = Number(window.stockState.pagoSubtotalCalculado ?? pedido.totalFinal ?? pedido.totalEstimado) || 0;
    const subtotal = Math.round(Math.max(0, parseFloat(document.getElementById('pago-subtotal-input')?.value) || 0) * 100) / 100;
    const costoEnvio = Math.round(Math.max(0, parseFloat(document.getElementById('pago-costo-envio')?.value) || 0) * 100) / 100;
    const totalGeneral = Math.round((subtotal + costoEnvio) * 100) / 100;

    if (totalGeneral <= 0) {
        alert('Ingresa el costo real de la mercadería o del envío antes de confirmar el pago.');
        document.getElementById('pago-subtotal-input')?.focus();
        return;
    }

    const modalidad = document.querySelector('input[name="pago-modalidad"]:checked')?.value || 'unico';
    const montoEntregado = modalidad === 'unico'
        ? totalGeneral
        : Math.min(totalGeneral, Math.max(0, parseFloat(document.getElementById('pago-monto-entregado')?.value) || 0));

    const turnoActivo = obtenerTurnoActivoStock();
    if (montoEntregado > 0 && !turnoActivo) {
        const irAPos = confirm(
            `🔒 Caja cerrada.\n\n` +
            `Para registrar un pago de ${formatearMonedaArs(montoEntregado)} ARS a ${pedido.proveedorNombre} primero debés abrir un turno en Punto de Venta (POS).\n\n` +
            `Si solo querés dejar la factura como deuda sin entregar dinero ahora, tocá "Dejar pendiente" o elegí "Pago Dividido / Parcial" con $0 entregado.\n\n` +
            `¿Querés ir a Punto de Venta ahora para abrir caja?`
        );
        if (irAPos) {
            cerrarModalPagoPedido();
            cerrarModalRecepcionTransito();
            document.querySelector('.nav-link[data-vista="pos"]')?.click();
        }
        return;
    }

    const deudaPendiente = Math.round(Math.max(0, totalGeneral - montoEntregado) * 100) / 100;
    const medioPago = document.getElementById('pago-medio')?.value || 'Efectivo';
    const comprobante = document.getElementById('pago-comprobante')?.value.trim() || '';
    const notas = document.getElementById('pago-notas')?.value.trim() || '';
    const fechaIso = new Date().toISOString();

    const registroFinanzas = {
        id: 'cxp-' + Date.now(),
        pedidoId: pedido.id,
        codigoOrden: pedido.codigo,
        fecha: fechaIso,
        turnoId: turnoActivo?.id || null,
        turnoNumero: turnoActivo?.numero || null,
        operador: turnoActivo?.operador || '',
        proveedorId: pedido.proveedorId || null,
        proveedorNombre: pedido.proveedorNombre,
        proveedorAlias: pedido.proveedorAlias || '',
        costoMercaderia: subtotal,
        subtotalMercaderia: subtotal,
        subtotalCalculadoCatalogo: subtotalCalculado,
        costoEnvio,
        totalGeneral,
        modalidadPago: modalidad,
        montoEntregado,
        deudaPendiente,
        medioPago,
        comprobante,
        notas,
        estado: deudaPendiente > 0 ? 'pendiente' : 'pagado',
        pagos: montoEntregado > 0
            ? [{
                id: 'pg-' + Date.now(),
                fecha: fechaIso,
                monto: montoEntregado,
                medio: medioPago,
                turnoId: turnoActivo?.id || null,
                turnoNumero: turnoActivo?.numero || null,
                nota: 'Pago en recepción de mercadería'
            }]
            : []
    };

    const cuentas = obtenerCuentasPagarStock();
    cuentas.unshift(registroFinanzas);
    guardarCuentasPagarStock(cuentas);

    pedido.totalFinal = subtotal;
    pedido.pagoInfo = {
        cuentaPagarId: registroFinanzas.id,
        turnoId: turnoActivo?.id || null,
        turnoNumero: turnoActivo?.numero || null,
        subtotalMercaderia: subtotal,
        subtotalCalculadoCatalogo: subtotalCalculado,
        costoEnvio,
        totalGeneral,
        modalidadPago: modalidad,
        montoEntregado,
        deudaPendiente,
        medioPago,
        comprobante,
        notas,
        fechaPago: fechaIso
    };
    guardarPedidosStock(pedidos);

    cerrarModalPagoPedido();

    const modalRec = document.getElementById('modal-recepcion-transito');
    if (modalRec && modalRec.classList.contains('active')) {
        renderizarBandejaRecepcion();
    }

    const msgDeuda = deudaPendiente > 0
        ? `\n📌 Saldo pendiente de ${formatearMonedaArs(deudaPendiente)} ARS registrado para Finanzas.`
        : '\n✅ Orden saldada en su totalidad.';

    alert(`✅ Stock actualizado y pago registrado por ${formatearMonedaArs(totalGeneral)} ARS para ${pedido.codigo} (${pedido.proveedorNombre}).${msgDeuda}`);
}

/* ==========================================================================
   FILTROS DUALES, AUDITORÍA, EN TRÁNSITO Y TABLA OPERATIVA ORDENABLE
   ========================================================================== */
function obtenerMapaEnTransitoStock() {
    const mapa = new Map();
    const enEspera = obtenerPedidosStock().filter(p => p && p.estado === 'en_espera');
    enEspera.forEach(ped => {
        (ped.items || []).forEach(it => {
            const pid = String(it.prodId || '');
            if (!pid) return;
            if (!mapa.has(pid)) mapa.set(pid, { codigos: new Set(), cantidad: 0 });
            const entry = mapa.get(pid);
            if (ped.codigo) entry.codigos.add(ped.codigo);
            entry.cantidad = Math.round((entry.cantidad + (Number(it.cantidadPedida) || 0)) * 1000) / 1000;
        });
    });
    return mapa;
}

function aplicarModoCategoriasStock() {
    const esDrop = window.stockState.catMode !== 'chips';
    const dropWrap = document.getElementById('stk-cats-dropdown-wrap');
    const chipsRow = document.getElementById('stock-filter-chips');
    if (dropWrap) dropWrap.style.display = esDrop ? 'block' : 'none';
    if (chipsRow) chipsRow.style.display = esDrop ? 'none' : 'flex';
    document.getElementById('btn-stk-cat-mode-dropdown')?.classList.toggle('active', esDrop);
    document.getElementById('btn-stk-cat-mode-chips')?.classList.toggle('active', !esDrop);
}

function renderizarDesplegableCategoriasStock() {
    const listEl = document.getElementById('stk-cat-dropdown-list');
    const lblBtn = document.getElementById('stk-cat-dropdown-label');
    if (!listEl) return;

    const productos = obtenerProductosStock();
    const mapa = {};
    productos.forEach(p => {
        const cat = (p.categoria || 'General').trim() || 'General';
        mapa[cat] = (mapa[cat] || 0) + 1;
    });
    const cats = Object.keys(mapa).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
    const activa = window.stockState.categoriaActiva || 'todos';
    const q = (window.stockState.catDropdownSearch || '').trim().toLowerCase();

    if (lblBtn) {
        if (activa === 'todos') {
            lblBtn.textContent = `📂 Todas las categorías (${productos.length})`;
        } else {
            const match = cats.find(c => c.toLowerCase() === activa);
            lblBtn.textContent = match ? `📂 ${match} (${mapa[match]})` : '📂 Todas las categorías';
        }
    }

    let html = '';
    if (!q || 'todos'.includes(q) || 'todas'.includes(q)) {
        html += `
            <button type="button" class="stk-cat-dropdown-item ${activa === 'todos' ? 'active' : ''}" data-stkcat="todos">
                <span>Todas las categorías</span>
                <span>${productos.length}</span>
            </button>
        `;
    }
    cats.filter(c => !q || c.toLowerCase().includes(q)).forEach(cat => {
        const key = cat.toLowerCase();
        html += `
            <button type="button" class="stk-cat-dropdown-item ${activa === key ? 'active' : ''}" data-stkcat="${escaparHtmlStock(key)}">
                <span>${escaparHtmlStock(cat)}</span>
                <span>${mapa[cat]}</span>
            </button>
        `;
    });

    listEl.innerHTML = html || `<div style="padding:0.65rem; text-align:center; font-size:0.75rem; color:#64748b;">Sin categorías con ese nombre</div>`;
}

function renderizarFiltrosControlStock() {
    aplicarModoCategoriasStock();
    renderizarDesplegableCategoriasStock();

    const productos = obtenerProductosStock();
    const transitoMap = obtenerMapaEnTransitoStock();

    // 1. Selector de Proveedor
    const selProv = document.getElementById('stock-filter-prov');
    if (selProv) {
        const provMap = new Map();
        let sinProvCnt = 0;
        productos.forEach(p => {
            const raw = (p.proveedor || '').trim();
            if (!raw || raw.toLowerCase() === 'sin proveedor') {
                sinProvCnt++;
            } else {
                const k = raw.toLowerCase();
                if (!provMap.has(k)) provMap.set(k, { nombre: raw, count: 0 });
                provMap.get(k).count++;
            }
        });
        const provsOrd = Array.from(provMap.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
        let opts = `<option value="todos">🏪 Todos los proveedores (${productos.length})</option>`;
        provsOrd.forEach(pr => {
            opts += `<option value="${escaparHtmlStock(pr.nombre.toLowerCase())}">${escaparHtmlStock(pr.nombre)} (${pr.count})</option>`;
        });
        if (sinProvCnt > 0) {
            opts += `<option value="__sin_prov__">⚠️ Sin proveedor (${sinProvCnt})</option>`;
        }
        selProv.innerHTML = opts;
        if (Array.from(selProv.options).some(o => o.value === window.stockState.proveedorFiltro)) {
            selProv.value = window.stockState.proveedorFiltro;
        } else {
            window.stockState.proveedorFiltro = 'todos';
            selProv.value = 'todos';
        }
    }

    // 2. Chips completos de Categorías (modo Botones)
    const cont = document.getElementById('stock-filter-chips');
    if (cont) {
        const categoriasMap = {};
        productos.forEach(p => {
            const cat = (p.categoria || 'General').trim() || 'General';
            categoriasMap[cat] = (categoriasMap[cat] || 0) + 1;
        });
        const categorias = Object.keys(categoriasMap).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
        const activa = window.stockState.categoriaActiva || 'todos';

        let html = `
            <button type="button" class="stk-chip ${activa === 'todos' ? 'active' : ''}" data-stkcat="todos">
                Todos (${productos.length})
            </button>
        `;
        categorias.forEach(cat => {
            const key = cat.toLowerCase();
            html += `
                <button type="button" class="stk-chip ${activa === key ? 'active' : ''}" data-stkcat="${escaparHtmlStock(key)}">
                    ${escaparHtmlStock(cat)} (${categoriasMap[cat]})
                </button>
            `;
        });
        cont.innerHTML = html;
    }

    // 3. Contadores de Auditoría Rápida
    let cAgot = 0, cCrit = 0, cPrev = 0, cSinProv = 0, cSinCosto = 0, cVars = 0, cTrans = 0;
    productos.forEach(p => {
        const est = evaluarEstadoProductoStock(p);
        const s = Number(p.stock) || 0;
        if (s <= 0 || est.agotadas > 0) cAgot++;
        if (est.critico) cCrit++;
        if (est.nivel === 'warning') cPrev++;
        const pr = (p.proveedor || '').trim().toLowerCase();
        if (!pr || pr === 'sin proveedor') cSinProv++;
        if ((Number(p.precioCosto) || 0) <= 0) cSinCosto++;
        if (Array.isArray(p.variantesDetalle) && p.variantesDetalle.length > 0) cVars++;
        if (transitoMap.has(String(p.id))) cTrans++;
    });

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
    setTxt('stk-acnt-todos', productos.length);
    setTxt('stk-acnt-agotados', cAgot);
    setTxt('stk-acnt-criticos', cCrit);
    setTxt('stk-acnt-preventivos', cPrev);
    setTxt('stk-acnt-sinprov', cSinProv);
    setTxt('stk-acnt-sincosto', cSinCosto);
    setTxt('stk-acnt-variantes', cVars);
    setTxt('stk-acnt-transito', cTrans);

    document.querySelectorAll('#stock-audit-filters .stk-audit-chip').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-audit') === window.stockState.auditoriaFiltro);
    });
}

function renderizarTablaControlStock() {
    const tbody = document.getElementById('stock-table-tbody');
    const badgeCount = document.getElementById('stock-table-count-badge');
    const infoPag = document.getElementById('stock-pagination-info');
    if (!tbody) return;

    const productos = obtenerProductosStock();
    const catActiva = window.stockState.categoriaActiva || 'todos';
    const provFiltro = window.stockState.proveedorFiltro || 'todos';
    const auditFiltro = window.stockState.auditoriaFiltro || 'todos';
    const q = (window.stockState.busqueda || '').trim().toLowerCase();
    const transitoMap = obtenerMapaEnTransitoStock();

    const estadoCache = new Map();
    const getEstado = (p) => {
        let est = estadoCache.get(p);
        if (!est) {
            est = evaluarEstadoProductoStock(p);
            estadoCache.set(p, est);
        }
        return est;
    };

    const getVentaProd = (p) => {
        const pNorm = Number(p.precioNormal) || 0;
        const pOf = Number(p.precioOferta) || 0;
        return (pOf > 0 && pOf < pNorm) ? pOf : pNorm;
    };

    const getMargenProd = (p) => {
        const costo = Number(p.precioCosto) || 0;
        const venta = getVentaProd(p);
        if (costo <= 0 || venta <= 0) return -9999;
        return ((venta - costo) / venta) * 100;
    };

    const filtrados = productos.filter(p => {
        if (catActiva !== 'todos') {
            if (((p.categoria || 'General').trim() || 'General').toLowerCase() !== catActiva) return false;
        }

        if (provFiltro !== 'todos') {
            const pr = (p.proveedor || '').trim().toLowerCase();
            if (provFiltro === '__sin_prov__') {
                if (pr && pr !== 'sin proveedor') return false;
            } else if (pr !== provFiltro) {
                return false;
            }
        }

        const est = getEstado(p);
        if (auditFiltro === 'agotados' && !((Number(p.stock) || 0) <= 0 || est.agotadas > 0)) return false;
        if (auditFiltro === 'criticos' && !est.critico) return false;
        if (auditFiltro === 'preventivos' && est.nivel !== 'warning') return false;
        if (auditFiltro === 'sin_prov') {
            const pr = (p.proveedor || '').trim().toLowerCase();
            if (pr && pr !== 'sin proveedor') return false;
        }
        if (auditFiltro === 'sin_costo' && (Number(p.precioCosto) || 0) > 0) return false;
        if (auditFiltro === 'variantes' && !(Array.isArray(p.variantesDetalle) && p.variantesDetalle.length > 0)) return false;
        if (auditFiltro === 'transito' && !transitoMap.has(String(p.id))) return false;

        if (q) {
            const varTxt = Array.isArray(p.variantesDetalle)
                ? p.variantesDetalle.map(v => `${v.nombre || ''} ${v.sku || ''}`).join(' ')
                : '';
            const texto = `${p.nombre || ''} ${p.sku || ''} ${p.categoria || ''} ${p.proveedor || ''} ${varTxt}`.toLowerCase();
            if (!texto.includes(q)) return false;
        }
        return true;
    });

    // Actualizar indicadores visuales de orden en encabezados
    document.querySelectorAll('.stock-table thead th.stk-sortable').forEach(th => {
        const col = th.getAttribute('data-sort');
        const active = col === window.stockState.sortCol && !!window.stockState.sortDir;
        th.classList.toggle('is-sorted', active);
        const ind = th.querySelector('.stk-sort-ind');
        if (ind) {
            ind.textContent = active ? (window.stockState.sortDir === 'asc' ? '▲' : '▼') : '⇅';
        }
    });

    const sortCol = window.stockState.sortCol;
    const sortDir = window.stockState.sortDir;
    const mult = sortDir === 'desc' ? -1 : 1;

    filtrados.sort((a, b) => {
        if (sortCol && sortDir) {
            let cmp = 0;
            switch (sortCol) {
                case 'nombre':
                    cmp = String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base' });
                    break;
                case 'sku':
                    cmp = String(a.sku || '').localeCompare(String(b.sku || ''), 'es', { numeric: true, sensitivity: 'base' });
                    break;
                case 'categoria':
                    cmp = String(a.categoria || 'General').localeCompare(String(b.categoria || 'General'), 'es', { sensitivity: 'base' });
                    break;
                case 'costo':
                    cmp = (Number(a.precioCosto) || 0) - (Number(b.precioCosto) || 0);
                    break;
                case 'venta':
                    cmp = getVentaProd(a) - getVentaProd(b);
                    break;
                case 'margen':
                    cmp = getMargenProd(a) - getMargenProd(b);
                    break;
                case 'stock':
                    cmp = (Number(a.stock) || 0) - (Number(b.stock) || 0);
                    break;
                case 'proveedor':
                    cmp = String(a.proveedor || 'Sin proveedor').localeCompare(String(b.proveedor || 'Sin proveedor'), 'es', { sensitivity: 'base' });
                    break;
            }
            if (cmp !== 0) return cmp * mult;
        } else {
            const critA = getEstado(a).critico ? 0 : 1;
            const critB = getEstado(b).critico ? 0 : 1;
            if (critA !== critB) return critA - critB;
        }
        return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base' });
    });

    const total = filtrados.length;
    const porPag = window.stockState.porPagina;
    const totalPags = Math.max(1, Math.ceil(total / porPag));
    if (window.stockState.paginaActual > totalPags) window.stockState.paginaActual = totalPags;

    const inicio = (window.stockState.paginaActual - 1) * porPag;
    const paginaItems = filtrados.slice(inicio, inicio + porPag);

    if (badgeCount) badgeCount.textContent = `${total} ${total === 1 ? 'ítem mostrado' : 'ítems mostrados'}`;
    if (infoPag) {
        const desde = total === 0 ? 0 : inicio + 1;
        const hasta = Math.min(total, inicio + paginaItems.length);
        infoPag.textContent = `Mostrando ${desde}-${hasta} de ${total} registros • Bóveda Local sincronizada`;
    }

    if (paginaItems.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" style="text-align:center; padding:2.2rem; color:#64748b;">
                    No se encontraron productos con los filtros actuales.
                </td>
            </tr>
        `;
        renderizarPaginacionStock(1, 1);
        return;
    }

    const filasHtml = [];

    paginaItems.forEach(p => {
        const tieneVariantes = Array.isArray(p.variantesDetalle) && p.variantesDetalle.length > 0;
        const expandido = window.stockState.expandidos.has(String(p.id));

        const abrev = abrevUnidadStock(p.unidadMedida);
        const umbral = obtenerUmbralProducto(p);
        const estado = getEstado(p);
        const stockTxt = formatearCantidadStock(p.stock, p.familiaMedicion, p.unidadMedida);
        const umbralTxt = formatearCantidadStock(umbral, p.familiaMedicion, p.unidadMedida);

        const costo = Number(p.precioCosto) || 0;
        const tieneOferta = Number(p.precioOferta) > 0 && Number(p.precioOferta) < Number(p.precioNormal);
        const venta = tieneOferta ? Number(p.precioOferta) : (Number(p.precioNormal) || 0);
        const margenPct = (costo > 0 && venta > 0) ? (((venta - costo) / venta) * 100).toFixed(1) : null;
        const margenClass = margenPct === null ? 'none' : (Number(margenPct) < 20 ? 'low' : '');

        const maxRef = Math.max(umbral * 2, Number(p.stock) || 1, 1);
        const pctBar = Math.min(100, Math.max(Number(p.stock) > 0 ? 6 : 0, Math.round(((Number(p.stock) || 0) / maxRef) * 100)));
        const fallbackImg = window.CAT_PLACEHOLDER_PRODUCTO_SVG || '../img/producto.png';
        const rawFoto = (p.imagenes && p.imagenes[0]) ? String(p.imagenes[0]).trim() : '';
        const foto = (rawFoto && !rawFoto.includes('producto.png')) ? rawFoto : fallbackImg;

        const infoTransito = transitoMap.get(String(p.id));
        const transitoHtml = infoTransito
            ? `<button type="button" class="stk-transito-pill" title="Este producto ya está pedido en ${Array.from(infoTransito.codigos).join(', ')} (clic para abrir Recepción F8)">🚚 En camino (${Array.from(infoTransito.codigos)[0]})</button>`
            : '';
        const tieneUmbralProp = p.umbralCritico !== null && p.umbralCritico !== undefined && p.umbralCritico !== '';

        filasHtml.push(`
            <tr class="stk-main-row st-${estado.nivel} ${expandido ? 'is-expanded' : ''}" data-prod-id="${p.id}">
                <td>
                    <div class="stk-prod-cell">
                        ${tieneVariantes
                            ? `<button type="button" class="stk-expand-btn ${expandido ? 'open' : ''}" data-expand-id="${p.id}" title="Ver variantes">▶</button>`
                            : `<span class="stk-expand-spacer"></span>`
                        }
                        <img src="${foto}" alt="${escaparHtmlStock(p.nombre)}" class="stk-prod-thumb" loading="lazy" decoding="async">
                        <div>
                            <div class="stk-prod-name-row">
                                <strong>${escaparHtmlStock(p.nombre)}</strong>
                                ${estado.tag ? `<span class="stk-tag-status ${estado.claseTag}">${estado.tag}</span>` : ''}
                                ${transitoHtml}
                            </div>
                            <div class="stk-prod-sub">
                                ${tieneVariantes
                                    ? `${p.variantesDetalle.length} variantes configuradas`
                                    : `${escaparHtmlStock(p.unidadMedida || 'Unidad')}`
                                }
                            </div>
                        </div>
                    </div>
                </td>
                <td><span class="stk-sku-code">${escaparHtmlStock(p.sku)}</span></td>
                <td><span class="stk-cat-pill">${escaparHtmlStock(p.categoria || 'General')}</span></td>
                <td>${costo > 0 ? formatearMonedaArs(costo) : '<span style="color:#94a3b8;">—</span>'}</td>
                <td><strong>${formatearMonedaArs(venta)}</strong><span class="stk-price-unit">/ ${escaparHtmlStock(abrev)}</span></td>
                <td><span class="stk-margin-pill ${margenClass}">${margenPct !== null ? `${margenPct}%` : 'Sin costo'}</span></td>
                <td>
                    <div class="stk-level-wrap">
                        <div class="stk-level-labels">
                            <span class="stk-level-val ${estado.nivel}">${stockTxt} ${escaparHtmlStock(abrev)}</span>
                            <button type="button" class="stk-min-edit-btn ${tieneUmbralProp ? 'is-custom' : ''}" data-id="${p.id}" title="Clic para editar umbral mínimo individual (actual: ${tieneUmbralProp ? 'personalizado' : 'global'})">
                                Mín: ${umbralTxt} ${escaparHtmlStock(abrev)} ✎
                            </button>
                        </div>
                        <div class="stk-bar-track">
                            <div class="stk-bar-fill ${estado.nivel}" style="width: ${pctBar}%;"></div>
                        </div>
                    </div>
                </td>
                <td>${escaparHtmlStock(p.proveedor || 'Sin proveedor')}</td>
                <td>
                    <div class="stk-actions-cell">
                        <button type="button" class="stk-row-btn btn-stk-pedir-item ${estado.critico ? 'btn-pedir' : ''}" data-id="${p.id}">
                            ${estado.critico ? '🛒 Pedir' : '📦 Reponer'}
                        </button>
                        ${!tieneVariantes
                            ? `<button type="button" class="stk-row-btn btn-stk-ajustar" data-id="${p.id}" title="Ajuste rápido de stock (Merma / Conteo)">±</button>`
                            : ''
                        }
                    </div>
                </td>
            </tr>
        `);

        if (tieneVariantes && expandido) {
            p.variantesDetalle.forEach((v, vIdx) => {
                const vStock = Number(v.stock) || 0;
                const vEstado = evaluarEstadoStock(vStock, umbral);
                const vStockTxt = formatearCantidadStock(vStock, p.familiaMedicion, p.unidadMedida);
                const vNorm = Number(v.precio) > 0 ? Number(v.precio) : venta;
                const vOf = Number(v.precioOferta) || 0;
                const vTieneOf = vOf > 0 && vOf < vNorm;
                const vFotoHtml = v.imagen_url
                    ? `<img src="${escaparHtmlStock(v.imagen_url)}" alt="${escaparHtmlStock(v.nombre)}" style="width:24px; height:24px; border-radius:6px; object-fit:cover; border:1px solid #cbd5e1; flex-shrink:0;">`
                    : '';

                filasHtml.push(`
                    <tr class="stk-variant-row ${vStock <= 0 ? 'is-empty' : ''}">
                        <td colspan="9">
                            <div class="stk-var-line">
                                <div class="stk-var-info">
                                    ${vFotoHtml}
                                    <span class="stk-var-dot" style="background:${escaparHtmlStock(v.color || '#0f766e')};"></span>
                                    <strong>${escaparHtmlStock(v.nombre)}</strong>
                                    <span class="stk-sku-code">SKU: ${escaparHtmlStock(v.sku)}</span>
                                    <span style="font-size:0.75rem; font-weight:700; color:${vTieneOf ? '#dc2626' : '#334155'};">
                                        ${vTieneOf ? `${formatearMonedaArs(vOf)} <del style="color:#94a3b8; font-weight:500;">${formatearMonedaArs(vNorm)}</del>` : formatearMonedaArs(vNorm)}
                                    </span>
                                    ${vEstado.tag ? `<span class="stk-tag-status ${vEstado.claseTag}">${vEstado.tag}</span>` : ''}
                                </div>
                                <div class="stk-var-right">
                                    <span>Stock: <strong class="stk-level-val ${vEstado.nivel}">${vStockTxt} ${escaparHtmlStock(abrev)}</strong></span>
                                    <button type="button" class="stk-row-btn btn-stk-ajustar-var" data-id="${p.id}" data-vidx="${vIdx}" title="Ajustar stock de esta variante">
                                        ± Ajustar
                                    </button>
                                </div>
                            </div>
                        </td>
                    </tr>
                `);
            });
        }
    });

    tbody.innerHTML = filasHtml.join('');
    renderizarPaginacionStock(window.stockState.paginaActual, totalPags);
}

function renderizarPaginacionStock(actual, total) {
    const cont = document.getElementById('stock-pagination-controls');
    if (!cont) return;

    let html = `<button type="button" class="stk-page-btn" data-p="${actual - 1}" ${actual <= 1 ? 'disabled' : ''}>Anterior</button>`;
    for (let i = 1; i <= total; i++) {
        if (total > 7 && i > 2 && i < total - 1 && Math.abs(i - actual) > 1) {
            if (i === 3 || i === total - 2) html += `<span style="padding:0 4px;">…</span>`;
            continue;
        }
        html += `<button type="button" class="stk-page-btn ${i === actual ? 'active' : ''}" data-p="${i}">${i}</button>`;
    }
    html += `<button type="button" class="stk-page-btn" data-p="${actual + 1}" ${actual >= total ? 'disabled' : ''}>Siguiente</button>`;

    cont.innerHTML = html;
    cont.querySelectorAll('.stk-page-btn:not(:disabled)').forEach(btn => {
        btn.addEventListener('click', () => {
            window.stockState.paginaActual = parseInt(btn.getAttribute('data-p'), 10) || 1;
            renderizarTablaControlStock();
        });
    });
}

/* ==========================================================================
   AJUSTE RÁPIDO DE STOCK (MERMA / CONTEO / INGRESO)
   ========================================================================== */
function abrirModalAjusteStock(prodId, varIdx = null) {
    const prod = obtenerProductosStock().find(p => String(p.id) === String(prodId));
    if (!prod) return;

    const esVariante = varIdx !== null && Array.isArray(prod.variantesDetalle) && prod.variantesDetalle[varIdx];
    const stockActual = esVariante ? (Number(prod.variantesDetalle[varIdx].stock) || 0) : (Number(prod.stock) || 0);
    const abrev = abrevUnidadStock(prod.unidadMedida);

    window.stockState.ajusteRef = { prodId: prod.id, varIdx: esVariante ? varIdx : null };

    document.getElementById('modal-ajuste-sub').textContent = esVariante
        ? `${prod.nombre} • Variante ${prod.variantesDetalle[varIdx].nombre}`
        : `${prod.nombre} (${prod.sku})`;

    document.getElementById('ajuste-stock-actual-val').textContent =
        `${formatearCantidadStock(stockActual, prod.familiaMedicion, prod.unidadMedida)} ${abrev}`;

    const inpCant = document.getElementById('ajuste-cantidad');
    inpCant.step = esFraccionableStock(prod.familiaMedicion, prod.unidadMedida) ? '0.001' : '1';
    inpCant.value = '1';
    document.getElementById('ajuste-tipo').value = 'sumar';
    document.getElementById('ajuste-motivo').value = '';

    actualizarPreviewAjusteStock();
    document.getElementById('modal-ajuste-stock')?.classList.add('active');
}

function actualizarPreviewAjusteStock() {
    const ref = window.stockState.ajusteRef;
    if (!ref) return;
    const prod = obtenerProductosStock().find(p => String(p.id) === String(ref.prodId));
    if (!prod) return;

    const actual = ref.varIdx !== null ? (Number(prod.variantesDetalle[ref.varIdx].stock) || 0) : (Number(prod.stock) || 0);
    const tipo = document.getElementById('ajuste-tipo')?.value || 'sumar';
    const cant = Math.max(0, parseFloat(document.getElementById('ajuste-cantidad')?.value) || 0);

    let resultante = actual;
    if (tipo === 'sumar') resultante = actual + cant;
    else if (tipo === 'restar') resultante = Math.max(0, actual - cant);
    else if (tipo === 'fijar') resultante = cant;

    resultante = Math.round(resultante * 1000) / 1000;
    const abrev = abrevUnidadStock(prod.unidadMedida);
    const el = document.getElementById('ajuste-stock-resultante');
    if (el) el.textContent = `${formatearCantidadStock(resultante, prod.familiaMedicion, prod.unidadMedida)} ${abrev}`;
}

function cerrarModalAjusteStock() {
    document.getElementById('modal-ajuste-stock')?.classList.remove('active');
    window.stockState.ajusteRef = null;
}

/* ==========================================================================
   EVENTOS DEL MÓDULO (ETAPAS 1 A 4 COMPLETAS)
   ========================================================================== */
function inicializarEventosControlStock() {
    const debounceStock = (fn, ms = 160) => {
        let timer = null;
        return (...args) => {
            clearTimeout(timer);
            timer = setTimeout(() => fn(...args), ms);
        };
    };

    const onSearchStock = debounceStock(() => {
        window.stockState.paginaActual = 1;
        renderizarTablaControlStock();
    }, 160);

    document.getElementById('stock-search-input')?.addEventListener('input', (e) => {
        window.stockState.busqueda = e.target.value;
        onSearchStock();
    });

    const onUmbralGlobalChange = debounceStock(() => {
        renderizarTodoControlStock();
    }, 220);

    document.getElementById('stock-umbral-global')?.addEventListener('input', (e) => {
        const val = Math.max(0, parseFloat(e.target.value) || 0);
        window.stockState.umbralGlobal = val;
        localStorage.setItem(STORAGE_KEY_UMBRAL_GLOBAL, String(val));
        onUmbralGlobalChange();
    });

    // Filtro rápido por Proveedor
    document.getElementById('stock-filter-prov')?.addEventListener('change', (e) => {
        window.stockState.proveedorFiltro = e.target.value || 'todos';
        window.stockState.paginaActual = 1;
        renderizarTablaControlStock();
    });

    // Selector dual de Categorías (Desplegable A-Z vs Botones)
    const setCatModeStk = (mode) => {
        window.stockState.catMode = mode;
        guardarPrefsUiStock();
        aplicarModoCategoriasStock();
        renderizarDesplegableCategoriasStock();
    };
    document.getElementById('btn-stk-cat-mode-dropdown')?.addEventListener('click', () => setCatModeStk('dropdown'));
    document.getElementById('btn-stk-cat-mode-chips')?.addEventListener('click', () => setCatModeStk('chips'));

    const stkDropWrap = document.getElementById('stk-cats-dropdown-wrap');
    const stkDropBtn = document.getElementById('stk-cat-dropdown-btn');
    const stkDropSearch = document.getElementById('stk-cat-dropdown-search');

    stkDropBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = stkDropWrap.classList.toggle('is-open');
        stkDropBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) {
            window.stockState.catDropdownSearch = '';
            if (stkDropSearch) { stkDropSearch.value = ''; stkDropSearch.focus(); }
            renderizarDesplegableCategoriasStock();
        }
    });

    stkDropSearch?.addEventListener('input', (e) => {
        window.stockState.catDropdownSearch = e.target.value;
        renderizarDesplegableCategoriasStock();
    });

    document.getElementById('stk-cat-dropdown-list')?.addEventListener('click', (e) => {
        const item = e.target.closest('.stk-cat-dropdown-item');
        if (!item) return;
        window.stockState.categoriaActiva = item.getAttribute('data-stkcat') || 'todos';
        window.stockState.paginaActual = 1;
        stkDropWrap?.classList.remove('is-open');
        stkDropBtn?.setAttribute('aria-expanded', 'false');
        renderizarFiltrosControlStock();
        renderizarTablaControlStock();
    });

    document.getElementById('stock-filter-chips')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.stk-chip[data-stkcat]');
        if (!btn) return;
        window.stockState.categoriaActiva = btn.getAttribute('data-stkcat') || 'todos';
        window.stockState.paginaActual = 1;
        renderizarFiltrosControlStock();
        renderizarTablaControlStock();
    });

    if (!window._stkCatDropOutsideBound) {
        document.addEventListener('click', (e) => {
            const w = document.getElementById('stk-cats-dropdown-wrap');
            if (w && w.classList.contains('is-open') && !w.contains(e.target)) {
                w.classList.remove('is-open');
                document.getElementById('stk-cat-dropdown-btn')?.setAttribute('aria-expanded', 'false');
            }
        });
        window._stkCatDropOutsideBound = true;
    }

    // Barra de Auditoría Rápida
    document.getElementById('stock-audit-filters')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.stk-audit-chip');
        if (!btn) return;
        window.stockState.auditoriaFiltro = btn.getAttribute('data-audit') || 'todos';
        window.stockState.paginaActual = 1;
        renderizarFiltrosControlStock();
        renderizarTablaControlStock();
    });

    // Ordenamiento al hacer clic en cada columna (asc -> desc -> defecto)
    document.querySelector('.stock-table thead')?.addEventListener('click', (e) => {
        const th = e.target.closest('th.stk-sortable');
        if (!th) return;
        const col = th.getAttribute('data-sort');
        if (window.stockState.sortCol !== col) {
            window.stockState.sortCol = col;
            window.stockState.sortDir = 'asc';
        } else if (window.stockState.sortDir === 'asc') {
            window.stockState.sortDir = 'desc';
        } else {
            window.stockState.sortCol = '';
            window.stockState.sortDir = '';
        }
        window.stockState.paginaActual = 1;
        renderizarTablaControlStock();
    });

    // Selector de cantidad por página
    document.getElementById('stock-per-page-select')?.addEventListener('change', (e) => {
        window.stockState.porPagina = Math.max(10, parseInt(e.target.value, 10) || 15);
        window.stockState.paginaActual = 1;
        guardarPrefsUiStock();
        renderizarTablaControlStock();
    });

    document.getElementById('stock-table-tbody')?.addEventListener('click', (e) => {
        if (e.target.closest('.stk-transito-pill')) {
            abrirModalRecepcionTransito('en_espera');
            return;
        }

        const btnMin = e.target.closest('.stk-min-edit-btn');
        if (btnMin) {
            const prod = obtenerProductosStock().find(p => String(p.id) === String(btnMin.getAttribute('data-id')));
            if (!prod) return;
            const actual = (prod.umbralCritico !== null && prod.umbralCritico !== undefined && prod.umbralCritico !== '')
                ? String(prod.umbralCritico)
                : '';
            const val = prompt(
                `Umbral mínimo individual para "${prod.nombre}":\n(Dejá vacío para usar el umbral global de ${window.stockState.umbralGlobal})`,
                actual
            );
            if (val === null) return;
            const limpio = val.trim();
            if (limpio === '') {
                prod.umbralCritico = null;
            } else {
                const num = parseFloat(limpio);
                if (isNaN(num) || num < 0) {
                    alert('Ingresa un número válido mayor o igual a 0.');
                    return;
                }
                prod.umbralCritico = num;
            }
            prod.actualizadoEn = new Date().toISOString();
            guardarProductosStock();
            renderizarTodoControlStock();
            return;
        }

        const btnExpand = e.target.closest('.stk-expand-btn');
        if (btnExpand) {
            const id = String(btnExpand.getAttribute('data-expand-id'));
            if (window.stockState.expandidos.has(id)) window.stockState.expandidos.delete(id);
            else window.stockState.expandidos.add(id);
            renderizarTablaControlStock();
            return;
        }

        const btnAjuste = e.target.closest('.btn-stk-ajustar');
        if (btnAjuste) {
            abrirModalAjusteStock(btnAjuste.getAttribute('data-id'), null);
            return;
        }

        const btnAjusteVar = e.target.closest('.btn-stk-ajustar-var');
        if (btnAjusteVar) {
            abrirModalAjusteStock(btnAjusteVar.getAttribute('data-id'), parseInt(btnAjusteVar.getAttribute('data-vidx'), 10));
            return;
        }

        const btnPedir = e.target.closest('.btn-stk-pedir-item');
        if (btnPedir) {
            abrirModalPedidoProveedor({ prodId: btnPedir.getAttribute('data-id') });
        }
    });

    document.getElementById('btn-stock-gestionar-provs')?.addEventListener('click', () => {
        abrirModalAgendaProveedores();
    });

    document.getElementById('stock-providers-grid')?.addEventListener('click', (e) => {
        const btnEdit = e.target.closest('.btn-stk-editar-prov');
        if (btnEdit) {
            abrirModalAgendaProveedores(btnEdit.getAttribute('data-prov-id'));
            return;
        }

        const btnSol = e.target.closest('.btn-stk-solicitar-prov');
        if (btnSol) {
            abrirModalPedidoProveedor({ proveedor: btnSol.getAttribute('data-prov') });
        }
    });

    const dispararAutoOrden = () => abrirModalPedidoProveedor({ modoAuto: true });
    document.getElementById('btn-stock-auto-orden')?.addEventListener('click', dispararAutoOrden);
    document.getElementById('btn-stock-generar-todos')?.addEventListener('click', dispararAutoOrden);

    document.getElementById('btn-cerrar-modal-prov')?.addEventListener('click', cerrarModalAgendaProveedores);
    document.getElementById('btn-cancelar-modal-prov')?.addEventListener('click', cerrarModalAgendaProveedores);
    document.getElementById('btn-prov-nuevo')?.addEventListener('click', prepararNuevoProveedorEnAgenda);
    document.getElementById('btn-prov-eliminar')?.addEventListener('click', eliminarProveedorActualAgenda);
    document.getElementById('form-proveedor-agenda')?.addEventListener('submit', guardarProveedorDesdeAgenda);

    document.getElementById('modal-agenda-proveedores')?.addEventListener('click', (e) => {
        if (e.target.id === 'modal-agenda-proveedores') cerrarModalAgendaProveedores();
    });

    document.getElementById('stk-prov-list')?.addEventListener('click', (e) => {
        const item = e.target.closest('.stk-prov-list-item');
        if (item) seleccionarProveedorEnAgenda(item.getAttribute('data-prov-id'));
    });

    const onProvSearch = debounceStock(() => renderizarChecklistAsignacionProductos(), 160);
    document.getElementById('prov-prod-search')?.addEventListener('input', (e) => {
        window.stockState.provBusquedaProductos = e.target.value;
        onProvSearch();
    });

    document.querySelectorAll('.stk-mini-filter[data-pfilter]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.stk-mini-filter[data-pfilter]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            window.stockState.provFiltroProductos = btn.getAttribute('data-pfilter');
            renderizarChecklistAsignacionProductos();
        });
    });

    document.getElementById('prov-assign-list')?.addEventListener('change', (e) => {
        const chk = e.target.closest('.chk-prov-assign');
        if (!chk) return;
        const idStr = String(chk.getAttribute('data-prod-id'));
        if (chk.checked) window.stockState.provSeleccionProductos.add(idStr);
        else window.stockState.provSeleccionProductos.delete(idStr);

        chk.closest('.stk-assign-item')?.classList.toggle('checked', chk.checked);
        const badge = document.getElementById('prov-assigned-count');
        if (badge) {
            const n = window.stockState.provSeleccionProductos.size;
            badge.textContent = `${n} ${n === 1 ? 'seleccionado' : 'seleccionados'}`;
        }
    });

    document.getElementById('btn-cerrar-modal-pedido')?.addEventListener('click', cerrarModalPedidoProveedor);
    document.getElementById('modal-pedido-proveedor')?.addEventListener('click', (e) => {
        if (e.target.id === 'modal-pedido-proveedor') cerrarModalPedidoProveedor();
    });

    document.getElementById('ped-select-proveedor')?.addEventListener('change', (e) => {
        const nuevoProv = e.target.value;
        window.stockState.pedProveedorNombre = nuevoProv;
        window.stockState.pedMensajeEditadoManual = false;
        window.stockState.pedVerTodos = nuevoProv === '__todos__';
        const chk = document.getElementById('ped-chk-ver-todos');
        if (chk) chk.checked = window.stockState.pedVerTodos;

        // Marcar automáticamente solo los críticos del nuevo proveedor elegido
        const lineas = construirLineasCatalogoParaPedido();
        lineas.forEach(l => {
            const pertenece = window.stockState.pedVerTodos || String(l.proveedor || '').toLowerCase() === String(nuevoProv).toLowerCase();
            const prev = window.stockState.pedItemsMap.get(l.key);
            window.stockState.pedItemsMap.set(l.key, {
                checked: pertenece && l.stock <= l.umbral,
                cantidad: prev?.cantidad || sugerirCantidadPedidoLinea(l),
                costo: prev?.costo ?? l.costo
            });
        });

        renderizarBarraAutoPedidoModal();
        renderizarListaItemsPedido();
        actualizarResumenYMensajePedido();
    });

    document.getElementById('ped-chk-ver-todos')?.addEventListener('change', (e) => {
        window.stockState.pedVerTodos = e.target.checked;
        renderizarListaItemsPedido();
    });

    const onPedSearch = debounceStock(() => renderizarListaItemsPedido(), 160);
    document.getElementById('ped-buscar-item')?.addEventListener('input', (e) => {
        window.stockState.pedBusqueda = e.target.value;
        onPedSearch();
    });

    document.getElementById('btn-ped-auto-criticos')?.addEventListener('click', () => {
        const visibles = obtenerLineasVisiblesPedido();
        visibles.forEach(l => {
            const st = window.stockState.pedItemsMap.get(l.key) || { checked: false, cantidad: sugerirCantidadPedidoLinea(l), costo: l.costo };
            st.checked = l.stock <= l.umbral;
            if (st.checked && (!st.cantidad || st.cantidad <= 0)) st.cantidad = sugerirCantidadPedidoLinea(l);
            window.stockState.pedItemsMap.set(l.key, st);
        });
        window.stockState.pedMensajeEditadoManual = false;
        renderizarListaItemsPedido();
        actualizarResumenYMensajePedido();
    });

    document.getElementById('btn-ped-limpiar-sel')?.addEventListener('click', () => {
        window.stockState.pedItemsMap.forEach(st => { st.checked = false; });
        window.stockState.pedMensajeEditadoManual = false;
        renderizarListaItemsPedido();
        actualizarResumenYMensajePedido();
    });

    document.getElementById('ped-items-list')?.addEventListener('change', (e) => {
        const row = e.target.closest('.stk-ped-item-row');
        if (!row) return;
        const key = row.getAttribute('data-line-key');
        const st = window.stockState.pedItemsMap.get(key);
        if (!st) return;

        if (e.target.classList.contains('ped-item-chk')) {
            st.checked = e.target.checked;
            row.classList.toggle('selected', st.checked);
            window.stockState.pedMensajeEditadoManual = false;
            actualizarResumenYMensajePedido();
        }
    });

    document.getElementById('ped-items-list')?.addEventListener('input', (e) => {
        const row = e.target.closest('.stk-ped-item-row');
        if (!row) return;
        const key = row.getAttribute('data-line-key');
        const st = window.stockState.pedItemsMap.get(key);
        if (!st) return;

        if (e.target.classList.contains('ped-item-cant')) {
            st.cantidad = Math.max(0, parseFloat(e.target.value) || 0);
            if (st.cantidad > 0 && !st.checked) {
                st.checked = true;
                row.classList.add('selected');
                const chk = row.querySelector('.ped-item-chk');
                if (chk) chk.checked = true;
            }
            window.stockState.pedMensajeEditadoManual = false;
            actualizarResumenYMensajePedido();
        } else if (e.target.classList.contains('ped-item-costo')) {
            st.costo = Math.max(0, parseFloat(e.target.value) || 0);
            actualizarResumenYMensajePedido();
        }
    });

    document.getElementById('ped-nota-extra')?.addEventListener('input', () => {
        window.stockState.pedMensajeEditadoManual = false;
        actualizarResumenYMensajePedido();
    });

    document.getElementById('ped-mensaje-preview')?.addEventListener('input', () => {
        window.stockState.pedMensajeEditadoManual = true;
    });

    document.getElementById('btn-ped-copiar-msg')?.addEventListener('click', async () => {
        const txt = document.getElementById('ped-mensaje-preview')?.value || '';
        if (!txt) return;
        try {
            await navigator.clipboard.writeText(txt);
            const btn = document.getElementById('btn-ped-copiar-msg');
            if (btn) {
                const orig = btn.textContent;
                btn.textContent = '✅ Copiado';
                setTimeout(() => { btn.textContent = orig; }, 1500);
            }
        } catch {
            alert('No se pudo copiar automáticamente. Selecciona el texto y copia con Ctrl + C.');
        }
    });

    document.getElementById('btn-ped-enviar-wa')?.addEventListener('click', despacharPedidoWhatsApp);
    document.getElementById('btn-ped-descargar-pdf')?.addEventListener('click', despacharPedidoPdf);
    document.getElementById('btn-ped-solo-guardar')?.addEventListener('click', despacharPedidoSoloGuardar);

    document.getElementById('btn-stock-recepcion-f8')?.addEventListener('click', () => abrirModalRecepcionTransito());
    document.getElementById('btn-cerrar-modal-recepcion')?.addEventListener('click', cerrarModalRecepcionTransito);
    document.getElementById('modal-recepcion-transito')?.addEventListener('click', (e) => {
        if (e.target.id === 'modal-recepcion-transito') cerrarModalRecepcionTransito();
    });

    document.querySelectorAll('.stk-rec-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.stk-rec-tab').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            window.stockState.recTabActiva = btn.getAttribute('data-rectab');
            window.stockState.recPedidoActivoId = null;
            window.stockState.recLimiteVisible = 25;
            renderizarBandejaRecepcion();
        });
    });

    document.getElementById('rec-orders-list')?.addEventListener('click', (e) => {
        if (e.target.id === 'btn-rec-cargar-mas') {
            window.stockState.recLimiteVisible += 25;
            renderizarBandejaRecepcion();
            return;
        }
        const card = e.target.closest('.stk-rec-order-card');
        if (!card) return;
        window.stockState.recPedidoActivoId = card.getAttribute('data-ped-id');
        renderizarBandejaRecepcion();
    });

    const onRecSearch = debounceStock(() => {
        window.stockState.recLimiteVisible = 25;
        renderizarBandejaRecepcion();
    }, 160);
    document.getElementById('rec-search-input')?.addEventListener('input', (e) => {
        window.stockState.recBusqueda = e.target.value;
        onRecSearch();
    });

    document.getElementById('rec-filter-prov')?.addEventListener('change', (e) => {
        window.stockState.recFiltroProv = e.target.value;
        window.stockState.recLimiteVisible = 25;
        renderizarBandejaRecepcion();
    });

    document.getElementById('rec-filter-pago')?.addEventListener('change', (e) => {
        window.stockState.recFiltroPago = e.target.value;
        window.stockState.recLimiteVisible = 25;
        renderizarBandejaRecepcion();
    });

    document.getElementById('rec-filter-periodo')?.addEventListener('change', (e) => {
        window.stockState.recFiltroPeriodo = e.target.value;
        window.stockState.recLimiteVisible = 25;
        renderizarBandejaRecepcion();
    });

    document.getElementById('rec-sort-select')?.addEventListener('change', (e) => {
        window.stockState.recOrden = e.target.value;
        renderizarBandejaRecepcion();
    });

    document.getElementById('btn-rec-clear-filters')?.addEventListener('click', () => {
        window.stockState.recBusqueda = '';
        window.stockState.recFiltroProv = 'todos';
        window.stockState.recFiltroPago = 'todos';
        window.stockState.recFiltroPeriodo = 'todos';
        window.stockState.recOrden = 'recientes';
        window.stockState.recLimiteVisible = 25;

        const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
        setVal('rec-search-input', '');
        setVal('rec-filter-prov', 'todos');
        setVal('rec-filter-pago', 'todos');
        setVal('rec-filter-periodo', 'todos');
        setVal('rec-sort-select', 'recientes');
        renderizarBandejaRecepcion();
    });

    document.getElementById('btn-rec-limpiar-saldados')?.addEventListener('click', () => {
        const pedidos = obtenerPedidosStock();
        const saldados = pedidos.filter(p => p.estado === 'recibido' && p.pagoInfo && (Number(p.pagoInfo.deudaPendiente) || 0) <= 0);
        if (saldados.length === 0) return;

        if (!confirm(`¿Eliminar las ${saldados.length} órdenes saldadas del historial?\n\nLas órdenes con deuda pendiente y el stock actual NO se verán afectados.`)) return;

        const idsSaldados = new Set(saldados.map(p => p.id));
        const restantes = pedidos.filter(p => !idsSaldados.has(p.id));
        guardarPedidosStock(restantes);
        window.stockState.recPedidoActivoId = null;
        renderizarBandejaRecepcion();
    });

    if (!stockF8Registrado) {
        document.addEventListener('keydown', (e) => {
            if (e.key === 'F8' && document.getElementById('stock-module-root')) {
                e.preventDefault();
                abrirModalRecepcionTransito();
            }
        });
        stockF8Registrado = true;
    }

    document.getElementById('btn-cerrar-modal-pago')?.addEventListener('click', cerrarModalPagoPedido);
    document.getElementById('btn-cancelar-modal-pago')?.addEventListener('click', cerrarModalPagoPedido);
    document.getElementById('modal-pago-pedido')?.addEventListener('click', (e) => {
        if (e.target.id === 'modal-pago-pedido') cerrarModalPagoPedido();
    });

    document.querySelectorAll('input[name="pago-modalidad"]').forEach(radio => {
        radio.addEventListener('change', () => {
            const val = radio.value;
            document.getElementById('lbl-modo-unico')?.classList.toggle('active', val === 'unico');
            document.getElementById('lbl-modo-dividido')?.classList.toggle('active', val === 'dividido');
            recalcularResumenPagoPedido();
            if (val === 'dividido') {
                document.getElementById('pago-monto-entregado')?.focus();
            }
        });
    });

    document.getElementById('pago-subtotal-input')?.addEventListener('input', recalcularResumenPagoPedido);
    document.getElementById('btn-pago-restaurar-sub')?.addEventListener('click', () => {
        const inp = document.getElementById('pago-subtotal-input');
        if (inp) inp.value = Number(window.stockState.pagoSubtotalCalculado) || 0;
        recalcularResumenPagoPedido();
    });
    document.getElementById('pago-medio')?.addEventListener('change', (e) => {
        if (e.target.value === 'Cuenta Corriente') {
            const radioDiv = document.querySelector('input[name="pago-modalidad"][value="dividido"]');
            if (radioDiv) radioDiv.checked = true;
            document.getElementById('lbl-modo-unico')?.classList.remove('active');
            document.getElementById('lbl-modo-dividido')?.classList.add('active');
            const inpEnt = document.getElementById('pago-monto-entregado');
            if (inpEnt) inpEnt.value = '0';
            recalcularResumenPagoPedido();
        }
    });

    document.getElementById('pago-costo-envio')?.addEventListener('input', recalcularResumenPagoPedido);
    document.getElementById('pago-monto-entregado')?.addEventListener('input', recalcularResumenPagoPedido);
    document.getElementById('form-pago-pedido')?.addEventListener('submit', guardarPagoPedidoFormulario);

    document.getElementById('btn-cerrar-modal-ajuste')?.addEventListener('click', cerrarModalAjusteStock);
    document.getElementById('btn-cancelar-modal-ajuste')?.addEventListener('click', cerrarModalAjusteStock);
    document.getElementById('ajuste-tipo')?.addEventListener('change', actualizarPreviewAjusteStock);
    document.getElementById('ajuste-cantidad')?.addEventListener('input', actualizarPreviewAjusteStock);

    document.getElementById('form-ajuste-stock')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const ref = window.stockState.ajusteRef;
        if (!ref) return;
        const prod = obtenerProductosStock().find(p => String(p.id) === String(ref.prodId));
        if (!prod) return;

        const tipo = document.getElementById('ajuste-tipo').value;
        const cant = Math.max(0, parseFloat(document.getElementById('ajuste-cantidad').value) || 0);

        const calcular = (actual) => {
            let res = actual;
            if (tipo === 'sumar') res = actual + cant;
            else if (tipo === 'restar') res = Math.max(0, actual - cant);
            else if (tipo === 'fijar') res = cant;
            return Math.round(res * 1000) / 1000;
        };

        if (ref.varIdx !== null && Array.isArray(prod.variantesDetalle) && prod.variantesDetalle[ref.varIdx]) {
            prod.variantesDetalle[ref.varIdx].stock = calcular(Number(prod.variantesDetalle[ref.varIdx].stock) || 0);
            prod.stock = Math.round(prod.variantesDetalle.reduce((acc, v) => acc + (Number(v.stock) || 0), 0) * 1000) / 1000;
        } else {
            prod.stock = calcular(Number(prod.stock) || 0);
        }

        prod.actualizadoEn = new Date().toISOString();
        prod.stockFijadoAtMs = Date.now();
        guardarProductosStock();
        cerrarModalAjusteStock();
        renderizarTodoControlStock();
    });
}

