// Browser fixture: all balances, signatures and withdrawal responses are fake.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.ADMIN_WALLET_UI_ORIGIN || 'http://127.0.0.1:5182';
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) });
try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const address = '11111111111111111111111111111111';
    const signature = 'MockSignature';
    const wallets = { mainHouse: { address, balanceSol: 1 }, clashWallets: { escrow: { address, balanceSol: 0.1 } },
        tournamentWallet: { address, balanceSol: 0.2 }, rewardWallet: { address, balanceSol: 0.3 }, ownerVault: { address, balanceSol: 0.4 } };
    let uncertain = true, submitted = false, recoverCalls = 0, ownerConfirmations = 0, verifiedDecision = 'payout';
    let resetDone = false, resetPreviews = 0, resetApplies = 0;
    const reviewToken = 'a'.repeat(64);
    await page.addInitScript(() => localStorage.setItem('token', 'wallet-ui-fixture'));
    await page.route('**/*', route => {
        const request = route.request(), url = new URL(request.url());
        const path = url.pathname;
        if (path === '/ready') return route.fulfill({ json: { ready: true } });
        if (path === '/api/me') return route.fulfill({ json: { id: 'admin', username: 'Admin', isAdmin: true } });
        if (path.endsWith('/dashboard/wallets')) return route.fulfill({ json: wallets });
        if (path.endsWith('/dashboard/wallet-activity')) return route.fulfill({ json: { hasMore: false, activity: [{
            signature, reason: 'Tournament reward claim', username: 'Prize Winner', deltaLamports: -100_000, peers: [],
        }] } });
        if (path.endsWith('/dashboard/clash-escrow')) return route.fulfill({ json: { dedicated: true, escrow: {
            availableLamports: uncertain || submitted ? null : 77_104_120, heldLamports: resetDone ? 0 : 20_000_000, openCount: 1, testResetAvailable: !resetDone,
            reservedMatchLamports: uncertain || submitted ? null : 20_000_000,
            destination: address, pendingWithdrawal: submitted, retainedLamports: 2_890_880, withdrawals: submitted ? [{ _id: 'withdrawal', amount: 77_104_120, status: 'pending', signature }] : [],
            matches: [{ id: 'match', reconcilingReset: resetDone, mode: 'classic-1v1', status: uncertain ? 'processing' : 'awaiting_review', stakeLamports: 10_000_000, canRecheck: true, verifiedDecision: uncertain ? null : verifiedDecision, ownerTest: { confirmations: ownerConfirmations }, players: [
                { name: 'Clash Player', funding: 'confirmed' }, { name: 'Rival', funding: 'confirmed' },
            ] }],
        } } });
        if (path.endsWith('/external-games/admin/matches/match/recover')) {
            const action = ['recheck', 'approve_verified', 'owner_test_vault', 'refund_original'][recoverCalls++];
            assert.deepEqual(request.postDataJSON(), { action, ...(action === 'owner_test_vault' && { confirmation: 'RETURN OWNER TEST STAKES' }), ...(action === 'refund_original' && { confirmation: 'REFUND ORIGINAL CLASH STAKES' }) });
            return route.fulfill({ status: 202, json: { ok: true, recovery: action === 'approve_verified' ? 'payout' : action === 'refund_original' ? 'refund' : action } });
        }
        if (path.endsWith('/external-games/admin/test-history/reset')) {
            const payload = request.postDataJSON();
            if (payload.phase === 'preview') {
                resetPreviews++;
                assert.deepEqual(payload, { phase: 'preview' });
                return route.fulfill({ json: { count: 2, reviewToken, escrowChecksPending: 1 } });
            }
            resetApplies++;
            assert.deepEqual(payload, { phase: 'apply', reviewToken, confirmation: 'RESET OWNER CLASH TESTS' });
            resetDone = true;
            return route.fulfill({ json: { archived: 2, escrowChecksPending: 1 } });
        }
        if (path.endsWith('/clash-escrow/withdraw')) {
            assert.deepEqual(request.postDataJSON(), { confirmation: 'WITHDRAW CLASH SURPLUS', amountLamports: 77_104_120 });
            submitted = true;
            return route.fulfill({ status: 202, json: { signature, status: 'pending' } });
        }
        if (path.endsWith('/tournament-wallet-ownership')) return route.fulfill({ json: { users: [{ _id: 'winner', username: 'Prize Winner', tournamentRewardsLamports: 10_000_000 }],
            tournaments: [], total: { owners: 1, available: 10_000_000 } } });
        if (path.startsWith('/api/')) return route.fulfill({ json: {} });
        return url.origin === origin ? route.continue() : route.abort();
    });
    await page.goto(`${origin}/admin`);
    await page.getByRole('button', { name: 'Wallets', exact: true }).click();
    const panel = page.getByRole('region', { name: 'Wallets', exact: true });
    await panel.getByRole('combobox', { name: 'Wallet' }).selectOption('clash');
    await panel.getByText('Clash Player vs Rival', { exact: true }).waitFor();
    const withdraw = panel.getByRole('button', { name: 'Withdraw surplus to Owner Vault' });
    assert.ok(await withdraw.isDisabled());
    const testReturn = panel.getByRole('button', { name: 'Return test stakes to Owner Vault' });
    assert.ok(await testReturn.isDisabled());
    assert.equal(await panel.getByRole('button', { name: 'Approve verified payout' }).count(), 0);
    await panel.getByRole('button', { name: 'Recheck locked match' }).click();
    await panel.getByText('Match recheck queued.', { exact: false }).waitFor();
    uncertain = false;
    await panel.getByRole('button', { name: 'Refresh wallet' }).click();
    await panel.getByText('Available: 0.07710412 SOL', { exact: false }).waitFor();
    await panel.getByText('0.02 SOL stays reserved', { exact: false }).waitFor();
    assert.ok(await withdraw.isEnabled());
    page.once('dialog', dialog => dialog.accept());
    await panel.getByRole('button', { name: 'Approve verified payout' }).click();
    await panel.getByText('Verified payout queued', { exact: false }).waitFor();
    assert.equal(recoverCalls, 2);
    ownerConfirmations = 2;
    await panel.getByRole('button', { name: 'Refresh wallet' }).click();
    await panel.getByText('Owner test consents: 2/2', { exact: true }).waitFor();
    assert.ok(await testReturn.isEnabled());
    page.once('dialog', dialog => dialog.accept());
    await testReturn.click();
    await panel.getByText('Owner test transfer queued.', { exact: false }).waitFor();
    assert.equal(recoverCalls, 3);
    verifiedDecision = null;
    await panel.getByRole('button', { name: 'Refresh wallet' }).click();
    await panel.getByRole('button', { name: 'Refund original stakes' }).waitFor();
    page.once('dialog', dialog => dialog.accept());
    await panel.getByRole('button', { name: 'Refund original stakes' }).click();
    await panel.getByText('Refund queued to the wallets', { exact: false }).waitFor();
    assert.equal(recoverCalls, 4);
    const reset = panel.getByRole('button', { name: 'Reset Clash test history' });
    await Promise.all([page.waitForEvent('dialog').then(async dialog => {
        assert.match(dialog.message(), /2 Clash test match.*stop any new match payouts.*not resent/s);
        await dialog.dismiss();
    }), reset.click()]);
    assert.equal(resetApplies, 0);
    await Promise.all([page.waitForEvent('dialog').then(dialog => dialog.accept()), reset.click()]);
    await panel.getByText('Archived 2 Clash test match(es). No SOL was sent.', { exact: false }).waitFor();
    await reset.waitFor({ state: 'hidden' });
    await panel.getByText('Archived test history is cleared.', { exact: false }).waitFor();
    assert.equal(await panel.getByRole('button', { name: 'Refund original stakes' }).count(), 0);
    assert.equal(await panel.getByText('Clash Player vs Rival', { exact: true }).count(), 0);
    assert.equal(resetPreviews, 2);
    assert.equal(resetApplies, 1);
    page.once('dialog', dialog => dialog.accept());
    await withdraw.click();
    await panel.getByText('Withdrawal pending.', { exact: false }).waitFor();
    assert.ok(await withdraw.isDisabled());
    await panel.getByRole('combobox', { name: 'Wallet' }).selectOption('tournament');
    await panel.getByText('1 reward holders', { exact: false }).waitFor();
    await panel.getByText('Unclaimed prizes and active pools', { exact: true }).click();
    await panel.locator('details').getByText('Prize Winner', { exact: true }).waitFor();
    await panel.getByText('Tournament reward claim', { exact: true }).waitFor();
    assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    console.log('Wallets mobile UI: open-stake guard, withdrawal request, ownership and on-chain activity passed.');
} finally {
    await browser.close();
}
