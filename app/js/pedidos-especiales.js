/* ==========================================================================
   MÓDULO: PEDIDOS ESPECIALES, ENCARGOS Y SERVICIOS (FASE 1 — PC)
   (DOBLE ESTADO OPERATIVO/FINANCIERO, SNAPSHOT, POS RÁPIDO, FINANZAS Y 80MM)
   ========================================================================== */
(function () {
    const STORAGE_KEY_PE = 'cat_alogo_pedidos_especiales_v1';
    const STORAGE_KEY_PE_CFG = 'cat_alogo_especiales_cfg_v1';

    const COLORES_RUBRO_CUSTOM = ['#0284c7', '#7c3aed', '#db2777', '#059669', '#d97706', '#4f46e5', '#0d9488', '#dc2626'];

    const PERFILES_RUBRO = {
        general: {
            label: '🏪 Comercio General',
            color: '#475569',
            tarifas: [
                { id: 'tar-srv', nombre: 'Servicio / Trabajo a Medida', unidad: 'trabajo', precioUnit: 5000, costoUnit: 1500, activa: true },
                { id: 'tar-hr', nombre: 'Mano de Obra por Hora', unidad: 'hr.', precioUnit: 8000, costoUnit: 0, activa: true }
            ]
        },
        gastronomia: {
            label: '🍽️ Comida a Pedido / Pastelería',
            color: '#ea580c',
            tarifas: [
                { id: 'tar-vianda', nombre: 'Vianda / Menú del Día', unidad: 'porción', precioUnit: 6500, costoUnit: 2800, activa: true },
                { id: 'tar-emp', nombre: 'Empanadas / Tartas a Pedido', unidad: 'doc.', precioUnit: 12000, costoUnit: 4800, activa: true },
                { id: 'tar-torta', nombre: 'Torta Temática (por kg)', unidad: 'kg', precioUnit: 18000, costoUnit: 7500, activa: true },
                { id: 'tar-env-g', nombre: 'Envío a Domicilio', unidad: 'u.', precioUnit: 2000, costoUnit: 800, activa: true }
            ]
        },
        costura: {
            label: '🧵 Costura / Modista',
            color: '#db2777',
            tarifas: [
                { id: 'tar-ruedo', nombre: 'Ruedo de Pantalón / Pollera', unidad: 'u.', precioUnit: 4500, costoUnit: 400, activa: true },
                { id: 'tar-cierre', nombre: 'Cambio de Cierre', unidad: 'u.', precioUnit: 5500, costoUnit: 1200, activa: true },
                { id: 'tar-entalle', nombre: 'Entalle / Ajuste de Prenda', unidad: 'u.', precioUnit: 6500, costoUnit: 500, activa: true },
                { id: 'tar-conf', nombre: 'Confección a Medida', unidad: 'trabajo', precioUnit: 18000, costoUnit: 4000, activa: true }
            ]
        },
        jardineria: {
            label: '🌿 Jardinería / Mantenimiento',
            color: '#16a34a',
            tarifas: [
                { id: 'tar-pasto', nombre: 'Corte de Césped y Bordeado', unidad: 'visita', precioUnit: 15000, costoUnit: 2000, activa: true },
                { id: 'tar-poda', nombre: 'Poda de Arbustos / Cercos', unidad: 'hr.', precioUnit: 10000, costoUnit: 1000, activa: true },
                { id: 'tar-desm', nombre: 'Desmalezado por Superficie', unidad: 'm²', precioUnit: 350, costoUnit: 60, activa: true },
                { id: 'tar-ret-r', nombre: 'Retiro de Ramas y Residuos', unidad: 'trabajo', precioUnit: 8000, costoUnit: 2500, activa: true }
            ]
        },
        libreria: {
            label: '📚 Librería / Imprenta',
            color: '#2563eb',
            tarifas: [
                { id: 'tar-bn', nombre: 'Fotocopia / Impresión B&N', unidad: 'pág.', precioUnit: 80, costoUnit: 20, activa: true },
                { id: 'tar-col', nombre: 'Impresión Color', unidad: 'pág.', precioUnit: 250, costoUnit: 75, activa: true },
                { id: 'tar-ani', nombre: 'Anillado con Tapas', unidad: 'u.', precioUnit: 1500, costoUnit: 450, activa: true },
                { id: 'tar-pla', nombre: 'Plastificado A4', unidad: 'u.', precioUnit: 900, costoUnit: 250, activa: true }
            ]
        },
        indumentaria: {
            label: '👕 Indumentaria / Estampado',
            color: '#7c3aed',
            tarifas: [
                { id: 'tar-dtf', nombre: 'Estampado DTF / Vinilo', unidad: 'u.', precioUnit: 4500, costoUnit: 1600, activa: true },
                { id: 'tar-bord', nombre: 'Bordado Personalizado', unidad: 'u.', precioUnit: 5500, costoUnit: 1800, activa: true },
                { id: 'tar-arr', nombre: 'Arreglo / Ruedo', unidad: 'u.', precioUnit: 4000, costoUnit: 500, activa: true }
            ]
        },
        servicio_tecnico: {
            label: '🔧 Servicio Técnico',
            color: '#0891b2',
            tarifas: [
                { id: 'tar-diag', nombre: 'Diagnóstico / Revisión', unidad: 'u.', precioUnit: 6000, costoUnit: 0, activa: true },
                { id: 'tar-mo', nombre: 'Mano de Obra Estándar', unidad: 'u.', precioUnit: 15000, costoUnit: 0, activa: true },
                { id: 'tar-limp', nombre: 'Limpieza y Mantenimiento', unidad: 'u.', precioUnit: 12000, costoUnit: 1500, activa: true }
            ]
        },
        regaleria: {
            label: '🎁 Regalería / Florería',
            color: '#e11d48',
            tarifas: [
                { id: 'tar-ramo', nombre: 'Armado de Ramo / Caja', unidad: 'u.', precioUnit: 5000, costoUnit: 1800, activa: true },
                { id: 'tar-tarj', nombre: 'Tarjeta Dedicatoria Impresa', unidad: 'u.', precioUnit: 1200, costoUnit: 300, activa: true },
                { id: 'tar-env', nombre: 'Envío Sorpresa Local', unidad: 'u.', precioUnit: 3500, costoUnit: 1500, activa: true }
            ]
        }
    };

    const WA_TEMPLATES_DEFAULT = {
        listo: '✅ *PEDIDO LISTO — {comercio}*\n\nHola *{cliente}*, tu pedido *{codigo}* ({titulo}) ya está listo para retirar.\n────────────────\nTotal: {total}\nSaldo pendiente: *{saldo}*\n────────────────\n¡Te esperamos! 🙏',
        confirmacion: '📥 *PEDIDO CONFIRMADO — {comercio}*\n\nHola *{cliente}*, registramos tu pedido *{codigo}* ({titulo}).\n📅 Entrega estimada: *{fecha_entrega}*\n💰 Total: {total} | Saldo: *{saldo}*',
        presupuesto: '📝 *PRESUPUESTO — {comercio}*\n\nHola *{cliente}*, te paso el presupuesto de *{codigo}* ({titulo}):\n💰 Total estimado: *{total}*\n📅 Entrega estimada: {fecha_entrega}\n\nConfirmame si avanzamos. ¡Gracias! 🙏',
        recordatorio: '⏰ *RECORDATORIO — {comercio}*\n\nHola *{cliente}*, tu pedido *{codigo}* ({titulo}) sigue listo para retirar.\nSaldo pendiente: *{saldo}*.'
    };

    const WA_PRESETS_PE = {
        listo: {
            directo: 'Hola {cliente}, tu pedido *{codigo}* ({titulo}) ya está listo. Saldo: *{saldo}*. ¡Te esperamos en {comercio}!',
            formal: 'Estimado/a *{cliente}*,\n\nLe informamos desde *{comercio}* que su pedido *{codigo}* ({titulo}) se encuentra finalizado y disponible para retirar.\n\nTotal: {total}\nSaldo pendiente: *{saldo}*\n\nMuchas gracias por su confianza.',
            detallado: '✅ *PEDIDO LISTO — {comercio}*\n────────────────\nCliente: *{cliente}*\nCódigo: *{codigo}*\nTrabajo: {titulo}\n────────────────\nTotal: {total}\nSaldo a abonar: *{saldo}*\n────────────────\n¡Te esperamos para retirarlo! 🙏'
        },
        presupuesto: {
            directo: 'Hola {cliente}, el presupuesto por *{titulo}* ({codigo}) es de *{total}*. Avisame si confirmamos.',
            formal: 'Estimado/a *{cliente}*,\n\nDesde *{comercio}* le enviamos el presupuesto solicitado:\n• Referencia: *{codigo}* — {titulo}\n• Importe total: *{total}*\n• Entrega estimada: {fecha_entrega}\n\nQuedamos a la espera de su confirmación.',
            detallado: '📝 *PRESUPUESTO — {comercio}*\n────────────────\nCliente: *{cliente}*\nCódigo: *{codigo}*\nDetalle: {titulo}\nEntrega est.: {fecha_entrega}\n────────────────\n💰 Total: *{total}*\n────────────────\nConfirmame por acá para iniciarlo. 🙏'
        },
        confirmacion: {
            directo: 'Hola {cliente}, ¡pedido *{codigo}* ({titulo}) confirmado! Entrega: {fecha_entrega}. Saldo: *{saldo}*.',
            formal: 'Estimado/a *{cliente}*, confirmamos la recepción de su pedido *{codigo}* ({titulo}) en *{comercio}*. Fecha estimada: {fecha_entrega}. Saldo pendiente: *{saldo}*.',
            detallado: '📥 *PEDIDO CONFIRMADO — {comercio}*\n────────────────\nCliente: *{cliente}*\nCódigo: *{codigo}*\nTrabajo: {titulo}\n📅 Entrega: *{fecha_entrega}*\n────────────────\nTotal: {total} | Saldo: *{saldo}*'
        },
        recordatorio: {
            directo: 'Hola {cliente}, te recordamos que *{codigo}* ({titulo}) ya está listo para retirar en {comercio}. Saldo: *{saldo}*.',
            formal: 'Estimado/a *{cliente}*, le recordamos que su pedido *{codigo}* ({titulo}) se encuentra disponible para retirar en *{comercio}*. Saldo pendiente: *{saldo}*.',
            detallado: '⏰ *RECORDATORIO DE RETIRO — {comercio}*\n────────────────\nHola *{cliente}*,\nTu pedido *{codigo}* ({titulo}) sigue esperándote.\n💰 Saldo pendiente: *{saldo}*\n────────────────\n¡Te esperamos! 🙏'
        }
    };

    const ESTADOS_OP_META = {
        presupuesto: { label: '📝 Presupuesto', next: 'pendiente', nextLabel: '✅ Confirmar' },
        pendiente:   { label: '📥 Pendiente',   next: 'en_proceso', nextLabel: '⚙️ Iniciar' },
        en_proceso:  { label: '⚙️ En Proceso',  next: 'listo',      nextLabel: '✅ Marcar Listo' },
        listo:       { label: '✅ Listo',       next: 'entregado',  nextLabel: '🤝 Entregar' },
        entregado:   { label: '🤝 Entregado',   next: null,         nextLabel: '' },
        cancelado:   { label: '🚫 Cancelado',   next: null,         nextLabel: '' }
    };

    const ESTADOS_FIN_META = {
        sin_pago: { label: '🔴 Sin pago' },
        parcial:  { label: '🟡 Seña / Parcial' },
        pagado:   { label: '🟢 Pagado' },
        cta_cte:  { label: '📒 En Cta. Cte.' }
    };

    window.peState = {
        tabActiva: 'activos',
        quickFilter: '',
        busqueda: '',
        filtroOp: 'todos',
        filtroFin: 'todos',
        filtroRubro: 'todos',
        rubroEditadoManual: false,
        editandoId: null,
        itemsEdicion: [],
        quickPickerTipo: null,
        fichaId: null,
        cobroId: null,
        waPedidoId: null,
        waTipo: 'listo',
        cfgTab: 'tarifas',
        waCfgTab: 'listo',
        waDrafts: null
    };

    /* ==========================================================================
       HELPERS DE BÓVEDA LOCAL Y FORMATO
       ========================================================================== */
    function leerJsonPe(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    }

    function obtenerPedidosEspeciales() {
        const arr = leerJsonPe(STORAGE_KEY_PE, []);
        return Array.isArray(arr) ? arr : [];
    }

    function guardarPedidosEspeciales(lista) {
        localStorage.setItem(STORAGE_KEY_PE, JSON.stringify(lista));
        actualizarBadgePedidosEspeciales();
    }

    function obtenerConfigPe() {
        const guardado = leerJsonPe(STORAGE_KEY_PE_CFG, null);
        if (!guardado || typeof guardado !== 'object') {
            const def = {
                habilitado: true,
                perfilRubro: 'general',
                rubrosActivos: ['general'],
                agruparPorRubro: false,
                rubrosPersonalizados: [],
                tarifas: PERFILES_RUBRO.general.tarifas.map(t => ({ ...t })),
                plantillas: [],
                plantillasWhatsapp: { ...WA_TEMPLATES_DEFAULT }
            };
            localStorage.setItem(STORAGE_KEY_PE_CFG, JSON.stringify(def));
            return def;
        }
        const perfilBase = guardado.perfilRubro || 'general';
        const rubrosActivos = Array.isArray(guardado.rubrosActivos)
            ? Array.from(new Set(guardado.rubrosActivos.map(String).filter(Boolean)))
            : [String(perfilBase)];

        return {
            habilitado: guardado.habilitado !== false,
            perfilRubro: perfilBase,
            rubrosActivos,
            agruparPorRubro: !!guardado.agruparPorRubro,
            rubrosPersonalizados: Array.isArray(guardado.rubrosPersonalizados) ? guardado.rubrosPersonalizados : [],
            tarifas: Array.isArray(guardado.tarifas) ? guardado.tarifas : [],
            plantillas: Array.isArray(guardado.plantillas) ? guardado.plantillas : [],
            plantillasWhatsapp: { ...WA_TEMPLATES_DEFAULT, ...(guardado.plantillasWhatsapp || {}) }
        };
    }

    function guardarConfigPe(cfg) {
        localStorage.setItem(STORAGE_KEY_PE_CFG, JSON.stringify(cfg));
    }

    function obtenerCatalogoRubrosPe(cfgOpt) {
        const cfg = cfgOpt || obtenerConfigPe();
        const base = Object.entries(PERFILES_RUBRO).map(([id, p]) => ({
            id,
            label: p.label,
            color: p.color || '#475569',
            esCustom: false
        }));
        const customs = (cfg.rubrosPersonalizados || []).map((r, idx) => ({
            id: String(r.id),
            label: String(r.label || 'Rubro'),
            color: r.color || COLORES_RUBRO_CUSTOM[idx % COLORES_RUBRO_CUSTOM.length],
            esCustom: true
        }));
        return [...base, ...customs];
    }

    function resolverInfoRubroPe(rubroId, rubroNombreFallback = '', cfgOpt = null) {
        const idStr = String(rubroId || '').trim();
        if (!idStr) {
            return { id: '', label: '📌 Sin rubro / General', color: '#64748b', activo: false };
        }
        const cfg = cfgOpt || obtenerConfigPe();
        const catalogo = obtenerCatalogoRubrosPe(cfg);
        const match = catalogo.find(r => String(r.id) === idStr);
        if (match) {
            return { ...match, activo: (cfg.rubrosActivos || []).includes(idStr) };
        }
        return {
            id: idStr,
            label: String(rubroNombreFallback || '🏷️ Rubro archivado'),
            color: '#64748b',
            activo: false
        };
    }

    function obtenerRubroDefaultPe(cfgOpt) {
        const cfg = cfgOpt || obtenerConfigPe();
        const activos = Array.isArray(cfg.rubrosActivos) ? cfg.rubrosActivos : [];
        if (activos.length === 0) return '';
        if (cfg.perfilRubro && activos.includes(String(cfg.perfilRubro))) return String(cfg.perfilRubro);
        return String(activos[0]);
    }

    function esModoMultiRubroPe(cfg, pedidos = []) {
        const activos = Array.isArray(cfg?.rubrosActivos) ? cfg.rubrosActivos : [];
        if (activos.length > 1) return true;
        const rubrosEnPedidos = new Set((pedidos || []).map(p => String(p?.rubroId || '')).filter(Boolean));
        if (rubrosEnPedidos.size > 1) return true;
        if (rubrosEnPedidos.size === 1 && activos.length === 1 && !rubrosEnPedidos.has(String(activos[0]))) return true;
        return false;
    }

    function escPe(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function fmtArsPe(val) {
        const n = Number(val) || 0;
        return `$${n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
    }

    function obtenerComercioPe() {
        try {
            const sis = leerJsonPe('cat_alogo_sistema_cfg_v1', null);
            if (sis?.negocio?.nombre) return sis.negocio.nombre;
            const pdf = leerJsonPe('cat_alogo_pdf_config_v1', null);
            if (pdf?.headerNombre) return pdf.headerNombre;
        } catch { /* fallback */ }
        return 'Cat-Alogo Store';
    }

    function obtenerOperadorPe() {
        if (window.CatAlogoEquipo?.estaActivo?.()) {
            const op = window.CatAlogoEquipo.obtenerOperadorActivo?.();
            if (op?.nombre) return op.nombre;
        }
        const turnos = leerJsonPe('cat_alogo_pos_turnos_v1', []);
        const abierto = Array.isArray(turnos) ? turnos.find(t => t && (t.estado === 'abierto' || t.estado === 'abierta' || t.abierto === true)) : null;
        return abierto?.operador || abierto?.cajeroNombre || 'Mostrador';
    }

    function obtenerTurnoAbiertoPe() {
        const turnos = leerJsonPe('cat_alogo_pos_turnos_v1', []);
        if (!Array.isArray(turnos)) return null;
        return turnos.find(t => t && (t.estado === 'abierto' || t.estado === 'abierta' || t.abierto === true)) || null;
    }

    function calcularEstadoFinancieroPe(pedido) {
        const total = Math.max(0, Number(pedido.total) || 0);
        const pagado = Math.max(0, Number(pedido.montoPagado) || 0);
        const enCtaCte = Math.max(0, Number(pedido.saldoEnCtaCte) || 0);
        const saldo = Math.max(0, Math.round((total - pagado - enCtaCte) * 100) / 100);

        if (total > 0 && saldo <= 0.01 && enCtaCte > 0 && pagado < total) return 'cta_cte';
        if (total > 0 && (pagado >= total - 0.01)) return 'pagado';
        if (pagado > 0) return 'parcial';
        if (enCtaCte > 0) return 'cta_cte';
        return 'sin_pago';
    }

    function calcularAntiguedadPresupuestoPe(pedido) {
        if (!pedido || pedido.estadoOperativo !== 'presupuesto') return { vencido: false, dias: 0 };
        const ts = new Date(pedido.fechaCreacion).getTime();
        if (isNaN(ts)) return { vencido: false, dias: 0 };
        const dias = Math.floor((Date.now() - ts) / 86400000);
        return { vencido: dias >= 7, dias };
    }

    const UNIDADES_COMPLETAS_PE = [
        'u.', 'Unidad', 'Par', 'Pack', 'Caja', 'Docena', 'Porción',
        'Kg', 'g', 'L', 'ml', 'm', 'cm', 'm²',
        'trabajo', 'hr.', 'visita', 'pág.'
    ];

    function esUnidadFraccionablePe(unidad) {
        const u = String(unidad || '').trim().toLowerCase();
        if (['kg', 'g', 'gr', 'l', 'lt', 'ml', 'm', 'mt', 'cm', 'mm', 'm²', 'm2', 'hr', 'hr.', 'hs'].includes(u)) return true;
        return /kilogramo|gramo|litro|mililitro|metro|cent[ií]metro|hora|m²|m2/.test(u);
    }

    function asegurarDatalistUnidadesPe() {
        let dl = document.getElementById('pe-unidades-list');
        if (!dl) {
            dl = document.createElement('datalist');
            dl.id = 'pe-unidades-list';
            document.body.appendChild(dl);
        }
        if (!dl.dataset.peFullUnits) {
            dl.innerHTML = UNIDADES_COMPLETAS_PE.map(u => `<option value="${escPe(u)}"></option>`).join('');
            dl.dataset.peFullUnits = '1';
        }
    }

    function fmtFechaCortaYmdPe(ymd) {
        return String(ymd || '').replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3/$2/$1');
    }

    function clasificarUrgenciaEntregaPe(pedido) {
        if (!pedido.fechaEntrega) {
            return { atrasado: false, hoy: false, manana: false, etiqueta: 'Sin fecha' };
        }
        const d = new Date(pedido.fechaEntrega);
        if (isNaN(d.getTime())) return { atrasado: false, hoy: false, manana: false, etiqueta: 'Sin fecha' };

        const horaTxt = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
        const fechaTxt = d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });

        if (['entregado', 'cancelado'].includes(pedido.estadoOperativo)) {
            return { atrasado: false, hoy: false, manana: false, etiqueta: `📅 ${fechaTxt} ${horaTxt}` };
        }

        const ahora = new Date();
        const iniHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).getTime();
        const finHoy = iniHoy + 86400000 - 1;
        const finManana = finHoy + 86400000;
        const ts = d.getTime();

        if (ts < iniHoy || (ts < ahora.getTime() && pedido.estadoOperativo !== 'listo')) {
            return { atrasado: true, hoy: ts >= iniHoy && ts <= finHoy, manana: false, etiqueta: `⚠️ Atrasado (${fechaTxt} ${horaTxt})` };
        }
        if (ts >= iniHoy && ts <= finHoy) {
            return { atrasado: false, hoy: true, manana: false, etiqueta: `🔥 Hoy ${horaTxt}` };
        }
        if (ts > finHoy && ts <= finManana) {
            return { atrasado: false, hoy: false, manana: true, etiqueta: `📅 Mañana ${horaTxt}` };
        }
        return { atrasado: false, hoy: false, manana: false, etiqueta: `📅 ${fechaTxt} ${horaTxt}` };
    }

    /* ==========================================================================
       INTEGRACIÓN CON MEDIOS DE PAGO (RECARGOS, DESCUENTOS Y PLANES DE CUOTAS)
       ========================================================================== */
    function poblarSelectMediosPagoPe(selectEl, incluirCtaCte = false) {
        if (!selectEl) return;
        const valorPrev = selectEl.value;
        const habilitados = window.MediosPagoEngine?.obtenerMediosHabilitados?.() || [];
        let html = '';

        if (habilitados.length > 0) {
            html = habilitados.map(m => `<option value="${escPe(m.nombre)}">${escPe(m.nombre)}</option>`).join('');
        } else {
            html = `
                <option value="Efectivo">Efectivo</option>
                <option value="Transferencia / CBU / Alias">Transferencia / CBU / Alias</option>
                <option value="Tarjeta de débito">Tarjeta de débito</option>
                <option value="Tarjeta de crédito">Tarjeta de crédito</option>
            `;
        }
        if (incluirCtaCte) {
            html += `<option value="Cuenta Corriente">📒 Cuenta Corriente (Fiado)</option>`;
        }
        selectEl.innerHTML = html;
        if (valorPrev && Array.from(selectEl.options).some(o => o.value === valorPrev)) {
            selectEl.value = valorPrev;
        }
    }

    function actualizarUiAjusteMedioPe(prefix) {
        const isSena = prefix === 'sena';
        const inpMonto = document.getElementById(isSena ? 'pe-ed-sena-monto' : 'pe-cobro-monto');
        const selMedio = document.getElementById(isSena ? 'pe-ed-sena-medio' : 'pe-cobro-medio');
        const boxExtra = document.getElementById(isSena ? 'pe-ed-sena-mp-extra' : 'pe-cobro-mp-extra');
        const wrapCuotas = document.getElementById(isSena ? 'pe-ed-sena-cuotas-wrap' : 'pe-cobro-cuotas-wrap');
        const selCuotas = document.getElementById(isSena ? 'pe-ed-sena-cuotas' : 'pe-cobro-cuotas');
        const chkAuto = document.getElementById(isSena ? 'pe-ed-sena-regla-auto' : 'pe-cobro-regla-auto');
        const lblReal = document.getElementById(isSena ? 'pe-ed-sena-cobro-real' : 'pe-cobro-real-preview');

        if (!selMedio || !boxExtra) return;
        const medio = selMedio.value || 'Efectivo';
        const montoBase = Math.max(0, parseFloat(inpMonto?.value) || 0);

        if (medio === 'Cuenta Corriente' || !window.MediosPagoEngine) {
            boxExtra.style.display = 'none';
            return;
        }

        const planes = window.MediosPagoEngine.obtenerPlanesCuotas(medio, true) || [];
        const usaCuotas = planes.length > 0;

        if (usaCuotas && selCuotas && wrapCuotas) {
            const prevCt = selCuotas.value;
            selCuotas.innerHTML = planes.map(p => {
                const tag = p.recargoPct > 0 ? `+${p.recargoPct}%` : 'Sin interés';
                return `<option value="${p.cuotas}">${p.cuotas} ${p.cuotas === 1 ? 'pago' : 'cuotas'} (${tag})</option>`;
            }).join('');
            if (prevCt && Array.from(selCuotas.options).some(o => o.value === prevCt)) {
                selCuotas.value = prevCt;
            }
            wrapCuotas.style.display = 'flex';
        } else if (wrapCuotas) {
            wrapCuotas.style.display = 'none';
        }

        const cuotasSel = usaCuotas ? (parseInt(selCuotas?.value, 10) || 1) : 1;
        const aplicarAuto = chkAuto ? chkAuto.checked : true;
        const ajuste = window.MediosPagoEngine.calcularAjusteMedio(montoBase, medio, {
            aplicarReglaAutomatica: aplicarAuto,
            cuotas: cuotasSel
        });

        const mostrarBox = usaCuotas || ajuste.delta !== 0 || (window.MediosPagoEngine.buscarMedio(medio)?.modo !== 'sin_modificar');
        boxExtra.style.display = mostrarBox ? 'flex' : 'none';

        if (lblReal) {
            if (montoBase <= 0) {
                lblReal.textContent = usaCuotas ? `Plan ${cuotasSel} cuota(s) seleccionado` : '';
            } else if (usaCuotas && cuotasSel > 1) {
                const diffTxt = ajuste.delta > 0 ? ` (+${ajuste.porcentaje}% rec.)` : ' (Sin int.)';
                lblReal.textContent = `Cobro real: ${fmtArsPe(ajuste.totalFinal)} • ${cuotasSel}× ${fmtArsPe(ajuste.montoCuota)}${diffTxt}`;
            } else if (ajuste.delta > 0) {
                lblReal.textContent = `Cobro real: ${fmtArsPe(ajuste.totalFinal)} (+${ajuste.porcentaje}% recargo: +${fmtArsPe(ajuste.delta)})`;
            } else if (ajuste.delta < 0) {
                lblReal.textContent = `Cobro real: ${fmtArsPe(ajuste.totalFinal)} (-${ajuste.porcentaje}% desc.: -${fmtArsPe(Math.abs(ajuste.delta))})`;
            } else {
                lblReal.textContent = `Cobro real: ${fmtArsPe(ajuste.totalFinal)} (sin recargo)`;
            }
        }
    }

    /* ==========================================================================
       INTEGRACIÓN CONTABLE (FINANZAS_VENTAS SIN DUPLICAR) + INVENTARIO AL ENTREGAR
       ========================================================================== */
    function registrarCobroEnFinanzasYClientes(pedido, { monto, medio, esSena, cuotas = 1, aplicarReglaAutomatica = true }) {
        const montoClean = Math.max(0, Math.round((Number(monto) || 0) * 100) / 100);
        if (montoClean <= 0) return null;

        const turno = obtenerTurnoAbiertoPe();
        if (!turno) {
            alert('🔒 La caja está cerrada.\n\nAbrí un turno de caja en el POS (o desde el Dashboard) para poder cobrar señas, adelantos o pagos.');
            return null;
        }
        const fechaIso = new Date().toISOString();
        const pagoId = `pepg-${Date.now()}`;
        const ventaId = `vta-pe-${Date.now()}`;

        // Costo proporcional al cobro real (evita duplicar CMV entre seña y saldo)
        const totalPed = Math.max(1, Number(pedido.total) || 1);
        const costoTotalPed = Math.max(0, Number(pedido.costoEstimado) || 0);
        const costoProporcional = Math.round((costoTotalPed * Math.min(1, montoClean / totalPed)) * 100) / 100;

        const esCtaCte = medio === 'Cuenta Corriente';
        const etiquetaPago = esCtaCte
            ? `Fiado ${pedido.codigo}`
            : (esSena ? `Seña ${pedido.codigo}` : `Cobro ${pedido.codigo}`);

        // Si pasa a Cuenta Corriente, imputar débito en Clientes
        if (esCtaCte) {
            const clientes = leerJsonPe('cat_alogo_clientes_v1', []);
            let cli = clientes.find(c => pedido.clienteId && String(c.id) === String(pedido.clienteId));
            if (!cli && pedido.clienteNombre) {
                cli = clientes.find(c => String(c.nombre || '').trim().toLowerCase() === String(pedido.clienteNombre).trim().toLowerCase());
            }
            if (!cli) {
                alert('⚠️ Para pasar el saldo a Cuenta Corriente, el cliente debe estar registrado en el módulo Clientes.');
                return null;
            }
            const saldoPrev = Math.max(0, Number(cli.saldoActual ?? cli.deudaTotal ?? 0) || 0);
            const nuevoSaldo = Math.round((saldoPrev + montoClean) * 100) / 100;
            const cupoMax = Math.max(0, Number(cli.cupoMaximo ?? cli.limiteCredito ?? cli.cupo ?? 0) || 0);
            const bloqueadoCli = cli.habilitadoFiado === false || cli.bloqueado === true;

            if (bloqueadoCli || (cupoMax > 0 && nuevoSaldo > cupoMax + 0.01)) {
                const excedente = cupoMax > 0 ? Math.max(0, Math.round((nuevoSaldo - cupoMax) * 100) / 100) : 0;
                const okCupo = confirm(
                    `⚠️ ALERTA DE CUPO EN CUENTA CORRIENTE\n\n` +
                    `Cliente: ${cli.nombre}\n` +
                    `Deuda actual: ${fmtArsPe(saldoPrev)}\n` +
                    `Monto a fiar: ${fmtArsPe(montoClean)}\n` +
                    `Nuevo saldo: ${fmtArsPe(nuevoSaldo)}${cupoMax > 0 ? ` (Cupo máx.: ${fmtArsPe(cupoMax)} • Excede por ${fmtArsPe(excedente)})` : ''}\n\n` +
                    `¿Autorizás igualmente pasar este saldo a Cuenta Corriente?`
                );
                if (!okCupo) return null;
            }

            cli.saldoActual = nuevoSaldo;
            cli.deudaTotal = nuevoSaldo;
            cli.deuda = nuevoSaldo;
            if (!Array.isArray(cli.movimientos)) cli.movimientos = [];
            cli.movimientos.unshift({
                id: `mov-pe-${Date.now()}`,
                fecha: fechaIso,
                tipo: 'debito',
                concepto: `Pedido Especial ${pedido.codigo} — ${pedido.titulo}`,
                monto: montoClean,
                medio: 'Cuenta Corriente'
            });
            localStorage.setItem('cat_alogo_clientes_v1', JSON.stringify(clientes));
            if (Array.isArray(window.bovedaClientes)) window.bovedaClientes = clientes;
            pedido.clienteId = String(cli.id);
        }

        // Registrar entrada real en finanzas_ventas (solo por el monto cobrado HOY)
        const ventas = leerJsonPe('cat_alogo_pos_ventas_v1', []);
        const itemsPedido = Array.isArray(pedido.items) ? pedido.items : [];
        const resumenItemsTxt = itemsPedido
            .map(it => `${it.cantidad} ${it.unidad || 'u.'} ${it.descripcion}`)
            .join(' + ');
        const esPagoUnicoTotal = (pedido.pagos || []).length === 0 && Math.abs(montoClean - totalPed) <= 0.01 && itemsPedido.length > 0;

        const itemsParaTicket = esPagoUnicoTotal
            ? itemsPedido.map(it => ({
                prodId: it.prodId || null,
                sinStock: it.tipo !== 'inventario',
                nombre: it.descripcion || pedido.titulo,
                sku: it.sku || pedido.codigo,
                cantidad: Number(it.cantidad) || 1,
                precioUnit: Number(it.precioUnit) || 0,
                costoUnit: Number(it.costoUnit) || 0,
                unidadMedida: it.unidad || 'Unidad'
            }))
            : [{
                prodId: null,
                sinStock: true,
                nombre: resumenItemsTxt
                    ? `${etiquetaPago} • ${pedido.titulo} (${resumenItemsTxt})`
                    : `${etiquetaPago} • ${pedido.titulo}`,
                sku: pedido.codigo,
                cantidad: 1,
                precioUnit: montoClean,
                costoUnit: costoProporcional,
                unidadMedida: 'Unidad'
            }];

        const ajusteMp = (!esCtaCte && window.MediosPagoEngine)
            ? window.MediosPagoEngine.calcularAjusteMedio(montoClean, medio, {
                aplicarReglaAutomatica: aplicarReglaAutomatica !== false,
                cuotas: Math.max(1, parseInt(cuotas, 10) || 1)
            })
            : { totalFinal: montoClean, delta: 0, porcentaje: 0, cuotas: 1, montoCuota: montoClean };

        const montoCobradoReal = esCtaCte ? montoClean : ajusteMp.totalFinal;
        const recargoMonto = (!esCtaCte && ajusteMp.delta > 0) ? ajusteMp.delta : 0;
        const descuentoMonto = (!esCtaCte && ajusteMp.delta < 0) ? Math.abs(ajusteMp.delta) : 0;
        const cuotasFinal = (!esCtaCte && ajusteMp.cuotas > 1) ? ajusteMp.cuotas : 1;

        const pagoTicketObj = {
            medio,
            monto: montoCobradoReal,
            ...(cuotasFinal > 1 ? {
                cuotas: cuotasFinal,
                montoCuota: ajusteMp.montoCuota,
                recargoCuotasPct: ajusteMp.porcentaje
            } : {})
        };

        const pagadoDespues = esCtaCte
            ? (Number(pedido.montoPagado) || 0)
            : Math.round(((Number(pedido.montoPagado) || 0) + montoClean) * 100) / 100;
        const ctaCteDespues = esCtaCte
            ? Math.round(((Number(pedido.saldoEnCtaCte) || 0) + montoClean) * 100) / 100
            : (Number(pedido.saldoEnCtaCte) || 0);
        const saldoDespues = Math.max(0, Math.round((pedido.total - pagadoDespues - ctaCteDespues) * 100) / 100);
        const infoCuotasNota = cuotasFinal > 1 ? ` • ${cuotasFinal}× ${fmtArsPe(ajusteMp.montoCuota)}` : '';
        const notaFinanciera = (esCtaCte
            ? `Total: ${fmtArsPe(pedido.total)} • A Cta. Cte.: ${fmtArsPe(montoClean)}${saldoDespues > 0.01 ? ` • Resta: ${fmtArsPe(saldoDespues)}` : ''}`
            : (saldoDespues > 0.01
                ? `Total: ${fmtArsPe(pedido.total)} • Resta abonar: ${fmtArsPe(saldoDespues)}`
                : `Total: ${fmtArsPe(pedido.total)} • Pedido saldado`)) + infoCuotasNota;

        const ticketVenta = {
            id: ventaId,
            numeroTicket: `${pedido.codigo}-${esSena ? 'S' : 'P'}${((pedido.pagos || []).length + 1)}`,
            fecha: fechaIso,
            turnoId: turno ? String(turno.id) : null,
            operador: obtenerOperadorPe(),
            clienteId: pedido.clienteId || null,
            clienteNombre: pedido.clienteNombre || 'Consumidor Final',
            clienteTelefono: pedido.clienteWhatsapp || '',
            items: itemsParaTicket,
            subtotal: montoClean,
            descuentoPct: descuentoMonto > 0 ? ajusteMp.porcentaje : 0,
            descuentoMonto,
            recargoPct: recargoMonto > 0 ? ajusteMp.porcentaje : 0,
            recargoMonto,
            total: montoCobradoReal,
            costoTotal: costoProporcional,
            pagos: [pagoTicketObj],
            deudaGenerada: esCtaCte ? montoClean : 0,
            estado: 'completada',
            canal: 'pos',
            origen: 'pc',
            tipoOperacion: 'pedido_especial',
            pedidoEspecialId: pedido.id,
            nota: notaFinanciera
        };

        ventas.unshift(ticketVenta);
        localStorage.setItem('cat_alogo_pos_ventas_v1', JSON.stringify(ventas));

        const registroPago = {
            id: pagoId,
            ventaId,
            fecha: fechaIso,
            tipo: esCtaCte ? 'cta_cte' : (esSena ? 'sena' : 'saldo'),
            monto: montoClean,
            montoCobrado: montoCobradoReal,
            cuotas: cuotasFinal,
            recargoMonto,
            descuentoMonto,
            medio,
            turnoId: turno ? String(turno.id) : null
        };

        if (!Array.isArray(pedido.pagos)) pedido.pagos = [];
        pedido.pagos.push(registroPago);

        if (esCtaCte) {
            pedido.saldoEnCtaCte = Math.round(((Number(pedido.saldoEnCtaCte) || 0) + montoClean) * 100) / 100;
        } else {
            pedido.montoPagado = Math.round(((Number(pedido.montoPagado) || 0) + montoClean) * 100) / 100;
        }

        pedido.saldoPendiente = Math.max(0, Math.round((pedido.total - (pedido.montoPagado || 0) - (pedido.saldoEnCtaCte || 0)) * 100) / 100);
        pedido.estadoFinanciero = calcularEstadoFinancieroPe(pedido);
        if (!Array.isArray(pedido.historial)) pedido.historial = [];
        pedido.historial.push({
            fecha: fechaIso,
            accion: `${esCtaCte ? 'Saldo a Cta. Cte.' : (esSena ? 'Seña cobrada' : 'Pago registrado')}: ${fmtArsPe(montoClean)} (${medio})`
        });

        window.CatAlogoSync?.procesarColaPendiente?.();
        return registroPago;
    }

    function descontarStockInventarioAlEntregarPe(pedido) {
        if (pedido.stockDescontado) return 0;
        const itemsInv = (pedido.items || []).filter(it => it.tipo === 'inventario' && it.prodId);
        if (itemsInv.length === 0) {
            pedido.stockDescontado = true;
            return 0;
        }

        const productos = leerJsonPe('cat_alogo_productos_v1', []);
        let descontados = 0;

        itemsInv.forEach(it => {
            const prod = productos.find(p => String(p.id) === String(it.prodId));
            if (!prod) return;
            const cant = Math.max(0, Number(it.cantidad) || 0);
            if (cant <= 0) return;

            if (it.varIdx !== null && it.varIdx !== undefined && Array.isArray(prod.variantesDetalle) && prod.variantesDetalle[it.varIdx]) {
                const actV = Number(prod.variantesDetalle[it.varIdx].stock) || 0;
                prod.variantesDetalle[it.varIdx].stock = Math.max(0, Math.round((actV - cant) * 1000) / 1000);
                prod.stock = Math.round(prod.variantesDetalle.reduce((a, v) => a + (Number(v.stock) || 0), 0) * 1000) / 1000;
            } else {
                const act = Number(prod.stock) || 0;
                prod.stock = Math.max(0, Math.round((act - cant) * 1000) / 1000);
            }
            prod.actualizadoEn = new Date().toISOString();
            descontados++;
        });

        if (descontados > 0) {
            window.bovedaProductos = productos;
            if (typeof window.guardarBovedaLocal === 'function') window.guardarBovedaLocal();
            else localStorage.setItem('cat_alogo_productos_v1', JSON.stringify(productos));
        }

        pedido.stockDescontado = true;
        if (!Array.isArray(pedido.historial)) pedido.historial = [];
        pedido.historial.push({
            fecha: new Date().toISOString(),
            accion: descontados > 0
                ? `Stock descontado en Inventario (${descontados} producto/s)`
                : 'Entrega confirmada'
        });
        return descontados;
    }

    function cancelarPedidoConDevolucion(pedidoId) {
        const pedidos = obtenerPedidosEspeciales();
        const ped = pedidos.find(p => String(p.id) === String(pedidoId));
        if (!ped) return;

        const motivo = prompt(`¿Motivo de cancelación del pedido ${ped.codigo} (${ped.titulo})?`, 'Cancelado por el cliente');
        if (motivo === null) return;

        const pagado = Math.max(0, Number(ped.montoPagado) || 0);
        let devolvio = false;
        let medioDev = 'Efectivo';

        if (pagado > 0) {
            devolvio = confirm(
                `Este pedido tiene ${fmtArsPe(pagado)} cobrados de seña/pago.\n\n` +
                `¿Querés registrar la DEVOLUCIÓN de ${fmtArsPe(pagado)} como egreso de caja en Finanzas?`
            );
            if (devolvio) {
                const turno = obtenerTurnoAbiertoPe();
                if (!turno) {
                    alert('🔒 La caja está cerrada.\n\nAbrí un turno de caja para poder registrar la devolución de la seña como egreso.');
                    return;
                }
                const inpMed = prompt('Medio de devolución (Efectivo / QR / Transferencia):', 'Efectivo');
                if (inpMed && inpMed.trim()) medioDev = inpMed.trim();

                const movs = leerJsonPe('cat_alogo_fin_movimientos_v1', []);
                movs.unshift({
                    id: `finmov-devpe-${Date.now()}`,
                    tipo: 'gasto',
                    monto: pagado,
                    medio: medioDev,
                    categoria: 'Devolución de Seña',
                    concepto: `Devolución ${ped.codigo} — ${ped.clienteNombre} (${motivo.trim() || 'Cancelación'})`,
                    fecha: new Date().toISOString(),
                    cajaId: turno ? String(turno.id) : null
                });
                localStorage.setItem('cat_alogo_fin_movimientos_v1', JSON.stringify(movs));
            }
        }

        ped.estadoOperativo = 'cancelado';
        ped.saldoPendiente = 0;
        ped.updatedAtMs = Date.now();
        if (!Array.isArray(ped.historial)) ped.historial = [];
        ped.historial.push({
            fecha: new Date().toISOString(),
            accion: `Pedido cancelado (${motivo.trim() || 'Sin motivo'})${devolvio ? ` • Seña devuelta: ${fmtArsPe(pagado)} (${medioDev})` : ''}`
        });

        guardarPedidosEspeciales(pedidos);
        window.CatAlogoSync?.procesarColaPendiente?.();
        cerrarModalPe('modal-pe-ficha');
        renderizarTodoPedidosEspeciales();
    }

    function eliminarPedidoEspecialPc(pedidoId) {
        const pedidos = obtenerPedidosEspeciales();
        const ped = pedidos.find(p => String(p.id) === String(pedidoId));
        if (!ped) return;

        const saldo = Math.max(0, Number(ped.saldoPendiente) || 0);
        const avisoSaldo = (ped.estadoOperativo === 'entregado' && saldo > 0.01)
            ? `\n\n⚠️ ATENCIÓN: Este pedido todavía tiene un SALDO PENDIENTE de ${fmtArsPe(saldo)}.`
            : '';

        const ok = confirm(
            `¿Eliminar definitivamente ${ped.codigo} (${ped.titulo}) del historial?${avisoSaldo}\n\n` +
            `Los pagos ya cobrados se conservan intactos en Finanzas.`
        );
        if (!ok) return;

        const restantes = pedidos.filter(p => String(p.id) !== String(pedidoId));
        guardarPedidosEspeciales(restantes);
        window.CatAlogoSync?.procesarColaPendiente?.();
        cerrarModalPe('modal-pe-ficha');
        renderizarTodoPedidosEspeciales();
    }

    function vaciarHistorialEspecialesPc() {
        const pedidos = obtenerPedidosEspeciales();
        const elegibles = pedidos.filter(p =>
            p.estadoOperativo === 'cancelado' ||
            (p.estadoOperativo === 'entregado' && (Number(p.saldoPendiente) || 0) <= 0.01)
        );
        if (elegibles.length === 0) {
            alert('No hay pedidos cancelados o entregados con saldo $0 para limpiar.');
            return;
        }
        const ok = confirm(
            `¿Eliminar ${elegibles.length} pedido(s) cancelados o entregados y saldados ($0) del historial?\n\n` +
            `Los pedidos entregados con saldo pendiente NO se borran y tus registros de Finanzas quedan intactos.`
        );
        if (!ok) return;

        const idsBorrar = new Set(elegibles.map(p => String(p.id)));
        guardarPedidosEspeciales(pedidos.filter(p => !idsBorrar.has(String(p.id))));
        window.CatAlogoSync?.procesarColaPendiente?.();
        renderizarTodoPedidosEspeciales();
    }

    /* ==========================================================================
       2 COMPROBANTES TÉRMICOS 80MM (TICKET CLIENTE + ORDEN INTERNA DE TRABAJO)
       ========================================================================== */
    function emitirPdf80mmLineas(lineas, nombreArchivo) {
        const jsPDFCtor = window.jspdf?.jsPDF;
        if (!jsPDFCtor) {
            alert('No se cargó jsPDF para generar el comprobante 80mm.');
            return;
        }
        const alto = Math.max(100, lineas.length * 4.4 + 16);
        const doc = new jsPDFCtor({ orientation: 'p', unit: 'mm', format: [80, alto] });
        doc.setFont('courier', 'normal');
        doc.setFontSize(7.4);
        let y = 8;
        lineas.forEach(l => { doc.text(String(l || ''), 4, y); y += 4.3; });
        doc.save(nombreArchivo);
    }

    function pad80(a, b) {
        const sB = String(b || '');
        const sA = String(a || '').slice(0, Math.max(1, 38 - sB.length));
        return sA + ' '.repeat(Math.max(1, 40 - sA.length - sB.length)) + sB;
    }

    function descargarTicketClientePe80mm(ped) {
        const comercio = obtenerComercioPe().toUpperCase();
        const entregaTxt = ped.fechaEntrega
            ? new Date(ped.fechaEntrega).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
            : 'A coordinar';

        const lineas = [
            `  ${comercio.slice(0, 34)}`,
            `   COMPROBANTE DE PEDIDO ${ped.codigo}`,
            '========================================',
            `Fecha:   ${new Date(ped.fechaCreacion).toLocaleDateString('es-AR')}`,
            `Cliente: ${String(ped.clienteNombre || '').slice(0, 29)}`,
            `Entrega: ${entregaTxt}`,
            '----------------------------------------',
            `Trabajo: ${String(ped.titulo || '').slice(0, 29)}`,
            '----------------------------------------'
        ];

        (ped.items || []).forEach(it => {
            lineas.push(`${String(it.descripcion || '').slice(0, 38)}`);
            lineas.push(pad80(`  ${it.cantidad} ${it.unidad || 'u.'} x ${fmtArsPe(it.precioUnit)}`, fmtArsPe(it.subtotal)));
        });

        lineas.push(
            '========================================',
            pad80('TOTAL PEDIDO:', fmtArsPe(ped.total)),
            pad80('SENA / PAGADO:', fmtArsPe(ped.montoPagado || 0)),
            pad80('SALDO PENDIENTE:', fmtArsPe(ped.saldoPendiente || 0)),
            '----------------------------------------',
            ' Presente este comprobante al retirar.',
            '       Gracias por su compra!'
        );
        emitirPdf80mmLineas(lineas, `comprobante-${ped.codigo.toLowerCase()}-80mm.pdf`);
    }

    function descargarOrdenInternaPe80mm(ped) {
        const entregaTxt = ped.fechaEntrega
            ? new Date(ped.fechaEntrega).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
            : 'Sin fecha';

        const lineas = [
            '      *** ORDEN INTERNA TRABAJO ***',
            pad80(`CODIGO: ${ped.codigo}`, `ORIG: ${String(ped.origen || '').toUpperCase()}`),
            '========================================',
            `CLIENTE:  ${String(ped.clienteNombre || '').slice(0, 28)}`,
            `WHATSAPP: ${String(ped.clienteWhatsapp || '-').slice(0, 28)}`,
            `ENTREGA:  ${entregaTxt}`,
            `RESP.:    ${String(ped.responsable || 'Sin asignar').slice(0, 28)}`,
            ...(ped.rubroId ? [`RUBRO:    ${String(resolverInfoRubroPe(ped.rubroId, ped.rubroNombre).label).replace(/[^\x20-\x7EÀ-ÿ]/g, '').trim().slice(0, 28)}`] : []),
            '----------------------------------------',
            `TRABAJO: ${String(ped.titulo || '').slice(0, 30)}`,
            '----------------------------------------'
        ];

        (ped.items || []).forEach((it, i) => {
            const tag = it.tipo === 'inventario' ? '[STOCK]' : '[ESP]';
            lineas.push(`${i + 1}. ${tag} ${String(it.descripcion || '').slice(0, 28)}`);
            lineas.push(`   Cantidad: ${it.cantidad} ${it.unidad || 'u.'}`);
        });

        if (ped.especificaciones) {
            lineas.push('----------------------------------------', 'ESPECIFICACIONES:', String(ped.especificaciones).slice(0, 38));
        }
        if (ped.refArchivo) {
            lineas.push('ARCHIVO / REF.:', String(ped.refArchivo).slice(0, 38));
        }
        if (ped.notaInterna) {
            lineas.push('NOTA PRIVADA:', String(ped.notaInterna).slice(0, 38));
        }

        lineas.push(
            '========================================',
            pad80('ESTADO PAGO:', (ESTADOS_FIN_META[ped.estadoFinanciero]?.label || '').replace(/[^\x20-\x7E]/g, '').trim()),
            pad80('SALDO A COBRAR:', fmtArsPe(ped.saldoPendiente || 0))
        );
        emitirPdf80mmLineas(lineas, `orden-interna-${ped.codigo.toLowerCase()}-80mm.pdf`);
    }

    /* ==========================================================================
       RENDERIZADO PRINCIPAL (KPIs, BADGE SIDEBAR, TARJETAS Y AGENDA)
       ========================================================================== */
    function actualizarBadgePedidosEspeciales() {
        window.CatAlogoAlertasSidebar?.actualizar?.();
    }

    function construirTarjetaPedidoHtml(ped, cfgOpt = null, modoMulti = false) {
        const cfg = cfgOpt || obtenerConfigPe();
        const opMeta = ESTADOS_OP_META[ped.estadoOperativo] || ESTADOS_OP_META.pendiente;
        const finKey = calcularEstadoFinancieroPe(ped);
        const finMeta = ESTADOS_FIN_META[finKey] || ESTADOS_FIN_META.sin_pago;
        const urg = clasificarUrgenciaEntregaPe(ped);
        const presupAnt = calcularAntiguedadPresupuestoPe(ped);
        const clsCard = urg.atrasado
            ? 'is-late'
            : ((urg.hoy || presupAnt.vencido) ? 'is-today' : (ped.estadoOperativo === 'listo' ? 'is-ready' : ''));

        let rubroPillHtml = '';
        if (ped.rubroId) {
            const rInfo = resolverInfoRubroPe(ped.rubroId, ped.rubroNombre, cfg);
            rubroPillHtml = `<span class="pe-rubro-pill" style="--pe-rubro-color:${escPe(rInfo.color)};" title="${escPe(rInfo.label)}">${escPe(rInfo.label)}</span>`;
        } else if (modoMulti) {
            rubroPillHtml = `<span class="pe-rubro-pill is-none" title="Pedido sin rubro asignado">📌 Sin rubro</span>`;
        }

        const btnAvanzar = opMeta.next
            ? `<button type="button" class="pe-btn pe-btn-primary pe-btn-xs" data-pe-act="avanzar" data-pe-id="${escPe(ped.id)}">${opMeta.nextLabel}</button>`
            : '';
        const btnCobrar = (ped.saldoPendiente > 0.01 && ped.estadoOperativo !== 'cancelado')
            ? `<button type="button" class="pe-btn pe-btn-blue pe-btn-xs" data-pe-act="cobrar" data-pe-id="${escPe(ped.id)}">💵 Cobrar</button>`
            : '';
        const btnEliminar = ['entregado', 'cancelado', 'presupuesto'].includes(ped.estadoOperativo)
            ? `<button type="button" class="pe-btn pe-btn-danger pe-btn-xs" data-pe-act="eliminar" data-pe-id="${escPe(ped.id)}" title="Eliminar">🗑️</button>`
            : '';

        return `
            <article class="pe-order-card ${clsCard}">
                <div class="pe-card-top">
                    <div class="pe-card-top-left">
                        <span class="pe-code">${escPe(ped.codigo)}</span>
                        ${rubroPillHtml}
                    </div>
                    <div class="pe-badges-pair">
                        <span class="pe-badge pe-op-${escPe(ped.estadoOperativo)}">${opMeta.label}</span>
                        ${presupAnt.vencido ? `<span class="pe-badge pe-fin-parcial">⏳ ${presupAnt.dias}d sin confirmar</span>` : ''}
                        <span class="pe-badge pe-fin-${escPe(finKey)}">${finMeta.label}</span>
                    </div>
                </div>

                <h4 class="pe-card-title">${escPe(ped.titulo)}</h4>

                <div class="pe-card-meta">
                    <span>👤 <strong>${escPe(ped.clienteNombre)}</strong></span>
                    <span>${urg.etiqueta}</span>
                    <span>🧾 ${(ped.items || []).length} ít.</span>
                </div>

                ${(ped.especificaciones || ped.refArchivo) ? `
                    <div class="pe-card-spec">
                        ${ped.especificaciones ? `<div>${escPe(ped.especificaciones)}</div>` : ''}
                        ${ped.refArchivo ? `<div>📎 <strong>${escPe(ped.refArchivo)}</strong></div>` : ''}
                    </div>
                ` : ''}

                <div class="pe-card-money">
                    <div><span>Total</span><strong>${fmtArsPe(ped.total)}</strong></div>
                    <div><span>Pagado</span><strong class="text-emerald">${fmtArsPe(ped.montoPagado || 0)}</strong></div>
                    <div><span>Saldo</span><strong class="${(ped.saldoPendiente || 0) > 0 ? 'text-danger' : 'text-emerald'}">${fmtArsPe(ped.saldoPendiente || 0)}</strong></div>
                </div>

                <div class="pe-card-actions">
                    ${btnAvanzar}
                    ${btnCobrar}
                    <button type="button" class="pe-btn pe-btn-light pe-btn-xs" data-pe-act="ficha" data-pe-id="${escPe(ped.id)}">📋 Ficha</button>
                    <button type="button" class="pe-btn pe-btn-whatsapp pe-btn-xs" data-pe-act="wa" data-pe-id="${escPe(ped.id)}" title="Avisar por WhatsApp">💬</button>
                    <button type="button" class="pe-btn pe-btn-light pe-btn-xs" data-pe-act="ticket" data-pe-id="${escPe(ped.id)}" title="Comprobante 80mm Cliente">🧾</button>
                    <button type="button" class="pe-btn pe-btn-light pe-btn-xs" data-pe-act="duplicar" data-pe-id="${escPe(ped.id)}" title="Duplicar pedido">🔁</button>
                    ${btnEliminar}
                </div>
            </article>
        `;
    }

    function renderizarTodoPedidosEspeciales() {
        if (!document.getElementById('pe-module-root')) return;

        const cfg = obtenerConfigPe();
        const pedidos = obtenerPedidosEspeciales();
        const st = window.peState;

        const modoMulti = esModoMultiRubroPe(cfg, pedidos);
        const btnPerfil = document.getElementById('btn-pe-perfil-pill');
        if (btnPerfil) {
            const activos = cfg.rubrosActivos || [];
            if (activos.length === 0) {
                btnPerfil.textContent = '🏷️ Rubros: General (sin separar)';
            } else if (activos.length === 1) {
                const info = resolverInfoRubroPe(activos[0], '', cfg);
                btnPerfil.textContent = `Perfil: ${info.label}`;
            } else {
                const defInfo = resolverInfoRubroPe(obtenerRubroDefaultPe(cfg), '', cfg);
                btnPerfil.textContent = `🏷️ ${activos.length} Rubros activos (⭐ ${defInfo.label})`;
            }
        }

        // KPIs accionables (Saldo por cobrar incluye activos + entregados con deuda)
        let cntHoy = 0, cntAtrasados = 0, cntListos = 0, saldoTotal = 0, cntEntregadosDeuda = 0;
        let cntActivos = 0, cntPresup = 0, cntHist = 0;

        pedidos.forEach(p => {
            const op = p.estadoOperativo;
            if (op === 'presupuesto') cntPresup++;
            else if (op === 'entregado' || op === 'cancelado') cntHist++;
            else cntActivos++;

            if (['pendiente', 'en_proceso', 'listo'].includes(op)) {
                const u = clasificarUrgenciaEntregaPe(p);
                if (u.hoy) cntHoy++;
                if (u.atrasado) cntAtrasados++;
                if (op === 'listo') cntListos++;
            }

            if (['pendiente', 'en_proceso', 'listo', 'entregado'].includes(op)) {
                const saldoPed = Math.max(0, Number(p.saldoPendiente) || 0);
                saldoTotal += saldoPed;
                if (op === 'entregado' && saldoPed > 0.01) cntEntregadosDeuda++;
            }
        });

        const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
        setTxt('pe-kpi-hoy', cntHoy);
        setTxt('pe-kpi-atrasados', cntAtrasados);
        setTxt('pe-kpi-listos', cntListos);
        setTxt('pe-kpi-saldo', fmtArsPe(saldoTotal));
        setTxt(
            'pe-kpi-activos-sub',
            cntEntregadosDeuda > 0
                ? `${cntActivos} activo(s) • ${cntEntregadosDeuda} entregado(s) impago(s)`
                : `${cntActivos} pedido(s) activos`
        );
        setTxt('pe-cnt-activos', cntActivos);
        setTxt('pe-cnt-presupuestos', cntPresup);
        setTxt('pe-cnt-historial', cntHist);

        document.getElementById('pe-card-atrasados')?.classList.toggle('has-alert', cntAtrasados > 0);
        document.querySelectorAll('[data-pe-quick]').forEach(btn => {
            btn.classList.toggle('is-active', btn.getAttribute('data-pe-quick') === st.quickFilter);
        });
        document.querySelectorAll('#pe-main-tabs .pe-tab').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-petab') === st.tabActiva);
        });

        const hayFiltros = Boolean(st.quickFilter || st.busqueda.trim() || st.filtroOp !== 'todos' || st.filtroFin !== 'todos' || st.filtroRubro !== 'todos');
        const btnLimpiar = document.getElementById('btn-pe-limpiar-filtros');
        if (btnLimpiar) btnLimpiar.style.display = hayFiltros ? 'inline-flex' : 'none';

        // Filtrado base (antes del filtro de rubro para calcular conteos reales por pestaña)
        const q = st.busqueda.trim().toLowerCase();
        const filtradosBase = pedidos.filter(p => {
            const op = p.estadoOperativo;
            const fin = calcularEstadoFinancieroPe(p);
            const u = clasificarUrgenciaEntregaPe(p);

            if (st.quickFilter === 'hoy' && !(u.hoy && ['pendiente', 'en_proceso', 'listo'].includes(op))) return false;
            if (st.quickFilter === 'atrasados' && !u.atrasado) return false;
            if (st.quickFilter === 'listos' && op !== 'listo') return false;
            if (st.quickFilter === 'con_saldo' && !((Number(p.saldoPendiente) || 0) > 0.01 && op !== 'cancelado')) return false;

            if (!st.quickFilter) {
                if ((st.tabActiva === 'activos' || st.tabActiva === 'agenda') && !['pendiente', 'en_proceso', 'listo'].includes(op)) return false;
                if (st.tabActiva === 'presupuestos' && op !== 'presupuesto') return false;
                if (st.tabActiva === 'historial' && !['entregado', 'cancelado'].includes(op)) return false;
            }

            if (st.filtroOp !== 'todos' && op !== st.filtroOp) return false;
            if (st.filtroFin !== 'todos' && fin !== st.filtroFin) return false;

            if (q) {
                const itemsTxt = (p.items || []).map(i => i.descripcion || '').join(' ');
                const rInfo = p.rubroId ? resolverInfoRubroPe(p.rubroId, p.rubroNombre, cfg).label : '';
                const corpus = `${p.codigo} ${p.clienteNombre} ${p.clienteWhatsapp} ${p.titulo} ${p.especificaciones} ${p.refArchivo} ${rInfo} ${itemsTxt}`.toLowerCase();
                if (!corpus.includes(q)) return false;
            }
            return true;
        });

        // Renderizar barra de chips de rubro + switch "Agrupar por rubro"
        const rubrosBar = document.getElementById('pe-rubros-filter-bar');
        if (rubrosBar) {
            if (!modoMulti) {
                rubrosBar.style.display = 'none';
                st.filtroRubro = 'todos';
            } else {
                const conteosRub = new Map();
                let cntSinRubro = 0;
                filtradosBase.forEach(p => {
                    const rId = String(p.rubroId || '').trim();
                    if (!rId) cntSinRubro++;
                    else conteosRub.set(rId, (conteosRub.get(rId) || 0) + 1);
                });

                const idsChips = [];
                const seen = new Set();
                (cfg.rubrosActivos || []).forEach(id => {
                    const s = String(id);
                    if (!seen.has(s)) { seen.add(s); idsChips.push(s); }
                });
                conteosRub.forEach((_, id) => {
                    if (!seen.has(id)) { seen.add(id); idsChips.push(id); }
                });

                if (st.filtroRubro !== 'todos' && st.filtroRubro !== '__sin_rubro__' && !seen.has(st.filtroRubro)) {
                    st.filtroRubro = 'todos';
                }

                let chipsHtml = `
                    <button type="button" class="pe-rubro-chip ${st.filtroRubro === 'todos' ? 'active' : ''}" data-perubro="todos">
                        Todos <span class="pe-rubro-chip-cnt">${filtradosBase.length}</span>
                    </button>
                `;
                idsChips.forEach(rId => {
                    const info = resolverInfoRubroPe(rId, '', cfg);
                    const cnt = conteosRub.get(rId) || 0;
                    const sufInactivo = !info.activo ? ' (inactivo)' : '';
                    chipsHtml += `
                        <button type="button" class="pe-rubro-chip ${st.filtroRubro === rId ? 'active' : ''}" data-perubro="${escPe(rId)}" style="--pe-rubro-color:${escPe(info.color)};">
                            ${escPe(info.label)}${sufInactivo} <span class="pe-rubro-chip-cnt">${cnt}</span>
                        </button>
                    `;
                });
                if (cntSinRubro > 0) {
                    chipsHtml += `
                        <button type="button" class="pe-rubro-chip ${st.filtroRubro === '__sin_rubro__' ? 'active' : ''}" data-perubro="__sin_rubro__" style="--pe-rubro-color:#64748b;">
                            📌 Sin rubro <span class="pe-rubro-chip-cnt">${cntSinRubro}</span>
                        </button>
                    `;
                }

                const ladoDerecho = (st.tabActiva === 'agenda' && !st.quickFilter)
                    ? `<span class="pe-agenda-priority-hint">📅 Prioridad: fecha y hora de entrega</span>`
                    : `<button type="button" class="pe-group-toggle-btn ${cfg.agruparPorRubro ? 'active' : ''}" id="btn-pe-toggle-agrupar" title="Separar visualmente los pedidos en grupos por rubro">
                            ${cfg.agruparPorRubro ? '📂 Agrupado por rubro ✓' : '📂 Agrupar por rubro'}
                       </button>`;

                rubrosBar.innerHTML = `<div class="pe-rubros-chips">${chipsHtml}</div>${ladoDerecho}`;
                rubrosBar.style.display = 'flex';
            }
        }

        // Aplicar filtro de rubro seleccionado
        const filtrados = filtradosBase.filter(p => {
            if (st.filtroRubro === 'todos') return true;
            if (st.filtroRubro === '__sin_rubro__') return !p.rubroId;
            return String(p.rubroId || '') === String(st.filtroRubro);
        });

        // Ordenar: atrasados y fecha entrega más próxima primero
        filtrados.sort((a, b) => {
            const tA = a.fechaEntrega ? new Date(a.fechaEntrega).getTime() : Infinity;
            const tB = b.fechaEntrega ? new Date(b.fechaEntrega).getTime() : Infinity;
            if (st.tabActiva === 'historial') return (new Date(b.fechaCreacion).getTime() || 0) - (new Date(a.fechaCreacion).getTime() || 0);
            if (tA !== tB) return tA - tB;
            return (new Date(b.fechaCreacion).getTime() || 0) - (new Date(a.fechaCreacion).getTime() || 0);
        });

        const listCont = document.getElementById('pe-main-list');
        if (!listCont) return;

        if (filtrados.length === 0) {
            listCont.innerHTML = `
                <div class="pe-card" style="text-align:center; padding:2.5rem 1.2rem; color:#64748b;">
                    <div style="font-size:2.2rem; margin-bottom:0.4rem;">📋</div>
                    <strong>No hay pedidos especiales en esta vista</strong>
                    <p style="margin:0.3rem 0 0; font-size:0.8rem;">Hacé clic en <strong>➕ Nuevo Pedido Especial</strong> para cargar un encargo, cuadernillo o servicio a medida.</p>
                </div>
            `;
            actualizarBadgePedidosEspeciales();
            return;
        }

        const renderCard = (ped) => construirTarjetaPedidoHtml(ped, cfg, modoMulti);

        if (st.tabActiva === 'agenda' && !st.quickFilter) {
            const grupos = { atrasados: [], hoy: [], manana: [], proximos: [], sinFecha: [] };
            filtrados.forEach(p => {
                const u = clasificarUrgenciaEntregaPe(p);
                if (u.atrasado) grupos.atrasados.push(p);
                else if (u.hoy) grupos.hoy.push(p);
                else if (u.manana) grupos.manana.push(p);
                else if (p.fechaEntrega) grupos.proximos.push(p);
                else grupos.sinFecha.push(p);
            });

            const sec = (titulo, arr, cls = '') => arr.length === 0 ? '' : `
                <div>
                    <div class="pe-agenda-group-title ${cls}">${titulo} (${arr.length})</div>
                    <div class="pe-cards-grid">${arr.map(renderCard).join('')}</div>
                </div>
            `;

            listCont.innerHTML =
                sec('⚠️ Atrasados', grupos.atrasados, 'is-late') +
                sec('🔥 Para Hoy', grupos.hoy, 'is-today') +
                sec('📅 Para Mañana', grupos.manana) +
                sec('🗓️ Próximos Días', grupos.proximos) +
                sec('📌 Sin Fecha Definida', grupos.sinFecha);
        } else {
            const barraLimpiar = (st.tabActiva === 'historial' && !st.quickFilter)
                ? `<div style="display:flex; justify-content:flex-end;">
                    <button type="button" class="pe-btn pe-btn-danger pe-btn-xs" data-pe-act="vaciar-historial">
                        🧹 Limpiar saldados y cancelados
                    </button>
                </div>`
                : '';

            if (modoMulti && cfg.agruparPorRubro && st.filtroRubro === 'todos') {
                const mapaGrupos = new Map();
                filtrados.forEach(p => {
                    const key = String(p.rubroId || '').trim() || '__sin_rubro__';
                    if (!mapaGrupos.has(key)) mapaGrupos.set(key, []);
                    mapaGrupos.get(key).push(p);
                });

                const ordenKeys = [];
                (cfg.rubrosActivos || []).forEach(id => {
                    const s = String(id);
                    if (mapaGrupos.has(s) && !ordenKeys.includes(s)) ordenKeys.push(s);
                });
                mapaGrupos.forEach((_, k) => {
                    if (k !== '__sin_rubro__' && !ordenKeys.includes(k)) ordenKeys.push(k);
                });
                if (mapaGrupos.has('__sin_rubro__')) ordenKeys.push('__sin_rubro__');

                const gruposHtml = ordenKeys.map(k => {
                    const arr = mapaGrupos.get(k) || [];
                    const info = k === '__sin_rubro__'
                        ? { label: '📌 Sin rubro / General', color: '#64748b' }
                        : resolverInfoRubroPe(k, arr[0]?.rubroNombre, cfg);
                    const saldoGrp = arr.reduce((a, x) => a + Math.max(0, Number(x.saldoPendiente) || 0), 0);
                    return `
                        <div class="pe-rubro-group-section">
                            <div class="pe-rubro-group-header" style="--pe-rubro-color:${escPe(info.color)};">
                                <span>${escPe(info.label)} (${arr.length})</span>
                                <span class="pe-rubro-group-meta">${saldoGrp > 0 ? `Saldo grupo: ${fmtArsPe(saldoGrp)}` : `${arr.length} pedido(s)`}</span>
                            </div>
                            <div class="pe-cards-grid">${arr.map(renderCard).join('')}</div>
                        </div>
                    `;
                }).join('');

                listCont.innerHTML = `${barraLimpiar}${gruposHtml}`;
            } else {
                listCont.innerHTML = `${barraLimpiar}<div class="pe-cards-grid">${filtrados.map(renderCard).join('')}</div>`;
            }
        }

        actualizarBadgePedidosEspeciales();
    }

    /* ==========================================================================
       MODAL 1: ALTA / EDICIÓN / DUPLICAR PEDIDO (COTIZADOR CON SNAPSHOT)
       ========================================================================== */
    function abrirModalPe(id) {
        const el = document.getElementById(id);
        if (el) { el.classList.add('active'); el.setAttribute('aria-hidden', 'false'); }
    }
    function cerrarModalPe(id) {
        const el = document.getElementById(id);
        if (el) { el.classList.remove('active'); el.setAttribute('aria-hidden', 'true'); }
    }

    function poblarClientesEnEditorPe() {
        const sel = document.getElementById('pe-ed-cliente-select');
        if (!sel) return;
        const clientes = leerJsonPe('cat_alogo_clientes_v1', []);
        let html = `<option value="">👤 Elegir de Clientes...</option>`;
        clientes.forEach(c => {
            html += `<option value="${escPe(c.id)}">${escPe(c.nombre)}${c.telefono ? ` (${escPe(c.telefono)})` : ''}</option>`;
        });
        sel.innerHTML = html;
    }

    function abrirEditorPedidoEspecial(pedidoExistente = null, esDuplicado = false) {
        poblarClientesEnEditorPe();
        const form = document.getElementById('form-pe-editor');
        form?.reset();

        const esEdicion = Boolean(pedidoExistente && !esDuplicado);
        window.peState.editandoId = esEdicion ? pedidoExistente.id : null;
        window.peState.itemsEdicion = pedidoExistente
            ? (pedidoExistente.items || []).map(it => ({ ...it }))
            : [];

        document.getElementById('pe-editor-title').textContent = esEdicion
            ? `✏️ Editando ${pedidoExistente.codigo}`
            : (esDuplicado ? `🔁 Duplicando ${pedidoExistente.codigo}` : '➕ Nuevo Pedido Especial');

        const senaBox = document.getElementById('pe-ed-sena-box');
        if (senaBox) senaBox.style.display = esEdicion ? 'none' : 'flex';

        if (pedidoExistente) {
            document.getElementById('pe-ed-cliente-nombre').value = pedidoExistente.clienteNombre || '';
            document.getElementById('pe-ed-cliente-wa').value = pedidoExistente.clienteWhatsapp || '';
            document.getElementById('pe-ed-cliente-select').value = pedidoExistente.clienteId || '';
            document.getElementById('pe-ed-origen').value = pedidoExistente.origen || 'whatsapp';
            document.getElementById('pe-ed-titulo').value = pedidoExistente.titulo || '';
            document.getElementById('pe-ed-estado-ini').value = esDuplicado ? 'pendiente' : (pedidoExistente.estadoOperativo || 'pendiente');
            document.getElementById('pe-ed-especificaciones').value = pedidoExistente.especificaciones || '';
            document.getElementById('pe-ed-ref-archivo').value = esDuplicado ? '' : (pedidoExistente.refArchivo || '');
            document.getElementById('pe-ed-responsable').value = pedidoExistente.responsable || obtenerOperadorPe();
            document.getElementById('pe-ed-nota-interna').value = pedidoExistente.notaInterna || '';

            if (esEdicion && pedidoExistente.fechaEntrega) {
                const d = new Date(pedidoExistente.fechaEntrega);
                if (!isNaN(d.getTime())) {
                    const pad2 = n => String(n).padStart(2, '0');
                    document.getElementById('pe-ed-fecha-entrega').value =
                        `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
                }
            }
        } else {
            document.getElementById('pe-ed-responsable').value = obtenerOperadorPe();
            // Sugerir entrega para mañana a las 18:00
            const manana = new Date(Date.now() + 86400000);
            const pad2 = n => String(n).padStart(2, '0');
            document.getElementById('pe-ed-fecha-entrega').value =
                `${manana.getFullYear()}-${pad2(manana.getMonth() + 1)}-${pad2(manana.getDate())}T18:00`;
        }

        // Poblar selector de rubro del pedido (visible solo cuando hay 2+ rubros activos o rubro heredado inactivo)
        const cfgRub = obtenerConfigPe();
        const activosRub = cfgRub.rubrosActivos || [];
        const selRubEd = document.getElementById('pe-ed-rubro');
        const rowRubEd = document.getElementById('pe-ed-rubro-row');
        window.peState.rubroEditadoManual = false;

        if (selRubEd && rowRubEd) {
            const rubroInicial = pedidoExistente
                ? String(pedidoExistente.rubroId || '')
                : obtenerRubroDefaultPe(cfgRub);

            let optsRub = [];
            activosRub.forEach(rId => {
                const info = resolverInfoRubroPe(rId, '', cfgRub);
                optsRub.push(`<option value="${escPe(rId)}">${escPe(info.label)}</option>`);
            });
            if (rubroInicial && !activosRub.includes(rubroInicial)) {
                const infoArch = resolverInfoRubroPe(rubroInicial, pedidoExistente?.rubroNombre || '', cfgRub);
                optsRub.push(`<option value="${escPe(rubroInicial)}">${escPe(infoArch.label)} (inactivo)</option>`);
            }
            if (activosRub.length === 0 || (pedidoExistente && !rubroInicial)) {
                optsRub.unshift(`<option value="">📌 Sin rubro / General</option>`);
            }

            selRubEd.innerHTML = optsRub.join('');
            selRubEd.value = rubroInicial;
            const mostrarSelectorRubro = activosRub.length > 1 || (Boolean(pedidoExistente) && rubroInicial && !activosRub.includes(rubroInicial));
            rowRubEd.style.display = mostrarSelectorRubro ? 'flex' : 'none';
        }

        poblarSelectMediosPagoPe(document.getElementById('pe-ed-sena-medio'), false);
        const chkSenaAuto = document.getElementById('pe-ed-sena-regla-auto');
        if (chkSenaAuto) chkSenaAuto.checked = true;
        document.getElementById('pe-quick-picker-bar').style.display = 'none';
        renderizarItemsEditorPe();
        actualizarUiAjusteMedioPe('sena');
        abrirModalPe('modal-pe-editor');
    }

    function recalcularTotalesEditorPe() {
        let total = 0, costo = 0;
        window.peState.itemsEdicion.forEach(it => {
            const c = Math.max(0, Number(it.cantidad) || 0);
            const p = Math.max(0, Number(it.precioUnit) || 0);
            const co = Math.max(0, Number(it.costoUnit) || 0);
            it.subtotal = Math.round(c * p * 100) / 100;
            total += it.subtotal;
            costo += Math.round(c * co * 100) / 100;
        });
        total = Math.round(total * 100) / 100;
        costo = Math.round(costo * 100) / 100;

        document.getElementById('pe-ed-total').textContent = fmtArsPe(total);
        document.getElementById('pe-ed-costo-total').textContent = fmtArsPe(costo);

        const sena = Math.min(total, Math.max(0, parseFloat(document.getElementById('pe-ed-sena-monto')?.value) || 0));
        const saldo = Math.max(0, Math.round((total - sena) * 100) / 100);
        const lblSaldo = document.getElementById('pe-ed-saldo-preview');
        if (lblSaldo) {
            const cajaAbierta = Boolean(obtenerTurnoAbiertoPe());
            lblSaldo.textContent = cajaAbierta
                ? `Saldo restante: ${fmtArsPe(saldo)}`
                : `🔒 Caja cerrada (dejá seña en $0 o abrí turno)`;
        }
        actualizarUiAjusteMedioPe('sena');
        return { total, costo };
    }

    function renderizarItemsEditorPe() {
        const tbody = document.getElementById('pe-ed-items-tbody');
        if (!tbody) return;

        const items = window.peState.itemsEdicion;
        if (items.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:1rem; color:#64748b;">Usá los botones de arriba para agregar tarifas, plantillas, productos o líneas libres.</td></tr>`;
            recalcularTotalesEditorPe();
            return;
        }

        asegurarDatalistUnidadesPe();
        const tagTipo = { tarifa: '⚡', plantilla: '📌', inventario: '📦', libre: '✍️' };
        tbody.innerHTML = items.map((it, idx) => {
            const esFrac = esUnidadFraccionablePe(it.unidad || 'u.');
            return `
            <tr data-pe-iidx="${idx}">
                <td>
                    <div style="display:flex; align-items:center; gap:4px;">
                        <span title="${escPe(it.tipo)}">${tagTipo[it.tipo] || '✍️'}</span>
                        <input type="text" class="pe-it-desc" value="${escPe(it.descripcion)}" placeholder="Descripción del ítem...">
                    </div>
                </td>
                <td><input type="number" class="pe-it-cant" min="${esFrac ? '0' : '1'}" step="${esFrac ? 'any' : '1'}" value="${it.cantidad}"></td>
                <td><input type="text" list="pe-unidades-list" class="pe-it-unid" value="${escPe(it.unidad || 'u.')}"></td>
                <td><input type="number" class="pe-it-precio" min="0" step="0.01" value="${it.precioUnit}"></td>
                <td><input type="number" class="pe-it-costo" min="0" step="0.01" value="${it.costoUnit || 0}"></td>
                <td style="text-align:right; font-weight:800;" class="pe-it-sub">${fmtArsPe(Math.round((Number(it.cantidad) || 0) * (Number(it.precioUnit) || 0) * 100) / 100)}</td>
                <td><button type="button" class="pe-btn pe-btn-danger pe-btn-xs pe-it-del" title="Quitar">✕</button></td>
            </tr>
        `;
        }).join('');

        recalcularTotalesEditorPe();
    }

    function abrirQuickPickerEditorPe(tipo) {
        window.peState.quickPickerTipo = tipo;
        const bar = document.getElementById('pe-quick-picker-bar');
        const lbl = document.getElementById('pe-quick-picker-lbl');
        const inp = document.getElementById('pe-quick-picker-search');
        const qty = document.getElementById('pe-quick-picker-qty');
        if (!bar) return;

        lbl.textContent = tipo === 'tarifa' ? '⚡ Tarifa:' : (tipo === 'plantilla' ? '📌 Plantilla:' : '📦 Inventario:');
        inp.value = '';
        qty.value = '1';
        bar.style.display = 'flex';
        poblarOpcionesQuickPickerPe();
        inp.focus();
    }

    function poblarOpcionesQuickPickerPe() {
        const tipo = window.peState.quickPickerTipo;
        const sel = document.getElementById('pe-quick-picker-select');
        const q = (document.getElementById('pe-quick-picker-search')?.value || '').trim().toLowerCase();
        if (!sel) return;

        const cfg = obtenerConfigPe();
        let opciones = [];

        if (tipo === 'tarifa') {
            opciones = cfg.tarifas
                .filter(t => t.activa !== false && (!q || `${t.nombre} ${t.unidad}`.toLowerCase().includes(q)))
                .map(t => ({ id: t.id, texto: `${t.nombre} — ${fmtArsPe(t.precioUnit)} / ${t.unidad}` }));
        } else if (tipo === 'plantilla') {
            opciones = cfg.plantillas
                .filter(p => !p.archivada && (!q || `${p.nombre} ${p.categoria || ''}`.toLowerCase().includes(q)))
                .map(p => ({ id: p.id, texto: `${p.nombre} (${p.categoria || 'Temporal'}) — ${fmtArsPe(p.precioUnit)}` }));
        } else if (tipo === 'inventario') {
            const prods = leerJsonPe('cat_alogo_productos_v1', []);
            prods.forEach(p => {
                if (Array.isArray(p.variantesDetalle) && p.variantesDetalle.length > 0) {
                    p.variantesDetalle.forEach((v, vIdx) => {
                        const txt = `${p.nombre} (${v.nombre}) • SKU ${v.sku || p.sku || ''}`;
                        if (!q || txt.toLowerCase().includes(q)) {
                            const pr = Number(v.precioOferta) > 0 && Number(v.precioOferta) < Number(v.precio) ? Number(v.precioOferta) : (Number(v.precio) || Number(p.precioNormal) || 0);
                            opciones.push({ id: `${p.id}::${vIdx}`, texto: `${p.nombre} (${v.nombre}) — ${fmtArsPe(pr)} [Stock: ${v.stock}]` });
                        }
                    });
                } else {
                    const txt = `${p.nombre} ${p.sku || ''} ${p.categoria || ''}`;
                    if (!q || txt.toLowerCase().includes(q)) {
                        const pr = Number(p.precioOferta) > 0 && Number(p.precioOferta) < Number(p.precioNormal) ? Number(p.precioOferta) : (Number(p.precioNormal) || 0);
                        opciones.push({ id: `${p.id}::main`, texto: `${p.nombre} — ${fmtArsPe(pr)} [Stock: ${p.stock}]` });
                    }
                }
            });
            opciones = opciones.slice(0, 60);
        }

        sel.innerHTML = opciones.length > 0
            ? opciones.map(o => `<option value="${escPe(o.id)}">${escPe(o.texto)}</option>`).join('')
            : `<option value="">Sin coincidencias (cargá tarifas/plantillas en 📌 Tarifas)</option>`;
    }

    function confirmarAgregarQuickPickerPe() {
        const tipo = window.peState.quickPickerTipo;
        const val = document.getElementById('pe-quick-picker-select')?.value;
        const cant = Math.max(0.001, parseFloat(document.getElementById('pe-quick-picker-qty')?.value) || 1);
        if (!val) return;

        const cfg = obtenerConfigPe();
        const aplicarRubroSugerido = (rIdSug) => {
            if (!rIdSug || window.peState.rubroEditadoManual) return;
            const selR = document.getElementById('pe-ed-rubro');
            if (selR && Array.from(selR.options).some(o => o.value === String(rIdSug))) {
                selR.value = String(rIdSug);
            }
        };

        if (tipo === 'tarifa') {
            const t = cfg.tarifas.find(x => String(x.id) === String(val));
            if (!t) return;
            window.peState.itemsEdicion.push({
                tipo: 'tarifa', refId: t.id, descripcion: t.nombre, cantidad: cant,
                unidad: t.unidad || 'u.', precioUnit: Number(t.precioUnit) || 0,
                costoUnit: Number(t.costoUnit) || 0, subtotal: Math.round(cant * (Number(t.precioUnit) || 0) * 100) / 100
            });
            aplicarRubroSugerido(t.rubroId);
        } else if (tipo === 'plantilla') {
            const pl = cfg.plantillas.find(x => String(x.id) === String(val));
            if (!pl) return;
            window.peState.itemsEdicion.push({
                tipo: 'plantilla', refId: pl.id, descripcion: pl.nombre, cantidad: cant,
                unidad: 'u.', precioUnit: Number(pl.precioUnit) || 0,
                costoUnit: Number(pl.costoUnit) || 0, subtotal: Math.round(cant * (Number(pl.precioUnit) || 0) * 100) / 100
            });
            const inpTit = document.getElementById('pe-ed-titulo');
            if (inpTit && !inpTit.value.trim()) inpTit.value = pl.nombre;
            aplicarRubroSugerido(pl.rubroId);
        } else if (tipo === 'inventario') {
            const [pid, vKey] = val.split('::');
            const prod = leerJsonPe('cat_alogo_productos_v1', []).find(p => String(p.id) === String(pid));
            if (!prod) return;
            const esVar = vKey !== 'main' && Array.isArray(prod.variantesDetalle) && prod.variantesDetalle[Number(vKey)];
            const vObj = esVar ? prod.variantesDetalle[Number(vKey)] : null;
            const precio = vObj
                ? ((Number(vObj.precioOferta) > 0 && Number(vObj.precioOferta) < Number(vObj.precio)) ? Number(vObj.precioOferta) : (Number(vObj.precio) || Number(prod.precioNormal) || 0))
                : ((Number(prod.precioOferta) > 0 && Number(prod.precioOferta) < Number(prod.precioNormal)) ? Number(prod.precioOferta) : (Number(prod.precioNormal) || 0));
            const costo = vObj && Number(vObj.precioCosto) > 0 ? Number(vObj.precioCosto) : (Number(prod.precioCosto) || 0);

            window.peState.itemsEdicion.push({
                tipo: 'inventario',
                prodId: String(prod.id),
                varIdx: esVar ? Number(vKey) : null,
                varSku: vObj?.sku || '',
                sku: vObj?.sku || prod.sku || '',
                descripcion: vObj ? `${prod.nombre} (${vObj.nombre})` : prod.nombre,
                cantidad: cant,
                unidad: prod.unidadMedida || 'u.',
                precioUnit: precio,
                costoUnit: costo,
                subtotal: Math.round(cant * precio * 100) / 100
            });
        }

        document.getElementById('pe-quick-picker-bar').style.display = 'none';
        renderizarItemsEditorPe();
    }

    function guardarPedidoDesdeFormularioPe(e) {
        e.preventDefault();

        const clienteNombre = document.getElementById('pe-ed-cliente-nombre').value.trim();
        const titulo = document.getElementById('pe-ed-titulo').value.trim();
        if (!clienteNombre || !titulo) {
            alert('Completá el nombre del cliente y el título del trabajo.');
            return;
        }

        const { total, costo } = recalcularTotalesEditorPe();
        const fechaEntRaw = document.getElementById('pe-ed-fecha-entrega').value;
        const fechaEntrega = fechaEntRaw ? new Date(fechaEntRaw).toISOString() : null;

        const cfgActual = obtenerConfigPe();
        const selRubVal = document.getElementById('pe-ed-rubro')?.value;
        const rubroIdFinal = selRubVal !== undefined ? String(selRubVal) : obtenerRubroDefaultPe(cfgActual);
        const rubroNombreFinal = rubroIdFinal ? resolverInfoRubroPe(rubroIdFinal, '', cfgActual).label : '';

        const pedidos = obtenerPedidosEspeciales();
        const editId = window.peState.editandoId;
        const ahoraIso = new Date().toISOString();

        if (editId) {
            const ped = pedidos.find(p => String(p.id) === String(editId));
            if (!ped) return;
            ped.clienteId = document.getElementById('pe-ed-cliente-select').value || ped.clienteId || null;
            ped.clienteNombre = clienteNombre;
            ped.clienteWhatsapp = document.getElementById('pe-ed-cliente-wa').value.trim();
            ped.origen = document.getElementById('pe-ed-origen').value;
            ped.rubroId = rubroIdFinal;
            ped.rubroNombre = rubroNombreFinal;
            ped.titulo = titulo;
            ped.fechaEntrega = fechaEntrega;
            ped.estadoOperativo = document.getElementById('pe-ed-estado-ini').value;
            ped.especificaciones = document.getElementById('pe-ed-especificaciones').value.trim();
            ped.refArchivo = document.getElementById('pe-ed-ref-archivo').value.trim();
            ped.responsable = document.getElementById('pe-ed-responsable').value.trim();
            ped.notaInterna = document.getElementById('pe-ed-nota-interna').value.trim();
            ped.items = window.peState.itemsEdicion.map(it => ({ ...it }));
            ped.total = total;
            ped.costoEstimado = costo;
            ped.saldoPendiente = Math.max(0, Math.round((total - (ped.montoPagado || 0) - (ped.saldoEnCtaCte || 0)) * 100) / 100);
            ped.estadoFinanciero = calcularEstadoFinancieroPe(ped);
            ped.updatedAtMs = Date.now();
            if (!Array.isArray(ped.historial)) ped.historial = [];
            ped.historial.push({ fecha: ahoraIso, accion: `Pedido editado por ${obtenerOperadorPe()}` });

            // Reflejar ítems editados en los tickets de seña/pago ya emitidos en Finanzas
            if (Array.isArray(ped.pagos) && ped.pagos.length > 0) {
                const ventasFin = leerJsonPe('cat_alogo_pos_ventas_v1', []);
                const resumenAct = (ped.items || [])
                    .map(it => `${it.cantidad} ${it.unidad || 'u.'} ${it.descripcion}`)
                    .join(' + ');
                let cambioVtas = false;
                ped.pagos.forEach(pg => {
                    const vMatch = ventasFin.find(v => String(v.id) === String(pg.ventaId));
                    if (!vMatch) return;
                    vMatch.nota = ped.saldoPendiente > 0.01
                        ? `Total: ${fmtArsPe(ped.total)} • Resta abonar: ${fmtArsPe(ped.saldoPendiente)}`
                        : `Total: ${fmtArsPe(ped.total)} • Pedido saldado`;
                    if (Array.isArray(vMatch.items) && vMatch.items.length === 1 && vMatch.items[0].sinStock) {
                        const pref = pg.tipo === 'cta_cte' ? `Fiado ${ped.codigo}` : (pg.tipo === 'sena' ? `Seña ${ped.codigo}` : `Cobro ${ped.codigo}`);
                        vMatch.items[0].nombre = resumenAct ? `${pref} • ${ped.titulo} (${resumenAct})` : `${pref} • ${ped.titulo}`;
                    }
                    cambioVtas = true;
                });
                if (cambioVtas) localStorage.setItem('cat_alogo_pos_ventas_v1', JSON.stringify(ventasFin));
            }

            guardarPedidosEspeciales(pedidos);
            cerrarModalPe('modal-pe-editor');
            renderizarTodoPedidosEspeciales();
            return;
        }

        // Validar caja abierta antes de crear el pedido si intentan cobrar seña/adelanto
        const senaCheck = Math.min(total, Math.max(0, parseFloat(document.getElementById('pe-ed-sena-monto')?.value) || 0));
        if (senaCheck > 0 && !obtenerTurnoAbiertoPe()) {
            alert('🔒 La caja está cerrada.\n\nNo se puede cobrar una seña o adelanto sin un turno abierto. Abrí la caja primero o dejá el monto en $0 para guardar solo el pedido.');
            return;
        }

        // Nuevo pedido
        const num = pedidos.length + 1;
        const codigo = `PE-${String(num).padStart(4, '0')}`;
        const nuevo = {
            id: `pe-${Date.now()}`,
            codigo,
            fechaCreacion: ahoraIso,
            fechaEntrega,
            estadoOperativo: document.getElementById('pe-ed-estado-ini').value || 'pendiente',
            estadoFinanciero: 'sin_pago',
            clienteId: document.getElementById('pe-ed-cliente-select').value || null,
            clienteNombre,
            clienteWhatsapp: document.getElementById('pe-ed-cliente-wa').value.trim(),
            origen: document.getElementById('pe-ed-origen').value || 'whatsapp',
            rubroId: rubroIdFinal,
            rubroNombre: rubroNombreFinal,
            responsable: document.getElementById('pe-ed-responsable').value.trim() || obtenerOperadorPe(),
            titulo,
            especificaciones: document.getElementById('pe-ed-especificaciones').value.trim(),
            refArchivo: document.getElementById('pe-ed-ref-archivo').value.trim(),
            notaInterna: document.getElementById('pe-ed-nota-interna').value.trim(),
            items: window.peState.itemsEdicion.map(it => ({ ...it })),
            stockDescontado: false,
            total,
            costoEstimado: costo,
            montoPagado: 0,
            saldoPendiente: total,
            saldoEnCtaCte: 0,
            pagos: [],
            historial: [{ fecha: ahoraIso, accion: `Pedido creado por ${obtenerOperadorPe()}` }],
            archivado: false,
            updatedAtMs: Date.now()
        };

        const senaMonto = Math.min(total, Math.max(0, parseFloat(document.getElementById('pe-ed-sena-monto')?.value) || 0));
        const senaMedio = document.getElementById('pe-ed-sena-medio')?.value || 'Efectivo';
        const senaCuotas = parseInt(document.getElementById('pe-ed-sena-cuotas')?.value, 10) || 1;
        const senaAuto = document.getElementById('pe-ed-sena-regla-auto')?.checked !== false;
        if (senaMonto > 0) {
            registrarCobroEnFinanzasYClientes(nuevo, {
                monto: senaMonto,
                medio: senaMedio,
                esSena: true,
                cuotas: senaCuotas,
                aplicarReglaAutomatica: senaAuto
            });
        }

        pedidos.unshift(nuevo);
        guardarPedidosEspeciales(pedidos);
        window.CatAlogoSync?.procesarColaPendiente?.();
        cerrarModalPe('modal-pe-editor');
        renderizarTodoPedidosEspeciales();
    }

    /* ==========================================================================
       MODAL 2: FICHA DE TRABAJO + MODAL 3: COBRO/ENTREGA + MODAL 5: WHATSAPP
       ========================================================================== */
    function abrirFichaPedidoEspecial(pedidoId) {
        const ped = obtenerPedidosEspeciales().find(p => String(p.id) === String(pedidoId));
        if (!ped) return;
        window.peState.fichaId = ped.id;

        const opMeta = ESTADOS_OP_META[ped.estadoOperativo] || ESTADOS_OP_META.pendiente;
        const finKey = calcularEstadoFinancieroPe(ped);
        const finMeta = ESTADOS_FIN_META[finKey] || ESTADOS_FIN_META.sin_pago;
        const urg = clasificarUrgenciaEntregaPe(ped);

        document.getElementById('pe-ficha-title').textContent = `📋 ${ped.codigo} • ${ped.titulo}`;
        document.getElementById('pe-ficha-sub').textContent = `Cliente: ${ped.clienteNombre} • Creado el ${new Date(ped.fechaCreacion).toLocaleString('es-AR')}`;

        const itemsHtml = (ped.items || []).map(it => `
            <div style="display:flex; justify-content:space-between; gap:8px; border-bottom:1px solid #e2e8f0; padding:3px 0;">
                <span>${it.tipo === 'inventario' ? '📦' : '•'} <strong>${escPe(it.descripcion)}</strong> (${it.cantidad} ${escPe(it.unidad || 'u.')})</span>
                <strong>${fmtArsPe(it.subtotal)}</strong>
            </div>
        `).join('') || '<span class="pe-muted-hint">Sin ítems detallados.</span>';

        const pagosHtml = (ped.pagos || []).map(pg => `
            <div style="display:flex; justify-content:space-between; gap:8px; border-bottom:1px solid #e2e8f0; padding:3px 0;">
                <span>${new Date(pg.fecha).toLocaleDateString('es-AR')} • ${escPe(pg.medio)} (${escPe(pg.tipo)})</span>
                <strong class="text-emerald">+${fmtArsPe(pg.monto)}</strong>
            </div>
        `).join('') || '<span class="pe-muted-hint">Sin pagos registrados aún.</span>';

        const histHtml = (ped.historial || []).slice().reverse().map(h => `
            <div class="pe-timeline-row">
                <span>${escPe(h.accion)}</span>
                <span style="color:#64748b; white-space:nowrap;">${new Date(h.fecha).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
            </div>
        `).join('');

        document.getElementById('pe-ficha-body').innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
                <div class="pe-badges-pair">
                    <span class="pe-badge pe-op-${escPe(ped.estadoOperativo)}">${opMeta.label}</span>
                    <span class="pe-badge pe-fin-${escPe(finKey)}">${finMeta.label}</span>
                    ${ped.rubroId ? (() => { const rI = resolverInfoRubroPe(ped.rubroId, ped.rubroNombre); return `<span class="pe-rubro-pill" style="--pe-rubro-color:${escPe(rI.color)};">${escPe(rI.label)}</span>`; })() : ''}
                    <span class="pe-badge" style="background:#f1f5f9; color:#334155;">${urg.etiqueta}</span>
                </div>
                <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
                    <button type="button" class="pe-btn pe-btn-light pe-btn-xs" data-ficha-act="editar">✏️ Editar</button>
                    <button type="button" class="pe-btn pe-btn-light pe-btn-xs" data-ficha-act="duplicar">🔁 Duplicar</button>
                    <button type="button" class="pe-btn pe-btn-light pe-btn-xs" data-ficha-act="ticket-cli">🧾 Ticket Cliente 80mm</button>
                    <button type="button" class="pe-btn pe-btn-light pe-btn-xs" data-ficha-act="orden-int">🖨️ Orden Interna 80mm</button>
                    <button type="button" class="pe-btn pe-btn-whatsapp pe-btn-xs" data-ficha-act="wa">💬 WhatsApp</button>
                </div>
            </div>

            <div class="pe-ficha-grid">
                <div class="pe-ficha-box">
                    <h4>📌 Datos y Especificaciones</h4>
                    <div><strong>Cliente:</strong> ${escPe(ped.clienteNombre)} ${ped.clienteWhatsapp ? `(${escPe(ped.clienteWhatsapp)})` : ''}</div>
                    <div><strong>Responsable:</strong> ${escPe(ped.responsable || 'Sin asignar')} • <strong>Canal:</strong> ${escPe(ped.origen || 'whatsapp')}</div>
                    ${ped.especificaciones ? `<div><strong>Especificaciones:</strong> ${escPe(ped.especificaciones)}</div>` : ''}
                    ${ped.refArchivo ? `<div><strong>📎 Archivo / Chat:</strong> ${escPe(ped.refArchivo)}</div>` : ''}
                    ${ped.notaInterna ? `<div style="color:#b45309;"><strong>🔒 Nota privada:</strong> ${escPe(ped.notaInterna)}</div>` : ''}
                </div>

                <div class="pe-ficha-box">
                    <h4>💰 Resumen Financiero</h4>
                    <div style="display:flex; justify-content:space-between;"><span>Total pedido:</span><strong>${fmtArsPe(ped.total)}</strong></div>
                    <div style="display:flex; justify-content:space-between;"><span>Pagado:</span><strong class="text-emerald">${fmtArsPe(ped.montoPagado || 0)}</strong></div>
                    ${(ped.saldoEnCtaCte || 0) > 0 ? `<div style="display:flex; justify-content:space-between;"><span>En Cuenta Corriente:</span><strong>${fmtArsPe(ped.saldoEnCtaCte)}</strong></div>` : ''}
                    <div style="display:flex; justify-content:space-between;"><span>Saldo pendiente:</span><strong class="${(ped.saldoPendiente || 0) > 0 ? 'text-danger' : 'text-emerald'}">${fmtArsPe(ped.saldoPendiente || 0)}</strong></div>
                    <div style="margin-top:0.3rem; border-top:1px dashed #cbd5e1; padding-top:0.3rem;">${pagosHtml}</div>
                </div>
            </div>

            <div class="pe-ficha-box">
                <h4>🧾 Detalle de Ítems ${ped.stockDescontado ? '• ✅ Stock descontado' : ''}</h4>
                ${itemsHtml}
            </div>

            <div class="pe-ficha-box">
                <h4>🕒 Historial de Eventos</h4>
                <div class="pe-timeline">${histHtml}</div>
            </div>

            <div class="pe-modal-footer" style="justify-content:space-between; flex-wrap:wrap;">
                <div style="display:flex; gap:0.35rem;">
                    ${ped.estadoOperativo !== 'cancelado' && ped.estadoOperativo !== 'entregado'
                        ? `<button type="button" class="pe-btn pe-btn-danger pe-btn-xs" data-ficha-act="cancelar">🚫 Cancelar</button>`
                        : ''}
                    ${['entregado', 'cancelado', 'presupuesto'].includes(ped.estadoOperativo)
                        ? `<button type="button" class="pe-btn pe-btn-danger pe-btn-xs" data-ficha-act="eliminar">🗑️ Eliminar</button>`
                        : ''}
                </div>
                <div style="display:flex; gap:0.45rem;">
                    ${(ped.saldoPendiente || 0) > 0.01 && ped.estadoOperativo !== 'cancelado'
                        ? `<button type="button" class="pe-btn pe-btn-blue pe-btn-xs" data-ficha-act="cobrar">💵 Registrar Pago / Entregar</button>`
                        : ''}
                    ${opMeta.next
                        ? `<button type="button" class="pe-btn pe-btn-primary pe-btn-xs" data-ficha-act="avanzar">${opMeta.nextLabel}</button>`
                        : ''}
                </div>
            </div>
        `;

        abrirModalPe('modal-pe-ficha');
    }

    function abrirModalCobroPe(pedidoId, preMarcarEntregar = false) {
        const ped = obtenerPedidosEspeciales().find(p => String(p.id) === String(pedidoId));
        if (!ped) return;
        window.peState.cobroId = ped.id;

        document.getElementById('pe-cobro-sub').textContent = `${ped.codigo} • ${ped.clienteNombre}`;
        const cajaAbiertaCobro = Boolean(obtenerTurnoAbiertoPe());
        document.getElementById('pe-cobro-resumen').innerHTML = `
            ${!cajaAbiertaCobro ? `<div style="padding:6px 8px; margin-bottom:6px; border-radius:8px; background:#fef2f2; border:1px solid #fecaca; color:#b91c1c; font-weight:700; font-size:0.74rem;">🔒 Caja cerrada: abrí un turno en POS para cobrar. Si solo querés entregar sin cobrar hoy, poné $0.</div>` : ''}
            <div style="display:flex; justify-content:space-between;"><span>Total del pedido:</span><strong>${fmtArsPe(ped.total)}</strong></div>
            <div style="display:flex; justify-content:space-between;"><span>Ya pagado:</span><strong class="text-emerald">${fmtArsPe(ped.montoPagado || 0)}</strong></div>
            <div style="display:flex; justify-content:space-between;"><span>Saldo pendiente:</span><strong class="text-danger">${fmtArsPe(ped.saldoPendiente || 0)}</strong></div>
        `;
        document.getElementById('pe-cobro-monto').value = Number(ped.saldoPendiente) || 0;
        const selCobroMed = document.getElementById('pe-cobro-medio');
        poblarSelectMediosPagoPe(selCobroMed, true);
        if (selCobroMed && Array.from(selCobroMed.options).some(o => o.value === 'Efectivo')) {
            selCobroMed.value = 'Efectivo';
        }
        const chkCobroAuto = document.getElementById('pe-cobro-regla-auto');
        if (chkCobroAuto) chkCobroAuto.checked = true;
        document.getElementById('pe-cobro-chk-entregar').checked = Boolean(preMarcarEntregar || ped.estadoOperativo === 'listo');
        actualizarUiAjusteMedioPe('cobro');
        abrirModalPe('modal-pe-cobro');
    }

    function avanzarEstadoPedidoPe(pedidoId) {
        const pedidos = obtenerPedidosEspeciales();
        const ped = pedidos.find(p => String(p.id) === String(pedidoId));
        if (!ped) return;
        const next = ESTADOS_OP_META[ped.estadoOperativo]?.next;
        if (!next) return;

        if (next === 'entregado' && (Number(ped.saldoPendiente) || 0) > 0.01) {
            abrirModalCobroPe(ped.id, true);
            return;
        }

        ped.estadoOperativo = next;
        ped.updatedAtMs = Date.now();
        if (!Array.isArray(ped.historial)) ped.historial = [];
        ped.historial.push({
            fecha: new Date().toISOString(),
            accion: `Estado cambiado a ${ESTADOS_OP_META[next].label} por ${obtenerOperadorPe()}`
        });

        if (next === 'entregado') {
            descontarStockInventarioAlEntregarPe(ped);
        }

        guardarPedidosEspeciales(pedidos);
        window.CatAlogoSync?.procesarColaPendiente?.();
        renderizarTodoPedidosEspeciales();

        if (next === 'listo' && ped.clienteWhatsapp) {
            if (confirm(`✅ ${ped.codigo} marcado como LISTO.\n\n¿Querés abrir WhatsApp para avisarle a ${ped.clienteNombre}?`)) {
                abrirModalWhatsappPe(ped.id, 'listo');
            }
        }
    }

    function construirMensajeWhatsappPe(ped, tipo) {
        const cfg = obtenerConfigPe();
        const tpl = cfg.plantillasWhatsapp?.[tipo] || WA_TEMPLATES_DEFAULT[tipo] || WA_TEMPLATES_DEFAULT.listo;
        const fechaEnt = ped.fechaEntrega
            ? new Date(ped.fechaEntrega).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
            : 'A coordinar';

        return tpl
            .replace(/\{cliente\}/gi, ped.clienteNombre || 'Cliente')
            .replace(/\{codigo\}/gi, ped.codigo || '')
            .replace(/\{titulo\}/gi, ped.titulo || '')
            .replace(/\{total\}/gi, fmtArsPe(ped.total || 0))
            .replace(/\{saldo\}/gi, fmtArsPe(ped.saldoPendiente || 0))
            .replace(/\{fecha_entrega\}/gi, fechaEnt)
            .replace(/\{comercio\}/gi, obtenerComercioPe());
    }

    function abrirModalWhatsappPe(pedidoId, tipoInicial = 'listo') {
        const ped = obtenerPedidosEspeciales().find(p => String(p.id) === String(pedidoId));
        if (!ped) return;
        window.peState.waPedidoId = ped.id;
        window.peState.waTipo = tipoInicial;

        document.getElementById('pe-wa-sub').textContent = `${ped.codigo} • ${ped.clienteNombre} (${ped.clienteWhatsapp || 'Sin número'})`;
        document.querySelectorAll('#pe-wa-tipo-chips .pe-chip-btn').forEach(b => {
            b.classList.toggle('is-primary', b.getAttribute('data-watipo') === tipoInicial);
        });
        document.getElementById('pe-wa-preview').value = construirMensajeWhatsappPe(ped, tipoInicial);
        abrirModalPe('modal-pe-whatsapp');
    }

    /* ==========================================================================
       MODAL 4: TARIFAS RÁPIDAS, PLANTILLAS TEMPORALES Y PERFIL DE RUBRO
       ========================================================================== */
    function renderizarModalConfigPe() {
        const cfg = obtenerConfigPe();
        const tab = window.peState.cfgTab || 'tarifas';

        document.querySelectorAll('#pe-cfg-tabs .pe-tab').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-pecfgtab') === tab);
        });
        ['tarifas', 'plantillas', 'perfil'].forEach(k => {
            const p = document.getElementById(`pe-cfg-pane-${k}`);
            if (p) p.style.display = k === tab ? 'block' : 'none';
        });

        // Selectores opcionales de rubro en Tarifas y Plantillas (solo si hay 2+ rubros activos)
        const activosCfg = cfg.rubrosActivos || [];
        const optsRubroOpcional = `<option value="">Sin rubro fijo</option>` +
            activosCfg.map(id => {
                const inf = resolverInfoRubroPe(id, '', cfg);
                return `<option value="${escPe(id)}">${escPe(inf.label)}</option>`;
            }).join('');
        ['pe-tar-rubro', 'pe-tpl-rubro'].forEach(selId => {
            const el = document.getElementById(selId);
            if (!el) return;
            const prev = el.value;
            el.innerHTML = optsRubroOpcional;
            if (prev && Array.from(el.options).some(o => o.value === prev)) el.value = prev;
            el.style.display = activosCfg.length > 1 ? '' : 'none';
        });

        // Tarifas
        const listTar = document.getElementById('pe-cfg-tarifas-list');
        if (listTar) {
            listTar.innerHTML = cfg.tarifas.length === 0
                ? `<div class="pe-muted-hint" style="text-align:center; padding:1rem;">Sin tarifas cargadas aún.</div>`
                : cfg.tarifas.map(t => {
                    const rBadge = t.rubroId ? (() => { const r = resolverInfoRubroPe(t.rubroId, '', cfg); return `<span class="pe-rubro-pill" style="--pe-rubro-color:${escPe(r.color)}; margin-left:4px;">${escPe(r.label)}</span>`; })() : '';
                    return `
                    <div class="pe-cfg-item">
                        <div>
                            <strong>⚡ ${escPe(t.nombre)}</strong>${rBadge}
                            <div class="pe-muted-hint">Precio: <strong>${fmtArsPe(t.precioUnit)}</strong> / ${escPe(t.unidad || 'u.')} • Costo est.: ${fmtArsPe(t.costoUnit || 0)}</div>
                        </div>
                        <button type="button" class="pe-btn pe-btn-danger pe-btn-xs" data-del-tar="${escPe(t.id)}">🗑️</button>
                    </div>
                `;
                }).join('');
        }

        // Etiqueta aclaratoria en el campo fecha de Plantillas Temporales
        const inpVigencia = document.getElementById('pe-tpl-vigencia');
        if (inpVigencia && !inpVigencia.dataset.peLabeled) {
            const wrap = document.createElement('div');
            wrap.style.cssText = 'display:flex; flex-direction:column; gap:2px; width:100%;';
            const lbl = document.createElement('label');
            lbl.htmlFor = 'pe-tpl-vigencia';
            lbl.textContent = '📅 Vigente hasta (opc. • límite Cat-Web)';
            lbl.style.cssText = 'font-size:0.68rem; font-weight:700; color:#475569; line-height:1.1;';
            inpVigencia.title = 'Fecha límite hasta la cual esta plantilla se muestra en Cat-Web (pasada esta fecha se oculta automáticamente).';
            inpVigencia.parentNode.insertBefore(wrap, inpVigencia);
            wrap.appendChild(lbl);
            wrap.appendChild(inpVigencia);
            inpVigencia.dataset.peLabeled = '1';
        }
        asegurarDatalistUnidadesPe();

        // Plantillas temporales
        const listTpl = document.getElementById('pe-cfg-plantillas-list');
        if (listTpl) {
            listTpl.innerHTML = cfg.plantillas.length === 0
                ? `<div class="pe-muted-hint" style="text-align:center; padding:1rem;">Sin plantillas temporales aún (ej: combos, menús, trabajos de temporada o encargos repetitivos).</div>`
                : cfg.plantillas.map(pl => {
                    const rBadge = pl.rubroId ? (() => { const r = resolverInfoRubroPe(pl.rubroId, '', cfg); return `<span class="pe-rubro-pill" style="--pe-rubro-color:${escPe(r.color)}; margin-left:4px;">${escPe(r.label)}</span>`; })() : '';
                    return `
                    <div class="pe-cfg-item ${pl.archivada ? 'is-archived' : ''}">
                        <div>
                            <strong>📌 ${escPe(pl.nombre)} ${pl.publicarWeb ? '<span class="pe-badge pe-op-pendiente">🌐 Cat-Web</span>' : ''}</strong>${rBadge}
                            <div class="pe-muted-hint">
                                ${escPe(pl.categoria || 'Temporal')} • <strong>${fmtArsPe(pl.precioUnit)}</strong>
                                ${pl.vigenciaHasta ? ` • Vigente hasta ${escPe(fmtFechaCortaYmdPe(pl.vigenciaHasta))}` : ''}
                                ${pl.demoraTxt ? ` • ${escPe(pl.demoraTxt)}` : ''}
                            </div>
                        </div>
                        <div style="display:flex; gap:0.3rem;">
                            <button type="button" class="pe-btn pe-btn-light pe-btn-xs" data-arch-tpl="${escPe(pl.id)}">${pl.archivada ? '📤 Activar' : '📦 Archivar'}</button>
                            <button type="button" class="pe-btn pe-btn-danger pe-btn-xs" data-del-tpl="${escPe(pl.id)}">🗑️</button>
                        </div>
                    </div>
                `;
                }).join('');
        }

        // Perfil de Rubro (Predefinidos + Personalizados)
        const selPerf = document.getElementById('pe-cfg-perfil-sel');
        if (selPerf) {
            const baseOpts = Object.entries(PERFILES_RUBRO)
                .map(([id, p]) => `<option value="${escPe(id)}">${escPe(p.label)}</option>`)
                .join('');
            const customOpts = (cfg.rubrosPersonalizados || []).length > 0
                ? `<optgroup label="✨ Mis Rubros Personalizados">${cfg.rubrosPersonalizados.map(r => `<option value="${escPe(r.id)}">${escPe(r.label)}</option>`).join('')}</optgroup>`
                : '';
            selPerf.innerHTML = baseOpts + customOpts;
            const existe = Array.from(selPerf.options).some(o => o.value === String(cfg.perfilRubro));
            selPerf.value = existe ? String(cfg.perfilRubro) : 'general';
            actualizarBotonesRubroPe();
        }

        // Grilla de Rubros Activos (activar/desactivar + principal ⭐)
        const gridRub = document.getElementById('pe-rubros-toggle-grid');
        const cntRub = document.getElementById('pe-rubros-activos-count');
        if (gridRub) {
            const catalogo = obtenerCatalogoRubrosPe(cfg);
            const setActivos = new Set((cfg.rubrosActivos || []).map(String));
            const defRub = obtenerRubroDefaultPe(cfg);
            if (cntRub) {
                cntRub.textContent = setActivos.size === 0
                    ? '0 activos (General)'
                    : `${setActivos.size} ${setActivos.size === 1 ? 'activo' : 'activos'}`;
            }
            gridRub.innerHTML = catalogo.map(r => {
                const isAct = setActivos.has(r.id);
                const isDef = isAct && r.id === defRub;
                return `
                    <div class="pe-rubro-toggle-card ${isAct ? 'is-active' : ''}" style="--pe-rubro-color:${escPe(r.color)};">
                        <label class="pe-rubro-toggle-left" title="Activar o desactivar ${escPe(r.label)}">
                            <input type="checkbox" data-pe-rubro-toggle="${escPe(r.id)}" ${isAct ? 'checked' : ''}>
                            <span>${escPe(r.label)}</span>
                        </label>
                        ${isAct ? `<button type="button" class="pe-rubro-star-btn ${isDef ? 'is-default' : ''}" data-pe-rubro-default="${escPe(r.id)}" title="${isDef ? 'Rubro principal por defecto' : 'Marcar como rubro principal por defecto'}">⭐</button>` : ''}
                    </div>
                `;
            }).join('');
        }

        // Editor visual de Plantillas WhatsApp
        if (!window.peState.waDrafts) {
            window.peState.waDrafts = { ...WA_TEMPLATES_DEFAULT, ...(cfg.plantillasWhatsapp || {}) };
        }
        renderizarEditorWaConfigPe();
    }

    function actualizarBotonesRubroPe() {
        const sel = document.getElementById('pe-cfg-perfil-sel');
        if (!sel) return;
        const val = sel.value;
        const esCustom = !PERFILES_RUBRO[val];
        const btnEdit = document.getElementById('btn-pe-rubro-editar');
        const btnDel = document.getElementById('btn-pe-rubro-eliminar');
        const btnEjem = document.getElementById('btn-pe-aplicar-perfil');
        if (btnEdit) btnEdit.style.display = esCustom ? 'inline-flex' : 'none';
        if (btnDel) btnDel.style.display = esCustom ? 'inline-flex' : 'none';
        if (btnEjem) btnEjem.style.display = esCustom ? 'none' : 'inline-flex';
    }

    function formatearWhatsappHtmlPe(texto) {
        let html = escPe(texto || '');
        html = html.replace(/```([\s\S]*?)```/g, '<code>$1</code>');
        html = html.replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>');
        html = html.replace(/_([^_\n]+)_/g, '<em>$1</em>');
        html = html.replace(/~([^~\n]+)~/g, '<s>$1</s>');
        html = html.replace(/^&gt;\s?(.*)$/gm, '<blockquote>$1</blockquote>');
        return html;
    }

    function actualizarPreviewWaConfigPe() {
        const ta = document.getElementById('pe-wa-editor-textarea');
        const bubble = document.getElementById('pe-wa-live-bubble');
        const timeEl = document.getElementById('pe-wa-live-time');
        if (!ta || !bubble) return;

        const raw = ta.value || '';
        const ejemplo = raw
            .replace(/\{cliente\}/gi, 'María López')
            .replace(/\{codigo\}/gi, 'PE-0014')
            .replace(/\{titulo\}/gi, 'Encargo personalizado')
            .replace(/\{total\}/gi, '$18.500')
            .replace(/\{saldo\}/gi, '$8.500')
            .replace(/\{fecha_entrega\}/gi, '16/12 18:00')
            .replace(/\{comercio\}/gi, obtenerComercioPe());

        bubble.innerHTML = formatearWhatsappHtmlPe(ejemplo);
        if (timeEl) {
            timeEl.textContent = `${new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })} ✓✓`;
        }
    }

    function renderizarEditorWaConfigPe() {
        const tipo = window.peState.waCfgTab || 'listo';
        const ta = document.getElementById('pe-wa-editor-textarea');
        document.querySelectorAll('#pe-wa-cfg-tabs [data-pewacfg]').forEach(b => {
            b.classList.toggle('is-primary', b.getAttribute('data-pewacfg') === tipo);
        });
        if (ta && window.peState.waDrafts) {
            ta.value = window.peState.waDrafts[tipo] ?? WA_TEMPLATES_DEFAULT[tipo] ?? '';
        }
        actualizarPreviewWaConfigPe();
    }

    function aplicarFormatoWaTextareaPe(antes, despues, fallback = 'texto') {
        const ta = document.getElementById('pe-wa-editor-textarea');
        if (!ta) return;
        const start = ta.selectionStart ?? ta.value.length;
        const end = ta.selectionEnd ?? ta.value.length;
        const sel = ta.value.slice(start, end) || fallback;
        const reemplazo = `${antes}${sel}${despues}`;
        ta.value = ta.value.slice(0, start) + reemplazo + ta.value.slice(end);
        ta.focus();
        ta.setSelectionRange(start + antes.length, start + antes.length + sel.length);
        if (window.peState.waDrafts) window.peState.waDrafts[window.peState.waCfgTab || 'listo'] = ta.value;
        actualizarPreviewWaConfigPe();
    }

    function insertarEnCursorWaTextareaPe(texto) {
        const ta = document.getElementById('pe-wa-editor-textarea');
        if (!ta) return;
        const start = ta.selectionStart ?? ta.value.length;
        const end = ta.selectionEnd ?? ta.value.length;
        ta.value = ta.value.slice(0, start) + texto + ta.value.slice(end);
        ta.focus();
        ta.setSelectionRange(start + texto.length, start + texto.length);
        if (window.peState.waDrafts) window.peState.waDrafts[window.peState.waCfgTab || 'listo'] = ta.value;
        actualizarPreviewWaConfigPe();
    }

    /* ==========================================================================
       MODAL SERVICIO RÁPIDO PARA EL POS (EJ: 5 FOTOCOPIAS EN EL ACTO)
       ========================================================================== */
    function abrirSelectorServicioRapidoPos() {
        const cfg = obtenerConfigPe();
        let modal = document.getElementById('modal-pos-servicio-rapido');
        if (!modal) {
            const wrap = document.createElement('div');
            wrap.innerHTML = `
                <div class="pe-modal-overlay" id="modal-pos-servicio-rapido" aria-hidden="true">
                    <div class="pe-modal-box pe-modal-sm" role="dialog">
                        <header class="pe-modal-header">
                            <div>
                                <h3>⚡ Cobrar Servicio / Tarifa Rápida</h3>
                                <p>Suma servicios, mano de obra o trabajos en el acto directo al ticket del POS (sin descontar stock).</p>
                            </div>
                            <button type="button" class="pe-modal-close" id="btn-cerrar-pos-srv">✕</button>
                        </header>
                        <form id="form-pos-srv-rapido" class="pe-modal-body">
                            <div class="pe-field">
                                <label for="pos-srv-tarifa-sel">Elegir Tarifa / Servicio Preconfigurado</label>
                                <select id="pos-srv-tarifa-sel" class="pe-input"></select>
                            </div>
                            <div class="pe-field">
                                <label for="pos-srv-nombre">Descripción en el Ticket *</label>
                                <input type="text" id="pos-srv-nombre" class="pe-input" placeholder="Ej: Servicio realizado, mano de obra o encargo" required>
                            </div>
                            <div class="pe-form-grid-3">
                                <div class="pe-field">
                                    <label for="pos-srv-cant">Cantidad *</label>
                                    <input type="number" id="pos-srv-cant" class="pe-input" min="1" step="1" value="1" required>
                                </div>
                                <div class="pe-field">
                                    <label for="pos-srv-precio">Precio U. ($) *</label>
                                    <input type="number" id="pos-srv-precio" class="pe-input" min="0" step="0.01" value="0" required>
                                </div>
                                <div class="pe-field">
                                    <label for="pos-srv-costo">Costo U. ($)</label>
                                    <input type="number" id="pos-srv-costo" class="pe-input" min="0" step="0.01" value="0">
                                </div>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:center; padding:0.55rem 0.75rem; background:#ecfdf5; border:1px solid #a7f3d0; border-radius:9px; font-size:0.84rem;">
                                <span>Subtotal a sumar al ticket:</span>
                                <strong id="pos-srv-subtotal" style="color:#047857; font-size:1rem;">$0</strong>
                            </div>
                            <footer class="pe-modal-footer">
                                <button type="button" class="pe-btn pe-btn-light" id="btn-cancelar-pos-srv">Cancelar</button>
                                <button type="submit" class="pe-btn pe-btn-primary">➕ Sumar al Ticket POS</button>
                            </footer>
                        </form>
                    </div>
                </div>
            `;
            modal = wrap.firstElementChild;
            document.body.appendChild(modal);

            const cerrar = () => cerrarModalPe('modal-pos-servicio-rapido');
            modal.querySelector('#btn-cerrar-pos-srv')?.addEventListener('click', cerrar);
            modal.querySelector('#btn-cancelar-pos-srv')?.addEventListener('click', cerrar);
            modal.addEventListener('click', e => { if (e.target === modal) cerrar(); });

            const updSub = () => {
                const c = Math.max(0, parseFloat(modal.querySelector('#pos-srv-cant').value) || 0);
                const p = Math.max(0, parseFloat(modal.querySelector('#pos-srv-precio').value) || 0);
                modal.querySelector('#pos-srv-subtotal').textContent = fmtArsPe(Math.round(c * p * 100) / 100);
            };
            modal.querySelector('#pos-srv-cant')?.addEventListener('input', updSub);
            modal.querySelector('#pos-srv-precio')?.addEventListener('input', updSub);

            modal.querySelector('#pos-srv-tarifa-sel')?.addEventListener('change', (e) => {
                const tar = obtenerConfigPe().tarifas.find(t => String(t.id) === String(e.target.value));
                if (!tar) return;
                modal.querySelector('#pos-srv-nombre').value = tar.nombre;
                modal.querySelector('#pos-srv-precio').value = Number(tar.precioUnit) || 0;
                modal.querySelector('#pos-srv-costo').value = Number(tar.costoUnit) || 0;
                modal.dataset.srvUnidad = tar.unidad || 'u.';
                const inpCantSrv = modal.querySelector('#pos-srv-cant');
                if (inpCantSrv) {
                    const esFrac = esUnidadFraccionablePe(tar.unidad);
                    inpCantSrv.min = esFrac ? '0' : '1';
                    inpCantSrv.step = esFrac ? 'any' : '1';
                }
                updSub();
                modal.querySelector('#pos-srv-cant').focus();
                modal.querySelector('#pos-srv-cant').select();
            });

            modal.querySelector('#form-pos-srv-rapido')?.addEventListener('submit', (e) => {
                e.preventDefault();
                if (typeof window.agregarServicioRapidoAlTicketPos === 'function') {
                    window.agregarServicioRapidoAlTicketPos({
                        nombre: modal.querySelector('#pos-srv-nombre').value.trim(),
                        cantidad: parseFloat(modal.querySelector('#pos-srv-cant').value) || 1,
                        precioUnit: parseFloat(modal.querySelector('#pos-srv-precio').value) || 0,
                        costoUnit: parseFloat(modal.querySelector('#pos-srv-costo').value) || 0,
                        unidad: modal.dataset.srvUnidad || 'u.'
                    });
                }
                cerrar();
            });
        }

        const sel = modal.querySelector('#pos-srv-tarifa-sel');
        const activas = cfg.tarifas.filter(t => t.activa !== false);
        sel.innerHTML = `<option value="">✍️ Servicio libre / manual</option>` +
            activas.map(t => `<option value="${escPe(t.id)}">${escPe(t.nombre)} (${fmtArsPe(t.precioUnit)} / ${escPe(t.unidad || 'u.')})</option>`).join('');

        if (activas.length > 0) {
            sel.value = activas[0].id;
            sel.dispatchEvent(new Event('change'));
        } else {
            modal.querySelector('#pos-srv-nombre').value = '';
            modal.querySelector('#pos-srv-cant').value = '1';
            modal.querySelector('#pos-srv-precio').value = '0';
            modal.querySelector('#pos-srv-costo').value = '0';
            modal.querySelector('#pos-srv-subtotal').textContent = '$0';
        }
        abrirModalPe('modal-pos-servicio-rapido');
    }

    /* ==========================================================================
       INICIALIZACIÓN Y EVENTOS DEL MÓDULO
       ========================================================================== */
    function inicializarEventosPe() {
        const root = document.getElementById('pe-module-root');
        if (!root || root.dataset.peBound) return;
        root.dataset.peBound = '1';

        document.getElementById('btn-pe-nuevo-pedido')?.addEventListener('click', () => abrirEditorPedidoEspecial(null, false));
        document.getElementById('btn-pe-abrir-config')?.addEventListener('click', () => { window.peState.waDrafts = null; renderizarModalConfigPe(); abrirModalPe('modal-pe-config'); });
        document.getElementById('btn-pe-perfil-pill')?.addEventListener('click', () => { window.peState.cfgTab = 'perfil'; window.peState.waDrafts = null; renderizarModalConfigPe(); abrirModalPe('modal-pe-config'); });

        // KPIs clickeables
        document.querySelectorAll('[data-pe-quick]').forEach(btn => {
            btn.addEventListener('click', () => {
                const k = btn.getAttribute('data-pe-quick');
                window.peState.quickFilter = window.peState.quickFilter === k ? '' : k;
                renderizarTodoPedidosEspeciales();
            });
        });

        // Tabs principales
        document.querySelectorAll('#pe-main-tabs .pe-tab').forEach(btn => {
            btn.addEventListener('click', () => {
                window.peState.tabActiva = btn.getAttribute('data-petab');
                window.peState.quickFilter = '';
                renderizarTodoPedidosEspeciales();
            });
        });

        document.getElementById('pe-search-input')?.addEventListener('input', e => { window.peState.busqueda = e.target.value; renderizarTodoPedidosEspeciales(); });
        document.getElementById('pe-filter-op')?.addEventListener('change', e => { window.peState.filtroOp = e.target.value; renderizarTodoPedidosEspeciales(); });
        document.getElementById('pe-filter-fin')?.addEventListener('change', e => { window.peState.filtroFin = e.target.value; renderizarTodoPedidosEspeciales(); });
        document.getElementById('btn-pe-limpiar-filtros')?.addEventListener('click', () => {
            window.peState.quickFilter = '';
            window.peState.busqueda = '';
            window.peState.filtroOp = 'todos';
            window.peState.filtroFin = 'todos';
            window.peState.filtroRubro = 'todos';
            document.getElementById('pe-search-input').value = '';
            document.getElementById('pe-filter-op').value = 'todos';
            document.getElementById('pe-filter-fin').value = 'todos';
            renderizarTodoPedidosEspeciales();
        });

        document.getElementById('pe-rubros-filter-bar')?.addEventListener('click', (e) => {
            const btnChip = e.target.closest('[data-perubro]');
            if (btnChip) {
                window.peState.filtroRubro = btnChip.getAttribute('data-perubro') || 'todos';
                renderizarTodoPedidosEspeciales();
                return;
            }
            if (e.target.closest('#btn-pe-toggle-agrupar')) {
                const cfg = obtenerConfigPe();
                cfg.agruparPorRubro = !cfg.agruparPorRubro;
                guardarConfigPe(cfg);
                renderizarTodoPedidosEspeciales();
            }
        });

        document.getElementById('pe-ed-rubro')?.addEventListener('change', () => {
            window.peState.rubroEditadoManual = true;
        });

        // Acciones de tarjetas
        document.getElementById('pe-main-list')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-pe-act]');
            if (!btn) return;
            const act = btn.getAttribute('data-pe-act');
            if (act === 'vaciar-historial') {
                vaciarHistorialEspecialesPc();
                return;
            }
            const id = btn.getAttribute('data-pe-id');
            const ped = obtenerPedidosEspeciales().find(p => String(p.id) === String(id));
            if (!ped) return;

            if (act === 'avanzar') avanzarEstadoPedidoPe(id);
            else if (act === 'cobrar') abrirModalCobroPe(id, false);
            else if (act === 'ficha') abrirFichaPedidoEspecial(id);
            else if (act === 'wa') abrirModalWhatsappPe(id, ped.estadoOperativo === 'presupuesto' ? 'presupuesto' : 'listo');
            else if (act === 'ticket') descargarTicketClientePe80mm(ped);
            else if (act === 'duplicar') abrirEditorPedidoEspecial(ped, true);
            else if (act === 'eliminar') eliminarPedidoEspecialPc(id);
        });

        // Modal Editor
        document.getElementById('btn-cerrar-pe-editor')?.addEventListener('click', () => cerrarModalPe('modal-pe-editor'));
        document.getElementById('btn-cancelar-pe-editor')?.addEventListener('click', () => cerrarModalPe('modal-pe-editor'));
        document.getElementById('pe-ed-cliente-select')?.addEventListener('change', (e) => {
            const cli = leerJsonPe('cat_alogo_clientes_v1', []).find(c => String(c.id) === String(e.target.value));
            if (!cli) return;
            document.getElementById('pe-ed-cliente-nombre').value = cli.nombre || '';
            document.getElementById('pe-ed-cliente-wa').value = cli.telefono || '';
        });

        document.getElementById('btn-pe-add-tarifa')?.addEventListener('click', () => abrirQuickPickerEditorPe('tarifa'));
        document.getElementById('btn-pe-add-plantilla')?.addEventListener('click', () => abrirQuickPickerEditorPe('plantilla'));
        document.getElementById('btn-pe-add-inventario')?.addEventListener('click', () => abrirQuickPickerEditorPe('inventario'));
        document.getElementById('btn-pe-add-libre')?.addEventListener('click', () => {
            window.peState.itemsEdicion.push({ tipo: 'libre', descripcion: '', cantidad: 1, unidad: 'u.', precioUnit: 0, costoUnit: 0, subtotal: 0 });
            renderizarItemsEditorPe();
        });

        document.getElementById('pe-quick-picker-search')?.addEventListener('input', poblarOpcionesQuickPickerPe);
        document.getElementById('btn-pe-quick-picker-confirm')?.addEventListener('click', confirmarAgregarQuickPickerPe);
        document.getElementById('btn-pe-quick-picker-close')?.addEventListener('click', () => {
            document.getElementById('pe-quick-picker-bar').style.display = 'none';
        });

        document.getElementById('pe-ed-items-tbody')?.addEventListener('input', (e) => {
            const tr = e.target.closest('tr[data-pe-iidx]');
            if (!tr) return;
            const idx = Number(tr.getAttribute('data-pe-iidx'));
            const it = window.peState.itemsEdicion[idx];
            if (!it) return;
            it.descripcion = tr.querySelector('.pe-it-desc')?.value || '';
            it.cantidad = Math.max(0, parseFloat(tr.querySelector('.pe-it-cant')?.value) || 0);
            it.unidad = tr.querySelector('.pe-it-unid')?.value || 'u.';
            if (e.target.classList.contains('pe-it-unid')) {
                const inpCant = tr.querySelector('.pe-it-cant');
                if (inpCant) {
                    const esFrac = esUnidadFraccionablePe(it.unidad);
                    inpCant.min = esFrac ? '0' : '1';
                    inpCant.step = esFrac ? 'any' : '1';
                }
            }
            it.precioUnit = Math.max(0, parseFloat(tr.querySelector('.pe-it-precio')?.value) || 0);
            it.costoUnit = Math.max(0, parseFloat(tr.querySelector('.pe-it-costo')?.value) || 0);
            it.subtotal = Math.round(it.cantidad * it.precioUnit * 100) / 100;
            const subCell = tr.querySelector('.pe-it-sub');
            if (subCell) subCell.textContent = fmtArsPe(it.subtotal);
            recalcularTotalesEditorPe();
        });

        document.getElementById('pe-ed-items-tbody')?.addEventListener('click', (e) => {
            if (!e.target.closest('.pe-it-del')) return;
            const tr = e.target.closest('tr[data-pe-iidx]');
            if (!tr) return;
            window.peState.itemsEdicion.splice(Number(tr.getAttribute('data-pe-iidx')), 1);
            renderizarItemsEditorPe();
        });

        document.getElementById('pe-ed-sena-monto')?.addEventListener('input', recalcularTotalesEditorPe);
        document.getElementById('pe-ed-sena-medio')?.addEventListener('change', () => actualizarUiAjusteMedioPe('sena'));
        document.getElementById('pe-ed-sena-cuotas')?.addEventListener('change', () => actualizarUiAjusteMedioPe('sena'));
        document.getElementById('pe-ed-sena-regla-auto')?.addEventListener('change', () => actualizarUiAjusteMedioPe('sena'));

        document.getElementById('pe-cobro-monto')?.addEventListener('input', () => actualizarUiAjusteMedioPe('cobro'));
        document.getElementById('pe-cobro-medio')?.addEventListener('change', () => actualizarUiAjusteMedioPe('cobro'));
        document.getElementById('pe-cobro-cuotas')?.addEventListener('change', () => actualizarUiAjusteMedioPe('cobro'));
        document.getElementById('pe-cobro-regla-auto')?.addEventListener('change', () => actualizarUiAjusteMedioPe('cobro'));

        window.addEventListener('cat-alogo:medios-pago-actualizados', () => {
            poblarSelectMediosPagoPe(document.getElementById('pe-ed-sena-medio'), false);
            poblarSelectMediosPagoPe(document.getElementById('pe-cobro-medio'), true);
            actualizarUiAjusteMedioPe('sena');
            actualizarUiAjusteMedioPe('cobro');
        });
        document.getElementById('btn-pe-sena-50')?.addEventListener('click', () => {
            const { total } = recalcularTotalesEditorPe();
            document.getElementById('pe-ed-sena-monto').value = Math.round((total * 0.5) * 100) / 100;
            recalcularTotalesEditorPe();
        });
        document.getElementById('btn-pe-sena-100')?.addEventListener('click', () => {
            const { total } = recalcularTotalesEditorPe();
            document.getElementById('pe-ed-sena-monto').value = total;
            recalcularTotalesEditorPe();
        });
        document.getElementById('form-pe-editor')?.addEventListener('submit', guardarPedidoDesdeFormularioPe);

        // Modal Ficha
        document.getElementById('btn-cerrar-pe-ficha')?.addEventListener('click', () => cerrarModalPe('modal-pe-ficha'));
        document.getElementById('pe-ficha-body')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-ficha-act]');
            if (!btn) return;
            const act = btn.getAttribute('data-ficha-act');
            const ped = obtenerPedidosEspeciales().find(p => String(p.id) === String(window.peState.fichaId));
            if (!ped) return;

            if (act === 'editar') { cerrarModalPe('modal-pe-ficha'); abrirEditorPedidoEspecial(ped, false); }
            else if (act === 'duplicar') { cerrarModalPe('modal-pe-ficha'); abrirEditorPedidoEspecial(ped, true); }
            else if (act === 'ticket-cli') descargarTicketClientePe80mm(ped);
            else if (act === 'orden-int') descargarOrdenInternaPe80mm(ped);
            else if (act === 'wa') abrirModalWhatsappPe(ped.id, ped.estadoOperativo === 'presupuesto' ? 'presupuesto' : 'listo');
            else if (act === 'cobrar') { cerrarModalPe('modal-pe-ficha'); abrirModalCobroPe(ped.id, false); }
            else if (act === 'avanzar') { cerrarModalPe('modal-pe-ficha'); avanzarEstadoPedidoPe(ped.id); }
            else if (act === 'cancelar') cancelarPedidoConDevolucion(ped.id);
            else if (act === 'eliminar') eliminarPedidoEspecialPc(ped.id);
        });

        // Modal Cobro / Entrega
        document.getElementById('btn-cerrar-pe-cobro')?.addEventListener('click', () => cerrarModalPe('modal-pe-cobro'));
        document.getElementById('btn-cancelar-pe-cobro')?.addEventListener('click', () => cerrarModalPe('modal-pe-cobro'));
        document.getElementById('form-pe-cobro')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const pedidos = obtenerPedidosEspeciales();
            const ped = pedidos.find(p => String(p.id) === String(window.peState.cobroId));
            if (!ped) return;

            const monto = Math.max(0, parseFloat(document.getElementById('pe-cobro-monto').value) || 0);
            const medio = document.getElementById('pe-cobro-medio').value || 'Efectivo';
            const cuotas = parseInt(document.getElementById('pe-cobro-cuotas')?.value, 10) || 1;
            const aplicarAuto = document.getElementById('pe-cobro-regla-auto')?.checked !== false;
            const entregar = document.getElementById('pe-cobro-chk-entregar').checked;

            if (monto > 0) {
                const res = registrarCobroEnFinanzasYClientes(ped, {
                    monto,
                    medio,
                    esSena: !entregar && ped.montoPagado === 0,
                    cuotas,
                    aplicarReglaAutomatica: aplicarAuto
                });
                if (!res) return;
            }
            if (entregar) {
                ped.estadoOperativo = 'entregado';
                descontarStockInventarioAlEntregarPe(ped);
            }
            ped.updatedAtMs = Date.now();
            guardarPedidosEspeciales(pedidos);
            window.CatAlogoSync?.procesarColaPendiente?.();
            cerrarModalPe('modal-pe-cobro');
            renderizarTodoPedidosEspeciales();
        });

        // Modal Config (Tarifas, Plantillas, Perfil)
        document.getElementById('btn-cerrar-pe-config')?.addEventListener('click', () => cerrarModalPe('modal-pe-config'));
        document.querySelectorAll('#pe-cfg-tabs .pe-tab').forEach(b => {
            b.addEventListener('click', () => {
                window.peState.cfgTab = b.getAttribute('data-pecfgtab');
                renderizarModalConfigPe();
            });
        });

        document.getElementById('form-pe-tarifa')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const cfg = obtenerConfigPe();
            cfg.tarifas.unshift({
                id: `tar-${Date.now()}`,
                nombre: document.getElementById('pe-tar-nombre').value.trim(),
                unidad: document.getElementById('pe-tar-unidad').value.trim() || 'u.',
                precioUnit: Math.max(0, parseFloat(document.getElementById('pe-tar-precio').value) || 0),
                costoUnit: Math.max(0, parseFloat(document.getElementById('pe-tar-costo').value) || 0),
                rubroId: document.getElementById('pe-tar-rubro')?.value || '',
                activa: true
            });
            guardarConfigPe(cfg);
            e.target.reset();
            document.getElementById('pe-tar-unidad').value = 'u.';
            renderizarModalConfigPe();
        });

        document.getElementById('pe-cfg-tarifas-list')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-del-tar]');
            if (!btn) return;
            const cfg = obtenerConfigPe();
            cfg.tarifas = cfg.tarifas.filter(t => String(t.id) !== String(btn.getAttribute('data-del-tar')));
            guardarConfigPe(cfg);
            renderizarModalConfigPe();
        });

        document.getElementById('form-pe-plantilla')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const cfg = obtenerConfigPe();
            cfg.plantillas.unshift({
                id: `tpl-${Date.now()}`,
                nombre: document.getElementById('pe-tpl-nombre').value.trim(),
                categoria: document.getElementById('pe-tpl-cat').value.trim() || 'Temporal',
                vigenciaHasta: document.getElementById('pe-tpl-vigencia').value || '',
                precioUnit: Math.max(0, parseFloat(document.getElementById('pe-tpl-precio').value) || 0),
                costoUnit: Math.max(0, parseFloat(document.getElementById('pe-tpl-costo').value) || 0),
                demoraTxt: document.getElementById('pe-tpl-demora').value.trim() || '',
                rubroId: document.getElementById('pe-tpl-rubro')?.value || '',
                publicarWeb: !!document.getElementById('pe-tpl-web').checked,
                archivada: false
            });
            guardarConfigPe(cfg);
            e.target.reset();
            renderizarModalConfigPe();
        });

        document.getElementById('pe-cfg-plantillas-list')?.addEventListener('click', (e) => {
            const btnArch = e.target.closest('[data-arch-tpl]');
            const btnDel = e.target.closest('[data-del-tpl]');
            const cfg = obtenerConfigPe();
            if (btnArch) {
                const pl = cfg.plantillas.find(x => String(x.id) === String(btnArch.getAttribute('data-arch-tpl')));
                if (pl) { pl.archivada = !pl.archivada; guardarConfigPe(cfg); renderizarModalConfigPe(); }
            } else if (btnDel) {
                cfg.plantillas = cfg.plantillas.filter(x => String(x.id) !== String(btnDel.getAttribute('data-del-tpl')));
                guardarConfigPe(cfg);
                renderizarModalConfigPe();
            }
        });

        document.getElementById('btn-pe-aplicar-perfil')?.addEventListener('click', () => {
            const perfil = document.getElementById('pe-cfg-perfil-sel').value;
            const preset = PERFILES_RUBRO[perfil];
            if (!preset) return;
            if (!confirm(`¿Agregar las tarifas de ejemplo del perfil "${preset.label}"? (No borra las que ya cargaste).`)) return;
            const cfg = obtenerConfigPe();
            cfg.perfilRubro = perfil;
            const existentes = new Set(cfg.tarifas.map(t => t.nombre.toLowerCase()));
            preset.tarifas.forEach(t => {
                if (!existentes.has(t.nombre.toLowerCase())) cfg.tarifas.push({ ...t, id: `tar-${Date.now()}-${Math.floor(Math.random() * 999)}` });
            });
            guardarConfigPe(cfg);
            renderizarModalConfigPe();
            renderizarTodoPedidosEspeciales();
        });

        document.getElementById('pe-cfg-perfil-sel')?.addEventListener('change', actualizarBotonesRubroPe);

        document.getElementById('pe-rubros-toggle-grid')?.addEventListener('change', (e) => {
            const chk = e.target.closest('[data-pe-rubro-toggle]');
            if (!chk) return;
            const rId = String(chk.getAttribute('data-pe-rubro-toggle'));
            const cfg = obtenerConfigPe();
            const setAct = new Set((cfg.rubrosActivos || []).map(String));
            if (chk.checked) {
                setAct.add(rId);
                if (!cfg.perfilRubro || !setAct.has(String(cfg.perfilRubro))) {
                    cfg.perfilRubro = rId;
                }
            } else {
                setAct.delete(rId);
                if (String(cfg.perfilRubro) === rId) {
                    cfg.perfilRubro = Array.from(setAct)[0] || 'general';
                }
            }
            cfg.rubrosActivos = Array.from(setAct);
            guardarConfigPe(cfg);
            renderizarModalConfigPe();
            renderizarTodoPedidosEspeciales();
        });

        document.getElementById('pe-rubros-toggle-grid')?.addEventListener('click', (e) => {
            const btnDef = e.target.closest('[data-pe-rubro-default]');
            if (!btnDef) return;
            const rId = String(btnDef.getAttribute('data-pe-rubro-default'));
            const cfg = obtenerConfigPe();
            if (!(cfg.rubrosActivos || []).includes(rId)) {
                cfg.rubrosActivos = [...(cfg.rubrosActivos || []), rId];
            }
            cfg.perfilRubro = rId;
            guardarConfigPe(cfg);
            renderizarModalConfigPe();
            renderizarTodoPedidosEspeciales();
        });

        document.getElementById('btn-pe-rubro-agregar')?.addEventListener('click', () => {
            const nombre = prompt('Nombre de tu nuevo rubro / actividad (podés incluir un emoji al inicio):', '🏷️ ');
            if (!nombre || !nombre.trim()) return;
            const cfg = obtenerConfigPe();
            const nuevoId = `rubro_${Date.now()}`;
            const color = COLORES_RUBRO_CUSTOM[cfg.rubrosPersonalizados.length % COLORES_RUBRO_CUSTOM.length];
            cfg.rubrosPersonalizados.push({ id: nuevoId, label: nombre.trim(), color });
            cfg.rubrosActivos = Array.from(new Set([...(cfg.rubrosActivos || []), nuevoId]));
            cfg.perfilRubro = nuevoId;
            guardarConfigPe(cfg);
            renderizarModalConfigPe();
            renderizarTodoPedidosEspeciales();
        });

        document.getElementById('btn-pe-rubro-editar')?.addEventListener('click', () => {
            const selId = document.getElementById('pe-cfg-perfil-sel')?.value;
            const cfg = obtenerConfigPe();
            const rub = cfg.rubrosPersonalizados.find(r => String(r.id) === String(selId));
            if (!rub) return;
            const nuevoNom = prompt('Editar nombre del rubro:', rub.label);
            if (!nuevoNom || !nuevoNom.trim()) return;
            rub.label = nuevoNom.trim();
            guardarConfigPe(cfg);
            renderizarModalConfigPe();
            renderizarTodoPedidosEspeciales();
        });

        document.getElementById('btn-pe-rubro-eliminar')?.addEventListener('click', () => {
            const selId = document.getElementById('pe-cfg-perfil-sel')?.value;
            const cfg = obtenerConfigPe();
            const rub = cfg.rubrosPersonalizados.find(r => String(r.id) === String(selId));
            if (!rub) return;
            if (!confirm(`¿Eliminar el rubro personalizado "${rub.label}"? Los pedidos históricos conservarán su etiqueta.`)) return;
            cfg.rubrosPersonalizados = cfg.rubrosPersonalizados.filter(r => String(r.id) !== String(selId));
            cfg.rubrosActivos = (cfg.rubrosActivos || []).filter(id => String(id) !== String(selId));
            if (String(cfg.perfilRubro) === String(selId)) {
                cfg.perfilRubro = cfg.rubrosActivos[0] || 'general';
            }
            guardarConfigPe(cfg);
            renderizarModalConfigPe();
            renderizarTodoPedidosEspeciales();
        });

        document.getElementById('pe-wa-cfg-tabs')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-pewacfg]');
            if (!btn) return;
            window.peState.waCfgTab = btn.getAttribute('data-pewacfg');
            renderizarEditorWaConfigPe();
        });

        document.getElementById('pe-wa-editor-textarea')?.addEventListener('input', (e) => {
            if (!window.peState.waDrafts) window.peState.waDrafts = { ...WA_TEMPLATES_DEFAULT };
            window.peState.waDrafts[window.peState.waCfgTab || 'listo'] = e.target.value;
            actualizarPreviewWaConfigPe();
        });

        document.getElementById('pe-wa-toolbar')?.addEventListener('click', (e) => {
            const btnFmt = e.target.closest('[data-wa-fmt]');
            if (btnFmt) {
                const f = btnFmt.getAttribute('data-wa-fmt');
                if (f === 'bold') aplicarFormatoWaTextareaPe('*', '*');
                else if (f === 'italic') aplicarFormatoWaTextareaPe('_', '_');
                else if (f === 'strike') aplicarFormatoWaTextareaPe('~', '~');
                else if (f === 'mono') aplicarFormatoWaTextareaPe('```', '```');
                else if (f === 'quote') aplicarFormatoWaTextareaPe('\n> ', '', 'cita');
                return;
            }
            const btnIns = e.target.closest('[data-wa-ins]');
            if (btnIns) {
                insertarEnCursorWaTextareaPe(btnIns.getAttribute('data-wa-ins'));
                return;
            }
            const btnPre = e.target.closest('[data-wa-preset]');
            if (btnPre) {
                const tipo = window.peState.waCfgTab || 'listo';
                const pKey = btnPre.getAttribute('data-wa-preset');
                const txt = WA_PRESETS_PE[tipo]?.[pKey];
                if (txt && window.peState.waDrafts) {
                    window.peState.waDrafts[tipo] = txt;
                    renderizarEditorWaConfigPe();
                }
            }
        });

        document.getElementById('btn-pe-wa-reset')?.addEventListener('click', () => {
            const tipo = window.peState.waCfgTab || 'listo';
            if (window.peState.waDrafts) {
                window.peState.waDrafts[tipo] = WA_TEMPLATES_DEFAULT[tipo];
                renderizarEditorWaConfigPe();
            }
        });

        document.getElementById('btn-pe-guardar-perfil-wa')?.addEventListener('click', () => {
            const cfg = obtenerConfigPe();
            const selVal = document.getElementById('pe-cfg-perfil-sel').value;
            cfg.perfilRubro = selVal;
            if ((cfg.rubrosActivos || []).length > 0 && !cfg.rubrosActivos.includes(selVal)) {
                cfg.rubrosActivos = Array.from(new Set([...cfg.rubrosActivos, selVal]));
            }
            const drafts = window.peState.waDrafts || {};
            ['listo', 'presupuesto', 'confirmacion', 'recordatorio'].forEach(k => {
                cfg.plantillasWhatsapp[k] = String(drafts[k] || '').trim() || WA_TEMPLATES_DEFAULT[k];
            });
            guardarConfigPe(cfg);
            renderizarTodoPedidosEspeciales();
            alert('✅ Rubro y plantillas de WhatsApp guardados y listos para sincronizar.');
        });

        // Modal WhatsApp
        document.getElementById('btn-cerrar-pe-wa')?.addEventListener('click', () => cerrarModalPe('modal-pe-whatsapp'));
        document.getElementById('pe-wa-tipo-chips')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-watipo]');
            if (!btn) return;
            const tipo = btn.getAttribute('data-watipo');
            const ped = obtenerPedidosEspeciales().find(p => String(p.id) === String(window.peState.waPedidoId));
            if (!ped) return;
            window.peState.waTipo = tipo;
            document.querySelectorAll('#pe-wa-tipo-chips .pe-chip-btn').forEach(b => b.classList.toggle('is-primary', b === btn));
            document.getElementById('pe-wa-preview').value = construirMensajeWhatsappPe(ped, tipo);
        });
        document.getElementById('btn-pe-wa-copiar')?.addEventListener('click', async () => {
            const txt = document.getElementById('pe-wa-preview')?.value || '';
            try { await navigator.clipboard.writeText(txt); alert('✅ Mensaje copiado.'); } catch { /* ignore */ }
        });
        document.getElementById('btn-pe-wa-abrir')?.addEventListener('click', () => {
            const ped = obtenerPedidosEspeciales().find(p => String(p.id) === String(window.peState.waPedidoId));
            const txt = document.getElementById('pe-wa-preview')?.value || '';
            const tel = String(ped?.clienteWhatsapp || '').replace(/[^\d]/g, '');
            window.open(tel ? `https://wa.me/${tel}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
            cerrarModalPe('modal-pe-whatsapp');
        });
    }

    function sincronizarDetalleTicketsEspeciales() {
        const pedidos = obtenerPedidosEspeciales();
        const ventas = leerJsonPe('cat_alogo_pos_ventas_v1', []);
        if (!Array.isArray(pedidos) || !Array.isArray(ventas) || pedidos.length === 0 || ventas.length === 0) return;

        let cambio = false;
        pedidos.forEach(ped => {
            const itemsPed = Array.isArray(ped.items) ? ped.items : [];
            if (itemsPed.length === 0) return;

            const resumen = itemsPed.map(it => `${it.cantidad} ${it.unidad || 'u.'} ${it.descripcion}`).join(' + ');
            const pagoIds = new Set((ped.pagos || []).map(pg => String(pg.ventaId || '')));

            ventas.forEach(v => {
                if (!v) return;
                const coincide = pagoIds.has(String(v.id)) ||
                    (v.pedidoEspecialId && String(v.pedidoEspecialId) === String(ped.id)) ||
                    String(v.numeroTicket || '').startsWith(`${ped.codigo}-`);
                if (!coincide) return;

                if (!v.nota) {
                    const saldoAct = Math.max(0, Number(ped.saldoPendiente) || 0);
                    v.nota = saldoAct > 0.01
                        ? `Total: ${fmtArsPe(ped.total)} • Resta abonar: ${fmtArsPe(saldoAct)}`
                        : `Total: ${fmtArsPe(ped.total)} • Pedido saldado`;
                    cambio = true;
                }
                if (Array.isArray(v.items) && v.items.length === 1) {
                    const nomAct = String(v.items[0].nombre || '');
                    if (!nomAct.includes(resumen)) {
                        const pref = nomAct.includes('Fiado') ? `Fiado ${ped.codigo}` : (nomAct.includes('Cobro') ? `Cobro ${ped.codigo}` : `Seña ${ped.codigo}`);
                        v.items[0].nombre = `${pref} • ${ped.titulo} (${resumen})`;
                        cambio = true;
                    }
                }
            });
        });

        if (cambio) {
            localStorage.setItem('cat_alogo_pos_ventas_v1', JSON.stringify(ventas));
            if (document.getElementById('finanzas-module-root') && typeof window.renderizarTodoFinanzas === 'function') {
                window.renderizarTodoFinanzas();
            }
        }
    }

    function inicializarPedidosEspeciales() {
        sincronizarDetalleTicketsEspeciales();
        inicializarEventosPe();
        renderizarTodoPedidosEspeciales();
    }

    window.inicializarPedidosEspeciales = inicializarPedidosEspeciales;
    window.renderizarTodoPedidosEspeciales = renderizarTodoPedidosEspeciales;
    window.actualizarBadgePedidosEspeciales = actualizarBadgePedidosEspeciales;
    window.CatAlogoPedidosEspeciales = {
        abrirSelectorServicioRapidoPos,
        sincronizarDetalleTicketsEspeciales,
        obtenerConfig: obtenerConfigPe,
        obtenerPedidos: obtenerPedidosEspeciales,
        resolverInfoRubro: resolverInfoRubroPe,
        obtenerRubroDefault: obtenerRubroDefaultPe
    };

    document.addEventListener('DOMContentLoaded', () => {
        sincronizarDetalleTicketsEspeciales();
        actualizarBadgePedidosEspeciales();
    });
})();

