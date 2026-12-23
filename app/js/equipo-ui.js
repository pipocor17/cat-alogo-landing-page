/* ==========================================================================
   MÓDULO: INTERFAZ DE MODO EQUIPO, AJUSTES -> EQUIPO Y PANTALLA PIN (FASE 2)
   - Inyecta pestaña "👥 Equipo & Roles" en Ajustes sin tocar ajustes.html
   - Pill superior de operador activo + atajo Ctrl + L
   - Modal de PIN resistente a F5 con teclado numérico + escape Firebase Auth
   ========================================================================== */
(function () {
    const STYLE_ID = 'cat-equipo-ui-styles';
    const TOPBAR_PILL_ID = 'cat-equipo-topbar-pill';
    const OVERLAY_ID = 'cat-equipo-pin-overlay';

    const uiState = {
        editandoId: null, // null | 'nuevo' | operadorId
        modalAbierto: false,
        modalForzado: false,
        operadorSeleccionadoId: null,
        pinIngresado: '',
        modoRecuperarPin: false,
        recuperacionVerificada: false
    };

    function escEq(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function obtenerInicialesEq(nombre) {
        const partes = String(nombre || 'OP').trim().split(/\s+/).filter(Boolean);
        if (partes.length === 0) return 'OP';
        return partes.map(p => p[0]).join('').slice(0, 2).toUpperCase();
    }

    /* --- 1. ESTILOS ENCAPSULADOS --- */
    function asegurarEstilosEquipoUi() {
        if (document.getElementById(STYLE_ID)) return;
        const st = document.createElement('style');
        st.id = STYLE_ID;
        st.textContent = `
            /* Pill en barra superior */
            #${TOPBAR_PILL_ID} {
                display: inline-flex;
                align-items: center;
                gap: 7px;
                padding: 6px 12px;
                border-radius: 999px;
                font-size: 0.77rem;
                font-weight: 700;
                cursor: pointer;
                border: 1px solid #cbd5e1;
                background: #f8fafc;
                color: #0f172a;
                white-space: nowrap;
                font-family: inherit;
                transition: transform 0.12s ease, box-shadow 0.15s ease;
            }
            #${TOPBAR_PILL_ID}:hover {
                transform: translateY(-1px);
                box-shadow: 0 3px 10px rgba(15, 23, 42, 0.08);
            }
            #${TOPBAR_PILL_ID}.rol-dueno {
                background: #eff6ff;
                border-color: #93c5fd;
                color: #1d4ed8;
            }
            #${TOPBAR_PILL_ID}.rol-empleado {
                background: #fef3c7;
                border-color: #f59e0b;
                color: #92400e;
                box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.18);
            }

            /* Tarjetas dentro de Ajustes -> Equipo */
            .eq-op-list { display: flex; flex-direction: column; gap: 0.65rem; margin-top: 0.75rem; }
            .eq-op-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 0.75rem;
                flex-wrap: wrap;
                padding: 0.85rem 1rem;
                border: 1px solid #e2e8f0;
                border-radius: 12px;
                background: #f8fafc;
            }
            .eq-op-row.is-paused { opacity: 0.62; background: #f1f5f9; }
            .eq-op-left { display: flex; align-items: center; gap: 0.75rem; min-width: 200px; }
            .eq-avatar {
                width: 38px; height: 38px; border-radius: 50%;
                display: flex; align-items: center; justify-content: center;
                font-weight: 800; font-size: 0.82rem; color: #fff; flex-shrink: 0;
            }
            .eq-avatar.rol-dueno { background: #1d4ed8; }
            .eq-avatar.rol-encargado { background: #0f766e; }
            .eq-avatar.rol-cajero { background: #d97706; }
            .eq-op-meta strong { display: block; font-size: 0.88rem; color: #0f172a; }
            .eq-op-meta small { display: block; font-size: 0.74rem; color: #64748b; margin-top: 2px; }
            .eq-op-actions { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; }

            .eq-form-box {
                margin-top: 0.9rem;
                padding: 1rem;
                border: 1.5px solid #bfdbfe;
                border-radius: 14px;
                background: #eff6ff;
            }
            .eq-perm-details {
                margin-top: 0.75rem;
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-radius: 10px;
                padding: 0.65rem 0.85rem;
            }
            .eq-perm-details summary {
                cursor: pointer;
                font-size: 0.8rem;
                font-weight: 700;
                color: #1e293b;
                user-select: none;
            }
            .eq-perm-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(215px, 1fr));
                gap: 0.5rem 0.85rem;
                margin-top: 0.75rem;
            }
            .eq-perm-item {
                display: flex;
                align-items: center;
                gap: 0.45rem;
                font-size: 0.77rem;
                color: #334155;
                cursor: pointer;
            }

            /* Overlay Pantalla de PIN (Cambio rápido / Bloqueo) */
            #${OVERLAY_ID} {
                position: fixed;
                inset: 0;
                z-index: 99980;
                background: rgba(15, 23, 42, 0.86);
                backdrop-filter: blur(6px);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 1rem;
                font-family: 'Inter', system-ui, sans-serif;
            }
            #${OVERLAY_ID}.active { display: flex; }
            .eq-pin-card {
                width: 100%;
                max-width: 440px;
                background: #ffffff;
                color: #0f172a;
                border-radius: 20px;
                padding: 1.5rem;
                box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
                max-height: 92vh;
                overflow-y: auto;
            }
            .eq-pin-header {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 0.75rem;
                margin-bottom: 1rem;
            }
            .eq-pin-header h3 { margin: 0; font-size: 1.08rem; font-weight: 800; color: #0f172a; }
            .eq-pin-header p { margin: 3px 0 0; font-size: 0.78rem; color: #64748b; }
            .eq-pin-close {
                border: none; background: #f1f5f9; color: #475569;
                width: 32px; height: 32px; border-radius: 50%;
                font-size: 1rem; font-weight: 700; cursor: pointer;
            }
            .eq-pin-close:hover { background: #e2e8f0; }

            .eq-picker-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
                gap: 0.6rem;
                margin-bottom: 1rem;
            }
            .eq-picker-btn {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 0.35rem;
                padding: 0.75rem 0.5rem;
                border-radius: 12px;
                border: 2px solid #e2e8f0;
                background: #f8fafc;
                cursor: pointer;
                font-family: inherit;
                transition: all 0.14s ease;
            }
            .eq-picker-btn:hover { border-color: #93c5fd; background: #eff6ff; }
            .eq-picker-btn.selected {
                border-color: #2563eb;
                background: #eff6ff;
                box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
            }
            .eq-picker-btn strong { font-size: 0.8rem; color: #0f172a; text-align: center; }
            .eq-picker-btn span { font-size: 0.68rem; color: #64748b; font-weight: 600; }

            .eq-pin-dots {
                display: flex;
                justify-content: center;
                gap: 10px;
                margin: 0.75rem 0;
                min-height: 22px;
            }
            .eq-pin-dot {
                width: 14px; height: 14px; border-radius: 50%;
                border: 2px solid #cbd5e1;
                background: transparent;
                transition: all 0.12s ease;
            }
            .eq-pin-dot.filled {
                background: #2563eb;
                border-color: #2563eb;
                transform: scale(1.08);
            }
            .eq-pin-error {
                min-height: 18px;
                text-align: center;
                font-size: 0.77rem;
                font-weight: 700;
                color: #dc2626;
                margin-bottom: 0.5rem;
            }
            .eq-keypad {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 0.5rem;
                max-width: 270px;
                margin: 0 auto 0.85rem;
            }
            .eq-key {
                height: 48px;
                border-radius: 12px;
                border: 1px solid #cbd5e1;
                background: #f8fafc;
                color: #0f172a;
                font-size: 1.1rem;
                font-weight: 700;
                cursor: pointer;
                font-family: inherit;
                transition: background 0.1s ease, transform 0.08s ease;
            }
            .eq-key:hover { background: #e2e8f0; }
            .eq-key:active { transform: scale(0.96); }
            .eq-key.is-ok { background: #047857; border-color: #047857; color: #ffffff; font-size: 0.9rem; }
            .eq-key.is-ok:hover { background: #065f46; }
            .eq-key.is-del { background: #fef2f2; border-color: #fecaca; color: #b91c1c; font-size: 0.95rem; }

            .eq-pin-footer {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 0.5rem;
                padding-top: 0.75rem;
                border-top: 1px solid #e2e8f0;
                font-size: 0.75rem;
            }
            .eq-link-btn {
                border: none; background: transparent; color: #2563eb;
                font-weight: 700; cursor: pointer; font-family: inherit; font-size: 0.76rem;
                padding: 2px 4px;
            }
            .eq-link-btn:hover { text-decoration: underline; }
        `;
        document.head.appendChild(st);
    }

    /* --- 2. INDICADOR EN BARRA SUPERIOR (TOPBAR) --- */
    function actualizarTopbarOperadorUi() {
        if (!window.CatAlogoEquipo) return;
        asegurarEstilosEquipoUi();

        const cfg = window.CatAlogoEquipo.obtenerConfig();
        const op = window.CatAlogoEquipo.obtenerOperadorActivo();
        const topbarRight = document.querySelector('.topbar-right');
        const userProfile = topbarRight?.querySelector('.user-profile');

        let pill = document.getElementById(TOPBAR_PILL_ID);

        if (!cfg.activo) {
            if (pill) pill.remove();
            return;
        }

        if (!pill && topbarRight) {
            pill = document.createElement('button');
            pill.type = 'button';
            pill.id = TOPBAR_PILL_ID;
            pill.title = 'Cambiar operador o bloquear pantalla (Ctrl + L)';
            pill.addEventListener('click', () => abrirModalPinEquipo(false));
            if (userProfile) topbarRight.insertBefore(pill, userProfile);
            else topbarRight.appendChild(pill);
        }

        if (pill) {
            pill.classList.remove('rol-dueno', 'rol-empleado');
            if (!op) {
                pill.classList.add('rol-empleado');
                pill.textContent = '🔒 Pantalla bloqueada • Ingresar PIN';
            } else if (op.rol === 'dueno') {
                pill.classList.add('rol-dueno');
                pill.textContent = `👑 Modo Dueño: ${op.nombre} • Cambiar`;
            } else {
                const etq = window.CatAlogoEquipo.ETIQUETAS_ROL[op.rol] || 'Empleado';
                pill.classList.add('rol-empleado');
                pill.textContent = `👤 Modo ${etq}: ${op.nombre} • Cambiar`;
            }
        }

        // Sincronizar también el bloque de perfil de la barra superior
        if (op) {
            const etq = window.CatAlogoEquipo.ETIQUETAS_ROL[op.rol] || 'Operador';
            const elNom = userProfile?.querySelector('.user-name');
            const elRol = userProfile?.querySelector('.user-role');
            const elAv = userProfile?.querySelector('.user-avatar');
            if (elNom) elNom.textContent = op.nombre;
            if (elRol) elRol.textContent = etq;
            if (elAv && !elAv.querySelector('img')) elAv.textContent = obtenerInicialesEq(op.nombre);
        }
    }

    /* --- 3. MODAL / PANTALLA DE PIN + ESCAPE "¿OLVIDASTE TU PIN?" --- */
    function asegurarOverlayPin() {
        asegurarEstilosEquipoUi();
        let ov = document.getElementById(OVERLAY_ID);
        if (!ov) {
            ov = document.createElement('div');
            ov.id = OVERLAY_ID;
            document.body.appendChild(ov);
        }
        return ov;
    }

    function abrirModalPinEquipo(forzado = false) {
        if (!window.CatAlogoEquipo?.estaActivo()) return;
        const cfg = window.CatAlogoEquipo.obtenerConfig();
        const activos = cfg.operadores.filter(o => o.activo);
        if (activos.length === 0) return;

        uiState.modalAbierto = true;
        uiState.modalForzado = Boolean(forzado || window.CatAlogoEquipo.estaBloqueadaPantalla());
        uiState.pinIngresado = '';
        uiState.modoRecuperarPin = false;
        uiState.recuperacionVerificada = false;

        const actual = window.CatAlogoEquipo.obtenerOperadorActivo();
        if (!uiState.operadorSeleccionadoId || !activos.some(o => o.id === uiState.operadorSeleccionadoId)) {
            uiState.operadorSeleccionadoId = actual?.id || activos[0].id;
        }

        renderizarModalPinEquipo();
    }

    function cerrarModalPinEquipo() {
        if (uiState.modalForzado && window.CatAlogoEquipo?.estaBloqueadaPantalla()) return;
        uiState.modalAbierto = false;
        uiState.pinIngresado = '';
        uiState.modoRecuperarPin = false;
        uiState.recuperacionVerificada = false;
        document.getElementById(OVERLAY_ID)?.classList.remove('active');
    }

    async function confirmarPinModal() {
        if (!uiState.operadorSeleccionadoId) return;
        const errEl = document.getElementById('eq-pin-error-msg');
        if (uiState.pinIngresado.length < 4) {
            if (errEl) errEl.textContent = 'Ingresa un PIN de 4 a 6 dígitos.';
            return;
        }

        const res = await window.CatAlogoEquipo.iniciarSesionOperador(
            uiState.operadorSeleccionadoId,
            uiState.pinIngresado
        );

        if (!res.ok) {
            uiState.pinIngresado = '';
            actualizarPuntosPin();
            if (errEl) errEl.textContent = `❌ ${res.error}`;
            return;
        }

        uiState.modalForzado = false;
        cerrarModalPinEquipo();
        actualizarTopbarOperadorUi();
        renderizarPanelEquipoEnAjustes();
    }

    function actualizarPuntosPin() {
        const cont = document.getElementById('eq-pin-dots-box');
        if (!cont) return;
        const largo = Math.max(4, uiState.pinIngresado.length);
        let html = '';
        for (let i = 0; i < Math.min(6, largo); i++) {
            html += `<span class="eq-pin-dot ${i < uiState.pinIngresado.length ? 'filled' : ''}"></span>`;
        }
        cont.innerHTML = html;
    }

    async function ejecutarReautenticacionDueno(tipo) {
        const errEl = document.getElementById('eq-rec-error');
        if (errEl) errEl.textContent = '';

        const authState = window.CatAlogoAuth?.getState?.();
        const fbUser = window.firebase?.auth?.()?.currentUser || null;

        if (authState?.modoLocalSinFirebase || !fbUser) {
            const ok = confirm('Modo local sin sesión Firebase activa. ¿Confirmás que sos el Dueño y querés restablecer el PIN?');
            if (ok) {
                uiState.recuperacionVerificada = true;
                renderizarModalPinEquipo();
            }
            return;
        }

        try {
            if (tipo === 'google') {
                const provider = new window.firebase.auth.GoogleAuthProvider();
                await fbUser.reauthenticateWithPopup(provider);
            } else {
                const pass = (document.getElementById('eq-rec-fb-pass')?.value || '').trim();
                if (!pass) {
                    if (errEl) errEl.textContent = 'Ingresa la contraseña de tu cuenta.';
                    return;
                }
                const cred = window.firebase.auth.EmailAuthProvider.credential(fbUser.email, pass);
                await fbUser.reauthenticateWithCredential(cred);
            }
            uiState.recuperacionVerificada = true;
            renderizarModalPinEquipo();
        } catch (err) {
            if (errEl) {
                const msg = err?.code === 'auth/wrong-password' || err?.code === 'auth/invalid-credential'
                    ? 'Contraseña incorrecta.'
                    : (err?.message || 'No se pudo validar tu identidad.');
                errEl.textContent = `❌ ${msg}`;
            }
        }
    }

    async function guardarNuevoPinRecuperado() {
        const errEl = document.getElementById('eq-rec-error');
        const p1 = (document.getElementById('eq-rec-pin1')?.value || '').trim();
        const p2 = (document.getElementById('eq-rec-pin2')?.value || '').trim();

        if (!window.CatAlogoEquipo.validarFormatoPin(p1)) {
            if (errEl) errEl.textContent = 'El nuevo PIN debe tener entre 4 y 6 números.';
            return;
        }
        if (p1 !== p2) {
            if (errEl) errEl.textContent = 'Los PIN ingresados no coinciden.';
            return;
        }

        await window.CatAlogoEquipo.actualizarOperador(window.CatAlogoEquipo.ID_DUENO, { pin: p1 });
        await window.CatAlogoEquipo.iniciarSesionOperador(window.CatAlogoEquipo.ID_DUENO, p1);
        uiState.modalForzado = false;
        cerrarModalPinEquipo();
        actualizarTopbarOperadorUi();
        renderizarPanelEquipoEnAjustes();
        alert('✅ PIN del Dueño restablecido y sincronizado. Ya ingresaste en Modo Dueño.');
    }

    function renderizarModalPinEquipo() {
        const ov = asegurarOverlayPin();
        const cfg = window.CatAlogoEquipo.obtenerConfig();
        const activos = cfg.operadores.filter(o => o.activo);

        if (uiState.modoRecuperarPin) {
            const fbUser = window.firebase?.auth?.()?.currentUser || null;
            const providers = (fbUser?.providerData || []).map(p => p.providerId);
            const usaGoogle = providers.includes('google.com');
            const usaPass = providers.includes('password');

            ov.innerHTML = `
                <div class="eq-pin-card">
                    <div class="eq-pin-header">
                        <div>
                            <h3>🔑 Recuperar PIN del Dueño</h3>
                            <p>Valida tu cuenta principal para crear un PIN nuevo sin perder datos.</p>
                        </div>
                    </div>

                    ${!uiState.recuperacionVerificada ? `
                        <div style="display:flex; flex-direction:column; gap:0.75rem;">
                            <div style="padding:0.7rem 0.85rem; border-radius:10px; background:#f8fafc; border:1px solid #e2e8f0; font-size:0.78rem; color:#334155;">
                                Cuenta: <strong>${escEq(fbUser?.email || 'Modo Local')}</strong><br>
                                <small style="color:#64748b;">Tip: también podés cambiar tu PIN desde tu App Android (Llave Maestra) y se actualiza aquí en 2 segundos.</small>
                            </div>

                            ${usaPass ? `
                                <div>
                                    <label style="display:block; font-size:0.76rem; font-weight:700; margin-bottom:4px;">Contraseña de tu cuenta Cat-Alogo</label>
                                    <input type="password" id="eq-rec-fb-pass" class="cfg-input" placeholder="Ingresa tu contraseña de acceso" style="width:100%;">
                                    <button type="button" class="cfg-btn cfg-btn-primary" id="btn-eq-rec-pass" style="width:100%; margin-top:0.5rem;">Validar Contraseña</button>
                                </div>
                            ` : ''}

                            ${usaGoogle ? `
                                <button type="button" class="cfg-btn cfg-btn-indigo" id="btn-eq-rec-google" style="width:100%;">🔐 Revalidar con Google</button>
                            ` : ''}

                            ${(!usaPass && !usaGoogle) ? `
                                <button type="button" class="cfg-btn cfg-btn-primary" id="btn-eq-rec-local" style="width:100%;">Continuar (Modo Local)</button>
                            ` : ''}

                            <div class="eq-pin-error" id="eq-rec-error"></div>
                        </div>
                    ` : `
                        <div style="display:flex; flex-direction:column; gap:0.65rem;">
                            <div style="padding:0.65rem; border-radius:10px; background:#ecfdf5; border:1px solid #a7f3d0; color:#065f46; font-size:0.78rem; font-weight:700;">
                                ✅ Identidad verificada. Definí tu nuevo PIN de Dueño:
                            </div>
                            <input type="password" id="eq-rec-pin1" class="cfg-input" inputmode="numeric" maxlength="6" placeholder="Nuevo PIN (4 a 6 números)">
                            <input type="password" id="eq-rec-pin2" class="cfg-input" inputmode="numeric" maxlength="6" placeholder="Repite el nuevo PIN">
                            <div class="eq-pin-error" id="eq-rec-error"></div>
                            <button type="button" class="cfg-btn cfg-btn-primary" id="btn-eq-rec-save" style="width:100%;">💾 Guardar Nuevo PIN y Entrar</button>
                        </div>
                    `}

                    <div class="eq-pin-footer" style="margin-top:0.85rem;">
                        <button type="button" class="eq-link-btn" id="btn-eq-rec-volver">← Volver al teclado PIN</button>
                        <span></span>
                    </div>
                </div>
            `;

            ov.classList.add('active');
            ov.querySelector('#btn-eq-rec-volver')?.addEventListener('click', () => {
                uiState.modoRecuperarPin = false;
                uiState.recuperacionVerificada = false;
                renderizarModalPinEquipo();
            });
            ov.querySelector('#btn-eq-rec-pass')?.addEventListener('click', () => ejecutarReautenticacionDueno('password'));
            ov.querySelector('#btn-eq-rec-google')?.addEventListener('click', () => ejecutarReautenticacionDueno('google'));
            ov.querySelector('#btn-eq-rec-local')?.addEventListener('click', () => ejecutarReautenticacionDueno('local'));
            ov.querySelector('#btn-eq-rec-save')?.addEventListener('click', guardarNuevoPinRecuperado);
            return;
        }

        const selOp = activos.find(o => o.id === uiState.operadorSeleccionadoId) || activos[0];
        if (selOp) uiState.operadorSeleccionadoId = selOp.id;

        const cardsHtml = activos.map(op => {
            const etq = window.CatAlogoEquipo.ETIQUETAS_ROL[op.rol] || op.rol;
            const sel = op.id === uiState.operadorSeleccionadoId;
            return `
                <button type="button" class="eq-picker-btn ${sel ? 'selected' : ''}" data-pick-op="${escEq(op.id)}">
                    <div class="eq-avatar rol-${escEq(op.rol)}">${escEq(obtenerInicialesEq(op.nombre))}</div>
                    <strong>${escEq(op.nombre)}</strong>
                    <span>${escEq(etq)}</span>
                </button>
            `;
        }).join('');

        ov.innerHTML = `
            <div class="eq-pin-card">
                <div class="eq-pin-header">
                    <div>
                        <h3>🔐 ${uiState.modalForzado ? 'Seleccionar Operador' : 'Cambiar Operador'}</h3>
                        <p>Elegí tu perfil e ingresá tu PIN para continuar (atajo: Ctrl + L).</p>
                    </div>
                    ${!uiState.modalForzado ? '<button type="button" class="eq-pin-close" id="btn-eq-pin-close" title="Cerrar">✕</button>' : ''}
                </div>

                <div class="eq-picker-grid">${cardsHtml}</div>

                <div style="text-align:center; font-size:0.8rem; color:#475569; font-weight:600;">
                    PIN para <strong>${escEq(selOp?.nombre || '')}</strong>
                </div>

                <div class="eq-pin-dots" id="eq-pin-dots-box"></div>
                <div class="eq-pin-error" id="eq-pin-error-msg"></div>

                <div class="eq-keypad" id="eq-pin-keypad">
                    <button type="button" class="eq-key" data-k="1">1</button>
                    <button type="button" class="eq-key" data-k="2">2</button>
                    <button type="button" class="eq-key" data-k="3">3</button>
                    <button type="button" class="eq-key" data-k="4">4</button>
                    <button type="button" class="eq-key" data-k="5">5</button>
                    <button type="button" class="eq-key" data-k="6">6</button>
                    <button type="button" class="eq-key" data-k="7">7</button>
                    <button type="button" class="eq-key" data-k="8">8</button>
                    <button type="button" class="eq-key" data-k="9">9</button>
                    <button type="button" class="eq-key is-del" data-k="del">⌫</button>
                    <button type="button" class="eq-key" data-k="0">0</button>
                    <button type="button" class="eq-key is-ok" data-k="ok">Entrar</button>
                </div>

                <div class="eq-pin-footer">
                    <button type="button" class="eq-link-btn" id="btn-eq-olvide-pin">¿Olvidaste tu PIN? (Dueño)</button>
                    ${!uiState.modalForzado ? '<button type="button" class="eq-link-btn" id="btn-eq-bloquear-ahora" style="color:#b45309;">🔒 Bloquear pantalla</button>' : '<span style="color:#94a3b8;">Cat-Alogo Equipo</span>'}
                </div>
            </div>
        `;

        ov.classList.add('active');
        actualizarPuntosPin();

        ov.querySelector('#btn-eq-pin-close')?.addEventListener('click', cerrarModalPinEquipo);
        ov.querySelector('#btn-eq-olvide-pin')?.addEventListener('click', () => {
            uiState.modoRecuperarPin = true;
            uiState.recuperacionVerificada = false;
            renderizarModalPinEquipo();
        });
        ov.querySelector('#btn-eq-bloquear-ahora')?.addEventListener('click', () => {
            window.CatAlogoEquipo.bloquearPantalla('manual');
        });

        ov.querySelectorAll('[data-pick-op]').forEach(btn => {
            btn.addEventListener('click', () => {
                uiState.operadorSeleccionadoId = btn.getAttribute('data-pick-op');
                uiState.pinIngresado = '';
                renderizarModalPinEquipo();
            });
        });

        ov.querySelector('#eq-pin-keypad')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-k]');
            if (!btn) return;
            const k = btn.getAttribute('data-k');
            const errEl = document.getElementById('eq-pin-error-msg');
            if (errEl) errEl.textContent = '';

            if (k === 'del') {
                uiState.pinIngresado = uiState.pinIngresado.slice(0, -1);
                actualizarPuntosPin();
            } else if (k === 'ok') {
                confirmarPinModal();
            } else if (uiState.pinIngresado.length < 6) {
                uiState.pinIngresado += k;
                actualizarPuntosPin();
            }
        });
    }

    /* --- 4. PESTAÑA "👥 EQUIPO & ROLES" DENTRO DE AJUSTES --- */
    function asegurarPestanaEquipoEnAjustes() {
        const root = document.getElementById('config-module-root');
        const tabsBar = document.getElementById('cfg-tabs-bar');
        if (!root || !tabsBar) return false;

        if (!tabsBar.querySelector('.cfg-tab[data-cfgtab="equipo"]')) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cfg-tab';
            btn.setAttribute('data-cfgtab', 'equipo');
            btn.textContent = '👥 Equipo & Roles';
            tabsBar.appendChild(btn);
        }

        if (!document.getElementById('cfg-panel-equipo')) {
            const panel = document.createElement('section');
            panel.className = 'cfg-panel';
            panel.id = 'cfg-panel-equipo';
            const paneles = root.querySelectorAll('.cfg-panel');
            const ultimo = paneles[paneles.length - 1];
            if (ultimo && ultimo.parentNode) ultimo.parentNode.insertBefore(panel, ultimo.nextSibling);
            else root.appendChild(panel);
        }

        return true;
    }

    function construirFormularioOperadorHtml(opEdit = null) {
        const esNuevo = !opEdit;
        const esDueno = opEdit && opEdit.rol === 'dueno';
        const rolInit = esNuevo ? 'cajero' : opEdit.rol;
        const perms = opEdit?.permisos || window.CatAlogoEquipo.PLANTILLAS_PERMISOS[rolInit];

        return `
            <form id="form-eq-operador" class="eq-form-box">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
                    <strong style="font-size:0.88rem; color:#1e3a8a;">
                        ${esNuevo ? '➕ Nuevo Empleado (Encargado o Cajero)' : (esDueno ? '👑 Editar Perfil del Dueño' : `✏️ Editar a ${escEq(opEdit.nombre)}`)}
                    </strong>
                    <button type="button" class="cfg-btn cfg-btn-light cfg-btn-sm" id="btn-eq-cancelar-form">Cancelar</button>
                </div>

                <div class="cfg-form-grid-2">
                    <div class="cfg-field">
                        <label for="eq-f-nombre">Nombre *</label>
                        <input type="text" id="eq-f-nombre" class="cfg-input" value="${escEq(opEdit?.nombre || '')}" placeholder="Ej: Marta" required>
                    </div>

                    ${!esDueno ? `
                        <div class="cfg-field">
                            <label for="eq-f-rol">Rol Base</label>
                            <select id="eq-f-rol" class="cfg-input">
                                <option value="cajero" ${rolInit === 'cajero' ? 'selected' : ''}>Cajero / Vendedor</option>
                                <option value="encargado" ${rolInit === 'encargado' ? 'selected' : ''}>Encargado</option>
                            </select>
                        </div>
                    ` : `
                        <div class="cfg-field">
                            <label>Rol</label>
                            <input type="text" class="cfg-input" value="Dueño (Único • Acceso total)" disabled>
                        </div>
                    `}

                    <div class="cfg-field">
                        <label for="eq-f-pin">${esNuevo ? 'PIN de acceso (4 a 6 dígitos) *' : 'Cambiar PIN (dejar vacío para mantener)'}</label>
                        <input type="password" id="eq-f-pin" class="cfg-input" inputmode="numeric" maxlength="6" placeholder="${esNuevo ? 'Ej: 4580' : 'Opcional'}">
                    </div>

                    ${!esDueno ? `
                        <div class="cfg-field">
                            <label for="eq-f-max-desc">Tope de descuento sin supervisor (%)</label>
                            <input type="number" id="eq-f-max-desc" class="cfg-input" min="0" max="100" value="${Number(perms.maxDescuentoPct) || 0}">
                        </div>
                    ` : ''}
                </div>

                ${!esDueno ? `
                    <details class="eq-perm-details">
                        <summary>⚙️ Personalizar permisos (avanzado)</summary>
                        <div class="eq-perm-grid">
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-acc-inv" ${perms.accederInventario ? 'checked' : ''}> Acceder a Inventario</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-inv" ${perms.editarInventario ? 'checked' : ''}> Crear / editar productos en Inventario</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-acc-stock" ${perms.accederControlStock ? 'checked' : ''}> Acceder a Control de Stock</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-acc-pe" ${perms.accederPedidosEspeciales !== false ? 'checked' : ''}> Acceder a Pedidos Especiales</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-acc-clientes" ${perms.accederClientes ? 'checked' : ''}> Acceder a Clientes (Fiados)</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-acc-pdf" ${perms.accederDisenoPdf ? 'checked' : ''}> Acceder a Catálogo PDF</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-catweb" ${perms.operarCatWeb ? 'checked' : ''}> Acceder y operar Cat-Web</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-finanzas" ${perms.verFinanzas ? 'checked' : ''}> Ver Hub Financiero</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-costos" ${perms.verCostos ? 'checked' : ''}> Ver precios de costo y márgenes</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-anular" ${perms.anularVentas ? 'checked' : ''}> Anular tickets sin supervisor</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-forzar-may" ${perms.forzarMayoristaPOS ? 'checked' : ''}> Forzar precio mayorista en POS sin mínimo</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-ciego" ${perms.forzarModoCiego ? 'checked' : ''}> Forzar Modo Ciego al hacer arqueo</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-caja" ${perms.abrirCerrarCaja ? 'checked' : ''}> Abrir y cerrar caja</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-retiros" ${perms.registrarRetiros ? 'checked' : ''}> Registrar retiros / gastos de gaveta</label>
                            <label class="eq-perm-item"><input type="checkbox" id="eq-p-ajustes" ${perms.accederAjustes ? 'checked' : ''}> Acceder a Ajustes generales</label>
                        </div>
                    </details>
                ` : ''}

                <div class="cfg-save-bar" style="margin-top:0.85rem;">
                    <button type="submit" class="cfg-btn cfg-btn-primary">💾 ${esNuevo ? 'Crear Empleado' : 'Guardar Cambios'}</button>
                </div>
            </form>
        `;
    }

    function renderizarPanelEquipoEnAjustes() {
        if (!window.CatAlogoEquipo) return;
        if (!asegurarPestanaEquipoEnAjustes()) return;
        asegurarEstilosEquipoUi();

        const panel = document.getElementById('cfg-panel-equipo');
        if (!panel) return;

        const cfg = window.CatAlogoEquipo.obtenerConfig();
        const opActivo = window.CatAlogoEquipo.obtenerOperadorActivo();

        // Si el Modo Equipo está activo y el operador actual NO es Dueño, bloquear edición
        if (cfg.activo && opActivo && opActivo.rol !== 'dueno') {
            panel.innerHTML = `
                <article class="cfg-card">
                    <div class="cfg-card-head">
                        <div>
                            <h3>🔒 Gestión de Equipo (Solo Dueño)</h3>
                            <p>Estás operando en modo <strong>${escEq(window.CatAlogoEquipo.ETIQUETAS_ROL[opActivo.rol] || opActivo.rol)} (${escEq(opActivo.nombre)})</strong>. Cambiá al perfil Dueño para administrar empleados y PINs.</p>
                        </div>
                    </div>
                    <button type="button" class="cfg-btn cfg-btn-primary" id="btn-eq-cambiar-desde-panel">🔑 Cambiar a Perfil Dueño</button>
                </article>
            `;
            panel.querySelector('#btn-eq-cambiar-desde-panel')?.addEventListener('click', () => abrirModalPinEquipo(false));
            return;
        }

        const dueno = cfg.operadores[0];
        const staff = cfg.operadores.slice(1);
        const opEditando = uiState.editandoId && uiState.editandoId !== 'nuevo'
            ? cfg.operadores.find(o => o.id === uiState.editandoId)
            : null;

        const staffHtml = staff.length === 0
            ? `<div style="padding:1rem; text-align:center; border:1px dashed #cbd5e1; border-radius:12px; color:#64748b; font-size:0.8rem;">
                   Todavía no agregaste empleados. Tocá <strong>+ Agregar Empleado</strong> para crear Encargados o Cajeros.
               </div>`
            : staff.map(op => {
                const etq = window.CatAlogoEquipo.ETIQUETAS_ROL[op.rol] || op.rol;
                const descMax = Number(op.permisos?.maxDescuentoPct) || 0;
                const modulosOcultos = [];
                if (!op.permisos?.accederInventario) modulosOcultos.push('Inventario');
                if (!op.permisos?.accederControlStock) modulosOcultos.push('Stock');
                if (op.permisos?.accederPedidosEspeciales === false) modulosOcultos.push('Pedidos Esp.');
                if (!op.permisos?.accederClientes) modulosOcultos.push('Clientes');
                if (!op.permisos?.accederDisenoPdf) modulosOcultos.push('PDF');
                if (!op.permisos?.operarCatWeb) modulosOcultos.push('Cat-Web');

                const resumenPerms = [
                    op.permisos?.verFinanzas ? 'Ve Finanzas' : 'Sin Finanzas',
                    modulosOcultos.length > 0 ? `Sin: ${modulosOcultos.join(', ')}` : 'Todos los módulos',
                    `Desc. máx ${descMax}%`,
                    op.permisos?.forzarModoCiego ? 'Arqueo Ciego' : 'Arqueo normal'
                ].join(' • ');

                return `
                    <div class="eq-op-row ${op.activo ? '' : 'is-paused'}" data-op-id="${escEq(op.id)}">
                        <div class="eq-op-left">
                            <div class="eq-avatar rol-${escEq(op.rol)}">${escEq(obtenerInicialesEq(op.nombre))}</div>
                            <div class="eq-op-meta">
                                <strong>${escEq(op.nombre)} <span class="${op.activo ? 'cfg-badge-ok' : 'cfg-badge-soft'}" style="margin-left:6px;">${escEq(etq)}${op.activo ? '' : ' • Pausado'}</span></strong>
                                <small>${escEq(resumenPerms)}</small>
                            </div>
                        </div>
                        <div class="eq-op-actions">
                            <label class="cfg-toggle-pill" title="Activar o pausar acceso de este empleado">
                                <input type="checkbox" class="eq-chk-op-activo" ${op.activo ? 'checked' : ''}>
                                <span class="cfg-toggle-slider"></span>
                            </label>
                            <button type="button" class="cfg-btn cfg-btn-light cfg-btn-sm eq-btn-editar">✏️ Editar</button>
                            <button type="button" class="cfg-btn cfg-btn-light cfg-btn-sm eq-btn-borrar" style="color:#dc2626;">🗑️</button>
                        </div>
                    </div>
                `;
            }).join('');

        panel.innerHTML = `
            <div class="cfg-col" style="display:flex; flex-direction:column; gap:1rem;">
                <!-- TARJETA 1: ACTIVACIÓN Y REGLAS -->
                <article class="cfg-card">
                    <div class="cfg-card-head">
                        <div>
                            <h3>👥 Modo Equipo &amp; Perfiles con PIN (PC ↔ App)</h3>
                            <p>Crea perfiles de <strong>Encargado</strong> y <strong>Cajero</strong> para tu PC compartida. Tu App Android queda como Llave Maestra del Dueño.</p>
                        </div>
                        <span class="${cfg.activo ? 'cfg-badge-ok' : 'cfg-badge-soft'}">
                            ${cfg.activo ? '🟢 Activo' : 'Apagado (Modo Individual)'}
                        </span>
                    </div>

                    <div class="cfg-toggle-item">
                        <div>
                            <strong>Activar Modo Equipo / Empleados</strong>
                            <small>${cfg.activo ? 'Pide PIN al cambiar de operador o recargar si la pantalla está bloqueada. Atajo: Ctrl + L.' : 'Apagado por defecto: trabajás directo sin pantallas de PIN.'}</small>
                        </div>
                        <label class="cfg-toggle-pill">
                            <input type="checkbox" id="eq-chk-master-activo" ${cfg.activo ? 'checked' : ''}>
                            <span class="cfg-toggle-slider"></span>
                        </label>
                    </div>

                    ${cfg.activo ? `
                        <div class="cfg-form-grid-2" style="margin-top:0.85rem;">
                            <div class="cfg-field">
                                <label for="eq-sel-autobloqueo">Auto-bloqueo si el Dueño se olvida la sesión abierta</label>
                                <select id="eq-sel-autobloqueo" class="cfg-input">
                                    <option value="0" ${cfg.autoBloqueoDuenoMin === 0 ? 'selected' : ''}>Desactivado (Ideal local familiar)</option>
                                    <option value="5" ${cfg.autoBloqueoDuenoMin === 5 ? 'selected' : ''}>Tras 5 minutos de inactividad</option>
                                    <option value="10" ${cfg.autoBloqueoDuenoMin === 10 ? 'selected' : ''}>Tras 10 minutos de inactividad</option>
                                    <option value="15" ${cfg.autoBloqueoDuenoMin === 15 ? 'selected' : ''}>Tras 15 minutos de inactividad</option>
                                </select>
                                <small style="color:#64748b; font-size:0.71rem;">Solo se activa si el turno abierto pertenece a un empleado (nunca si el Dueño atiende su propia caja).</small>
                            </div>
                            <div class="cfg-field" style="display:flex; flex-direction:column; justify-content:center;">
                                <label class="cfg-switch-row" style="margin:0;">
                                    <input type="checkbox" id="eq-chk-cierre-ajeno" ${cfg.permitirCierreAjeno ? 'checked' : ''}>
                                    <span>
                                        <strong>Permitir que otro empleado cierre una caja ajena</strong>
                                        <small>Apagado = solo cierra quien abrió el turno (el Dueño siempre puede cerrar cualquier caja).</small>
                                    </span>
                                </label>
                            </div>
                        </div>

                        <div style="margin-top:0.75rem; display:flex; gap:0.5rem; flex-wrap:wrap;">
                            <button type="button" class="cfg-btn cfg-btn-indigo cfg-btn-sm" id="btn-eq-probar-cambio">🔄 Cambiar Operador ahora (Ctrl + L)</button>
                        </div>
                    ` : ''}
                </article>

                <!-- TARJETA 2: DUEÑO + EMPLEADOS -->
                <article class="cfg-card">
                    <div class="cfg-card-head">
                        <div>
                            <h3>🪪 Perfiles del Comercio (${cfg.operadores.length})</h3>
                            <p>Siempre existe <strong>1 único Dueño</strong>. Podés agregar todos los Encargados y Cajeros que necesites.</p>
                        </div>
                        <button type="button" class="cfg-btn cfg-btn-primary cfg-btn-sm" id="btn-eq-nuevo-op">+ Agregar Empleado</button>
                    </div>

                    <div class="eq-op-list">
                        <!-- DUEÑO ÚNICO -->
                        <div class="eq-op-row" data-op-id="${escEq(dueno.id)}" style="background:#eff6ff; border-color:#bfdbfe;">
                            <div class="eq-op-left">
                                <div class="eq-avatar rol-dueno">${escEq(obtenerInicialesEq(dueno.nombre))}</div>
                                <div class="eq-op-meta">
                                    <strong>👑 ${escEq(dueno.nombre)} <span class="cfg-badge-indigo" style="margin-left:6px;">Dueño (Único)</span></strong>
                                    <small>${dueno.pinHash ? '🔒 PIN configurado • Acceso total a todos los módulos' : '⚠️ Sin PIN configurado todavía'}</small>
                                </div>
                            </div>
                            <div class="eq-op-actions">
                                <button type="button" class="cfg-btn cfg-btn-light cfg-btn-sm eq-btn-editar">🔑 Editar / PIN</button>
                            </div>
                        </div>

                        <!-- STAFF -->
                        ${staffHtml}
                    </div>

                    ${uiState.editandoId ? construirFormularioOperadorHtml(opEditando) : ''}
                </article>
            </div>
        `;

        enlazarEventosPanelEquipo(panel);
    }

    function enlazarEventosPanelEquipo(panel) {
        panel.querySelector('#eq-chk-master-activo')?.addEventListener('change', async (e) => {
            const activar = e.target.checked;
            const cfg = window.CatAlogoEquipo.obtenerConfig();
            const dueno = cfg.operadores[0];

            if (activar) {
                let pinDueno = '';
                if (!dueno.pinHash) {
                    const p1 = prompt('🔐 Para activar el Modo Equipo, definí el PIN del Dueño (4 a 6 números):');
                    if (p1 === null) { e.target.checked = false; return; }
                    if (!window.CatAlogoEquipo.validarFormatoPin(p1)) {
                        alert('El PIN debe tener entre 4 y 6 dígitos numéricos.');
                        e.target.checked = false;
                        return;
                    }
                    const p2 = prompt('🔐 Repetí el PIN del Dueño para confirmarlo:');
                    if (p1.trim() !== String(p2 || '').trim()) {
                        alert('Los PIN ingresados no coinciden.');
                        e.target.checked = false;
                        return;
                    }
                    pinDueno = p1.trim();
                }
                try {
                    await window.CatAlogoEquipo.activarModoEquipo({ pinDueno });
                    actualizarTopbarOperadorUi();
                    renderizarPanelEquipoEnAjustes();
                    alert('✅ Modo Equipo activado. Ya podés agregar Encargados y Cajeros.');
                } catch (err) {
                    alert(`⚠️ ${err.message}`);
                    e.target.checked = false;
                }
            } else {
                const ok = confirm('¿Desactivar el Modo Equipo? Todos los perfiles guardados se conservan, pero la PC volverá a trabajar sin pantallas de PIN.');
                if (!ok) { e.target.checked = true; return; }
                window.CatAlogoEquipo.desactivarModoEquipo();
                actualizarTopbarOperadorUi();
                renderizarPanelEquipoEnAjustes();
            }
        });

        panel.querySelector('#eq-sel-autobloqueo')?.addEventListener('change', (e) => {
            const cfg = window.CatAlogoEquipo.obtenerConfig();
            cfg.autoBloqueoDuenoMin = parseInt(e.target.value, 10) || 0;
            window.CatAlogoEquipo.guardarConfig(cfg);
        });

        panel.querySelector('#eq-chk-cierre-ajeno')?.addEventListener('change', (e) => {
            const cfg = window.CatAlogoEquipo.obtenerConfig();
            cfg.permitirCierreAjeno = e.target.checked;
            window.CatAlogoEquipo.guardarConfig(cfg);
        });

        panel.querySelector('#btn-eq-probar-cambio')?.addEventListener('click', () => abrirModalPinEquipo(false));

        panel.querySelector('#btn-eq-nuevo-op')?.addEventListener('click', () => {
            uiState.editandoId = 'nuevo';
            renderizarPanelEquipoEnAjustes();
            document.getElementById('eq-f-nombre')?.focus();
        });

        panel.querySelector('#btn-eq-cancelar-form')?.addEventListener('click', () => {
            uiState.editandoId = null;
            renderizarPanelEquipoEnAjustes();
        });

        // Al cambiar el rol base en el formulario, actualizar automáticamente los checkboxes recomendados
        panel.querySelector('#eq-f-rol')?.addEventListener('change', (e) => {
            const rol = e.target.value;
            const p = window.CatAlogoEquipo.PLANTILLAS_PERMISOS[rol] || window.CatAlogoEquipo.PLANTILLAS_PERMISOS.cajero;
            const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
            setChk('eq-p-acc-inv', p.accederInventario);
            setChk('eq-p-inv', p.editarInventario);
            setChk('eq-p-acc-stock', p.accederControlStock);
            setChk('eq-p-acc-pe', p.accederPedidosEspeciales);
            setChk('eq-p-acc-clientes', p.accederClientes);
            setChk('eq-p-acc-pdf', p.accederDisenoPdf);
            setChk('eq-p-catweb', p.operarCatWeb);
            setChk('eq-p-finanzas', p.verFinanzas);
            setChk('eq-p-costos', p.verCostos);
            setChk('eq-p-anular', p.anularVentas);
            setChk('eq-p-forzar-may', p.forzarMayoristaPOS);
            setChk('eq-p-ciego', p.forzarModoCiego);
            setChk('eq-p-caja', p.abrirCerrarCaja);
            setChk('eq-p-retiros', p.registrarRetiros);
            setChk('eq-p-ajustes', p.accederAjustes);
            const inpDesc = document.getElementById('eq-f-max-desc');
            if (inpDesc) inpDesc.value = String(p.maxDescuentoPct);
        });

        // Coherencia en vivo: si se quita acceso a Inventario se desmarca Editar; si se marca Editar se activa acceso
        panel.querySelector('#eq-p-acc-inv')?.addEventListener('change', (e) => {
            if (!e.target.checked) {
                const chkEdit = document.getElementById('eq-p-inv');
                if (chkEdit) chkEdit.checked = false;
            }
        });
        panel.querySelector('#eq-p-inv')?.addEventListener('change', (e) => {
            if (e.target.checked) {
                const chkAcc = document.getElementById('eq-p-acc-inv');
                if (chkAcc) chkAcc.checked = true;
            }
        });

        panel.querySelector('#form-eq-operador')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const nombre = (document.getElementById('eq-f-nombre')?.value || '').trim();
            const pin = (document.getElementById('eq-f-pin')?.value || '').trim();
            const esDueno = uiState.editandoId === window.CatAlogoEquipo.ID_DUENO;

            try {
                if (uiState.editandoId === 'nuevo') {
                    const rol = document.getElementById('eq-f-rol')?.value || 'cajero';
                    const permisos = leerPermisosFormularioEq();
                    await window.CatAlogoEquipo.crearOperador({ nombre, rol, pin, permisos });
                } else if (esDueno) {
                    await window.CatAlogoEquipo.actualizarOperador(window.CatAlogoEquipo.ID_DUENO, { nombre, pin });
                } else {
                    const rol = document.getElementById('eq-f-rol')?.value || 'cajero';
                    const permisos = leerPermisosFormularioEq();
                    await window.CatAlogoEquipo.actualizarOperador(uiState.editandoId, { nombre, rol, pin, permisos });
                }
                uiState.editandoId = null;
                actualizarTopbarOperadorUi();
                renderizarPanelEquipoEnAjustes();
            } catch (err) {
                alert(`⚠️ ${err.message}`);
            }
        });

        panel.querySelectorAll('.eq-op-row').forEach(row => {
            const opId = row.getAttribute('data-op-id');
            row.querySelector('.eq-btn-editar')?.addEventListener('click', () => {
                uiState.editandoId = opId;
                renderizarPanelEquipoEnAjustes();
                document.getElementById('eq-f-nombre')?.focus();
            });
            row.querySelector('.eq-chk-op-activo')?.addEventListener('change', async (e) => {
                await window.CatAlogoEquipo.actualizarOperador(opId, { activo: e.target.checked });
                renderizarPanelEquipoEnAjustes();
            });
            row.querySelector('.eq-btn-borrar')?.addEventListener('click', () => {
                const op = window.CatAlogoEquipo.obtenerOperadores().find(o => o.id === opId);
                if (!confirm(`¿Eliminar a "${op?.nombre || 'este empleado'}" del equipo? Sus ventas y turnos históricos se conservan.`)) return;
                window.CatAlogoEquipo.eliminarOperador(opId);
                if (uiState.editandoId === opId) uiState.editandoId = null;
                renderizarPanelEquipoEnAjustes();
            });
        });
    }

    function leerPermisosFormularioEq() {
        const getChk = (id) => Boolean(document.getElementById(id)?.checked);
        return {
            accederInventario: getChk('eq-p-acc-inv'),
            editarInventario: getChk('eq-p-inv'),
            accederControlStock: getChk('eq-p-acc-stock'),
            accederPedidosEspeciales: getChk('eq-p-acc-pe'),
            accederClientes: getChk('eq-p-acc-clientes'),
            accederDisenoPdf: getChk('eq-p-acc-pdf'),
            operarCatWeb: getChk('eq-p-catweb'),
            verFinanzas: getChk('eq-p-finanzas'),
            verCostos: getChk('eq-p-costos'),
            anularVentas: getChk('eq-p-anular'),
            forzarMayoristaPOS: getChk('eq-p-forzar-may'),
            forzarModoCiego: getChk('eq-p-ciego'),
            abrirCerrarCaja: getChk('eq-p-caja'),
            registrarRetiros: getChk('eq-p-retiros'),
            accederAjustes: getChk('eq-p-ajustes'),
            maxDescuentoPct: Math.max(0, Math.min(100, parseInt(document.getElementById('eq-f-max-desc')?.value, 10) || 0))
        };
    }

    /* --- 5. TECLADO FÍSICO, ATAJO CTRL+L Y MONTAJE AUTOMÁTICO --- */
    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
            if (window.CatAlogoEquipo?.estaActivo()) {
                e.preventDefault();
                abrirModalPinEquipo(false);
            }
            return;
        }

        if (!uiState.modalAbierto || uiState.modoRecuperarPin) return;

        if (/^\d$/.test(e.key) && uiState.pinIngresado.length < 6) {
            e.preventDefault();
            uiState.pinIngresado += e.key;
            actualizarPuntosPin();
        } else if (e.key === 'Backspace') {
            e.preventDefault();
            uiState.pinIngresado = uiState.pinIngresado.slice(0, -1);
            actualizarPuntosPin();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            confirmarPinModal();
        } else if (e.key === 'Escape' && !uiState.modalForzado) {
            cerrarModalPinEquipo();
        }
    });

    function verificarBloqueoInicialSiAplica() {
        if (!window.CatAlogoEquipo) return;
        actualizarTopbarOperadorUi();
        if (window.CatAlogoEquipo.estaBloqueadaPantalla() && document.body.classList.contains('cat-auth-unlocked')) {
            abrirModalPinEquipo(true);
        }
    }

    function observarVistaAjustes() {
        const viewport = document.getElementById('app-viewport');
        if (!viewport) return;
        const obs = new MutationObserver(() => {
            if (document.getElementById('config-module-root') && !document.getElementById('cfg-panel-equipo')) {
                renderizarPanelEquipoEnAjustes();
            }
        });
        obs.observe(viewport, { childList: true, subtree: true });
    }

    window.addEventListener('cat-alogo:equipo-actualizado', () => {
        actualizarTopbarOperadorUi();
        renderizarPanelEquipoEnAjustes();
    });
    window.addEventListener('cat-alogo:operador-cambiado', () => {
        actualizarTopbarOperadorUi();
        renderizarPanelEquipoEnAjustes();
    });
    window.addEventListener('cat-alogo:equipo-bloqueado', () => {
        actualizarTopbarOperadorUi();
        abrirModalPinEquipo(true);
    });
    window.addEventListener('cat-alogo:auth-cambiado', () => setTimeout(verificarBloqueoInicialSiAplica, 250));
    window.addEventListener('cat-alogo:suscripcion-actualizada', () => setTimeout(verificarBloqueoInicialSiAplica, 250));

    document.addEventListener('DOMContentLoaded', () => {
        asegurarEstilosEquipoUi();
        observarVistaAjustes();
        if (document.getElementById('config-module-root')) {
            renderizarPanelEquipoEnAjustes();
        }
        setTimeout(verificarBloqueoInicialSiAplica, 400);
    });

    window.CatAlogoEquipoUi = {
        abrirModalPin: abrirModalPinEquipo,
        cerrarModalPin: cerrarModalPinEquipo,
        renderizarPanelAjustes: renderizarPanelEquipoEnAjustes,
        actualizarTopbar: actualizarTopbarOperadorUi
    };
})();

