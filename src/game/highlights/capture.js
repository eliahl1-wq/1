// Only renderers can submit frames, after their privacy-safe world pass.
const captures = new WeakMap();
export const CLIP_LENGTHS = [5, 10, 15];
const MAX_BYTES = 12 * 1024 * 1024;
const FPS = 24;
const MIME_TYPES = ['video/webm;codecs=vp8', 'video/mp4', 'video/webm'];

export function highlightSupported(env = globalThis) {
    return typeof env.HTMLCanvasElement?.prototype.captureStream === 'function'
        && typeof env.MediaRecorder === 'function';
}

export function getClipCrop(width, height, outputW, outputH, x = 0.5, y = 0.5) {
    const ratio = outputW / outputH;
    const w = Math.min(width, height * ratio);
    const h = Math.min(height, width / ratio);
    return [
        Math.max(0, Math.min(width - w, width * x - w / 2)),
        Math.max(0, Math.min(height - h, height * y - h / 2)),
        w, h,
    ];
}

export function isHighlightWorld(canvas) {
    return captures.has(canvas);
}

export function submitHighlightFrame(canvas, x, y) {
    captures.get(canvas)?.frame(x, y);
}

export function startHighlight({ source, portrait, seconds, mobile, mode, onComplete, env = globalThis }) {
    if (!highlightSupported(env) || !source || captures.has(source) || !CLIP_LENGTHS.includes(seconds)) {
        throw new Error('Clip recording is unavailable.');
    }

    const output = env.document.createElement('canvas');
    const [short, long] = mobile ? [360, 640] : [540, 960];
    output.width = portrait ? short : long;
    output.height = portrait ? long : short;
    const ctx = output.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Could not create a clip canvas.');

    // Render one backing surface at bounded resolution, with no tab/screen/audio capture.
    const stream = output.captureStream(FPS);
    const tracks = stream.getTracks();
    const releaseTracks = () => tracks.forEach(track => track.stop());
    let recorder;
    try {
        const mimeType = MIME_TYPES.find(type => env.MediaRecorder.isTypeSupported?.(type));
        recorder = new env.MediaRecorder(stream, {
            ...(mimeType && { mimeType }),
            videoBitsPerSecond: mobile ? 1_600_000 : 3_000_000,
        });
    } catch (error) {
        releaseTracks();
        throw error;
    }

    const chunks = [];
    let bytes = 0, frames = 0, lastFrame = 0, lastWorld = 0, slowFrames = 0, slowCopies = 0;
    let stopping = false, disposed = false, timer, watchdog, finalizeTimer, notice = '';
    const clock = () => env.performance.now();
    const detach = () => {
        if (captures.get(source) === session) captures.delete(source);
        env.clearTimeout(timer);
        env.clearInterval(watchdog);
    };
    const finish = (result) => {
        if (disposed) return;
        disposed = true;
        detach();
        env.clearTimeout(finalizeTimer);
        recorder.ondataavailable = recorder.onstop = recorder.onerror = null;
        if (recorder.state !== 'inactive') {
            try { recorder.stop(); } catch { /* an ended track can stop the recorder */ }
        }
        releaseTracks();
        chunks.length = 0;
        output.width = output.height = 1;
        if (result) onComplete(result);
    };
    const session = {
        stop(reason = '') {
            if (disposed || stopping) return;
            stopping = true;
            notice = reason;
            detach();
            try {
                if (recorder.state !== 'inactive') recorder.stop();
                finalizeTimer = env.setTimeout(() => finish({ note: 'The browser could not finish this clip.' }), 1500);
            } catch {
                finish({ note: 'The browser could not finish this clip.' });
            }
        },
        dispose() { finish(); },
        frame(x, y) {
            if (disposed || stopping || !source.width || !source.height) return;
            const now = clock();
            if (lastWorld) {
                slowFrames = Math.max(0, slowFrames + (now - lastWorld > 48 ? 1 : -1));
            }
            lastWorld = now;
            if (slowFrames >= 10) {
                session.stop('Recording stopped to keep the game responsive.');
                return;
            }
            if (lastFrame && now - lastFrame < 1000 / FPS - 2) return;
            lastFrame = now;
            try {
                const crop = getClipCrop(source.width, source.height, output.width, output.height, x, y);
                ctx.drawImage(source, ...crop, 0, 0, output.width, output.height);
                ctx.fillStyle = 'rgba(13,11,21,.78)';
                ctx.fillRect(12, 12, 124, 29);
                ctx.fillStyle = '#d1bfff';
                ctx.font = '600 11px system-ui, sans-serif';
                ctx.fillText('ARENIFI', 20, 30);
                ctx.fillStyle = '#fff';
                ctx.font = '500 10px system-ui, sans-serif';
                ctx.fillText(mode, 69, 30, 60);
                frames++;
                slowCopies = Math.max(0, slowCopies + (clock() - now > 9 ? 1 : -1));
                if (slowCopies >= 5) session.stop('Recording stopped to keep the game responsive.');
            } catch {
                finish({ note: 'This gameplay surface cannot be recorded in this browser.' });
            }
        },
    };
    recorder.ondataavailable = ({ data }) => {
        if (!data?.size || disposed) return;
        bytes += data.size;
        if (bytes > MAX_BYTES) {
            finish({ note: 'The clip exceeded the browser memory limit.' });
            return;
        }
        chunks.push(data);
    };
    recorder.onstop = () => {
        const mime = recorder.mimeType || chunks[0]?.type || 'video/webm';
        const clip = bytes && frames >= 6 ? new env.Blob(chunks, { type: mime }) : null;
        finish({ clip, note: notice || (!clip ? 'Not enough gameplay was captured. Try a longer clip.' : '') });
    };
    recorder.onerror = () => finish({ note: 'Recording stopped because the video encoder was unavailable.' });
    try {
        recorder.start(250);
        captures.set(source, session);
        timer = env.setTimeout(() => session.stop(), seconds * 1000);
        const startedAt = clock();
        watchdog = env.setInterval(() => {
            if (clock() - (lastWorld || startedAt) > 1250) session.stop('Recording stopped when gameplay paused.');
        }, 500);
        return session;
    } catch (error) {
        finish();
        throw error;
    }
}
