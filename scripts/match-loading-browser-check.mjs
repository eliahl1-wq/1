// Drives actual game routes with a local, manually stepped Socket.IO handshake.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.EXTERNAL_UI_ORIGIN || 'http://127.0.0.1:5179';
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) });
try {
    for (const [mode, route, viewport] of [['Agar', '/game', { width: 1440, height: 900 }],
        ['Slither', '/slither-game', { width: 390, height: 844 }], ['Surviv', '/surviv-game', { width: 844, height: 390 }]]) {
        const page = await browser.newPage({ viewport, reducedMotion: mode === 'Surviv' ? 'reduce' : 'no-preference' });
        page.setDefaultTimeout(15_000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.addInitScript(mode => {
            localStorage.setItem('token', 'match-loading-fixture');
            localStorage.setItem('current_game_mode', mode.toLowerCase());
            localStorage.setItem('selected_entry_fee', '5');
        }, mode);
        await page.route('**/*', request => {
            const url = new URL(request.request().url());
            if (url.pathname === '/ready') return request.fulfill({ json: { ready: true, status: 'ready' } });
            if (url.pathname === '/api/me') return request.fulfill({ json: { id: 'fixture', username: 'Loading test', balanceUsd: 50, balanceSol: 0.5, solPrice: 100 } });
            if (url.pathname.startsWith('/api/')) return request.fulfill({ json: {} });
            return url.origin === origin ? request.continue() : request.abort();
        });
        let channel;
        await page.routeWebSocket('**/socket.io/**', ws => {
            ws.onMessage(msg => { if (typeof msg === 'string' && msg.startsWith('40')) channel = ws; });
            ws.send(`0${JSON.stringify({ sid: 'fixture-engine', upgrades: [], pingInterval: 25000, pingTimeout: 20000, maxPayload: 1000000 })}`);
        });
        await page.goto(`${origin}${route}`);
        const panel = page.getByRole('region', { name: mode, exact: true });
        await panel.getByRole('heading', { name: 'Connecting to the arena' }).waitFor();
        assert.equal(await panel.locator('[aria-current=step]').textContent(), 'Connect');
        // Wait until the default Socket.IO namespace requests its connection acknowledgment.
        for (let i = 0; !channel && i < 80; i++) await new Promise(resolve => setTimeout(resolve, 50));
        assert.ok(channel, `${mode} requested a game connection`);
        channel.send('40{"sid":"fixture-namespace"}');
        await panel.getByRole('heading', { name: 'Checking your entry' }).waitFor();
        assert.equal(await panel.locator('[aria-current=step]').textContent(), 'Check entry');
        channel.send(`42${JSON.stringify(['joinProgress', { message: `Preparing the ${mode} arena…` }])}`);
        await panel.getByRole('heading', { name: 'Getting the arena ready' }).waitFor();
        assert.equal(await panel.locator('[aria-current=step]').textContent(), 'Enter arena');
        assert.ok(await panel.evaluate(el => {
            const rect = el.getBoundingClientRect();
            return rect.left >= 0 && rect.right <= innerWidth && rect.height <= innerHeight && el.scrollWidth <= el.clientWidth + 1;
        }), `${mode} panel fits its viewport`);
        assert.equal(await page.getByText('T CHAT - HOLD Y EMOTES', { exact: true }).count(), 0);
        if (mode === 'Surviv') assert.equal(await panel.locator('.match-signal').evaluate(el => getComputedStyle(el, '::before').animationName), 'none');
        if (process.env.GAME_LIBRARY_SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.GAME_LIBRARY_SCREENSHOT_DIR}/${mode}-loading.png` });
        assert.deepEqual(errors, []);
        await page.close();
    }
    console.log('Agar, Slither and Surviv share real connection stages; desktop, portrait, landscape and reduced motion passed.');
} finally { await browser.close(); }
