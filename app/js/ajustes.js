/* ==========================================================================
   MÓDULO: CONFIGURACIÓN & BÓVEDA LOCAL (AJUSTES — ETAPAS 1, 2, 3 Y TICKETS)
   ========================================================================== */

const STORAGE_KEY_CFG_BAK_HIST = 'cat_alogo_bak_hist_v1';
const STORAGE_KEY_SISTEMA_CFG = 'cat_alogo_sistema_cfg_v1';
const STORAGE_KEY_CFG_PRO = 'cat_alogo_sistema_pro_v1';

const CFG_ETIQUETAS_CLAVES = {
    cat_alogo_productos_v1: '📦 Inventario & Productos',
    cat_alogo_categorias_v1: '🏷️ Categorías',
    cat_alogo_clientes_v1: '👥 Clientes & Cuentas Corrientes',
    cat_alogo_proveedores_v1: '🚚 Proveedores',
    cat_alogo_pos_ventas_v1: '🧾 Ventas POS & Cat-Web',
    cat_alogo_pos_turnos_v1: '🔐 Turnos de Caja & Cortes Z',
    cat_alogo_finanzas_movs_v1: '💰 Movimientos Financieros / OPEX',
    cat_alogo_finanzas_cfg_v1: '📊 Configuración Finanzas',
    cat_alogo_medios_pago_v1: '💳 Medios de Pago y Recargos',
    cat_alogo_pdf_config_v1: '📄 Diseño de Catálogo PDF',
    cat_alogo_web_config_v1: '🌐 Configuración Cat-Web',
    cat_alogo_web_pedidos_v1: '📡 Radar de Pedidos Cat-Web',
    cat_alogo_firebase_cfg_v1: '☁️ Puente Firebase',
    cat_alogo_ticket_cfg_v1: '🧾 Diseño de Tickets & Comprobantes',
    cat_alogo_pedidos_especiales_v1: '📋 Pedidos Especiales y Encargos',
    cat_alogo_especiales_cfg_v1: '📌 Tarifas y Plantillas Especiales'
};

const CFG_MONEDAS_PAISES = [
    { id: 'es-AR', label: 'Argentina (es-AR — $)', simbolo: '$', codigo: 'ARS' },
    { id: 'es-CL', label: 'Chile (es-CL — $)', simbolo: '$', codigo: 'CLP' },
    { id: 'es-UY', label: 'Uruguay (es-UY — $U)', simbolo: '$U', codigo: 'UYU' },
    { id: 'es-MX', label: 'México (es-MX — $)', simbolo: '$', codigo: 'MXN' },
    { id: 'es-CO', label: 'Colombia (es-CO — $)', simbolo: '$', codigo: 'COP' },
    { id: 'es-PE', label: 'Perú (es-PE — S/)', simbolo: 'S/', codigo: 'PEN' },
    { id: 'es-ES', label: 'España / Europa (es-ES — €)', simbolo: '€', codigo: 'EUR' },
    { id: 'en-US', label: 'Estados Unidos (en-US — US$)', simbolo: 'US$', codigo: 'USD' }
];

window.cfgState = {
    tabActiva: 'boveda',
    restoreRawObj: null,
    restorePayloadListo: null,
    restoreFilename: ''
};

window.tksStudioState = {
    previewTab: 'thermal', // 'thermal' | 'whatsapp' | 'modal'
    draft: null
};

/* ==========================================================================
   UTILIDADES DE BÓVEDA Y CRIPTOGRAFÍA NATIVA (WEB CRYPTO API)
   ========================================================================== */
function escaparHtmlCfg(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatearBytesCfg(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

const CFG_CLAVES_SISTEMA_EXCLUIDAS = new Set([
    STORAGE_KEY_CFG_BAK_HIST,
    'cat_alogo_imp_backup_v1',
    'cat_alogo_pc_device_id_v1',
    'cat_alogo_trial_device_used_v1',
    'cat_alogo_last_uid_v1',
    'cat_alogo_firebase_cfg_v1',
    'cat_alogo_sync_queue_v1'
]);

function recolectarDatosBovedaCfg(incluirImagenes = true) {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith('cat_alogo_')) continue;
        if (CFG_CLAVES_SISTEMA_EXCLUIDAS.has(k)) continue;

        const raw = localStorage.getItem(k);
        if (incluirImagenes) {
            data[k] = raw;
        } else {
            try {
                const parsed = JSON.parse(raw);
                if (k === 'cat_alogo_productos_v1' && Array.isArray(parsed)) {
                    data[k] = JSON.stringify(parsed.map(p => ({ ...p, imagenes: [] })));
                } else if (k === 'cat_alogo_web_config_v1' && parsed && typeof parsed === 'object') {
                    data[k] = JSON.stringify({ ...parsed, bannerImg: '', logoImg: '' });
                } else {
                    data[k] = raw;
                }
            } catch {
                data[k] = raw;
            }
        }
    }
    return data;
}

function calcularResumenContenidoCfg(dataMap) {
    const contarArr = (key) => {
        try {
            const arr = JSON.parse(dataMap[key] || '[]');
            return Array.isArray(arr) ? arr.length : 0;
        } catch {
            return 0;
        }
    };
    return {
        claves: Object.keys(dataMap).length,
        productos: contarArr('cat_alogo_productos_v1'),
        ventas: contarArr('cat_alogo_pos_ventas_v1'),
        clientes: contarArr('cat_alogo_clientes_v1'),
        proveedores: contarArr('cat_alogo_proveedores_v1'),
        pedidosWeb: contarArr('cat_alogo_web_pedidos_v1')
    };
}

async function calcularSha256HexCfg(texto) {
    if (window.crypto?.subtle) {
        const buf = new TextEncoder().encode(texto);
        const hashBuf = await crypto.subtle.digest('SHA-256', buf);
        return Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 2166136261;
    for (let i = 0; i < texto.length; i++) {
        h ^= texto.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8);
}

async function obtenerOriginHashActualCfg() {
    try {
        if (typeof window.CatAlogoAuth?.getOriginHash === 'function') {
            return String(await window.CatAlogoAuth.getOriginHash() || '').trim().toLowerCase();
        }
    } catch { /* ignore */ }
    return '';
}

async function calcularFirmaRespaldoCfg(payloadStr, originHash = '') {
    const oh = String(originHash || '').trim().toLowerCase();
    const base = oh ? `CATBAK_V3|${oh}|${payloadStr}` : payloadStr;
    return calcularSha256HexCfg(base);
}

async function evaluarPoliticaRestauracionCapa3Cfg(dataMap, metaObj) {
    const payloadStr = JSON.stringify(dataMap);
    const originHashArchivo = String(metaObj?.originHash || '').trim().toLowerCase();
    const shaArchivo = String(metaObj?.sha256 || '').trim().toLowerCase();

    let integridadOk = false;
    if (shaArchivo) {
        if (originHashArchivo) {
            const firmaV3 = await calcularFirmaRespaldoCfg(payloadStr, originHashArchivo);
            integridadOk = (firmaV3 === shaArchivo);
        } else {
            // Compatibilidad con copias anteriores (v4.2 sin originHash)
            const firmaLegacy = await calcularSha256HexCfg(payloadStr);
            integridadOk = (firmaLegacy === shaArchivo);
        }
    }

    const esPlanPago = typeof window.CatAlogoAuth?.esPlanPago === 'function'
        ? !!window.CatAlogoAuth.esPlanPago()
        : true;

    if (esPlanPago) {
        return { permitido: true, integridadOk, esPlanPago: true, motivo: '' };
    }

    const originHashActual = await obtenerOriginHashActualCfg();

    if (!originHashArchivo) {
        return {
            permitido: false,
            integridadOk,
            esPlanPago: false,
            motivo: 'Este respaldo no tiene sello de origen de tu cuenta actual. Para importar respaldos externos o migrar tu negocio necesitás un plan activo.'
        };
    }

    if (!integridadOk) {
        return {
            permitido: false,
            integridadOk: false,
            esPlanPago: false,
            motivo: 'La firma de integridad del respaldo no coincide con su sello de origen (archivo alterado o dañado). No puede restaurarse durante la prueba gratis.'
        };
    }

    if (!originHashActual || originHashArchivo !== originHashActual) {
        return {
            permitido: false,
            integridadOk: true,
            esPlanPago: false,
            motivo: 'Este respaldo pertenece a otra cuenta de Cat-Alogo. Para importar respaldos de otra cuenta o migrar tu negocio necesitás un plan activo.'
        };
    }

    return { permitido: true, integridadOk: true, esPlanPago: false, motivo: '' };
}

function bytesABase64Cfg(u8) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < u8.length; i += chunk) {
        bin += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
    }
    return btoa(bin);
}

function base64ABytesCfg(b64) {
    const bin = atob(b64);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
}

async function derivarClaveAesCfg(password, saltBytes) {
    const keyMat = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(password),
        'PBKDF2',
        false,
        ['deriveKey']
    );
    return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: saltBytes, iterations: 120000, hash: 'SHA-256' },
        keyMat,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
    );
}

async function cifrarTextoAesCfg(textoPlano, password) {
    if (!window.crypto?.subtle) {
        throw new Error('Tu navegador requiere HTTPS o localhost para usar cifrado AES-GCM 256.');
    }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const clave = await derivarClaveAesCfg(password, salt);
    const cifrado = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        clave,
        new TextEncoder().encode(textoPlano)
    );
    return {
        algoritmo: 'AES-GCM-256',
        salt: bytesABase64Cfg(salt),
        iv: bytesABase64Cfg(iv),
        ciphertext: bytesABase64Cfg(new Uint8Array(cifrado))
    };
}

async function descifrarTextoAesCfg(bloque, password) {
    if (!window.crypto?.subtle) {
        throw new Error('Tu navegador no soporta Web Crypto API en este contexto.');
    }
    const salt = base64ABytesCfg(bloque.salt);
    const iv = base64ABytesCfg(bloque.iv);
    const data = base64ABytesCfg(bloque.ciphertext);
    const clave = await derivarClaveAesCfg(password, salt);
    const planoBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, clave, data);
    return new TextDecoder().decode(planoBuf);
}

/* ==========================================================================
   HISTORIAL DE RESPALDOS Y DIAGNÓSTICO REAL
   ========================================================================== */
function obtenerHistorialRespaldosCfg() {
    try {
        const arr = JSON.parse(localStorage.getItem(STORAGE_KEY_CFG_BAK_HIST) || '[]');
        return Array.isArray(arr) ? arr : [];
    } catch {
        return [];
    }
}

function registrarRespaldoEnHistorialCfg(item) {
    const hist = obtenerHistorialRespaldosCfg();
    hist.unshift(item);
    localStorage.setItem(STORAGE_KEY_CFG_BAK_HIST, JSON.stringify(hist.slice(0, 15)));
}

async function actualizarDiagnosticoBovedaCfg() {
    const dataFull = recolectarDatosBovedaCfg(true);
    const dataLite = recolectarDatosBovedaCfg(false);

    const strFull = JSON.stringify(dataFull);
    const strLite = JSON.stringify(dataLite);
    const bytesFull = new Blob([strFull]).size;
    const bytesLite = new Blob([strLite]).size;
    const limiteBytes = 5 * 1024 * 1024;
    const pctUso = Math.min(100, Math.round((bytesFull / limiteBytes) * 1000) / 10);

    const resumen = calcularResumenContenidoCfg(dataFull);
    const hash = await calcularSha256HexCfg(strFull);
    const hist = obtenerHistorialRespaldosCfg();

    const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    setTxt('cfg-kpi-peso', `${formatearBytesCfg(bytesFull)} / 5 MB`);
    setTxt('cfg-kpi-desglose', `${resumen.productos} prod. • ${resumen.ventas} ventas • ${resumen.clientes} clientes`);

    const badgeUso = document.getElementById('cfg-kpi-uso-badge');
    if (badgeUso) {
        badgeUso.textContent = pctUso < 65 ? `Óptimo (${pctUso}%)` : (pctUso < 85 ? `Moderado (${pctUso}%)` : `Alto (${pctUso}%)`);
        badgeUso.className = pctUso < 65 ? 'cfg-badge-ok' : 'cfg-badge-warn';
    }
    const barra = document.getElementById('cfg-kpi-barra');
    if (barra) barra.style.width = `${Math.max(2, pctUso)}%`;

    setTxt('cfg-kpi-hash', `${hash.slice(0, 8)}…${hash.slice(-6)}`.toUpperCase());
    setTxt('cfg-kpi-copias-badge', `${hist.length} ${hist.length === 1 ? 'copia' : 'copias'}`);
    setTxt('cfg-kpi-ultimo-bak', hist[0] ? new Date(hist[0].fecha).toLocaleDateString('es-AR') : 'Sin respaldos');
    setTxt('cfg-kpi-ultimo-sub', hist[0] ? `${hist[0].nombre} (${hist[0].cifrado ? 'Cifrado' : 'Estándar'})` : 'Recomendado: al menos 1 copia semanal');
    setTxt('cfg-kpi-tablas', `${resumen.claves} colecciones`);

    setTxt('cfg-size-full', formatearBytesCfg(bytesFull));
    setTxt('cfg-size-lite', formatearBytesCfg(bytesLite));

    renderizarHistorialRespaldosCfg(hist);
    renderizarAuditoriaColeccionesCfg(dataFull);
}

function renderizarHistorialRespaldosCfg(hist) {
    const cont = document.getElementById('cfg-bak-hist-list');
    if (!cont) return;

    if (!hist || hist.length === 0) {
        cont.innerHTML = `<div style="text-align:center; padding:1.2rem; color:#64748b; font-size:0.76rem; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:10px;">Todavía no generaste copias de seguridad desde este equipo.</div>`;
        return;
    }

    cont.innerHTML = hist.map(h => `
        <div class="cfg-hist-row">
            <div>
                <strong>${escaparHtmlCfg(h.nombre)}</strong>
                <small>${new Date(h.fecha).toLocaleString('es-AR')} • ${h.resumen?.productos || 0} prod. • SHA-256: ${escaparHtmlCfg((h.hash || '').slice(0, 10))}</small>
            </div>
            <div style="display:flex; align-items:center; gap:0.4rem;">
                <span class="${h.cifrado ? 'cfg-badge-indigo' : 'cfg-badge-soft'}">${h.cifrado ? '🔐 Cifrado' : 'Estándar'}</span>
                <span class="cfg-badge-ok">${escaparHtmlCfg(h.peso)}</span>
            </div>
        </div>
    `).join('');
}

function renderizarAuditoriaColeccionesCfg(dataFull) {
    const cont = document.getElementById('cfg-audit-list');
    if (!cont) return;

    const filas = Object.entries(dataFull).map(([k, raw]) => {
        const bytes = new Blob([raw || '']).size;
        let detalle = 'Objeto de configuración';
        try {
            const p = JSON.parse(raw);
            if (Array.isArray(p)) detalle = `${p.length} registro(s)`;
        } catch { /* texto plano */ }
        return { key: k, label: CFG_ETIQUETAS_CLAVES[k] || k, bytes, detalle };
    }).sort((a, b) => b.bytes - a.bytes);

    if (filas.length === 0) {
        cont.innerHTML = `<div style="text-align:center; padding:1.2rem; color:#64748b; font-size:0.77rem;">La Bóveda Local está vacía.</div>`;
        return;
    }

    cont.innerHTML = filas.map(f => `
        <div class="cfg-audit-row">
            <div>
                <strong>${escaparHtmlCfg(f.label)}</strong>
                <small>${escaparHtmlCfg(f.detalle)}</small>
            </div>
            <span class="cfg-badge-soft">${formatearBytesCfg(f.bytes)}</span>
        </div>
    `).join('');
}

/* ==========================================================================
   EXPORTACIÓN DE RESPALDO (.CATBAK FULL / .JSON LIVIANO + CIFRADO OPCIONAL)
   ========================================================================== */
async function generarYDescargarRespaldoCfg(tipo = 'full') {
    const esFull = tipo === 'full';
    const cifrar = !!document.getElementById('cfg-chk-cifrar-bak')?.checked;
    let password = '';

    if (cifrar) {
        const p1 = (document.getElementById('cfg-inp-bak-pass')?.value || '').trim();
        const p2 = (document.getElementById('cfg-inp-bak-pass2')?.value || '').trim();
        if (p1.length < 4) {
            alert('🔐 Ingresa una contraseña de al menos 4 caracteres para cifrar el archivo, o desmarca la casilla de cifrado.');
            document.getElementById('cfg-inp-bak-pass')?.focus();
            return;
        }
        if (p1 !== p2) {
            alert('🔐 Las contraseñas no coinciden. Verifícalas antes de exportar.');
            document.getElementById('cfg-inp-bak-pass2')?.focus();
            return;
        }
        password = p1;
    }

    const data = recolectarDatosBovedaCfg(esFull);
    const resumen = calcularResumenContenidoCfg(data);
    const payloadStr = JSON.stringify(data);
    const originHash = await obtenerOriginHashActualCfg();
    const sha256 = await calcularFirmaRespaldoCfg(payloadStr, originHash);
    const fechaIso = new Date().toISOString();

    const archivoObj = {
        formato: 'CAT-ALOGO-BACKUP',
        version: '4.3',
        tipo: esFull ? 'full' : 'liviano',
        fecha: fechaIso,
        cifrado: cifrar,
        originHash,
        sha256,
        resumen
    };

    try {
        if (cifrar) {
            archivoObj.crypto = await cifrarTextoAesCfg(payloadStr, password);
        } else {
            archivoObj.data = data;
        }
    } catch (err) {
        alert(`⚠️ No se pudo cifrar el archivo: ${err.message}`);
        return;
    }

    const contenidoFinal = JSON.stringify(archivoObj, null, 2);
    const blob = new Blob([contenidoFinal], { type: 'application/json;charset=utf-8' });
    const stamp = fechaIso.slice(0, 16).replace('T', '_').replace(':', '-');
    const ext = esFull ? 'catbak' : 'json';
    const nombreArchivo = `cat-alogo-${esFull ? 'full' : 'datos'}-${stamp}.${ext}`;

    if (window.CatAlogoDescargas?.guardarBlob) {
        await window.CatAlogoDescargas.guardarBlob(blob, nombreArchivo, 'Respaldos');
    } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = nombreArchivo;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
    }

    registrarRespaldoEnHistorialCfg({
        fecha: fechaIso,
        nombre: nombreArchivo,
        tipo: esFull ? 'full' : 'liviano',
        cifrado: cifrar,
        peso: formatearBytesCfg(blob.size),
        hash: sha256,
        resumen
    });

    actualizarDiagnosticoBovedaCfg();
}

/* ==========================================================================
   RESTAURACIÓN CON VISTA PREVIA Y VERIFICACIÓN SHA-256
   ========================================================================== */
function leerArchivoParaRestaurarCfg(archivo) {
    if (!archivo) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
        try {
            const parsed = JSON.parse(String(ev.target.result || ''));
            if (!parsed || parsed.formato !== 'CAT-ALOGO-BACKUP') {
                alert('❌ El archivo seleccionado no tiene un formato válido de respaldo Cat-Alogo (.catbak / .json).');
                return;
            }

            window.cfgState.restoreRawObj = parsed;
            window.cfgState.restorePayloadListo = null;
            window.cfgState.restoreFilename = archivo.name;

            const dz = document.getElementById('cfg-restore-dropzone');
            const prev = document.getElementById('cfg-restore-preview');
            if (dz) dz.style.display = 'none';
            if (prev) prev.style.display = 'flex';

            document.getElementById('cfg-rp-filename').textContent = archivo.name;
            const badge = document.getElementById('cfg-rp-tipo');
            const passWrap = document.getElementById('cfg-rp-pass-wrap');
            const sumBox = document.getElementById('cfg-rp-summary');
            const btnAplicar = document.getElementById('btn-cfg-rp-aplicar');

            if (parsed.cifrado && parsed.crypto) {
                if (badge) badge.textContent = '🔐 Cifrado AES-256';
                if (passWrap) passWrap.style.display = 'block';
                if (sumBox) sumBox.style.display = 'none';
                if (btnAplicar) btnAplicar.disabled = true;
                const inpP = document.getElementById('cfg-rp-pass-inp');
                if (inpP) { inpP.value = ''; inpP.focus(); }
            } else {
                if (badge) badge.textContent = parsed.tipo === 'liviano' ? '⚡ Liviano (.json)' : '📦 Completo (.catbak)';
                if (passWrap) passWrap.style.display = 'none';
                await validarYMostrarVistaPreviaRestoreCfg(parsed.data, parsed);
            }
        } catch (err) {
            console.error(err);
            alert('❌ No se pudo leer el archivo. Asegúrate de que no esté corrupto.');
        }
    };
    reader.readAsText(archivo, 'UTF-8');
}

async function validarYMostrarVistaPreviaRestoreCfg(dataMap, metaObj) {
    const sumBox = document.getElementById('cfg-rp-summary');
    const btnAplicar = document.getElementById('btn-cfg-rp-aplicar');
    if (!dataMap || typeof dataMap !== 'object') {
        alert('❌ El respaldo no contiene datos válidos.');
        return;
    }

    const politica = await evaluarPoliticaRestauracionCapa3Cfg(dataMap, metaObj);
    const res = calcularResumenContenidoCfg(dataMap);
    const fechaTxt = metaObj.fecha ? new Date(metaObj.fecha).toLocaleString('es-AR') : 'Desconocida';

    window.cfgState.restorePayloadListo = politica.permitido ? dataMap : null;

    if (sumBox) {
        sumBox.style.display = 'flex';
        const avisoBloqueoHtml = !politica.permitido
            ? `
                <div style="margin-top:6px; padding:10px 12px; border-radius:10px; background:#fef2f2; border:1px solid #fecaca; color:#991b1b; font-size:0.78rem; line-height:1.45;">
                    <strong>🔒 Restauración bloqueada en Prueba Gratis:</strong><br>
                    ${escaparHtmlCfg(politica.motivo)}
                    <div style="margin-top:8px;">
                        <button type="button" class="cfg-btn cfg-btn-primary cfg-btn-sm" id="btn-cfg-rp-upgrade-plan">
                            ⭐ Activar Plan Pro para migrar respaldo
                        </button>
                    </div>
                </div>
            `
            : '';

        sumBox.innerHTML = `
            <div><strong>📅 Fecha de la copia:</strong> ${escaparHtmlCfg(fechaTxt)}</div>
            <div><strong>📦 Contenido detectado:</strong> ${res.productos} productos • ${res.ventas} ventas POS • ${res.clientes} clientes • ${res.proveedores} proveedores</div>
            <div><strong>🗂️ Colecciones:</strong> ${res.claves} tablas del sistema</div>
            <div style="color:${politica.integridadOk ? '#059669' : '#d97706'}; font-weight:700;">
                ${politica.integridadOk ? '✅ Firma digital SHA-256 verificada (archivo íntegro)' : '⚠️ Aviso: La firma SHA-256 difiere del original'}
            </div>
            ${avisoBloqueoHtml}
        `;

        sumBox.querySelector('#btn-cfg-rp-upgrade-plan')?.addEventListener('click', () => {
            window.CatAlogoAuth?.abrirModalPlanes?.('anual');
        });
    }
    if (btnAplicar) btnAplicar.disabled = !politica.permitido;
}

function cancelarVistaPreviaRestoreCfg() {
    window.cfgState.restoreRawObj = null;
    window.cfgState.restorePayloadListo = null;
    const dz = document.getElementById('cfg-restore-dropzone');
    const prev = document.getElementById('cfg-restore-preview');
    const inp = document.getElementById('cfg-restore-file-input');
    if (dz) dz.style.display = 'flex';
    if (prev) prev.style.display = 'none';
    if (inp) inp.value = '';
}

async function aplicarRestauracionBovedaCfg() {
    const dataMap = window.cfgState.restorePayloadListo;
    if (!dataMap) return;

    // Doble verificación anti-bypass desde F12 antes de tocar localStorage
    const politica = await evaluarPoliticaRestauracionCapa3Cfg(dataMap, window.cfgState.restoreRawObj);
    if (!politica.permitido) {
        alert(`🔒 ${politica.motivo}`);
        window.CatAlogoAuth?.abrirModalPlanes?.('anual');
        return;
    }

    const ok = confirm(
        `⚠️ ¿Confirmar restauración de la Bóveda Local desde "${window.cfgState.restoreFilename}"?\n\n` +
        `Esto sobrescribirá los datos actuales de este navegador con los del respaldo y recargará la aplicación.`
    );
    if (!ok) return;

    const aBorrar = [];
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('cat_alogo_') && !CFG_CLAVES_SISTEMA_EXCLUIDAS.has(k)) aBorrar.push(k);
    }
    aBorrar.forEach(k => localStorage.removeItem(k));

    Object.entries(dataMap).forEach(([k, val]) => {
        if (typeof val === 'string' && !CFG_CLAVES_SISTEMA_EXCLUIDAS.has(k)) {
            localStorage.setItem(k, val);
        }
    });

    alert('✅ Bóveda Local restaurada correctamente. La aplicación se recargará ahora para aplicar todos los cambios.');
    window.location.reload();
}

