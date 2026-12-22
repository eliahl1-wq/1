import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.EXTERNAL_UI_ORIGIN || 'http://127.0.0.1:5179';
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) });
async function swipe(page, x, y, dy) {
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + dy }] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
}
try {
    for (const mobile of [false, true]) {
        const page = await browser.newPage({ viewport: mobile ? { width: 360, height: 760 } : { width: 1440, height: 720 }, hasTouch: mobile });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.route('**/*', route => {
            const url = new URL(route.request().url());
            if (url.pathname === '/ready') return route.fulfill({ json: { ready: true, status: 'ready' } });
            if (url.pathname === '/api/stats') return route.fulfill({ json: { displayPlayersByGamemode: { agar: 27, slither: 15, competitiveSlither: 9 } } });
            if (url.pathname.startsWith('/api/')) return route.fulfill({ json: {} });
            return url.origin === origin ? route.continue() : route.abort();
        });
        await page.goto(`${origin}/?utm_source=fixture`);
        const trigger = page.getByRole('button', { name: 'Choose gamemode', exact: true });
        await trigger.waitFor();
        const sheet = page.locator('.lobby-discovery-drawer[data-peek-ready="true"]');
        await sheet.waitFor({ state: 'attached' });
        const firstCard = await sheet.locator('.discovery-tile').first().elementHandle();
        if (mobile) {
            assert.ok(await trigger.evaluate(button => {
                const bounds = button.getBoundingClientRect();
                const dock = button.closest('.pregame-bottom-dock').getBoundingClientRect();
                return bounds.top >= dock.top && bounds.bottom <= dock.bottom && bounds.right <= innerWidth;
            }), 'mobile gamemode opener stays inside the dock');
        } else await page.waitForFunction(() => {
            const el = document.querySelector('.lobby-discovery-drawer .discovery-tile');
            const dockTop = document.querySelector('.pregame-bottom-dock').getBoundingClientRect().top;
            const cardTop = el.getBoundingClientRect().top;
            return dockTop - cardTop > 15 && dockTop - cardTop <= 24;
        });
        if (process.env.GAME_LIBRARY_SCREENSHOT_DIR) {
            await page.screenshot({ path: `${process.env.GAME_LIBRARY_SCREENSHOT_DIR}/lobby-peek-${mobile ? 'mobile' : 'desktop'}.png`, animations: 'disabled' });
        }
        if (mobile) {
            await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight));
            await swipe(page, 180, 400, -85);
        } else {
            await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight));
            await page.mouse.move(450, 365);
            await page.mouse.wheel(0, 140);
        }
        await page.waitForFunction(() => Number(document.querySelector('.lobby-discovery-drawer').dataset.progress) > 0);
        const partial = await sheet.getAttribute('data-progress');
        assert.ok(Number(partial) > 0 && Number(partial) < 1, 'one scroll must leave the sheet partially lifted');
        if (!mobile) await page.waitForFunction(() => document.querySelector('.lobby-discovery-drawer').dataset.scrollSettled === 'true');
        const position = await firstCard.evaluate(el => el.getBoundingClientRect().top);
        await page.waitForTimeout(500);
        assert.equal(await firstCard.evaluate(el => el.getBoundingClientRect().top), position, 'the sheet must stop when scrolling stops');
        if (mobile) {
            for (let i = 0; i < 6; i++) await swipe(page, 180, 465, -170);
        } else await page.mouse.wheel(0, 1200);
        await page.waitForFunction(() => document.querySelector('.lobby-discovery-drawer').dataset.progress === '1');
        await sheet.locator('.lobby-discovery-drawer__inside').evaluate(el => { el.scrollTop = 0; });
        const drawer = page.getByRole('dialog', { name: 'Discover games.' });
        await drawer.waitFor();
        assert.ok(await firstCard.evaluate(el => el === document.querySelector('.lobby-discovery-drawer .discovery-tile')));
        assert.equal(await drawer.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
        assert.deepEqual(await drawer.locator('.discovery-shelf h2').allTextContents(), ['Slither', 'Agar', 'Surviv']);
        if (process.env.GAME_LIBRARY_SCREENSHOT_DIR) {
            await drawer.locator('.discovery-search').waitFor();
            await page.screenshot({ path: `${process.env.GAME_LIBRARY_SCREENSHOT_DIR}/drawer-${mobile ? 'mobile' : 'desktop'}.png`, animations: 'disabled' });
        }
        const scroll = drawer.locator('.lobby-discovery-drawer__inside');
        if (mobile) {
            await swipe(page, 180, 465, -170);
            await page.waitForFunction(() => document.querySelector('.lobby-discovery-drawer__inside').scrollTop > 5);
            await scroll.evaluate(el => { el.scrollTop = 0; });
            const masthead = drawer.locator('.discovery-masthead h2');
            await masthead.hover();
            const box = await masthead.boundingBox();
            await swipe(page, box.x + 12, box.y + 12, 85);
            for (let i = 0; i < 6; i++) await swipe(page, 180, 260, 170);
        } else {
            await drawer.locator('.discovery-masthead h2').hover();
            await page.mouse.wheel(0, 180);
            await page.waitForFunction(() => document.querySelector('.lobby-discovery-drawer__inside').scrollTop > 0);
            await page.waitForFunction(() => document.querySelector('.lobby-discovery-drawer').dataset.scrollSettled === 'true');
            await scroll.evaluate(el => { el.scrollTop = 200; });
            await page.mouse.wheel(0, -200);
            await page.waitForFunction(() => document.querySelector('.lobby-discovery-drawer__inside').scrollTop === 0);
            assert.ok(await drawer.isVisible());
            await page.mouse.wheel(0, -2000);
        }
        await drawer.waitFor({ state: 'hidden' });
        await trigger.click();
        await drawer.getByRole('searchbox').fill('slither arena');
        await drawer.getByRole('button', { name: 'Slither Arena', exact: true }).click();
        await drawer.waitFor({ state: 'hidden' });
        await page.getByRole('heading', { name: 'Slither Arena', exact: true }).waitFor();
        assert.equal(page.url(), `${origin}/?utm_source=fixture`);
        const demo = page.getByRole('checkbox', { name: 'Free Demo', exact: true });
        await demo.check();
        await page.getByRole('button', { name: 'Play Demo', exact: true }).waitFor();
        assert.equal(page.url(), `${origin}/?utm_source=fixture`);
        await demo.uncheck();
        await page.getByRole('button', { name: 'Sign in to play for SOL', exact: true }).waitFor();
        assert.equal(await page.locator('.mode-mini-card').count(), 0);
        const reopen = page.getByRole('button', { name: 'Gamemodes', exact: true });
        if (mobile) await reopen.tap();
        else await reopen.click();
        await drawer.waitFor();
        await drawer.getByRole('button', { name: 'Back to lobby' }).click();
        await drawer.waitFor({ state: 'hidden' });
        await reopen.click();
        const search = drawer.getByRole('searchbox');
        await search.fill('agario');
        await drawer.getByRole('button', { name: 'Agar Normal', exact: true }).waitFor();
        await page.keyboard.press('Escape');
        assert.equal(await search.inputValue(), '');
        assert.ok(await drawer.isVisible());
        await page.keyboard.press('Escape');
        await drawer.waitFor({ state: 'hidden' });
        await page.waitForFunction(() => document.activeElement?.classList.contains('lobby-discovery-open'));
        await page.goto(`${origin}/gamemodes?utm_source=fixture`);
        await page.getByRole('heading', { name: 'Discover games.' }).waitFor();
        assert.match(await page.title(), /Game Modes/);
        await page.getByText('27 playing', { exact: true }).waitFor();
        assert.equal(await page.getByRole('heading', { name: 'External Games' }).count(), 0);
        assert.equal(await page.getByRole('tab').count(), 0);
        assert.ok(await page.locator('.mode-catalog-page').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        if (mobile) {
            assert.ok(await page.locator('.discovery-rail').first().evaluate(el => el.scrollWidth > el.clientWidth));
            assert.ok(await page.getByRole('searchbox').evaluate(el => el.getBoundingClientRect().right <= innerWidth));
        }
        if (process.env.GAME_LIBRARY_SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.GAME_LIBRARY_SCREENSHOT_DIR}/library-${mobile ? 'mobile' : 'desktop'}.png` });
        await page.getByRole('searchbox').fill('not-a-mode');
        await page.getByRole('status').filter({ hasText: 'No games found' }).waitFor();
        await page.getByRole('button', { name: 'Clear search' }).click();
        await page.getByRole('searchbox').fill('agar.io normal');
        await page.keyboard.press('Enter');
        await page.waitForURL(`${origin}/pre-game?utm_source=fixture`);
        await page.getByRole('heading', { name: 'Agar Normal', exact: true }).waitFor();
        assert.deepEqual(errors, []);
        await page.close();
    }
    console.log('Game library: continuous wheel direction, top-edge dismissal, native mobile swipe, tap, search, shelves, counters, keyboard close and selection passed.');
} finally { await browser.close(); }
