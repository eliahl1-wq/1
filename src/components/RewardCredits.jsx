import React, { useEffect, useState } from 'react';
import { API_URL } from '../utils/apiBase';

export const usd = n => '$' + Number(n).toFixed(2);

export function tokenAmount(raw, decimals, exact = false) {
    if (!/^\d+$/.test(raw) || !Number.isInteger(decimals) || decimals < 0 || decimals > 12) return '—';
    const digits = String(raw).padStart(decimals + 1, '0');
    const whole = BigInt(digits.slice(0, digits.length - decimals)).toLocaleString('en-US');
    const fraction = digits.slice(digits.length - decimals).replace(/0+$/, '');
    const part = exact || whole === '0' ? fraction : fraction.slice(0, 3).replace(/0+$/, '');
    return whole + (part ? '.' + part : '');
}

export function useCreditEstimates(user, visible) {
    const [data, setData] = useState(null);
    const [revision, setRevision] = useState(0);
    const id = user?._id || user?.id;
    useEffect(() => {
        if (!id || !visible || !user.rewardCreditPayouts) return;
        const controller = new AbortController();
        let fetching = false;
        async function update() {
            if (document.hidden || fetching) return;
            fetching = true;
            try {
                const res = await fetch(API_URL + '/api/user/reward-estimates', {
                    headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
                    signal: controller.signal, cache: 'no-store',
                });
                if (!res.ok) throw new Error();
                const result = await res.json();
                if (!controller.signal.aborted) setData({ ...result, id, validUntil: Math.min(result.expiresAt || Infinity, Date.now() + 40000) });
            } catch {
                if (!controller.signal.aborted) setData({ id, estimates: {} });
            } finally { fetching = false; }
        }
        update();
        const timer = setInterval(update, 25000);
        const expire = setInterval(() => setData(value => value?.validUntil < Date.now() ? { id, estimates: {} } : value), 1000);
        document.addEventListener('visibilitychange', update);
        return () => {
            controller.abort();
            clearInterval(timer);
            clearInterval(expire);
            document.removeEventListener('visibilitychange', update);
        };
    }, [id, visible, user?.rewardCreditPayouts, user?.rewardClaimInProgress, user?.rewardCreditVersion, revision]);
    return [data?.id === id && user?.rewardCreditPayouts ? data : null, () => { setData(null); setRevision(n => n + 1); }];
}

export function CreditEstimate({ quote, loading }) {
    return <span className="credit-estimate">{quote
        ? '≈ ' + tokenAmount(quote.quoted, quote.decimals) + ' Arenifi Credits'
        : loading ? 'Updating estimate…' : 'Estimate unavailable'}</span>;
}

export function CreditReview({ snapshot, onConfirm, onCancel }) {
    const quote = snapshot.estimates.available;
    const [expired, setExpired] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => setExpired(true), Math.max(0, snapshot.validUntil - Date.now()));
        return () => clearTimeout(timer);
    }, [snapshot]);
    return <>
        <h3 id="credit-review-title">Claim {usd(quote.usd)} reward</h3>
        <CreditEstimate quote={quote} />
        <div className="credit-details">
            <span>Minimum after slippage</span>
            <strong>{tokenAmount(quote.minimum, quote.decimals, true)} Credits</strong>
            <span>Estimated price impact</span><strong>{(quote.impactBps / 100).toFixed(2)}%</strong>
            <span>Max slippage</span><strong>{(quote.slippageBps / 100).toFixed(2)}%</strong>
        </div>
        <small>Swap fees are included in the estimate. Arenifi covers network fees and token account creation.</small>
        {quote.routeFees?.map((fee, i) => <small key={i} className="credit-route-fee">
            Estimated route fee • {fee.mint === 'So11111111111111111111111111111111111111112'
                ? tokenAmount(fee.raw, 9, true) + ' SOL' : fee.raw + ' base units of ' + fee.mint}
        </small>)}
        <p>Destination wallet</p><code>{snapshot.owner}</code>
        <div className="credit-actions">
            <button type="button" className="btn" onClick={onCancel} autoFocus>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={() => onConfirm(expired)}>{expired ? 'Refresh estimate' : 'Confirm claim'}</button>
        </div>
    </>;
}

export function CreditReceipt({ claim }) {
    return <span className="credit-receipt">
        {tokenAmount(claim.received, claim.decimals, true)} Arenifi Credits received
        <a href={'https://solscan.io/tx/' + claim.signature} target="_blank" rel="noopener noreferrer">View on Solscan ↗</a>
    </span>;
}
