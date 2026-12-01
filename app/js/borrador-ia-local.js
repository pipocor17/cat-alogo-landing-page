/* ==========================================================================
   MOTOR LOCAL-FIRST DE BORRADO DE FONDOS CON IA (@imgly/background-removal)
   - 100% local en navegador (WebAssembly), $0 siempre, sin API Keys
   - Pre-redimensiona a 1024px para máxima velocidad y bajo consumo de RAM
   - Auto-recorte de bordes transparentes + centrado 1:1 (margen 8%)
   - Sombra de estudio suave y compresión automática a WebP liviano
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

    async function prepararBlobEntrada(imgSrc, maxLado = 1024) {
        const img = await cargarImagen(imgSrc);
        const natW = img.naturalWidth || img.width || 1;
        const natH = img.naturalHeight || img.height || 1;
        const escala = Math.min(1, maxLado / Math.max(natW, natH));
        const w = Math.max(1, Math.round(natW * escala));
        const h = Math.max(1, Math.round(natH * escala));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);

        return new Promise((resolve, reject) => {
            canvas.toBlob(
                (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo preparar la imagen.'))),
                'image/png'
            );
        });
    }

    function detectarBoundingBoxTransparente(ctx, width, height) {
        const data = ctx.getImageData(0, 0, width, height).data;
        let minX = width, minY = height, maxX = -1, maxY = -1;

        for (let y = 0; y < height; y++) {
            const rowOffset = y * width * 4;
            for (let x = 0; x < width; x++) {
                if (data[rowOffset + x * 4 + 3] > 15) {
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

    async function quitarFondoLocal(imgSrc, onProgress = null) {
        const removeBackground = await cargarMotorImgly(onProgress);
        onProgress?.(10, 'Preparando imagen...');
        const blobEntrada = await prepararBlobEntrada(imgSrc, 1024);

        const pngBlob = await removeBackground(blobEntrada, {
            model: 'isnet_quint8',
            output: { format: 'image/png', quality: 0.92 },
            progress: (key, current, total) => {
                if (!onProgress) return;
                const k = String(key || '').toLowerCase();
                const ratio = total > 0 ? Math.min(1, current / total) : 0;
                if (k.includes('fetch')) {
                    const pct = Math.max(12, Math.min(82, Math.round(12 + ratio * 70)));
                    onProgress(pct, `Descargando motor IA por única vez (${Math.round(ratio * 100)}%)...`);
                } else {
                    const pct = Math.max(84, Math.min(98, Math.round(84 + ratio * 14)));
                    onProgress(pct, 'Recortando sujeto con IA...');
                }
            }
        });

        onProgress?.(100, '¡Recorte completado!');
        return await blobADataUrl(pngBlob);
    }

    async function procesarRecorteEstudio(dataUrlTransparente, opciones = {}) {
        const {
            fondo = 'transparent',
            autoCentrar = true,
            margenPct = 8,
            sombraSuave = false,
            formato = 'image/webp',
            calidad = 0.86,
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

