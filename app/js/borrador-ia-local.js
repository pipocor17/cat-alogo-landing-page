/* ==========================================================================
   MOTOR LOCAL-FIRST DE BORRADO DE FONDOS PRO (@imgly/background-removal)
   - Detección automática de fondo uniforme (estudio/catálogo) sin deformar envases
   - Motor IA de alta precisión (isnet_fp16) para fotos con fondo complejo
   - Limpieza de canal alfa (elimina manchas fantasma y bordes sucios)
   - Auto-recorte + centrado 1:1 (margen 8%), sombra opcional y WebP liviano
   ========================================================================== */
(function () {
    let removeBgFnCache = null;

    async function cargarMotorImgly(onProgress) {
        if (removeBgFnCache) return removeBgFnCache;

        onProgress?.(5, 'Cargando motor de IA local...');
        const cdns = [
            'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm',
            'https://esm.sh/@imgly/background-removal@1.5.5'
        ];

        let ultimoError = null;
        for (const url of cdns) {
            try {
                const mod = await import(/* webpackIgnore: true */ url);
                const fn = mod?.removeBackground || mod?.default;
                if (typeof fn === 'function') {
                    removeBgFnCache = fn;
                    return fn;
                }
            } catch (err) {
                ultimoError = err;
            }
        }
        throw new Error(
            'No se pudo cargar el motor de IA local. Verificá tu conexión a internet para la descarga inicial.' +
            (ultimoError?.message ? ` (${ultimoError.message})` : '')
        );
    }

    function cargarImagen(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            if (/^https?:\/\//i.test(src)) img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('No se pudo leer la imagen del producto.'));
            img.src = src;
        });
    }

    function blobADataUrl(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('Error convirtiendo imagen.'));
            reader.readAsDataURL(blob);
        });
    }

    async function prepararCanvasEntrada(imgSrc, maxLado = 1024) {
        const img = await cargarImagen(imgSrc);
        const natW = img.naturalWidth || img.width || 1;
        const natH = img.naturalHeight || img.height || 1;
        const escala = Math.min(1, maxLado / Math.max(natW, natH));
        const w = Math.max(1, Math.round(natW * escala));
        const h = Math.max(1, Math.round(natH * escala));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        return canvas;
    }

    function canvasABlob(canvas, type = 'image/png') {
        return new Promise((resolve, reject) => {
            canvas.toBlob(
                (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo preparar la imagen.'))),
                type
            );
        });
    }

    /* ======================================================================
       MODO RÁPIDO: RECORTE LIMPIO PARA FOTOS CON FONDO UNIFORME (CATÁLOGO)
       Solo recorre desde los bordes exteriores: jamás perfora brillos ni
       zonas blancas internas del producto.
       ====================================================================== */
    function intentarRecorteFondoUniforme(canvas) {
        const w = canvas.width;
        const h = canvas.height;
        if (w < 16 || h < 16) return null;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;

        // 1. Muestrear el perímetro completo para ver si el fondo es uniforme
        const muestrasR = [];
        const muestrasG = [];
        const muestrasB = [];
        let opacosBorde = 0;

        const agregarMuestra = (x, y) => {
            const idx = (y * w + x) * 4;
            if (d[idx + 3] < 200) return; // ya es transparente
            opacosBorde++;
            muestrasR.push(d[idx]);
            muestrasG.push(d[idx + 1]);
            muestrasB.push(d[idx + 2]);
        };

        for (let x = 0; x < w; x += 2) {
            agregarMuestra(x, 0);
            agregarMuestra(x, h - 1);
        }
        for (let y = 0; y < h; y += 2) {
            agregarMuestra(0, y);
            agregarMuestra(w - 1, y);
        }

        if (opacosBorde < 20) return null;

        muestrasR.sort((a, b) => a - b);
        muestrasG.sort((a, b) => a - b);
        muestrasB.sort((a, b) => a - b);

        const mid = Math.floor(muestrasR.length / 2);
        const bgR = muestrasR[mid];
        const bgG = muestrasG[mid];
        const bgB = muestrasB[mid];

        // Comprobar qué porcentaje del perímetro coincide con el color base
        let coincidentes = 0;
        for (let i = 0; i < muestrasR.length; i++) {
            const dist = Math.abs(muestrasR[i] - bgR) + Math.abs(muestrasG[i] - bgG) + Math.abs(muestrasB[i] - bgB);
            if (dist <= 45) coincidentes++;
        }

        const ratioUniforme = coincidentes / muestrasR.length;
        if (ratioUniforme < 0.88) return null; // No es fondo uniforme -> usar IA

        // 2. Flood-fill (BFS) desde los bordes exteriores
        const total = w * h;
        const visited = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const tolFill = 42;  // tolerancia de color del fondo (suma |dR|+|dG|+|dB|)
        const tolSoft = 95;  // zona de suavizado anti-alias en el borde del producto

        const colorDist = (pIdx) => {
            const i4 = pIdx * 4;
            return Math.abs(d[i4] - bgR) + Math.abs(d[i4 + 1] - bgG) + Math.abs(d[i4 + 2] - bgB);
        };

        const encolarSiFondo = (x, y) => {
            const p = y * w + x;
            if (visited[p]) return;
            const i4 = p * 4;
            if (d[i4 + 3] < 20 || colorDist(p) <= tolFill) {
                visited[p] = 1;
                queue[tail++] = p;
            }
        };

        for (let x = 0; x < w; x++) {
            encolarSiFondo(x, 0);
            encolarSiFondo(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
            encolarSiFondo(0, y);
            encolarSiFondo(w - 1, y);
        }

        while (head < tail) {
            const p = queue[head++];
            const x = p % w;
            const y = (p - x) / w;

            if (x > 0) encolarSiFondo(x - 1, y);
            if (x < w - 1) encolarSiFondo(x + 1, y);
            if (y > 0) encolarSiFondo(x, y - 1);
            if (y < h - 1) encolarSiFondo(x, y + 1);
        }

        // Verificar que quedó un sujeto razonable (entre 3% y 95% de la imagen)
        const bgCount = tail;
        const fgRatio = (total - bgCount) / total;
        if (fgRatio < 0.03 || fgRatio > 0.95) return null;

        // 3. Aplicar transparencia y suavizar 1px de contorno del producto
        for (let p = 0; p < total; p++) {
            if (visited[p]) {
                d[p * 4 + 3] = 0;
            } else {
                const x = p % w;
                const y = (p - x) / w;
                const tocaFondo =
                    (x > 0 && visited[p - 1]) ||
                    (x < w - 1 && visited[p + 1]) ||
                    (y > 0 && visited[p - w]) ||
                    (y < h - 1 && visited[p + w]);

                if (tocaFondo) {
                    const dist = colorDist(p);
                    if (dist < tolSoft) {
                        const factor = Math.max(0, Math.min(1, (dist - tolFill * 0.5) / (tolSoft - tolFill * 0.5)));
                        d[p * 4 + 3] = Math.round(d[p * 4 + 3] * factor);
                    }
                }
            }
        }

        const out = document.createElement('canvas');
        out.width = w;
        out.height = h;
        out.getContext('2d').putImageData(imgData, 0, 0);
        return out.toDataURL('image/png');
    }

    /* ======================================================================
       LIMPIEZA DEL CANAL ALFA (ELIMINA MANCHAS FANTASMA DE LA IA)
       ====================================================================== */
    async function limpiarMascaraAlfaDataUrl(dataUrl) {
        const img = await cargarImagen(dataUrl);
        const w = img.naturalWidth || img.width || 1;
        const h = img.naturalHeight || img.height || 1;

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);

        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;

        // Pasada 1: eliminar ruido débil (< 28) y solidificar interior (> 225)
        const minA = 28;
        const maxA = 225;
        const rango = maxA - minA;
        for (let i = 3; i < d.length; i += 4) {
            const a = d[i];
            if (a <= minA) {
                d[i] = 0;
            } else if (a >= maxA) {
                d[i] = 255;
            } else {
                d[i] = Math.round(((a - minA) / rango) * 255);
            }
        }

        // Pasada 2: quitar píxeles aislados de ruido suelto en el fondo
        const copiaAlpha = new Uint8Array(w * h);
        for (let p = 0; p < copiaAlpha.length; p++) copiaAlpha[p] = d[p * 4 + 3];

        for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
                const p = y * w + x;
                const a = copiaAlpha[p];
                if (a === 0 || a >= 200) continue;

                let vecinos = 0;
                if (copiaAlpha[p - 1] > 40) vecinos++;
                if (copiaAlpha[p + 1] > 40) vecinos++;
                if (copiaAlpha[p - w] > 40) vecinos++;
                if (copiaAlpha[p + w] > 40) vecinos++;
                if (copiaAlpha[p - w - 1] > 40) vecinos++;
                if (copiaAlpha[p - w + 1] > 40) vecinos++;
                if (copiaAlpha[p + w - 1] > 40) vecinos++;
                if (copiaAlpha[p + w + 1] > 40) vecinos++;

                if (vecinos < 3) d[p * 4 + 3] = 0;
            }
        }

        ctx.putImageData(imgData, 0, 0);
        return canvas.toDataURL('image/png');
    }

    function detectarBoundingBoxTransparente(ctx, width, height) {
        const data = ctx.getImageData(0, 0, width, height).data;
        let minX = width, minY = height, maxX = -1, maxY = -1;

        for (let y = 0; y < height; y++) {
            const rowOffset = y * width * 4;
            for (let x = 0; x < width; x++) {
                if (data[rowOffset + x * 4 + 3] > 32) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }

        if (maxX < minX || maxY < minY) {
            return { x: 0, y: 0, w: width, h: height };
        }
        return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
    }

    async function quitarFondoLocal(imgSrc, onProgress = null, opciones = {}) {
        onProgress?.(8, 'Analizando imagen...');
        const canvasEntrada = await prepararCanvasEntrada(imgSrc, 1024);

        // 1. Si es foto de estudio/catálogo con fondo uniforme, recorte instantáneo exacto
        if (!opciones.forzarIA) {
            const recorteUniforme = intentarRecorteFondoUniforme(canvasEntrada);
            if (recorteUniforme) {
                onProgress?.(100, '¡Fondo uniforme eliminado con precisión!');
                return recorteUniforme;
            }
        }

        // 2. Para fondos complejos, usar IA local de alta precisión (isnet_fp16)
        const removeBackground = await cargarMotorImgly(onProgress);
        const blobEntrada = await canvasABlob(canvasEntrada, 'image/png');

        const ejecutarModelo = async (modelo) => {
            return await removeBackground(blobEntrada, {
                model: modelo,
                output: { format: 'image/png', quality: 0.95 },
                progress: (key, current, total) => {
                    if (!onProgress) return;
                    const k = String(key || '').toLowerCase();
                    const ratio = total > 0 ? Math.min(1, current / total) : 0;
                    if (k.includes('fetch')) {
                        const pct = Math.max(12, Math.min(82, Math.round(12 + ratio * 70)));
                        onProgress(pct, `Descargando motor IA HD por única vez (${Math.round(ratio * 100)}%)...`);
                    } else {
                        const pct = Math.max(84, Math.min(96, Math.round(84 + ratio * 12)));
                        onProgress(pct, 'Recortando sujeto con IA HD...');
                    }
                }
            });
        };

        let pngBlob;
        try {
            pngBlob = await ejecutarModelo('isnet_fp16');
        } catch (errFp16) {
            console.warn('Fallback a isnet_quint8 por memoria/entorno:', errFp16);
            pngBlob = await ejecutarModelo('isnet_quint8');
        }

        onProgress?.(98, 'Limpiando bordes del recorte...');
        const rawDataUrl = await blobADataUrl(pngBlob);
        const limpioDataUrl = await limpiarMascaraAlfaDataUrl(rawDataUrl);

        onProgress?.(100, '¡Recorte completado!');
        return limpioDataUrl;
    }

    async function procesarRecorteEstudio(dataUrlTransparente, opciones = {}) {
        const {
            fondo = 'transparent',
            autoCentrar = true,
            margenPct = 8,
            sombraSuave = false,
            formato = 'image/webp',
            calidad = 0.88,
            maxLado = 900
        } = opciones;

        const img = await cargarImagen(dataUrlTransparente);
        const srcW = img.naturalWidth || img.width || 1;
        const srcH = img.naturalHeight || img.height || 1;

        const tmpCanvas = document.createElement('canvas');
        tmpCanvas.width = srcW;
        tmpCanvas.height = srcH;
        const tmpCtx = tmpCanvas.getContext('2d', { willReadFrequently: true });
        tmpCtx.drawImage(img, 0, 0);

        const bbox = autoCentrar
            ? detectarBoundingBoxTransparente(tmpCtx, srcW, srcH)
            : { x: 0, y: 0, w: srcW, h: srcH };

        let outW, outH, drawX, drawY, drawW, drawH;

        if (autoCentrar) {
            const lado = Math.max(400, Math.min(maxLado, Math.max(bbox.w, bbox.h, 720)));
            outW = lado;
            outH = lado;
            const pad = Math.round(lado * (Math.max(0, Math.min(25, margenPct)) / 100));
            const avail = Math.max(10, lado - pad * 2);
            const scale = Math.min(avail / bbox.w, avail / bbox.h);
            drawW = Math.round(bbox.w * scale);
            drawH = Math.round(bbox.h * scale);
            drawX = Math.round((outW - drawW) / 2);
            drawY = Math.round((outH - drawH) / 2);
        } else {
            const scale = Math.min(1, maxLado / Math.max(srcW, srcH));
            outW = Math.max(1, Math.round(srcW * scale));
            outH = Math.max(1, Math.round(srcH * scale));
            drawX = 0;
            drawY = 0;
            drawW = outW;
            drawH = outH;
        }

        const outCanvas = document.createElement('canvas');
        outCanvas.width = outW;
        outCanvas.height = outH;
        const ctx = outCanvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        // 1. Fondo (si no es transparente)
        if (fondo && fondo !== 'transparent') {
            if (String(fondo).includes('gradient')) {
                const g = ctx.createLinearGradient(0, 0, outW, outH);
                g.addColorStop(0, '#dcfce7');
                g.addColorStop(1, '#86efac');
                ctx.fillStyle = g;
            } else {
                ctx.fillStyle = fondo;
            }
            ctx.fillRect(0, 0, outW, outH);
        }

        // 2. Sombra suave de estudio opcional
        ctx.save();
        if (sombraSuave) {
            ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
            ctx.shadowBlur = Math.round(Math.max(outW, outH) * 0.032);
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = Math.round(Math.max(outW, outH) * 0.018);
        }
        ctx.drawImage(tmpCanvas, bbox.x, bbox.y, bbox.w, bbox.h, drawX, drawY, drawW, drawH);
        ctx.restore();

        // 3. Exportar en WebP liviano (con fallback seguro a PNG)
        if (formato === 'image/webp') {
            const webp = outCanvas.toDataURL('image/webp', calidad);
            if (webp && webp.startsWith('data:image/webp')) return webp;
        }
        return outCanvas.toDataURL('image/png');
    }

    window.CatAlogoBgRemover = {
        quitarFondoLocal,
        procesarRecorteEstudio
    };
})();