async function reautenticarUsuarioParaBorradoCfg(user) {
    if (!user) throw new Error('No hay una sesión activa.');
    const providers = (user.providerData || []).map(p => p?.providerId).filter(Boolean);

    if (providers.includes('google.com') && window.firebase?.auth?.GoogleAuthProvider) {
        const provider = new window.firebase.auth.GoogleAuthProvider();
        if (user.email) provider.setCustomParameters({ login_hint: user.email });
        await user.reauthenticateWithPopup(provider);
        return;
    }

    if (providers.includes('password') && user.email && window.firebase?.auth?.EmailAuthProvider) {
        const pass = prompt(`🔐 Por seguridad, ingresá la contraseña actual de ${user.email} para eliminar la cuenta:`);
        if (!pass) throw new Error('Verificación cancelada por el usuario.');
        const cred = window.firebase.auth.EmailAuthProvider.credential(user.email, pass);
        await user.reauthenticateWithCredential(cred);
        return;
    }
}

async function reiniciarBovedaLocalCfg() {
    const okPin = await verificarPinAdminSistemaCfg('reiniciar la Bóveda o eliminar la cuenta');
    if (!okPin) return;

    const authState = window.CatAlogoAuth?.getState?.();
    const haySesionNube = Boolean(authState?.uid && window.CatAlogoAuth?.getDb?.());

    let modal = document.getElementById('modal-cfg-reset-pro');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modal-cfg-reset-pro';
        modal.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(15,23,42,0.65);backdrop-filter:blur(3px);display:none;align-items:center;justify-content:center;padding:1rem;';
        document.body.appendChild(modal);
    }

    modal.innerHTML = `
        <div style="width:min(560px,95vw);max-height:92vh;overflow-y:auto;background:#ffffff;color:#0f172a;border-radius:18px;box-shadow:0 24px 60px rgba(15,23,42,0.32);border:1px solid #fecaca;font-family:inherit;">
            <header style="display:flex;align-items:center;justify-content:space-between;padding:1rem 1.25rem;background:#fef2f2;border-bottom:1px solid #fecaca;">
                <div>
                    <h3 style="margin:0;font-size:1rem;font-weight:800;color:#991b1b;">⚠️ Zona de Peligro — Reinicio y Cuenta</h3>
                    <small style="color:#b91c1c;font-size:0.74rem;">Elegí el alcance exacto antes de confirmar.</small>
                </div>
                <button type="button" id="btn-rst-cerrar" style="border:none;background:transparent;font-size:1.1rem;font-weight:800;color:#991b1b;cursor:pointer;">✕</button>
            </header>

            <div style="padding:1.1rem 1.25rem;display:flex;flex-direction:column;gap:0.75rem;font-size:0.8rem;">
                <label style="display:flex;gap:0.65rem;align-items:flex-start;padding:0.75rem;border:1.5px solid #cbd5e1;border-radius:12px;cursor:pointer;background:#f8fafc;">
                    <input type="radio" name="cfg-reset-modo" value="local" checked style="margin-top:3px;">
                    <div>
                        <strong style="display:block;color:#0f172a;">🧹 Opción 1: Limpiar caché local (Solo esta PC)</strong>
                        <span style="color:#475569;font-size:0.74rem;">Borra <code>localStorage</code> e <code>IndexedDB</code> de este navegador y cierra sesión. <strong>Tus datos en la nube, App Android y Cat-Web quedan intactos.</strong></span>
                    </div>
                </label>

                <label style="display:flex;gap:0.65rem;align-items:flex-start;padding:0.75rem;border:1.5px solid #fca5a5;border-radius:12px;cursor:${haySesionNube ? 'pointer' : 'not-allowed'};background:#fef2f2;opacity:${haySesionNube ? '1' : '0.55'};">
                    <input type="radio" name="cfg-reset-modo" value="cuenta" ${haySesionNube ? '' : 'disabled'} style="margin-top:3px;">
                    <div>
                        <strong style="display:block;color:#991b1b;">💣 Opción 2: Vaciar datos de mi cuenta (PC + Nube)</strong>
                        <span style="color:#7f1d1d;font-size:0.74rem;">Elimina productos, ventas, turnos, clientes, proveedores y movimientos de esta PC y de Firestore. <strong>Conserva tu cuenta y tu suscripción activa.</strong></span>
                    </div>
                </label>

                <div id="rst-opciones-nube" style="display:none;flex-direction:column;gap:0.45rem;padding:0.65rem 0.85rem;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;font-size:0.74rem;color:#9a3412;">
                    <label style="display:flex;align-items:center;gap:0.5rem;cursor:pointer;">
                        <input type="checkbox" id="rst-chk-catweb" checked>
                        <span>Vaciar también productos y pedidos publicados en <strong>Cat-Web</strong></span>
                    </label>
                    <label style="display:flex;align-items:center;gap:0.5rem;cursor:pointer;">
                        <input type="checkbox" id="rst-chk-configs">
                        <span>Borrar también configuraciones (Perfil del negocio, Tickets, Medios de pago y Plantillas PDF)</span>
                    </label>
                </div>

                <label style="display:flex;gap:0.65rem;align-items:flex-start;padding:0.75rem;border:2px solid #dc2626;border-radius:12px;cursor:${haySesionNube ? 'pointer' : 'not-allowed'};background:#fff1f2;opacity:${haySesionNube ? '1' : '0.55'};">
                    <input type="radio" name="cfg-reset-modo" value="eliminar_cuenta" ${haySesionNube ? '' : 'disabled'} style="margin-top:3px;">
                    <div>
                        <strong style="display:block;color:#7f1d1d;">☠️ Opción 3: Eliminar mi cuenta permanentemente</strong>
                        <span style="color:#881337;font-size:0.74rem;">Borra todos tus datos, tu tienda Cat-Web y <strong>elimina tu usuario definitivamente</strong>. Si querés volver con el mismo email deberás crear una cuenta nueva desde cero.</span>
                    </div>
                </label>

                <div id="rst-aviso-eliminar" style="display:none;padding:0.65rem 0.85rem;background:#fef2f2;border:1px solid #ef4444;border-radius:10px;font-size:0.73rem;color:#991b1b;line-height:1.45;">
                    <strong>⚠️ Acción irreversible:</strong> Se te pedirá confirmar tu identidad (Google o contraseña) antes de eliminar la cuenta. Si tenés una suscripción paga activa en Google Play o Paddle, recordá cancelarla antes desde tu tienda de pagos.
                </div>

                <div style="display:flex;flex-direction:column;gap:0.35rem;">
                    <label for="rst-inp-confirm" style="font-weight:700;color:#334155;">Escribí <code id="rst-frase-req">BORRAR TODO</code> en mayúsculas para habilitar el botón:</label>
                    <input type="text" id="rst-inp-confirm" placeholder="BORRAR TODO" autocomplete="off" style="padding:0.55rem 0.75rem;border:1.5px solid #cbd5e1;border-radius:10px;font-size:0.84rem;font-weight:700;outline:none;">
                </div>

                <div id="rst-status-msg" style="display:none;padding:0.6rem 0.8rem;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:0.76rem;font-weight:700;"></div>
            </div>

            <footer style="display:flex;justify-content:flex-end;gap:0.55rem;padding:0.85rem 1.25rem;border-top:1px solid #e2e8f0;background:#f8fafc;">
                <button type="button" id="btn-rst-cancelar" class="cfg-btn cfg-btn-light cfg-btn-sm">Cancelar</button>
                <button type="button" id="btn-rst-ejecutar" class="cfg-btn cfg-btn-sm" disabled style="background:#dc2626;color:#ffffff;border:1px solid #b91c1c;opacity:0.45;cursor:not-allowed;">🗑️ Confirmar Reinicio</button>
            </footer>
        </div>
    `;

    const cerrar = () => { modal.style.display = 'none'; };
    const inpConfirm = modal.querySelector('#rst-inp-confirm');
    const lblFrase = modal.querySelector('#rst-frase-req');
    const btnEjecutar = modal.querySelector('#btn-rst-ejecutar');
    const boxNube = modal.querySelector('#rst-opciones-nube');
    const boxAvisoDel = modal.querySelector('#rst-aviso-eliminar');
    const statusMsg = modal.querySelector('#rst-status-msg');

    const obtenerFraseRequerida = () => {
        const modo = modal.querySelector('input[name="cfg-reset-modo"]:checked')?.value || 'local';
        return modo === 'eliminar_cuenta' ? 'ELIMINAR CUENTA' : 'BORRAR TODO';
    };

    const validarConfirmacion = () => {
        const req = obtenerFraseRequerida();
        const valido = inpConfirm.value.trim() === req;
        btnEjecutar.disabled = !valido;
        btnEjecutar.style.opacity = valido ? '1' : '0.45';
        btnEjecutar.style.cursor = valido ? 'pointer' : 'not-allowed';
    };

    modal.querySelector('#btn-rst-cerrar').onclick = cerrar;
    modal.querySelector('#btn-rst-cancelar').onclick = cerrar;

    modal.querySelectorAll('input[name="cfg-reset-modo"]').forEach((r) => {
        r.addEventListener('change', () => {
            const modo = modal.querySelector('input[name="cfg-reset-modo"]:checked')?.value || 'local';
            if (boxNube) boxNube.style.display = modo === 'cuenta' ? 'flex' : 'none';
            if (boxAvisoDel) boxAvisoDel.style.display = modo === 'eliminar_cuenta' ? 'block' : 'none';
            const frase = obtenerFraseRequerida();
            if (lblFrase) lblFrase.textContent = frase;
            inpConfirm.placeholder = frase;
            inpConfirm.value = '';
            btnEjecutar.textContent = modo === 'eliminar_cuenta' ? '☠️ Eliminar Cuenta Definitivamente' : '🗑️ Confirmar Reinicio';
            validarConfirmacion();
        });
    });

    inpConfirm.addEventListener('input', validarConfirmacion);

    btnEjecutar.onclick = async () => {
        const modo = modal.querySelector('input[name="cfg-reset-modo"]:checked')?.value || 'local';
        if (inpConfirm.value.trim() !== obtenerFraseRequerida()) return;

        const borrarCatWeb = modo === 'eliminar_cuenta' || !!modal.querySelector('#rst-chk-catweb')?.checked;
        const borrarConfigs = modo === 'eliminar_cuenta' || !!modal.querySelector('#rst-chk-configs')?.checked;

        btnEjecutar.disabled = true;
        statusMsg.style.display = 'block';
        statusMsg.style.background = '#eff6ff';
        statusMsg.style.borderColor = '#bfdbfe';
        statusMsg.style.color = '#1e3a8a';

        try {
            const db = window.CatAlogoAuth?.getDb?.();
            const uid = window.CatAlogoAuth?.getState?.()?.uid;
            const currentUser = window.firebase?.auth?.()?.currentUser || null;

            // En Opción 3, re-autenticar ANTES de borrar nada en la nube
            if (modo === 'eliminar_cuenta') {
                if (!db || !uid || !currentUser) {
                    throw new Error('Necesitás tener una sesión activa de Firebase para eliminar tu cuenta.');
                }
                statusMsg.textContent = '🔐 Verificando tu identidad antes de eliminar la cuenta…';
                await reautenticarUsuarioParaBorradoCfg(currentUser);
            }

            statusMsg.textContent = '⏳ Pausando sincronización en tiempo real…';
            window.__CAT_ALOGO_RESETTING__ = true;
            try { window.CatAlogoSync?.detener?.(); } catch { /* ignore */ }
            try { window.CatAlogoSync?.pausar?.(); } catch { /* ignore */ }
            try { window.CatWebMirror?.detenerEscuchas?.(); } catch { /* ignore */ }

            if (modo === 'cuenta' || modo === 'eliminar_cuenta') {
                if (!db || !uid) throw new Error('No se detectó una sesión activa de Firebase.');

                const subcolecciones = [
                    'inventario', 'productos', 'categorias', 'clientes', 'proveedores',
                    'pedidos', 'pedidos_stock', 'turnos', 'cajas', 'ventas',
                    'transacciones', 'movimientos', 'gastos', 'cuentas_pagar', 'pedidos_especiales'
                ];
                if (borrarConfigs) subcolecciones.push('config');

                const userDoc = db.collection('users').doc(uid);
                for (const col of subcolecciones) {
                    statusMsg.textContent = `⏳ Vaciando colección remota: ${col}…`;
                    const snap = await userDoc.collection(col).get();
                    if (snap.empty) continue;
                    const docs = snap.docs;
                    for (let i = 0; i < docs.length; i += 400) {
                        const batch = db.batch();
                        docs.slice(i, i + 400).forEach(d => batch.delete(d.ref));
                        await batch.commit();
                    }
                }

                if (borrarCatWeb && typeof window.CatWebMirror?.vaciarCatalogoPublico === 'function') {
                    statusMsg.textContent = '⏳ Vaciando productos y pedidos en Cat-Web…';
                    await window.CatWebMirror.vaciarCatalogoPublico();
                }

                if (modo === 'eliminar_cuenta') {
                    statusMsg.textContent = '⏳ Eliminando ficha de usuario y tienda en Firestore…';
                    try { await db.collection('vendors').doc(uid).delete(); } catch { /* puede no existir */ }
                    try { await userDoc.delete(); } catch { /* verificar reglas Firestore */ }

                    statusMsg.textContent = '⏳ Eliminando cuenta de acceso en Firebase Auth…';
                    await currentUser.delete();

                    statusMsg.textContent = '⏳ Limpiando Bóveda IndexedDB y caché local…';
                    if (window.BovedaIDB?.limpiarBovedaSegura) {
                        await window.BovedaIDB.limpiarBovedaSegura();
                    }
                    window.bovedaProductos = [];
                    try { sessionStorage.clear(); } catch { /* ignore */ }

                    alert('✅ Tu cuenta y todos tus datos fueron eliminados permanentemente. Si querés volver a usar Cat-Alogo deberás registrarte de nuevo.');
                    window.location.reload();
                    return;
                }

                // Fin Opción 2 (Vaciar datos conservando cuenta y suscripción)
                statusMsg.textContent = '⏳ Limpiando Bóveda IndexedDB y caché local…';
                const conservarConfigs = borrarConfigs ? [] : [
                    'cat_alogo_sistema_cfg_v1',
                    'cat_alogo_sistema_pro_v1',
                    'cat_alogo_ticket_cfg_v1',
                    'cat_alogo_medios_pago_v1',
                    'cat_alogo_pdf_config_v1',
                    'cat_alogo_pdf_plantillas_v1',
                    'cat_alogo_web_config_v1',
                    'cat_alogo_gdrive_state_v1',
                    'cat_alogo_equipo_v1'
                ];
                if (window.BovedaIDB?.limpiarBovedaSegura) {
                    await window.BovedaIDB.limpiarBovedaSegura({ conservarClaves: conservarConfigs });
                }
                window.bovedaProductos = [];
                alert('✅ Cuenta vaciada correctamente (PC + Nube). Tu suscripción sigue activa. La aplicación se recargará en limpio.');
                window.location.reload();
                return;
            }

            // Opción 1: Solo caché local de esta PC + cierre de sesión limpio
            statusMsg.textContent = '⏳ Limpiando IndexedDB y localStorage de esta PC…';
            if (window.BovedaIDB?.limpiarBovedaSegura) {
                await window.BovedaIDB.limpiarBovedaSegura();
            }
            window.bovedaProductos = [];
            try { sessionStorage.clear(); } catch { /* ignore */ }

            if (window.firebase?.auth) {
                statusMsg.textContent = '⏳ Cerrando sesión local para mantener limpia la PC…';
                try { await window.firebase.auth().signOut(); } catch { /* ignore */ }
            }

            alert('✅ Caché local de esta PC limpiada por completo. Tus datos en la nube siguen intactos.');
            window.location.reload();
        } catch (err) {
            console.error('Error en reinicio/eliminación:', err);
            window.__CAT_ALOGO_RESETTING__ = false;
            statusMsg.style.background = '#fef2f2';
            statusMsg.style.borderColor = '#fecaca';
            statusMsg.style.color = '#991b1b';
            statusMsg.textContent = `❌ Error: ${err?.message || 'No se pudo completar la operación.'}`;
            validarConfirmacion();
        }
    };

    modal.style.display = 'flex';
    setTimeout(() => inpConfirm.focus(), 60);
}

/* ==========================================================================
   ETAPA 2: PERFILES, MONEDA, DÓLAR OPCIONAL, PLANTILLA Y MODO OSCURO
   ========================================================================== */
function obtenerConfigSistemaCfg() {
    let nomPdf = 'Mi Comercio';
    try {
        const pdf = JSON.parse(localStorage.getItem('cat_alogo_pdf_config_v1') || 'null');
        if (pdf?.headerNombre) nomPdf = pdf.headerNombre;
    } catch { /* fallback */ }

    const defaults = {
        negocio: {
            logo: '',
            nombre: nomPdf,
            eslogan: '',
            whatsappVentas: '',
            firmaPie: 'Generado con Cat-Alogo',
            telefono: '',
            direccion: '',
            sitioWeb: '',
            idFiscal: '',
            descripcion: ''
        },
        usuario: {
            avatar: '',
            nombre: 'Administrador',
            email: '',
            telefono: '',
            rol: 'Administrador',
            bio: ''
        },
        moneda: {
            locale: 'es-AR',
            mostrarDecimales: true,
            zonaHoraria: 'America/Argentina/Buenos_Aires'
        },
        dolar: {
            valorManual: 1150,
            usarApiEnVivo: false,
            tipoApi: 'blue',
            ultimaActualizacion: null,
            margenCmvPct: 30
        },
        plantillaProveedor: 'Hola {PROVEEDOR}, te paso nuestro pedido para reponer stock:\n\n{PRODUCTOS}\n\n¿Me confirmas disponibilidad y total? ¡Gracias!',
        modoOscuro: false
    };

    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_SISTEMA_CFG) || 'null');
        if (!raw) return defaults;
        return {
            negocio: { ...defaults.negocio, ...(raw.negocio || {}) },
            usuario: { ...defaults.usuario, ...(raw.usuario || {}) },
            moneda: { ...defaults.moneda, ...(raw.moneda || {}) },
            dolar: { ...defaults.dolar, ...(raw.dolar || {}) },
            plantillaProveedor: raw.plantillaProveedor || defaults.plantillaProveedor,
            modoOscuro: !!raw.modoOscuro
        };
    } catch {
        return defaults;
    }
}

function guardarConfigSistemaCfg(cfg) {
    localStorage.setItem(STORAGE_KEY_SISTEMA_CFG, JSON.stringify(cfg));
    aplicarTemaGlobalCfg(cfg.modoOscuro);
    sincronizarPerfilConDashboardYEcosistemaCfg(cfg);
    window.dispatchEvent(new CustomEvent('cat-alogo:sistema-cfg-actualizado', { detail: cfg }));
}

function aplicarTemaGlobalCfg(oscuro) {
    document.body.classList.toggle('cat-dark-mode', !!oscuro);
}

