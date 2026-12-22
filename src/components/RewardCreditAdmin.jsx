import React, { useEffect, useState } from 'react';
import { API_URL } from '../utils/apiBase';
import { tokenAmount, usd } from './RewardCredits';

export default function RewardCreditAdmin() {
    const [report, setReport] = useState();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(false);
    async function load(enabled) {
        setBusy(true);
        const change = typeof enabled === 'boolean';
        try {
            const response = await fetch(API_URL + '/api/admin/reward-credits' + (change ? '/testing' : ''), {
                headers: { Authorization: 'Bearer ' + localStorage.getItem('token'), 'Content-Type': 'application/json' },
                ...(change && { method: 'POST', body: JSON.stringify({ enabled }) }),
            });
            if (!response.ok) throw new Error();
            setReport(await response.json());
            setError(false);
        } catch { setError(true); }
        finally { setBusy(false); }
    }
    useEffect(() => { load(); }, []);
    return <>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <strong>{report?.mode === 'admin' ? (report.testing ? 'Admin payouts on' : 'Admin payouts off') :
                report?.mode === 'public' ? 'Public payouts' : report ? 'Disabled' : 'Checking configuration'}</strong>
            <button type="button" className="btn" disabled={busy} onClick={() => load()}>Refresh</button>
            {report?.mode === 'admin' && <button type="button" className="btn btn-primary" disabled={busy}
                onClick={() => load(!report.testing)}>{report.testing ? 'Disable admin payouts' : 'Enable real payouts for admins only'}</button>}
        </div>
        {error && <p role="alert">Could not refresh the payout settings.</p>}
        {report && <>
            <code style={{ overflowWrap: 'anywhere' }}>{report.mint}</code>
            <p>One signature covers both the swap and delivery. Route fees are included in output.</p>
            <div className="admin-table-wrap">
                <table className="admin-data-table">
                    <thead><tr>{['Status', 'Claims', 'USD', 'SOL spent', 'Credits delivered'].map(label => <th key={label}>{label}</th>)}</tr></thead>
                    <tbody>{report.totals.map(({ _id, count, usd: value, lamports, tokens }) =>
                        <tr key={_id.status + _id.decimals}><td>{_id.status === 'broadcast' ? 'Pending' : _id.status}</td>
                            <td>{count}</td><td>{usd(value)}</td>
                            <td>{_id.status === 'confirmed' ? tokenAmount(lamports, 9, true) : '—'}</td>
                            <td>{_id.status === 'confirmed' ? tokenAmount(tokens, _id.decimals, true) : '—'}</td></tr>)}</tbody>
                </table>
                {!report.claims.length ? <p>No credit payouts yet.</p> : <table className="admin-data-table">
                    <thead><tr>{['Claim', 'Status', 'Value', 'Swap & delivery', 'Impact', 'Network / rent (SOL)', 'Route fees'].map(label => <th key={label}>{label}</th>)}</tr></thead>
                    <tbody>{report.claims.map(({ id, status, amountUsd, signature, conversion: c, error }) => <tr key={id}>
                        <td>{id}</td><td>{status === 'broadcast' ? 'Pending' : status} {error || c.review}</td><td>{usd(amountUsd)}</td>
                        <td><a href={'https://solscan.io/tx/' + signature} title={signature} target="_blank" rel="noopener noreferrer">{signature.slice(0, 10)}… ↗</a></td>
                        <td>{(c.impactBps / 100).toFixed(2)}%</td>
                        <td>{status !== 'confirmed' && 'Est. '}{c.networkFee / 1e9} / {c.ataRent / 1e9}</td>
                        <td>{c.routeFees?.length ? c.routeFees.map((f, index) => <div key={index} title={f.mint}>{f.raw} base units · {f.mint.slice(0, 8)}…</div>) : 'Included, no breakdown'}</td>
                    </tr>)}</tbody>
                </table>}
            </div>
        </>}
    </>;
}
