// Real React + Socket.IO + isolated guest-demo server. No accounts or funds.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.MOBILE_ARENA_TEST_ORIGIN || 'http://127.0.0.1:5176';
const api = 'http://127.0.0.1:5071';
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE
    ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) });

function wireMessages(page) {
    const sent = [], received = [];
    const read = into => ({ payload }) => {
        const packet = String(payload);
        if (!packet.startsWith('42[')) return;
        try { into.push(JSON.parse(packet.slice(2))); } catch { /* not an event */ }
    };
    page.on('websocket', socket => {
        socket.on('framesent', read(sent));
        socket.on('framereceived', read(received));
    });
    return { sent, received };
}
async function until(predicate, description) {
    const deadline = Date.now() + 12000;
    do {
        if (predicate()) return;
        await new Promise(resolve => setTimeout(resolve, 40));
    } while (Date.now() < deadline);
    throw new Error(description);
}
const modes = [
    { mode: 'slither', path: '/slither-game', size: { width: 390, height: 844 } },
    { mode: 'agar', path: '/game', size: { width: 390, height: 844 } },
    { mode: 'surviv', path: '/surviv-game', size: { width: 844, height: 390 } },
];
const point = (x, y, id = 1) => ({ x: Math.round(x), y: Math.round(y), id });
try {
    for (const { mode, path, size } of modes) {
        const res = await fetch(`${api}/api/guest-demo/session`, { method: 'POST' });
        assert.ok(res.ok, `local guest session: ${res.status}`);
        const session = await res.json();
        const context = await browser.newContext({ viewport: size, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
        await context.route('**/*', route =>
            [origin, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
        await context.addInitScript(({ session, mode }) => {
            sessionStorage.setItem('arenifi_guest_demo', JSON.stringify({ ...session, mode }));
        }, { session, mode });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const { sent, received } = wireMessages(page);
        await page.goto(origin + path);
        await until(() => received.some(([event]) => event === 'welcome'), `${mode} did not join`);
        const leaderboard = page.getByRole('region', { name: 'Leaderboard' });
        await leaderboard.waitFor();
        assert.equal(await leaderboard.getAttribute('class'), 'arena-leaderboard');
        assert.ok(await leaderboard.locator('li:visible').count() <= 4, `${mode} mobile leaderboard is compact`);
        if (mode === 'surviv') {
            const map = page.getByRole('dialog', { name: 'Full match map' });
            await page.getByRole('button', { name: 'Map', exact: true }).click();
            await map.waitFor();
            assert.equal(await map.locator('.surviv-full-map-shell').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(27, 27, 34)');
            await map.getByRole('button', { name: 'Close map' }).click();
            await map.waitFor({ state: 'hidden' });
        }
        assert.equal(await page.getByRole('region', { name: 'Match chat' }).count(), 0);
        const cdp = await context.newCDPSession(page);
        const touch = (type, touchPoints = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
        const sees = (from, type, predicate) => sent.slice(from).some(([event, data]) => event === type && predicate(data));
        if (mode === 'slither') {
            const boost = page.getByRole('button', { name: 'Boost', exact: true });
            await boost.waitFor();
            const boostRect = await boost.boundingBox();
            const boostPoint = point(boostRect.x + boostRect.width / 2, boostRect.y + boostRect.height / 2, 2);
            const left = point(65, 420), up = point(195, 295), down = point(195, 535);
            let from = sent.length;
            await touch('touchStart', [left]);
            await until(() => sees(from, 'slitherInput', data => data.dx < -3 && !data.boost), 'Slither steer left');
            await touch('touchStart', [left, boostPoint]);
            await until(() => sees(from, 'slitherInput', data => data.boost), 'Slither boost while steering');
            await touch('touchEnd', [boostPoint]);
            await touch('touchMove', [up]);
            await until(() => sees(from, 'slitherInput', data => data.dy < -3 && !data.boost), 'steering survives boost release');
            await touch('touchEnd');

            const cashOut = page.locator('.game-cashout-btn');
            const replay = page.getByRole('button', { name: 'Play Again' });
            await cashOut.locator('visible=true').or(replay).first().waitFor();
            if (!await replay.isVisible()) {
                const cashRect = await cashOut.boundingBox();
                await touch('touchStart', [point(cashRect.x + cashRect.width / 2, cashRect.y + cashRect.height / 2, 3)]);
                try {
                    await cashOut.and(page.locator('.game-cashout-btn--holding')).or(replay).first().waitFor({ timeout: 5000 });
                    await replay.waitFor({ timeout: 12000 });
                } catch (error) {
                    const recent = sent.filter(([event]) => event === 'cashOut' || event === 'cashOutHold');
                    throw new Error(`Slither result did not appear after a simulated hold; events: ${JSON.stringify(recent)}`, { cause: error });
                } finally {
                    await touch('touchEnd');
                }
            }
            await replay.tap();
            await until(() => received.filter(([event]) => event === 'welcome').length === 2, 'Slither replay did not join');
            await boost.waitFor();
            from = sent.length;
            await touch('touchStart', [down]);
            await until(() => sees(from, 'slitherInput', data => data.dy > 3 && !data.boost), 'Slither lost steering after replay');
            await touch('touchEnd');
        } else if (mode === 'agar') {
            await page.getByRole('button', { name: 'Split', exact: true }).waitFor();
            const from = sent.length;
            await touch('touchStart', [point(75, 420)]);
            await until(() => sees(from, '0', data => data.x < -70), 'Agar steer left');
            await touch('touchCancel');
            await until(() => sees(from, '0', data => data.x === 0 && data.y === 0), 'Agar stops on pointercancel');
            await page.getByRole('button', { name: 'Split', exact: true }).tap();
            await until(() => sent.slice(from).some(([event]) => event === '2'), 'Agar split reaches the socket');
        } else {
            const move = page.getByRole('application', { name: 'Move', exact: true });
            const aim = page.getByRole('application', { name: 'Aim and fire' });
            await move.waitFor();
            const m = await move.boundingBox(), a = await aim.boundingBox();
            const start = point(m.x + m.width * .42, m.y + m.height / 2);
            const moved = point(start.x + 29, start.y);
            const aimStart = point(a.x + a.width * .42, a.y + a.height / 2, 2);
            const aimed = point(aimStart.x + 29, aimStart.y, 2);
            let from = sent.length;
            await touch('touchStart', [start]);
            await touch('touchMove', [moved]);
            await until(() => sees(from, 'survivInput', data => data.dx > .4 && !data.shooting), 'Surviv moves without firing');
            await touch('touchStart', [moved, aimStart]);
            await touch('touchMove', [moved, aimed]);
            await until(() => sees(from, 'survivInput', data => data.dx > .4 && data.shooting), 'Surviv move and fire together');
            from = sent.length;
            await page.evaluate(() => window.dispatchEvent(new Event('orientationchange')));
            await until(() => sees(from, 'survivInput', data => !data.dx && !data.dy && !data.shooting), 'Surviv releases both sticks');
            await touch('touchCancel');
        }
        assert.deepEqual(errors, [], `${mode} browser errors`);
        console.log(`${mode}: real mobile inputs and hidden chat verified`);
        await context.close();
    }
} finally {
    await browser.close();
}
