// UI fixture only. No live Clash Royale, Arenifi accounts or real balances.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.EXTERNAL_UI_ORIGIN || 'http://127.0.0.1:5179';
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) });
const profile = { tag: '#P0Y', name: 'Fixture Player', trophies: 1234, clan: 'Fixture Clan', verifiedAt: new Date().toISOString() };
const stats = { wins: 0, draws: 0, losses: 0, winRate: null };
const roomId = '12345678-1234-4abc-8def-123456789abc';
const roomUrl = `${origin}/external-games/room/${roomId}`;
try {
    for (const kind of ['ordinary', 'denied', 'outsider', 'tester', 'admin']) {
        const page = await browser.newPage({ viewport: kind === 'tester' ? { width: 390, height: 844 } : { width: 1440, height: 900 } });
        const errors = [], externalCalls = [];
        let linked = false, phase = null;
        page.on('pageerror', error => errors.push(error.message));
        await page.addInitScript(() => localStorage.setItem('token', 'ui-fixture-token'));
        await page.route('**/*', route => {
            const req = route.request(), url = new URL(req.url());
            if (url.pathname === '/ready') return route.fulfill({ json: { ready: true, status: 'ready' } });
            if (url.pathname === '/api/me') return route.fulfill({ json: { id: 'fixture', username: 'Tester', balanceSol: 0, solPrice: 100,
                ...(kind !== 'ordinary' ? { externalGamesAccess: true } : {}), isAdmin: kind === 'admin' } });
            if (url.pathname.startsWith('/api/external-games/')) {
                assert.equal(req.headers().authorization, 'Bearer ui-fixture-token');
                const path = url.pathname.replace('/api/external-games', '');
                externalCalls.push(path);
                if (kind === 'denied' || kind === 'outsider' && url.searchParams.has('room')) return route.fulfill({ status: 404, json: {} });
                if (path === '/profile') return route.fulfill({ json: profile });
                if (path === '/link') { linked = true; return route.fulfill({ json: profile }); }
                if (path === '/queue') { phase = req.method() === 'POST' ? 'ready' : null; return route.fulfill({ json: {} }); }
                if (path.endsWith('/ready')) { phase = 'battle'; return route.fulfill({ json: {} }); }
                if (path === '/admin/access') return route.fulfill({ json: req.method() === 'POST' ? { username: 'Opponent', active: true } : [{ _id: 'tester', username: 'Opponent' }] });
                if (path === '/admin') return route.fulfill({ json: { matches: [], queued: [], links: [], audit: [], paused: false, provider: { status: 'ok' } } });
                return route.fulfill({ json: { self: 'fixture', admin: kind === 'admin', profile: linked || kind === 'admin' ? profile : null, canQueue: true, matchmaking: kind === 'tester',
                    configured: true, tokenVerification: true, history: [], stats, match: phase ? { id: roomId, state: phase, ready: [],
                        players: [{ id: 'fixture', ...profile }, { id: 'other', ...profile, tag: '#Q2L', name: 'Other Player' }], hostId: 'fixture',
                        deadline: new Date(Date.now() + 45_000).toISOString(), battleUntil: new Date(Date.now() + 45_000).toISOString() } : null } });
            }
            if (url.pathname.startsWith('/api/')) return route.fulfill({ json: {} });
            return url.origin === origin ? route.continue() : route.abort();
        });
        await page.goto(['ordinary', 'outsider'].includes(kind) ? roomUrl : `${origin}/external-games`);
        if (kind === 'ordinary' || kind === 'denied') {
            await page.waitForURL(`${origin}/`);
            await page.locator('nav.topbar').waitFor();
            assert.equal(await page.locator('.external-page').count(), 0);
            if (kind === 'ordinary') {
                assert.equal(await page.getByRole('button', { name: 'External Games', exact: true }).count(), 0);
                assert.deepEqual(externalCalls, []);
            } else assert.ok(externalCalls.length > 0 && externalCalls.every(path => path === '/state'));
        } else if (kind === 'outsider') {
            await page.getByRole('alert').filter({ hasText: 'This match room is not available to your account.' }).waitFor();
            assert.equal(await page.locator('.external-room').count(), 0);
        } else if (kind === 'tester') {
            await page.getByRole('button', { name: 'Connect account' }).click();
            await page.getByRole('textbox', { name: 'Player tag' }).fill('#P0Y');
            await page.getByRole('button', { name: 'Look up profile' }).click();
            await page.getByLabel('In-game API token').fill('fixtureonly');
            await page.getByRole('button', { name: 'Verify & connect' }).click();
            await page.getByRole('button', { name: 'Find Free Play match' }).click();
            await page.waitForURL(roomUrl);
            await page.getByRole('button', { name: 'Accept match' }).click();
            await page.getByRole('heading', { name: 'Battle window', exact: true }).waitFor();
            await page.reload();
            await page.getByRole('heading', { name: 'Battle window', exact: true }).waitFor();
            await page.getByRole('button', { name: 'Copy match room link' }).click();
            await page.getByText(/^(Copied|Copy manually)$/).first().waitFor();
            phase = 'completed';
            await page.getByRole('heading', { name: 'Match result' }).waitFor();
            await page.getByRole('link', { name: 'Back to matchmaking' }).click();
            assert.equal(page.url(), `${origin}/external-games`);
            assert.equal(await page.getByText('Internal operations', { exact: true }).count(), 0);
            assert.ok(await page.locator('.external-page').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        } else {
            await page.getByRole('button', { name: 'Find Free Play match' }).waitFor();
            assert.equal(await page.getByLabel('Opponent’s Clash Royale player tag').count(), 0);
            await page.getByLabel('Arenifi username').fill('Opponent');
            await page.getByRole('button', { name: 'Approve tester' }).click();
            await page.getByText('Opponent: access granted.').waitFor();
            await page.getByText('Internal operations', { exact: true }).click();
            await page.getByRole('button', { name: 'Load review' }).click();
            await page.getByRole('button', { name: 'Pause matchmaking' }).waitFor();
        }
        assert.deepEqual(errors, []);
        await page.close();
    }
    console.log('External Games: route and participant privacy, mobile linking/queue/ready/reload/result and admin tester approval passed.');
} finally { await browser.close(); }
