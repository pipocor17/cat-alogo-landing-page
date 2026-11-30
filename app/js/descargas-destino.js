/* ==========================================================================
   MÓDULO: CARPETA DESTINO DE DESCARGAS (FILE SYSTEM ACCESS API + INDEXEDDB)
   - Permite elegir una carpeta fija en Windows/Mac (Chrome, Edge, Brave)
   - Recuerda la carpeta entre sesiones mediante IndexedDB
   - Switch opcional para organizar en subcarpetas (Respaldos, Tickets, Reportes_PDF, Catalogos)
   - Intercepta jsPDF.save() automáticamente con fallback seguro al navegador
   ========================================================================== */
(function () {
    const DB_NAME = 'cat_alogo_fs_handles_db';
    const STORE_NAME = 'handles';
    const HANDLE_KEY = 'carpeta_descargas';
    const CFG_KEY = 'cat_alogo_descargas_cfg_v1';

    function leerCfg() {
        try {
            const raw = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
            return {
                nombreCarpeta: String(raw?.nombreCarpeta || '').trim(),
                organizarSubcarpetas: raw?.organizarSubcarpetas !== false
            };
        } catch {
            return { nombreCarpeta: '', organizarSubcarpetas: true };
        }
    }

    function guardarCfg(cfg) {
        const next = {
            nombreCarpeta: String(cfg?.nombreCarpeta || '').trim(),
            organizarSubcarpetas: cfg?.organizarSubcarpetas !== false
        };
        localStorage.setItem(CFG_KEY, JSON.stringify(next));
        window.dispatchEvent(new CustomEvent('cat-alogo:descargas-actualizado', { detail: next }));
        return next;
    }

    function esCompatible() {
        return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
    }

    /* --- PERSISTENCIA DEL HANDLE EN INDEXEDDB --- */
    function abrirDbHandles() {
        return new Promise((resolve, reject) => {
            if (!window.indexedDB) {
                reject(new Error('IndexedDB no disponible'));
                return;
            }
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME);
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    async function guardarHandleIdb(handle) {
        const db = await abrirDbHandles();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).put(handle, HANDLE_KEY);
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onerror = () => { db.close(); reject(tx.error); };
        });
    }

    async function leerHandleIdb() {
        try {
            const db = await abrirDbHandles();
            return await new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readonly');
                const req = tx.objectStore(STORE_NAME).get(HANDLE_KEY);
                req.onsuccess = () => { db.close(); resolve(req.result || null); };
                req.onerror = () => { db.close(); reject(req.error); };
            });
        } catch {
            return null;
        }
    }

    async function borrarHandleIdb() {
        try {
            const db = await abrirDbHandles();
            return await new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readwrite');
                tx.objectStore(STORE_NAME).delete(HANDLE_KEY);
                tx.oncomplete = () => { db.close(); resolve(); };
                tx.onerror = () => { db.close(); reject(tx.error); };
            });
        } catch { /* ignore */ }
    }

    /* --- UTILIDADES DE ARCHIVO Y TOAST --- */
    function sanitizarNombreArchivo(nombre) {
        const limpio = String(nombre || 'archivo')
            .replace(/[<>:"/\\|?*\x00-\x1F]/g, '-')
            .replace(/\s+/g, ' ')
            .trim();
        return limpio || `archivo-${Date.now()}`;
    }

    function detectarSubcarpeta(nombreArchivo, categoriaExplicita = null) {
        if (categoriaExplicita) return categoriaExplicita;
        const low = String(nombreArchivo || '').toLowerCase();
        if (low.endsWith('.catbak') || low.includes('backup') || low.includes('respaldo') || low.startsWith('cat-alogo-')) {
            return 'Respaldos';
        }
        if (low.includes('ticket') || low.includes('corte-x') || low.includes('corte-z')) {
            return 'Tickets';
        }
        if (low.includes('catalogo') || low.includes('catálogo')) {
            return 'Catalogos';
        }
        if (low.endsWith('.pdf') && (low.includes('reporte') || low.includes('resumen') || low.includes('balance') || low.includes('estado-resultados') || low.includes('pnl'))) {
            return 'Reportes_PDF';
        }
        return '';
    }

    function mostrarToastGuardado(rutaTexto) {
        let el = document.getElementById('cat-dl-toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'cat-dl-toast';
            el.style.cssText = [
                'position:fixed', 'bottom:20px', 'right:20px', 'z-index:99999',
                'background:#0f172a', 'color:#ffffff', 'padding:10px 15px',
                'border-radius:12px', 'font-size:0.78rem', 'font-weight:700',
                'box-shadow:0 12px 30px rgba(15,23,42,0.28)', 'border:1px solid #334155',
                'max-width:380px', 'transition:opacity 0.25s ease', 'pointer-events:none'
            ].join(';');
            document.body.appendChild(el);
        }
        el.textContent = `📁 Guardado en: ${rutaTexto}`;
        el.style.opacity = '1';
        clearTimeout(el._timer);
        el._timer = setTimeout(() => {
            el.style.opacity = '0';
        }, 3600);
    }

    function descargaClasicaNavegador(blob, nombreArchivo) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = nombreArchivo;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
        return { guardadoEnCarpeta: false, ruta: `Descargas/${nombreArchivo}` };
    }

    /* --- ACCIONES PRINCIPALES --- */
    async function elegirCarpeta() {
        if (!esCompatible()) {
            throw new Error('Tu navegador actual no soporta elegir carpeta fija. Usá Chrome, Edge o Brave en PC.');
        }
        const handle = await window.showDirectoryPicker({
            id: 'cat-alogo-descargas',
            mode: 'readwrite'
        });
        await guardarHandleIdb(handle);
        const cfg = leerCfg();
        return guardarCfg({ ...cfg, nombreCarpeta: handle.name || 'Carpeta seleccionada' });
    }

    async function limpiarCarpeta() {
        await borrarHandleIdb();
        const cfg = leerCfg();
        return guardarCfg({ ...cfg, nombreCarpeta: '' });
    }

    function setOrganizarSubcarpetas(activo) {
        const cfg = leerCfg();
        return guardarCfg({ ...cfg, organizarSubcarpetas: Boolean(activo) });
    }

    async function guardarBlob(blob, nombreArchivo, categoriaExplicita = null) {
        const nombreLimpio = sanitizarNombreArchivo(nombreArchivo);
        const cfg = leerCfg();

        if (!esCompatible() || !cfg.nombreCarpeta) {
            return descargaClasicaNavegador(blob, nombreLimpio);
        }

        try {
            const dirHandle = await leerHandleIdb();
            if (!dirHandle) {
                return descargaClasicaNavegador(blob, nombreLimpio);
            }

            let perm = await dirHandle.queryPermission({ mode: 'readwrite' });
            if (perm !== 'granted') {
                perm = await dirHandle.requestPermission({ mode: 'readwrite' });
            }
            if (perm !== 'granted') {
                return descargaClasicaNavegador(blob, nombreLimpio);
            }

            let targetDir = dirHandle;
            let subNombre = '';
            if (cfg.organizarSubcarpetas) {
                subNombre = detectarSubcarpeta(nombreLimpio, categoriaExplicita);
                if (subNombre) {
                    targetDir = await dirHandle.getDirectoryHandle(subNombre, { create: true });
                }
            }

            const fileHandle = await targetDir.getFileHandle(nombreLimpio, { create: true });
            const writable = await fileHandle.createWritable();
            await writable.write(blob);
            await writable.close();

            const rutaFinal = subNombre
                ? `${dirHandle.name}/${subNombre}/${nombreLimpio}`
                : `${dirHandle.name}/${nombreLimpio}`;
            mostrarToastGuardado(rutaFinal);
            return { guardadoEnCarpeta: true, ruta: rutaFinal };
        } catch (err) {
            console.warn('Fallback a descarga del navegador:', err?.message || err);
            return descargaClasicaNavegador(blob, nombreLimpio);
        }
    }

    /* --- INTERCEPTOR AUTOMÁTICO DE jsPDF.save() --- */
    function parchearJsPdfSave() {
        const ctor = window.jspdf?.jsPDF || window.jsPDF;
        if (!ctor?.prototype?.save || ctor.prototype.save._catPatched) return;

        const origSave = ctor.prototype.save;
        ctor.prototype.save = function (filename, options) {
            const cfg = leerCfg();
            if (!esCompatible() || !cfg.nombreCarpeta || options?.returnPromise) {
                return origSave.apply(this, arguments);
            }
            try {
                const blob = this.output('blob');
                const nombre = String(filename || 'documento.pdf');
                guardarBlob(blob, nombre);
                return this;
            } catch {
                return origSave.apply(this, arguments);
            }
        };
        ctor.prototype.save._catPatched = true;
    }

    document.addEventListener('DOMContentLoaded', parchearJsPdfSave);
    window.addEventListener('load', parchearJsPdfSave);
    parchearJsPdfSave();

    window.CatAlogoDescargas = {
        esCompatible,
        obtenerEstado: () => {
            const cfg = leerCfg();
            return {
                compatible: esCompatible(),
                tieneCarpeta: Boolean(cfg.nombreCarpeta),
                nombreCarpeta: cfg.nombreCarpeta,
                organizarSubcarpetas: cfg.organizarSubcarpetas
            };
        },
        elegirCarpeta,
        limpiarCarpeta,
        setOrganizarSubcarpetas,
        guardarBlob,
        parchearJsPdfSave
    };
})();
