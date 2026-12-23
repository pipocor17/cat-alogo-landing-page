/* ==========================================================================
   MÓDULO: MOTOR DE MODO EQUIPO, ROLES, PERMISOS Y PIN (FASE 1)
   - 1 único Dueño (op_dueno) + múltiples Encargados y Cajeros
   - 100% Opt-in (apagado por defecto: activo = false)
   - Hash SHA-256 compatible PC ↔ App Android (con fallback JS puro sin HTTPS)
   - Sesión local resistente a F5 + auto-bloqueo inteligente del Dueño
   ========================================================================== */
(function () {
    const STORAGE_KEY_EQUIPO = 'cat_alogo_equipo_v1';
    const STORAGE_KEY_SESION = 'cat_alogo_equipo_sesion_v1';
    const ID_DUENO = 'op_dueno';

    const PLANTILLAS_PERMISOS = {
        dueno: {
            verFinanzas: true,
            verCostos: true,
            anularVentas: true,
            maxDescuentoPct: 100,
            forzarModoCiego: false,
            accederInventario: true,
            editarInventario: true,
            accederControlStock: true,
            accederPedidosEspeciales: true,
            accederClientes: true,
            accederDisenoPdf: true,
            operarCatWeb: true,
            abrirCerrarCaja: true,
            registrarRetiros: true,
            accederAjustes: true,
            forzarMayoristaPOS: true
        },
        encargado: {
            verFinanzas: false,
            verCostos: false,
            anularVentas: true,
            maxDescuentoPct: 20,
            forzarModoCiego: false,
            accederInventario: true,
            editarInventario: true,
            accederControlStock: true,
            accederPedidosEspeciales: true,
            accederClientes: true,
            accederDisenoPdf: true,
            operarCatWeb: true,
            abrirCerrarCaja: true,
            registrarRetiros: true,
            accederAjustes: false,
            forzarMayoristaPOS: true
        },
        cajero: {
            verFinanzas: false,
            verCostos: false,
            anularVentas: false,
            maxDescuentoPct: 5,
            forzarModoCiego: true,
            accederInventario: false,
            editarInventario: false,
            accederControlStock: false,
            accederPedidosEspeciales: true,
            accederClientes: true,
            accederDisenoPdf: false,
            operarCatWeb: true,
            abrirCerrarCaja: true,
            registrarRetiros: false,
            accederAjustes: false,
            forzarMayoristaPOS: false
        }
    };

const ETIQUETAS_ROL = {
        dueno: 'Dueño',
        encargado: 'Encargado',
        cajero: 'Cajero'
    };

    const PALETA_COLORES_AVATAR = [
        '#2563eb', // Azul (Dueño)
        '#7c3aed', // Violeta
        '#059669', // Esmeralda
        '#d97706', // Ámbar
        '#e11d48', // Rosa
        '#0891b2', // Cian
        '#4f46e5', // Índigo
        '#ea580c'  // Naranja
    ];

    function normalizarClaveNombre(nombre) {
        return String(nombre || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');
    }

    function obtenerInicialesOperador(nombre) {
        const limpio = String(nombre || '')
            .replace(/[^\p{L}\p{N}\s]/gu, ' ')
            .trim();
        if (!limpio) return 'OP';
        const partes = limpio.split(/\s+/).filter(Boolean);
        if (partes.length >= 2) return (partes[0][0] + partes[1][0]).toUpperCase();
        return limpio.slice(0, 2).toUpperCase();
    }

    function esColorHexValido(c) {
        return /^#[0-9a-fA-F]{6}$/.test(String(c || '').trim());
    }

    function colorPorIndice(idx, rol) {
        if (rol === 'dueno') return PALETA_COLORES_AVATAR[0];
        const staffCols = PALETA_COLORES_AVATAR.slice(1);
        return staffCols[idx % staffCols.length];
    }

    /* --- 1. SHA-256 COMPATIBLE (WEB CRYPTO + FALLBACK PURO PARA HTTP/LOCAL) --- */
    function sha256PuroJs(ascii) {
        const rightRotate = (value, amount) => (value >>> amount) | (value << (32 - amount));
        const mathPow = Math.pow;
        const maxWord = mathPow(2, 32);
        let result = '';
        const words = [];
        const asciiBitLength = ascii.length * 8;
        const hash = [];
        const k = [];
        let primeCounter = 0;
        const isComposite = {};

        for (let candidate = 2; primeCounter < 64; candidate++) {
            if (!isComposite[candidate]) {
                for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
                hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
                k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
            }
        }

        ascii += '\x80';
        while (ascii.length % 64 - 56) ascii += '\x00';
        for (let i = 0; i < ascii.length; i++) {
            const j = ascii.charCodeAt(i);
            if (j >> 8) return '';
            words[i >> 2] |= j << ((3 - i) % 4) * 8;
        }
        words[words.length] = (asciiBitLength / maxWord) | 0;
        words[words.length] = asciiBitLength;

        for (let j = 0; j < words.length;) {
            const w = words.slice(j, (j += 16));
            const oldHash = hash.slice(0);

            for (let i = 0; i < 64; i++) {
                const w15 = w[i - 15];
                const w2 = w[i - 2];
                const a = hash[0];
                const e = hash[4];
                const temp1 = hash[7]
                    + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
                    + ((e & hash[5]) ^ ((~e) & hash[6]))
                    + k[i]
                    + (w[i] = (i < 16) ? w[i] : (
                        w[i - 16]
                        + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
                        + w[i - 7]
                        + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
                    ) | 0);
                const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
                    + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

                hash.unshift((temp1 + temp2) | 0);
                hash[4] = (hash[4] + temp1) | 0;
                hash.pop();
            }

            for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
        }

        for (let i = 0; i < 8; i++) {
            for (let j = 3; j + 1; j--) {
                const b = (hash[i] >> (j * 8)) & 255;
                result += ((b < 16) ? '0' : '') + b.toString(16);
            }
        }
        return result;
    }

    function obtenerUidActual() {
        const uid = window.CatAlogoAuth?.getState?.()?.uid;
        return String(uid || 'local').trim();
    }

    async function calcularHashPin(pin, uidOpt = null) {
        const pinLimpio = String(pin || '').trim();
        const uid = String(uidOpt || obtenerUidActual()).trim();
        const entrada = `cat_pin_v1:${uid}:${pinLimpio}`;

        if (window.crypto?.subtle) {
            try {
                const buf = new TextEncoder().encode(entrada);
                const hashBuf = await crypto.subtle.digest('SHA-256', buf);
                return Array.from(new Uint8Array(hashBuf))
                    .map(b => b.toString(16).padStart(2, '0'))
                    .join('');
            } catch { /* fallback JS puro */ }
        }
        return sha256PuroJs(unescape(encodeURIComponent(entrada)));
    }

    function validarFormatoPin(pin) {
        return /^\d{4,6}$/.test(String(pin || '').trim());
    }

    /* --- 2. NORMALIZACIÓN Y REGLA DE 1 SOLO DUEÑO --- */
    function obtenerNombreDuenoPorDefecto() {
        try {
            const sis = JSON.parse(localStorage.getItem('cat_alogo_sistema_cfg_v1') || 'null');
            if (sis?.usuario?.nombre) return String(sis.usuario.nombre).trim();
        } catch { /* fallback */ }
        return 'Dueño';
    }

    function construirPermisos(rol, parcial = {}) {
        const base = PLANTILLAS_PERMISOS[rol] || PLANTILLAS_PERMISOS.cajero;
        if (rol === 'dueno') return { ...PLANTILLAS_PERMISOS.dueno };

        const merged = { ...base, ...(parcial || {}) };
        // Compatibilidad con perfiles creados antes de existir accederInventario
        if (parcial && parcial.accederInventario === undefined && merged.editarInventario) {
            merged.accederInventario = true;
        }
        // Si no puede entrar a Inventario, tampoco puede editarlo
        if (!merged.accederInventario) {
            merged.editarInventario = false;
        }
        merged.maxDescuentoPct = Math.max(0, Math.min(100, Number(merged.maxDescuentoPct ?? base.maxDescuentoPct) || 0));
        return merged;
    }

    function normalizarConfigEquipo(raw) {
        const base = {
            activo: false,
            autoBloqueoDuenoMin: 0,
            permitirCierreAjeno: false,
            operadores: [],
            updatedAtMs: 0
        };

        const src = (raw && typeof raw === 'object') ? { ...base, ...raw } : base;
        const listaRaw = Array.isArray(src.operadores) ? src.operadores : [];

        // Garantizar SIEMPRE exactamente 1 dueño (op_dueno)
        const duenoEncontrado = listaRaw.find(o => o && (o.id === ID_DUENO || o.rol === 'dueno'));
        const dueno = {
            id: ID_DUENO,
            nombre: String(duenoEncontrado?.nombre || obtenerNombreDuenoPorDefecto()).trim() || 'Dueño',
            rol: 'dueno',
            color: esColorHexValido(duenoEncontrado?.color) ? duenoEncontrado.color : PALETA_COLORES_AVATAR[0],
            pinHash: String(duenoEncontrado?.pinHash || '').trim(),
            activo: true,
            permisos: { ...PLANTILLAS_PERMISOS.dueno }
        };

        // Múltiples encargados y cajeros (nunca un segundo dueño)
        const idsVistos = new Set([ID_DUENO]);
        const staff = [];
        listaRaw.forEach((op, idx) => {
            if (!op || typeof op !== 'object') return;
            if (op.id === ID_DUENO || op.rol === 'dueno') return;

            const rolNorm = op.rol === 'encargado' ? 'encargado' : 'cajero';
            const id = String(op.id || `op_${Date.now()}_${idx}`).trim();
            if (!id || idsVistos.has(id)) return;
            idsVistos.add(id);

            staff.push({
                id,
                nombre: String(op.nombre || ETIQUETAS_ROL[rolNorm]).trim() || ETIQUETAS_ROL[rolNorm],
                rol: rolNorm,
                color: esColorHexValido(op.color) ? op.color : colorPorIndice(staff.length, rolNorm),
                pinHash: String(op.pinHash || '').trim(),
                activo: op.activo !== false,
                permisos: construirPermisos(rolNorm, op.permisos)
            });
        });

        return {
            activo: Boolean(src.activo),
            autoBloqueoDuenoMin: Math.max(0, Number(src.autoBloqueoDuenoMin) || 0),
            permitirCierreAjeno: Boolean(src.permitirCierreAjeno),
            operadores: [dueno, ...staff],
            updatedAtMs: Number(src.updatedAtMs) || 0
        };
    }

    function obtenerConfigEquipo() {
        try {
            const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_EQUIPO) || 'null');
            return normalizarConfigEquipo(raw);
        } catch {
            return normalizarConfigEquipo(null);
        }
    }

    function guardarConfigEquipo(cfg) {
        const normalizada = normalizarConfigEquipo(cfg);
        normalizada.updatedAtMs = Date.now();
        // Esta escritura dispara sync-privada.js -> sube a users/{uid}/config/equipo
        localStorage.setItem(STORAGE_KEY_EQUIPO, JSON.stringify(normalizada));
        window.dispatchEvent(new CustomEvent('cat-alogo:equipo-actualizado', { detail: normalizada }));
        return normalizada;
    }

    /* --- 3. GESTIÓN DE OPERADORES (1 DUEÑO + MÚLTIPLES ENCARGADOS Y CAJEROS) --- */
    async function crearOperador({ nombre, rol, pin, permisos = {}, color }) {
        const rolFinal = rol === 'encargado' ? 'encargado' : 'cajero';
        const nomLimpio = String(nombre || '').trim();
        if (!nomLimpio) throw new Error('Ingresa el nombre del empleado.');
        if (!validarFormatoPin(pin)) throw new Error('El PIN debe tener entre 4 y 6 dígitos numéricos.');

        const cfg = obtenerConfigEquipo();
        const claveNueva = normalizarClaveNombre(nomLimpio);
        const dup = cfg.operadores.find(o => normalizarClaveNombre(o.nombre) === claveNueva);
        if (claveNueva && dup) {
            throw new Error(`Ya existe un perfil con un nombre muy similar ("${dup.nombre}"). Usa otro nombre para evitar confusiones en caja.`);
        }

        const pinHash = await calcularHashPin(pin);
        const usados = new Set(cfg.operadores.map(o => o.color));
        const colorLibre = PALETA_COLORES_AVATAR.slice(1).find(c => !usados.has(c))
            || colorPorIndice(cfg.operadores.length, rolFinal);

        const nuevo = {
            id: `op_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            nombre: nomLimpio,
            rol: rolFinal,
            color: esColorHexValido(color) ? color : colorLibre,
            pinHash,
            activo: true,
            permisos: construirPermisos(rolFinal, permisos)
        };

        cfg.operadores.push(nuevo);
        guardarConfigEquipo(cfg);
        return nuevo;
    }

    async function actualizarOperador(operadorId, cambios = {}) {
        const cfg = obtenerConfigEquipo();
        const idx = cfg.operadores.findIndex(o => o.id === String(operadorId));
        if (idx === -1) throw new Error('Operador no encontrado.');

        const actual = cfg.operadores[idx];
        const esDueno = actual.id === ID_DUENO || actual.rol === 'dueno';

        const nombre = cambios.nombre !== undefined
            ? (String(cambios.nombre).trim() || actual.nombre)
            : actual.nombre;

        if (cambios.nombre !== undefined) {
            const claveNueva = normalizarClaveNombre(nombre);
            const dup = cfg.operadores.find(o => o.id !== actual.id && normalizarClaveNombre(o.nombre) === claveNueva);
            if (claveNueva && dup) {
                throw new Error(`Ya existe otro operador llamado "${dup.nombre}". Usa un nombre diferente.`);
            }
        }

        const colorFinal = esColorHexValido(cambios.color) ? cambios.color : actual.color;

        let pinHash = actual.pinHash;
        if (cambios.pin !== undefined && String(cambios.pin).trim() !== '') {
            if (!validarFormatoPin(cambios.pin)) {
                throw new Error('El PIN debe tener entre 4 y 6 dígitos numéricos.');
            }
            pinHash = await calcularHashPin(cambios.pin);
        }

        if (esDueno) {
            cfg.operadores[idx] = {
                ...actual,
                id: ID_DUENO,
                rol: 'dueno',
                nombre,
                color: colorFinal,
                pinHash,
                activo: true,
                permisos: { ...PLANTILLAS_PERMISOS.dueno }
            };
        } else {
            const rolNuevo = cambios.rol === 'encargado'
                ? 'encargado'
                : (cambios.rol === 'cajero' ? 'cajero' : actual.rol);
            const permisosBase = cambios.permisos !== undefined ? cambios.permisos : actual.permisos;
            cfg.operadores[idx] = {
                ...actual,
                nombre,
                rol: rolNuevo,
                color: colorFinal,
                pinHash,
                activo: cambios.activo !== undefined ? Boolean(cambios.activo) : actual.activo,
                permisos: construirPermisos(rolNuevo, permisosBase)
            };
        }

        guardarConfigEquipo(cfg);
        validarSesionContraConfigActual();
        return cfg.operadores[idx];
    }

    function eliminarOperador(operadorId) {
        if (String(operadorId) === ID_DUENO) {
            throw new Error('El perfil del Dueño no se puede eliminar.');
        }
        const cfg = obtenerConfigEquipo();
        const antes = cfg.operadores.length;
        cfg.operadores = cfg.operadores.filter(o => o.id !== String(operadorId));
        if (cfg.operadores.length === antes) return false;

        guardarConfigEquipo(cfg);
        validarSesionContraConfigActual();
        return true;
    }

    async function activarModoEquipo({ pinDueno, nombreDueno } = {}) {
        const cfg = obtenerConfigEquipo();
        const dueno = cfg.operadores[0];

        if (!dueno.pinHash || (pinDueno && String(pinDueno).trim() !== '')) {
            if (!validarFormatoPin(pinDueno)) {
                throw new Error('Para activar el Modo Equipo debes definir un PIN de Dueño de 4 a 6 dígitos.');
            }
            dueno.pinHash = await calcularHashPin(pinDueno);
        }
        if (nombreDueno && String(nombreDueno).trim()) {
            dueno.nombre = String(nombreDueno).trim();
        }

        cfg.activo = true;
        guardarConfigEquipo(cfg);
        guardarSesionLocal({ operadorId: ID_DUENO, bloqueado: false, ultimoAccesoMs: Date.now() });
        return cfg;
    }

    function desactivarModoEquipo() {
        const cfg = obtenerConfigEquipo();
        cfg.activo = false;
        guardarConfigEquipo(cfg);
        guardarSesionLocal({ operadorId: ID_DUENO, bloqueado: false, ultimoAccesoMs: Date.now() });
        return cfg;
    }

    /* --- 4. SESIÓN LOCAL RESISTENTE A F5 --- */
    function obtenerSesionLocal() {
        try {
            const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_SESION) || 'null');
            if (raw && typeof raw === 'object') return raw;
        } catch { /* fallback */ }
        return { operadorId: null, bloqueado: false, ultimoAccesoMs: 0 };
    }

    function guardarSesionLocal(sesion) {
        localStorage.setItem(STORAGE_KEY_SESION, JSON.stringify({
            operadorId: sesion.operadorId || null,
            bloqueado: Boolean(sesion.bloqueado),
            ultimoAccesoMs: Number(sesion.ultimoAccesoMs) || Date.now()
        }));
    }

    function obtenerOperadorActivo() {
        const cfg = obtenerConfigEquipo();
        const dueno = cfg.operadores[0];

        // Si el Modo Equipo está apagado, todos trabajan con el perfil Dueño sin restricciones
        if (!cfg.activo) return dueno;

        const ses = obtenerSesionLocal();
        if (ses.bloqueado || !ses.operadorId) return null;

        const encontrado = cfg.operadores.find(o => o.id === ses.operadorId && o.activo);
        return encontrado || null;
    }

    function estaBloqueadaPantalla() {
        const cfg = obtenerConfigEquipo();
        if (!cfg.activo) return false;
        return obtenerOperadorActivo() === null;
    }

    function bloquearPantalla(motivo = 'manual') {
        const cfg = obtenerConfigEquipo();
        if (!cfg.activo) return;
        const ses = obtenerSesionLocal();
        guardarSesionLocal({ ...ses, bloqueado: true });
        window.dispatchEvent(new CustomEvent('cat-alogo:equipo-bloqueado', { detail: { motivo } }));
    }

    async function iniciarSesionOperador(operadorId, pin) {
        const cfg = obtenerConfigEquipo();
        const op = cfg.operadores.find(o => o.id === String(operadorId));
        if (!op) return { ok: false, error: 'Operador no encontrado.' };
        if (!op.activo) return { ok: false, error: 'Este operador está pausado por el Dueño.' };
        if (!op.pinHash) return { ok: false, error: 'Este operador todavía no tiene PIN asignado.' };

        const hashIng = await calcularHashPin(pin);
        if (hashIng !== op.pinHash) {
            return { ok: false, error: 'PIN incorrecto.' };
        }

        guardarSesionLocal({ operadorId: op.id, bloqueado: false, ultimoAccesoMs: Date.now() });
        window.dispatchEvent(new CustomEvent('cat-alogo:operador-cambiado', { detail: op }));
        return { ok: true, operador: op };
    }

    async function verificarPinSupervisor(pin, permitirEncargado = true) {
        const cfg = obtenerConfigEquipo();
        if (!cfg.activo) return { ok: true, operador: cfg.operadores[0] };

        const hashIng = await calcularHashPin(pin);
        const match = cfg.operadores.find(o =>
            o.activo &&
            o.pinHash &&
            o.pinHash === hashIng &&
            (o.rol === 'dueno' || (permitirEncargado && o.rol === 'encargado'))
        );

        if (!match) return { ok: false, error: 'PIN de supervisor inválido.' };
        return { ok: true, operador: match };
    }

    function validarSesionContraConfigActual() {
        const cfg = obtenerConfigEquipo();
        if (!cfg.activo) return;

        const ses = obtenerSesionLocal();
        const op = cfg.operadores.find(o => o.id === ses.operadorId && o.activo);
        if (!op) {
            bloquearPantalla('operador_desactivado_o_sin_sesion');
        }
    }

    /* --- 5. CHEQUEO DE PERMISOS Y REGLA DE CIERRE DE CAJA --- */
    function tienePermiso(clavePermiso) {
        const cfg = obtenerConfigEquipo();
        if (clavePermiso === 'forzarModoCiego') {
            if (!cfg.activo) return false;
            const op = obtenerOperadorActivo();
            if (!op || op.rol === 'dueno') return false;
            return Boolean(op.permisos?.forzarModoCiego);
        }

        if (!cfg.activo) return true;

        const op = obtenerOperadorActivo();
        if (!op) return false;
        if (op.rol === 'dueno') return true;
        return Boolean(op.permisos?.[clavePermiso]);
    }

    function obtenerTopeDescuentoPct() {
        const cfg = obtenerConfigEquipo();
        if (!cfg.activo) return 100;

        const op = obtenerOperadorActivo();
        if (!op) return 0;
        if (op.rol === 'dueno') return 100;
        return Math.max(0, Math.min(100, Number(op.permisos?.maxDescuentoPct) || 0));
    }

    function puedeCerrarTurno(turno) {
        const cfg = obtenerConfigEquipo();
        if (!cfg.activo) return { permitido: true };

        const op = obtenerOperadorActivo();
        if (!op) return { permitido: false, motivo: 'Debes iniciar sesión con tu PIN.' };
        if (op.rol === 'dueno') return { permitido: true };
        if (!op.permisos?.abrirCerrarCaja) {
            return { permitido: false, motivo: 'Tu perfil no tiene permiso para cerrar caja.' };
        }
        if (cfg.permitirCierreAjeno) return { permitido: true };

        const idApertura = turno?.operadorAperturaId || turno?.operadorId || null;
        if (!idApertura || String(idApertura) === String(op.id)) {
            return { permitido: true };
        }

        const nomAp = turno?.operadorApertura || turno?.operador || 'otro operador';
        return {
            permitido: false,
            motivo: `Esta caja fue abierta por ${nomAp}. Solo ${nomAp} o el Dueño pueden cerrarla.`
        };
    }

    /* --- 6. AUTO-BLOQUEO INTELIGENTE (SOLO DUEÑO SI LA CAJA ES DE UN EMPLEADO) --- */
    let ultimaActividadMs = Date.now();
    let timerAutoBloqueo = null;

    function registrarActividad() {
        ultimaActividadMs = Date.now();
    }

    function evaluarAutoBloqueoDueno() {
        const cfg = obtenerConfigEquipo();
        if (!cfg.activo || !cfg.autoBloqueoDuenoMin || cfg.autoBloqueoDuenoMin <= 0) return;

        const op = obtenerOperadorActivo();
        if (!op || op.rol !== 'dueno') return;

        // Si el Dueño abrió el turno actual, no se auto-bloquea para no interrumpir su trabajo
        try {
            const turnos = JSON.parse(localStorage.getItem('cat_alogo_pos_turnos_v1') || '[]');
            const abierto = Array.isArray(turnos)
                ? turnos.find(t => t && (t.estado === 'abierto' || t.estado === 'abierta' || t.abierto === true))
                : null;
            if (abierto && String(abierto.operadorAperturaId || abierto.operadorId || '') === ID_DUENO) {
                return;
            }
        } catch { /* ignore */ }

        const limiteMs = cfg.autoBloqueoDuenoMin * 60 * 1000;
        if (Date.now() - ultimaActividadMs >= limiteMs) {
            bloquearPantalla('inactividad_dueno');
        }
    }

    function iniciarMonitorInactividad() {
        if (timerAutoBloqueo) return;
        ['mousemove', 'keydown', 'click', 'touchstart'].forEach(ev => {
            document.addEventListener(ev, registrarActividad, { passive: true });
        });
        timerAutoBloqueo = setInterval(evaluarAutoBloqueoDueno, 15000);
    }

    window.addEventListener('cat-alogo:equipo-actualizado', () => {
        validarSesionContraConfigActual();
    });

    document.addEventListener('DOMContentLoaded', () => {
        iniciarMonitorInactividad();
        validarSesionContraConfigActual();
    });

    function obtenerPerfilVisualOperador(operadorId, nombreFallback = 'Cajero') {
        const cfg = obtenerConfigEquipo();
        const op = operadorId
            ? cfg.operadores.find(o => String(o.id) === String(operadorId))
            : null;
        if (op) {
            return {
                verificado: true,
                id: op.id,
                nombre: op.nombre,
                rol: op.rol,
                color: op.color || PALETA_COLORES_AVATAR[0],
                iniciales: obtenerInicialesOperador(op.nombre)
            };
        }
        const nom = String(nombreFallback || 'Cajero').trim() || 'Cajero';
        return {
            verificado: false,
            id: null,
            nombre: nom,
            rol: 'manual',
            color: '#64748b',
            iniciales: obtenerInicialesOperador(nom)
        };
    }

    window.CatAlogoEquipo = {
        STORAGE_KEY_EQUIPO,
        STORAGE_KEY_SESION,
        ID_DUENO,
        PLANTILLAS_PERMISOS,
        ETIQUETAS_ROL,
        PALETA_COLORES_AVATAR,
        normalizarClaveNombre,
        obtenerInicialesOperador,
        obtenerPerfilVisualOperador,
        calcularHashPin,
        validarFormatoPin,
        obtenerConfig: obtenerConfigEquipo,
        guardarConfig: guardarConfigEquipo,
        estaActivo: () => obtenerConfigEquipo().activo,
        obtenerOperadores: () => obtenerConfigEquipo().operadores,
        obtenerOperadorActivo,
        estaBloqueadaPantalla,
        bloquearPantalla,
        crearOperador,
        actualizarOperador,
        eliminarOperador,
        activarModoEquipo,
        desactivarModoEquipo,
        iniciarSesionOperador,
        verificarPinSupervisor,
        tienePermiso,
        obtenerTopeDescuentoPct,
        puedeCerrarTurno
    };
})();

