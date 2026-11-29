/* ==========================================================================
   MÓDULO: GUARDIA DE PERMISOS EN MÓDULOS Y PIN DE SUPERVISOR AL VUELO (FASE 3)
   - Oculta pestañas del menú lateral según rol (Finanzas, Cat-Web, Ajustes)
   - Redirige automáticamente si el operador activo está en una vista prohibida
   - Oculta precios de costo y márgenes en Inventario y Corte X si !verCostos
   - Bloquea edición de Inventario si !editarInventario
   - Modal/prompt de autorización "al vuelo" con PIN de supervisor (sin cambiar usuario)
   ========================================================================== */
(function () {
    const STYLE_ID = 'cat-equipo-permisos-styles';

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

    function vistaPermitidaParaOperador(vista) {
        if (!window.CatAlogoEquipo?.estaActivo()) return true;
        const eq = window.CatAlogoEquipo;
        if (vista === 'finanzas') return eq.tienePermiso('verFinanzas');
        if (vista === 'cat-web') return eq.tienePermiso('operarCatWeb');
        if (vista === 'ajustes') return eq.tienePermiso('accederAjustes');
        return true;
    }

    function aplicarPermisosEnInterfaz() {
        if (!window.CatAlogoEquipo) return;
        asegurarEstilosPermisos();

        const eq = window.CatAlogoEquipo;
        const activo = eq.estaActivo();
        const op = eq.obtenerOperadorActivo();
        const esDueno = !activo || (op && op.rol === 'dueno');

        document.body.classList.toggle('eq-active', activo);
        document.body.classList.toggle('eq-not-dueno', activo && !esDueno);
        document.body.classList.toggle('eq-hide-costos', activo && !eq.tienePermiso('verCostos'));
        document.body.classList.toggle('eq-no-edit-inv', activo && !eq.tienePermiso('editarInventario'));

        // 1. Mostrar u ocultar enlaces del menú lateral según permisos
        const mapaVistas = [
            { vista: 'finanzas', perm: 'verFinanzas' },
            { vista: 'cat-web', perm: 'operarCatWeb' },
            { vista: 'ajustes', perm: 'accederAjustes' }
        ];

        mapaVistas.forEach(({ vista, perm }) => {
            const link = document.querySelector(`.sidebar-nav .nav-link[data-vista="${vista}"]`);
            const li = link?.closest('.nav-item') || link;
            if (!li) return;
            const permitido = !activo || eq.tienePermiso(perm);
            li.style.display = permitido ? '' : 'none';
        });

        // 2. Si el operador actual está parado en una vista ahora prohibida, redirigir a POS
        const vistaActual = obtenerVistaActual();
        if (activo && !vistaPermitidaParaOperador(vistaActual)) {
            const destino = document.querySelector('.sidebar-nav .nav-link[data-vista="pos"]')
                || document.querySelector('.sidebar-nav .nav-link[data-vista="inicio"]');
            if (destino) destino.click();
        }

        // 3. Ocultar precios de costo en inputs del modal de producto si !verCostos
        if (activo && !eq.tienePermiso('verCostos')) {
            ['prod-precio-costo', 'inp-precio-costo', 'modal-prod-costo'].forEach(id => {
                const el = document.getElementById(id);
                const wrap = el?.closest('.form-group, .field, .mp-field') || el;
                if (wrap) wrap.style.display = 'none';
            });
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

    // Interceptar clics en menú lateral por si alguien intenta forzar una vista bloqueada
    document.addEventListener('click', (e) => {
        const link = e.target.closest('.sidebar-nav .nav-link[data-vista]');
        if (!link) return;
        const vista = link.getAttribute('data-vista');
        if (!vistaPermitidaParaOperador(vista)) {
            e.preventDefault();
            e.stopPropagation();
            alert('🔒 Tu perfil actual no tiene permiso para acceder a esta sección.');
        }
    }, true);

    function observarViewportPermisos() {
        const vp = document.getElementById('app-viewport');
        if (!vp) return;
        const obs = new MutationObserver(() => {
            aplicarPermisosEnInterfaz();
        });
        obs.observe(vp, { childList: true, subtree: true });
    }

    window.addEventListener('cat-alogo:operador-cambiado', aplicarPermisosEnInterfaz);
    window.addEventListener('cat-alogo:equipo-actualizado', aplicarPermisosEnInterfaz);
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