function sincronizarPerfilConDashboardYEcosistemaCfg(cfg) {
    const u = cfg.usuario || {};
    const iniciales = String(u.nombre || 'AD').trim().split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();

    document.querySelectorAll('#topbar-user-name, .user-name, .topbar-user-name').forEach(el => {
        if (u.nombre) el.textContent = u.nombre;
    });
    document.querySelectorAll('#topbar-user-role, .user-role, .topbar-user-role').forEach(el => {
        if (u.rol) el.textContent = u.rol;
    });
    document.querySelectorAll('#topbar-user-avatar, .user-avatar, .topbar-avatar').forEach(el => {
        if (u.avatar) {
            el.innerHTML = `<img src="${u.avatar}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
        } else {
            el.textContent = iniciales;
        }
    });

    try {
        const pdfCfg = JSON.parse(localStorage.getItem('cat_alogo_pdf_config_v1') || '{}');
        if (cfg.negocio?.nombre) pdfCfg.headerNombre = cfg.negocio.nombre;
        const contactoPartes = [cfg.negocio?.whatsappVentas, cfg.negocio?.direccion].filter(Boolean);
        if (contactoPartes.length > 0) pdfCfg.headerContacto = contactoPartes.join(' • ');
        localStorage.setItem('cat_alogo_pdf_config_v1', JSON.stringify(pdfCfg));
    } catch { /* ignore */ }

    try {
        const finCfg = JSON.parse(localStorage.getItem('cat_alogo_fin_config_v1') || '{}');
        let cambioFin = false;
        if (typeof cfg.dolar?.margenCmvPct === 'number' && cfg.dolar.margenCmvPct > 0) {
            finCfg.margenGlobal = Math.min(95, Math.max(1, cfg.dolar.margenCmvPct));
            cambioFin = true;
        }
        if (typeof cfg.dolar?.valorManual === 'number' && cfg.dolar.valorManual > 0) {
            finCfg.dolarHoy = cfg.dolar.valorManual;
            cambioFin = true;
        }
        if (cambioFin) {
            localStorage.setItem('cat_alogo_fin_config_v1', JSON.stringify(finCfg));
        }
    } catch { /* ignore */ }
}

function formatearEjemploMonedaCfg(localeId, conDecimales) {
    const info = CFG_MONEDAS_PAISES.find(m => m.id === localeId) || CFG_MONEDAS_PAISES[0];
    const num = (1234.56).toLocaleString(info.id, {
        minimumFractionDigits: conDecimales ? 2 : 0,
        maximumFractionDigits: conDecimales ? 2 : 0
    });
    return `${info.simbolo} ${num}`;
}

async function consultarDolarEnVivoCfg(tipo = 'blue') {
    const endpoint = tipo === 'oficial'
        ? 'https://dolarapi.com/v1/dolares/oficial'
        : 'https://dolarapi.com/v1/dolares/blue';
    const resp = await fetch(endpoint);
    if (!resp.ok) throw new Error(`Error HTTP ${resp.status}`);
    const json = await resp.json();
    const valor = Number(json.venta || json.compra || 0);
    if (!valor) throw new Error('Respuesta sin cotización válida');
    return valor;
}

function renderizarEtapa2NegocioCfg() {
    const anchor = document.getElementById('cfg-stage2-negocio-anchor');
    if (!anchor) return;

    const cfg = obtenerConfigSistemaCfg();
    const n = cfg.negocio;
    const u = cfg.usuario;
    const m = cfg.moneda;
    const d = cfg.dolar;

    const monedasOpts = CFG_MONEDAS_PAISES.map(p =>
        `<option value="${p.id}" ${m.locale === p.id ? 'selected' : ''}>${escaparHtmlCfg(p.label)}</option>`
    ).join('');

    const iniUser = String(u.nombre || 'AD').trim().split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();

    anchor.innerHTML = `
        <div class="cfg-grid-2">
            <!-- COLUMNA IZQUIERDA: PERFIL DEL NEGOCIO + PLANTILLA PROVEEDORES -->
            <div class="cfg-col">
                <form id="form-cfg-negocio" class="cfg-card">
                    <div class="cfg-card-head">
                        <div>
                            <h3>🏪 Perfil del Negocio</h3>
                            <p>Aparece automáticamente en Tickets POS, Catálogo PDF y tu tienda Cat-Web.</p>
                        </div>
                        <span class="cfg-badge-ok">Fuente Única</span>
                    </div>

                    <div class="cfg-profile-head-row">
                        <div class="cfg-avatar-circle" id="cfg-neg-logo-prev">
                            ${n.logo ? `<img src="${n.logo}" alt="Logo">` : '🏪'}
                        </div>
                        <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
                            <label class="cfg-btn cfg-btn-indigo cfg-btn-sm" for="cfg-file-neg-logo" style="cursor:pointer;">🖼️ Subir Logotipo</label>
                            <input type="file" id="cfg-file-neg-logo" accept="image/*" hidden>
                            <button type="button" class="cfg-btn cfg-btn-light cfg-btn-sm" id="btn-cfg-del-neg-logo">Quitar</button>
                        </div>
                    </div>

                    <div class="cfg-form-grid-2">
                        <div class="cfg-field">
                            <label for="cfg-neg-nombre">Nombre del Negocio *</label>
                            <input type="text" id="cfg-neg-nombre" class="cfg-input" value="${escaparHtmlCfg(n.nombre)}" required>
                        </div>
                        <div class="cfg-field">
                            <label for="cfg-neg-eslogan">Subtítulo o Eslogan</label>
                            <input type="text" id="cfg-neg-eslogan" class="cfg-input" value="${escaparHtmlCfg(n.eslogan)}" placeholder="Ej: Almacén Saludable">
                        </div>
                        <div class="cfg-field">
                            <label for="cfg-neg-wa">WhatsApp de Ventas</label>
                            <input type="text" id="cfg-neg-wa" class="cfg-input" value="${escaparHtmlCfg(n.whatsappVentas)}" placeholder="+54 9 351 0000000">
                        </div>
                        <div class="cfg-field">
                            <label for="cfg-neg-tel">Teléfono del Negocio</label>
                            <input type="text" id="cfg-neg-tel" class="cfg-input" value="${escaparHtmlCfg(n.telefono)}" placeholder="Opcional">
                        </div>
                        <div class="cfg-field">
                            <label for="cfg-neg-dir">Dirección</label>
                            <input type="text" id="cfg-neg-dir" class="cfg-input" value="${escaparHtmlCfg(n.direccion)}" placeholder="Calle y número">
                        </div>
                        <div class="cfg-field">
                            <label for="cfg-neg-fiscal">ID Fiscal / CUIT / NIF</label>
                            <input type="text" id="cfg-neg-fiscal" class="cfg-input" value="${escaparHtmlCfg(n.idFiscal)}" placeholder="Ej: 20-12345678-9">
                        </div>
                        <div class="cfg-field">
                            <label for="cfg-neg-web">Sitio Web / Tienda Online</label>
                            <input type="text" id="cfg-neg-web" class="cfg-input" value="${escaparHtmlCfg(n.sitioWeb)}" placeholder="https://...">
                        </div>
                        <div class="cfg-field">
                            <label for="cfg-neg-firma">Firma de Pie de Página</label>
                            <input type="text" id="cfg-neg-firma" class="cfg-input" value="${escaparHtmlCfg(n.firmaPie)}">
                        </div>
                    </div>

                    <div class="cfg-field">
                        <label for="cfg-neg-desc">Descripción breve del comercio</label>
                        <textarea id="cfg-neg-desc" class="cfg-input" rows="2" placeholder="Horarios, envíos o rubro...">${escaparHtmlCfg(n.descripcion)}</textarea>
                    </div>

                    <div class="cfg-save-bar">
                        <button type="submit" class="cfg-btn cfg-btn-primary">💾 Guardar Perfil del Negocio</button>
                    </div>
                </form>

                <!-- PLANTILLA DE PEDIDO A PROVEEDORES -->
                <article class="cfg-card">
                    <div class="cfg-card-head">
                        <div>
                            <h3>📦 Plantilla de Pedido a Proveedores (WhatsApp)</h3>
                            <p>Personaliza el mensaje que se genera al pedir reposición de stock.</p>
                        </div>
                    </div>
                    <div class="cfg-vars-hint">
                        Variables disponibles: <code>{PROVEEDOR}</code> y <code>{PRODUCTOS}</code>.
                    </div>
                    <textarea id="cfg-inp-plantilla-prov" class="cfg-input" rows="4">${escaparHtmlCfg(cfg.plantillaProveedor)}</textarea>
                    <div class="cfg-save-bar">
                        <button type="button" class="cfg-btn cfg-btn-primary" id="btn-cfg-guardar-plantilla">💾 Guardar Plantilla</button>
                    </div>
                </article>
            </div>

            <!-- COLUMNA DERECHA: PERFIL USUARIO + MONEDA/DÓLAR + MODO OSCURO -->
            <div class="cfg-col">
                <form id="form-cfg-usuario" class="cfg-card">
                    <div class="cfg-card-head">
                        <div>
                            <h3>👤 Perfil del Usuario</h3>
                            <p>Se muestra en la barra superior y como operador por defecto.</p>
                        </div>
                    </div>

                    <div class="cfg-profile-head-row">
                        <div class="cfg-avatar-circle" id="cfg-usr-avatar-prev">
                            ${u.avatar ? `<img src="${u.avatar}" alt="Avatar">` : escaparHtmlCfg(iniUser)}
                        </div>
                        <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
                            <label class="cfg-btn cfg-btn-indigo cfg-btn-sm" for="cfg-file-usr-avatar" style="cursor:pointer;">📸 Subir Foto</label>
                            <input type="file" id="cfg-file-usr-avatar" accept="image/*" hidden>
                            <button type="button" class="cfg-btn cfg-btn-light cfg-btn-sm" id="btn-cfg-del-usr-avatar">Usar iniciales</button>
                        </div>
                    </div>

                    <div class="cfg-form-grid-2">
                        <div class="cfg-field">
                            <label for="cfg-usr-nombre">Nombre del Usuario *</label>
                            <input type="text" id="cfg-usr-nombre" class="cfg-input" value="${escaparHtmlCfg(u.nombre)}" required>
                        </div>
                        <div class="cfg-field">
                            <label for="cfg-usr-rol">Rol / Cargo</label>
                            <input type="text" id="cfg-usr-rol" class="cfg-input" value="${escaparHtmlCfg(u.rol)}" placeholder="Administrador / Cajero">
                        </div>
                        <div class="cfg-field">
                            <label for="cfg-usr-email">Email</label>
                            <input type="email" id="cfg-usr-email" class="cfg-input" value="${escaparHtmlCfg(u.email)}" placeholder="correo@ejemplo.com">
                        </div>
                        <div class="cfg-field">
                            <label for="cfg-usr-tel">Teléfono</label>
                            <input type="text" id="cfg-usr-tel" class="cfg-input" value="${escaparHtmlCfg(u.telefono)}">
                        </div>
                    </div>

                    <div class="cfg-field">
                        <label for="cfg-usr-bio">Nota / Biografía</label>
                        <input type="text" id="cfg-usr-bio" class="cfg-input" value="${escaparHtmlCfg(u.bio)}" placeholder="Opcional">
                    </div>

                    <div class="cfg-save-bar">
                        <button type="submit" class="cfg-btn cfg-btn-primary">💾 Guardar Perfil de Usuario</button>
                    </div>
                </form>

                <!-- MONEDA, DECIMALES, DÓLAR OPCIONAL Y MARGEN CMV -->
                <article class="cfg-card">
                    <div class="cfg-card-head">
                        <div>
                            <h3>💵 Moneda, Cotización Dólar y Margen CMV</h3>
                            <p>Compatible con cualquier país. La actualización automática de dólar es opcional.</p>
                        </div>
                    </div>

                    <div class="cfg-form-grid-2">
                        <div class="cfg-field">
                            <label for="cfg-mon-locale">País / Formato de Moneda</label>
                            <select id="cfg-mon-locale" class="cfg-input">${monedasOpts}</select>
                        </div>
                        <div class="cfg-field">
                            <label for="cfg-mon-tz">Zona Horaria</label>
                            <select id="cfg-mon-tz" class="cfg-input">
                                <option value="America/Argentina/Buenos_Aires" ${m.zonaHoraria === 'America/Argentina/Buenos_Aires' ? 'selected' : ''}>Argentina (ART)</option>
                                <option value="America/Santiago" ${m.zonaHoraria === 'America/Santiago' ? 'selected' : ''}>Chile (CLT)</option>
                                <option value="America/Montevideo" ${m.zonaHoraria === 'America/Montevideo' ? 'selected' : ''}>Uruguay (UYT)</option>
                                <option value="America/Mexico_City" ${m.zonaHoraria === 'America/Mexico_City' ? 'selected' : ''}>México (CST)</option>
                                <option value="America/Bogota" ${m.zonaHoraria === 'America/Bogota' ? 'selected' : ''}>Colombia / Perú (COT)</option>
                                <option value="Europe/Madrid" ${m.zonaHoraria === 'Europe/Madrid' ? 'selected' : ''}>España (CET)</option>
                            </select>
                        </div>
                    </div>

                    <label class="cfg-switch-row">
                        <input type="checkbox" id="cfg-mon-decimales" ${m.mostrarDecimales ? 'checked' : ''}>
                        <span><strong>Mostrar decimales en importes</strong> (ej: <code>$ 1.234,56</code> vs <code>$ 1.235</code>)</span>
                    </label>

                    <div class="cfg-currency-preview">
                        <small>Vista previa del formato</small>
                        <strong id="cfg-mon-preview-val">${formatearEjemploMonedaCfg(m.locale, m.mostrarDecimales)}</strong>
                    </div>

                    <div class="cfg-form-grid-2">
                        <div class="cfg-field">
                            <label for="cfg-dol-valor">Cotización Dólar Referencia (Manual)</label>
                            <input type="number" id="cfg-dol-valor" class="cfg-input" min="0" step="1" value="${d.valorManual}">
                        </div>
                        <div class="cfg-field">
                            <label for="cfg-cmv-margen">Margen de Seguridad CMV (%)</label>
                            <input type="number" id="cfg-cmv-margen" class="cfg-input" min="0" max="200" step="1" value="${d.margenCmvPct}">
                        </div>
                    </div>

                    <label class="cfg-switch-row">
                        <input type="checkbox" id="cfg-dol-api-opt" ${d.usarApiEnVivo ? 'checked' : ''}>
                        <span>
                            <strong>🌎 Cotización Dólar en vivo (Opcional — Solo Argentina / dolarapi.com)</strong>
                            <small>Déjalo desactivado si prefieres ingresar tu propia cotización manual o si operas desde otro país.</small>
                        </span>
                    </label>

                    <div class="cfg-dolar-live-bar" id="cfg-dol-live-bar" style="${d.usarApiEnVivo ? '' : 'display:none;'}">
                        <div style="display:flex; align-items:center; gap:0.45rem;">
                            <span>Referencia:</span>
                            <select id="cfg-dol-api-tipo" class="cfg-input" style="width:auto; padding:0.25rem 0.5rem; font-size:0.74rem;">
                                <option value="blue" ${d.tipoApi === 'blue' ? 'selected' : ''}>Dólar Blue</option>
                                <option value="oficial" ${d.tipoApi === 'oficial' ? 'selected' : ''}>Dólar Oficial</option>
                            </select>
                        </div>
                        <button type="button" class="cfg-btn cfg-btn-indigo cfg-btn-sm" id="btn-cfg-fetch-dolar">↻ Consultar ahora</button>
                    </div>

                    <div class="cfg-save-bar">
                        <button type="button" class="cfg-btn cfg-btn-primary" id="btn-cfg-guardar-moneda">💾 Guardar Moneda y Parámetros</button>
                    </div>
                </article>

                <!-- APARIENCIA (MODO OSCURO GLOBAL) -->
                <article class="cfg-card">
                    <div class="cfg-theme-card">
                        <div>
                            <strong>🌙 Modo Oscuro Global</strong>
                            <small style="display:block; font-size:0.72rem; color:#64748b;">Reduce el brillo en entornos de poca luz y se mantiene en todos los módulos.</small>
                        </div>
                        <label class="cfg-toggle-pill">
                            <input type="checkbox" id="cfg-chk-dark-mode" ${cfg.modoOscuro ? 'checked' : ''}>
                            <span class="cfg-toggle-slider"></span>
                        </label>
                    </div>
                </article>

                <!-- MÓDULOS OPCIONALES (PEDIDOS ESPECIALES) -->
                <article class="cfg-card">
                    <div class="cfg-theme-card">
                        <div>
                            <strong>📋 Módulo Pedidos Especiales, Encargos y Servicios</strong>
                            <small style="display:block; font-size:0.72rem; color:#64748b;">Activalo si tomás encargos a medida, señas o servicios rápidos en POS. Si lo apagás, se oculta del menú sin borrar tus datos.</small>
                        </div>
                        <label class="cfg-toggle-pill">
                            <input type="checkbox" id="cfg-chk-mod-especiales" ${(() => { try { const r = JSON.parse(localStorage.getItem('cat_alogo_especiales_cfg_v1') || 'null'); return r && typeof r.habilitado === 'boolean' ? r.habilitado : true; } catch { return true; } })() ? 'checked' : ''}>
                            <span class="cfg-toggle-slider"></span>
                        </label>
                    </div>
                </article>
            </div>
        </div>
    `;
}


/* ==========================================================================
   ETAPA 3: CONFIG PRO, NUBE, OPTIMIZADOR WEBP, PIN Y ESTUDIO DE TICKETS
   ========================================================================== */
function obtenerConfigProCfg() {
    const defaults = {
        hardwarePos: {
            anchoTicketMm: 80,
            mensajePieTicket: '¡Gracias por su compra! Conserve este comprobante.',
            corteAutomatico: true,
            sonidoEscaner: true
        },
        autoRespaldo: {
            alCerrarCaja: true
        },
        seguridadPin: {
            activo: false,
            pinHash: '',
            protegerAnulacionPos: true
        }
    };
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_CFG_PRO) || 'null');
        if (!raw) return defaults;
        return {
            hardwarePos: { ...defaults.hardwarePos, ...(raw.hardwarePos || {}) },
            autoRespaldo: { ...defaults.autoRespaldo, ...(raw.autoRespaldo || {}) },
            seguridadPin: { ...defaults.seguridadPin, ...(raw.seguridadPin || {}) }
        };
    } catch {
        return defaults;
    }
}

function guardarConfigProCfg(cfg) {
    localStorage.setItem(STORAGE_KEY_CFG_PRO, JSON.stringify(cfg));
    window.dispatchEvent(new CustomEvent('cat-alogo:pro-cfg-actualizado', { detail: cfg }));
}

/* --- ESTUDIO VISUAL DE TICKETS, COMPROBANTES Y HARDWARE POS --- */
function obtenerVentaDemoParaPreviewCfg() {
    try {
        const ventas = JSON.parse(localStorage.getItem('cat_alogo_pos_ventas_v1') || '[]');
        if (Array.isArray(ventas) && ventas.length > 0) return ventas[0];
    } catch { /* fallback */ }

    return {
        numeroTicket: 'T-0009',
        turnoNumero: 104,
        fecha: new Date().toISOString(),
        operador: obtenerConfigSistemaCfg().usuario?.nombre || 'Cajero',
        clienteNombre: 'Consumidor Final',
        canal: 'pos',
        nota: 'Venta Mostrador',
        items: [
            { nombre: 'Remera Algodón Premium', cantidad: 1, precioUnit: 10000, unidadMedida: 'Unidad' }
        ],
        subtotal: 10000,
        descuentoPct: 20,
        descuentoMonto: 2000,
        recargoPct: 0,
        recargoMonto: 0,
        total: 8000,
        pagos: [{ medio: 'Efectivo', monto: 8000 }],
        estado: 'completada'
    };
}

function conConfigTemporalTicketCfg(draftCfg, fn) {
    const key = 'cat_alogo_ticket_cfg_v1';
    const prev = localStorage.getItem(key);
    try {
        localStorage.setItem(key, JSON.stringify(draftCfg));
        return fn();
    } finally {
        if (prev === null) localStorage.removeItem(key);
        else localStorage.setItem(key, prev);
    }
}

function resolverUrlQrPreviewCfg(draft, neg) {
    if (draft.qrDestino === 'custom' && draft.qrUrlCustom) return draft.qrUrlCustom.trim();
    if (draft.qrDestino === 'whatsapp' && neg.whatsapp) {
        const tel = neg.whatsapp.replace(/[^\d]/g, '');
        if (tel) return `https://wa.me/${tel}`;
    }
    return neg.urlWeb || '';
}

function formatearWhatsAppHtmlPreviewCfg(texto) {
    return escaparHtmlCfg(texto)
        .replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>');
}

function actualizarVistaPreviaTicketStudioCfg() {
    const stage = document.getElementById('tks-preview-stage');
    if (!stage || !window.TicketEngine || !window.tksStudioState.draft) return;

    const draft = window.tksStudioState.draft;
    const tab = window.tksStudioState.previewTab || 'thermal';

    const ventaBase = obtenerVentaDemoParaPreviewCfg();
    const venta = { ...ventaBase };
    if (draft.mostrarNota && (!venta.nota || venta.nota === 'Venta Mostrador')) {
        venta.nota = draft.notaPorDefecto || 'Retira despues de las 18 hs (Ejemplo de nota)';
    }
    const neg = window.TicketEngine.obtenerDatosNegocio();
    const vNorm = window.TicketEngine.normalizarVenta(venta);

    if (tab === 'thermal') {
        const texto = conConfigTemporalTicketCfg(draft, () =>
            window.TicketEngine.construirTextoThermal(vNorm, draft.anchoMm)
        );
        const urlQr = draft.mostrarQrPie ? resolverUrlQrPreviewCfg(draft, neg) : '';
        const qrHtml = (draft.mostrarQrPie && urlQr)
            ? `
                <div class="tks-paper-qr">
                    <img src="https://api.qrserver.com/v1/create-qr-code/?size=140x140&margin=4&data=${encodeURIComponent(urlQr)}" alt="QR Ticket">
                    <small>${escaparHtmlCfg(draft.qrLeyenda || 'Escanea nuestro catalogo')}</small>
                </div>
            `
            : (draft.mostrarQrPie
                ? `<div class="tks-paper-qr"><small>Configura tu link en Cat-Web o pega una URL personalizada para ver el QR.</small></div>`
                : '');

        stage.innerHTML = `
            <div class="tks-paper ${draft.anchoMm === 58 ? 'is-58mm' : ''}">
                <pre>${escaparHtmlCfg(texto)}</pre>
                ${qrHtml}
            </div>
        `;
        return;
    }

    if (tab === 'whatsapp') {
        const textoWa = conConfigTemporalTicketCfg(draft, () =>
            window.TicketEngine.construirTextoWhatsApp(vNorm)
        );
        const hora = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
        stage.innerHTML = `
            <div class="tks-wa-stage">
                <div class="tks-wa-bubble">${formatearWhatsAppHtmlPreviewCfg(textoWa)}<span class="tks-wa-time">${hora} ✓✓</span></div>
            </div>
        `;
        return;
    }

    // Vista previa Modal Flotante PC
    const metaPartes = [];
    if (draft.mostrarDireccion && neg.direccion) metaPartes.push(neg.direccion);
    if (draft.mostrarCuit && neg.idFiscal) metaPartes.push(`CUIT/ID: ${neg.idFiscal}`);

    const logoHtml = (draft.mostrarLogoModal && neg.logo)
        ? `<img src="${neg.logo}" alt="Logo">`
        : '🧾';

    const itemsHtml = vNorm.items.map(it => {
        const sub = (Number(it.precioUnit) || 0) * (Number(it.cantidad) || 1);
        return `
            <div class="tks-pc-item">
                <div>
                    <strong style="display:block; color:#0f172a;">${escaparHtmlCfg(it.nombre || 'Producto')}</strong>
                    <small style="color:#64748b;">${it.cantidad || 1} × $${(Number(it.precioUnit) || 0).toLocaleString('es-AR')}</small>
                </div>
                <strong style="color:#0f172a;">$${sub.toLocaleString('es-AR')}</strong>
            </div>
        `;
    }).join('');

    stage.innerHTML = `
        <div class="tks-pc-card">
            <div class="tks-pc-top">
                <div class="tks-pc-ico">${logoHtml}</div>
                <h4>${escaparHtmlCfg(neg.nombre.toUpperCase())}</h4>
                ${metaPartes.length > 0 ? `<div class="tks-pc-meta">${escaparHtmlCfg(metaPartes.join(' • '))}</div>` : ''}
                <div class="tks-pc-meta" style="margin-top:4px; font-weight:700;">TICKET #${escaparHtmlCfg(vNorm.numeroLimpio)} • ${vNorm.canal === 'web' ? '🌐 Cat-Web' : '🏪 POS Mostrador'}</div>
            </div>
            <div class="tks-pc-body">
                ${itemsHtml}
                <div class="tks-pc-sum">
                    <div class="tks-pc-row"><span>Método de Pago:</span><strong>${escaparHtmlCfg((vNorm.pagos || []).map(p => p.medio).join(' + '))}</strong></div>
                    ${draft.mostrarNota && vNorm.nota ? `<div class="tks-pc-row"><span>Nota:</span><strong>${escaparHtmlCfg(vNorm.nota)}</strong></div>` : ''}
                    ${vNorm.descuentoMonto > 0 ? `<div class="tks-pc-row"><span>Descuento (${vNorm.descuentoPct}%):</span><strong style="color:#059669;">-$${vNorm.descuentoMonto.toLocaleString('es-AR')}</strong></div>` : ''}
                    ${vNorm.recargoMonto > 0 ? `<div class="tks-pc-row"><span>Recargo (${vNorm.recargoPct}%):</span><strong style="color:#dc2626;">+$${vNorm.recargoMonto.toLocaleString('es-AR')}</strong></div>` : ''}
                    <div class="tks-pc-total"><span>TOTAL:</span><span>$${vNorm.total.toLocaleString('es-AR')}</span></div>
                </div>
                <div class="tks-pc-pie">
                    ${draft.mostrarAhorro && vNorm.descuentoMonto > 0 ? `<div style="color:#059669; font-weight:700;">¡Ahorro aplicado: $${vNorm.descuentoMonto.toLocaleString('es-AR')}!</div>` : ''}
                    ${draft.mensajePie ? `<div>${escaparHtmlCfg(draft.mensajePie)}</div>` : ''}
                    ${draft.mostrarPieMarca && draft.textoPieMarca ? `<div style="font-weight:700; margin-top:2px;">${escaparHtmlCfg(draft.textoPieMarca)}</div>` : ''}
                </div>
            </div>
        </div>
    `;
}

function renderizarEtapa3PosCfg() {
    const anchor = document.getElementById('cfg-stage3-pos-anchor');
    if (!anchor) return;

    const tk = window.TicketEngine ? window.TicketEngine.obtenerConfig() : {
        anchoMm: 80, leyendaFiscal: 'COMPROBANTE NO FISCAL', mostrarLogoModal: true,
        mostrarDireccion: true, mostrarCuit: true, mostrarCajeroTurno: true,
        mostrarNota: true, mostrarAhorro: true, mostrarPieMarca: true,
        textoPieMarca: 'Cat-Alogo Local-First POS', notaPorDefecto: '',
        mensajePie: '¡Gracias por su compra! Conserve este comprobante.',
        corteAutomatico: true, mostrarQrPie: false, qrDestino: 'catweb',
        qrUrlCustom: '', qrLeyenda: 'Escanea nuestro catalogo online',
        whatsappUsarEmojis: false, whatsappEncabezado: 'Comprobante {TICKET} - {COMERCIO}',
        whatsappCierre: 'Muchas gracias por tu compra!', whatsappIncluirLinkWeb: false
    };

    const pro = obtenerConfigProCfg();
    window.tksStudioState.draft = { ...tk };

    anchor.innerHTML = `
        <article class="cfg-card" id="tks-studio-card">
            <div class="cfg-card-head">
                <div>
                    <h3>🧾 Estudio Visual de Tickets, Comprobantes y Hardware POS</h3>
                    <p>Personaliza desde un solo lugar tu Ticket Térmico (80mm/58mm), el mensaje de WhatsApp y la ventana flotante de PC.</p>
                </div>
                <span class="cfg-badge-ok">Vista Previa en Vivo</span>
            </div>

            <div class="tks-studio-grid">
                <!-- COLUMNA IZQUIERDA: VISTA PREVIA EN VIVO -->
                <div class="tks-preview-col">
                    <div class="tks-preview-tabs" id="tks-preview-tabs">
                        <button type="button" class="tks-ptab active" data-tkstab="thermal">🖨️ Térmico (<span id="tks-lbl-mm">${tk.anchoMm}</span>mm)</button>
                        <button type="button" class="tks-ptab" data-tkstab="whatsapp">💬 WhatsApp</button>
                        <button type="button" class="tks-ptab" data-tkstab="modal">🪟 Modal PC</button>
                    </div>

                    <div class="tks-stage" id="tks-preview-stage"></div>

                    <div class="tks-test-actions" style="flex-wrap:wrap;">
                        <button type="button" class="cfg-btn cfg-btn-primary cfg-btn-sm" id="btn-tks-probar-print" style="flex:1 1 100%;">
                            🖨️ Probar Impresión Directa (Térmica)
                        </button>
                        <button type="button" class="cfg-btn cfg-btn-light cfg-btn-sm" id="btn-tks-probar-pdf" style="flex:1;">
                            📄 Probar PDF
                        </button>
                        <button type="button" class="cfg-btn cfg-btn-light cfg-btn-sm" id="btn-tks-probar-wa" style="flex:1;">
                            💬 Probar WhatsApp
                        </button>
                    </div>
                </div>

                <!-- COLUMNA DERECHA: CONTROLES DEL COMPROBANTE Y HARDWARE -->
                <div class="tks-controls-col">
                    <!-- 1. FORMATO TÉRMICO Y LEYENDA -->
                    <div class="tks-section-box">
                        <span class="tks-sec-title">1. Formato Térmico y Encabezado</span>
                        <div class="cfg-paper-grid" id="tks-paper-grid">
                            <button type="button" class="cfg-paper-btn ${tk.anchoMm === 80 ? 'active' : ''}" data-mm="80">
                                🖨️ 80 mm (Estándar)
                                <small>42 columnas • Mostrador</small>
                            </button>
                            <button type="button" class="cfg-paper-btn ${tk.anchoMm === 58 ? 'active' : ''}" data-mm="58">
                                🧾 58 mm (Mini POS)
                                <small>32 columnas • Portátil</small>
                            </button>
                        </div>

                        <div class="cfg-field">
                            <label for="tks-inp-leyenda">Leyenda de Cabecera</label>
                            <input type="text" id="tks-inp-leyenda" class="cfg-input" value="${escaparHtmlCfg(tk.leyendaFiscal)}" placeholder="COMPROBANTE NO FISCAL / PRESUPUESTO">
                        </div>

                        <div class="cfg-field">
                            <label for="tks-inp-pie">Mensaje al Pie del Ticket (se centra y ajusta automáticamente)</label>
                            <textarea id="tks-inp-pie" class="cfg-input" rows="2">${escaparHtmlCfg(tk.mensajePie)}</textarea>
                        </div>
                    </div>

                    <!-- 2. CAMPOS VISIBLES EN LOS COMPROBANTES -->
                    <div class="tks-section-box">
                        <span class="tks-sec-title">2. Campos Visibles</span>
                        <div class="tks-switches-grid">
                            <label class="tks-chk-pill"><input type="checkbox" id="tks-chk-logo" ${tk.mostrarLogoModal ? 'checked' : ''}> Logo en Modal PC</label>
                            <label class="tks-chk-pill"><input type="checkbox" id="tks-chk-dir" ${tk.mostrarDireccion ? 'checked' : ''}> Dirección / WhatsApp</label>
                            <label class="tks-chk-pill"><input type="checkbox" id="tks-chk-cuit" ${tk.mostrarCuit ? 'checked' : ''}> CUIT / ID Fiscal</label>
                            <label class="tks-chk-pill"><input type="checkbox" id="tks-chk-cajero" ${tk.mostrarCajeroTurno ? 'checked' : ''}> Cajero y Turno</label>
                            <label class="tks-chk-pill"><input type="checkbox" id="tks-chk-nota" ${tk.mostrarNota ? 'checked' : ''}> Nota de Venta</label>
                            <label class="tks-chk-pill"><input type="checkbox" id="tks-chk-ahorro" ${tk.mostrarAhorro ? 'checked' : ''}> Mostrar Ahorro ($)</label>
                            <label class="tks-chk-pill"><input type="checkbox" id="tks-chk-marca" ${tk.mostrarPieMarca ? 'checked' : ''}> Firma / Marca al pie</label>
                        </div>

                        <div class="cfg-form-grid-2" style="margin-top:0.35rem;">
                            <div class="cfg-field" id="tks-wrap-nota-def" style="${tk.mostrarNota ? '' : 'display:none;'}">
                                <label for="tks-inp-nota-def">Nota de Venta por defecto (opcional)</label>
                                <input type="text" id="tks-inp-nota-def" class="cfg-input" value="${escaparHtmlCfg(tk.notaPorDefecto || '')}" placeholder="Vacío = solo si el cajero escribe en POS">
                            </div>
                            <div class="cfg-field" id="tks-wrap-firma" style="${tk.mostrarPieMarca ? '' : 'display:none;'}">
                                <label for="tks-inp-firma">Texto de Firma / Marca al pie</label>
                                <input type="text" id="tks-inp-firma" class="cfg-input" value="${escaparHtmlCfg(tk.textoPieMarca || 'Cat-Alogo Local-First POS')}" placeholder="Ej: @mitienda • Cat-Alogo POS">
                            </div>
                        </div>
                    </div>

                    <!-- 3. CÓDIGO QR OPCIONAL AL PIE DEL TICKET -->
                    <div class="tks-section-box">
                        <label class="cfg-switch-row">
                            <input type="checkbox" id="tks-chk-qr" ${tk.mostrarQrPie ? 'checked' : ''}>
                            <span><strong>📱 Incluir Código QR al pie del Ticket Térmico (Opcional)</strong></span>
                        </label>
                        <div id="tks-qr-fields" style="${tk.mostrarQrPie ? 'display:flex; flex-direction:column; gap:0.5rem;' : 'display:none;'}">
                            <div class="cfg-form-grid-2">
                                <div class="cfg-field">
                                    <label for="tks-sel-qr-dest">Destino del QR</label>
                                    <select id="tks-sel-qr-dest" class="cfg-input">
                                        <option value="catweb" ${tk.qrDestino === 'catweb' ? 'selected' : ''}>Mi tienda Cat-Web</option>
                                        <option value="whatsapp" ${tk.qrDestino === 'whatsapp' ? 'selected' : ''}>WhatsApp del local</option>
                                        <option value="custom" ${tk.qrDestino === 'custom' ? 'selected' : ''}>URL personalizada</option>
                                    </select>
                                </div>
                                <div class="cfg-field">
                                    <label for="tks-inp-qr-leyenda">Texto bajo el QR</label>
                                    <input type="text" id="tks-inp-qr-leyenda" class="cfg-input" value="${escaparHtmlCfg(tk.qrLeyenda)}">
                                </div>
                            </div>
                            <div class="cfg-field" id="tks-qr-custom-wrap" style="${tk.qrDestino === 'custom' ? '' : 'display:none;'}">
                                <label for="tks-inp-qr-url">URL personalizada</label>
                                <input type="url" id="tks-inp-qr-url" class="cfg-input" value="${escaparHtmlCfg(tk.qrUrlCustom)}" placeholder="https://instagram.com/tutienda">
                            </div>
                        </div>
                    </div>

                    <!-- 4. COMPROBANTE DE WHATSAPP -->
                    <div class="tks-section-box">
                        <span class="tks-sec-title">4. Plantilla de Comprobante por WhatsApp</span>
                        <div class="cfg-field">
                            <label for="tks-wa-head">Encabezado (variables: <code>{TICKET}</code>, <code>{COMERCIO}</code>, <code>{CLIENTE}</code>, <code>{TOTAL}</code>)</label>
                            <input type="text" id="tks-wa-head" class="cfg-input" value="${escaparHtmlCfg(tk.whatsappEncabezado)}">
                        </div>
                        <div class="cfg-field">
                            <label for="tks-wa-cierre">Mensaje de cierre</label>
                            <input type="text" id="tks-wa-cierre" class="cfg-input" value="${escaparHtmlCfg(tk.whatsappCierre)}">
                        </div>
                        <div class="tks-switches-grid">
                            <label class="tks-chk-pill" title="Desactivado evita símbolos rombo en WhatsApp Desktop de Windows">
                                <input type="checkbox" id="tks-chk-wa-emojis" ${tk.whatsappUsarEmojis ? 'checked' : ''}> Usar emojis en WhatsApp
                            </label>
                            <label class="tks-chk-pill">
                                <input type="checkbox" id="tks-chk-wa-link" ${tk.whatsappIncluirLinkWeb ? 'checked' : ''}> Incluir link Cat-Web
                            </label>
                        </div>
                    </div>

                    <!-- 5. HARDWARE POS & CIERRE DE CAJA -->
                    <div class="tks-section-box">
                        <span class="tks-sec-title">5. Hardware POS &amp; Cierre de Caja</span>
                        <div class="cfg-toggle-list">
                            <div class="cfg-toggle-item">
                                <div>
                                    <strong>💾 Auto-respaldo .catbak al Cerrar Turno (Corte Z)</strong>
                                    <small>Guarda una copia automática al finalizar cada jornada.</small>
                                </div>
                                <label class="cfg-toggle-pill">
                                    <input type="checkbox" id="tks-chk-autobak" ${pro.autoRespaldo?.alCerrarCaja ? 'checked' : ''}>
                                    <span class="cfg-toggle-slider"></span>
                                </label>
                            </div>
                            <div class="cfg-toggle-item">
                                <div>
                                    <strong>✂️ Corte automático de papel</strong>
                                    <small>Agrega avance de papel al final del ticket térmico.</small>
                                </div>
                                <label class="cfg-toggle-pill">
                                    <input type="checkbox" id="tks-chk-corte" ${tk.corteAutomatico ? 'checked' : ''}>
                                    <span class="cfg-toggle-slider"></span>
                                </label>
                            </div>
                            <div class="cfg-toggle-item">
                                <div>
                                    <strong>🖨️ Imprimir ticket automáticamente al cobrar en POS</strong>
                                    <small>Envía el ticket a la impresora térmica apenas se confirma la venta.</small>
                                </div>
                                <label class="cfg-toggle-pill">
                                    <input type="checkbox" id="tks-chk-auto-print" ${tk.autoImprimirAlCobrar ? 'checked' : ''}>
                                    <span class="cfg-toggle-slider"></span>
                                </label>
                            </div>
                            <div class="cfg-toggle-item">
                                <div>
                                    <strong>🔊 Sonido acústico al escanear en POS</strong>
                                    <small>Beep corto al agregar productos al ticket.</small>
                                </div>
                                <label class="cfg-toggle-pill">
                                    <input type="checkbox" id="tks-chk-sonido" ${pro.hardwarePos?.sonidoEscaner ? 'checked' : ''}>
                                    <span class="cfg-toggle-slider"></span>
                                </label>
                            </div>
                        </div>

                        <div style="margin-top:0.55rem; padding:0.6rem 0.75rem; border-radius:10px; background:#eff6ff; border:1px solid #bfdbfe; font-size:0.72rem; color:#1e3a8a; line-height:1.45;">
                            <strong>💡 Tip para impresora térmica (MUNBYN / Epson / genéricas):</strong><br>
                            • Activá el <em>corte automático</em> y el <em>cajón de dinero</em> desde Windows → Impresoras → Preferencias de impresión.<br>
                            • Para imprimir en 1 clic sin ventana emergente, agregá <code>--kiosk-printing</code> al final del destino del acceso directo de Chrome/Edge.
                        </div>
                    </div>

                    <div class="cfg-save-bar">
                        <button type="button" class="cfg-btn cfg-btn-primary" id="btn-tks-guardar-todo" style="width:100%;">
                            💾 Guardar Diseño de Tickets y Hardware POS
                        </button>
                    </div>
                </div>
            </div>
        </article>
    `;

    enlazarEventosTicketStudioCfg();
    actualizarVistaPreviaTicketStudioCfg();
}

function leerDraftDesdeControlesTicketStudioCfg() {
    const d = window.tksStudioState.draft;
    if (!d) return;

    d.leyendaFiscal = (document.getElementById('tks-inp-leyenda')?.value || '').trim();
    d.mensajePie = (document.getElementById('tks-inp-pie')?.value || '').trim();
    d.mostrarLogoModal = !!document.getElementById('tks-chk-logo')?.checked;
    d.mostrarDireccion = !!document.getElementById('tks-chk-dir')?.checked;
    d.mostrarCuit = !!document.getElementById('tks-chk-cuit')?.checked;
    d.mostrarCajeroTurno = !!document.getElementById('tks-chk-cajero')?.checked;
    d.mostrarNota = !!document.getElementById('tks-chk-nota')?.checked;
    d.mostrarAhorro = !!document.getElementById('tks-chk-ahorro')?.checked;
    d.mostrarPieMarca = !!document.getElementById('tks-chk-marca')?.checked;
    d.notaPorDefecto = (document.getElementById('tks-inp-nota-def')?.value || '').trim();
    d.textoPieMarca = (document.getElementById('tks-inp-firma')?.value || '').trim();

    d.mostrarQrPie = !!document.getElementById('tks-chk-qr')?.checked;
    d.qrDestino = document.getElementById('tks-sel-qr-dest')?.value || 'catweb';
    d.qrLeyenda = (document.getElementById('tks-inp-qr-leyenda')?.value || '').trim();
    d.qrUrlCustom = (document.getElementById('tks-inp-qr-url')?.value || '').trim();

    d.whatsappEncabezado = (document.getElementById('tks-wa-head')?.value || '').trim();
    d.whatsappCierre = (document.getElementById('tks-wa-cierre')?.value || '').trim();
    d.whatsappUsarEmojis = !!document.getElementById('tks-chk-wa-emojis')?.checked;
    d.whatsappIncluirLinkWeb = !!document.getElementById('tks-chk-wa-link')?.checked;
    d.corteAutomatico = !!document.getElementById('tks-chk-corte')?.checked;
    d.autoImprimirAlCobrar = !!document.getElementById('tks-chk-auto-print')?.checked;
}

function enlazarEventosTicketStudioCfg() {
    const card = document.getElementById('tks-studio-card');
    if (!card || card.dataset.tksBound) return;
    card.dataset.tksBound = '1';

    document.getElementById('tks-preview-tabs')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.tks-ptab');
        if (!btn) return;
        window.tksStudioState.previewTab = btn.getAttribute('data-tkstab');
        document.querySelectorAll('#tks-preview-tabs .tks-ptab').forEach(b => b.classList.toggle('active', b === btn));
        actualizarVistaPreviaTicketStudioCfg();
    });

    document.getElementById('tks-paper-grid')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.cfg-paper-btn');
        if (!btn) return;
        const mm = parseInt(btn.getAttribute('data-mm'), 10) || 80;
        window.tksStudioState.draft.anchoMm = mm;
        document.querySelectorAll('#tks-paper-grid .cfg-paper-btn').forEach(b => b.classList.toggle('active', b === btn));
        const lblMm = document.getElementById('tks-lbl-mm');
        if (lblMm) lblMm.textContent = String(mm);
        actualizarVistaPreviaTicketStudioCfg();
    });

    card.addEventListener('input', (e) => {
        if (!e.target.closest('.tks-controls-col')) return;
        leerDraftDesdeControlesTicketStudioCfg();
        actualizarVistaPreviaTicketStudioCfg();
    });

    card.addEventListener('change', (e) => {
        if (!e.target.closest('.tks-controls-col')) return;
        leerDraftDesdeControlesTicketStudioCfg();

        const wrapNota = document.getElementById('tks-wrap-nota-def');
        if (wrapNota) wrapNota.style.display = window.tksStudioState.draft.mostrarNota ? 'block' : 'none';
        const wrapFirma = document.getElementById('tks-wrap-firma');
        if (wrapFirma) wrapFirma.style.display = window.tksStudioState.draft.mostrarPieMarca ? 'block' : 'none';
        const qrBox = document.getElementById('tks-qr-fields');
        if (qrBox) qrBox.style.display = window.tksStudioState.draft.mostrarQrPie ? 'flex' : 'none';
        const customWrap = document.getElementById('tks-qr-custom-wrap');
        if (customWrap) customWrap.style.display = window.tksStudioState.draft.qrDestino === 'custom' ? 'block' : 'none';

        actualizarVistaPreviaTicketStudioCfg();
    });

    document.getElementById('btn-tks-guardar-todo')?.addEventListener('click', () => {
        leerDraftDesdeControlesTicketStudioCfg();
        if (window.TicketEngine) {
            window.TicketEngine.guardarConfig(window.tksStudioState.draft);
        }

        const pro = obtenerConfigProCfg();
        pro.hardwarePos = {
            ...(pro.hardwarePos || {}),
            anchoTicketMm: window.tksStudioState.draft.anchoMm,
            mensajePieTicket: window.tksStudioState.draft.mensajePie,
            corteAutomatico: !!window.tksStudioState.draft.corteAutomatico,
            autoImprimirAlCobrar: !!window.tksStudioState.draft.autoImprimirAlCobrar,
            sonidoEscaner: !!document.getElementById('tks-chk-sonido')?.checked
        };
        pro.autoRespaldo = {
            alCerrarCaja: !!document.getElementById('tks-chk-autobak')?.checked
        };
        guardarConfigProCfg(pro);

        alert(`✅ Diseño de Tickets (${window.tksStudioState.draft.anchoMm}mm, WhatsApp y Modal PC) y Hardware POS guardados.`);
    });

    document.getElementById('btn-tks-probar-print')?.addEventListener('click', async () => {
        if (!window.TicketEngine?.imprimirTicketDirecto) return;
        leerDraftDesdeControlesTicketStudioCfg();
        window.TicketEngine.guardarConfig(window.tksStudioState.draft);
        await window.TicketEngine.imprimirTicketDirecto(obtenerVentaDemoParaPreviewCfg(), window.tksStudioState.draft.anchoMm);
    });

    document.getElementById('btn-tks-probar-pdf')?.addEventListener('click', async () => {
        if (!window.TicketEngine) return;
        leerDraftDesdeControlesTicketStudioCfg();
        window.TicketEngine.guardarConfig(window.tksStudioState.draft);
        await window.TicketEngine.descargarPdfThermal(obtenerVentaDemoParaPreviewCfg(), window.tksStudioState.draft.anchoMm);
    });

    document.getElementById('btn-tks-probar-wa')?.addEventListener('click', () => {
        if (!window.TicketEngine) return;
        leerDraftDesdeControlesTicketStudioCfg();
        window.TicketEngine.guardarConfig(window.tksStudioState.draft);
        window.TicketEngine.abrirWhatsAppTicket(obtenerVentaDemoParaPreviewCfg());
    });
}

