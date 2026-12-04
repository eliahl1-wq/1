import React, { useEffect, useState } from 'react';
import '../styles/adminWallets.css';
import { clashMatchPath } from '../constants/modeCatalog';

const base = '/api/admin/dashboard';
const sol = value => value == null ? '—' : `${(value / 1e9).toLocaleString('en-US', { maximumFractionDigits: 9 })} SOL`;
const usd = value => value == null ? '—' : `$${Number(value).toFixed(2)}`;
const stamp = value => value ? new Date(value).toLocaleString() : '—';
const short = value => value ? `${value.slice(0, 5)}…${value.slice(-4)}` : '—';
const readable = value => value?.replaceAll('_', ' ') || '—';
const resetBlockers = {
    test_reset_already_run: 'The one-time reset has already run.',
    matches_outside_confirmed_test_window: 'There are matches outside the original test window.',
    escrow_withdrawal_pending: 'An escrow withdrawal is still pending.',
    match_not_finished: 'A match is still active.',
    escrow_not_reconciled: 'The original deposits or an earlier settlement could not be verified.',
    too_many_matches_for_one_reset: 'There are too many matches for a single reset.',
};
const txLink = signature => `https://explorer.solana.com/tx/${encodeURIComponent(signature)}`;

function Rows({ values, empty = 'Nothing to show.' }) {
    return values.length ? <ul className="wallet-admin-rows">{values}</ul> : <p className="wallet-admin-muted">{empty}</p>;
}

