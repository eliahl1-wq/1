// UI-only fixtures. No production accounts, database, wallets or payments.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.GAME_PLAYTEST_ORIGIN || 'http://127.0.0.1:5177';
const output = '.local/admin-overview';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true,
    ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) });
const errors = [];
let legacy = false;
function overview(days) {
    const daily = Array.from({ length: days }, (_, i) => ({ date: new Date(Date.UTC(2026, 10, 12 - days + 1 + i)).toISOString().slice(0, 10),
        visitors: i < 3 ? null : 25 + i * 3, registrations: 4 + i % 5, depositors: i % 4 + 1,
        paidGames: 10 + i * 2, freeGames: i % 7, depositsUsd: 12 + i, paidVolumeUsd: 50 + i * 5, cashoutUsd: 30 + i * 3, feesUsd: 3 + i / 2, ownerSweepUsd: 4 + i }));
    return { totalAccounts: 1200, totalDepositsUsd: 8410, depositCount: 650, ownerEarningsUsd: 874, ownerSweepCount: 24,
        ownerAccountCount: 4, ownerAccountBalanceUsd: 12, skinBuyerCount: 18,
        analytics: { schemaVersion: legacy ? 3 : 5, days, daily,
            ...(!legacy && { breakdowns: {
                audience: [
                    { key: 'registrations', label: 'New users', title: 'What new users did', description: 'Fixture account activity', unit: 'accounts',
                        highlight: { label: 'Played at least once', value: 38, total: 84 },
                        rows: [{ key: 'unplayed', label: 'No game recorded', value: 46 }, { key: 'free', label: 'Played free only', value: 22 }, { key: 'paid', label: 'Played for money', value: 16 }] },
                    { key: 'visitors', label: 'Visitors', title: 'Tracked browsers by device', description: 'Fixture devices', unit: 'browsers',
                        rows: [{ key: 'mobile', label: 'Mobile / tablet', value: 430 }, { key: 'desktop', label: 'Desktop', value: 313 }] },
                ],
                games: [{ key: 'mode', label: 'By mode', title: 'Game entries by mode', description: 'Fixture distribution', unit: 'entries', rows: [{ key: 'agar', label: 'Agar Normal', value: days }] }],
                money: [
                    { key: 'deposits', label: 'Deposit sizes', title: 'Deposit sizes', description: 'Fixture deposits', unit: 'deposits',
                        highlight: { label: '$5 or more', value: 4, total: 7 }, rows: [{ key: 'under5', label: 'Under $5', value: 3, usd: 9.02 }, { key: '5to10', label: '$5–$9.99', value: 4, usd: 27.1 }] },
                    { key: 'played', label: 'Played volume', title: 'Paid entry volume by mode', description: 'Fixture volume', unit: 'usd', rows: [{ key: 'agar', label: 'Agar Normal', value: 90 }] },
                ],
                earnings: [{ key: 'source', label: 'Sweep sources', title: 'Where owner sweeps came from', description: 'Fixture sources', unit: 'usd', rows: [{ key: 'br', label: 'Battle Royale pools', value: 20, count: 2 }] }],
            } }),
            totals: { newUsers: 84, uniquePlayers: 67, uniquePaidPlayers: 28, activeUsers: 112, games: 340,
                paidGames: 280, freeGames: 60, paidVolumeUsd: 1540, depositsUsd: 620, deposits: 62, ownerSweepUsd: 123,
                newUsersWhoPlayed: 38, newUsersWhoPaid: 16, accountWithdrawalsUsd: 132, accountWithdrawals: 8 },
            previous: { newUsers: 64, games: 280, depositsUsd: 410, paidVolumeUsd: 1200, ownerSweepUsd: 92 },
            changes: { newUsers: 31.3, games: 21.4, depositsUsd: 51.2 },
            averages: { gamesPerDay: 11.3, registrationsPerDay: 2.8, uniquePlayersPerDay: 12, paidEntryUsd: 5.5, gamesPerPlayer: 5.1 },
            rates: { newUserPlayPct: 45.2, newUserPaidPct: 19 },
            ...(legacy ? {} : { growth: { visitors: 743, visitorTrackingSince: '2026-11-05T14:00:00Z', visitorPeriodComplete: false,
                depositors: 42, previousDepositors: 32, firstDepositors: 21, previousFirstDepositors: 15, repeatDepositors: 21,
                newUsersWhoDeposited: 17, signupDepositPct: 20.2, returningPlayers: 24, returningPlayerPct: 35.8,
                signupBrowsers: 68, unattributedSignups: 8, averageDepositUsd: 10, netDepositsUsd: 488,
                devices: [{ _id: 'mobile', count: 430 }, { _id: 'desktop', count: 313 }] } }), modes: [],
        } };
}
try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => { localStorage.setItem('token', 'local-fixture-not-a-real-token'); });
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.pathname === '/ready') return route.fulfill({ json: { ready: true, status: 'ready' } });
        if (url.pathname.startsWith('/api/')) {
            let data = {};
            if (url.pathname === '/api/me') data = { id: 'fixture', username: 'eli', isAdmin: true, balanceSol: .1, balanceUsd: 10, solPrice: 100 };
            if (url.pathname.endsWith('/overview')) data = overview(Number(url.searchParams.get('days')) || 30);
            if (url.pathname.endsWith('/active-users')) data = { sitePresence: [{ username: 'Guest' }], currentlyInGame: 3 };
            return route.fulfill({ json: data });
        }
        return url.origin === origin ? route.continue() : route.abort();
    });
    await page.goto(`${origin}/admin`);
    await page.getByText('Unique visitors · 30D', { exact: true }).waitFor();
    assert.equal(await page.locator('.admin-overview-kpi').count(), 8);
    await page.locator('.admin-overview-kpi').first().click();
    await page.getByRole('img', { name: 'People trend chart' }).waitFor();
    assert.ok(await page.locator('.admin-overview-chart-summary').innerText().then(text => text.includes('Visitors / day')));
    await page.screenshot({ path: `${output}/desktop.png`, fullPage: true });
    for (const days of [1, 7, 90, 30]) {
        await page.getByRole('button', { name: `${days}D`, exact: true }).click();
        await page.getByText(`Unique visitors ${days === 1 ? 'today' : `· ${days}D`}`, { exact: true }).waitFor();
        await page.waitForTimeout(150);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const chart = page.locator('.admin-overview-chart-card');
    const chartView = chart.getByRole('group', { name: 'Chart view' });
    await chartView.getByRole('button', { name: 'Breakdown', exact: true }).click();
    await chart.getByRole('heading', { name: 'Tracked browsers by device' }).waitFor();
    await page.locator('.admin-overview-kpi').filter({ hasText: 'New registrations' }).click();
    await chart.getByRole('heading', { name: 'What new users did' }).waitFor();
    await chart.getByText('Played at least once', { exact: false }).waitFor();
    await page.locator('.admin-overview-kpi').filter({ hasText: /Deposits ·/ }).click();
    await chart.getByRole('heading', { name: 'Deposit sizes' }).waitFor();
    await chart.getByText('$5 or more', { exact: false }).waitFor();
    await chart.getByRole('combobox', { name: 'Breakdown' }).selectOption('played');
    await chart.getByRole('heading', { name: 'Paid entry volume by mode' }).waitFor();
    const metric = chart.getByRole('group', { name: 'Chart metric' });
    await metric.getByRole('button', { name: 'Games', exact: true }).click();
    const gamesList = chart.getByRole('list', { name: 'Game entries by mode' });
    await gamesList.getByText('30', { exact: true }).waitFor();
    await page.getByRole('button', { name: '7D', exact: true }).click();
    await gamesList.getByText('7', { exact: true }).waitFor();
    await metric.getByRole('button', { name: 'Earnings', exact: true }).click();
    await chart.getByRole('heading', { name: 'Where owner sweeps came from' }).waitFor();
    await chartView.getByRole('button', { name: 'Timeline', exact: true }).click();
    await chart.getByRole('img', { name: 'Earnings trend chart' }).waitFor();
    await page.getByRole('button', { name: '30D', exact: true }).click();
    await page.screenshot({ path: `${output}/mobile.png`, fullPage: true });
    const overflow = await page.locator('.admin-overview-dashboard').evaluate(el => el.scrollWidth - el.clientWidth);
    assert.ok(overflow <= 1, `dashboard overflows by ${overflow}px`);
    legacy = true;
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();
    await page.getByText('Starts collecting after the backend update', { exact: true }).waitFor();
    assert.ok((await page.locator('.admin-overview-kpi').first().innerText()).includes('—'));
    await page.getByText('How these numbers are counted', { exact: true }).click();
    await page.getByText('The new analytics require the backend update.', { exact: false }).waitFor();
    await chartView.getByRole('button', { name: 'Breakdown', exact: true }).click();
    await chart.getByText('The timeline still works.', { exact: false }).waitFor();
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ passed: true, cards: 8, periods: [1, 7, 30, 90], mobileOverflow: overflow,
        legacyBackend: 'missing values are unknown', screenshots: output, errors }));
} finally { await browser.close(); }