/* --- ESTADO DE NUBE (FIREBASE CAT-WEB + RESPALDO DRIVE) --- */
function renderizarEtapa3NubeCfg() {
    const anchor = document.getElementById('cfg-stage3-nube-anchor');
    if (!anchor) return;

    let fb = null;
    try { fb = JSON.parse(localStorage.getItem('cat_alogo_firebase_cfg_v1') || 'null'); } catch { fb = null; }
    const fbConectado = Boolean(fb && fb.apiKey && fb.projectId && fb.uid);

    let webCfg = null;
    try { webCfg = JSON.parse(localStorage.getItem('cat_alogo_web_config_v1') || 'null'); } catch { webCfg = null; }
    const ultimaSync = webCfg?.ultimaSync
        ? new Date(webCfg.ultimaSync).toLocaleString('es-AR')
        : 'Sin sincronizar aún';

    anchor.innerHTML = `
        <div class="cfg-col">
            <article class="cfg-card">
                <div class="cfg-card-head">
                    <div>
                        <h3>🔥 Puente Firebase / Firestore (App Móvil ↔ PC ↔ Cat-Web)</h3>
                        <p>Estado en tiempo real de tu sincronización de catálogo y Radar de Pedidos.</p>
                    </div>
                    <span class="${fbConectado ? 'cfg-badge-ok' : 'cfg-badge-warn'}">
                        ${fbConectado ? '● Conectado' : '● Modo Local'}
                    </span>
                </div>

                <div class="cfg-cloud-card-row">
                    <div>
                        <strong>${fbConectado ? `Proyecto: ${escaparHtmlCfg(fb.projectId)}` : 'Sin credenciales Firebase configuradas'}</strong>
                        <small style="display:block; color:#64748b; margin-top:2px;">
                            ${fbConectado
                                ? `UID Tienda: ${escaparHtmlCfg(fb.uid)} • Ruta: ${escaparHtmlCfg(fb.colTiendas || 'tiendas')}/${escaparHtmlCfg(fb.uid)} • Última sync: ${escaparHtmlCfg(ultimaSync)}`
                                : 'Conecta el mismo proyecto Firebase de tu app móvil para sincronizar precios, stock y pedidos online.'}
                        </small>
                    </div>
                    <button type="button" class="cfg-btn cfg-btn-indigo" id="btn-cfg-ir-catweb-nube">
                        🌐 Ir a Cat-Web / Configurar Firebase
                    </button>
                </div>
            </article>

            <article class="cfg-card">
                <div class="cfg-card-head">
                    <div>
                        <h3>☁️ Respaldo Externo en Google Drive / Nube Personal</h3>
                        <p>Tu archivo <code>.catbak</code> es 100% portátil y compatible con Google Drive, Dropbox o OneDrive sin depender de servidores externos.</p>
                    </div>
                    <span class="cfg-badge-soft">Zero Lock-In</span>
                </div>

                <div class="cfg-cloud-card-row">
                    <div>
                        <strong>Copia portátil lista para subir a tu carpeta de Drive</strong>
                        <small style="display:block; color:#64748b; margin-top:2px;">
                            Recomendación: si vas a guardar tu respaldo en la nube, activa primero el cifrado opcional AES-GCM 256 en la pestaña Bóveda Local.
                        </small>
                    </div>
                    <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
                        <button type="button" class="cfg-btn cfg-btn-primary" id="btn-cfg-nube-bak-now">💾 Generar .catbak Ahora</button>
                        <a href="https://drive.google.com/drive/my-drive" target="_blank" rel="noopener" class="cfg-btn cfg-btn-light">Abrir Google Drive ↗</a>
                    </div>
                </div>
            </article>
        </div>
    `;
}

/* --- OPTIMIZADOR MASIVO WEBP + PIN DE SEGURIDAD --- */
function renderizarEtapa3MantCfg() {
    const anchor = document.getElementById('cfg-stage3-mant-anchor');
    if (!anchor) return;

    const pro = obtenerConfigProCfg();
    const pin = pro.seguridadPin;

    anchor.innerHTML = `
        <article class="cfg-card">
            <div class="cfg-card-head">
                <div>
                    <h3>⚡ Optimizador Masivo de Imágenes (WebP)</h3>
                    <p>Recorre todas las fotos de tu inventario y portada/logo de Cat-Web para comprimirlas a WebP y liberar espacio en tu navegador.</p>
                </div>
                <span class="cfg-badge-ok">Ahorro de Espacio</span>
            </div>

            <div id="cfg-opt-result-box" class="cfg-opt-result" style="display:none;"></div>

            <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
                <button type="button" class="cfg-btn cfg-btn-primary" id="btn-cfg-optimizar-webp">
                    ⚡ Optimizar Todas las Fotos a WebP
                </button>
            </div>
        </article>

        <article class="cfg-card">
            <div class="cfg-card-head">
                <div>
                    <h3>🔐 PIN de Administrador (Opcional)</h3>
                    <p>Protege acciones sensibles (Reiniciar Bóveda, Anulaciones en POS) con un PIN numérico de 4 dígitos guardado como hash SHA-256.</p>
                </div>
                <span class="${pin.activo ? 'cfg-badge-ok' : 'cfg-badge-soft'}" id="cfg-pin-badge">
                    ${pin.activo ? '🔒 PIN Activo' : 'Desactivado'}
                </span>
            </div>

            <div class="cfg-form-grid-2">
                <div class="cfg-field">
                    <label for="cfg-inp-pin-1">${pin.activo ? 'Nuevo PIN (4 dígitos)' : 'Definir PIN (4 dígitos)'}</label>
                    <input type="password" id="cfg-inp-pin-1" class="cfg-input" inputmode="numeric" maxlength="6" placeholder="Ej: 1234">
                </div>
                <div class="cfg-field">
                    <label for="cfg-inp-pin-2">Confirmar PIN</label>
                    <input type="password" id="cfg-inp-pin-2" class="cfg-input" inputmode="numeric" maxlength="6" placeholder="Repite el PIN">
                </div>
            </div>

            <label class="cfg-switch-row">
                <input type="checkbox" id="cfg-chk-pin-pos" ${pin.protegerAnulacionPos ? 'checked' : ''}>
                <span>Solicitar PIN también al anular tickets o cerrar turno en el POS</span>
            </label>

            <div class="cfg-save-bar">
                ${pin.activo ? '<button type="button" class="cfg-btn cfg-btn-light" id="btn-cfg-desactivar-pin">🔓 Quitar PIN</button>' : ''}
                <button type="button" class="cfg-btn cfg-btn-indigo" id="btn-cfg-guardar-pin">💾 Guardar PIN de Seguridad</button>
            </div>
        </article>
    `;
}

