import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.REWARDS_UI_ORIGIN || 'http://127.0.0.1:5341';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE });
const owner = '11111111111111111111111111111111';
await mkdir('.local/rewards', { recursive: true });
try {
    for (const width of [1440, 360]) {
        const page = await browser.newPage({ viewport: { width, height: width < 500 ? 780 : 1000 }, hasTouch: width < 500 });
        const errors = [];
        page.on('pageerror', err => errors.push(err.message));
        page.setDefaultTimeout(9000);
        await page.addInitScript(() => localStorage.setItem('token', 'fake-user'));
        let claimed = false, calls = 0, polls = 0;
        const quote = { decimals: 6, quoted: '12450876543', minimum: '12388622160', slippageBps: 50, impactBps: 88, usd: 2 };
        const claim = { id: 'a'.repeat(24), payoutAsset: 'ARC', amountUsd: 2, decimals: 6, signature: 'fixture' };
        await page.route('**/*', route => {
            const req = route.request(), url = new URL(req.url());
            if (url.pathname === '/ready') return route.fulfill({ json: { ready: true } });
            if (url.pathname.startsWith('/api/')) {
                let json = {}, status = 200;
                if (url.pathname === '/api/me') json = {
                    username: 'Playtester', _id: 'demo', isAdmin: true, balanceSol: 3, solPrice: 100, rewardCreditPayouts: true,
                    freeTicketUsed: true, sponsoredRewardsBalance: 5, rentFallbackBalanceUsd: 1.5, tournamentRewardsBalance: 10,
                    permanentRewards: { balanceUsd: claimed ? 0 : 2, progressPct: 47, progressVolumeUsd: 23.5, cyclesCompleted: 1 },
                };
                if (url.pathname === '/api/affiliate/dashboard') status = 403;
                if (url.pathname === '/api/transactions') json = claimed ? [{ _id: 1, createdAt: Date.now(),
                    meta: { ...claim, received: '12411765000', event: 'sponsored_rewards_claim' } }] : [];
                if (url.pathname === '/api/user/reward-estimates') json = { enabled: true, owner, preview: 'signed.preview',
                    estimates: { next: quote, starter: { ...quote, usd: 5, quoted: '31125000000' }, available: claimed ? null : quote } };
                if (url.pathname === '/api/user/claim-rewards') {
                    calls++;
                    if (JSON.stringify(req.postDataJSON()) !== JSON.stringify({ source: 'credits', preview: 'signed.preview' })) errors.push('Unexpected request');
                    status = 202;
                    json = { processing: true, claim: { ...claim, status: 'broadcast' } };
                }
                if (url.pathname === '/api/user/reward-claim-status') {
                    polls++;
                    if (url.searchParams.get('id') !== claim.id) errors.push('Wrong claim');
                    claimed = true;
                    json = { claim: { ...claim, status: 'confirmed', received: '12411765000' } };
                }
                return route.fulfill({ status, json });
            }
            return url.origin === origin ? route.continue() : route.abort();
        });
        await page.goto(origin + '/rewards');
        const submit = page.getByRole('button', { name: 'Claim reward', exact: true });
        await submit.waitFor();
        await page.getByText('≈ 31,125 Arenifi Credits').waitFor();
        assert.equal(await page.locator('body').evaluate(el => el.scrollWidth <= innerWidth + 1), true);
        await page.screenshot({ path: '.local/rewards/page-' + width + '.png', fullPage: true });
        await submit.click();
        const dialog = page.getByRole('dialog', { name: 'Reward claim' });
        await dialog.getByText(owner).waitFor();
        await page.screenshot({ path: '.local/rewards/review-' + width + '.png' });
        await dialog.getByText('Cancel').click();
        assert.equal(calls, 0);
        await submit.click();
        await dialog.getByText('Confirm claim').click();
        await dialog.getByText('Confirming transaction…').waitFor();
        await dialog.getByText('12,411.765 Arenifi Credits received').waitFor();
        assert.equal(await dialog.getByRole('link').getAttribute('href'), 'https://solscan.io/tx/fixture');
        assert.equal(calls, 1);
        assert.equal(polls, 1);
        await dialog.getByText('Dismiss').click();
        await page.getByText('Claim retained $1.50 in SOL').waitFor();
        assert.deepEqual(errors, []);
        await page.close();
        console.log('Rewards UI passed at width', width);
    }
} finally { await browser.close(); }