export default function AdminWalletsPanel({ fetchAdmin, balances, selected, onSelect, onRefreshBalances, onOpenRewards, children }) {
    const [page, setPage] = useState([]);
    const [refresh, setRefresh] = useState(0);
    const [detail, setDetail] = useState(null);
    const [activity, setActivity] = useState(null);
    const [busy, setBusy] = useState(false);
    const [action, setAction] = useState('');
    const supported = [
        ['house', 'Main House', balances?.mainHouse],
        ['clash', 'Clash Escrow', balances?.clashWallets?.escrow],
        ['tournament', 'Tournament Wallet', balances?.tournamentWallet],
        ['reward', 'Reward Wallet', balances?.rewardWallet],
        ['vault', 'Owner Vault', balances?.ownerVault],
        ...(balances?.brWallets || []).map(wallet => [`br:${wallet.address}`, wallet.label, wallet]),
    ];
    const wallet = supported.find(([id]) => id === selected)?.[2];
    const cursor = page.at(-1);
    const detailsPath = { clash: 'clash-escrow', tournament: 'tournament-wallet-ownership', reward: 'rewards' }[selected];

    useEffect(() => {
        const abort = new AbortController();
        if (detailsPath) fetchAdmin(`${base}/${detailsPath}`, { signal: abort.signal })
            .then(data => { if (!abort.signal.aborted) setDetail({ selected, data }); })
            .catch(error => { if (!abort.signal.aborted) setDetail({ selected, error: error.message }); });
        return () => abort.abort();
    }, [detailsPath, selected, fetchAdmin, refresh]);

    useEffect(() => {
        const abort = new AbortController();
        const params = new URLSearchParams({ wallet: selected, ...(cursor && { before: cursor }) });
        if (wallet?.address) fetchAdmin(`${base}/wallet-activity?${params}`, { signal: abort.signal })
            .then(data => { if (!abort.signal.aborted) setActivity({ selected, cursor, data }); })
            .catch(error => { if (!abort.signal.aborted) setActivity({ selected, cursor, error: error.message }); });
        return () => abort.abort();
    }, [selected, cursor, wallet?.address, fetchAdmin, refresh]);

    const detailState = detail?.selected === selected ? detail : null;
    const activityState = activity?.selected === selected && activity.cursor === cursor ? activity : null;
    const escrow = selected === 'clash' ? detailState?.data?.escrow : null;
    const reconcilingMatches = escrow?.matches?.filter(match => match.reconcilingReset) || [];
    const visibleClashMatches = escrow?.matches?.filter(match => !match.reconcilingReset) || [];
    const archivedPendingCount = escrow?.archivedPendingCount ?? reconcilingMatches.length;
    const activeClashCount = Math.max(0, (escrow?.openCount || 0) - archivedPendingCount);
    const archivedHeld = escrow?.archivedHeldLamports ?? (archivedPendingCount && activeClashCount === 0 ? escrow?.heldLamports : null);
    const tournament = selected === 'tournament' ? detailState?.data : null;
    const rewards = selected === 'reward' ? detailState?.data : null;
    const reload = () => { setRefresh(n => n + 1); onRefreshBalances(); };
    async function submit(path, body, external = false) {
        setBusy(true);
        setAction('');
        try {
            const data = await fetchAdmin(external ? path : `${base}/clash-escrow/${path}`, { method: 'POST', body: JSON.stringify(body) });
            setAction(data.signature ? `Withdrawal queued. Refresh for final status. Signature: ${short(data.signature)}`
                : data.recovery === 'owner_test_vault' ? 'Owner test transfer queued. Wait for on-chain confirmation.'
                : data.recovery === 'recheck' ? 'Match recheck queued. Funds stay reserved until Solana confirms the outcome.'
                    : data.recovery === 'payout' ? 'Verified payout queued to the recorded winner.'
                        : data.recovery === 'refund' ? 'Refund queued to the wallets that paid the original stakes.'
                            : 'Refund requested. Funds go back to the original players.');
        } catch (error) { setAction(error.message); }
        finally { setBusy(false); reload(); }
    }

    async function resetTestHistory() {
        const path = '/api/external-games/admin/test-history/reset';
        const request = body => fetchAdmin(path, { method: 'POST', body: JSON.stringify(body) });
        setBusy(true);
        setAction('');
        let refreshAfter = false;
        try {
            const preview = await request({ phase: 'preview' });
            if (!preview.reviewToken) {
                const reasons = [...new Set((preview.blockers || []).map(blocker => resetBlockers[blocker.reason] || readable(blocker.reason)))];
                setAction(reasons.length ? `Test reset blocked: ${reasons.join(' ')}` : 'No Clash test matches to reset.');
                return;
            }
            const pendingEscrow = Number(preview.escrowChecksPending || 0);
            const summary = pendingEscrow ? ' Any existing Solana transaction is checked separately and is not resent.' : '';
            if (!window.confirm(`Archive ${preview.count} Clash test match(es) and stop any new match payouts?${summary}

Confirm only if all of these are your tests. This does not send any SOL.`)) return;
            refreshAfter = true;
            const result = await request({ phase: 'apply', reviewToken: preview.reviewToken, confirmation: 'RESET OWNER CLASH TESTS' });
            const escrowNote = result.escrowChecksPending
                ? ' Escrow reservations are checked separately; refresh the wallet for the available balance.'
                : result.releasedLamports > 0 ? ` ${sol(result.releasedLamports)} released in the same wallet.` : '';
            setAction(`Archived ${result.archived} Clash test match(es). No SOL was sent.${escrowNote}`);
        } catch (error) { setAction(error.message); }
        finally { setBusy(false); if (refreshAfter) reload(); }
    }

    function withdraw() {
        const amount = escrow?.availableLamports;
        if (!amount || !window.confirm(`Send ${sol(amount)} from Clash Escrow to Owner Vault?\n\n${escrow.destination}\n\nMatch funds, rent and the refund buffer will stay in escrow.`)) return;
        submit('withdraw', { amountLamports: amount, confirmation: 'WITHDRAW CLASH SURPLUS' });
    }
    function refund(match) {
        if (!window.confirm('Refund each confirmed stake to the wallet that paid it? Nothing will go to Owner Vault.')) return;
        submit(`/api/external-games/admin/matches/${encodeURIComponent(match.id)}/recover`,
            { action: 'refund_original', confirmation: 'REFUND ORIGINAL CLASH STAKES' }, true);
    }

    function recover(match, action) {
        if (action === 'approve_verified' && !window.confirm(match.verifiedDecision === 'payout'
            ? 'Approve the verified payout to the recorded winner? This is not a withdrawal to Owner Vault.'
            : 'Approve the verified refund to the original players?')) return;
        if (action === 'owner_test_vault' && !window.confirm('Send these two confirmed owner test stakes to Owner Vault?')) return;
        submit(`/api/external-games/admin/matches/${encodeURIComponent(match.id)}/recover`,
            { action, ...(action === 'owner_test_vault' && { confirmation: 'RETURN OWNER TEST STAKES' }) }, true);
    }

    return <section className="wallet-admin" aria-label="Wallets">
        <div className="wallet-admin-toolbar">
            <label>Wallet <select className="input" value={selected} onChange={event => {
                setPage([]); setAction(''); setDetail(null); setActivity(null); onSelect(event.target.value);
            }}>{supported.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
            <button type="button" className="btn btn-ghost" onClick={reload}>Refresh wallet</button>
        </div>
        <div className="wallet-admin-card wallet-admin-balance">
            <div><small>On-chain balance</small><strong>{wallet?.error ? '—' : sol(wallet?.balanceSol == null ? null : Math.round(wallet.balanceSol * 1e9))}</strong>
                <small>{wallet?.error ? 'Balance unavailable' : usd(wallet?.balanceUsd)}</small></div>
            {wallet?.address ? <a href={`https://explorer.solana.com/address/${encodeURIComponent(wallet.address)}`} target="_blank" rel="noreferrer" className="mono" title={wallet.address}>{wallet.address} ↗</a>
                : <span className="wallet-admin-muted">{balances ? 'Wallet not configured' : 'Loading wallet…'}</span>}
        </div>
        {detailState?.error && <p className="product-alert product-alert--error" role="alert">{detailState.error}</p>}
        {detailsPath && !detailState && <p className="wallet-admin-muted">Loading ownership…</p>}
        {escrow && <div className="wallet-admin-card">
            <div className="wallet-admin-toolbar">
                <div><h3>Escrow ownership</h3><span className="wallet-admin-muted">{activeClashCount} unresolved SOL match{activeClashCount === 1 ? '' : 'es'} ·{' '}
                    {sol(escrow.heldLamports)} in confirmed stakes · Available: {escrow.availableLamports == null ? 'Locked' : sol(escrow.availableLamports)}</span></div>
                <button type="button" className="btn btn-ghost" onClick={withdraw} disabled={busy || !detailState.data.dedicated || !(escrow.availableLamports > 0) || escrow.pendingWithdrawal}>
                    Withdraw surplus to Owner Vault
                </button>
            </div>
            {!detailState.data.dedicated ? <p className="wallet-admin-muted">Withdrawal requires a dedicated Clash Escrow and Owner Vault.</p>
                : escrow.pendingWithdrawal ? <p className="wallet-admin-muted">Withdrawal pending. Paid matchmaking resumes after reconciliation.</p>
                    : escrow.availableLamports == null && activeClashCount > 0 ? <p className="wallet-admin-muted">Surplus is locked while match funding or settlement is uncertain. Verified matches settle automatically; eligible unresolved matches can be refunded below.</p>
                        : escrow.retainedLamports != null && <p className="wallet-admin-muted">
                            {sol(escrow.retainedLamports)} stays for rent and the refund buffer.
                            {escrow.reservedMatchLamports > 0 && ` An additional ${sol(escrow.reservedMatchLamports)} stays reserved for unresolved matches.`}
                        </p>}
            {escrow.testResetAvailable === true && detailState.data.dedicated && (
                <button type="button" className="btn btn-ghost" onClick={resetTestHistory} disabled={busy}>
                    Reset Clash test history
                </button>
            )}
            {action && <p role="status">{action}</p>}
            {archivedPendingCount > 0 && <p className="wallet-admin-muted">
                Archived test history is cleared. {archivedHeld == null ? 'A test escrow reservation' : sol(archivedHeld)} remains reserved
                while an earlier transaction is checked. No new match payment will be sent.
            </p>}
            {visibleClashMatches.length > 0 && <Rows values={visibleClashMatches.map(match => <li key={match.id}>
                <div><strong>{match.players.map(player => player.username || player.name).join(' vs ')}</strong>
                    <small>{match.mode === 'classic-1v1' ? 'Classic 1v1' : 'Triple Draft'} · {readable(match.status)} · {match.players.map(p => `${p.username || p.name}: ${p.funding}`).join(' / ')}</small></div>
                <span>{sol(match.stakeLamports)} / player</span>
                <small className="mono">Match ID: {match.id}</small>
                <div>
                    {match.ownerTest && <div>
                        <small>Owner test consents: {match.ownerTest.confirmations}/2</small>
                        {match.ownerTest.confirmations < 2 && <a href={clashMatchPath(match.id)} target="_blank" rel="noreferrer">Open match for consent on both accounts</a>}
                        <button className="btn btn-ghost" type="button" disabled={busy || match.ownerTest.confirmations !== 2 || escrow.pendingWithdrawal}
                            onClick={() => recover(match, 'owner_test_vault')}>Return test stakes to Owner Vault</button>
                    </div>}
                    {match.verifiedDecision && <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => recover(match, 'approve_verified')}>
                        {match.verifiedDecision === 'payout' ? 'Approve verified payout' : 'Approve verified refund'}
                    </button>}
                    {match.canRecheck && <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => recover(match, 'recheck')}>Recheck locked match</button>}
                    <button className="btn btn-ghost" type="button" disabled={busy || !match.canRecheck || match.verifiedDecision === 'payout' || escrow.pendingWithdrawal}
                        onClick={() => refund(match)}>Refund original stakes</button>
                    {match.status === 'funding_review' && <small>Funding is not confirmed. Recheck before any payout.</small>}
                    {match.status === 'settlement_review' && <small>Previous payout needs confirmation. Recheck will not create a replacement transfer.</small>}
                    {match.status === 'refund_fee_buffer_required' && <small>Escrow does not have enough spare SOL for the refund network fee.</small>}
                </div>
            </li>)} />}
            {activeClashCount > visibleClashMatches.length && <small className="wallet-admin-muted">Showing the latest {visibleClashMatches.length} unresolved matches.</small>}
            {!!escrow.withdrawals.length && <details className="wallet-admin-details"><summary>Owner withdrawal history</summary>
                <Rows values={escrow.withdrawals.map(row => <li key={row._id}>
                    <div><strong>{sol(row.amount)}</strong><small>{[row.username, stamp(row.createdAt), readable(row.status)].filter(Boolean).join(' · ')}</small></div>
                    <a href={txLink(row.signature)} target="_blank" rel="noreferrer">{short(row.signature)} ↗</a>
                </li>)} />
            </details>}
        </div>}
        {tournament && <div className="wallet-admin-card"><h3>Tournament ownership</h3>
            <p className="wallet-admin-muted">{tournament.total?.owners || 0} reward holders · {sol(tournament.total?.available || 0)} available · {sol(tournament.total?.reserved || 0)} in active claims</p>
            <details className="wallet-admin-details"><summary>Unclaimed prizes and active pools</summary>
                <Rows values={[
                    ...tournament.users.map(user => <li key={user._id}><div><strong>{user.username}</strong><small>Unclaimed prize · {sol(user.tournamentRewardClaimReservedLamports || 0)} in claim</small></div><span>{sol(user.tournamentRewardsLamports || 0)}</span></li>),
                    ...tournament.tournaments.map(row => <li key={row._id}><div><strong>{row.name}</strong><small>{row.status} · {row.totalAttempts} entries · collected stakes</small></div><span>{sol(row.totalCollectedLamports)}</span></li>),
                ]} empty="No unclaimed prizes or funded active pools." />
            </details>
        </div>}
        {rewards && <div className="wallet-admin-card"><div className="wallet-admin-toolbar">
            <div><h3>Reward ownership</h3><span className="wallet-admin-muted">{rewards.totals.rewardWalletOwners} holders · {usd(rewards.totals.rewardWalletLiabilityUsd)} owed</span></div>
            <button type="button" className="btn btn-ghost" onClick={onOpenRewards}>Open full rewards ledger</button></div>
            <details className="wallet-admin-details"><summary>Largest outstanding balances</summary>
                <Rows values={rewards.owners.filter(row => row.rewardWalletUsd > 0).sort((a, b) => b.rewardWalletUsd - a.rewardWalletUsd).slice(0, 8)
                    .map(row => <li key={row.id}><strong>{row.username}</strong><span>{usd(row.rewardWalletUsd)}</span></li>)} />
            </details>
        </div>}
        {selected === 'vault' && <p className="wallet-admin-muted">Owner destination for platform fees and wallet sweeps. Player liabilities are tracked at their source wallet.</p>}
        {selected.startsWith('br:') && <p className="wallet-admin-muted">Dedicated Battle Royale stake wallet. Transaction history shows confirmed movement; active match balances are not inferred from on-chain balances.</p>}
        {selected === 'house' && <details className="wallet-admin-card wallet-admin-details"><summary>Live Main House distribution</summary>{children}</details>}
        {wallet?.address && <div className="wallet-admin-card">
            <h3>On-chain activity</h3><p className="wallet-admin-muted">Finalized transactions, newest first. Amount shows the wallet’s net SOL change, including fees it paid.</p>
            {!activityState ? <p className="wallet-admin-muted">Loading transactions…</p> : activityState.error ? <p className="product-alert product-alert--error" role="alert">{activityState.error}</p> :
                <Rows empty="No finalized transactions found." values={(activityState.data.activity || []).map(row => <li key={row.signature}>
                    <div><strong>{row.reason}</strong><small>{[row.username, row.peers.map(short).join(', '), stamp(row.at), row.status === 'failed' && 'Failed'].filter(Boolean).join(' · ')}</small></div>
                    <span className="mono">{row.deltaLamports > 0 && '+'}{sol(row.deltaLamports)}</span>
                    <a href={txLink(row.signature)} target="_blank" rel="noreferrer" aria-label={`View transaction ${short(row.signature)}`}>Explorer ↗</a>
                </li>)} />}
            {(page.length > 0 || activityState?.data?.hasMore) && <div className="wallet-admin-pagination">
                <button type="button" className="btn btn-ghost" disabled={!page.length} onClick={() => setPage(current => current.slice(0, -1))}>Newer</button>
                <button type="button" className="btn btn-ghost" disabled={!activityState?.data?.hasMore} onClick={() => setPage(current => [...current, activityState.data.activity.at(-1).signature])}>Older</button>
            </div>}
        </div>}
    </section>;
}