function comprimirDataUrlWebpLocalCfg(src, maxSide = 900, maxKb = 85) {
    return new Promise((resolve) => {
        if (!src || typeof src !== 'string' || !src.startsWith('data:image/') || src.startsWith('data:image/svg+xml')) {
            resolve({ out: src, before: 0, after: 0, optimizada: false });
            return;
        }
        const before = Math.round(((src.split(',')[1] || '').length * 3) / 4);
        const img = new Image();
        img.onload = () => {
            try {
                const ratio = Math.min(1, maxSide / Math.max(img.width, img.height, 1));
                const w = Math.max(1, Math.round(img.width * ratio));
                const h = Math.max(1, Math.round(img.height * ratio));
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                canvas.getContext('2d').drawImage(img, 0, 0, w, h);

                let q = 0.82;
                let res = canvas.toDataURL('image/webp', q);
                let after = Math.round(((res.split(',')[1] || '').length * 3) / 4);
                while (after > maxKb * 1024 && q > 0.35) {
                    q -= 0.12;
                    res = canvas.toDataURL('image/webp', q);
                    after = Math.round(((res.split(',')[1] || '').length * 3) / 4);
                }

                if (after < before) {
                    resolve({ out: res, before, after, optimizada: true });
                } else {
                    resolve({ out: src, before, after: before, optimizada: false });
                }
            } catch {
                resolve({ out: src, before, after: before, optimizada: false });
            }
        };
        img.onerror = () => resolve({ out: src, before, after: before, optimizada: false });
        img.src = src;
    });
}

async function ejecutarOptimizacionMasivaWebpCfg() {
    const btn = document.getElementById('btn-cfg-optimizar-webp');
    const resBox = document.getElementById('cfg-opt-result-box');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Optimizando imágenes…'; }

    let totalAntes = 0;
    let totalDespues = 0;
    let cantOpt = 0;

    try {
        const prods = JSON.parse(localStorage.getItem('cat_alogo_productos_v1') || '[]');
        if (Array.isArray(prods)) {
            for (const p of prods) {
                if (!Array.isArray(p.imagenes)) continue;
                for (let i = 0; i < p.imagenes.length; i++) {
                    const r = await comprimirDataUrlWebpLocalCfg(p.imagenes[i], 900, 85);
                    if (r.before > 0) {
                        totalAntes += r.before;
                        totalDespues += r.after;
                    }
                    if (r.optimizada) {
                        p.imagenes[i] = r.out;
                        cantOpt++;
                    }
                }
            }
            localStorage.setItem('cat_alogo_productos_v1', JSON.stringify(prods));
            if (Array.isArray(window.bovedaProductos)) window.bovedaProductos = prods;
        }

        const webCfg = JSON.parse(localStorage.getItem('cat_alogo_web_config_v1') || 'null');
        if (webCfg) {
            if (webCfg.bannerImg) {
                const rb = await comprimirDataUrlWebpLocalCfg(webCfg.bannerImg, 1200, 110);
                totalAntes += rb.before; totalDespues += rb.after;
                if (rb.optimizada) { webCfg.bannerImg = rb.out; cantOpt++; }
            }
            if (webCfg.logoImg) {
                const rl = await comprimirDataUrlWebpLocalCfg(webCfg.logoImg, 400, 50);
                totalAntes += rl.before; totalDespues += rl.after;
                if (rl.optimizada) { webCfg.logoImg = rl.out; cantOpt++; }
            }
            localStorage.setItem('cat_alogo_web_config_v1', JSON.stringify(webCfg));
        }

        const ahorrado = Math.max(0, totalAntes - totalDespues);
        const pct = totalAntes > 0 ? Math.round((ahorrado / totalAntes) * 100) : 0;

        if (resBox) {
            resBox.style.display = 'block';
            resBox.textContent = cantOpt > 0
                ? `✅ ¡Listo! ${cantOpt} imagen(es) convertidas a WebP. Espacio liberado: ${formatearBytesCfg(ahorrado)} (-${pct}%).`
                : '✅ Todas tus imágenes ya estaban optimizadas (no se encontraron fotos pesadas para comprimir).';
        }
        actualizarDiagnosticoBovedaCfg();
    } catch (err) {
        alert(`⚠️ Error durante la optimización: ${err.message}`);
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = '⚡ Optimizar Todas las Fotos a WebP'; }
    }
}

/* --- API GLOBAL PARA POS Y VERIFICACIÓN DE PIN --- */
async function verificarPinAdminSistemaCfg(motivo = 'esta acción') {
    const pro = obtenerConfigProCfg();
    if (!pro.seguridadPin?.activo || !pro.seguridadPin?.pinHash) return true;

    const ingresado = prompt(`🔐 PIN de Administrador requerido para ${motivo}:`);
    if (ingresado === null) return false;
    const hashIng = await calcularSha256HexCfg(`pin:${String(ingresado).trim()}`);
    if (hashIng !== pro.seguridadPin.pinHash) {
        alert('❌ PIN incorrecto. Acción cancelada.');
        return false;
    }
    return true;
}

async function ejecutarAutoRespaldoCierreCajaCfg(numeroTurno = '') {
    const pro = obtenerConfigProCfg();
    if (!pro.autoRespaldo?.alCerrarCaja) return;

    try {
        const data = recolectarDatosBovedaCfg(true);
        const resumen = calcularResumenContenidoCfg(data);
        const payloadStr = JSON.stringify(data);
        const originHash = await obtenerOriginHashActualCfg();
        const sha256 = await calcularFirmaRespaldoCfg(payloadStr, originHash);
        const fechaIso = new Date().toISOString();

        const archivoObj = {
            formato: 'CAT-ALOGO-BACKUP',
            version: '4.3',
            tipo: 'cierre-caja',
            fecha: fechaIso,
            cifrado: false,
            originHash,
            sha256,
            resumen,
            data
        };

        const blob = new Blob([JSON.stringify(archivoObj)], { type: 'application/json;charset=utf-8' });
        const stamp = fechaIso.slice(0, 16).replace('T', '_').replace(':', '-');
        const tag = numeroTurno ? `turno-${numeroTurno}-` : '';
        const nombreArchivo = `cat-alogo-cierre-${tag}${stamp}.catbak`;

        if (window.CatAlogoDescargas?.guardarBlob) {
            await window.CatAlogoDescargas.guardarBlob(blob, nombreArchivo, 'Respaldos');
        } else {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = nombreArchivo;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 3000);
        }

        registrarRespaldoEnHistorialCfg({
            fecha: fechaIso,
            nombre: nombreArchivo,
            tipo: 'cierre-caja',
            cifrado: false,
            peso: formatearBytesCfg(blob.size),
            hash: sha256,
            resumen
        });
    } catch (err) {
        console.warn('No se pudo generar el auto-respaldo de cierre de caja:', err);
    }
}

function reproducirBeepScannerCfg() {
    const pro = obtenerConfigProCfg();
    if (!pro.hardwarePos?.sonidoEscaner) return;
    try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        const ctx = new Ctx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1250, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
    } catch { /* sin audio */ }
}

window.CatAlogoAjustes = {
    obtenerHardwarePos: () => obtenerConfigProCfg().hardwarePos,
    obtenerConfigPro: obtenerConfigProCfg,
    verificarPinAdmin: verificarPinAdminSistemaCfg,
    ejecutarAutoRespaldoCierreCaja: ejecutarAutoRespaldoCierreCajaCfg,
    reproducirBeepScanner: reproducirBeepScannerCfg
};

/* ==========================================================================
   INICIALIZACIÓN Y EVENTOS UNIFICADOS DEL MÓDULO AJUSTES
   ========================================================================== */
function actualizarUiCarpetaDescargasCfg() {
    const api = window.CatAlogoDescargas;
    const badge = document.getElementById('cfg-dl-badge');
    const lblNom = document.getElementById('cfg-dl-folder-name');
    const lblHint = document.getElementById('cfg-dl-folder-hint');
    const btnElegir = document.getElementById('btn-cfg-dl-elegir');
    const btnQuitar = document.getElementById('btn-cfg-dl-quitar');
    const chkSub = document.getElementById('cfg-chk-dl-subcarpetas');
    if (!lblNom) return;

    if (!api || !api.esCompatible()) {
        if (badge) { badge.className = 'cfg-badge-soft'; badge.textContent = 'No disponible'; }
        lblNom.textContent = 'Descargas del navegador (predeterminada)';
        if (lblHint) lblHint.textContent = 'Tu navegador no soporta carpeta fija. Usá Chrome, Edge o Brave en PC.';
        if (btnElegir) btnElegir.disabled = true;
        if (btnQuitar) btnQuitar.style.display = 'none';
        return;
    }

    const est = api.obtenerEstado();
    if (chkSub) chkSub.checked = est.organizarSubcarpetas;

    if (est.tieneCarpeta) {
        if (badge) { badge.className = 'cfg-badge-ok'; badge.textContent = 'Carpeta Activa ✓'; }
        lblNom.textContent = `📁 ${est.nombreCarpeta}`;
        if (lblHint) {
            lblHint.textContent = est.organizarSubcarpetas
                ? 'Organizando en subcarpetas (Respaldos, Tickets, Reportes_PDF, Catalogos).'
                : 'Guardando todos los archivos directamente en esta carpeta.';
        }
        if (btnElegir) btnElegir.textContent = '📁 Cambiar Carpeta';
        if (btnQuitar) btnQuitar.style.display = 'inline-flex';
    } else {
        if (badge) { badge.className = 'cfg-badge-soft'; badge.textContent = 'Por defecto'; }
        lblNom.textContent = 'Descargas del navegador (predeterminada)';
        if (lblHint) lblHint.textContent = 'Podés seleccionar cualquier carpeta de tu PC o pendrive (Chrome, Edge o Brave).';
        if (btnElegir) btnElegir.textContent = '📁 Elegir Carpeta';
        if (btnQuitar) btnQuitar.style.display = 'none';
    }
}

function enlazarEventosCarpetaDescargasCfg() {
    const card = document.getElementById('cfg-card-carpeta-descargas');
    if (!card || card.dataset.dlBound) return;
    card.dataset.dlBound = '1';

    document.getElementById('btn-cfg-dl-elegir')?.addEventListener('click', async () => {
        try {
            await window.CatAlogoDescargas?.elegirCarpeta();
            actualizarUiCarpetaDescargasCfg();
        } catch (err) {
            if (err?.name !== 'AbortError') {
                alert(`⚠️ ${err?.message || 'No se pudo seleccionar la carpeta.'}`);
            }
        }
    });

    document.getElementById('btn-cfg-dl-quitar')?.addEventListener('click', async () => {
        await window.CatAlogoDescargas?.limpiarCarpeta();
        actualizarUiCarpetaDescargasCfg();
    });

    document.getElementById('cfg-chk-dl-subcarpetas')?.addEventListener('change', (e) => {
        window.CatAlogoDescargas?.setOrganizarSubcarpetas(e.target.checked);
        actualizarUiCarpetaDescargasCfg();
    });
}

function inicializarConfiguracion() {
    const root = document.getElementById('config-module-root');
    if (!root) return;

    renderizarEtapa2NegocioCfg();
    renderizarEtapa3PosCfg();
    renderizarEtapa3NubeCfg();
    renderizarEtapa3MantCfg();

    enlazarEventosConfiguracion();
    enlazarEventosConfiguracionEtapa2();
    enlazarEventosConfiguracionEtapa3();
    enlazarEventosCarpetaDescargasCfg();
    actualizarUiCarpetaDescargasCfg();
    actualizarDiagnosticoBovedaCfg();
}

function enlazarEventosConfiguracion() {
    const root = document.getElementById('config-module-root');
    if (!root || root.dataset.cfgBound) return;
    root.dataset.cfgBound = '1';

    document.getElementById('cfg-tabs-bar')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.cfg-tab');
        if (!btn) return;
        const tab = btn.getAttribute('data-cfgtab');
        window.cfgState.tabActiva = tab;
        document.querySelectorAll('#cfg-tabs-bar .cfg-tab').forEach(b => b.classList.toggle('active', b === btn));
        document.querySelectorAll('#config-module-root .cfg-panel').forEach(p => {
            p.classList.toggle('active', p.id === `cfg-panel-${tab}`);
        });
    });

    document.getElementById('btn-cfg-backup-rapido')?.addEventListener('click', () => generarYDescargarRespaldoCfg('full'));
    document.getElementById('btn-cfg-abrir-restaurar')?.addEventListener('click', () => {
        document.querySelector('#cfg-tabs-bar .cfg-tab[data-cfgtab="boveda"]')?.click();
        document.getElementById('cfg-restore-file-input')?.click();
    });

    const modalGuia = document.getElementById('modal-cfg-guia');
    const cerrarGuia = () => modalGuia?.classList.remove('active');
    document.getElementById('btn-cfg-guia-app')?.addEventListener('click', () => modalGuia?.classList.add('active'));
    document.getElementById('btn-cfg-cerrar-guia')?.addEventListener('click', cerrarGuia);
    document.getElementById('btn-cfg-guia-ok')?.addEventListener('click', cerrarGuia);
    modalGuia?.addEventListener('click', (e) => { if (e.target === modalGuia) cerrarGuia(); });

    document.getElementById('cfg-chk-cifrar-bak')?.addEventListener('change', (e) => {
        const box = document.getElementById('cfg-crypto-fields');
        if (box) box.style.display = e.target.checked ? 'flex' : 'none';
    });

    document.getElementById('btn-cfg-descargar-full')?.addEventListener('click', () => generarYDescargarRespaldoCfg('full'));
    document.getElementById('btn-cfg-descargar-lite')?.addEventListener('click', () => generarYDescargarRespaldoCfg('lite'));

    document.getElementById('btn-cfg-limpiar-hist-bak')?.addEventListener('click', () => {
        if (!confirm('¿Limpiar el registro visual de respaldos anteriores? (No borra tus archivos descargados).')) return;
        localStorage.removeItem(STORAGE_KEY_CFG_BAK_HIST);
        actualizarDiagnosticoBovedaCfg();
    });

    const dz = document.getElementById('cfg-restore-dropzone');
    const fileInp = document.getElementById('cfg-restore-file-input');
    dz?.addEventListener('click', () => fileInp?.click());
    dz?.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('is-dragover'); });
    dz?.addEventListener('dragleave', () => dz.classList.remove('is-dragover'));
    dz?.addEventListener('drop', (e) => {
        e.preventDefault();
        dz.classList.remove('is-dragover');
        const f = e.dataTransfer?.files?.[0];
        if (f) leerArchivoParaRestaurarCfg(f);
    });
    fileInp?.addEventListener('change', (e) => {
        const f = e.target.files?.[0];
        if (f) leerArchivoParaRestaurarCfg(f);
    });

    document.getElementById('btn-cfg-rp-descifrar')?.addEventListener('click', async () => {
        const raw = window.cfgState.restoreRawObj;
        const pass = (document.getElementById('cfg-rp-pass-inp')?.value || '').trim();
        if (!raw?.crypto || !pass) return;
        try {
            const plano = await descifrarTextoAesCfg(raw.crypto, pass);
            const dataMap = JSON.parse(plano);
            document.getElementById('cfg-rp-pass-wrap').style.display = 'none';
            await validarYMostrarVistaPreviaRestoreCfg(dataMap, raw);
        } catch {
            alert('❌ Contraseña incorrecta o archivo dañado. Intenta nuevamente.');
        }
    });

    document.getElementById('btn-cfg-rp-cancelar')?.addEventListener('click', cancelarVistaPreviaRestoreCfg);
    document.getElementById('btn-cfg-rp-aplicar')?.addEventListener('click', aplicarRestauracionBovedaCfg);
    document.getElementById('btn-cfg-reauditar')?.addEventListener('click', actualizarDiagnosticoBovedaCfg);
    document.getElementById('btn-cfg-reset-boveda')?.addEventListener('click', reiniciarBovedaLocalCfg);
}

function enlazarEventosConfiguracionEtapa2() {
    const root = document.getElementById('config-module-root');
    if (!root || root.dataset.cfgE2Bound) return;
    root.dataset.cfgE2Bound = '1';

    let draftNegLogo = obtenerConfigSistemaCfg().negocio.logo || '';
    let draftUsrAvatar = obtenerConfigSistemaCfg().usuario.avatar || '';

    const leerImgBase64 = (inputId, onReady) => {
        document.getElementById(inputId)?.addEventListener('change', (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const r = new FileReader();
            r.onload = (ev) => onReady(ev.target.result);
            r.readAsDataURL(f);
            e.target.value = '';
        });
    };

    leerImgBase64('cfg-file-neg-logo', (dataUrl) => {
        draftNegLogo = dataUrl;
        const box = document.getElementById('cfg-neg-logo-prev');
        if (box) box.innerHTML = `<img src="${dataUrl}" alt="Logo">`;
    });
    document.getElementById('btn-cfg-del-neg-logo')?.addEventListener('click', () => {
        draftNegLogo = '';
        const box = document.getElementById('cfg-neg-logo-prev');
        if (box) box.textContent = '🏪';
    });

    leerImgBase64('cfg-file-usr-avatar', (dataUrl) => {
        draftUsrAvatar = dataUrl;
        const box = document.getElementById('cfg-usr-avatar-prev');
        if (box) box.innerHTML = `<img src="${dataUrl}" alt="Avatar">`;
    });
    document.getElementById('btn-cfg-del-usr-avatar')?.addEventListener('click', () => {
        draftUsrAvatar = '';
        const nom = document.getElementById('cfg-usr-nombre')?.value || 'AD';
        const ini = nom.trim().split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
        const box = document.getElementById('cfg-usr-avatar-prev');
        if (box) box.textContent = ini || 'AD';
    });

    document.getElementById('form-cfg-negocio')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const cfg = obtenerConfigSistemaCfg();
        cfg.negocio = {
            logo: draftNegLogo,
            nombre: (document.getElementById('cfg-neg-nombre')?.value || 'Mi Comercio').trim(),
            eslogan: (document.getElementById('cfg-neg-eslogan')?.value || '').trim(),
            whatsappVentas: (document.getElementById('cfg-neg-wa')?.value || '').trim(),
            telefono: (document.getElementById('cfg-neg-tel')?.value || '').trim(),
            direccion: (document.getElementById('cfg-neg-dir')?.value || '').trim(),
            idFiscal: (document.getElementById('cfg-neg-fiscal')?.value || '').trim(),
            sitioWeb: (document.getElementById('cfg-neg-web')?.value || '').trim(),
            firmaPie: (document.getElementById('cfg-neg-firma')?.value || '').trim(),
            descripcion: (document.getElementById('cfg-neg-desc')?.value || '').trim()
        };
        guardarConfigSistemaCfg(cfg);
        actualizarDiagnosticoBovedaCfg();
        actualizarVistaPreviaTicketStudioCfg();
        alert('✅ Perfil del Negocio guardado y sincronizado con el ecosistema.');
    });

    document.getElementById('form-cfg-usuario')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const cfg = obtenerConfigSistemaCfg();
        cfg.usuario = {
            avatar: draftUsrAvatar,
            nombre: (document.getElementById('cfg-usr-nombre')?.value || 'Administrador').trim(),
            rol: (document.getElementById('cfg-usr-rol')?.value || 'Administrador').trim(),
            email: (document.getElementById('cfg-usr-email')?.value || '').trim(),
            telefono: (document.getElementById('cfg-usr-tel')?.value || '').trim(),
            bio: (document.getElementById('cfg-usr-bio')?.value || '').trim()
        };
        guardarConfigSistemaCfg(cfg);
        alert('✅ Perfil del Usuario actualizado.');
    });

    document.getElementById('btn-cfg-guardar-plantilla')?.addEventListener('click', () => {
        const cfg = obtenerConfigSistemaCfg();
        cfg.plantillaProveedor = (document.getElementById('cfg-inp-plantilla-prov')?.value || '').trim();
        guardarConfigSistemaCfg(cfg);
        alert('✅ Plantilla de pedido a proveedores guardada.');
    });

    const actualizarPreviewMon = () => {
        const loc = document.getElementById('cfg-mon-locale')?.value || 'es-AR';
        const dec = !!document.getElementById('cfg-mon-decimales')?.checked;
        const el = document.getElementById('cfg-mon-preview-val');
        if (el) el.textContent = formatearEjemploMonedaCfg(loc, dec);
    };
    document.getElementById('cfg-mon-locale')?.addEventListener('change', actualizarPreviewMon);
    document.getElementById('cfg-mon-decimales')?.addEventListener('change', actualizarPreviewMon);

    document.getElementById('cfg-dol-api-opt')?.addEventListener('change', (e) => {
        const bar = document.getElementById('cfg-dol-live-bar');
        if (bar) bar.style.display = e.target.checked ? 'flex' : 'none';
    });

    document.getElementById('btn-cfg-fetch-dolar')?.addEventListener('click', async () => {
        const btn = document.getElementById('btn-cfg-fetch-dolar');
        const tipo = document.getElementById('cfg-dol-api-tipo')?.value || 'blue';
        if (btn) { btn.disabled = true; btn.textContent = '⏳ Consultando…'; }
        try {
            const val = await consultarDolarEnVivoCfg(tipo);
            const inp = document.getElementById('cfg-dol-valor');
            if (inp) inp.value = val;

            const cfg = obtenerConfigSistemaCfg();
            cfg.dolar.valorManual = val;
            cfg.dolar.tipoApi = tipo;
            cfg.dolar.ultimaActualizacion = new Date().toISOString();
            guardarConfigSistemaCfg(cfg);

            alert(`✅ Cotización Dólar ${tipo === 'oficial' ? 'Oficial' : 'Blue'} actualizada y sincronizada con Finanzas: $${val.toLocaleString('es-AR')}.`);
        } catch (err) {
            alert(`⚠️ No se pudo consultar la cotización online (${err.message}). Puedes ingresarla manualmente.`);
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = '↻ Consultar ahora'; }
        }
    });

    document.getElementById('btn-cfg-guardar-moneda')?.addEventListener('click', () => {
        const cfg = obtenerConfigSistemaCfg();
        cfg.moneda = {
            locale: document.getElementById('cfg-mon-locale')?.value || 'es-AR',
            mostrarDecimales: !!document.getElementById('cfg-mon-decimales')?.checked,
            zonaHoraria: document.getElementById('cfg-mon-tz')?.value || 'America/Argentina/Buenos_Aires'
        };
        cfg.dolar = {
            valorManual: Math.max(0, parseFloat(document.getElementById('cfg-dol-valor')?.value) || 0),
            usarApiEnVivo: !!document.getElementById('cfg-dol-api-opt')?.checked,
            tipoApi: document.getElementById('cfg-dol-api-tipo')?.value || 'blue',
            ultimaActualizacion: new Date().toISOString(),
            margenCmvPct: Math.max(0, Math.min(200, parseFloat(document.getElementById('cfg-cmv-margen')?.value) || 0))
        };
        guardarConfigSistemaCfg(cfg);
        alert('✅ Configuración de Moneda, Dólar y Margen CMV guardada.');
    });

    document.getElementById('cfg-chk-dark-mode')?.addEventListener('change', (e) => {
        const cfg = obtenerConfigSistemaCfg();
        cfg.modoOscuro = e.target.checked;
        guardarConfigSistemaCfg(cfg);
    });

    document.getElementById('cfg-chk-mod-especiales')?.addEventListener('change', (e) => {
        const activo = e.target.checked;
        let peCfg = window.CatAlogoPedidosEspeciales?.obtenerConfig?.() || {};
        peCfg.habilitado = activo;
        localStorage.setItem('cat_alogo_especiales_cfg_v1', JSON.stringify(peCfg));
        window.dispatchEvent(new CustomEvent('cat-alogo:especiales-cfg-actualizado', { detail: peCfg }));
    });
    
}

