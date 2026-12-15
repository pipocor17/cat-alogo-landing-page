/* ==========================================================================
   MÓDULO: GUARDIA DE PERMISOS EN MÓDULOS Y PIN DE SUPERVISOR AL VUELO (FASE 3)
   - Oculta pestañas del menú lateral según rol (Finanzas, Cat-Web, Ajustes)
   - Redirige automáticamente si el operador activo está en una vista prohibida
   - Oculta precios de costo y márgenes en Inventario y Corte X si !verCostos
   - Bloquea edición de Inventario y accesos directos de Inicio según rol
   - Bloquea/autocompleta Operador en Apertura (POS, Inicio y Finanzas) + Último fondo + Turno por hora
   - Modal/prompt de autorización "al vuelo" con PIN de supervisor (sin cambiar usuario)
   ========================================================================== */
(function () {
    const STYLE_ID = 'cat-equipo-permisos-styles';
    const KEY_ULTIMO_FONDO_PC = 'cat_alogo_ultimo_fondo_pc_v1';
    let aplicandoPermisos = false;
    let timerObsPermisos = null;

    function asegurarEstilosPermisos() {
        if (document.getElementById(STYLE_ID)) return;
        const st = document.createElement('style');
        st.id = STYLE_ID;
        st.textContent = `
            /* Ocultar costos y márgenes cuando el operador no tiene permiso verCostos */
            body.eq-hide-costos #cx-kpi-margen,
            body.eq-hide-costos #cx-kpi-ganancia,
            body.eq-hide-costos [data-campo-costo],
            body.eq-hide-costos .col-costo,
            body.eq-hide-costos .col-margen,
            body.eq-hide-costos .inv-costo-badge,
            body.eq-hide-costos .inv-margen-badge {
                display: none !important;
            }

            /* Bloquear botones de alta/edición/borrado en Inventario si !editarInventario */
            body.eq-no-edit-inv #btn-nuevo-producto,
            body.eq-no-edit-inv #btn-abrir-importador,
            body.eq-no-edit-inv .btn-editar-prod,
            body.eq-no-edit-inv .btn-eliminar-prod,
            body.eq-no-edit-inv [data-inv-action="edit"],
            body.eq-no-edit-inv [data-inv-action="delete"] {
                display: none !important;
            }

            /* Si el empleado tiene acceso a Ajustes pero NO es Dueño, ocultar pestañas críticas */
            body.eq-not-dueno .cfg-tab[data-cfgtab="boveda"],
            body.eq-not-dueno .cfg-tab[data-cfgtab="nube"],
            body.eq-not-dueno .cfg-tab[data-cfgtab="equipo"],
            body.eq-not-dueno #btn-cfg-reset-boveda,
            body.eq-not-dueno #btn-cfg-backup-rapido,
            body.eq-not-dueno #btn-cfg-abrir-restaurar {
                display: none !important;
            }
        `;
        document.head.appendChild(st);
    }

    function obtenerVistaActual() {
        const activeLink = document.querySelector('.sidebar-nav .nav-item.active .nav-link');
        return activeLink?.getAttribute('data-vista') || 'inicio';
    }

    function estaModuloPedidosEspecialesHabilitado() {
        try {
            const raw = JSON.parse(localStorage.getItem('cat_alogo_especiales_cfg_v1') || 'null');
            if (raw && typeof raw.habilitado === 'boolean') return raw.habilitado;
        } catch { /* default */ }
        return true;
    }

    function vistaPermitidaParaOperador(vista) {
        if (vista === 'pedidos-especiales' && !estaModuloPedidosEspecialesHabilitado()) return false;
        if (!window.CatAlogoEquipo?.estaActivo()) return true;
        const eq = window.CatAlogoEquipo;
        if (vista === 'inventario') return eq.tienePermiso('accederInventario');
        if (vista === 'control-stock') return eq.tienePermiso('accederControlStock');
        if (vista === 'pedidos-especiales') return eq.tienePermiso('accederPedidosEspeciales');
        if (vista === 'clientes') return eq.tienePermiso('accederClientes');
        if (vista === 'diseno-pdf') return eq.tienePermiso('accederDisenoPdf');
        if (vista === 'finanzas') return eq.tienePermiso('verFinanzas');
        if (vista === 'cat-web') return eq.tienePermiso('operarCatWeb');
        if (vista === 'ajustes') return eq.tienePermiso('accederAjustes');
        return true;
    }

    function detectarTurnoSugeridoPc() {
        const h = new Date().getHours();
        if (h >= 5 && h < 13) return 'Caja #01 • Turno Mañana';
        if (h >= 13 && h < 20) return 'Caja #01 • Turno Tarde';
        return 'Caja #01 • Turno Noche';
    }

    function actualizarBotonesUltimoFondoPc() {
        const pares = [
            { btnId: 'btn-pos-ap-ultimo-fondo', inpId: 'pos-ap-fondo' },
            { btnId: 'btn-ini-ap-ultimo-fondo', inpId: 'ini-apt-fondo' }
        ];

        let val = null;
        try {
            const raw = localStorage.getItem(KEY_ULTIMO_FONDO_PC);
            const num = raw !== null ? Number(raw) : null;
            if (num !== null && !isNaN(num) && num > 0) val = num;
        } catch { /* ignore */ }

        pares.forEach(({ btnId, inpId }) => {
            const btn = document.getElementById(btnId);
            const inp = document.getElementById(inpId);
            if (!btn || !inp) return;

            if (val !== null) {
                const textoNuevo = `⚡ Último: $${val.toLocaleString('es-AR')}`;
                if (btn.style.display !== 'inline-flex') btn.style.display = 'inline-flex';
                if (btn.textContent !== textoNuevo) btn.textContent = textoNuevo;
                if (!btn.dataset.ufBound) {
                    btn.addEventListener('click', () => {
                        const saved = Number(localStorage.getItem(KEY_ULTIMO_FONDO_PC) || 0);
                        if (saved > 0) {
                            inp.value = saved;
                            inp.focus();
                        }
                    });
                    btn.dataset.ufBound = '1';
                }
            } else if (btn.style.display !== 'none') {
                btn.style.display = 'none';
            }
        });
    }

    function sincronizarInputsAperturaCaja() {
        const activos = ['pos-ap-operador', 'ini-apt-operador', 'fin-apt-operador'];
        const modoEquipo = Boolean(window.CatAlogoEquipo?.estaActivo());
        const op = modoEquipo ? window.CatAlogoEquipo.obtenerOperadorActivo() : null;

        activos.forEach(id => {
            const inp = document.getElementById(id);
            if (!inp) return;
            if (modoEquipo) {
                const nom = op?.nombre || '';
                if (inp.value !== nom) inp.value = nom;
                if (!inp.readOnly) {
                    inp.readOnly = true;
                    inp.style.backgroundColor = '#f1f5f9';
                    inp.style.color = '#334155';
                    inp.style.fontWeight = '700';
                    inp.style.cursor = 'not-allowed';
                    inp.title = 'Asignado automáticamente al operador activo. Para abrir caja con otro empleado, cambiá de operador arriba (Ctrl + L).';
                }
            } else if (inp.readOnly) {
                inp.readOnly = false;
                inp.style.backgroundColor = '';
                inp.style.color = '';
                inp.style.fontWeight = '';
                inp.style.cursor = '';
                inp.title = '';
            }
        });

        actualizarBotonesUltimoFondoPc();
    }

    function sincronizarAriaModalesApertura() {
        ['modal-ini-abrir-turno', 'modal-pos-apertura', 'modal-fin-abrir-turno'].forEach(id => {
            const modal = document.getElementById(id);
            if (!modal) return;
            if (modal.classList.contains('active') && modal.getAttribute('aria-hidden') === 'true') {
                modal.setAttribute('aria-hidden', 'false');
            }
        });
    }

    function prepararModalAperturaAlAbrir() {
        sincronizarAriaModalesApertura();
        sincronizarInputsAperturaCaja();
        const sugerido = detectarTurnoSugeridoPc();
        ['pos-ap-turno', 'ini-apt-nombre'].forEach(selId => {
            const selTurno = document.getElementById(selId);
            if (selTurno && !selTurno.dataset.horaAplicada) {
                if (Array.from(selTurno.options).some(o => o.value === sugerido)) {
                    selTurno.value = sugerido;
                }
                selTurno.dataset.horaAplicada = '1';
            }
        });
    }

    function aplicarPermisosEnInterfaz() {
        if (!window.CatAlogoEquipo || aplicandoPermisos) return;
        aplicandoPermisos = true;
        try {
            asegurarEstilosPermisos();

            const eq = window.CatAlogoEquipo;
            const activo = eq.estaActivo();
            const op = eq.obtenerOperadorActivo();
            const esDueno = !activo || (op && op.rol === 'dueno');

            document.body.classList.toggle('eq-active', activo);
            document.body.classList.toggle('eq-not-dueno', activo && !esDueno);
            document.body.classList.toggle('eq-hide-costos', activo && !eq.tienePermiso('verCostos'));
            document.body.classList.toggle('eq-no-edit-inv', activo && !eq.tienePermiso('editarInventario'));

            const peHabilitado = estaModuloPedidosEspecialesHabilitado();
            const mapaVistas = [
                { vista: 'inventario', perm: 'accederInventario' },
                { vista: 'control-stock', perm: 'accederControlStock' },
                { vista: 'pedidos-especiales', perm: 'accederPedidosEspeciales', moduloActivo: peHabilitado },
                { vista: 'clientes', perm: 'accederClientes' },
                { vista: 'diseno-pdf', perm: 'accederDisenoPdf' },
                { vista: 'finanzas', perm: 'verFinanzas' },
                { vista: 'cat-web', perm: 'operarCatWeb' },
                { vista: 'ajustes', perm: 'accederAjustes' }
            ];

            mapaVistas.forEach(({ vista, perm, moduloActivo }) => {
                const link = document.querySelector(`.sidebar-nav .nav-link[data-vista="${vista}"]`);
                const li = link?.closest('.nav-item') || link;
                if (!li) return;
                const permitido = (moduloActivo !== false) && (!activo || eq.tienePermiso(perm));
                li.style.display = permitido ? '' : 'none';
            });

            // Mostrar/ocultar botón rápido "⚡ Servicio / Tarifa" en POS según el mismo criterio
            const btnSrvPos = document.getElementById('btn-pos-cmd-servicio');
            if (btnSrvPos) {
                const puedeSrv = peHabilitado && (!activo || eq.tienePermiso('accederPedidosEspeciales'));
                btnSrvPos.style.display = puedeSrv ? '' : 'none';
            }

            const vistaActual = obtenerVistaActual();
            if (!vistaPermitidaParaOperador(vistaActual)) {
                const destino = document.querySelector('.sidebar-nav .nav-link[data-vista="pos"]')
                    || document.querySelector('.sidebar-nav .nav-link[data-vista="inicio"]');
                if (destino) destino.click();
            }

            if (activo && !eq.tienePermiso('verCostos')) {
                ['prod-precio-costo', 'inp-precio-costo', 'modal-prod-costo'].forEach(id => {
                    const el = document.getElementById(id);
                    const wrap = el?.closest('.form-group, .field, .mp-field') || el;
                    if (wrap) wrap.style.display = 'none';
                });
            }

            sincronizarInputsAperturaCaja();
        } finally {
            aplicandoPermisos = false;
        }
    }

    /* --- AUTORIZACIÓN "AL VUELO" CON PIN DE SUPERVISOR (SIN CAMBIAR USUARIO) --- */
    async function solicitarPinSupervisor(motivo = 'esta acción', permitirEncargado = true) {
        if (!window.CatAlogoEquipo?.estaActivo()) {
            return { ok: true, operador: null };
        }

        const rolTexto = permitirEncargado ? 'Dueño o Encargado' : 'Dueño';
        const pin = prompt(
            `🔐 Autorización de Supervisor requerida\n\n` +
            `Para ${motivo}, ingresá el PIN de un ${rolTexto}:`
        );
        if (pin === null) return { ok: false, cancelado: true };

        const res = await window.CatAlogoEquipo.verificarPinSupervisor(pin, permitirEncargado);
        if (!res.ok) {
            alert(`❌ ${res.error || 'PIN de supervisor incorrecto.'}`);
            return { ok: false };
        }
        return { ok: true, operador: res.operador };
    }

    // Interceptar clics en menú lateral y accesos directos bloqueados por rol
    document.addEventListener('click', (e) => {
        const eq = window.CatAlogoEquipo;
        if (!eq?.estaActivo()) return;

        const link = e.target.closest('.sidebar-nav .nav-link[data-vista]');
        if (link) {
            const vista = link.getAttribute('data-vista');
            if (!vistaPermitidaParaOperador(vista)) {
                e.preventDefault();
                e.stopPropagation();
                alert('🔒 Tu perfil actual no tiene permiso para acceder a esta sección.');
            }
            return;
        }

        // Bloquear acceso a Inventario desde accesos rápidos de Inicio
        if (!eq.tienePermiso('accederInventario')) {
            if (e.target.closest('#btn-ini-ir-inventario, #tile-ini-nuevo-prod')) {
                e.preventDefault();
                e.stopPropagation();
                alert('🔒 Tu perfil actual no tiene permiso para acceder a Inventario.');
                return;
            }
        }

        // Bloquear creación/edición de productos (incluye Botonera de Inicio, ojito y clics automáticos)
        if (!eq.tienePermiso('editarInventario')) {
            if (e.target.closest('#tile-ini-nuevo-prod, #btn-nuevo-producto, #btn-abrir-importador, .btn-editar-prod, .btn-eliminar-prod, .ini-vis-toggle')) {
                e.preventDefault();
                e.stopPropagation();
                alert('🔒 Tu perfil actual no tiene permiso para crear o editar productos.');
                return;
            }
        }

        // Bloquear acceso a Control de Stock desde Botonera o Radar de Alertas
        if (!eq.tienePermiso('accederControlStock')) {
            if (e.target.closest('#tile-ini-stock-critico, .ini-alert-btn[data-al-act="stock"]')) {
                e.preventDefault();
                e.stopPropagation();
                alert('🔒 Tu perfil actual no tiene permiso para acceder a Control de Stock.');
                return;
            }
        }

        // Bloquear acceso a Clientes desde Botonera o Radar de Alertas
        if (!eq.tienePermiso('accederClientes')) {
            if (e.target.closest('#tile-ini-fiados, .ini-alert-btn[data-al-act="clientes"]')) {
                e.preventDefault();
                e.stopPropagation();
                alert('🔒 Tu perfil actual no tiene permiso para acceder a Clientes.');
                return;
            }
        }

        // Bloquear Diseñador de Catálogo PDF y presets desde Inicio
        if (!eq.tienePermiso('accederDisenoPdf')) {
            if (e.target.closest('#btn-ini-ir-editor, #btn-ini-exportar-cat, #ini-tpl-presets .ini-preset-chip')) {
                e.preventDefault();
                e.stopPropagation();
                alert('🔒 Tu perfil actual no tiene permiso para acceder al Diseñador de Catálogo PDF.');
                return;
            }
        }

        // Bloquear accesos a Finanzas, Dólar y Resumen Diario si no tiene permiso de Finanzas
        if (!eq.tienePermiso('verFinanzas')) {
            if (e.target.closest('#tile-ini-finanzas, #tile-ini-gasto, #tile-ini-masiva, #tile-ini-dolar, #btn-ini-resumen-diario, .ini-alert-btn[data-al-act="finanzas_cxp"]')) {
                e.preventDefault();
                e.stopPropagation();
                alert('🔒 Tu perfil actual no tiene permiso para acceder a funciones financieras.');
                return;
            }
        }

        // Bloquear descarga/restauración de Bóveda desde Inicio si no es Dueño
        const op = eq.obtenerOperadorActivo();
        if (!op || op.rol !== 'dueno') {
            if (e.target.closest('#btn-ini-descargar-catbak, #btn-ini-ir-restaurar')) {
                e.preventDefault();
                e.stopPropagation();
                alert('🔒 Solo el Dueño puede exportar o restaurar la Bóveda Local.');
                return;
            }
        }
    }, true);

    // Preparar campos de apertura al abrir los modales de POS, Inicio o Finanzas
    document.addEventListener('click', (e) => {
        if (
            e.target.closest('#pos-module-root') ||
            e.target.closest('#btn-ini-caja-accion') ||
            e.target.closest('#btn-fin-abrir-turno-card')
        ) {
            setTimeout(prepararModalAperturaAlAbrir, 0);
            setTimeout(prepararModalAperturaAlAbrir, 60);
        }
    });

    document.addEventListener('focusin', (e) => {
        if (
            e.target?.id === 'pos-ap-operador' ||
            e.target?.id === 'ini-apt-operador' ||
            e.target?.id === 'fin-apt-operador'
        ) {
            sincronizarInputsAperturaCaja();
        }
    });

    // Recordar último fondo inicial > 0 al abrir turno en POS, Inicio o Finanzas
    document.addEventListener('submit', (e) => {
        const mapaFondo = {
            'form-pos-apertura': 'pos-ap-fondo',
            'form-ini-abrir-turno': 'ini-apt-fondo',
            'form-fin-abrir-turno': 'fin-apt-fondo'
        };
        const inpId = mapaFondo[e.target?.id];
        if (!inpId) return;
        const val = parseFloat(document.getElementById(inpId)?.value);
        if (!isNaN(val) && val > 0) {
            try { localStorage.setItem(KEY_ULTIMO_FONDO_PC, String(val)); } catch { /* ignore */ }
        }
    }, true);

    function observarViewportPermisos() {
        const vp = document.getElementById('app-viewport');
        if (!vp) return;
        const obs = new MutationObserver(() => {
            if (aplicandoPermisos) return;
            if (timerObsPermisos) clearTimeout(timerObsPermisos);
            timerObsPermisos = setTimeout(() => {
                timerObsPermisos = null;
                aplicarPermisosEnInterfaz();
            }, 60);
        });
        obs.observe(vp, { childList: true, subtree: true });
    }

    window.addEventListener('cat-alogo:operador-cambiado', aplicarPermisosEnInterfaz);
    window.addEventListener('cat-alogo:equipo-actualizado', aplicarPermisosEnInterfaz);
    window.addEventListener('cat-alogo:especiales-cfg-actualizado', aplicarPermisosEnInterfaz);
    document.addEventListener('DOMContentLoaded', () => {
        asegurarEstilosPermisos();
        observarViewportPermisos();
        setTimeout(aplicarPermisosEnInterfaz, 150);
    });

    window.CatAlogoEquipoPermisos = {
        aplicar: aplicarPermisosEnInterfaz,
        solicitarPinSupervisor
    };
})();

