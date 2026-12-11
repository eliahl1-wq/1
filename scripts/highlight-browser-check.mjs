// Real React/client renderers + isolated local Socket.IO guest arena, never production funds.
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:5176';
const api = 'http://127.0.0.1:5071';
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE
    ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) });

try {
    for (const [mode, path, mobile] of [
        ['agar', '/game', false],
        ['slither', '/slither-game', true],
        ['surviv', '/surviv-game', true],
    ]) {
        const response = await fetch(api + '/api/guest-demo/session', { method: 'POST' });
        assert.ok(response.ok, 'isolated guest server ready');
        const session = await response.json();
        const context = await browser.newContext({
            viewport: mobile ? { width: 844, height: 390 } : { width: 1280, height: 720 },
            deviceScaleFactor: mobile ? 2 : 1, hasTouch: mobile, isMobile: mobile, acceptDownloads: true,
        });
        await context.route('**/*', route =>
            [origin, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
        await context.addInitScript(({ session, mode }) => {
            if (mode !== 'agar') sessionStorage.setItem('arenifi_guest_demo', JSON.stringify({ ...session, mode }));
            const log = window.capturedGameplay = [];
            const contextProto = CanvasRenderingContext2D.prototype;
            const { fillText, drawImage, fillRect } = contextProto;
            const lines = new WeakMap();
            const isGame = canvas => canvas.classList?.contains('gameplay-cursor-surface');
            contextProto.fillRect = function (x, y, w, h) {
                if (isGame(this.canvas) && x === 0 && y === 0 && w >= 300 && h >= 250) lines.set(this.canvas, []);
                return fillRect.apply(this, arguments);
            };
            contextProto.fillText = function (t) {
                if (lines.has(this.canvas)) lines.get(this.canvas).push(String(t));
                return fillText.apply(this, arguments);
            };
            contextProto.drawImage = function (source) {
                if (arguments.length === 9 && isGame(source) && !this.canvas.isConnected && log.length < 400) {
                    log.push({ labels: [...(lines.get(source) || [])], w: this.canvas.width, h: this.canvas.height });
                }
                return drawImage.apply(this, arguments);
            };
        }, { session, mode });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(origin + (mode === 'agar' ? '/agar' : path));
        if (mode === 'agar') {
            await page.locator('.guest-banner').getByRole('button', { name: 'Play Free Demo' }).click();
            await page.waitForURL(origin + path);
        }
        const clips = page.getByRole('button', { name: 'Clips', exact: true });
        await clips.waitFor({ timeout: 15000 });
        assert.equal(await page.evaluate(() => window.capturedGameplay.length), 0);

        const sampleFrames = () => page.evaluate(() => new Promise(resolve => {
            const deltas = [];
            let previous = 0;
            const startedAt = performance.now();
            function raf(now) {
                if (previous) deltas.push(now - previous);
                previous = now;
                if (now - startedAt < 1000) requestAnimationFrame(raf);
                else {
                    deltas.sort((a, b) => a - b);
                    resolve(Math.round(deltas[Math.floor(deltas.length * 0.95)] * 10) / 10);
                }
            }
            requestAnimationFrame(raf);
        }));
        const baseline = await sampleFrames();
        await clips.click();
        const portrait = mode !== 'surviv';
        await page.getByLabel('Format', { exact: true }).selectOption(portrait ? 'portrait' : 'landscape');
        await page.getByLabel('Length', { exact: true }).selectOption('5');
        await page.getByRole('button', { name: 'Start recording' }).click();
        const recording = await sampleFrames();
        await page.waitForFunction(() => window.capturedGameplay.length >= 12, undefined, { timeout: 8000 });
        if (mode === 'agar') {
            // End an actual simulated round and preview from the result.
            const cashout = page.locator('.game-cashout-btn').filter({ visible: true });
            await cashout.waitFor();
            const point = await cashout.boundingBox();
            await page.mouse.move(point.x + point.width / 2, point.y + point.height / 2);
            await page.mouse.down();
            await page.getByRole('button', { name: 'Save highlight' }).waitFor({ timeout: 12000 });
            await page.mouse.up();
            await page.getByRole('button', { name: 'Save highlight' }).click();
        } else {
            await page.getByRole('button', { name: 'Preview', exact: true }).click({ timeout: 9000 });
        }
        const preview = page.getByRole('dialog', { name: 'Gameplay clip preview' });
        await preview.waitFor();
        const video = preview.locator('video');
        await video.evaluate(video => {
            if (video.readyState >= 2 && video.videoWidth) return;
            return new Promise((resolve, reject) => {
                video.addEventListener('loadeddata', resolve, { once: true });
                video.addEventListener('error', () => reject(new Error('Could not decode exported video')), { once: true });
                setTimeout(() => reject(new Error('Timed out loading clip')), 8000);
            });
        });
        assert.deepEqual(await video.evaluate(v => [v.videoWidth, v.videoHeight]), portrait
            ? (mobile ? [360, 640] : [540, 960]) : [640, 360]);
        const downloadPromise = page.waitForEvent('download');
        await preview.getByRole('link', { name: 'Download video' }).click();
        const download = await downloadPromise;
        assert.match(download.suggestedFilename(), /^arenifi-.*-highlight\.(webm|mp4)$/);
        assert.equal(await download.failure(), null);
        const frames = await page.evaluate(() => capturedGameplay);
        assert.ok(frames.length <= 135, 'bounded frame cadence');
        assert.ok(frames.every(frame => frame.labels.every(label => mode === 'surviv' || label === '')),
            'Agar/Slither capture point excludes all world text');
        if (mode === 'surviv') {
            assert.ok(frames.every(frame => frame.labels.every(label => !/^\$\d|^x\d{3,}/.test(label))),
                'Surviv capture point excludes numeric money labels');
        }
        assert.deepEqual(errors, [], mode + ' page errors');
        await preview.getByRole('button', { name: 'Close preview' }).click();
        await wait(100);
        assert.equal(await page.evaluate(() => capturedGameplay.length), frames.length, 'capture has stopped');
        await context.close();
        console.log(`${mode} ${mobile ? 'touch viewport' : 'desktop'}: ${frames.length} real frames, playback/download OK; RAF p95 ${baseline}ms idle, ${recording}ms recording`);
    }
} finally {
    await browser.close();
}