function enlazarEventosConfiguracionEtapa3() {
    const root = document.getElementById('config-module-root');
    if (!root || root.dataset.cfgE3Bound) return;
    root.dataset.cfgE3Bound = '1';

    document.getElementById('btn-cfg-ir-catweb-nube')?.addEventListener('click', () => {
        document.querySelector('.nav-link[data-vista="cat-web"]')?.click();
    });
    document.getElementById('btn-cfg-nube-bak-now')?.addEventListener('click', () => {
        generarYDescargarRespaldoCfg('full');
    });

    document.getElementById('cfg-stage3-mant-anchor')?.addEventListener('click', async (e) => {
        if (e.target.closest('#btn-cfg-optimizar-webp')) {
            ejecutarOptimizacionMasivaWebpCfg();
            return;
        }

        if (e.target.closest('#btn-cfg-guardar-pin')) {
            const p1 = (document.getElementById('cfg-inp-pin-1')?.value || '').trim();
            const p2 = (document.getElementById('cfg-inp-pin-2')?.value || '').trim();
            const pro = obtenerConfigProCfg();

            if (!p1 && pro.seguridadPin.activo) {
                pro.seguridadPin.protegerAnulacionPos = !!document.getElementById('cfg-chk-pin-pos')?.checked;
                guardarConfigProCfg(pro);
                alert('✅ Preferencias de PIN actualizadas.');
                return;
            }
            if (!/^\d{4,6}$/.test(p1)) {
                alert('🔐 El PIN debe tener entre 4 y 6 números.');
                return;
            }
            if (p1 !== p2) {
                alert('🔐 Los PIN ingresados no coinciden.');
                return;
            }

            pro.seguridadPin = {
                activo: true,
                pinHash: await calcularSha256HexCfg(`pin:${p1}`),
                protegerAnulacionPos: !!document.getElementById('cfg-chk-pin-pos')?.checked
            };
            guardarConfigProCfg(pro);
            renderizarEtapa3MantCfg();
            alert('✅ PIN de Administrador activado.');
            return;
        }

        if (e.target.closest('#btn-cfg-desactivar-pin')) {
            const ok = await verificarPinAdminSistemaCfg('desactivar el PIN de seguridad');
            if (!ok) return;
            const pro = obtenerConfigProCfg();
            pro.seguridadPin = { activo: false, pinHash: '', protegerAnulacionPos: false };
            guardarConfigProCfg(pro);
            renderizarEtapa3MantCfg();
            alert('🔓 PIN de Administrador desactivado.');
        }
    });
}

// Aplicar Modo Oscuro y Perfil de Usuario automáticamente al cargar el Dashboard
document.addEventListener('DOMContentLoaded', () => {
    const cfg = obtenerConfigSistemaCfg();
    aplicarTemaGlobalCfg(cfg.modoOscuro);
    sincronizarPerfilConDashboardYEcosistemaCfg(cfg);
});

/* ==========================================================================
   EDITOR PRO: PLANTILLA DE PEDIDO A PROVEEDORES (WHATSAPP + VISTA PREVIA)
   ========================================================================== */
