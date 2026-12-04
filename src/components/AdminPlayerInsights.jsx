import React, { useMemo, useState } from 'react';
import '../styles/adminPlayerInsights.css';

const count = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const asCount = value => value == null ? '—' : count.format(value);
const deviceLabels = { phone: 'Phone', tablet: 'Tablet', desktop: 'Desktop', unknown: 'Unknown' };
const allKinds = ['phone', 'tablet', 'desktop', 'unknown'];

export function AdminDevice({ device }) {
    if (!device) return null;
    return <span className="admin-device">
        <strong>{deviceLabels[device.kind] || 'Unknown'}</strong>
        {[device.os, device.browser].filter(Boolean).join(' · ') || null}
    </span>;
}

export function AdminAccountBehavior({ behavior, modeLabel }) {
    if (!behavior) return null;
    const entries = (behavior.paidEntries || 0) + (behavior.freeEntries || 0);
    return <section className="admin-behavior" aria-label="Recent account behavior">
        <header><span>Last {behavior.days} days · UTC</span><h3>Behavior &amp; devices</h3></header>
        <dl className="admin-behavior__facts">
            <div><dt>Game entries</dt><dd>{asCount(entries)}</dd><small>{asCount(behavior.gameDays)} days with an entry</small></div>
            <div><dt>Paid / free</dt><dd>{asCount(behavior.paidEntries)} / {asCount(behavior.freeEntries)}</dd><small>Recorded game entries</small></div>
            <div><dt>Confirmed deposits</dt><dd>{asCount(behavior.deposits)}</dd><small>Recorded for this account</small></div>
            <div><dt>Tracked web days</dt><dd>{asCount(behavior.observedDays)}</dd><small>{behavior.observedDays == null
                ? 'Tracking unavailable' : !behavior.observedDays ? 'No tracked visits found' : `Mobile/tablet ${asCount(behavior.mobileDays)} · Desktop ${asCount(behavior.desktopDays)}`}</small></div>
        </dl>
        {!!behavior.topModes?.length && <ul className="admin-behavior__modes" aria-label="Most played modes">
            {behavior.topModes.map(item => <li key={item.mode}>{modeLabel(item.mode)} <strong>{asCount(item.entries)} entries</strong></li>)}
        </ul>}
        <p>Tracked browsing is estimated from observed browser activity. A day can include more than one device type.</p>
    </section>;
}

export function AdminLiveVisitors({ rows = [], openUser, relativeTime }) {
    const [device, setDevice] = useState('all');
    const [account, setAccount] = useState('all');
    const [search, setSearch] = useState('');
    const [showNetwork, setShowNetwork] = useState(false);
    const kind = row => allKinds.includes(row.device?.kind) ? row.device.kind : 'unknown';
    const filtered = useMemo(() => {
        const query = search.trim().toLowerCase();
        return rows.filter(row => (device === 'all' || kind(row) === device)
            && (account === 'all' || (account === 'signed-in') === Boolean(row.userId))
            && (!query || [row.username, row.page, row.country].some(value => String(value || '').toLowerCase().includes(query))));
    }, [rows, device, account, search]);
    return <div className="admin-live-visitors">
        <div className="admin-live-visitors__summary">
            <span><strong>{rows.length}</strong> live records</span>
            <span><strong>{rows.filter(row => row.userId).length}</strong> signed-in</span>
            <span><strong>{rows.filter(row => ['phone', 'tablet'].includes(kind(row))).length}</strong> on phone/tablet</span>
        </div>
        <div className="admin-live-visitors__filters">
            <label>Device<select className="input" value={device} onChange={event => setDevice(event.target.value)}>
                <option value="all">All devices</option>
                {allKinds.map(key => <option value={key} key={key}>{deviceLabels[key]}</option>)}
            </select></label>
            <label>Session<select className="input" value={account} onChange={event => setAccount(event.target.value)}>
                <option value="all">All sessions</option><option value="signed-in">Signed in</option><option value="guest">Guests</option>
            </select></label>
            <label>Find<input className="input" type="search" placeholder="Account, page, or country" value={search} onChange={event => setSearch(event.target.value)} /></label>
            <label className="admin-network-toggle"><input type="checkbox" checked={showNetwork} onChange={event => setShowNetwork(event.target.checked)} /> Show IPs</label>
        </div>
        <div className="admin-live-visitors__list" aria-live="polite">
            {!filtered.length && <p>No live visitors match these filters.</p>}
            {filtered.map((row, index) => <article key={row.id || index}>
                <div>{row.userId ? <button type="button" className="admin-link-btn" onClick={() => openUser(row.userId)}>{row.username || 'Account'}</button> : <strong>Guest</strong>}
                    <small>{row.page && row.page !== 'unknown' ? row.page : 'Unknown page'}{row.country && row.country !== 'Unknown' ? ` · ${row.country}` : ''}</small></div>
                <div><AdminDevice device={row.device || { kind: 'unknown' }} /><small>{relativeTime(row.lastSeen)}</small></div>
                {showNetwork && row.ip && <small className="mono admin-live-visitors__ip">IP: {row.ip}</small>}
            </article>)}
        </div>
        <p className="admin-live-visitors__foot">One recent session per signed-in account; guest browser records are not unique people.</p>
    </div>;
}
