// UI fixture only. No live Clash Royale, Arenifi accounts or real balances.
import assert from 'node:assert/strict';
import { dirname } from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.EXTERNAL_UI_ORIGIN || 'http://127.0.0.1:5179';
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) });
const profile = { tag: '#P0Y', name: 'Fixture Player', trophies: 1234, clan: 'Fixture Clan', linkedAt: new Date().toISOString() };
const ownInvite = 'https://link.clashroyale.com/invite/friend/en?tag=P0Y&token=fixture1';
const opponentInvite = 'https://link.clashroyale.com/invite/friend/en?tag=Q2L&token=fixture2';
const stats = { wins: 0, draws: 0, losses: 0, winRate: null };
const roomId = '12345678-1234-4abc-8def-123456789abc';
const roomUrl = `${origin}/external-games/room/${roomId}`;
const lobbyUrl = `${origin}/pre-game`;
try {
    const videoPath = process.env.EXTERNAL_UI_VIDEO;
    const cases = videoPath ? ['capture'] : ['ordinary', 'denied', 'outsider', 'tester', 'admin', 'paid'];
    for (const kind of cases.filter(kind => videoPath || !process.env.EXTERNAL_UI_SCENARIO || kind === process.env.EXTERNAL_UI_SCENARIO)) {
        const capture = kind === 'capture';
        const isPaid = kind === 'paid' || capture;
        const size = { width: 1280, height: 800 };
        const page = await browser.newPage(capture ? { viewport: size, recordVideo: { dir: dirname(videoPath), size } }
            : { viewport: kind === 'tester' || isPaid ? { width: 390, height: 844 } : { width: 1440, height: 900 } });
        const errors = [], externalCalls = [];
        let linked = false, phase = null, joined = false, otherJoined = false, classicReads = 0, soloReads = 0, shared = false, abortRequested = false, chat = [];
        let startVotes = [], resultSeen = false;
        let verifiedResult = null, resultEntry = 'free', resultReason, queuedAt = null;
        const paid = { stakeUsd: 2, stakeLamports: 10_000_000, feeLamports: 1_600_000, payoutLamports: 18_400_000,
            status: 'funding', autoFund: true, funding: { fixture: 'unfunded', other: 'unfunded' } };
        if (capture) {
            Object.assign(paid, { stakeUsd: 10, stakeLamports: 100_000_000, feeLamports: 16_000_000, payoutLamports: 184_000_000,
                status: 'processing', networkFeesFromPayout: true, funding: { fixture: 'confirmed', other: 'confirmed' } });
            joined = otherJoined = true;
            phase = 'completed';
            resultEntry = 'sol';
            verifiedResult = { winnerId: 'fixture', scores: { fixture: 2, other: 1 } };
        }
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
                if (path === '/link') { assert.deepEqual(req.postDataJSON(), { tag: profile.tag }); linked = true; return route.fulfill({ json: profile }); }
                if (path === '/queue') {
                    if (req.method() === 'POST') assert.deepEqual(req.postDataJSON(), isPaid ? { entry: 'sol', stakeUsd: paid.stakeUsd } : { entry: 'free' });
                    if (isPaid) { phase = 'ready'; resultEntry = 'sol'; return route.fulfill({ json: {} }); }
                    queuedAt = req.method() === 'POST' ? new Date().toISOString() : null;
                    return route.fulfill({ json: {} });
                }
                if (path.endsWith('/join')) {
                    if (isPaid) assert.deepEqual(req.postDataJSON(), { stakeLamports: paid.stakeLamports });
                    joined = true;
                    return route.fulfill({ json: { ok: true } });
                }
                if (path.endsWith('/ready')) { phase = 'armed'; return route.fulfill({ json: {} }); }
                if (path.endsWith('/start')) { startVotes = ['fixture']; return route.fulfill({ json: {} }); }
                if (path.endsWith('/friend-invite')) {
                    assert.deepEqual(req.postDataJSON(), { url: ownInvite }); shared = true;
                    return route.fulfill({ json: { ok: true } });
                }
                if (path.endsWith('/abort')) {
                    abortRequested = req.postDataJSON().requested;
                    return route.fulfill({ json: { ok: true } });
                }
                if (path.endsWith('/chat')) {
                    chat.push({ id: String(chat.length), by: 'fixture', text: req.postDataJSON().text, at: new Date().toISOString() });
                    return route.fulfill({ json: { ok: true } });
                }
                if (path === '/admin/access') return route.fulfill({ json: req.method() === 'POST' ? { username: 'Opponent', active: true } : [{ _id: 'tester', username: 'Opponent' }] });
                if (path === '/admin') return route.fulfill({ json: { matches: [], queued: [], links: [], audit: [], paused: false, provider: { status: 'ok' } } });
                if (path === '/admin/own-battles') return route.fulfill({ json: soloReads++ ? [{ battleTime: '20261201T130000.000Z', type: 'ladder', modeId: 5, modeName: 'FixtureOnly', sizes: [1, 1] }] : [] });
                const classic = url.searchParams.get('mode') === 'classic-1v1';
                if (classic) classicReads++;
                return route.fulfill({ json: { self: 'fixture', admin: kind === 'admin', profile: linked || kind === 'admin' || isPaid ? profile : null, canQueue: !classic, matchmaking: kind === 'tester' || isPaid,
                    ...(isPaid && { realStakes: true, paidTiers: [paid] }),
                    configured: true, history: [], stats, queue: queuedAt && { joinedAt: queuedAt }, match: phase ? { id: roomId, state: phase, ready: [],
                        startVotes, resultSeen, result: verifiedResult, entry: resultEntry, reason: resultReason, ...(capture && { mode: 'classic-1v1' }),
                        ...(isPaid && { paid }),
                        joined: [...(joined ? ['fixture'] : []), ...(otherJoined ? ['other'] : [])],
                        players: [{ id: 'fixture', ...profile, ...(capture && { name: 'Player One' }) },
                            { id: 'other', ...profile, tag: '#Q2L', name: capture ? 'Royal Rival' : 'Other Player' }], hostId: 'fixture',
                        room: joined && url.searchParams.has('room') && !['completed', 'disputed'].includes(phase) ? {
                            friendInvites: shared ? [{ by: 'fixture', url: ownInvite, expiresAt: new Date(Date.now() + 3_600_000) },
                                { by: 'other', url: opponentInvite, expiresAt: new Date(Date.now() + 3_600_000) }] : [],
                            canAbort: phase === 'ready', abortVotes: abortRequested ? ['fixture'] : [], chat,
                        } : undefined,
                        deadline: new Date(Date.now() + (isPaid ? 120_000 : 45_000)).toISOString(), battleUntil: new Date(Date.now() + 45_000).toISOString() } : null } });
            }
            if (url.pathname.startsWith('/api/')) return route.fulfill({ json: {} });
            return url.origin === origin ? route.continue() : route.abort();
        });
        const clash = page.locator('.pre-game-grid > .center-panel-stack > .pregame-play-card.clash-play-content');
        const play = clash.getByRole('button', { name: 'Play Demo', exact: true });
        await page.goto(['ordinary', 'outsider', 'capture'].includes(kind) ? roomUrl : kind === 'tester' ? `${origin}/gamemodes` : `${origin}/external-games`);
        if (capture) {
            await page.getByRole('heading', { name: 'Victory' }).waitFor();
            await page.getByText('SOL match · $10 entry', { exact: false }).waitFor();
            await page.getByText('Settlement in progress', { exact: true }).waitFor();
            assert.equal(await page.locator('.clash-result-payout').count(), 0);
            paid.status = 'settled';
            verifiedResult.settlement = { status: 'settled', recipientId: 'fixture', amountLamports: paid.payoutLamports - 5000, networkFeeLamports: 5000 };
            const payout = page.getByRole('region', { name: 'Settled payout: 0.183995 SOL' });
            await payout.waitFor();
            await page.waitForFunction(() => {
                const amount = Number(document.querySelector('.clash-result-payout strong')?.textContent?.split(' ')[0]);
                return amount > 0 && amount < 0.083995;
            });
            await page.waitForFunction(() => document.querySelector('.clash-result-payout strong')?.textContent === '+0.083995 SOL');
            await page.waitForTimeout(1400);
        } else if (kind === 'ordinary') {
            await page.waitForURL(`${origin}/`);
            await page.locator('nav.topbar').waitFor();
            assert.equal(await clash.count(), 0);
            assert.equal(await page.getByRole('button', { name: 'External Games', exact: true }).count(), 0);
            await page.goto(roomUrl);
            await page.locator('nav.topbar').waitFor();
            assert.equal(await clash.count(), 0);
            assert.deepEqual(externalCalls, []);
        } else if (kind === 'denied') {
            await page.getByRole('alert').filter({ hasText: 'Clash Royale is not available for this account.' }).waitFor();
            assert.ok(externalCalls.length > 0 && externalCalls.every(path => path === '/state'));
        } else if (kind === 'outsider') {
            await page.waitForURL(roomUrl);
            await page.getByRole('alert').filter({ hasText: 'This match room is not available to your account.' }).waitFor();
            assert.equal(await page.locator('.external-room').count(), 0);
        } else if (kind === 'tester') {
            await page.getByRole('searchbox', { name: 'Search games' }).fill('triple draft');
            await page.getByRole('button', { name: 'Clash Royale Triple Draft', exact: true }).click();
            await page.waitForURL(lobbyUrl);
            await page.getByRole('heading', { name: 'Triple Draft', exact: true }).waitFor();
            const pregame = await page.locator('.page-shell--pregame').elementHandle();
            const modeTrigger = page.getByRole('button', { name: 'Gamemodes', exact: true });
            await modeTrigger.click();
            await page.getByRole('dialog').getByRole('button', { name: 'Agar Normal', exact: true }).click();
            await page.getByRole('checkbox', { name: 'Free Demo', exact: true }).waitFor();
            assert.equal(page.url(), lobbyUrl);
            assert.ok(await pregame.evaluate(el => el.isConnected));
            await modeTrigger.click();
            await page.getByRole('dialog').getByRole('button', { name: 'Clash Royale Triple Draft', exact: true }).click();
            await page.getByRole('heading', { name: 'Triple Draft', exact: true }).waitFor();
            assert.equal(page.url(), lobbyUrl);
            assert.ok(await pregame.evaluate(el => el.isConnected));
            assert.equal(await page.locator('nav.topbar').getByText('External Games', { exact: true }).count(), 0);
            const modeCard = page.locator('.pre-game-grid > .clash-left-stack > .lobby-mode-brief');
            const account = page.locator('.clash-left-stack .clash-account-slot');
            assert.equal(await account.getByRole('heading', { name: 'Connect Clash Royale' }).count(), 1);
            assert.equal(await page.getByText('Match history', { exact: true }).count(), 0);
            assert.equal(await page.locator('.center-panel-stack > .clash-extra-card').count(), 0);
            assert.equal(await modeCard.locator('.clash-artwork').count(), 1);
            assert.equal(await modeCard.locator('.clash-artwork img').getAttribute('src'), '/clash-royale-lobby.png');
            await page.waitForFunction(() => document.querySelector('.lobby-mode-brief .clash-artwork img')?.naturalWidth > 0);
            const demo = clash.getByRole('checkbox', { name: 'Free Demo' });
            assert.equal(await demo.isChecked(), false);
            for (const name of ['$2', '$5', '$10']) assert.ok(await clash.getByRole('button', { name, exact: true }).isDisabled());
            assert.ok(await clash.getByRole('button', { name: 'Select Free Demo' }).isDisabled());
            await demo.check();
            assert.equal(await clash.getByRole('textbox').count(), 0);
            assert.equal(await modeCard.locator('dd').last().textContent(), 'Free Demo');
            assert.equal(await page.locator('.pre-game-grid > .right-panel-stack .leaderboard-card').count(), 1);
            assert.equal(await page.getByText('Customize Appearance', { exact: true }).count(), 0);
            const rewards = page.getByRole('button', { name: 'Rewards', exact: true });
            if (await rewards.getAttribute('aria-expanded') === 'true') await rewards.click();
            await rewards.click();
            await page.getByRole('button', { name: 'View details', exact: true }).waitFor();
            assert.equal(page.url(), lobbyUrl);
            assert.equal(await rewards.getAttribute('aria-expanded'), 'true');
            assert.ok(await page.locator('.rewards-widget-panel').evaluate(panel => {
                const { left, right } = panel.getBoundingClientRect();
                return left >= 0 && right <= innerWidth;
            }));
            await rewards.click();
            if (process.env.GAME_LIBRARY_SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.GAME_LIBRARY_SCREENSHOT_DIR}/clash-mobile.png` });
            await page.getByRole('textbox', { name: 'Clash Royale player tag' }).fill('#P0Y');
            await page.getByRole('button', { name: 'Look up profile' }).click();
            const connect = page.getByRole('button', { name: 'Connect account', exact: true });
            await connect.waitFor();
            assert.equal(await page.locator('input[type="password"]').count(), 0);
            assert.equal(await account.getByRole('textbox', { name: 'Supercell Player ID', exact: true }).count(), 0);
            await connect.click();
            await account.getByRole('heading', { name: 'Your account', exact: true }).waitFor();
            await account.getByText('Fixture Player', { exact: true }).waitFor();
            assert.equal(await account.getByRole('textbox').count(), 0);
            await page.waitForFunction(() => {
                const button = document.querySelector('.clash-play-content .play-btn-ready');
                return button && getComputedStyle(button).backgroundColor === 'rgb(173, 152, 255)';
            });
            await play.click();
            const search = clash.locator('.clash-search-card');
            await search.getByRole('status').filter({ hasText: 'Searching Triple Draft' }).waitFor();
            await search.getByRole('button', { name: 'Cancel' }).click();
            await play.click();
            await search.waitFor();
            queuedAt = null;
            phase = 'ready';
            const accept = page.getByRole('button', { name: 'Accept match', exact: true });
            await accept.waitFor();
            assert.equal(page.url(), lobbyUrl);
            assert.equal(await page.getByRole('region', { name: 'Match chat' }).count(), 0);
            await accept.click();
            await page.waitForURL(roomUrl);
            await page.getByRole('heading', { name: 'Match room', exact: true }).waitFor();
            const step = page.locator('.clash-progress [aria-current="step"]');
            assert.equal(await step.textContent(), 'Set up');
            assert.equal(await page.locator('.pre-game-grid, .leaderboard-card, .lobby-mode-brief').count(), 0);
            assert.ok(await page.getByRole('button', { name: 'Ready to play' }).isDisabled());
            const chatCard = page.getByRole('region', { name: 'Match chat' });
            assert.equal(await chatCard.evaluate(el => getComputedStyle(el).position), 'fixed');
            await page.getByRole('textbox', { name: 'Your Clash friend link' }).fill(ownInvite);
            await page.getByRole('button', { name: 'Share friend link' }).click();
            const addOpponent = page.getByRole('link', { name: 'Add opponent in Clash' });
            await addOpponent.waitFor();
            assert.equal(await addOpponent.getAttribute('href'), opponentInvite);
            await page.waitForFunction(() => document.querySelector('.clash-invite-qr')?.naturalWidth > 0);
            await page.getByRole('button', { name: 'Copy friend link' }).click();
            await page.locator('.clash-invite-actions').getByText(/^(Copied|Copy manually)$/).first().waitFor();
            await page.evaluate(() => document.activeElement?.blur());
            await page.keyboard.press('Enter');
            const chatInput = chatCard.getByRole('textbox', { name: 'Write a message' });
            await chatInput.fill('Hey, ready soon!');
            await chatInput.press('Enter');
            await chatInput.waitFor({ state: 'hidden' });
            await page.getByRole('log').getByText('Hey, ready soon!', { exact: true }).waitFor();
            if (process.env.GAME_LIBRARY_SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.GAME_LIBRARY_SCREENSHOT_DIR}/clash-room-mobile.png`, fullPage: true });
            chat.push(...Array.from({ length: 14 }, (_, i) => ({
                id: `other-${i}`, by: 'other', text: `Reply ${i + 1}`, at: new Date().toISOString(),
            })));
            chat.push({ id: 'expired', by: 'other', text: 'Expired reply', at: new Date(Date.now() - 13_000).toISOString() });
            await page.getByRole('log').getByText('Reply 14', { exact: true }).waitFor();
            assert.equal(await chatCard.getByRole('log').locator('time').count(), 6);
            assert.equal(await chatCard.getByText('Expired reply', { exact: true }).count(), 0);
            assert.equal(await chatCard.getByText('Reply 1', { exact: true }).count(), 0);
            await chatCard.getByRole('button', { name: 'Chat', exact: true }).click();
            await chatCard.getByText('Expired reply', { exact: true }).waitFor();
            assert.equal(await chatCard.getByRole('log').locator('time').count(), 16);
            assert.ok(await chatCard.getByRole('log').evaluate(node => node.scrollHeight > node.clientHeight));
            await chatInput.press('Enter');
            await chatInput.waitFor({ state: 'hidden' });
            assert.equal(await chatCard.getByText('Expired reply', { exact: true }).count(), 0);
            await page.getByRole('button', { name: 'Abort game' }).click();
            await page.getByText('Abort requested. Waiting for your opponent.', { exact: true }).waitFor();
            await page.getByRole('button', { name: 'Withdraw abort request' }).click();
            otherJoined = true;
            await page.getByRole('button', { name: 'Ready to play' }).click();
            await page.getByRole('button', { name: 'Confirm start' }).click();
            assert.equal(await step.textContent(), 'Confirm start');
            await page.getByText('Waiting for your opponent to confirm. Do not start in Clash yet.', { exact: true }).waitFor();
            startVotes.push('other'); phase = 'battle';
            await page.getByRole('heading', { name: 'Battle window', exact: true }).waitFor();
            assert.equal(await step.textContent(), 'In Clash');
            await page.reload();
            await page.getByRole('heading', { name: 'Battle window', exact: true }).waitFor();
            assert.equal(await page.getByRole('button', { name: 'Abort game' }).count(), 0);
            await chatCard.getByRole('button', { name: 'Chat', exact: true }).waitFor();
            assert.equal(await chatCard.getByText('Expired reply', { exact: true }).count(), 0);
            await page.getByRole('button', { name: 'Copy match room link' }).click();
            await page.getByText(/^(Copied|Copy manually)$/).first().waitFor();
            resultSeen = true;
            await page.getByText('Match found in a battle log.', { exact: true }).waitFor();
            assert.equal(await step.textContent(), 'Result');
            verifiedResult = { winnerId: 'fixture', scores: { fixture: 3, other: 1 } };
            phase = 'completed';
            await page.getByRole('heading', { name: 'Match result' }).waitFor();
            const scene = page.locator('.clash-result-scene');
            await scene.getByRole('heading', { name: 'Victory' }).waitFor();
            await scene.getByLabel('Final score: you 3, opponent 1').waitFor();
            assert.equal(await scene.locator('.clash-result-payout').count(), 0);
            assert.ok(await scene.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
            if (process.env.GAME_LIBRARY_SCREENSHOT_DIR) {
                await page.screenshot({ path: `${process.env.GAME_LIBRARY_SCREENSHOT_DIR}/clash-victory-mobile.png`, animations: 'disabled' });
                await page.setViewportSize({ width: 1440, height: 900 });
                await page.screenshot({ path: `${process.env.GAME_LIBRARY_SCREENSHOT_DIR}/clash-victory-desktop.png`, animations: 'disabled' });
                await page.setViewportSize({ width: 390, height: 844 });
            }
            verifiedResult = { winnerId: 'other', scores: { fixture: 0, other: 2 } };
            await page.reload();
            await scene.getByRole('heading', { name: 'Defeat' }).waitFor();
            await scene.getByLabel('Final score: you 0, opponent 2').waitFor();
            assert.equal(await scene.locator('.clash-result-payout').count(), 0);
            if (process.env.GAME_LIBRARY_SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.GAME_LIBRARY_SCREENSHOT_DIR}/clash-defeat-mobile.png`, animations: 'disabled' });
            verifiedResult = { winnerId: null, scores: { fixture: 1, other: 1 } };
            await page.reload();
            await scene.getByRole('heading', { name: 'Draw' }).waitFor();
            assert.equal(await scene.locator('.clash-score-side.is-winner, .clash-result-payout').count(), 0);
            phase = 'disputed';
            resultReason = 'ambiguous_evidence';
            verifiedResult = null;
            await page.reload();
            await scene.getByRole('heading', { name: 'Needs review' }).waitFor();
            assert.equal(await scene.locator('.clash-result-scoreboard, .clash-result-payout').count(), 0);
            phase = 'completed';
            resultReason = undefined;
            resultEntry = 'sol';
            verifiedResult = { winnerId: 'fixture', scores: { fixture: 2, other: 0 },
                settlement: { status: 'settled', recipientId: 'fixture', amountLamports: '123456789' },
            };
            await page.reload();
            await scene.getByRole('region', { name: 'Settled payout: 0.123456789 SOL' }).waitFor();
            await page.waitForFunction(() => document.querySelector('.clash-result-payout strong')?.textContent === '+0.123456789 SOL');
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await page.reload();
            await scene.getByRole('region', { name: 'Settled payout: 0.123456789 SOL' }).waitFor();
            assert.equal(await scene.locator('.clash-result-payout strong').textContent(), '+0.123456789 SOL');
            assert.equal(await scene.evaluate(el => getComputedStyle(el).animationName), 'none');
            await page.getByRole('link', { name: 'Back to matchmaking' }).click();
            await page.waitForURL(`${lobbyUrl}?mode=clash-royale`);
            assert.equal(await page.getByText('Internal operations', { exact: true }).count(), 0);
            assert.ok(await page.locator('.pre-game-grid').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        } else if (isPaid) {
            const currency = page.locator('.topbar-currency-switch--mobile');
            await currency.getByRole('button', { name: /USD/ }).click();
            await clash.getByRole('button', { name: '$2', exact: true }).waitFor();
            await currency.getByRole('button', { name: 'SOL', exact: true }).click();
            const stakeButton = clash.locator('.lobby-tier-btn').filter({ hasText: '0.01' });
            await stakeButton.getByRole('img', { name: 'SOL' }).waitFor();
            await stakeButton.click();
            assert.equal(await stakeButton.getAttribute('aria-pressed'), 'true');
            assert.ok(await stakeButton.evaluate(el => el.classList.contains('lobby-tier-btn--active')));
            assert.equal(await clash.getByText('0.0184 SOL').isVisible(), false);
            await clash.locator('summary').filter({ hasText: 'Game details' }).click();
            await clash.getByText('0.0184 SOL').waitFor();
            await clash.locator('summary').filter({ hasText: 'Game details' }).click();
            await clash.getByRole('button', { name: 'Play', exact: true }).click();
            await page.getByRole('button', { name: 'Accept match · 0.01 SOL' }).click();
            await page.waitForURL(roomUrl);
            const ready = page.getByRole('button', { name: 'Ready to play' });
            await page.getByText('You: Not funded').waitFor();
            assert.equal(await page.getByRole('button', { name: /^Fund / }).count(), 0);
            assert.ok(await ready.isDisabled());
            otherJoined = true;
            await page.getByText('You: Confirming').waitFor();
            assert.ok(await ready.isDisabled());
            paid.funding.fixture = paid.funding.other = 'confirmed';
            await page.getByText('You: Funded').waitFor();
            assert.ok(await ready.isEnabled());
            phase = 'completed';
            paid.status = 'processing';
            verifiedResult = { winnerId: 'fixture', scores: { fixture: 2, other: 0 } };
            await page.getByText('Settlement in progress', { exact: true }).waitFor();
            assert.equal(await page.locator('.clash-result-payout').count(), 0);
            paid.status = 'settled';
            verifiedResult.settlement = { status: 'settled', recipientId: 'fixture', amountLamports: paid.payoutLamports };
            await page.getByRole('region', { name: 'Settled payout: 0.0184 SOL' }).waitFor();
            await page.waitForFunction(() => document.querySelector('.clash-result-payout strong')?.textContent === '+0.0084 SOL');
        } else {
            await clash.getByRole('button', { name: 'Select Free Demo', exact: true }).waitFor();
            await clash.getByRole('checkbox', { name: 'Free Demo' }).check();
            assert.equal(await page.locator('.right-panel-stack .clash-admin-slot summary').filter({ hasText: 'Test administration' }).count(), 1);
            assert.equal(await page.getByLabel('Opponent’s Clash Royale player tag').count(), 0);
            await page.getByText('Test administration', { exact: true }).click();
            await page.getByLabel('Arenifi username').fill('Opponent');
            await page.getByRole('button', { name: 'Approve tester' }).click();
            await page.getByText('Opponent: access granted.').waitFor();
            await page.getByText('Internal operations', { exact: true }).click();
            await page.getByRole('button', { name: 'Load review' }).click();
            await page.getByRole('button', { name: 'Pause matchmaking' }).waitFor();
            await page.getByRole('button', { name: 'Gamemodes', exact: true }).click();
            await page.getByRole('dialog').getByRole('button', { name: 'Clash Royale Classic 1v1', exact: true }).click();
            await page.waitForURL(`${lobbyUrl}?mode=clash-royale-classic`);
            await clash.getByRole('heading', { name: 'Classic 1v1', exact: true }).waitFor();
            assert.ok(classicReads > 0);
            assert.equal(await clash.getByRole('checkbox', { name: 'Free Demo' }).isChecked(), false);
            assert.ok(await clash.getByRole('button', { name: 'Select Free Demo', exact: true }).isDisabled());
            await clash.getByText('Solo test · Admin only', { exact: true }).click();
            await clash.getByRole('button', { name: 'Start solo test' }).click();
            await clash.getByRole('button', { name: 'Check battle log' }).click();
            await clash.getByText('Found 1 new 1v1 log entry.', { exact: true }).waitFor();
        }
        assert.deepEqual(errors, []);
        const video = page.video();
        await page.context().close();
        if (capture) await video.saveAs(videoPath);
    }
    console.log(videoPath ? `Recorded verified $10 Classic 1v1 payout: ${videoPath}` : 'Clash UI fixture checks passed.');
} finally { await browser.close(); }