(function () {
    const KEY_PROV_TPL_OPTS = 'cat_alogo_plantilla_prov_opts_v1';

    const DEFAULT_PLANTILLA =
        'Hola {PROVEEDOR}, te paso nuestro pedido para reponer stock:\n\n{PRODUCTOS}\n\n¿Me confirmas disponibilidad y total? ¡Gracias!';

    const DEFAULT_OPTS = {
        estiloLista: 'num',       // 'num' | 'bullet' | 'dash'
        mostrarSku: true,
        negritaItems: true,
        mostrarSubtotal: false
    };

    const PRESETS_PROV = {
        directo: 'Hola *{PROVEEDOR}* 👋\nTe paso nuestro pedido:\n\n{PRODUCTOS}\n\n¡Muchas gracias! Quedo a la espera de confirmación.',
        formal: 'Estimados *{PROVEEDOR}*,\nSolicitamos cotización y reposición desde *{COMERCIO}* ({FECHA}):\n\n{PRODUCTOS}\n\n{NOTA}\nQuedamos atentos a su confirmación y total. Saludos cordiales.',
        detallado: '📦 *ORDEN DE REPOSICIÓN — {COMERCIO}*\n📅 {FECHA} • {HORA}\nProveedor: *{PROVEEDOR}*\n━━━━━━━━━━\n{PRODUCTOS}\n━━━━━━━━━━\nÍtems: *{CANTIDAD_ITEMS}* | Est.: *{TOTAL_ESTIMADO}*\n{NOTA}\n\nPor favor confirmame disponibilidad. ¡Gracias!'
    };

    function leerOptsProvTpl() {
        try {
            const raw = JSON.parse(localStorage.getItem(KEY_PROV_TPL_OPTS) || 'null');
            return raw ? { ...DEFAULT_OPTS, ...raw } : { ...DEFAULT_OPTS };
        } catch {
            return { ...DEFAULT_OPTS };
        }
    }

    function guardarOptsProvTpl(opts) {
        localStorage.setItem(KEY_PROV_TPL_OPTS, JSON.stringify(opts));
    }

    function insertarFormatoEnTextarea(ta, antes, despues = '', placeholder = 'texto') {
        if (!ta) return;
        const start = ta.selectionStart ?? ta.value.length;
        const end = ta.selectionEnd ?? ta.value.length;
        const sel = ta.value.slice(start, end);
        const contenido = sel || placeholder;
        const reemplazo = `${antes}${contenido}${despues}`;
        ta.value = ta.value.slice(0, start) + reemplazo + ta.value.slice(end);
        ta.focus();
        if (sel) {
            ta.setSelectionRange(start + reemplazo.length, start + reemplazo.length);
        } else {
            ta.setSelectionRange(start + antes.length, start + antes.length + contenido.length);
        }
        ta.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function insertarTextoEnCursor(ta, texto) {
        if (!ta) return;
        const start = ta.selectionStart ?? ta.value.length;
        const end = ta.selectionEnd ?? ta.value.length;
        ta.value = ta.value.slice(0, start) + texto + ta.value.slice(end);
        const pos = start + texto.length;
        ta.focus();
        ta.setSelectionRange(pos, pos);
        ta.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function formatearWhatsAppPreviewHtml(texto) {
        let html = escaparHtmlCfg(texto);
        html = html.replace(/```([^`]+)```/g, '<code class="cfg-wa-mono">$1</code>');
        html = html.replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>');
        html = html.replace(/_([^_\n]+)_/g, '<em>$1</em>');
        html = html.replace(/~([^~\n]+)~/g, '<del>$1</del>');
        html = html.replace(/^&gt; (.+)$/gm, '<span class="cfg-wa-quote">$1</span>');
        return html;
    }

    function actualizarVistaPreviaPlantillaProv() {
        const ta = document.getElementById('cfg-inp-plantilla-prov');
        const box = document.getElementById('cfg-prov-wa-preview');
        if (!ta || !box) return;

        const cfg = obtenerConfigSistemaCfg();
        const opts = {
            estiloLista: document.getElementById('cfg-ptpl-estilo')?.value || 'num',
            mostrarSku: !!document.getElementById('cfg-ptpl-sku')?.checked,
            negritaItems: !!document.getElementById('cfg-ptpl-bold')?.checked,
            mostrarSubtotal: !!document.getElementById('cfg-ptpl-sub')?.checked
        };

        const demoItems = [
            { nombre: 'Tostada de arroz', sku: 'PRD-8097', cant: '12 u.', sub: '$84.000' },
            { nombre: 'Harina de Lino', sku: 'PRD-5398', cant: '5 kg', sub: '$22.500' }
        ];

        const prodBloque = demoItems.map((it, idx) => {
            const pref = opts.estiloLista === 'bullet' ? '• ' : (opts.estiloLista === 'dash' ? '- ' : `${idx + 1}. `);
            const nom = opts.negritaItems ? `*${it.nombre}*` : it.nombre;
            const cant = opts.negritaItems ? `*${it.cant}*` : it.cant;
            const sku = opts.mostrarSku ? ` (SKU: ${it.sku})` : '';
            const sub = opts.mostrarSubtotal ? ` [${it.sub}]` : '';
            return `${pref}${nom}${sku} — ${cant}${sub}`;
        }).join('\n');

        const ahora = new Date();
        const mapa = {
            PROVEEDOR: 'Mayorista Central Prueba',
            PRODUCTOS: prodBloque,
            COMERCIO: cfg.negocio?.nombre || 'Mi Comercio',
            FECHA: ahora.toLocaleDateString('es-AR'),
            HORA: ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }),
            CANTIDAD_ITEMS: '2',
            TOTAL_ESTIMADO: '$106.500 ARS',
            NOTA: '📝 Nota: Entregar por la mañana'
        };

        const textoFinal = (ta.value || '').replace(
            /[\{\[](PROVEEDOR|PRODUCTOS|COMERCIO|FECHA|HORA|CANTIDAD_ITEMS|TOTAL_ESTIMADO|NOTA)[\}\]]/gi,
            (_, k) => mapa[k.toUpperCase()] ?? ''
        );

        const horaTxt = ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
        box.innerHTML = `${formatearWhatsAppPreviewHtml(textoFinal.trim() || 'Escribe tu mensaje arriba...')}<span class="cfg-ptpl-wa-time">${horaTxt} ✓✓</span>`;
    }

    function mejorarTarjetaPlantillaProveedores() {
        const ta = document.getElementById('cfg-inp-plantilla-prov');
        if (!ta || ta.dataset.proEditorReady) return;
        const card = ta.closest('.cfg-card');
        if (!card) return;

        ta.dataset.proEditorReady = '1';
        ta.rows = 6;

        const opts = leerOptsProvTpl();

        const oldHint = card.querySelector('.cfg-vars-hint');
        if (oldHint) oldHint.remove();

        const toolbar = document.createElement('div');
        toolbar.className = 'cfg-ptpl-toolbar';
        toolbar.innerHTML = `
            <div class="cfg-ptpl-row">
                <div class="cfg-ptpl-fmt-group" title="Formato nativo de WhatsApp">
                    <button type="button" class="cfg-ptpl-btn" data-fmt="bold" title="Negrita (*texto*)"><strong>B</strong></button>
                    <button type="button" class="cfg-ptpl-btn" data-fmt="italic" title="Cursiva (_texto_)"><em>I</em></button>
                    <button type="button" class="cfg-ptpl-btn" data-fmt="strike" title="Tachado (~texto~)"><del>S</del></button>
                    <button type="button" class="cfg-ptpl-btn" data-fmt="mono" title="Monoespaciado"><code>&lt;/&gt;</code></button>
                    <button type="button" class="cfg-ptpl-btn" data-fmt="quote" title="Bloque de cita">❝</button>
                    <button type="button" class="cfg-ptpl-btn" data-fmt="sep" title="Insertar línea separadora">―</button>
                </div>

                <div class="cfg-ptpl-emoji-group" title="Insertar emoji rápido">
                    <button type="button" class="cfg-ptpl-btn" data-emoji="📦">📦</button>
                    <button type="button" class="cfg-ptpl-btn" data-emoji="🛒">🛒</button>
                    <button type="button" class="cfg-ptpl-btn" data-emoji="📅">📅</button>
                    <button type="button" class="cfg-ptpl-btn" data-emoji="🚚">🚚</button>
                    <button type="button" class="cfg-ptpl-btn" data-emoji="✅">✅</button>
                    <button type="button" class="cfg-ptpl-btn" data-emoji="🙏">🙏</button>
                </div>

                <div class="cfg-ptpl-presets">
                    <button type="button" class="cfg-ptpl-preset" data-preset="directo">Directo</button>
                    <button type="button" class="cfg-ptpl-preset" data-preset="formal">Formal</button>
                    <button type="button" class="cfg-ptpl-preset" data-preset="detallado">Detallado</button>
                    <button type="button" class="cfg-ptpl-preset is-reset" data-preset="reset" title="Restablecer plantilla por defecto">↺ Restablecer</button>
                </div>
            </div>

            <div class="cfg-ptpl-vars-row">
                <span>Insertar variable:</span>
                <button type="button" class="cfg-ptpl-var" data-var="{PROVEEDOR}">{PROVEEDOR}</button>
                <button type="button" class="cfg-ptpl-var" data-var="{PRODUCTOS}">{PRODUCTOS}</button>
                <button type="button" class="cfg-ptpl-var" data-var="{COMERCIO}">{COMERCIO}</button>
                <button type="button" class="cfg-ptpl-var" data-var="{FECHA}">{FECHA}</button>
                <button type="button" class="cfg-ptpl-var" data-var="{HORA}">{HORA}</button>
                <button type="button" class="cfg-ptpl-var" data-var="{CANTIDAD_ITEMS}">{CANTIDAD_ITEMS}</button>
                <button type="button" class="cfg-ptpl-var" data-var="{TOTAL_ESTIMADO}">{TOTAL_ESTIMADO}</button>
                <button type="button" class="cfg-ptpl-var" data-var="{NOTA}">{NOTA}</button>
            </div>
        `;
        ta.parentNode.insertBefore(toolbar, ta);

        const extras = document.createElement('div');
        extras.className = 'cfg-ptpl-extras';
        extras.innerHTML = `
            <div class="cfg-ptpl-opts-bar">
                <label class="cfg-ptpl-opt">
                    <span>Lista {PRODUCTOS}:</span>
                    <select id="cfg-ptpl-estilo" class="cfg-input" style="width:auto; padding:0.2rem 0.45rem; font-size:0.73rem;">
                        <option value="num" ${opts.estiloLista === 'num' ? 'selected' : ''}>1. Numerada</option>
                        <option value="bullet" ${opts.estiloLista === 'bullet' ? 'selected' : ''}>• Viñetas</option>
                        <option value="dash" ${opts.estiloLista === 'dash' ? 'selected' : ''}>- Guiones</option>
                    </select>
                </label>
                <label class="cfg-ptpl-opt"><input type="checkbox" id="cfg-ptpl-sku" ${opts.mostrarSku ? 'checked' : ''}> Incluir SKU</label>
                <label class="cfg-ptpl-opt"><input type="checkbox" id="cfg-ptpl-bold" ${opts.negritaItems ? 'checked' : ''}> Negrita en ítems</label>
                <label class="cfg-ptpl-opt"><input type="checkbox" id="cfg-ptpl-sub" ${opts.mostrarSubtotal ? 'checked' : ''}> Mostrar subtotal</label>
            </div>

            <div class="cfg-ptpl-preview-wrap">
                <span class="cfg-ptpl-prev-lbl">💬 Vista previa en vivo (así llegará por WhatsApp)</span>
                <div class="cfg-ptpl-wa-stage">
                    <div class="cfg-ptpl-wa-bubble" id="cfg-prov-wa-preview"></div>
                </div>
            </div>
        `;
        ta.parentNode.insertBefore(extras, ta.nextSibling);

        toolbar.addEventListener('click', (e) => {
            const btnFmt = e.target.closest('[data-fmt]');
            if (btnFmt) {
                const f = btnFmt.getAttribute('data-fmt');
                if (f === 'bold') insertarFormatoEnTextarea(ta, '*', '*', 'negrita');
                else if (f === 'italic') insertarFormatoEnTextarea(ta, '_', '_', 'cursiva');
                else if (f === 'strike') insertarFormatoEnTextarea(ta, '~', '~', 'tachado');
                else if (f === 'mono') insertarFormatoEnTextarea(ta, '```', '```', 'codigo');
                else if (f === 'quote') insertarFormatoEnTextarea(ta, '> ', '', 'texto citado');
                else if (f === 'sep') insertarTextoEnCursor(ta, '\n━━━━━━━━━━\n');
                return;
            }
            const btnEmoji = e.target.closest('[data-emoji]');
            if (btnEmoji) {
                insertarTextoEnCursor(ta, btnEmoji.getAttribute('data-emoji'));
                return;
            }
            const btnVar = e.target.closest('[data-var]');
            if (btnVar) {
                insertarTextoEnCursor(ta, btnVar.getAttribute('data-var'));
                return;
            }
            const btnPreset = e.target.closest('[data-preset]');
            if (btnPreset) {
                const key = btnPreset.getAttribute('data-preset');
                if (key === 'reset') {
                    ta.value = DEFAULT_PLANTILLA;
                    document.getElementById('cfg-ptpl-estilo').value = DEFAULT_OPTS.estiloLista;
                    document.getElementById('cfg-ptpl-sku').checked = DEFAULT_OPTS.mostrarSku;
                    document.getElementById('cfg-ptpl-bold').checked = DEFAULT_OPTS.negritaItems;
                    document.getElementById('cfg-ptpl-sub').checked = DEFAULT_OPTS.mostrarSubtotal;
                    ta.dispatchEvent(new Event('input', { bubbles: true }));
                } else if (PRESETS_PROV[key]) {
                    ta.value = PRESETS_PROV[key];
                    ta.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }
        });

        ta.addEventListener('input', actualizarVistaPreviaPlantillaProv);
        extras.addEventListener('change', actualizarVistaPreviaPlantillaProv);

        const btnSave = document.getElementById('btn-cfg-guardar-plantilla');
        if (btnSave && !btnSave.dataset.optsBound) {
            btnSave.addEventListener('click', () => {
                guardarOptsProvTpl({
                    estiloLista: document.getElementById('cfg-ptpl-estilo')?.value || 'num',
                    mostrarSku: !!document.getElementById('cfg-ptpl-sku')?.checked,
                    negritaItems: !!document.getElementById('cfg-ptpl-bold')?.checked,
                    mostrarSubtotal: !!document.getElementById('cfg-ptpl-sub')?.checked
                });
            });
            btnSave.dataset.optsBound = '1';
        }

        actualizarVistaPreviaPlantillaProv();
    }

    // Enganchar a ambos puntos de entrada de Ajustes para garantizar el montaje
    if (typeof window.renderizarEtapa2NegocioCfg === 'function' && !window.renderizarEtapa2NegocioCfg._conEditorProv) {
        const _renderE2Orig = window.renderizarEtapa2NegocioCfg;
        window.renderizarEtapa2NegocioCfg = function (...args) {
            const res = _renderE2Orig.apply(this, args);
            mejorarTarjetaPlantillaProveedores();
            return res;
        };
        window.renderizarEtapa2NegocioCfg._conEditorProv = true;
    }

    if (typeof window.inicializarConfiguracion === 'function' && !window.inicializarConfiguracion._conEditorProv) {
        const _initCfgOrig = window.inicializarConfiguracion;
        window.inicializarConfiguracion = function (...args) {
            const res = _initCfgOrig.apply(this, args);
            mejorarTarjetaPlantillaProveedores();
            return res;
        };
        window.inicializarConfiguracion._conEditorProv = true;
    }

    if (document.getElementById('cfg-inp-plantilla-prov')) {
        mejorarTarjetaPlantillaProveedores();
    }
})();

/* ==========================================================================
   CENTRO DE AYUDA INTERACTIVO MULTIPÁGINA (8 SECCIONES + BUSCADOR + ATAJOS
   + BOTÓN RESALTADO + ACCESO OPCIONAL EN MENÚ LATERAL)
   ========================================================================== */
(function () {
    const STYLE_ID = 'cat-guia-pro-styles';
    const SIDEBAR_ITEM_ID = 'sidebar-btn-guia-app';
    const TOGGLE_BTN_ID = 'btn-cfg-toggle-guia-sidebar';

    const PAGINAS_GUIA = [
        {
            id: 'inicio',
            icono: '🏁',
            corto: 'Inicio',
            titulo: 'Primeros Pasos y Bóveda Local',
            subtitulo: 'Cómo funciona el ecosistema Cat-Alogo (PC, App Android y Tienda Web).',
            tarjetas: [
                {
                    tipo: 'blue',
                    icono: '🔒',
                    titulo: 'Privacidad y Velocidad (Bóveda Local)',
                    cuerpo: 'Tus productos, ventas, clientes e imágenes se guardan en la memoria local de tu equipo para que el POS y el Inventario respondan al instante, incluso si se corta internet.'
                },
                {
                    tipo: 'amber',
                    icono: '☁️',
                    titulo: 'Ecosistema Sincronizado (App ↔ PC ↔ Web)',
                    cuerpo: 'Con tu sesión activa, tus cambios se espejan en tiempo real con la App Android y Cat-Web. Revisá siempre el semáforo superior: <strong>🟢 Sincronizado</strong> (al día), <strong>🟡 Pendiente</strong> (subiendo cambios) o <strong>🔴 Sin conexión</strong>.'
                },
                {
                    tipo: 'green',
                    icono: '🚀',
                    titulo: 'Checklist de arranque en 3 minutos',
                    lista: [
                        '<strong>1. Perfil y Cobros:</strong> cargá el nombre de tu local, WhatsApp y tu Alias/CBU en <em>Ajustes → Negocio y Pagos</em>.',
                        '<strong>2. Catálogo:</strong> creá tus primeros productos en <em>Inventario</em> o importá tu planilla Excel/CSV.',
                        '<strong>3. Primera venta:</strong> entrá a <em>Punto de Venta</em>, abrí tu turno de caja con el fondo inicial y ya podés cobrar.'
                    ]
                },
                {
                    tipo: 'red',
                    icono: '⚠️',
                    titulo: 'Regla de Navegador y Cierre de Sesión',
                    cuerpo: 'Al cerrar sesión el sistema sube tus configuraciones a la nube y limpia este navegador por seguridad. Evitá activar en Chrome/Edge la opción <em>"Borrar datos al cerrar"</em> y abrí siempre Cat-Alogo desde la misma dirección web.'
                }
            ]
        },
        {
            id: 'inventario',
            icono: '📦',
            corto: 'Inventario',
            titulo: 'Inventario Inteligente y Variantes',
            subtitulo: 'Carga rápida, precios sin desfasajes, balanza y edición de fotos con IA.',
            tarjetas: [
                {
                    tipo: 'blue',
                    icono: '🧩',
                    titulo: 'Variantes vs. Balanza (Peso / Granel)',
                    cuerpo: 'Usá <strong>Peso / Granel</strong> para artículos sueltos (ej. harina por Kg) y <strong>Variantes / Talles</strong> para colores, tamaños o sabores. Si vendés variantes por peso (ej. <em>Semillas: Blanco, Negro, Integral</em>), elegí <strong>Variantes</strong> y seleccioná <strong>Kilogramo (Kg)</strong> o <strong>Gramo (g)</strong> en Unidad de Medida para cobrar decimales exactos como <code>0.150 kg</code>.'
                },
                {
                    tipo: 'green',
                    icono: '☰',
                    titulo: 'Tabla Rápida vs. Vista Tarjetas',
                    lista: [
                        '<strong>☰ Tabla Rápida:</strong> ideal para actualizar costos, precios y stock de productos simples presionando <kbd>Enter</kbd>. Los productos con variantes se protegen mostrando su rango real (<code>🧩</code>).',
                        '<strong>▦ Tarjetas:</strong> usala para editar precio, oferta, foto y stock individual de cada variante haciendo clic sobre su precio.'
                    ]
                },
                {
                    tipo: 'amber',
                    icono: '📌',
                    titulo: 'Anclar, Duplicar y Calculadora de Costos',
                    lista: [
                        '<strong>📌 Anclar:</strong> fijá tus productos más vendidos arriba de todo en Inventario y POS.',
                        '<strong>📋 Duplicar:</strong> cloná una ficha en 1 clic para cargar otro sabor o presentación similar.',
                        '<strong>🧮 Calc. Costos:</strong> calculá tu precio final cubriendo gastos fijos, comisiones (MP/tarjetas) e IVA, o editá el precio final para ver tu margen real (cálculo inverso).'
                    ]
                },
                {
                    tipo: 'blue',
                    icono: '🎁',
                    titulo: 'Combo / Pack (Vincula SKUs y Descuenta Stock Automático)',
                    cuerpo: 'Elegí <strong>🎁 Combo / Pack</strong> al crear un producto para agrupar 2 o más artículos (o variantes/talles, incluso en cantidades decimales como <code>0.5 kg</code>). El sistema calcula solo cuántos packs son <strong>armables</strong>, el <strong>costo sumado</strong>, el precio por separado y el <strong>ahorro del cliente</strong>. Usá <strong>Sugerir -10%</strong> para fijar precio rápido y <strong>Copiar a descripción</strong> para listar el contenido; al venderse en POS o Cat-Web descuenta el stock de cada componente automáticamente.'
                },
                {
                    tipo: 'green',
                    icono: '🔖',
                    titulo: 'Crea Etiquetas (Códigos de Barras y Precios)',
                    cuerpo: 'Desde el botón <strong>🔖 Crea Etiquetas</strong> en la barra superior de Inventario generá e imprimí etiquetas listas para góndola o productos con nombre, código de barras/SKU y precio actualizado.'
                },
                {
                    tipo: 'blue',
                    icono: '🪄',
                    titulo: 'Fotos sin Fondo (IA Local), Pegado Rápido y Optimización',
                    cuerpo: 'Al crear o editar un producto podés pegar imágenes directo con <kbd>Ctrl</kbd> + <kbd>V</kbd> desde el portapapeles y usar <strong>🪄</strong> para quitar el fondo localmente. Si cargaste muchas fotos nuevas, pasá por <em>Ajustes → Nube &amp; Sincronización</em> y tocá <strong>⚡ Optimizar Fotos</strong> para mantener tu catálogo ultra liviano.'
                }
            ]
        },
        {
            id: 'pos',
            icono: '💳',
            corto: 'POS',
            titulo: 'Punto de Venta (POS) y Cobros',
            subtitulo: 'Cobro ágil de mostrador, pagos divididos, fiado y devoluciones.',
            tarjetas: [
                {
                    tipo: 'blue',
                    icono: '🔀',
                    titulo: 'Cobro Mixto (2 Medios) y Recargos Automáticos',
                    cuerpo: 'Activá <strong>+ Dividir cobro en 2 medios</strong> para cobrar una parte en Efectivo y el resto con Tarjeta o Transferencia. Podés activar o pausar los recargos/descuentos automáticos del medio elegido desde la casilla inferior antes de confirmar.'
                },
                {
                    tipo: 'green',
                    icono: '🏷️',
                    titulo: 'Precio Mayorista Inteligente (Tickets Mixtos)',
                    cuerpo: 'Si un producto tiene <strong>Precio Mayorista</strong>, el POS muestra la pastilla <strong>Min. / May.</strong> en su renglón para mezclar artículos mayoristas y minoristas en el mismo ticket. Cargando un <strong>Mín. Mayorista</strong> (incluso combinando variantes) o asignando un cliente con perfil <strong>🏢 Mayorista</strong>, la tarifa se activa sola y siempre respeta el mejor precio frente a ofertas.'
                },
                {
                    tipo: 'green',
                    icono: '📒',
                    titulo: 'Ventas a Crédito / Cuenta Corriente (Fiado)',
                    cuerpo: 'Seleccioná un cliente en la parte superior del ticket para ver su deuda actual y cupo disponible. Al elegir <strong>Cuenta Corriente</strong> (total o parcial), el saldo se suma automáticamente a su ficha en <em>Clientes</em>.'
                },
                {
                    tipo: 'amber',
                    icono: '⏸️',
                    titulo: 'Pausar Ticket (Ventas en Espera)',
                    cuerpo: 'Si un cliente se olvidó algo y hay fila en el mostrador, presioná <strong>Pausar Ticket</strong> con una referencia breve. Podés cobrar a otros clientes y retomarlo después desde <strong>Tickets en Espera</strong> sin perder los ítems.'
                },
                {
                    tipo: 'blue',
                    icono: '🔍',
                    titulo: 'Ficha de Producto (Modo Mostrador)',
                    cuerpo: 'Tocá el botón <strong>Ver</strong> (o la foto/nombre de un producto en el POS) para abrir su ficha completa con galería y <strong>zoom interactivo</strong>, selector visual de variantes, <strong>simulador de precios por Medio de Pago</strong> y envío rápido por WhatsApp. Podés recorrer artículos con <kbd>←</kbd> / <kbd>→</kbd>, y el bloque <strong>🔒 Info Interna</strong> (costos y margen) queda oculto por defecto respetando permisos de <em>Modo Equipo</em>.'
                },
                {
                    tipo: 'red',
                    icono: '🧾',
                    titulo: 'Reimpresión, WhatsApp y Anulación Segura',
                    cuerpo: 'Presioná <kbd>F6</kbd> para auditar todos los tickets en formato térmico (80 mm / 58 mm), reenviarlos por WhatsApp (con tu Alias incluido) o <strong>Anular Venta</strong>: el sistema devuelve automáticamente el stock exacto (incluso por variante) y revierte el fiado.'
                }
            ]
        },
        {
            id: 'caja',
            icono: '🔐',
            corto: 'Caja',
            titulo: 'Arqueo, Retiros y Cierres (Corte X / Z)',
            subtitulo: 'Control de efectivo físico en gaveta sin descuadres.',
            tarjetas: [
                {
                    tipo: 'blue',
                    icono: '💵',
                    titulo: 'Retiros y Gastos de Gaveta (F8)',
                    cuerpo: 'Cada vez que saques plata de la caja (para pagar a un proveedor, comprar insumos o guardar en caja fuerte), registralo con <kbd>F8</kbd>. Así el efectivo teórico de tu arqueo siempre coincide con el dinero real.'
                },
                {
                    tipo: 'green',
                    icono: '🙈',
                    titulo: 'Arqueo de Caja y Modo Ciego (F9)',
                    cuerpo: 'Con <kbd>F9</kbd> abrís el contador rápido de billetes y monedas. Activando <strong>Modo Ciego</strong>, el cajero cuenta el dinero sin ver el saldo teórico hasta guardar, evitando sesgos en el control.'
                },
                {
                    tipo: 'amber',
                    icono: '📊',
                    titulo: 'Diferencia entre Corte X y Corte Z',
                    lista: [
                        '<strong>Corte X (Parcial):</strong> consulta ventas, medios de pago, top productos y efectivo estimado en cualquier momento <em>sin cerrar la caja</em>.',
                        '<strong>Corte Z (Cierre Definitivo):</strong> cierra el turno en PC y App Móvil, descarga el comprobante 80 mm y dispara el auto-respaldo <code>.catbak</code>.'
                    ]
                },
                {
                    tipo: 'blue',
                    icono: '🔒',
                    titulo: 'Radar Cat-Web con Caja Abierta y Anti-Doble Cobro',
                    cuerpo: 'Los pedidos de Cat-Web siguen entrando aunque la caja esté cerrada, pero para <strong>confirmar, facturar o despachar</strong> desde el Radar necesitás tener un turno abierto en el POS. Si trabajás con PC y App Android a la vez, el escudo atómico bloquea automáticamente el doble cobro del mismo pedido.'
                },
                {
                    tipo: 'red',
                    icono: '⚠️',
                    titulo: 'Alerta de Capacidad de Gaveta',
                    cuerpo: 'Dentro del Corte X podés fijar un límite máximo de efectivo en caja (ej. $75.000). Cuando lo superás, el sistema te avisa y te sugiere un <strong>Retiro de Custodia</strong> en 1 clic.'
                }
            ]
        },
        {
            id: 'stock',
            icono: '🚚',
            corto: 'Stock',
            titulo: 'Control de Stock y Proveedores',
            subtitulo: 'Alertas de faltantes, pedidos por WhatsApp y recepción de facturas.',
            tarjetas: [
                {
                    tipo: 'blue',
                    icono: '🚦',
                    titulo: 'Semáforo de Stock Crítico y Umbrales',
                    cuerpo: 'Definí un <strong>Umbral Global</strong> en Control de Stock (ej. 5 unidades) o un mínimo propio dentro de cada producto. En artículos con variantes, el sistema alerta aunque solo una variante esté agotada o bajo mínimo.'
                },
                {
                    tipo: 'green',
                    icono: '📲',
                    titulo: 'Pedidos a Proveedores en 1 Clic',
                    cuerpo: 'Cargá tus proveedores en <strong>Agenda y Productos</strong> y asignales sus artículos. Luego usá <strong>Solicitar Stock</strong> o <strong>Auto-Orden</strong> para armar el pedido con cantidades sugeridas y enviarlo por WhatsApp o PDF.'
                },
                {
                    tipo: 'amber',
                    icono: '📥',
                    titulo: 'Recepción en Tránsito (F8) y Cuentas por Pagar',
                    lista: [
                        'Todo pedido enviado pasa automáticamente a estado <strong>En Espera</strong>.',
                        'Cuando llega la mercadería, abrí <kbd>F8</kbd>, cargá las cantidades reales recibidas y el costo de factura (se actualiza en Inventario si cambió).',
                        'Registrá si pagaste el total, un adelanto o si quedó saldo pendiente en <em>Finanzas → Cuentas por Pagar</em>.'
                    ]
                }
            ]
        },
        {
            id: 'catalogos',
            icono: '🎨',
            corto: 'PDF / Web',
            titulo: 'Catálogo PDF y Tienda Cat-Web',
            subtitulo: 'Mostrá tus productos con diseño profesional y recibí pedidos online.',
            tarjetas: [
                {
                    tipo: 'blue',
                    icono: '👁️',
                    titulo: 'Visibilidad Independiente (Web vs. PDF)',
                    cuerpo: 'En cada producto podés activar o apagar por separado <strong>👁️ Visible en Web</strong> y <strong>📄 En Catálogo PDF</strong>. Así podés tener una lista mayorista en PDF distinta a tu catálogo público online.'
                },
                {
                    tipo: 'green',
                    icono: '⭐',
                    titulo: 'Mis Plantillas Guardadas en Estudio PDF',
                    cuerpo: 'Personalizá columnas, tipografía, portada, hoja de cierre y colores, y tocá <strong>💾 Guardar Plantilla</strong>. Tus plantillas se sincronizan con tu cuenta para reutilizarlas cuando cambien tus precios.'
                },
                {
                    tipo: 'amber',
                    icono: '📤',
                    titulo: '¿Qué formato de exportación elegir?',
                    lista: [
                        '<strong>PDF HD:</strong> máxima nitidez para imprimir o enviar por correo.',
                        '<strong>PDF WhatsApp:</strong> archivo liviano optimizado para enviar rápido por chat.',
                        '<strong>PNG HD / ZIP:</strong> exporta una hoja o todas como imágenes listas para Estados de WhatsApp e Instagram.'
                    ]
                },
                {
                    tipo: 'blue',
                    icono: '📡',
                    titulo: 'Tienda Cat-Web (cat-alogo.com), Horarios y Simulador',
                    lista: [
                        '<strong>🟢 Abierta / 🔴 Cerrada y Horario Automático:</strong> pausá pedidos en feriados o vacaciones con un clic, o fijá horario diario de apertura/cierre con mensaje personalizado.',
                        '<strong>🟡 Aviso de Cambios Pendientes:</strong> cuando modificás precios, stock o diseño, un punto amarillo en <em>Publicar en Cat-Web</em> te recuerda subir los cambios.',
                        '<strong>💬 Simulador WhatsApp y Radar:</strong> probá el carrito desde la Vista Previa, recibí alertas sonoras con "Paga con / Vuelto" y derivá cualquier pedido a <strong>📋 Pedidos Especiales</strong> en 1 clic.'
                    ]
                },
                {
                    tipo: 'green',
                    icono: '💳',
                    titulo: 'Datos de Cobro Online, Cupones y Píxel de Meta',
                    lista: [
                        '<strong>💳 Cobro en Checkout:</strong> cargá tu <strong>Alias/CBU</strong>, <strong>Titular/Banco</strong>, <strong>Link fijo de Mercado Pago</strong> y <strong>QR de cobro</strong> para que el cliente pague directo al confirmar su pedido.',
                        '<strong>🏷️ Cupones de Descuento:</strong> creá códigos promocionales (<code>% OFF</code> o <code>$ Fijo</code>) con monto mínimo de compra y activalos o pausalos al instante.',
                        '<strong>📊 Píxel de Meta:</strong> pegá el ID numérico de tu píxel en <em>Personalizar Tienda</em> para medir campañas de Facebook e Instagram Ads.'
                    ]
                }
            ]
        },
        {
            id: 'especiales',
            icono: '📋',
            corto: 'Especiales',
            titulo: 'Pedidos Especiales, Encargos y Servicios',
            subtitulo: 'Gestioná trabajos a medida, señas, fechas de entrega y servicios rápidos sin ensuciar tu stock.',
            tarjetas: [
                {
                    tipo: 'blue',
                    icono: '🧩',
                    titulo: '¿Para qué sirve y cómo funciona?',
                    cuerpo: 'Es un módulo independiente del inventario pensado para trabajos a pedido (viandas, tortas, costura, impresiones, servicio técnico o encargos temporales). Funciona con <strong>doble estado</strong>: <strong>Operativo</strong> (<em>Presupuesto → Pendiente → En Proceso → Listo → Entregado</em>) y <strong>Financiero</strong> (<em>Sin pago / Seña / Pagado / Cta. Cte.</em>).'
                },
                {
                    tipo: 'green',
                    icono: '⚡',
                    titulo: 'Tarifas Rápidas, Plantillas Temporales y Cat-Web',
                    lista: [
                        '<strong>⚡ Tarifas y Servicios:</strong> creá precios frecuentes (mano de obra, fotocopias, envíos, ruedos) desde <em>📌 Tarifas y Plantillas</em>. Quedan disponibles tanto en encargos como en el botón <strong>⚡</strong> del POS (PC y App) para cobrarlos en el acto sin tocar el stock.',
                        '<strong>📌 Plantillas Temporales:</strong> ideales para combos o menús por fecha. Si marcás <strong>🌐 Cat-Web</strong> y cargás una fecha <em>Vigente hasta</em>, se publican solas en tu tienda online bajo <strong>📋 Por Encargo</strong> y se ocultan automáticamente al vencer.',
                        '<strong>📦 Productos de Inventario:</strong> podés mezclar servicios con artículos de tu stock; el sistema descuenta el inventario recién al marcar <strong>🤝 Entregado</strong>.'
                    ]
                },
                {
                    tipo: 'amber',
                    icono: '💵',
                    titulo: 'Señas, Saldo en Cuotas, Cuenta Corriente y Finanzas',
                    lista: [
                        '<strong>Cobro real sin duplicar:</strong> al cobrar una seña (en efectivo, transferencia o tarjeta en cuotas con recargo), entra a <em>Finanzas</em> solo lo cobrado ese día y queda el saldo pendiente.',
                        '<strong>📒 Pase a Cuenta Corriente:</strong> al entregar podés enviar el saldo restante a la cuenta corriente del cliente (con aviso automático si supera su cupo máximo).',
                        '<strong>🔍 Filtro en Finanzas:</strong> en <em>Historial de Ventas &amp; Movimientos</em> usá el chip <strong>📋 Pedidos Especiales</strong> para auditar señas, pagos y devoluciones por separado.'
                    ]
                },
                {
                    tipo: 'red',
                    icono: '🧾',
                    titulo: 'Comprobantes 80mm, WhatsApp e Historial Limpio',
                    cuerpo: 'Desde la <strong>📋 Ficha</strong> emitís el <strong>Ticket Cliente 80mm</strong> (con total, seña y saldo), la <strong>Orden Interna 80mm</strong> (con especificaciones para taller/cocina) y avisos de WhatsApp personalizables. En <em>Entregados / Cancelados</em> podés limpiar trabajos saldados con <strong>🧹</strong> sin borrar tus registros de Finanzas. Si tu rubro no usa encargos, podés ocultarlo desde <em>Ajustes → Negocio</em>.'
                }
            ]
        },
        {
            id: 'equipo',
            icono: '👥',
            corto: 'Equipo / PIN',
            titulo: 'Modo Equipo & Perfiles con PIN (PC ↔ App)',
            subtitulo: 'Creá operadores con permisos a medida y controlá cada turno desde PC y Android.',
            tarjetas: [
                {
                    tipo: 'blue',
                    icono: '🛡️',
                    titulo: '¿Para qué sirve el Modo Equipo?',
                    cuerpo: 'Te permite que tus empleados o cajeros usen la PC y la App Android con su propio <strong>PIN de 4 dígitos</strong>, protegiendo tu información sensible (costos, márgenes, P&amp;L, ajustes y borrado de datos) y dejando registrado exactamente quién abrió/cerró cada caja y quién hizo cada venta.'
                },
                {
                    tipo: 'green',
                    icono: '⚙️',
                    titulo: 'Cómo activarlo paso a paso',
                    lista: [
                        '<strong>1. Configurá tu perfil Dueño:</strong> entrá a <em>Ajustes → 👥 Equipo &amp; Roles</em>, activá el <strong>Modo Equipo</strong> y definí tu PIN de Dueño/Administrador.',
                        '<strong>2. Creá a tus empleados:</strong> agregá cada operador con su nombre, rol (<em>Cajero, Vendedor, Encargado</em>) y su PIN propio.',
                        '<strong>3. Sincronización automática:</strong> los perfiles, PINs y permisos se espejan en tiempo real entre tu <strong>PC</strong> y tu <strong>App Android</strong>.'
                    ]
                },
                {
                    tipo: 'amber',
                    icono: '🔐',
                    titulo: 'Permisos granulares y PIN de Supervisor',
                    lista: [
                        '<strong>Tope de descuento:</strong> definí el porcentaje máximo que puede aplicar cada empleado en el POS.',
                        '<strong>Modo Ciego obligatorio:</strong> obligá a que el arqueo de caja se cuente sin ver el efectivo teórico esperado.',
                        '<strong>Autorización al instante:</strong> si un cajero intenta anular un ticket, retirar efectivo o cerrar una caja ajena, el sistema le pide el <strong>PIN del Dueño / Supervisor</strong> sin cerrar su sesión.'
                    ]
                },
                {
                    tipo: 'red',
                    icono: '🔄',
                    titulo: 'Cambio rápido de operador en el mostrador',
                    cuerpo: 'Hacé clic en el botón de perfil de la barra superior (<strong>👑 Modo Dueño / 👤 Operador • Cambiar</strong>) para alternar entre empleados en 2 segundos cuando cambia el turno, o bloqueá la pantalla al retirarte del mostrador.'
                }
            ]
        },
        {
            id: 'atajos',
            icono: '⌨️',
            corto: 'Atajos',
            titulo: 'Atajos de Teclado y Escáner USB',
            subtitulo: 'Trabajá a velocidad de mostrador sin depender del mouse.',
            tarjetas: [
                {
                    tipo: 'blue',
                    icono: '⚡',
                    titulo: 'Atajos Principales del Sistema',
                    atajos: [
                        { tecla: 'F2', desc: 'Ir directo al buscador / lector en <strong>Inventario</strong> y <strong>POS</strong>.' },
                        { tecla: 'F4', desc: 'Aplicar descuento global rápido en <strong>Punto de Venta</strong>.' },
                        { tecla: 'F6', desc: 'Abrir Auditoría, Reimpresión y Anulación de Tickets en <strong>POS</strong>.' },
                        { tecla: 'F8', desc: 'Registrar Retiro de Gaveta (<strong>POS</strong>) o Recepción en Tránsito (<strong>Stock</strong>).' },
                        { tecla: 'F9', desc: 'Abrir Arqueo de Caja / Conteo de billetes en <strong>POS</strong>.' },
                        { tecla: 'Ctrl + V', desc: 'Pegar foto desde el portapapeles al crear o editar un producto/variante.' },
                        { tecla: 'Ctrl + Z / Y', desc: 'Deshacer y rehacer cambios en el <strong>Estudio de Diseño PDF</strong>.' }
                    ]
                },
                {
                    tipo: 'green',
                    icono: '🔫',
                    titulo: 'Lector de Código de Barras USB (Siempre Activo)',
                    lista: [
                        '<strong>En Punto de Venta:</strong> escaneá directo sin hacer clic en el buscador; si el SKU coincide (producto o variante), se suma al ticket con sonido acústico.',
                        '<strong>En Inventario:</strong> si el SKU existe, abre su ficha para editar; si es nuevo, abre el formulario de creación con el código ya cargado.'
                    ]
                }
            ]
        },
        {
            id: 'consejos',
            icono: '🛡️',
            corto: 'Consejos',
            titulo: 'Buenas Prácticas y Soluciones Rápidas',
            subtitulo: 'Mantené tu comercio ágil, seguro y respaldado todos los días.',
            tarjetas: [
                {
                    tipo: 'green',
                    icono: '💾',
                    titulo: 'Regla de Oro de Copias de Seguridad',
                    cuerpo: 'Activá el <strong>Auto-respaldo al cerrar caja</strong> y hacé una copia manual <code>.catbak</code> semanal. Si la subís a Google Drive o a un pendrive compartido, activá el <strong>cifrado AES-256 con contraseña</strong>.'
                },
                {
                    tipo: 'amber',
                    icono: '⚡',
                    titulo: 'Optimizador de Fotos & Rendimiento (evitá que el POS se trabe o vaya lento)',
                    cuerpo: 'Encontralo destacado en <em>Ajustes → ☁️ Nube &amp; Sincronización</em> dentro de la tarjeta <strong>⚡ Optimizador de Fotos &amp; Rendimiento</strong>:',
                    lista: [
                        '<strong>🛠️ Qué hace:</strong> convierte las fotos pesadas guardadas en la PC (Base64) a formato <strong>WebP liviano</strong> en tu nube y deja solo enlaces cortos en la bóveda local, sin borrar imágenes ni perder calidad.',
                        '<strong>🚀 Para qué sirve:</strong> reduce hasta un <strong>90%</strong> el peso de tu bóveda, evita pausas o trabas al cobrar en el POS y permite trabajar fluido incluso con miles de productos.',
                        '<strong>🕒 Cuándo usarlo:</strong> después de cargar muchos productos nuevos, pegar capturas con <kbd>Ctrl</kbd> + <kbd>V</kbd>, usar el Borrador IA o importar respaldos antiguos (si trabajás 100% sin internet, usá la compresión local en <em>Seguridad &amp; Mantenimiento</em>).'
                    ]
                },
                {
                    tipo: 'blue',
                    icono: '🔄',
                    titulo: 'Si un cambio tarda en verse entre App y PC',
                    cuerpo: 'Hacé clic en el indicador superior <strong>🟢 Sincronizado</strong> (o en <em>Ajustes → Nube</em>) y presioná <strong>🔄 Forzar Sincronización Ahora</strong>. Para restaurar datos de la nube en una PC recién abierta, usá <strong>⬇️ Traer de la Nube</strong>.'
                },
                {
                    tipo: 'blue',
                    icono: '🖨️',
                    titulo: 'Estudio de Tickets (QR, Auto-Impresión) y Carpeta de Descargas',
                    lista: [
                        '<strong>🧾 Estudio Visual de Tickets:</strong> en <em>Ajustes → Tickets y POS</em> personalizá tus tickets térmicos (80mm/58mm), sumá un <strong>QR al pie</strong> (Cat-Web, WhatsApp o URL propia) y activá la <strong>impresión automática al cobrar</strong>.',
                        '<strong>📁 Carpeta Fija de Descargas:</strong> en <em>Ajustes → Bóveda Local</em> podés elegir una carpeta de tu PC (o pendrive) para que tus respaldos, tickets y PDFs se guarden ordenados automáticamente en subcarpetas.'
                    ]
                },
                {
                    tipo: 'red',
                    icono: '👥',
                    titulo: 'Control de Empleados (Modo Equipo y PIN)',
                    cuerpo: 'En <em>Ajustes → Equipo &amp; Roles</em> podés crear operadores con tope máximo de descuento, <strong>Modo Ciego obligatorio</strong> en arqueos y PIN de supervisor para anulaciones o retiros de efectivo.'
                }
            ]
        }
    ];

    const stateGuia = {
        pagina: 0,
        busqueda: ''
    };

    /* --- PREFERENCIA PERSISTENTE (SINCRONIZADA EN cat_alogo_sistema_pro_v1) --- */
    function estaGuiaEnMenuLateral() {
        try {
            const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_CFG_PRO) || 'null');
            if (raw && typeof raw.mostrarGuiaEnMenu === 'boolean') return raw.mostrarGuiaEnMenu;
        } catch { /* default */ }
        return true; // Visible por defecto para fácil acceso
    }

    function guardarGuiaEnMenuLateral(visible) {
        try {
            const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_CFG_PRO) || '{}') || {};
            raw.mostrarGuiaEnMenu = !!visible;
            localStorage.setItem(STORAGE_KEY_CFG_PRO, JSON.stringify(raw));
        } catch { /* ignore */ }
        sincronizarGuiaEnMenuLateral();
        sincronizarBotonToggleEnAjustes();
    }

    function asegurarEstilosGuiaPro() {
        if (document.getElementById(STYLE_ID)) return;
        const st = document.createElement('style');
        st.id = STYLE_ID;
        st.textContent = `
            /* Barra de pestañas de Ajustes resaltada */
            #config-module-root #cfg-tabs-bar {
                background: linear-gradient(180deg, #eef2ff 0%, #f1f5f9 100%) !important;
                border: 2px solid #c7d2fe !important;
                border-radius: 16px !important;
                padding: 7px !important;
                gap: 7px !important;
                box-shadow: 0 4px 14px rgba(79, 70, 229, 0.09) !important;
            }
            #config-module-root #cfg-tabs-bar .cfg-tab {
                background: #ffffff !important;
                border: 1px solid #cbd5e1 !important;
                color: #334155 !important;
                border-radius: 11px !important;
                font-weight: 700 !important;
                box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04) !important;
                transition: all 0.16s ease !important;
            }
            #config-module-root #cfg-tabs-bar .cfg-tab:hover:not(.active) {
                background: #e0e7ff !important;
                border-color: #818cf8 !important;
                color: #312e81 !important;
                transform: translateY(-1px);
            }
            #config-module-root #cfg-tabs-bar .cfg-tab.active {
                background: linear-gradient(135deg, #4f46e5 0%, #4338ca 100%) !important;
                border-color: #3730a3 !important;
                color: #ffffff !important;
                box-shadow: 0 4px 12px rgba(79, 70, 229, 0.34) !important;
            }

            body.cat-dark-mode #config-module-root #cfg-tabs-bar {
                background: #1e293b !important;
                border-color: #475569 !important;
                box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35) !important;
            }
            body.cat-dark-mode #config-module-root #cfg-tabs-bar .cfg-tab {
                background: #0f172a !important;
                border-color: #334155 !important;
                color: #cbd5e1 !important;
            }
            body.cat-dark-mode #config-module-root #cfg-tabs-bar .cfg-tab:hover:not(.active) {
                background: #334155 !important;
                border-color: #6366f1 !important;
                color: #ffffff !important;
            }
            body.cat-dark-mode #config-module-root #cfg-tabs-bar .cfg-tab.active {
                background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%) !important;
                border-color: #818cf8 !important;
                color: #ffffff !important;
            }

            /* Botón "Cómo funciona" resaltado en Ajustes */
            #btn-cfg-guia-app {
                background: linear-gradient(135deg, #4f46e5 0%, #6366f1 100%) !important;
                color: #ffffff !important;
                border: 1px solid #4338ca !important;
                box-shadow: 0 4px 12px rgba(79, 70, 229, 0.28) !important;
                font-weight: 800 !important;
                transition: transform 0.14s ease, box-shadow 0.14s ease !important;
            }
            #btn-cfg-guia-app:hover {
                transform: translateY(-1px);
                box-shadow: 0 6px 16px rgba(79, 70, 229, 0.38) !important;
            }

            /* Botón hermano para mostrar/quitar del menú lateral */
            #${TOGGLE_BTN_ID} {
                display: inline-flex;
                align-items: center;
                gap: 0.35rem;
                padding: 0.48rem 0.8rem;
                border-radius: 999px;
                font-size: 0.76rem;
                font-weight: 700;
                cursor: pointer;
                font-family: inherit;
                border: 1px solid #cbd5e1;
                background: #ffffff;
                color: #475569;
                transition: all 0.14s ease;
                white-space: nowrap;
            }
            #${TOGGLE_BTN_ID}:hover {
                border-color: #6366f1;
                color: #4338ca;
            }
            #${TOGGLE_BTN_ID}.is-pinned {
                background: #eef2ff;
                border-color: #a5b4fc;
                color: #3730a3;
            }

            /* Modal overlay universal (funciona desde cualquier vista) */
            #modal-cfg-guia.cat-guia-global-overlay {
                position: fixed;
                inset: 0;
                z-index: 99995;
                background: rgba(15, 23, 42, 0.58);
                backdrop-filter: blur(3px);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 1rem;
            }
            #modal-cfg-guia.cat-guia-global-overlay.active {
                display: flex;
            }

            #modal-cfg-guia .cfg-guia-pro-box {
                width: min(740px, 95vw);
                max-height: 90vh;
                background: #ffffff;
                border-radius: 20px;
                box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
                display: flex;
                flex-direction: column;
                overflow: hidden;
                border: 1px solid #e2e8f0;
            }
            .cfg-guia-pro-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 0.75rem;
                padding: 1rem 1.25rem 0.75rem;
                border-bottom: 1px solid #e2e8f0;
            }
            .cfg-guia-pro-head h3 {
                margin: 0;
                font-size: 1.05rem;
                font-weight: 800;
                color: #0f172a;
                display: flex;
                align-items: center;
                gap: 0.45rem;
            }
            .cfg-guia-pro-head small {
                display: block;
                font-size: 0.74rem;
                color: #64748b;
                margin-top: 2px;
            }
            .cfg-guia-pro-close {
                width: 34px;
                height: 34px;
                border-radius: 10px;
                border: 1px solid #e2e8f0;
                background: #f8fafc;
                color: #475569;
                font-weight: 800;
                cursor: pointer;
                flex-shrink: 0;
            }
            .cfg-guia-pro-close:hover { background: #e2e8f0; color: #0f172a; }

            .cfg-guia-pro-toolbar {
                padding: 0.65rem 1.25rem;
                background: #f8fafc;
                border-bottom: 1px solid #e2e8f0;
                display: flex;
                flex-direction: column;
                gap: 0.55rem;
            }
            .cfg-guia-search-wrap {
                position: relative;
                display: flex;
                align-items: center;
            }
            .cfg-guia-search-wrap input {
                width: 100%;
                padding: 0.48rem 2rem 0.48rem 0.75rem;
                border: 1px solid #cbd5e1;
                border-radius: 10px;
                font-size: 0.79rem;
                background: #ffffff;
                color: #0f172a;
                outline: none;
                font-family: inherit;
            }
            .cfg-guia-search-wrap input:focus {
                border-color: #4f46e5;
                box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.14);
            }
            .cfg-guia-search-clear {
                position: absolute;
                right: 6px;
                border: none;
                background: transparent;
                color: #64748b;
                font-weight: 800;
                cursor: pointer;
                padding: 2px 6px;
                display: none;
            }
            .cfg-guia-tabs {
                display: flex;
                flex-wrap: wrap;
                gap: 0.4rem;
                overflow-x: visible;
                padding-bottom: 2px;
            }
            .cfg-guia-tab {
                display: inline-flex;
                align-items: center;
                gap: 0.3rem;
                padding: 0.35rem 0.62rem;
                border-radius: 999px;
                border: 1px solid #cbd5e1;
                background: #ffffff;
                color: #475569;
                font-size: 0.72rem;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
                font-family: inherit;
                transition: all 0.14s ease;
            }
            .cfg-guia-tab:hover { border-color: #94a3b8; color: #0f172a; }
            .cfg-guia-tab.active {
                background: #0f172a;
                border-color: #0f172a;
                color: #ffffff;
            }

            .cfg-guia-pro-body {
                padding: 1rem 1.25rem;
                overflow-y: auto;
                flex: 1;
                display: flex;
                flex-direction: column;
                gap: 0.7rem;
            }
            .cfg-guia-page-head { margin-bottom: 0.15rem; }
            .cfg-guia-page-head h4 {
                margin: 0;
                font-size: 0.96rem;
                font-weight: 800;
                color: #0f172a;
            }
            .cfg-guia-page-head p {
                margin: 2px 0 0;
                font-size: 0.77rem;
                color: #64748b;
            }

            .cfg-guia-card {
                border-radius: 13px;
                padding: 0.85rem 0.95rem;
                border: 1px solid transparent;
                font-size: 0.8rem;
                line-height: 1.48;
            }
            .cfg-guia-card.is-blue  { background: #eff6ff; border-color: #bfdbfe; color: #1e3a8a; }
            .cfg-guia-card.is-green { background: #ecfdf5; border-color: #a7f3d0; color: #065f46; }
            .cfg-guia-card.is-amber { background: #fffbeb; border-color: #fde68a; color: #92400e; }
            .cfg-guia-card.is-red   { background: #fef2f2; border-color: #fecaca; color: #991b1b; }

            .cfg-guia-card-title {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 0.5rem;
                font-weight: 800;
                font-size: 0.84rem;
                margin-bottom: 0.32rem;
                color: #0f172a;
            }
            .cfg-guia-card-tag {
                font-size: 0.66rem;
                font-weight: 700;
                padding: 2px 7px;
                border-radius: 999px;
                background: rgba(15, 23, 42, 0.08);
                color: #334155;
            }
            .cfg-guia-card p { margin: 0; }
            .cfg-guia-card ul {
                margin: 0.2rem 0 0;
                padding-left: 1.15rem;
                display: flex;
                flex-direction: column;
                gap: 0.3rem;
            }
            .cfg-guia-card kbd {
                display: inline-block;
                padding: 1px 6px;
                font-size: 0.72rem;
                font-weight: 800;
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                color: #0f172a;
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-bottom-width: 2px;
                border-radius: 5px;
            }
            .cfg-guia-card code {
                background: rgba(15, 23, 42, 0.08);
                padding: 1px 5px;
                border-radius: 4px;
                font-size: 0.74rem;
                font-weight: 700;
            }
            .cfg-guia-kbd-list {
                display: flex;
                flex-direction: column;
                gap: 0.45rem;
                margin-top: 0.35rem;
            }
            .cfg-guia-kbd-row {
                display: flex;
                align-items: center;
                gap: 0.65rem;
                background: rgba(255, 255, 255, 0.7);
                padding: 0.4rem 0.55rem;
                border-radius: 8px;
                border: 1px solid rgba(148, 163, 184, 0.35);
            }
            .cfg-guia-kbd-row kbd { min-width: 78px; text-align: center; flex-shrink: 0; }

            .cfg-guia-pro-foot {
                padding: 0.75rem 1.25rem;
                border-top: 1px solid #e2e8f0;
                background: #ffffff;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 0.6rem;
                flex-wrap: wrap;
            }
            .cfg-guia-nav-btns {
                display: flex;
                align-items: center;
                gap: 0.45rem;
            }
            .cfg-guia-step-ind {
                font-size: 0.75rem;
                font-weight: 800;
                color: #475569;
                padding: 0 0.35rem;
            }

            body.cat-dark-mode #modal-cfg-guia .cfg-guia-pro-box {
                background: #0f172a;
                border-color: #334155;
            }
            body.cat-dark-mode .cfg-guia-pro-head,
            body.cat-dark-mode .cfg-guia-pro-toolbar,
            body.cat-dark-mode .cfg-guia-pro-foot {
                background: #0f172a;
                border-color: #1e293b;
            }
            body.cat-dark-mode .cfg-guia-pro-head h3,
            body.cat-dark-mode .cfg-guia-page-head h4 { color: #f8fafc; }
            body.cat-dark-mode .cfg-guia-search-wrap input {
                background: #1e293b;
                border-color: #334155;
                color: #f8fafc;
            }
            body.cat-dark-mode .cfg-guia-tab {
                background: #1e293b;
                border-color: #334155;
                color: #cbd5e1;
            }
            body.cat-dark-mode .cfg-guia-tab.active {
                background: #4f46e5;
                border-color: #4f46e5;
                color: #ffffff;
            }
            body.cat-dark-mode .cfg-guia-step-ind { color: #cbd5e1; }
            body.cat-dark-mode #${TOGGLE_BTN_ID} {
                background: #1e293b;
                border-color: #334155;
                color: #cbd5e1;
            }
            body.cat-dark-mode #${TOGGLE_BTN_ID}.is-pinned {
                background: rgba(99, 102, 241, 0.22);
                border-color: #6366f1;
                color: #c7d2fe;
            }
        `;
        document.head.appendChild(st);
    }

    /* --- MENÚ LATERAL + BOTÓN TOGGLE EN AJUSTES --- */
    function sincronizarGuiaEnMenuLateral() {
        asegurarEstilosGuiaPro();
        const mostrar = estaGuiaEnMenuLateral();
        const existente = document.getElementById(SIDEBAR_ITEM_ID);

        if (!mostrar) {
            if (existente) {
                const wrapper = existente.closest('li[data-guia-sidebar-li="1"]');
                if (wrapper) wrapper.remove();
                else existente.remove();
            }
            return;
        }

        if (existente) return;

        const linkAjustes = document.querySelector('.nav-link[data-vista="ajustes"]');
        if (!linkAjustes) return;

        const enlace = document.createElement('a');
        enlace.href = '#';
        enlace.id = SIDEBAR_ITEM_ID;
        enlace.className = 'nav-link';
        enlace.title = 'Abrir Guía Rápida y Ayuda de Cat-Alogo PC';
        enlace.innerHTML = `<span class="nav-icon">📖</span><span>Cómo funciona</span>`;
        enlace.addEventListener('click', (e) => {
            e.preventDefault();
            abrirGuiaInteractivaGlobal();
        });

        const parentLi = linkAjustes.parentElement;
        if (parentLi && parentLi.tagName === 'LI') {
            const li = document.createElement('li');
            li.setAttribute('data-guia-sidebar-li', '1');
            li.className = parentLi.className || '';
            li.appendChild(enlace);
            parentLi.insertAdjacentElement('afterend', li);
        } else {
            linkAjustes.insertAdjacentElement('afterend', enlace);
        }
    }

    function sincronizarBotonToggleEnAjustes() {
        asegurarEstilosGuiaPro();
        const btnGuia = document.getElementById('btn-cfg-guia-app');
        if (!btnGuia) return;

        let btnToggle = document.getElementById(TOGGLE_BTN_ID);
        if (!btnToggle) {
            btnToggle = document.createElement('button');
            btnToggle.type = 'button';
            btnToggle.id = TOGGLE_BTN_ID;
            btnToggle.addEventListener('click', () => {
                guardarGuiaEnMenuLateral(!estaGuiaEnMenuLateral());
            });
            btnGuia.insertAdjacentElement('afterend', btnToggle);
        }

        const activo = estaGuiaEnMenuLateral();
        btnToggle.classList.toggle('is-pinned', activo);
        btnToggle.textContent = activo ? '📌 En menú lateral' : '➕ Poner en menú';
        btnToggle.title = activo
            ? 'Visible en el menú lateral. Hacé clic para quitarlo del menú.'
            : 'Oculto del menú lateral. Hacé clic para fijarlo debajo de Ajustes.';
    }

    function renderizarTarjetaHtml(card, etiquetaSeccion = '') {
        let contenido = '';
        if (card.cuerpo) contenido += `<p>${card.cuerpo}</p>`;
        if (Array.isArray(card.lista)) {
            contenido += `<ul>${card.lista.map(li => `<li>${li}</li>`).join('')}</ul>`;
        }
        if (Array.isArray(card.atajos)) {
            contenido += `<div class="cfg-guia-kbd-list">${card.atajos.map(a => `
                <div class="cfg-guia-kbd-row">
                    <kbd>${a.tecla}</kbd>
                    <span>${a.desc}</span>
                </div>
            `).join('')}</div>`;
        }

        return `
            <div class="cfg-guia-card is-${card.tipo || 'blue'}">
                <div class="cfg-guia-card-title">
                    <span>${card.icono} ${card.titulo}</span>
                    ${etiquetaSeccion ? `<span class="cfg-guia-card-tag">${etiquetaSeccion}</span>` : ''}
                </div>
                ${contenido}
            </div>
        `;
    }

    function renderizarContenidoGuiaPro() {
        const body = document.getElementById('cfg-guia-pro-body');
        const ind = document.getElementById('cfg-guia-step-ind');
        const btnPrev = document.getElementById('btn-cfg-guia-prev');
        const btnNext = document.getElementById('btn-cfg-guia-next');
        const btnClear = document.getElementById('btn-cfg-guia-clear-search');
        if (!body) return;

        const q = stateGuia.busqueda.trim().toLowerCase();
        if (btnClear) btnClear.style.display = q ? 'inline-block' : 'none';

        document.querySelectorAll('#cfg-guia-tabs .cfg-guia-tab').forEach((btn, idx) => {
            btn.classList.toggle('active', !q && idx === stateGuia.pagina);
        });

        if (q) {
            const matches = [];
            PAGINAS_GUIA.forEach(pg => {
                pg.tarjetas.forEach(c => {
                    const texto = [
                        pg.titulo,
                        c.titulo,
                        c.cuerpo || '',
                        ...(c.lista || []),
                        ...((c.atajos || []).map(a => `${a.tecla} ${a.desc}`))
                    ].join(' ').replace(/<[^>]+>/g, ' ').toLowerCase();

                    if (texto.includes(q)) {
                        matches.push({ card: c, sec: `${pg.icono} ${pg.corto}` });
                    }
                });
            });

            if (matches.length === 0) {
                body.innerHTML = `
                    <div style="text-align:center; padding:2.2rem 1rem; color:#64748b; font-size:0.84rem;">
                        🔍 No encontramos temas con "<strong>${escaparHtmlCfg(stateGuia.busqueda)}</strong>".<br>
                        Probá buscar: <em>combos, etiquetas, cupones, horarios, fiado, variantes, F9, PDF</em>.
                    </div>
                `;
            } else {
                body.innerHTML = `
                    <div class="cfg-guia-page-head">
                        <h4>🔎 Resultados de búsqueda (${matches.length})</h4>
                        <p>Mostrando coincidencias en todas las secciones de la guía.</p>
                    </div>
                    ${matches.map(m => renderizarTarjetaHtml(m.card, m.sec)).join('')}
                `;
            }

            if (ind) ind.textContent = `${matches.length} resultado(s)`;
            if (btnPrev) btnPrev.disabled = true;
            if (btnNext) btnNext.disabled = true;
            body.scrollTop = 0;
            return;
        }

        const pg = PAGINAS_GUIA[stateGuia.pagina] || PAGINAS_GUIA[0];
        body.innerHTML = `
            <div class="cfg-guia-page-head">
                <h4>${pg.icono} ${pg.titulo}</h4>
                <p>${pg.subtitulo}</p>
            </div>
            ${pg.tarjetas.map(c => renderizarTarjetaHtml(c)).join('')}
        `;

        if (ind) ind.textContent = `Página ${stateGuia.pagina + 1} de ${PAGINAS_GUIA.length}`;
        if (btnPrev) btnPrev.disabled = stateGuia.pagina <= 0;
        if (btnNext) {
            btnNext.disabled = stateGuia.pagina >= PAGINAS_GUIA.length - 1;
            btnNext.textContent = stateGuia.pagina >= PAGINAS_GUIA.length - 1 ? 'Fin ✓' : 'Siguiente →';
        }
        body.scrollTop = 0;
    }

    function asegurarOverlayUnicoGuia() {
        const todos = document.querySelectorAll('#modal-cfg-guia');
        if (todos.length > 1) {
            for (let i = 1; i < todos.length; i++) todos[i].remove();
        }
        let overlay = document.getElementById('modal-cfg-guia');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'modal-cfg-guia';
            document.body.appendChild(overlay);
        } else if (overlay.parentElement !== document.body) {
            document.body.appendChild(overlay);
        }
        overlay.classList.add('cat-guia-global-overlay');
        return overlay;
    }

    function montarGuiaInteractivaEnModal() {
        asegurarEstilosGuiaPro();
        const overlay = asegurarOverlayUnicoGuia();
        if (overlay.dataset.guiaProReady === '1') return overlay;

        overlay.dataset.guiaProReady = '1';
        const tabsHtml = PAGINAS_GUIA.map((pg, idx) => `
            <button type="button" class="cfg-guia-tab ${idx === 0 ? 'active' : ''}" data-gidx="${idx}">
                <span>${pg.icono}</span> ${pg.corto}
            </button>
        `).join('');

        overlay.innerHTML = `
            <div class="cfg-guia-pro-box" role="dialog" aria-labelledby="cfg-guia-pro-title">
                <header class="cfg-guia-pro-head">
                    <div>
                        <h3 id="cfg-guia-pro-title">📖 Guía Rápida y Ayuda de Cat-Alogo PC</h3>
                        <small>Tutoriales, trucos de mostrador y atajos para aprovechar el sistema al 100%.</small>
                    </div>
                    <button type="button" class="cfg-guia-pro-close" id="btn-cfg-cerrar-guia" title="Cerrar (Esc)">✕</button>
                </header>

                <div class="cfg-guia-pro-toolbar">
                    <div class="cfg-guia-search-wrap">
                        <input type="text" id="cfg-guia-search-inp" placeholder="🔍 Buscar ayuda (ej: combos, etiquetas, cupones, horarios, especiales, PIN, F9)...">
                        <button type="button" class="cfg-guia-search-clear" id="btn-cfg-guia-clear-search" title="Limpiar búsqueda">✕</button>
                    </div>
                    <div class="cfg-guia-tabs" id="cfg-guia-tabs">${tabsHtml}</div>
                </div>

                <div class="cfg-guia-pro-body" id="cfg-guia-pro-body"></div>

                <footer class="cfg-guia-pro-foot">
                    <div class="cfg-guia-nav-btns">
                        <button type="button" class="cfg-btn cfg-btn-light cfg-btn-sm" id="btn-cfg-guia-prev">← Anterior</button>
                        <span class="cfg-guia-step-ind" id="cfg-guia-step-ind">Página 1 de ${PAGINAS_GUIA.length}</span>
                        <button type="button" class="cfg-btn cfg-btn-light cfg-btn-sm" id="btn-cfg-guia-next">Siguiente →</button>
                    </div>
                    <button type="button" class="cfg-btn cfg-btn-primary cfg-btn-sm" id="btn-cfg-guia-ok">Entendido</button>
                </footer>
            </div>
        `;

        const cerrar = () => overlay.classList.remove('active');

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) cerrar();
        });
        overlay.querySelector('#btn-cfg-cerrar-guia')?.addEventListener('click', cerrar);
        overlay.querySelector('#btn-cfg-guia-ok')?.addEventListener('click', cerrar);

        overlay.querySelector('#cfg-guia-tabs')?.addEventListener('click', (e) => {
            const btn = e.target.closest('.cfg-guia-tab');
            if (!btn) return;
            stateGuia.busqueda = '';
            const inp = overlay.querySelector('#cfg-guia-search-inp');
            if (inp) inp.value = '';
            stateGuia.pagina = parseInt(btn.getAttribute('data-gidx'), 10) || 0;
            renderizarContenidoGuiaPro();
        });

        overlay.querySelector('#btn-cfg-guia-prev')?.addEventListener('click', () => {
            if (stateGuia.pagina > 0) {
                stateGuia.pagina--;
                renderizarContenidoGuiaPro();
            }
        });

        overlay.querySelector('#btn-cfg-guia-next')?.addEventListener('click', () => {
            if (stateGuia.pagina < PAGINAS_GUIA.length - 1) {
                stateGuia.pagina++;
                renderizarContenidoGuiaPro();
            }
        });

        overlay.querySelector('#cfg-guia-search-inp')?.addEventListener('input', (e) => {
            stateGuia.busqueda = e.target.value || '';
            renderizarContenidoGuiaPro();
        });

        overlay.querySelector('#btn-cfg-guia-clear-search')?.addEventListener('click', () => {
            stateGuia.busqueda = '';
            const inp = overlay.querySelector('#cfg-guia-search-inp');
            if (inp) { inp.value = ''; inp.focus(); }
            renderizarContenidoGuiaPro();
        });

        renderizarContenidoGuiaPro();
        return overlay;
    }

    function abrirGuiaInteractivaGlobal() {
        const overlay = montarGuiaInteractivaEnModal();
        stateGuia.busqueda = '';
        const inp = document.getElementById('cfg-guia-search-inp');
        if (inp) inp.value = '';
        renderizarContenidoGuiaPro();
        overlay.classList.add('active');
    }

    if (!window._catGuiaProBound) {
        document.addEventListener('click', (e) => {
            if (!e.target.closest('#btn-cfg-guia-app')) return;
            e.preventDefault();
            e.stopPropagation();
            abrirGuiaInteractivaGlobal();
        }, true);

        document.addEventListener('keydown', (e) => {
            const overlay = document.getElementById('modal-cfg-guia');
            if (!overlay || !overlay.classList.contains('active')) return;
            if (e.key === 'Escape') {
                overlay.classList.remove('active');
                return;
            }
            if (document.activeElement?.id === 'cfg-guia-search-inp') return;
            if (e.key === 'ArrowRight' && stateGuia.pagina < PAGINAS_GUIA.length - 1) {
                stateGuia.pagina++;
                renderizarContenidoGuiaPro();
            } else if (e.key === 'ArrowLeft' && stateGuia.pagina > 0) {
                stateGuia.pagina--;
                renderizarContenidoGuiaPro();
            }
        });

        document.addEventListener('DOMContentLoaded', () => {
            sincronizarGuiaEnMenuLateral();
            sincronizarBotonToggleEnAjustes();
        });

        window.addEventListener('cat-alogo:pro-cfg-actualizado', () => {
            sincronizarGuiaEnMenuLateral();
            sincronizarBotonToggleEnAjustes();
        });

        if (typeof window.inicializarConfiguracion === 'function' && !window.inicializarConfiguracion._conGuiaSidebar) {
            const _initCfgGuiaPrev = window.inicializarConfiguracion;
            window.inicializarConfiguracion = function (...args) {
                const res = _initCfgGuiaPrev.apply(this, args);
                sincronizarBotonToggleEnAjustes();
                sincronizarGuiaEnMenuLateral();
                return res;
            };
            window.inicializarConfiguracion._conGuiaSidebar = true;
        }

        sincronizarGuiaEnMenuLateral();
        sincronizarBotonToggleEnAjustes();
        window._catGuiaProBound = true;
    }
})();

