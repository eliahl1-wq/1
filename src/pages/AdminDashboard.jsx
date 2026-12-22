import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Background from '../components/Background';
import AppTopbar from '../components/AppTopbar';
import ProductPageHeader from '../components/ProductPageHeader';
import TournamentAdminPanel from '../components/TournamentAdminPanel';
import AffiliateAdminPanel from '../components/AffiliateAdminPanel';
import TokenLaunchAdminPanel from '../components/TokenLaunchAdminPanel';
import RewardCreditAdmin from '../components/RewardCreditAdmin';
import AdminGrowthPanel from '../components/AdminGrowthPanel';
import AdminWalletsPanel from '../components/AdminWalletsPanel';
import '../styles/ui.css';
import OverviewBreakdownChart from '../components/OverviewBreakdownChart';
import { AdminAccountBehavior, AdminDevice, AdminLiveVisitors } from '../components/AdminPlayerInsights';
import { API_URL } from '../utils/apiBase';

const API_BASE = API_URL;

const PREGAME_PLAYING_MODES = [
    { key: 'agar', label: 'Agar · Normal' },
    { key: 'slither', label: 'Slither · Normal' },
    { key: 'competitiveSlither', label: 'Slither · Arena' },
    { key: 'surviv', label: 'Surviv · Normal' },
    { key: 'brAgar', label: 'Agar · Battle Royale' },
    { key: 'brSlither', label: 'Slither · Battle Royale' },
];

const EMPTY_PREGAME_PLAYING = Object.freeze(Object.fromEntries(PREGAME_PLAYING_MODES.map(({ key }) => [key, 0])));

const ADMIN_OVERVIEW_RANGES = [1, 7, 30, 90];
const ADMIN_OVERVIEW_RANGE_KEY = 'arenifi.admin.overview.range';
const ADMIN_OVERVIEW_CACHE_KEY = 'arenifi.admin.overview.cache.v5';
const ADMIN_OVERVIEW_CACHE_MAX_AGE_MS = 30_000;

function getSavedOverviewRange() {
    try {
        const days = Number(window.localStorage.getItem(ADMIN_OVERVIEW_RANGE_KEY));
        return ADMIN_OVERVIEW_RANGES.includes(days) ? days : 30;
    } catch {
        return 30;
    }
}

function getSavedOverviewCache() {
    try {
        const parsed = JSON.parse(window.sessionStorage.getItem(ADMIN_OVERVIEW_CACHE_KEY) || '{}');
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

function saveOverviewCache(cache) {
    try {
        window.sessionStorage.setItem(ADMIN_OVERVIEW_CACHE_KEY, JSON.stringify(cache));
    } catch {
        // The dashboard still works when storage is unavailable or full.
    }
}

const TABS = [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: 'Users' },
    { id: 'activity', label: 'Activity' },
    { id: 'wallets', label: 'Wallets' },
    { id: 'issues', label: 'Issues' },
    { id: 'reports', label: 'Bug reports' },
    { id: 'tournaments', label: 'Tournaments' },
    { id: 'affiliates', label: 'Affiliates' },
    { id: 'rewards', label: 'Rewards' },
    { id: 'operations', label: 'Operations' },
    { id: 'token-launch', label: 'Token launch' },
];

const ISSUE_CATEGORY_TABS = [
    { id: 'all', label: 'All' },
    { id: 'anticheat', label: 'Anti-cheat' },
    { id: 'rewards', label: 'Reward alerts' },
    { id: 'cashout', label: 'Cashouts' },
    { id: 'economy', label: 'Economy' },
    { id: 'wallet', label: 'Wallets' },
    { id: 'solana', label: 'Solana' },
    { id: 'system', label: 'System' },
];

const USER_SORT_OPTIONS = [
    { value: 'activity_desc', label: 'Active first' },
    { value: 'last_active_desc', label: 'Recently active' },
    { value: 'balance_desc', label: 'Highest balance' },
    { value: 'balance_asc', label: 'Lowest balance' },
    { value: 'deposits_desc', label: 'Most deposited' },
    { value: 'game_spend_desc', label: 'Most played for' },
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
    { value: 'username_asc', label: 'Username A–Z' },
];

const TX_CATEGORY_OPTIONS = [
    { value: '', label: 'All categories' },
    { value: 'deposit', label: 'Deposits' },
    { value: 'withdraw', label: 'Withdrawals' },
    { value: 'entry', label: 'Game entries' },
    { value: 'cashout', label: 'Cashouts' },
    { value: 'death', label: 'Deaths' },
    { value: 'sweep', label: 'Owner sweeps' },
];

const TX_TYPE_OPTIONS = [
    { value: '', label: 'All types' },
    { value: 'deposit', label: 'Deposit' },
    { value: 'withdraw', label: 'Withdraw' },
    { value: 'game', label: 'Game' },
];

const LIVE_CATEGORY_FILTERS = [
    { value: '', label: 'All activity' },
    { value: 'entry', label: 'Entries' },
    { value: 'cashout', label: 'Cashouts' },
    { value: 'death', label: 'Deaths' },
    { value: 'deposit', label: 'Deposits' },
    { value: 'withdraw', label: 'Withdrawals' },
    { value: 'sweep', label: 'Sweeps' },
];

function formatUsd(n) {
    return `$${Number(n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatSol(n) {
    if (n == null) return '—';
    return `${Number(n).toFixed(4)} SOL`;
}

function formatCompactNumber(n, maximumFractionDigits = 1) {
    return Number(n ?? 0).toLocaleString(undefined, {
        notation: Math.abs(Number(n ?? 0)) >= 1000 ? 'compact' : 'standard',
        maximumFractionDigits,
    });
}

function formatDate(d) {
    if (!d) return '—';
    return new Date(d).toLocaleString();
}

function formatRelativeTime(d) {
    if (!d) return '—';
    const ms = Date.now() - new Date(d).getTime();
    if (ms < 5000) return 'just now';
    if (ms < 60000) return `${Math.floor(ms / 1000)}s ago`;
    if (ms < 3600000) return `${Math.floor(ms / 60000)}m ago`;
    if (ms < 86400000) return `${Math.floor(ms / 3600000)}h ago`;
    return formatDate(d);
}

function formatCountdown(ms) {
    if (ms == null || ms <= 0) return '00:00:00';
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return [h, m, s].map(n => String(n).padStart(2, '0')).join(':');
}

function formatDuration(ms) {
    if (!ms) return '—';
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    if (h > 0) return `${h}h ${m}m`;
    return `${m} min`;
}

function classifyTxCategory(tx) {
    const m = tx.meta || {};
    if (tx.type === 'deposit') return 'deposit';
    if (['pool_sweep', 'br_owner_sweep', 'reward_owner_surplus_sweep', 'reward_pool_factory_reset', 'affiliate_pool_factory_reset'].includes(m.event)) return 'sweep';
    if (tx.type === 'game') {
        if (['join', 'br_join', 'free_ticket_join'].includes(m.event)) return 'entry';
        if (m.reason === 'Arena Death' || m.reason === 'BR Eliminated' || m.reason === 'Competitive Slither Death') return 'death';
        if (m.event === 'br_refund') return 'refund';
        return 'game';
    }
    if (tx.type === 'withdraw') {
        if (/Arena Cashout|Admin Forced|Auto Room Reset|BR Victory/i.test(m.reason || '')) return 'cashout';
        return 'withdraw';
    }
    return 'other';
}

function txActivityLabelClient(tx) {
    const m = tx.meta || {};
    const cat = classifyTxCategory(tx);
    switch (cat) {
        case 'deposit': return 'Deposit';
        case 'withdraw': return 'Withdrawal';
        case 'entry':
            if (m.event === 'br_join') return `BR entry · $${m.entryFeeUsd ?? '?'}`;
            if (m.event === 'free_ticket_join') return `Free ticket entry · ${m.mode || 'agar'} · $${m.entryFeeUsd ?? '?'} ticket`;
            return `Arena entry · ${m.mode || 'agar'} · $${m.entryFeeUsd ?? '?'}`;
        case 'cashout':
            if (m.isFreeTicketPlay) return `Free ticket reward · ${m.mode || 'arena'} · ${formatUsd(m.rewardCreditedUsd ?? tx.amountUsd ?? tx.amount)}`;
            return m.reason || 'Cashout';
        case 'death':
            if (m.isFreeTicketPlay) return `Free ticket death · ${m.mode || 'arena'} · no reward`;
            return m.reason || 'Eliminated';
        case 'refund': return 'BR refund';
        case 'sweep': return m.reason || 'Owner sweep';
        default: return m.reason || m.event || tx.type;
    }
}

function truncateAddr(addr) {
    if (!addr || addr === '—') return '—';
    return addr.length > 16 ? `${addr.slice(0, 8)}…${addr.slice(-6)}` : addr;
}

function OutcomeBadge({ outcome }) {
    const colors = {
        Win: { bg: 'rgba(34,197,94,0.12)', color: 'var(--green)' },
        Loss: { bg: 'rgba(239,68,68,0.12)', color: '#ef4444' },
        'Break-even': { bg: 'rgba(234,179,8,0.12)', color: 'var(--yellow)' },
        'Reward earned': { bg: 'rgba(34,197,94,0.12)', color: 'var(--green)' },
        Blocked: { bg: 'rgba(239,68,68,0.12)', color: '#ef4444' },
        'No reward': { bg: 'rgba(148,163,184,0.15)', color: '#94a3b8' },
        'In progress': { bg: 'rgba(59,130,246,0.12)', color: 'var(--blue)' },
        'Free play': { bg: 'rgba(139,92,246,0.14)', color: '#c4b5fd' },
        'Real money': { bg: 'rgba(34,197,94,0.12)', color: 'var(--green)' },
        'Free ticket': { bg: 'rgba(234,179,8,0.12)', color: 'var(--yellow)' },
        excluded: { bg: 'rgba(148,163,184,0.15)', color: '#94a3b8' },
    };
    const style = colors[outcome] || { bg: 'rgba(255,255,255,0.06)', color: 'var(--text-2)' };
    return (
        <span style={{
            display: 'inline-block',
            padding: '3px 10px',
            borderRadius: 'var(--r-full)',
            fontSize: '0.72rem',
            fontWeight: 700,
            background: style.bg,
            color: style.color,
        }}>
            {outcome}
        </span>
    );
}

function UserActivityBadge({ status }) {
    const config = {
        playing: { label: 'Playing', color: '#4ade80', bg: 'rgba(34,197,94,0.13)', dot: '#22c55e' },
        active: { label: 'Active', color: '#93c5fd', bg: 'rgba(59,130,246,0.13)', dot: '#60a5fa' },
        offline: { label: 'Offline', color: 'var(--text-3)', bg: 'rgba(148,163,184,0.1)', dot: '#64748b' },
    };
    const item = config[status] || config.offline;
    return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 9px', borderRadius: 'var(--r-full)', background: item.bg, color: item.color, fontSize: '0.7rem', fontWeight: 750 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: item.dot, boxShadow: status === 'offline' ? 'none' : `0 0 8px ${item.dot}` }} />
            {item.label}
        </span>
    );
}

function TypeBadge({ type }) {
    const colors = { deposit: 'var(--green)', withdraw: 'var(--blue)', game: 'var(--yellow)' };
    return (
        <span style={{ fontWeight: 700, fontSize: '0.72rem', color: colors[type] || 'var(--text)' }}>
            {type}
        </span>
    );
}

const CATEGORY_STYLES = {
    deposit: { bg: 'rgba(34,197,94,0.12)', color: 'var(--green)' },
    withdraw: { bg: 'rgba(59,130,246,0.12)', color: 'var(--blue)' },
    entry: { bg: 'rgba(234,179,8,0.12)', color: 'var(--yellow)' },
    cashout: { bg: 'rgba(34,197,94,0.18)', color: '#22c55e' },
    death: { bg: 'rgba(239,68,68,0.12)', color: '#ef4444' },
    sweep: { bg: 'rgba(168,85,247,0.12)', color: '#a855f7' },
    refund: { bg: 'rgba(148,163,184,0.15)', color: '#94a3b8' },
    game: { bg: 'rgba(234,179,8,0.08)', color: 'var(--yellow)' },
    other: { bg: 'rgba(255,255,255,0.06)', color: 'var(--text-2)' },
};

function CategoryBadge({ category }) {
    const style = CATEGORY_STYLES[category] || CATEGORY_STYLES.other;
    const labels = {
        deposit: 'Deposit',
        withdraw: 'Withdrawal',
        entry: 'Entry',
        cashout: 'Cashout',
        death: 'Death',
        sweep: 'Sweep',
        refund: 'Refund',
        game: 'Game',
        other: 'Other',
    };
    return (
        <span style={{
            display: 'inline-block',
            padding: '3px 10px',
            borderRadius: 'var(--r-full)',
            fontSize: '0.72rem',
            fontWeight: 700,
            background: style.bg,
            color: style.color,
        }}>
            {labels[category] || category}
        </span>
    );
}

function LiveIndicator({ active }) {
    if (!active) return null;
    return (
        <span className="admin-live-dot" title="Auto-refreshing">
            <span className="admin-live-dot-pulse" />
            LIVE
        </span>
    );
}

function FilterSelect({ label, value, onChange, options, style }) {
    return (
        <label className="admin-filter-field" style={style}>
            {label && <span className="admin-filter-label">{label}</span>}
            <select className="admin-filter-select" value={value} onChange={onChange}>
                {options.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                ))}
            </select>
        </label>
    );
}

function AdminFilterBar({ children, right }) {
    return (
        <div className="admin-filter-bar">
            <div className="admin-filter-bar-left">{children}</div>
            {right && <div className="admin-filter-bar-right">{right}</div>}
        </div>
    );
}

function AdminPager({ page, totalPages, total, pageSize, onChange }) {
    if (!total || totalPages <= 1) return null;
    const first = ((page - 1) * pageSize) + 1;
    const last = Math.min(total, page * pageSize);
    return (
        <div className="admin-pagination">
            <span>{first}–{last} of {total}</span>
            <div>
                <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
                <strong>Page {page} / {totalPages}</strong>
                <button type="button" className="btn btn-ghost" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Next</button>
            </div>
        </div>
    );
}

function WalletCard({ title, label, address, sol, usd, themeColor, fullAddress = false }) {
    return (
        <article className="admin-wallet-card" style={{ '--admin-wallet-accent': themeColor }}>
            <div className="admin-wallet-card__header">
                <p className="admin-wallet-card__title">{title}</p>
                {label && <span className="admin-wallet-card__badge">{label}</span>}
            </div>
            {address && <p className={`admin-wallet-card__address mono${fullAddress ? ' admin-wallet-card__address--full' : ''}`}>{fullAddress ? address : truncateAddr(address)}</p>}
            <p className="admin-wallet-card__balance mono">{sol}</p>
            <p className="admin-wallet-card__fiat mono">{usd}</p>
        </article>
    );
}

function ClashWalletCard({ title, label, wallet, supported, themeColor }) {
    return <WalletCard title={title} label={wallet ? label : supported ? 'Not configured' : 'Backend status unavailable'}
        address={wallet?.address} fullAddress themeColor={themeColor}
        sol={wallet?.balanceSol == null ? '—' : `${wallet.balanceSol.toLocaleString(undefined, { maximumFractionDigits: 9 })} SOL`}
        usd={wallet?.balanceUsd == null ? '—' : formatUsd(wallet.balanceUsd)} />;
}

function StatCard({ label, value, sub }) {
    return (
        <article className="admin-stat-card">
            <p className="admin-stat-card__label">{label}</p>
            <p className="admin-stat-card__value">{value}</p>
            {sub && <p className="admin-stat-card__sub">{sub}</p>}
        </article>
    );
}

function OverviewKpiCard({ label, value, sub, note, change, previous, previousLabel = 'Previous period', accent = 'violet', onClick, selected = false }) {
    const interactive = typeof onClick === 'function';
    const hasChange = change !== undefined;
    const changeLabel = change == null
        ? 'New'
        : `${change > 0 ? '+' : ''}${change}%`;
    const changeTone = change == null || change === 0 ? 'neutral' : change > 0 ? 'up' : 'down';
    const Component = interactive ? 'button' : 'article';
    return (
        <Component
            type={interactive ? 'button' : undefined}
            className={`admin-overview-kpi admin-overview-kpi--${accent}${interactive ? ' is-interactive' : ''}${selected ? ' is-selected' : ''}`}
            aria-pressed={interactive ? selected : undefined}
            onClick={onClick}
        >
            <div className="admin-overview-kpi__topline">
                <span>{label}</span>
                {hasChange && <span className={`admin-overview-kpi__change is-${changeTone}`}>{changeLabel}</span>}
            </div>
            <strong>{value}</strong>
            <p>{sub}</p>
            {note && <small className="admin-overview-kpi__note">{note}</small>}
            {previous != null && <small>{previousLabel}: {previous}</small>}
            {interactive && <i aria-hidden="true">{selected ? '●' : '↘'}</i>}
        </Component>
    );
}

const OVERVIEW_CHART_METRICS = {
    audience: {
        label: 'People',
        description: 'Daily visitors, registrations and depositing accounts. Visitor history starts when tracking is enabled.',
        series: [
            { key: 'visitors', label: 'Visitors', color: '#55cad8', average: true },
            { key: 'registrations', label: 'Registrations', color: '#9b87ff' },
            { key: 'depositors', label: 'Depositors', color: '#35d69f', average: true },
        ],
        format: value => formatCompactNumber(value, 0),
    },
    games: {
        label: 'Games',
        description: 'Recorded player entries from arenas and completed Clash matches, split into paid and free play.',
        series: [
            { key: 'paidGames', label: 'Real money', color: '#35d69f' },
            { key: 'freeGames', label: 'Free play', color: '#8f78ff' },
        ],
        format: value => formatCompactNumber(value, 0),
    },
    money: {
        label: 'Money',
        description: 'Daily USD movement. Free play is excluded from played volume. Clash payouts use their recorded settlement date.',
        series: [
            { key: 'paidVolumeUsd', label: 'Played', color: '#8f78ff' },
            { key: 'cashoutUsd', label: 'Cashed out', color: '#35d69f' },
            { key: 'depositsUsd', label: 'Deposited', color: '#f2b84b' },
            { key: 'feesUsd', label: 'Fees', color: '#55cad8' },
        ],
        format: value => formatUsd(value),
    },
    earnings: {
        label: 'Earnings',
        description: 'Confirmed owner earnings received through house and game-pool sweeps.',
        series: [{ key: 'ownerSweepUsd', label: 'Sweep earnings', color: '#35d69f' }],
        format: value => formatUsd(value),
    },
};

function OverviewTrendChart({ daily = [], breakdowns, breakdownKey, onBreakdownChange, metric = 'games', onMetricChange, rangeDays = 30, refreshing = false }) {
    const [view, setView] = useState('timeline');
    const [hoverIndex, setHoverIndex] = useState(null);
    const config = OVERVIEW_CHART_METRICS[metric] || OVERVIEW_CHART_METRICS.games;
    const width = 760;
    const height = 250;
    const left = 46;
    const right = 18;
    const top = 18;
    const bottom = 34;
    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;
    const values = config.series.flatMap(series => daily.map(point => Number(point[series.key]) || 0));
    const maxValue = Math.max(1, ...values);
    const xFor = index => left + (daily.length <= 1 ? plotWidth / 2 : (index / (daily.length - 1)) * plotWidth);
    const yFor = value => top + plotHeight - ((Number(value) || 0) / maxValue) * plotHeight;
    const pathFor = key => {
        let connected = false;
        return daily.map((point, index) => {
            if (point[key] == null) { connected = false; return ''; }
            const command = connected ? 'L' : 'M'; connected = true;
            return `${command} ${xFor(index).toFixed(2)} ${yFor(point[key]).toFixed(2)}`;
        }).join(' ');
    };
    const areaFor = key => {
        const indexes = daily.map((point, index) => point[key] == null ? -1 : index).filter(index => index >= 0);
        return indexes.length ? `${pathFor(key)} L ${xFor(indexes.at(-1)).toFixed(2)} ${top + plotHeight} L ${xFor(indexes[0]).toFixed(2)} ${top + plotHeight} Z` : '';
    };
    const effectiveHoverIndex = hoverIndex == null && daily.length === 1 ? 0 : hoverIndex;
    const hovered = effectiveHoverIndex == null ? null : daily[effectiveHoverIndex];
    const dateLabel = date => new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const summary = config.series.map(series => ({
        ...series,
        label: series.average ? `${series.label} / day` : series.label,
        total: daily.every(point => point[series.key] == null) ? null : daily.reduce((sum, point) => sum + (Number(point[series.key]) || 0), 0)
            / (series.average ? Math.max(1, daily.filter(point => point[series.key] != null).length) : 1),
    }));
    const labelIndexes = daily.length <= 7
        ? daily.map((_, index) => index)
        : [...new Set([0, Math.round((daily.length - 1) / 3), Math.round(((daily.length - 1) * 2) / 3), daily.length - 1])];

    return (
        <section className="admin-overview-chart-card">
            <header className="admin-overview-card-header">
                <div>
                    <span>{view === 'distribution' ? 'Breakdown' : 'Trend'}</span>
                    <h2>Platform activity</h2>
                    <p>{view === 'distribution' ? 'See what makes up the selected period, not how it changes day to day.'
                        : <>{config.description} {rangeDays === 1 ? 'Today is shown in UTC.' : 'Hover or tap for exact values.'}</>}</p>
                </div>
                <div className="admin-overview-chart-controls">
                    <div className="admin-overview-segmented" role="group" aria-label="Chart view">
                        {[['timeline', 'Timeline'], ['distribution', 'Breakdown']].map(([key, label]) => (
                            <button key={key} type="button" aria-pressed={view === key} className={view === key ? 'is-active' : ''}
                                onClick={() => { setView(key); setHoverIndex(null); }}>{label}</button>
                        ))}
                    </div>
                    <div className="admin-overview-segmented" role="group" aria-label="Chart metric">
                        {Object.entries(OVERVIEW_CHART_METRICS).map(([key, option]) => (
                            <button key={key} type="button" aria-pressed={metric === key} className={metric === key ? 'is-active' : ''}
                                onClick={() => { setHoverIndex(null); onMetricChange?.(key); onBreakdownChange(null); }}>{option.label}</button>
                        ))}
                    </div>
                </div>
            </header>
            {view === 'distribution' ? <OverviewBreakdownChart options={breakdowns?.[metric]} selected={breakdownKey}
                onSelect={onBreakdownChange} refreshing={refreshing} /> : <>
            <div className="admin-overview-chart-summary">
                {summary.map(series => <span key={series.key}><i style={{ background: series.color }} /><small>{series.label}</small><strong>{series.total == null ? '—' : config.format(series.total)}</strong></span>)}
                {refreshing && <em>Updating…</em>}
            </div>
            <div className="admin-overview-chart-wrap" onMouseLeave={() => setHoverIndex(null)}>
                <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${config.label} trend chart`}>
                    {[0, 0.25, 0.5, 0.75, 1].map(ratio => {
                        const y = top + plotHeight - ratio * plotHeight;
                        return (
                            <g key={ratio}>
                                <line x1={left} x2={width - right} y1={y} y2={y} className="admin-overview-chart__grid" />
                                <text x={left - 9} y={y + 4} textAnchor="end" className="admin-overview-chart__axis">{config.format(maxValue * ratio)}</text>
                            </g>
                        );
                    })}
                    {config.series.map((series, seriesIndex) => (
                        <g key={series.key}>
                            {seriesIndex === 0 && <path d={areaFor(series.key)} fill={`url(#overview-gradient-${metric})`} className="admin-overview-chart__area" />}
                            <path d={pathFor(series.key)} fill="none" stroke={series.color} className="admin-overview-chart__line" />
                            {daily.length <= 7 && daily.map((point, index) => (
                                point[series.key] != null && <circle key={`${series.key}-${point.date}`} cx={xFor(index)} cy={yFor(point[series.key])} r={daily.length === 1 ? 5 : 3} fill={series.color} className="admin-overview-chart__point admin-overview-chart__point--visible" />
                            ))}
                        </g>
                    ))}
                    <defs>
                        <linearGradient id={`overview-gradient-${metric}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0" stopColor={config.series[0].color} stopOpacity="0.24" />
                            <stop offset="1" stopColor={config.series[0].color} stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    {daily.map((point, index) => (
                        <rect
                            key={point.date}
                            x={Math.max(left, xFor(index) - (plotWidth / Math.max(1, daily.length)) / 2)}
                            y={top}
                            width={Math.max(5, plotWidth / Math.max(1, daily.length))}
                            height={plotHeight}
                            fill="transparent"
                            onMouseEnter={() => setHoverIndex(index)}
                            onClick={() => setHoverIndex(index)}
                            onTouchStart={() => setHoverIndex(index)}
                        />
                    ))}
                    {hovered && (
                        <g>
                            <line x1={xFor(effectiveHoverIndex)} x2={xFor(effectiveHoverIndex)} y1={top} y2={top + plotHeight} className="admin-overview-chart__cursor" />
                            {config.series.map(series => hovered[series.key] != null && <circle key={series.key} cx={xFor(effectiveHoverIndex)} cy={yFor(hovered[series.key])} r="4" fill={series.color} className="admin-overview-chart__point" />)}
                        </g>
                    )}
                    {labelIndexes.map((index, labelIndex) => (
                        <text key={`${index}-${labelIndex}`} x={xFor(index)} y={height - 8} textAnchor={labelIndex === 0 ? 'start' : labelIndex === labelIndexes.length - 1 ? 'end' : 'middle'} className="admin-overview-chart__axis">{dateLabel(daily[index].date)}</text>
                    ))}
                </svg>
                {hovered && (
                    <div className="admin-overview-chart-tooltip" style={{ left: `${Math.max(10, Math.min(90, (xFor(effectiveHoverIndex) / width) * 100))}%` }}>
                        <strong>{dateLabel(hovered.date)}</strong>
                        {config.series.map(series => (
                            <span key={series.key}><i style={{ background: series.color }} />{series.label}<b>{hovered[series.key] == null ? 'Not tracked' : config.format(hovered[series.key])}</b></span>
                        ))}
                    </div>
                )}
            </div>
            {daily.length === 0 && <p className="admin-overview-empty">No activity in this period yet.</p>}
            </>}
        </section>
    );
}

function overviewModeLabel(mode) {
    const labels = {
        agar: 'Agar · Normal',
        slither: 'Slither · Normal',
        surviv: 'Surviv',
        'competitive-slither': 'Slither · Arena',
        'br-agar': 'Agar · Battle Royale',
        'br-slither': 'Slither · Battle Royale',
        'br-surviv': 'Surviv · Battle Royale',
        'clash-royale': 'Clash Royale · Triple Draft',
        'clash-royale-classic': 'Clash Royale · Classic 1v1',
        unknown: 'Mode not recorded',
        unrecorded: 'Mode not recorded',
    };
    return labels[mode] || String(mode || 'Mode not recorded').replace(/-/g, ' ');
}

function OverviewModeBreakdown({ modes = [], onOpenActivity }) {
    const trackedModes = ['clash-royale', 'clash-royale-classic', 'br-surviv', 'br-slither', 'br-agar'];
    const rows = [...modes, ...trackedModes.filter(key => !modes.some(mode => mode.mode === key))
        .map(mode => ({ mode, games: 0, paidGames: 0, freeGames: 0, uniquePlayers: 0 }))];
    const maxGames = Math.max(1, ...modes.map(mode => Number(mode.games) || 0));
    return (
        <section className="admin-overview-card admin-overview-modes">
            <header className="admin-overview-card-header">
                <div><span>Game mix</span><h2>Most played modes</h2><p>Paid and free player entries are shown separately, including completed Clash matches.</p></div>
            </header>
            <div className="admin-overview-mode-list">
                {modes.length === 0 && <p className="admin-overview-empty">No matches in this period.</p>}
                {rows.map(mode => (
                    <button key={mode.mode} type="button" className="admin-overview-mode-row" onClick={onOpenActivity}>
                        <span className="admin-overview-mode-row__name">{overviewModeLabel(mode.mode)}<small>{mode.uniquePlayers} player{mode.uniquePlayers === 1 ? '' : 's'}</small></span>
                        <span className="admin-overview-mode-row__bar"><i style={{ width: `${(mode.games / maxGames) * 100}%` }} /></span>
                        <span className="admin-overview-mode-row__values"><strong>{mode.games}</strong><small>{mode.paidGames} paid · {mode.freeGames} free</small></span>
                        <span aria-hidden="true">›</span>
                    </button>
                ))}
            </div>
        </section>
    );
}

function DataTable({ columns, rows, loading, emptyMessage }) {
    if (loading) {
        return (
            <div className="admin-table-state" aria-live="polite">
                <span className="spinner" />
                <span>Loading…</span>
            </div>
        );
    }
    if (!rows?.length) {
        return <div className="admin-table-state">{emptyMessage}</div>;
    }
    return (
        <div className="admin-table-wrap">
            <table className="admin-data-table">
                <thead>
                    <tr>
                        {columns.map(col => <th key={col.key}>{col.label}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, i) => (
                        <tr key={row.id ?? i}>
                            {columns.map(col => (
                                <td key={col.key}>{col.render ? col.render(row) : row[col.key]}</td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function AntiCheatEvidence({ replay }) {
    const frames = Array.isArray(replay?.frames) ? replay.frames : [];
    const [frameIndex, setFrameIndex] = useState(0);
    const [playing, setPlaying] = useState(false);

    useEffect(() => {
        setFrameIndex(0);
        setPlaying(false);
    }, [replay]);

    useEffect(() => {
        if (!playing || frames.length < 2) return undefined;
        const timer = setInterval(() => {
            setFrameIndex(index => (index + 1) % frames.length);
        }, 140);
        return () => clearInterval(timer);
    }, [playing, frames.length]);

    if (!frames.length) return null;
    const safeIndex = Math.min(frameIndex, frames.length - 1);
    const frame = frames[safeIndex] || {};
    const visibleRange = Math.max(300, Number(replay.visibleRange) || 1200);
    const scale = 82 / visibleRange;
    const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));
    const aimX = Math.cos(Number(frame.aim) || 0) * 88;
    const aimY = Math.sin(Number(frame.aim) || 0) * 88;

    return (
        <div className="admin-anticheat-replay">
            <div className="admin-anticheat-replay__header">
                <div>
                    <strong>Server evidence playback</strong>
                    <span>Recent server-observed aim and nearby targets—not a client video.</span>
                </div>
                <div>
                    <button type="button" onClick={() => setFrameIndex(index => Math.max(0, index - 1))} aria-label="Previous evidence frame">‹</button>
                    <button type="button" className="is-play" onClick={() => setPlaying(value => !value)}>{playing ? 'Pause' : 'Play'}</button>
                    <button type="button" onClick={() => setFrameIndex(index => Math.min(frames.length - 1, index + 1))} aria-label="Next evidence frame">›</button>
                </div>
            </div>
            <svg viewBox="-170 -96 340 192" role="img" aria-label="Reconstruction of player aim and nearby targets">
                <rect x="-170" y="-96" width="340" height="192" rx="10" className="admin-anticheat-replay__field" />
                <circle cx="0" cy="0" r="82" className="admin-anticheat-replay__range" />
                <line x1="0" y1="0" x2={aimX} y2={aimY} className={`admin-anticheat-replay__aim${frame.shooting ? ' is-firing' : ''}`} />
                {(frame.targets || []).map(target => {
                    const x = clamp((Number(target.dx) || 0) * scale, 156);
                    const y = clamp((Number(target.dy) || 0) * scale, 82);
                    const locked = target.id === frame.closestTargetId;
                    return (
                        <g key={target.id} transform={`translate(${x} ${y})`}>
                            <circle r={locked ? 6 : 4} className={`admin-anticheat-replay__target${locked ? ' is-locked' : ''}${target.offscreen ? ' is-offscreen' : ''}`} />
                            <text x="8" y="3">{target.bot ? 'BOT' : 'P'}</text>
                        </g>
                    );
                })}
                <circle cx="0" cy="0" r="7" className="admin-anticheat-replay__player" />
            </svg>
            <input
                type="range"
                min="0"
                max={Math.max(0, frames.length - 1)}
                value={safeIndex}
                onChange={event => {
                    setPlaying(false);
                    setFrameIndex(Number(event.target.value));
                }}
                aria-label="Evidence playback position"
            />
            <div className="admin-anticheat-replay__meta">
                <span>{((Number(frame.t) || 0) / 1000).toFixed(1)}s</span>
                <span>{frame.weapon || 'unknown weapon'}</span>
                <span>{frame.shooting ? 'Firing' : 'Not firing'}</span>
                {frame.centerRatio != null && <span>Aim error {Number(frame.centerRatio).toFixed(3)}× target radius</span>}
            </div>
        </div>
    );
}

function Panel({ title, sub, children }) {
    return (
        <section className="admin-panel">
            {(title || sub) && (
                <header className="admin-panel-header">
                    {title && <h2>{title}</h2>}
                    {sub && <p>{sub}</p>}
                </header>
            )}
            {children}
        </section>
    );
}
function UserDetailModal({ userId, fetchAdmin, onClose, onExclude, onRestore, onRefresh, onDeleted, actionLoading }) {
    const [detail, setDetail] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [subTab, setSubTab] = useState('overview');
    const [visualBalanceInput, setVisualBalanceInput] = useState('');
    const [visualBalanceSaving, setVisualBalanceSaving] = useState(false);
    const [visualBalanceMessage, setVisualBalanceMessage] = useState('');
    const [walletTokens, setWalletTokens] = useState(null);
    const [walletTokensLoading, setWalletTokensLoading] = useState(false);
    const [convertingTokenMint, setConvertingTokenMint] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [withdrawAmountUsd, setWithdrawAmountUsd] = useState('');
    const [withdrawAll, setWithdrawAll] = useState(false);
    const [withdrawDestination, setWithdrawDestination] = useState('');
    const [accountActionLoading, setAccountActionLoading] = useState(false);
    const [accountActionMessage, setAccountActionMessage] = useState('');
    const [accountActionError, setAccountActionError] = useState(false);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            setLoading(true);
            setError('');
            try {
                const data = await fetchAdmin(`/api/admin/dashboard/users/${userId}`);
                if (!cancelled) {
                    setDetail(data);
                    setVisualBalanceInput(String(data.user?.visualBalanceOverrideUsd ?? data.user?.balanceUsd ?? 0));
                    setVisualBalanceMessage('');
                    setWithdrawDestination(data.user?.wallet && data.user.wallet.length > 20 ? data.user.wallet : '');
                }
            } catch (err) {
                if (!cancelled) setError(err.message || 'Could not load user');
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, [userId, fetchAdmin]);

    const updateVisualBalance = async (reset = false) => {
        const parsed = Number(String(visualBalanceInput).replace(',', '.'));
        if (!reset && (!Number.isFinite(parsed) || parsed < 0)) {
            setVisualBalanceMessage('Enter a valid balance of $0 or more.');
            return;
        }
        setVisualBalanceSaving(true);
        setVisualBalanceMessage('');
        try {
            const result = await fetchAdmin(`/api/admin/users/${userId}/visual-balance`, {
                method: 'PUT',
                body: JSON.stringify(reset ? { reset: true } : { balanceUsd: parsed }),
            });
            setDetail(current => ({
                ...current,
                user: {
                    ...current.user,
                    visualBalanceOverrideUsd: result.visualBalanceOverrideUsd,
                    displayBalanceUsd: result.displayBalanceUsd,
                },
            }));
            setVisualBalanceInput(String(result.displayBalanceUsd));
            setVisualBalanceMessage(reset ? 'Reset to the real wallet balance.' : 'Visual balance saved.');
        } catch (err) {
            setVisualBalanceMessage(err.message || 'Could not update visual balance.');
        } finally {
            setVisualBalanceSaving(false);
        }
    };

    const scanWalletTokens = async () => {
        setWalletTokensLoading(true);
        setVisualBalanceMessage('');
        try {
            const result = await fetchAdmin(`/api/admin/users/${userId}/token-balances`);
            setWalletTokens(result.tokens || []);
            setVisualBalanceMessage(result.tokens?.length ? `Found ${result.tokens.length} token balance${result.tokens.length === 1 ? '' : 's'}.` : 'No SPL tokens with a balance were found.');
        } catch (err) {
            setVisualBalanceMessage(err.message || 'Could not scan the wallet tokens.');
        } finally {
            setWalletTokensLoading(false);
        }
    };

    const convertWalletTokenToSol = async (tokenBalance) => {
        if (!window.confirm(`Convert the full ${tokenBalance.amount} ${tokenBalance.symbol || 'tokens'} position (${tokenBalance.mint}) to SOL? This is a real irreversible on-chain swap.`)) return;
        setConvertingTokenMint(tokenBalance.mint);
        setVisualBalanceMessage('');
        try {
            const result = await fetchAdmin(`/api/admin/users/${userId}/convert-token-to-sol`, {
                method: 'POST',
                body: JSON.stringify({ mint: tokenBalance.mint, confirmation: `CONVERT ${tokenBalance.mint}` }),
            });
            setDetail(current => ({
                ...current,
                user: {
                    ...current.user,
                    balanceSol: result.balanceSol,
                    balanceUsd: result.balanceUsd,
                    displayBalanceUsd: result.displayBalanceUsd,
                    visualBalanceOverrideUsd: null,
                },
            }));
            setWalletTokens(current => current?.filter(token => token.mint !== tokenBalance.mint) || []);
            setVisualBalanceInput(String(result.displayBalanceUsd));
            setVisualBalanceMessage(`Converted to SOL successfully. New balance: ${formatUsd(result.balanceUsd)} (${formatSol(result.balanceSol)}).`);
            await onRefresh?.();
        } catch (err) {
            setVisualBalanceMessage(err.message || 'Could not convert this token to SOL.');
        } finally {
            setConvertingTokenMint('');
        }
    };

    const changePassword = async () => {
        if (newPassword.length < 8 || newPassword.length > 128) {
            setAccountActionError(true);
            setAccountActionMessage('Password must be 8–128 characters.');
            return;
        }
        if (newPassword !== confirmPassword) {
            setAccountActionError(true);
            setAccountActionMessage('Passwords do not match.');
            return;
        }
        if (!window.confirm(`Change the password for ${detail?.user?.username}? Existing sessions will be signed out.`)) return;
        setAccountActionLoading(true);
        setAccountActionMessage('');
        try {
            const result = await fetchAdmin(`/api/admin/users/${userId}/password`, {
                method: 'PUT',
                body: JSON.stringify({ password: newPassword }),
            });
            setNewPassword('');
            setConfirmPassword('');
            setAccountActionError(false);
            setAccountActionMessage(result.message);
        } catch (err) {
            setAccountActionError(true);
            setAccountActionMessage(err.message || 'Could not change password.');
        } finally {
            setAccountActionLoading(false);
        }
    };

    const withdrawOwnerBalance = async () => {
        const amount = Number(String(withdrawAmountUsd).replace(',', '.'));
        if (!withdrawAll && (!Number.isFinite(amount) || amount <= 0)) {
            setAccountActionError(true);
            setAccountActionMessage('Enter a valid withdrawal amount.');
            return;
        }
        if (!withdrawDestination.trim()) {
            setAccountActionError(true);
            setAccountActionMessage('Enter a destination wallet.');
            return;
        }
        if (!window.confirm(`${withdrawAll ? 'Withdraw the full balance' : `Withdraw ${formatUsd(amount)}`} from ${detail?.user?.username} to ${withdrawDestination.trim()}? This sends a real on-chain transaction.`)) return;
        setAccountActionLoading(true);
        setAccountActionMessage('');
        try {
            const result = await fetchAdmin(`/api/admin/users/${userId}/withdraw`, {
                method: 'POST',
                body: JSON.stringify({ amountUSD: amount, destinationAddress: withdrawDestination.trim(), withdrawAll }),
            });
            setDetail(current => {
                const realBalanceUsd = Math.max(0, Number(current.user.balanceUsd || 0) - Number(result.amountUsd || 0));
                return {
                    ...current,
                    user: {
                        ...current.user,
                        balanceSol: result.newBalance,
                        balanceUsd: realBalanceUsd,
                        displayBalanceUsd: current.user.visualBalanceOverrideUsd == null ? realBalanceUsd : current.user.displayBalanceUsd,
                    },
                };
            });
            setWithdrawAmountUsd('');
            setWithdrawAll(false);
            setAccountActionError(false);
            setAccountActionMessage(`${result.message} Signature: ${result.signature}`);
            await onRefresh?.();
        } catch (err) {
            setAccountActionError(true);
            setAccountActionMessage(err.message || 'Withdrawal failed.');
        } finally {
            setAccountActionLoading(false);
        }
    };

    const updateRewardAccess = async (enabled) => {
        let reason = '';
        if (!enabled) {
            reason = window.prompt(`Reason for disabling rewards for ${detail?.user?.username}:`) || '';
            if (!reason.trim()) return;
        } else if (!window.confirm(`Enable rewards for ${detail?.user?.username}?`)) {
            return;
        }
        setAccountActionLoading(true);
        setAccountActionMessage('');
        try {
            const result = await fetchAdmin(`/api/admin/users/${userId}/reward-access`, {
                method: 'PUT',
                body: JSON.stringify({ enabled, reason: reason.trim() }),
            });
            setDetail(current => ({
                ...current,
                user: {
                    ...current.user,
                    rewardsDisabled: result.rewardsDisabled,
                    rewardsDisabledReason: result.rewardsDisabledReason,
                },
            }));
            setAccountActionError(false);
            setAccountActionMessage(result.message);
            await onRefresh?.();
        } catch (err) {
            setAccountActionError(true);
            setAccountActionMessage(err.message || 'Could not update reward access.');
        } finally {
            setAccountActionLoading(false);
        }
    };

    const deleteAccount = async () => {
        const username = detail?.user?.username;
        const confirmation = window.prompt(`Permanently delete ${username}? Balances, rewards, active games, and claims must be empty. Transaction history is preserved.\n\nType ${username} to confirm.`);
        if (confirmation == null) return;
        setAccountActionLoading(true);
        setAccountActionMessage('');
        try {
            const result = await fetchAdmin(`/api/admin/users/${userId}`, {
                method: 'DELETE',
                body: JSON.stringify({ confirmation }),
            });
            onDeleted?.(result.message);
        } catch (err) {
            setAccountActionError(true);
            setAccountActionMessage(err.message || 'Could not delete account.');
            setAccountActionLoading(false);
        }
    };
    const u = detail?.user;
    const stats = detail?.stats;
    const rewards = detail?.rewards;

    return (
        <div className="admin-user-modal-backdrop" onClick={onClose}>
            <div className="admin-user-modal" onClick={e => e.stopPropagation()}>
                <div className="admin-user-modal-header">
                    <div>
                        <p className="label" style={{ marginBottom: '4px' }}>Account</p>
                        <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 900, color: 'var(--text-h)' }}>
                            {loading ? 'Loading…' : u?.username ?? 'Unknown'}
                        </h2>
                        {u?.createdAt && (
                            <p style={{ margin: '6px 0 0', fontSize: '0.78rem', color: 'var(--text-2)' }}>
                                Joined {formatDate(u.createdAt)}
                                {u.excludedFromReports && <> · <OutcomeBadge outcome="excluded" /></>}
                            </p>
                        )}
                    </div>
                    <button type="button" className="btn btn-ghost" onClick={onClose} style={{ padding: '8px 14px' }}>Close</button>
                </div>

                {error && (
                    <div className="product-alert product-alert--error">{error}</div>
                )}

                {loading ? (
                    <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-2)' }}>
                        <span className="spinner" style={{ marginRight: '8px' }} />
                        Loading account…
                    </div>
                ) : detail && (
                    <>
                        <div className="admin-user-modal-stats">
                            <StatCard
                                label={u.visualBalanceOverrideUsd != null ? 'Visual balance' : 'Balance'}
                                value={formatUsd(u.displayBalanceUsd ?? u.balanceUsd)}
                                sub={u.visualBalanceOverrideUsd != null ? `Real: ${formatUsd(u.balanceUsd)} · UI only` : formatSol(u.balanceSol)}
                            />
                            <StatCard label="Reward reserve" value={formatUsd(rewards?.totalAvailableUsd)} sub={u.rewardsDisabled ? 'Rewards blocked' : 'Only funded starter + permanent + retained + tournament'} />
                            <StatCard label="Playtime" value={formatDuration(u.playtime ?? 0)} sub={`Last active ${formatRelativeTime(u.latestActivityAt)}`} />
                            <StatCard label="Games played" value={stats.gamesPlayed} sub={`${stats.wins}W · ${stats.losses}L · ${stats.deaths} deaths`} />
                            <StatCard label="Played for" value={formatUsd(stats.gameSpentUsd)} sub="Paid games only" />
                            <StatCard label="Won from games" value={formatUsd(stats.gameWonUsd)} sub="Real cashouts only" />
                            <StatCard label="Your fees" value={formatUsd(stats.ownerEarningsUsd)} sub="Earned from this player's cashouts" />
                            <StatCard label="Deposited" value={formatUsd(stats.totalDepositedUsd)} sub={`${stats.depositCount} deposits`} />
                            <StatCard label="Withdrawn" value={formatUsd(stats.totalWithdrawnUsd)} sub={`${stats.withdrawalCount} withdrawals`} />
                        </div>
                        <div style={{ padding: '0 20px 12px', display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                            <div className="admin-tabs" style={{ marginBottom: 0, flex: 1 }}>
                                {['overview', 'transactions', 'games'].map(id => (
                                    <button
                                        key={id}
                                        type="button"
                                        className={`tab-btn${subTab === id ? ' active' : ''}`}
                                        onClick={() => setSubTab(id)}

                                    >
                                        {id === 'overview' ? 'Overview' : id === 'transactions' ? 'Transactions' : 'Game activity'}
                                    </button>
                                ))}
                            </div>
                            {u.excludedFromReports ? (
                                <button
                                    type="button"
                                    className="btn btn-ghost"
                                    style={{ padding: '6px 12px', fontSize: '0.72rem' }}
                                    disabled={actionLoading}
                                    onClick={() => onRestore([String(u.id)])}
                                >
                                    Restore to reports
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    className="btn btn-ghost"
                                    style={{ padding: '6px 12px', fontSize: '0.72rem' }}
                                    disabled={actionLoading}
                                    onClick={() => onExclude([String(u.id)])}
                                >
                                    Exclude from reports
                                </button>
                            )}
                        </div>

                        <div className="admin-user-modal-body">
                            {subTab === 'overview' && (
                                <div style={{ display: 'grid', gap: '16px', fontSize: '0.82rem' }}>
                                    <AdminAccountBehavior behavior={detail.behavior} modeLabel={overviewModeLabel} />
                                    <section style={{ padding: '16px', border: '1px solid rgba(99,102,241,.35)', borderRadius: 'var(--r-xl)', background: 'rgba(99,102,241,.07)' }}>
                                        <p className="label" style={{ marginBottom: '8px' }}>Visual wallet balance</p>
                                        <p style={{ margin: '0 0 12px', color: 'var(--text-2)', fontSize: '0.76rem', lineHeight: 1.5 }}>
                                            Changes what this user sees in Pre-game and the UI only. Real SOL, entries, cashouts and withdrawals are unchanged.
                                        </p>
                                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'end' }}>
                                            <label style={{ display: 'grid', gap: '5px', minWidth: '190px', flex: '1 1 220px' }}>
                                                <span style={{ color: 'var(--text-2)', fontSize: '0.72rem' }}>Displayed balance (USD)</span>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max="1000000000"
                                                    step="0.01"
                                                    value={visualBalanceInput}
                                                    onChange={event => setVisualBalanceInput(event.target.value)}
                                                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'rgba(0,0,0,.25)', color: 'var(--text-h)' }}
                                                />
                                            </label>
                                            <button type="button" className="btn btn-primary" disabled={visualBalanceSaving} onClick={() => updateVisualBalance(false)}>
                                                {visualBalanceSaving ? 'Saving…' : 'Save visual balance'}
                                            </button>
                                            <button type="button" className="btn btn-ghost" disabled={visualBalanceSaving || u.visualBalanceOverrideUsd == null} onClick={() => updateVisualBalance(true)}>
                                                Reset to real balance
                                            </button>
                                        </div>
                                        {visualBalanceMessage && (
                                            <p style={{ margin: '10px 0 0', color: visualBalanceMessage.includes('Could not') || visualBalanceMessage.includes('valid') ? '#ef4444' : '#4ade80', fontSize: '0.75rem' }}>
                                                {visualBalanceMessage}
                                            </p>
                                        )}
                                    </section>

                                    <section style={{ padding: '16px', border: '1px solid rgba(34,197,94,.3)', borderRadius: 'var(--r-xl)', background: 'rgba(34,197,94,.055)' }}>
                                        <p className="label" style={{ marginBottom: '8px' }}>Other wallet tokens</p>
                                        <p style={{ margin: '0 0 12px', color: 'var(--text-2)', fontSize: '0.76rem', lineHeight: 1.5 }}>
                                            Scan the account address for SPL tokens and convert one complete token balance to native SOL through Jupiter. SOL remains in this account wallet.
                                        </p>
                                        <button type="button" className="btn btn-ghost" disabled={walletTokensLoading || !!convertingTokenMint} onClick={scanWalletTokens}>
                                            {walletTokensLoading ? 'Scanning…' : walletTokens == null ? 'Scan token balances' : 'Scan again'}
                                        </button>
                                        {walletTokens && (
                                            <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
                                                {walletTokens.length === 0 ? <span style={{ color: 'var(--text-3)', fontSize: '.75rem' }}>No tokens found.</span> : walletTokens.map(tokenBalance => (
                                                    <div key={tokenBalance.mint} style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 10, background: 'rgba(0,0,0,.18)' }}>
                                                        <div style={{ minWidth: 0 }}>
                                                            <strong>{tokenBalance.amount} {tokenBalance.symbol || 'tokens'}</strong>
                                                            <span className="mono" style={{ display: 'block', marginTop: 3, color: 'var(--text-3)', fontSize: '.66rem', overflowWrap: 'anywhere' }}>{tokenBalance.mint}</span>
                                                        </div>
                                                        <button type="button" className="btn btn-primary" disabled={!!convertingTokenMint} onClick={() => convertWalletTokenToSol(tokenBalance)}>
                                                            {convertingTokenMint === tokenBalance.mint ? 'Converting…' : 'Convert to SOL'}
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </section>

                                    <section style={{ padding: '16px', border: '1px solid var(--border)', borderRadius: 'var(--r-xl)', background: 'rgba(255,255,255,0.02)' }}>
                                        <p className="label" style={{ marginBottom: '12px' }}>Account & access</p>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                                            <div>
                                                <span style={{ color: 'var(--text-2)' }}>Email</span><br />
                                                {u.email || '—'}
                                                <span style={{ display: 'block', marginTop: 3, color: u.emailVerified ? '#4ade80' : u.email ? '#f59e0b' : '#94a3b8', fontSize: '.7rem', fontWeight: 700 }}>
                                                    {u.emailVerified ? '✓ Verified' : u.email ? '○ Unverified' : '— No email connected'}
                                                </span>
                                            </div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Joined</span><br />{formatDate(u.createdAt)}</div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Last activity</span><br />{formatDate(u.latestActivityAt)}</div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Reporting</span><br />{u.excludedFromReports ? 'Excluded' : 'Included'}</div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Ownership</span><br />{u.isOwnerAccount ? 'Your account' : 'Player account'}</div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Deposit wallet</span><br /><span className="mono" style={{ fontSize: '0.7rem', wordBreak: 'break-all' }}>{u.depositAddress}</span></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Withdraw address</span><br /><span className="mono" style={{ fontSize: '0.7rem', wordBreak: 'break-all' }}>{u.wallet}</span></div>
                                        </div>
                                    </section>

                                    <section style={{ padding: '16px', border: '1px solid var(--border)', borderRadius: 'var(--r-xl)', background: 'rgba(255,255,255,0.02)' }}>
                                        <p className="label" style={{ marginBottom: '8px' }}>Password & sessions</p>
                                        <p style={{ margin: '0 0 12px', color: 'var(--text-2)', fontSize: '0.76rem', lineHeight: 1.5 }}>
                                            Passwords are securely hashed and cannot be viewed. Set a new password here; all existing sessions for this account will be signed out.
                                        </p>
                                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'end' }}>
                                            <label style={{ display: 'grid', gap: '5px', flex: '1 1 200px' }}>
                                                <span style={{ color: 'var(--text-2)', fontSize: '0.72rem' }}>New password</span>
                                                <input type="password" minLength="8" maxLength="128" autoComplete="new-password" value={newPassword} onChange={event => setNewPassword(event.target.value)} style={{ padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'rgba(0,0,0,.25)', color: 'var(--text-h)' }} />
                                            </label>
                                            <label style={{ display: 'grid', gap: '5px', flex: '1 1 200px' }}>
                                                <span style={{ color: 'var(--text-2)', fontSize: '0.72rem' }}>Confirm password</span>
                                                <input type="password" minLength="8" maxLength="128" autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} style={{ padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'rgba(0,0,0,.25)', color: 'var(--text-h)' }} />
                                            </label>
                                            <button type="button" className="btn btn-primary" disabled={accountActionLoading || !newPassword || !confirmPassword} onClick={changePassword}>Change password</button>
                                        </div>
                                    </section>

                                    {u.isOwnerAccount && (
                                        <section style={{ padding: '16px', border: '1px solid rgba(59,130,246,.38)', borderRadius: 'var(--r-xl)', background: 'rgba(59,130,246,.07)' }}>
                                            <p className="label" style={{ marginBottom: '8px' }}>Withdraw from your account</p>
                                            <p style={{ margin: '0 0 12px', color: 'var(--text-2)', fontSize: '0.76rem', lineHeight: 1.5 }}>
                                                Sends real SOL from this account without logging into it. Only accounts marked as yours are accepted by the server.
                                            </p>
                                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'end' }}>
                                                <label style={{ display: 'grid', gap: '5px', flex: '0 1 180px' }}>
                                                    <span style={{ color: 'var(--text-2)', fontSize: '0.72rem' }}>Amount (USD)</span>
                                                    <div style={{ display: 'flex', gap: '6px' }}>
                                                        <input type="number" min="0" step="0.01" max={u.balanceUsd} value={withdrawAmountUsd} onChange={event => { setWithdrawAmountUsd(event.target.value); setWithdrawAll(false); }} placeholder={String(u.balanceUsd ?? 0)} style={{ minWidth: 0, flex: 1, padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'rgba(0,0,0,.25)', color: 'var(--text-h)' }} />
                                                        <button type="button" className="btn btn-ghost" disabled={accountActionLoading || !(Number(u.balanceSol) > 0)} onClick={() => { setWithdrawAmountUsd(Number(u.balanceUsd || 0).toFixed(6)); setWithdrawAll(true); }}>MAX</button>
                                                    </div>
                                                </label>
                                                <label style={{ display: 'grid', gap: '5px', flex: '1 1 320px' }}>
                                                    <span style={{ color: 'var(--text-2)', fontSize: '0.72rem' }}>Destination Solana wallet</span>
                                                    <input type="text" value={withdrawDestination} onChange={event => setWithdrawDestination(event.target.value)} placeholder="Solana address" className="mono" style={{ padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'rgba(0,0,0,.25)', color: 'var(--text-h)' }} />
                                                </label>
                                                <button type="button" className="btn btn-primary" disabled={accountActionLoading || !withdrawAmountUsd || !withdrawDestination.trim()} onClick={withdrawOwnerBalance}>Withdraw SOL</button>
                                            </div>
                                        </section>
                                    )}

                                    <section style={{ padding: '16px', border: '1px solid rgba(239,68,68,.4)', borderRadius: 'var(--r-xl)', background: 'rgba(239,68,68,.06)' }}>
                                        <p className="label" style={{ marginBottom: '8px', color: '#f87171' }}>Delete account</p>
                                        <p style={{ margin: '0 0 12px', color: 'var(--text-2)', fontSize: '0.76rem', lineHeight: 1.5 }}>
                                            Permanently removes the login account. It is blocked while any balance, reward, claim, withdrawal, or game is active. Financial transaction history remains for audit purposes.
                                        </p>
                                        <button type="button" className="btn btn-ghost" disabled={accountActionLoading} onClick={deleteAccount} style={{ borderColor: 'rgba(239,68,68,.55)', color: '#f87171' }}>Delete account permanently</button>
                                    </section>

                                    {accountActionMessage && (
                                        <p style={{ margin: 0, padding: '10px 12px', borderRadius: '10px', background: accountActionError ? 'rgba(239,68,68,.1)' : 'rgba(74,222,128,.1)', color: accountActionError ? '#f87171' : '#4ade80', fontSize: '0.76rem', wordBreak: 'break-word' }}>
                                            {accountActionMessage}
                                        </p>
                                    )}
                                    <section style={{ padding: '16px', border: '1px solid var(--border)', borderRadius: 'var(--r-xl)', background: 'rgba(255,255,255,0.02)' }}>
                                        <p className="label" style={{ marginBottom: '12px' }}>Rewards & tickets</p>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '14px' }}>
                                            <div><span style={{ color: 'var(--text-2)' }}>Sponsored balance</span><br /><strong>{formatUsd(rewards?.sponsoredBalanceUsd)}</strong></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Permanent balance</span><br /><strong>{formatUsd(rewards?.permanentRewards?.balanceUsd)}</strong></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Permanent cycle</span><br /><strong>{formatUsd(rewards?.permanentRewards?.progressVolumeUsd)} / {formatUsd(rewards?.permanentRewards?.cycleVolumeUsd)}</strong></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Permanent lifetime</span><br /><strong>{formatUsd(rewards?.permanentRewards?.lifetimeEarnedUsd)}</strong><small style={{ display: 'block', color: 'var(--text-3)', marginTop: '3px' }}>{formatUsd(rewards?.permanentRewards?.lifetimeVolumeUsd)} volume</small></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Retained winnings</span><br /><strong>{formatUsd(rewards?.retainedWinningsUsd)}</strong></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Tournament balance</span><br /><strong>{formatUsd(rewards?.tournamentBalanceUsd)}</strong></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Sponsored claimed</span><br /><strong>{formatUsd(rewards?.sponsoredClaimedUsd)}</strong></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Tournament earned</span><br /><strong>{formatUsd(rewards?.tournamentEarnedUsd)}</strong></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Tournament claimed</span><br /><strong>{formatUsd(rewards?.tournamentClaimedUsd)}</strong></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Free ticket</span><br />{rewards?.hasFreeTicket && rewards?.freeTicketChallengeCompleted && !rewards?.freeTicketUsed ? 'Available' : rewards?.freeTicketUsed ? 'Used' : !rewards?.freeTicketChallengeCompleted ? 'Reward task 0/1' : 'None'}</div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Free games played</span><br /><strong>{rewards?.freeTicketGamesPlayed ?? 0}</strong>{rewards?.freeTicketLastPlayedAt ? <small style={{ display: 'block', color: 'var(--text-3)', marginTop: '3px' }}>Last {formatRelativeTime(rewards.freeTicketLastPlayedAt)}</small> : null}</div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Free-game outcomes</span><br /><strong>{rewards?.freeTicketCashouts ?? 0} cashouts · {rewards?.freeTicketDeaths ?? 0} deaths</strong></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Free reward earned</span><br /><strong>{formatUsd(rewards?.freeTicketRewardEligibleUsd)}</strong></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Free reward credited</span><br /><strong>{formatUsd(rewards?.freeTicketRewardCreditedUsd)}</strong></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Free reward blocked</span><br /><strong>{formatUsd(rewards?.freeTicketRewardBlockedUsd)}</strong></div>
                                            <div><span style={{ color: 'var(--text-2)' }}>$5 reward games</span><br />{rewards?.completedFiveDollarGames ?? 0}</div>
                                            <div><span style={{ color: 'var(--text-2)' }}>$10 reward games</span><br />{rewards?.completedTenDollarGames ?? 0}</div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Starter reward</span><br />{rewards?.challengeCompleted ? 'Completed' : rewards?.challengeUnlocked ? 'Unlocked' : 'In progress'}</div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Claim status</span><br />{rewards?.claimInProgress || rewards?.tournamentClaimInProgress ? 'Processing' : 'Idle'}</div>
                                            <div><span style={{ color: 'var(--text-2)' }}>Reward access</span><br />{u.rewardsDisabled ? `Blocked${u.rewardsDisabledReason ? ` · ${u.rewardsDisabledReason}` : ''}` : 'Enabled'}</div>
                                        </div>
                                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '14px' }}>
                                            <button
                                                type="button"
                                                className={u.rewardsDisabled ? 'btn btn-primary' : 'btn btn-danger'}
                                                disabled={accountActionLoading}
                                                onClick={() => updateRewardAccess(!!u.rewardsDisabled)}
                                            >
                                                {u.rewardsDisabled ? 'Enable rewards' : 'Disable rewards'}
                                            </button>
                                            <small style={{ alignSelf: 'center', color: 'var(--text-3)' }}>Manual access control; existing reward balances are preserved.</small>
                                        </div>
                                    </section>

                                    <section style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-xl)', overflow: 'hidden' }}>
                                        <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
                                            <p className="label" style={{ margin: 0 }}>Played modes</p>
                                        </div>
                                        <DataTable
                                            columns={[
                                                { key: 'mode', label: 'Mode', render: r => String(r.mode).replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) },
                                                { key: 'games', label: 'Entries' },
                                                { key: 'freeTicketGames', label: 'Free games' },
                                                { key: 'deaths', label: 'Deaths' },
                                                { key: 'cashouts', label: 'Cashouts' },
                                                { key: 'entryUsd', label: 'Entry value', render: r => formatUsd(r.entryUsd) },
                                                { key: 'payoutUsd', label: 'Payouts', render: r => formatUsd(r.payoutUsd) },
                                                { key: 'freeTicketRewardUsd', label: 'Free rewards', render: r => formatUsd(r.freeTicketRewardUsd) },
                                            ]}
                                            rows={stats.modeBreakdown || []}
                                            loading={false}
                                            emptyMessage="No recorded game modes"
                                        />
                                    </section>
                                </div>
                            )}
                            {subTab === 'transactions' && (
                                <DataTable
                                    columns={[
                                        { key: 'createdAt', label: 'Date', render: r => formatDate(r.createdAt) },
                                        { key: 'category', label: 'Category', render: r => <CategoryBadge category={r.category || classifyTxCategory(r)} /> },
                                        { key: 'label', label: 'Description', render: r => r.label || txActivityLabelClient(r) },
                                        { key: 'amountUsd', label: 'Amount', render: r => formatUsd(r.amountUsd) },
                                        { key: 'status', label: 'Status', render: r => r.excludedFromReports ? <OutcomeBadge outcome="excluded" /> : r.status },
                                    ]}
                                    rows={detail.transactions.map(t => ({ ...t, category: t.category || classifyTxCategory(t) }))}
                                    loading={false}
                                    emptyMessage="No transactions"
                                />
                            )}
                            {subTab === 'games' && (
                                <DataTable
                                    columns={[
                                        { key: 'createdAt', label: 'Date', render: r => formatDate(r.createdAt) },
                                        { key: 'game', label: 'Game', render: r => String(r.game).charAt(0).toUpperCase() + String(r.game).slice(1) },
                                        { key: 'entryFeeUsd', label: 'Entry', render: r => r.isFreeTicketPlay ? `Free ticket (${formatUsd(r.ticketValueUsd)} value)` : r.entryFeeUsd != null ? formatUsd(r.entryFeeUsd) : formatUsd(r.wagerUsd) },
                                        { key: 'rewardEligibleUsd', label: 'Reward earned', render: r => formatUsd(r.rewardEligibleUsd ?? r.payoutUsd) },
                                        { key: 'rewardCreditedUsd', label: 'Credited / payout', render: r => formatUsd(r.rewardCreditedUsd ?? r.payoutUsd) },
                                        { key: 'outcome', label: 'Result', render: r => <div style={{ display: 'grid', gap: '4px' }}><OutcomeBadge outcome={r.outcome} />{r.isFreeTicketPlay && <small style={{ color: 'var(--text-3)' }}>{r.rewardStatus}</small>}</div> },
                                    ]}
                                    rows={detail.gameHistory}
                                    loading={false}
                                    emptyMessage="No game activity yet"
                                />
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

export default function AdminDashboard() {
    const { token, user, refreshUser } = useAuth();
    const navigate = useNavigate();
    const overviewCacheRef = useRef(null);
    if (overviewCacheRef.current === null) overviewCacheRef.current = getSavedOverviewCache();
    const [tab, setTab] = useState('overview');
    const [walletSelection, setWalletSelection] = useState('house');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [overviewRangeDays, setOverviewRangeDays] = useState(getSavedOverviewRange);
    const initialOverviewCache = overviewCacheRef.current[String(overviewRangeDays)];
    const [overview, setOverview] = useState(initialOverviewCache?.data || null);
    const [overviewRefreshing, setOverviewRefreshing] = useState(false);
    const [overviewUpdatedAt, setOverviewUpdatedAt] = useState(initialOverviewCache?.storedAt || null);
    const [overviewChartMetric, setOverviewChartMetric] = useState('games');
    const [overviewBreakdownKey, setOverviewBreakdownKey] = useState(null);
    const selectOverviewMetric = (metric, breakdown) => {
        setOverviewChartMetric(metric);
        setOverviewBreakdownKey(breakdown);
    };

    const [activeUsers, setActiveUsers] = useState(null);
    const [users, setUsers] = useState([]);
    const [wallets, setWallets] = useState(null);
    const [sweeps, setSweeps] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [txPage, setTxPage] = useState(1);
    const [filterUserId, setFilterUserId] = useState('');
    const [txFilter, setTxFilter] = useState({ userId: '', category: '', type: '', search: '' });
    const txFilterRef = useRef(txFilter);
    txFilterRef.current = txFilter;
    const [liveFeed, setLiveFeed] = useState([]);
    const [livePlayers, setLivePlayers] = useState([]);
    const [liveCategoryFilter, setLiveCategoryFilter] = useState('');
    const [liveUpdatedAt, setLiveUpdatedAt] = useState(null);
    const [liveRefreshing, setLiveRefreshing] = useState(false);
    const [mainHouseLive, setMainHouseLive] = useState(null);
    const [mainHouseLoading, setMainHouseLoading] = useState(false);
    const [mainHouseError, setMainHouseError] = useState('');
    const [userSearch, setUserSearch] = useState('');
    const [userAccountType, setUserAccountType] = useState('all');
    const [userPage, setUserPage] = useState(1);
    const [userMeta, setUserMeta] = useState({ total: 0, page: 1, limit: 25, totalPages: 1 });
    const [serverStatus, setServerStatus] = useState(null);
    const [actionMsg, setActionMsg] = useState('');
    const [actionLoading, setActionLoading] = useState(false);
    const [showExcluded, setShowExcluded] = useState(false);
    const [showExcludedUsers, setShowExcludedUsers] = useState(false);
    const [selectedTxIds, setSelectedTxIds] = useState(new Set());
    const [selectedUserIds, setSelectedUserIds] = useState(new Set());
    const [splTokenScan, setSplTokenScan] = useState(null);
    const [splExpanded, setSplExpanded] = useState(false);
    const [splTokenScanning, setSplTokenScanning] = useState(false);
    const [splTokenTransferring, setSplTokenTransferring] = useState(false);
    const [splTokenSelection, setSplTokenSelection] = useState(new Set());
    const [splTokenDestinationMode, setSplTokenDestinationMode] = useState('owner_vault');
    const [splFeeMode, setSplFeeMode] = useState('source');
    const [splMaxFeeSol, setSplMaxFeeSol] = useState('0.01');
    const splScanRunningRef = useRef(false);
    const splAutoRefreshRef = useRef(null);
    const splTransferRunningRef = useRef(false);
    const splScanEpochRef = useRef(0);
    const splScanQueuedRef = useRef(null);
    const splManualScanRef = useRef(null);
    const splScanAbortRef = useRef(null);
    const splScanSilentRef = useRef(false);
    const [splScanProgress, setSplScanProgress] = useState({ done: 0, total: null, force: false });
    splTransferRunningRef.current = splTokenTransferring;
    const [userSort, setUserSort] = useState('balance_desc');
    const [selectedUserId, setSelectedUserId] = useState(null);
    const [rewardAlerts, setRewardAlerts] = useState([]);
    const [pendingRewardClaims, setPendingRewardClaims] = useState([]);
    const [rewardOwnership, setRewardOwnership] = useState(null);
    const [rewardOwnershipLoading, setRewardOwnershipLoading] = useState(false);
    const [rewardOwnerSearch, setRewardOwnerSearch] = useState('');
    const [rewardLimit, setRewardLimit] = useState(50);
    const [selectedRewardIds, setSelectedRewardIds] = useState(new Set());
    const [rewardResetReport, setRewardResetReport] = useState(null);
    const [rewardHistory, setRewardHistory] = useState(null);
    const [rewardHistoryError, setRewardHistoryError] = useState('');
    const rewardRequest = useRef(0);
    const [bugReports, setBugReports] = useState([]);
    const [bugReportsLoading, setBugReportsLoading] = useState(false);
    const [adminIssues, setAdminIssues] = useState([]);
    const [adminIssueSummary, setAdminIssueSummary] = useState({ totalOpen: 0, critical: 0, error: 0, warning: 0, byCategory: {} });
    const [adminIssuesLoading, setAdminIssuesLoading] = useState(false);
    const [adminIssueStatus, setAdminIssueStatus] = useState('open');
    const [adminIssueSeverity, setAdminIssueSeverity] = useState('all');
    const [adminIssueCategory, setAdminIssueCategory] = useState('all');
    const [adminIssuesCompatibilityNotice, setAdminIssuesCompatibilityNotice] = useState('');
    const [adminIssueSearch, setAdminIssueSearch] = useState('');
    const [adminIssuePage, setAdminIssuePage] = useState(1);
    const [bugReportSearch, setBugReportSearch] = useState('');
    const [bugReportStatus, setBugReportStatus] = useState('all');
    const [bugReportPage, setBugReportPage] = useState(1);
    const [pregamePlayingOffsets, setPregamePlayingOffsets] = useState({ ...EMPTY_PREGAME_PLAYING });
    const tabRef = useRef(tab);
    const filterUserIdRef = useRef(filterUserId);
    const showExcludedRef = useRef(showExcluded);
    const showExcludedUsersRef = useRef(showExcludedUsers);
    const userSortRef = useRef(userSort);
    const userSearchRef = useRef(userSearch);
    const userAccountTypeRef = useRef(userAccountType);
    const userPageRef = useRef(userPage);
    const serverStatusRequestRef = useRef(null);
    const liveFeedRequestRef = useRef(null);
    const usersRequestRef = useRef(null);
    const transactionsRequestRef = useRef(null);
    const overviewRequestRef = useRef(new Map());
    const overviewRangeRef = useRef(overviewRangeDays);

    tabRef.current = tab;
    filterUserIdRef.current = filterUserId;
    showExcludedRef.current = showExcluded;
    showExcludedUsersRef.current = showExcludedUsers;
    userSortRef.current = userSort;
    userSearchRef.current = userSearch;
    userAccountTypeRef.current = userAccountType;
    userPageRef.current = userPage;
    overviewRangeRef.current = overviewRangeDays;

    const fetchAdmin = useCallback(async (path, options = {}) => {
        const res = await fetch(`${API_BASE}${path}`, {
            ...options,
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
                ...(options.headers || {}),
            },
        });
        if (res.status === 403) throw new Error('Admin access required');
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            const error = new Error(data.message || data.error || `Request failed (HTTP ${res.status})`);
            error.status = res.status;
            error.retryAfterSeconds = Number(res.headers.get('Retry-After')) || null;
            throw error;
        }
        return data;
    }, [token]);

    const fetchOverview = useCallback(async (days, { force = false } = {}) => {
        const cacheKey = String(days);
        const cached = overviewCacheRef.current[cacheKey];
        const cacheIsFresh = cached && (Date.now() - Number(cached.storedAt || 0)) < ADMIN_OVERVIEW_CACHE_MAX_AGE_MS;

        if (cached && overviewRangeRef.current === days) {
            setOverview(cached.data);
            setOverviewUpdatedAt(cached.storedAt);
        }
        if (!force && cacheIsFresh) {
            if (overviewRangeRef.current === days) setOverviewRefreshing(false);
            return cached.data;
        }
        if (overviewRequestRef.current.has(cacheKey)) return overviewRequestRef.current.get(cacheKey);

        setOverviewRefreshing(true);
        const request = fetchAdmin(`/api/admin/dashboard/overview?days=${days}${force ? '&refresh=1' : ''}`)
            .then(data => {
                const responseDays = Number(data?.analytics?.days);
                if (responseDays !== days) {
                    throw new Error(`The backend returned ${responseDays || 'unknown'}D data for the ${days}D view. Wait for the pending backend update before using this period.`);
                }
                const storedAt = Date.now();
                overviewCacheRef.current = {
                    ...overviewCacheRef.current,
                    [cacheKey]: { storedAt, data },
                };
                saveOverviewCache(overviewCacheRef.current);
                if (overviewRangeRef.current === days) {
                    setOverview(data);
                    setOverviewUpdatedAt(storedAt);
                    setError('');
                }
                return data;
            })
            .finally(() => {
                overviewRequestRef.current.delete(cacheKey);
                if (overviewRangeRef.current === days) setOverviewRefreshing(false);
            });
        overviewRequestRef.current.set(cacheKey, request);
        return request;
    }, [fetchAdmin]);

    const selectOverviewRange = useCallback((days) => {
        if (!ADMIN_OVERVIEW_RANGES.includes(days)) return;
        try { window.localStorage.setItem(ADMIN_OVERVIEW_RANGE_KEY, String(days)); } catch { /* optional preference */ }
        const cached = overviewCacheRef.current[String(days)];
        if (cached) {
            setOverview(cached.data);
            setOverviewUpdatedAt(cached.storedAt);
        } else {
            setOverview(null);
            setOverviewUpdatedAt(null);
        }
        setOverviewRefreshing(false);
        setOverviewRangeDays(days);
    }, []);

    const fetchServerStatus = useCallback(async () => {
        if (serverStatusRequestRef.current) return serverStatusRequestRef.current;
        const request = fetchAdmin('/api/admin/dashboard/server-status')
            .then(status => {
                setServerStatus(status);
                return status;
            })
            .catch(() => null)
            .finally(() => {
                if (serverStatusRequestRef.current === request) serverStatusRequestRef.current = null;
            });
        serverStatusRequestRef.current = request;
        return request;
    }, [fetchAdmin]);

    const fetchLiveFeed = useCallback(async (silent = true) => {
        if (!silent) setLiveRefreshing(true);
        if (liveFeedRequestRef.current) {
            await liveFeedRequestRef.current;
            if (!silent) setLiveRefreshing(false);
            return;
        }
        const request = fetchAdmin('/api/admin/dashboard/live-feed?limit=80')
            .then(data => {
                setLiveFeed(data.feed ?? []);
                setLivePlayers(data.inGamePlayers ?? []);
                setLiveUpdatedAt(data.serverTime ?? new Date().toISOString());
                setActiveUsers(prev => ({
                    ...(prev || {}),
                    currentlyInGame: data.currentlyInGame ?? 0,
                    inGamePlayers: data.inGamePlayers ?? [],
                }));
                return data;
            })
            .catch(() => null)
            .finally(() => {
                if (liveFeedRequestRef.current === request) liveFeedRequestRef.current = null;
            });
        liveFeedRequestRef.current = request;
        await request;
        if (!silent) setLiveRefreshing(false);
    }, [fetchAdmin]);

    const fetchMainHouseLive = useCallback(async (silent = true) => {
        if (!silent) setMainHouseLoading(true);
        try {
            const data = await fetchAdmin('/api/admin/dashboard/main-house-live');
            setMainHouseLive(data);
            setMainHouseError('');
        } catch (error) {
            if (/HTTP 404\b/.test(error.message || '')) {
                // Compatibility with a production backend that predates the
                // live distribution endpoint. The legacy wallets endpoint can
                // still prove whether the main house is configured and show
                // its on-chain balance without inventing live room totals.
                try {
                    const legacyWallets = await fetchAdmin('/api/admin/dashboard/wallets');
                    setWallets(legacyWallets);
                    setMainHouseLive({
                        wallet: legacyWallets.mainHouse || {
                            address: null,
                            balanceSol: null,
                            balanceUsd: null,
                            error: null,
                        },
                        sessionStartedAt: null,
                        serverTime: Date.now(),
                        totals: {},
                        rooms: [],
                        legacyFallback: true,
                    });
                    setMainHouseError('Live distribution requires the latest backend deployment. Showing the current on-chain wallet balance.');
                    return;
                } catch {
                    // Preserve the original 404 because it identifies the
                    // missing backend route more accurately than the fallback.
                }
            }
            setMainHouseError(error.message || 'Could not load live Main house data.');
            throw error;
        } finally {
            if (!silent) setMainHouseLoading(false);
        }
    }, [fetchAdmin]);

    const fetchBugReports = useCallback(async () => {
        setBugReportsLoading(true);
        try {
            const data = await fetchAdmin('/api/admin/bug-reports');
            setBugReports(data.reports ?? []);
        } finally {
            setBugReportsLoading(false);
        }
    }, [fetchAdmin]);

    const fetchAdminIssues = useCallback(async (silent = false) => {
        if (!silent) setAdminIssuesLoading(true);
        try {
            const params = new URLSearchParams({ status: adminIssueStatus, limit: '200' });
            if (adminIssueSeverity !== 'all') params.set('severity', adminIssueSeverity);
            if (adminIssueCategory !== 'all') params.set('category', adminIssueCategory);
            let data;
            try {
                data = await fetchAdmin(`/api/admin/issues?${params}`);
                setAdminIssuesCompatibilityNotice('');
            } catch (error) {
                const oldBackendCategoryError = adminIssueCategory !== 'all'
                    && /invalid issue category/i.test(error.message || '');
                if (!oldBackendCategoryError) throw error;

                // Rolling deploy compatibility: an updated frontend can be
                // served briefly while Railway still runs the previous issue
                // API. Fetch the unfiltered list so the tab remains usable.
                const fallbackParams = new URLSearchParams({ status: adminIssueStatus, limit: '200' });
                const fallback = await fetchAdmin(`/api/admin/issues?${fallbackParams}`);
                let rewardAlertsFallback = [];
                if (adminIssueCategory === 'rewards') {
                    const rewards = await fetchAdmin('/api/admin/reward-security-alerts').catch(() => ({ alerts: [] }));
                    rewardAlertsFallback = (rewards.alerts || [])
                        .filter(alert => adminIssueStatus !== 'open' || alert.status === 'pending')
                        .map(alert => ({
                            ...alert,
                            accounts: (alert.userIds || []).map(user => ({
                                userId: String(user?._id || user),
                                username: user?.username || '',
                                email: user?.email || '',
                                rewardsDisabled: !!user?.rewardsDisabled,
                                signals: null,
                            })),
                        }));
                }
                data = {
                    ...fallback,
                    issues: (fallback.issues || []).filter(issue => issue.category === adminIssueCategory),
                    rewardAlerts: rewardAlertsFallback,
                };
                setAdminIssuesCompatibilityNotice('Railway is still running the previous Issues API. Deploy the latest backend to activate anti-cheat records and linked-account context.');
            }
            setAdminIssues(data.issues ?? []);
            setRewardAlerts(data.rewardAlerts ?? []);
            setAdminIssueSummary(data.summary ?? { totalOpen: 0, critical: 0, error: 0, warning: 0, byCategory: {} });
        } finally {
            if (!silent) setAdminIssuesLoading(false);
        }
    }, [fetchAdmin, adminIssueStatus, adminIssueCategory, adminIssueSeverity]);

    const fetchRewardOwnership = useCallback(async () => {
        const request = ++rewardRequest.current;
        setRewardOwnershipLoading(true);
        setRewardHistoryError('');
        setSelectedRewardIds(new Set());
        const owners = fetchAdmin('/api/admin/dashboard/rewards?section=owners');
        fetchAdmin('/api/admin/dashboard/rewards?section=history')
            .then(data => {
                if (request === rewardRequest.current) setRewardHistory(data);
            })
            .catch(err => {
                if (request === rewardRequest.current) setRewardHistoryError(err.message);
            });
        try {
            const data = await owners;
            if (request === rewardRequest.current) setRewardOwnership(data);
        } catch (err) {
            if (request === rewardRequest.current) {
                setRewardOwnership(null);
                setError(err.message);
            }
        } finally {
            if (request === rewardRequest.current) setRewardOwnershipLoading(false);
        }
    }, [fetchAdmin]);

    const fetchTransactions = useCallback(async (filters = txFilterRef.current, includeExcluded = showExcludedRef.current, skipIfBusy = false) => {
        if (skipIfBusy && transactionsRequestRef.current) return transactionsRequestRef.current;
        const params = new URLSearchParams();
        if (filters.userId) params.set('userId', filters.userId);
        if (filters.category) params.set('category', filters.category);
        if (filters.type) params.set('type', filters.type);
        if (filters.search?.trim()) params.set('search', filters.search.trim());
        if (includeExcluded) params.set('showExcluded', 'true');
        const q = params.toString() ? `?${params}` : '';
        const request = fetchAdmin(`/api/admin/dashboard/transactions${q}`)
            .then(data => {
                setTransactions(data.transactions ?? []);
                return data;
            })
            .finally(() => {
                if (transactionsRequestRef.current === request) transactionsRequestRef.current = null;
            });
        transactionsRequestRef.current = request;
        return request;
    }, [fetchAdmin]);

    const fetchUsers = useCallback(async (
        includeExcluded = showExcludedUsersRef.current,
        sort = userSortRef.current,
        skipIfBusy = false,
        requestedPage = userPageRef.current,
        search = userSearchRef.current,
        accountType = userAccountTypeRef.current,
    ) => {
        if (skipIfBusy && usersRequestRef.current) return usersRequestRef.current;
        const params = new URLSearchParams();
        if (includeExcluded) params.set('showExcluded', 'true');
        if (sort) params.set('sort', sort);
        params.set('page', String(requestedPage));
        params.set('limit', '25');
        if (search.trim()) params.set('search', search.trim());
        if (accountType !== 'all') params.set('accountType', accountType);
        const request = fetchAdmin(`/api/admin/dashboard/users${params.size ? `?${params}` : ''}`)
            .then(data => {
                setUsers(data.users ?? []);
                const nextMeta = {
                    total: Number(data.total) || 0,
                    page: Number(data.page) || 1,
                    limit: Number(data.limit) || 25,
                    totalPages: Number(data.totalPages) || 1,
                };
                setUserMeta(nextMeta);
                if (nextMeta.page !== userPageRef.current) setUserPage(nextMeta.page);
                return data;
            })
            .finally(() => {
                if (usersRequestRef.current === request) usersRequestRef.current = null;
            });
        usersRequestRef.current = request;
        return request;
    }, [fetchAdmin]);

    const loadData = useCallback(async (
        userId = filterUserIdRef.current,
        includeExcluded = showExcludedRef.current,
        includeExcludedUsers = showExcludedUsersRef.current,
        sort = userSortRef.current,
    ) => {
        setLoading(true);
        setError('');
        const jobs = [];
        const add = (promise, apply) => jobs.push(Promise.resolve(promise).then(apply));
        const currentTab = tabRef.current;

        if (currentTab === 'overview') {
            add(fetchAdmin('/api/admin/dashboard/active-users'), setActiveUsers);
            add(fetchAdmin('/api/admin/dashboard/wallets'), setWallets);
            add(fetchAdmin('/api/admin/reward-security-alerts'), security => {
                setRewardAlerts(security.alerts ?? []);
                setPendingRewardClaims(security.pendingClaims ?? []);
            });
            add(fetchAdmin('/api/pregame/display-settings'), pregameDisplay => {
                setPregamePlayingOffsets({ ...EMPTY_PREGAME_PLAYING, ...(pregameDisplay.playingOffsets || {}) });
            });
            fetchAdmin('/api/admin/issues?status=open&summaryOnly=true')
                .then(issueData => setAdminIssueSummary(issueData.summary ?? { totalOpen: 0, critical: 0, error: 0, warning: 0, byCategory: {} }))
                .catch(() => {});
        } else if (currentTab === 'users') {
            jobs.push(fetchUsers(includeExcludedUsers, sort));
        } else if (currentTab === 'activity') {
            add(fetchAdmin('/api/admin/dashboard/active-users'), setActiveUsers);
            jobs.push(fetchTransactions({ ...txFilterRef.current, userId: userId || txFilterRef.current.userId }, includeExcluded));
            jobs.push(fetchLiveFeed(true));
        } else if (currentTab === 'rewards') {
            jobs.push(fetchRewardOwnership());
            add(fetchAdmin('/api/admin/dashboard/wallets'), setWallets);
            add(fetchAdmin('/api/admin/reward-security-alerts'), security => {
                setRewardAlerts(security.alerts ?? []);
                setPendingRewardClaims(security.pendingClaims ?? []);
            });
        } else if (currentTab === 'operations') {
            add(fetchAdmin('/api/admin/dashboard/wallets'), setWallets);
            add(fetchAdmin('/api/admin/dashboard/sweeps'), sw => setSweeps(sw.sweeps ?? []));
            jobs.push(fetchServerStatus());
        } else if (currentTab === 'wallets') {
            add(fetchAdmin('/api/admin/dashboard/wallets'), setWallets);
        }

        try {
            const results = await Promise.allSettled(jobs);
            const failures = results.filter(result => result.status === 'rejected');
            if (jobs.length > 0 && failures.length === jobs.length) {
                throw failures[0].reason;
            }
            setSelectedTxIds(new Set());
            setSelectedUserIds(new Set());
        } catch (err) {
            setError(err.message || 'Could not load dashboard');
        } finally {
            setLoading(false);
        }
    }, [fetchAdmin, fetchLiveFeed, fetchMainHouseLive, fetchRewardOwnership, fetchServerStatus, fetchTransactions, fetchUsers]);

    useEffect(() => {
        document.title = 'Admin | Arenifi';
    }, []);

    useEffect(() => {
        loadData();
    }, [tab, loadData]);

    useEffect(() => {
        if (tab !== 'overview') return;
        setError('');
        fetchOverview(overviewRangeDays).catch(err => setError(err.message || 'Could not load overview analytics'));
    }, [tab, overviewRangeDays, fetchOverview]);

    useEffect(() => {
        if (tab !== 'overview' && tab !== 'operations') return undefined;
        fetchServerStatus();
        const id = setInterval(fetchServerStatus, 2000);
        return () => clearInterval(id);
    }, [tab, fetchServerStatus]);

    useEffect(() => {
        if (tab !== 'activity' && tab !== 'overview') return undefined;
        fetchLiveFeed(true);
        const id = setInterval(() => fetchLiveFeed(true), 3000);
        return () => clearInterval(id);
    }, [tab, fetchLiveFeed]);

    useEffect(() => {
        if (tab !== 'activity') return undefined;
        const id = setInterval(() => {
            fetchTransactions(txFilter, showExcluded, true).catch(() => {});
        }, 5000);
        return () => clearInterval(id);
    }, [tab, txFilter, showExcluded, fetchTransactions]);

    useEffect(() => {
        if (tab !== 'wallets' || walletSelection !== 'house') return undefined;
        fetchMainHouseLive(false).catch(() => {});
        const id = setInterval(() => fetchMainHouseLive(true).catch(() => {}), 5000);
        return () => clearInterval(id);
    }, [tab, walletSelection, fetchMainHouseLive]);

    useEffect(() => {
        if (tab !== 'reports') return;
        fetchBugReports().catch(err => setError(err.message));
    }, [tab, fetchBugReports]);

    useEffect(() => {
        if (tab !== 'issues') return undefined;
        fetchAdminIssues(false).catch(err => setError(err.message));
        const id = setInterval(() => fetchAdminIssues(true).catch(() => {}), 10_000);
        return () => clearInterval(id);
    }, [tab, fetchAdminIssues]);

    useEffect(() => {
        if (tab !== 'users') return undefined;
        let alive = true;
        const refreshUsers = async () => {
            try {
                if (alive) await fetchUsers(showExcludedUsers, userSort, true);
            } catch { /* keep the latest list */ }
        };
        const id = setInterval(refreshUsers, 5000);
        return () => { alive = false; clearInterval(id); };
    }, [tab, fetchUsers, showExcludedUsers, userSort, userAccountType, userPage]);

    useEffect(() => {
        if (tab !== 'users') return undefined;
        const id = setTimeout(() => {
            setUserPage(1);
            fetchUsers(showExcludedUsersRef.current, userSortRef.current, false, 1, userSearchRef.current, userAccountTypeRef.current)
                .catch(err => setError(err.message));
        }, 300);
        return () => clearTimeout(id);
    }, [tab, userSearch, fetchUsers]);

    const togglePersonalFreePlay = async (enabled) => {
        setActionLoading(true);
        setActionMsg('');
        try {
            await fetchAdmin('/api/admin/personal-free-play', {
                method: 'PUT',
                body: JSON.stringify({ enabled }),
            });
            await refreshUser({ forceBalance: true });
            setActionMsg(enabled
                ? '✅ Personal sandbox enabled. All normal gamemode screens now run as free play only for your account.'
                : '✅ Personal sandbox disabled. Your account uses real entries again.');
        } catch (err) {
            setActionMsg(`❌ ${err.message}`);
        } finally {
            setActionLoading(false);
        }
    };

    const savePregamePlayingOffsets = async (nextValues = pregamePlayingOffsets) => {
        setActionLoading(true);
        setActionMsg('');
        try {
            const result = await fetchAdmin('/api/admin/pregame/display-settings', {
                method: 'PUT',
                body: JSON.stringify({ playingOffsets: nextValues }),
            });
            setPregamePlayingOffsets({ ...EMPTY_PREGAME_PLAYING, ...(result.playingOffsets || {}) });
            setActionMsg('✅ Playing base values saved for Pregame and Gamemodes.');
        } catch (err) {
            setActionMsg(`❌ ${err.message}`);
        } finally {
            setActionLoading(false);
        }
    };

    const resolveRewardAlert = async (alert, action) => {
        const verb = action === 'approve' ? 'dismiss this alert for' : 'manually disable rewards for';
        if (!window.confirm(`${verb} all accounts linked to ${alert.sourceWallet}?`)) return;
        setActionLoading(true);
        setActionMsg('');
        try {
            await fetchAdmin(`/api/admin/reward-security-alerts/${alert._id}/resolve`, {
                method: 'POST',
                body: JSON.stringify({ action }),
            });
            const data = await fetchAdmin('/api/admin/reward-security-alerts');
            setRewardAlerts(data.alerts ?? []);
            setPendingRewardClaims(data.pendingClaims ?? []);
            if (tabRef.current === 'issues') await fetchAdminIssues(true);
            setActionMsg(action === 'approve' ? '✅ Alert dismissed. Account access was not changed.' : '✅ Rewards manually disabled; existing balances were preserved.');
        } catch (err) {
            setActionMsg(`❌ ${err.message}`);
        } finally {
            setActionLoading(false);
        }
    };
    const runAdminAction = async (path, confirmText, body) => {
        if (confirmText && !window.confirm(confirmText)) return;
        setActionLoading(true);
        setActionMsg('');
        try {
            const result = await fetchAdmin(path, {
                method: 'POST',
                body: body ? JSON.stringify(body) : undefined,
            });
            setActionMsg(`✅ ${result.message || 'Done'}`);
            await Promise.all([loadData(), fetchServerStatus()]);
        } catch (err) {
            setActionMsg(`❌ ${err.message}`);
        } finally {
            setActionLoading(false);
        }
    };

    const factoryResetRewardPool = async () => {
        const confirmation = window.prompt(
            'DANGER: This permanently deletes every account reward and retained winning, restores eligible accounts to an unused free ticket, resets all reward-pool accounting, and sweeps the reward wallet to the owner vault while leaving about $0.50.\n\nCredit payouts must be off and all pending credit claims must be resolved. Transaction history is preserved.\n\nType RESET REWARD POOL to continue.'
        );
        if (confirmation == null) return;
        if (confirmation !== 'RESET REWARD POOL') {
            setActionMsg('❌ Reset cancelled: confirmation phrase did not match.');
            return;
        }
        setActionLoading(true);
        setActionMsg('');
        try {
            const result = await fetchAdmin('/api/admin/reward-pool/factory-reset', {
                method: 'POST',
                body: JSON.stringify({ confirmation }),
            });
            setActionMsg(`✅ ${result.message}`);
            await Promise.all([loadData(), fetchServerStatus()]);
        } catch (err) {
            setActionMsg(`❌ ${err.message}`);
        } finally {
            setActionLoading(false);
        }
    };

    const sweepRewardSurplus = () => runAdminAction(
        '/api/admin/reward-pool/sweep-surplus',
        'Withdraw only the currently safe reward-pool surplus to the owner vault? Player rewards, affiliate commissions and active claims remain reserved.',
    );

    const copyRewardWalletAddress = async () => {
        const address = wallets?.rewardWallet?.address;
        if (!address) {
            setActionMsg('❌ Reward Wallet is not configured.');
            return;
        }
        try {
            await navigator.clipboard.writeText(address);
            setActionMsg('✅ Reward Wallet address copied. Send SOL to this address, then refresh the dashboard.');
        } catch {
            window.prompt('Copy the Reward Wallet address:', address);
        }
    };

    const setNewGameJoinLock = async (locked) => {
        const message = locked
            ? 'Lock all NEW game entries?\n\nPlayers already in a match stay connected and can keep playing or cash out. Rejoins to an existing match remain available.'
            : 'Open new game entries again?';
        if (!window.confirm(message)) return;
        setActionLoading(true);
        setActionMsg('');
        try {
            const result = await fetchAdmin('/api/admin/runtime/join-lock', {
                method: 'PUT',
                body: JSON.stringify({ locked }),
            });
            setServerStatus(current => ({ ...(current || {}), newGameJoinsLocked: result.newGameJoinsLocked }));
            setActionMsg(`✅ ${result.message}`);
        } catch (err) {
            setActionMsg(`❌ ${err.message}`);
        } finally {
            setActionLoading(false);
        }
    };

    const resetUnfinishedRewards = async (owners) => {
        if (!owners.length || owners.length > 50 || actionLoading || rewardOwnershipLoading) return;
        const names = owners.map(owner => owner.username).join(', ');
        if (!window.confirm(
            'Reset UNFINISHED rewards for ' + owners.length + ' account(s)?\n\n' + names
            + '\n\nThis forfeits unused free tickets, unfinished starter rewards and incomplete permanent cycles. Claimable balances, retained cashouts, tournament rewards and lifetime history are preserved. Busy or protected accounts will be skipped.'
        )) return;
        setActionLoading(true);
        setRewardResetReport(null);
        try {
            const endpoint = owners.length === 1
                ? '/api/admin/users/' + owners[0].id + '/reset-unfinished-rewards'
                : '/api/admin/rewards/reset-unfinished';
            const result = await fetchAdmin(endpoint, {
                method: 'POST',
                body: JSON.stringify({ confirmed: true, userIds: owners.map(owner => owner.id) }),
            });
            setRewardResetReport(result);
            await fetchRewardOwnership();
        } catch (err) {
            setRewardResetReport({ message: err.message });
        } finally {
            setActionLoading(false);
        }
    };

    const toggleTxSelection = (id) => {
        setSelectedTxIds(prev => {
            const next = new Set(prev);
            const key = String(id);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const toggleSelectAllTx = () => {
        const visibleIds = visibleTransactions.map(t => String(t.id));
        if (visibleIds.length > 0 && visibleIds.every(id => selectedTxIds.has(id))) {
            setSelectedTxIds(new Set());
        } else {
            setSelectedTxIds(new Set(visibleIds));
        }
    };

    const bulkExcludeTx = () => {
        const ids = [...selectedTxIds];
        if (!ids.length) return;
        runAdminAction(
            '/api/admin/transactions/exclude',
            `Exclude ${ids.length} transaction(s) from reports?\n\nThey stay in the database but won't count toward profit/deposits/lists.`,
            { ids },
        );
    };

    const bulkRestoreTx = () => {
        const ids = [...selectedTxIds];
        if (!ids.length) return;
        runAdminAction(
            '/api/admin/transactions/restore',
            `Restore ${ids.length} transaction(s) to reports?`,
            { ids },
        );
    };

    const toggleUserSelection = (id) => {
        setSelectedUserIds(prev => {
            const next = new Set(prev);
            const key = String(id);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const toggleSelectAllUsers = () => {
        if (selectedUserIds.size === users.length) {
            setSelectedUserIds(new Set());
        } else {
            setSelectedUserIds(new Set(users.map(u => String(u.id))));
        }
    };

    const bulkExcludeUsers = () => {
        const ids = [...selectedUserIds];
        if (!ids.length) return;
        runAdminAction(
            '/api/admin/users/exclude',
            `Exclude ${ids.length} account(s) from reports?\n\nAll their transactions will be hidden from profit/deposits/stats. Nothing is deleted.`,
            { ids },
        );
    };

    const excludeUsersById = (ids) => {
        if (!ids.length) return;
        runAdminAction(
            '/api/admin/users/exclude',
            `Exclude this account from reports?\n\nAll their transactions will be hidden from stats. Nothing is deleted.`,
            { ids },
        ).then(() => setSelectedUserId(null));
    };

    const restoreUsersById = (ids) => {
        if (!ids.length) return;
        runAdminAction(
            '/api/admin/users/restore',
            `Restore this account to reports?`,
            { ids },
        ).then(() => setSelectedUserId(null));
    };

    const bulkRestoreUsers = () => {
        const ids = [...selectedUserIds];
        if (!ids.length) return;
        runAdminAction(
            '/api/admin/users/restore',
            `Restore ${ids.length} account(s) to reports?`,
            { ids },
        );
    };

    const setSelectedOwnerStatus = (isOwnerAccount) => {
        const ids = [...selectedUserIds];
        if (!ids.length) return;
        runAdminAction(
            '/api/admin/users/owner-status',
            isOwnerAccount
                ? `Mark ${ids.length} selected account(s) as yours?\n\nTheir balances will appear in Your accounts and they will be exempt from shared-wallet reward alerts.`
                : `Remove ${ids.length} selected account(s) from Your accounts?\n\nTheir deposit-wallet history will be checked against the normal reward alert rules.`,
            { ids, isOwnerAccount },
        );
    };

    const bulkWithdrawOwnerBalances = async () => {
        const selectedAccounts = users.filter(account => selectedUserIds.has(String(account.id)));
        if (!selectedAccounts.length) return;
        const nonOwnerAccounts = selectedAccounts.filter(account => !account.isOwnerAccount);
        if (nonOwnerAccounts.length) {
            setActionMsg('❌ Every selected account must be marked as “Your account” before it can be withdrawn.');
            return;
        }
        if (selectedAccounts.length > 25) {
            setActionMsg('❌ Select at most 25 accounts per bulk withdrawal.');
            return;
        }
        const accountsWithBalance = selectedAccounts.filter(account => Number(account.balanceSol) > 0);
        if (!accountsWithBalance.length) {
            setActionMsg('❌ The selected accounts have no balance to withdraw.');
            return;
        }

        const destinationInput = window.prompt(
            `Send the full balance from ${accountsWithBalance.length} account(s) to which Solana wallet?`,
            user?.walletAddress || '',
        );
        if (destinationInput == null) return;
        const destinationAddress = destinationInput.trim();
        if (!destinationAddress) {
            setActionMsg('❌ Enter a destination wallet.');
            return;
        }
        const estimatedUsd = accountsWithBalance.reduce((sum, account) => sum + (Number(account.balanceUsd) || 0), 0);
        if (!window.confirm(
            `Withdraw the FULL balance from ${accountsWithBalance.length} of your accounts to ${destinationAddress}?\n\nEstimated dashboard balance: ${formatUsd(estimatedUsd)}. Each wallet pays its own Solana network fee. This creates real, irreversible on-chain transactions.`,
        )) return;

        setActionLoading(true);
        setActionMsg('');
        try {
            const ids = accountsWithBalance.map(account => String(account.id));
            const result = await fetchAdmin('/api/admin/users/bulk-withdraw', {
                method: 'POST',
                body: JSON.stringify({
                    ids,
                    destinationAddress,
                    confirmation: `WITHDRAW ALL ${ids.length}`,
                }),
            });
            const failedResults = (result.results || []).filter(item => item.status === 'failed');
            const failedText = failedResults.length
                ? ` Failed: ${failedResults.map(item => `${item.username} (${item.message})`).join(', ')}`
                : '';
            setActionMsg(`${result.failed ? '⚠️' : '✅'} ${result.message} Sent ${formatSol(result.sentSolAmount)}.${failedText}`);
            setSelectedUserIds(new Set(failedResults.map(item => String(item.userId))));
            await fetchUsers(showExcludedUsersRef.current, userSortRef.current);
        } catch (err) {
            setActionMsg(`❌ ${err.message || 'Bulk withdrawal failed.'}`);
        } finally {
            setActionLoading(false);
        }
    };

    const scanAllSplTokens = async ({ silent = false, cachedOnly = true, force = false } = {}) => {
        if (splTransferRunningRef.current) {
            if (!silent) setActionMsg('⏳ Wait for the current token transfer to finish before scanning.');
            return;
        }
        if (splScanRunningRef.current) {
            if (!silent) {
                splScanQueuedRef.current = { silent: false, cachedOnly, force: force || !!splScanQueuedRef.current?.force };
                setSplTokenScanning(true);
                if (splScanSilentRef.current && splScanAbortRef.current) {
                    setActionMsg('⏳ Switching from the background load to your scan…');
                    splScanAbortRef.current.abort();
                } else {
                    setActionMsg('⏳ Finishing the current scan page, then starting your request…');
                }
            }
            return;
        }
        splScanRunningRef.current = true;
        splScanSilentRef.current = silent;
        const scanEpoch = splScanEpochRef.current;
        if (!silent) {
            setSplTokenScanning(true);
            setSplScanProgress({ done: 0, total: null, force });
            setActionMsg(force ? '⏳ Rescanning all accounts on-chain…' : '⏳ Loading saved token balances…');
        }
        let cursor = '';
        let scannedAccounts = 0;
        let totalAccounts = null;
        let ownerVaultAddress = null;
        let feeSponsor = null;
        let refreshingAccounts = 0;
        const accountMap = new Map();
        try {
            do {
                const params = new URLSearchParams({ limit: force ? '50' : '500' });
                if (cachedOnly) params.set('cachedOnly', '1');
                if (force) params.set('force', '1');
                if (cursor) params.set('cursor', cursor);
                const controller = new AbortController();
                splScanAbortRef.current = controller;
                const timeout = setTimeout(() => controller.abort(), 90_000);
                let page;
                try { page = await fetchAdmin(`/api/admin/spl-tokens/scan?${params}`, { signal: controller.signal }); }
                finally { clearTimeout(timeout); }
                if (!Array.isArray(page.accounts) || !Number.isFinite(Number(page.scannedAccounts))) throw new Error('The backend returned an invalid scan response. Check that the latest backend is deployed.');
                if (force && !page.forceRescanSupported) throw new Error('This backend does not support full rescans yet. Deploy the latest backend, then try again.');
                scannedAccounts += Number(page.scannedAccounts) || 0;
                if (page.totalAccounts != null) totalAccounts = Number(page.totalAccounts) || 0;
                if (!silent) setSplScanProgress({ done: scannedAccounts, total: totalAccounts, force });
                if (page.ownerVaultAddress) ownerVaultAddress = page.ownerVaultAddress;
                feeSponsor = page.feeSponsor || feeSponsor;
                refreshingAccounts += Number(page.refreshingAccounts) || 0;
                for (const account of page.accounts || []) accountMap.set(String(account.userId), account);
                cursor = page.nextCursor || '';
                if (!silent && !splTokenScan) setSplTokenScan({
                    accounts: [...accountMap.values()],
                    scannedAccounts,
                    totalAccounts: totalAccounts ?? scannedAccounts,
                    ownerVaultAddress,
                    feeSponsor: page.feeSponsor || { configured: false },
                    completed: !cursor,
                });
            } while (cursor);

            const accounts = [...accountMap.values()];
            if (scanEpoch !== splScanEpochRef.current || splTransferRunningRef.current) return;
            setSplTokenScan({ accounts, scannedAccounts, totalAccounts: totalAccounts ?? scannedAccounts,
                ownerVaultAddress, feeSponsor: feeSponsor || { configured: false }, refreshingAccounts,
                loadedAt: new Date().toISOString(), completed: true });
            const defaultSelection = new Set();
            for (const account of accounts) {
                if (!account.hasSigningKey) continue;
                for (const tokenBalance of account.tokens || []) {
                    defaultSelection.add(`${account.userId}:${tokenBalance.programId}:${tokenBalance.mint}`);
                }
            }
            if (silent) setSplTokenSelection(current => new Set([...current].filter(key => defaultSelection.has(key))));
            else setSplTokenSelection(current => current.size ? new Set([...current].filter(key => defaultSelection.has(key))) : defaultSelection);
            const tokenCount = accounts.reduce((sum, account) => sum + (account.tokens?.length || 0), 0);
            const errorCount = accounts.filter(account => account.error).length;
            if (!silent) setActionMsg(`✅ ${force ? 'Rescanned on-chain' : 'Loaded saved balances for'} ${scannedAccounts} accounts. ${tokenCount} token balance${tokenCount === 1 ? '' : 's'} found${errorCount ? ` · ${errorCount} scan errors` : ''}.${refreshingAccounts ? ` ${refreshingAccounts} wallets are updating in the background.` : ''}`);
        } catch (error) {
            if (error.name !== 'AbortError' || !splScanQueuedRef.current) {
                const retryMinutes = error.retryAfterSeconds ? Math.max(1, Math.ceil(error.retryAfterSeconds / 60)) : null;
                setActionMsg(error.status === 404
                    ? '❌ This backend is missing the SPL scan endpoint. Deploy the latest backend and try again.'
                    : error.status === 429
                        ? `⚠️ The old scanner reached its request limit.${retryMinutes ? ` It resets in about ${retryMinutes} minute${retryMinutes === 1 ? '' : 's'}.` : ''} Saved balances are kept.`
                        : `❌ ${error.name === 'AbortError' ? 'The scan request timed out. Saved balances are kept; try again.' : error.message || 'Could not load token balances.'}`);
            }
            setSplTokenScan(current => current ? { ...current, completed: false } : null);
        } finally {
            splScanRunningRef.current = false;
            splScanSilentRef.current = false;
            splScanAbortRef.current = null;
            if (!silent) setSplTokenScanning(false);
            const queued = splScanQueuedRef.current;
            splScanQueuedRef.current = null;
            if (queued) setTimeout(() => splManualScanRef.current?.(queued), 0);
        }
    };
    splManualScanRef.current = scanAllSplTokens;
    splAutoRefreshRef.current = () => scanAllSplTokens({ silent: true, cachedOnly: true });
    useEffect(() => {
        if (tab !== 'users' || !splExpanded) return;
        if (!splTokenScan && !splScanRunningRef.current) splAutoRefreshRef.current?.();
    }, [tab, splExpanded]);

    const transferSelectedSplTokens = async () => {
        const positions = (splTokenScan?.accounts || []).flatMap(account => (account.tokens || []).map(tokenBalance => ({
            account,
            tokenBalance,
            key: `${account.userId}:${tokenBalance.programId}:${tokenBalance.mint}`,
        }))).filter(position => splTokenSelection.has(position.key));
        const transferable = positions.filter(position => position.account.hasSigningKey
            && (splTokenDestinationMode === 'owner_vault'
                ? !!splTokenScan?.ownerVaultAddress
                : !!position.account.walletAddress));
        if (!transferable.length) {
            setActionMsg('❌ No selected token balances can be transferred to that destination.');
            return;
        }
        if (transferable.length > 150) {
            setActionMsg('❌ Select at most 150 token balances per transfer.');
            return;
        }
        const skippedBeforeTransfer = positions.length - transferable.length;
        const destinationLabel = splTokenDestinationMode === 'owner_vault'
            ? `Owner Vault (${truncateAddr(splTokenScan?.ownerVaultAddress)})`
            : 'each user’s connected wallet';
        const sponsoring = splFeeMode === 'admin_sponsor';
        if (sponsoring && (!splTokenScan?.feeSponsor?.configured || !Number.isFinite(Number(splMaxFeeSol))
            || Number(splMaxFeeSol) <= 0 || Number(splMaxFeeSol) > splTokenScan.feeSponsor.maxFeeSol)) {
            setActionMsg(`❌ Configure the admin fee wallet and choose a budget above 0 and at most ${splTokenScan?.feeSponsor?.maxFeeSol || 0.25} SOL.`);
            return;
        }
        const feeExplanation = sponsoring
            ? `Admin fee wallet ${splTokenScan.feeSponsor.address} pays network fees and any destination token-account rent. Maximum combined budget: ${splMaxFeeSol} SOL. Source accounts need no SOL. Transfers stop when the budget is reached.`
            : 'Each source wallet pays its own network fee and any destination token-account rent.';
        if (!window.confirm(
            `Transfer ${transferable.length} complete SPL token balance${transferable.length === 1 ? '' : 's'} to ${destinationLabel}?\n\nBalances are checked again on-chain before transfer. ${feeExplanation} This is irreversible.${skippedBeforeTransfer ? `\n\n${skippedBeforeTransfer} selected balance(s) cannot be transferred because the signing key or user wallet is missing.` : ''}`,
        )) return;

        setSplTokenTransferring(true);
        splTransferRunningRef.current = true;
        splScanEpochRef.current++;
        setActionMsg('');
        try {
            const result = await fetchAdmin('/api/admin/spl-tokens/transfer', {
                method: 'POST',
                body: JSON.stringify({
                    destinationMode: splTokenDestinationMode,
                    feeMode: splFeeMode,
                    ...(sponsoring ? { maxFeeSol: splMaxFeeSol,
                        feeConfirmation: `SPONSOR SPL ${transferable.length} ${splMaxFeeSol}` } : {}),
                    selections: transferable.map(position => ({
                        userId: position.account.userId,
                        mint: position.tokenBalance.mint,
                        programId: position.tokenBalance.programId,
                    })),
                    confirmation: `TRANSFER SPL ${transferable.length} ${splTokenDestinationMode}`,
                }),
            });
            const confirmedKeys = new Set((result.results || [])
                .filter(item => item.status === 'confirmed')
                .map(item => `${item.userId}:${item.programId}:${item.mint}`));
            const failedKeys = new Set((result.results || [])
                .filter(item => item.status === 'failed')
                .map(item => `${item.userId}:${item.programId}:${item.mint}`));
            setSplTokenScan(current => current ? {
                ...current,
                accounts: current.accounts.map(account => ({
                    ...account,
                    tokens: (account.tokens || []).filter(tokenBalance => !confirmedKeys.has(`${account.userId}:${tokenBalance.programId}:${tokenBalance.mint}`)),
                })),
            } : current);
            setSplTokenSelection(failedKeys);
            const failureDetails = (result.results || [])
                .filter(item => item.status === 'failed')
                .slice(0, 4)
                .map(item => `${item.username || 'Account'}: ${item.message}`)
                .join(' · ');
            setActionMsg(`${result.failed ? '⚠️' : '✅'} ${result.message}${sponsoring ? ` Fee budget reserved: ${result.feeBudgetReservedSol || 0} SOL (includes rent; uncertain submissions remain reserved).` : ''}${failureDetails ? ` ${failureDetails}` : ''}`);
            await fetchUsers(showExcludedUsersRef.current, userSortRef.current, false, userPageRef.current).catch(() => {});
        } catch (error) {
            setActionMsg(`❌ ${error.message || 'SPL token transfer failed.'}`);
        } finally {
            setSplTokenTransferring(false);
        }
    };

    const applyTxFilters = (patch) => {
        const next = { ...txFilterRef.current, ...patch };
        setTxFilter(next);
        setFilterUserId(next.userId || '');
        setTxPage(1);
        fetchTransactions(next, showExcluded).catch(err => setError(err.message));
    };

    const runTxSearch = () => {
        setTxPage(1);
        fetchTransactions(txFilterRef.current, showExcluded).catch(err => setError(err.message));
    };

    const clearTxFilters = () => {
        const next = { userId: '', category: '', type: '', search: '' };
        setFilterUserId('');
        setTxFilter(next);
        setTxPage(1);
        fetchTransactions(next, showExcluded).catch(err => setError(err.message));
    };

    const filteredUsers = users;
    const TX_PAGE_SIZE = 30;
    const txTotalPages = Math.max(1, Math.ceil(transactions.length / TX_PAGE_SIZE));
    const safeTxPage = Math.min(txPage, txTotalPages);
    const visibleTransactions = transactions.slice((safeTxPage - 1) * TX_PAGE_SIZE, safeTxPage * TX_PAGE_SIZE);

    const issueNeedle = adminIssueSearch.trim().toLowerCase();
    const issueMatches = item => !issueNeedle || [item.title, item.message, item.code, item.username, item.category, item.sourceWallet]
        .some(value => String(value || '').toLowerCase().includes(issueNeedle));
    const matchingRewardAlerts = adminIssueSeverity === 'all' || adminIssueSeverity === 'warning' ? rewardAlerts.filter(issueMatches) : [];
    const matchingAdminIssues = adminIssues.filter(issue => (adminIssueSeverity === 'all' || issue.severity === adminIssueSeverity) && issueMatches(issue));
    const ISSUE_PAGE_SIZE = 20;
    const issueTotal = matchingRewardAlerts.length + matchingAdminIssues.length;
    const issueTotalPages = Math.max(1, Math.ceil(issueTotal / ISSUE_PAGE_SIZE));
    const safeIssuePage = Math.min(adminIssuePage, issueTotalPages);
    const issueStart = (safeIssuePage - 1) * ISSUE_PAGE_SIZE;
    const issueEnd = issueStart + ISSUE_PAGE_SIZE;
    const visibleRewardAlerts = matchingRewardAlerts.slice(issueStart, issueEnd);
    const visibleAdminIssues = matchingAdminIssues.slice(
        Math.max(0, issueStart - matchingRewardAlerts.length),
        Math.max(0, issueEnd - matchingRewardAlerts.length),
    );

    const bugNeedle = bugReportSearch.trim().toLowerCase();
    const filteredBugReports = bugReports.filter(report => (
        (bugReportStatus === 'all' || report.status === bugReportStatus)
        && (!bugNeedle || [report.username, report.message, report.gamemode, report.page, report.resolutionMessage]
            .some(value => String(value || '').toLowerCase().includes(bugNeedle)))
    ));
    const BUG_PAGE_SIZE = 20;
    const bugTotalPages = Math.max(1, Math.ceil(filteredBugReports.length / BUG_PAGE_SIZE));
    const safeBugPage = Math.min(bugReportPage, bugTotalPages);
    const visibleBugReports = filteredBugReports.slice((safeBugPage - 1) * BUG_PAGE_SIZE, safeBugPage * BUG_PAGE_SIZE);
    const selectedUsers = users.filter(account => selectedUserIds.has(String(account.id)));
    const selectedOwnerUsers = selectedUsers.filter(account => account.isOwnerAccount);
    const selectedOwnerBalanceUsd = selectedOwnerUsers.reduce((sum, account) => sum + (Number(account.balanceUsd) || 0), 0);
    const selectedUsersIncludePlayerAccount = selectedUsers.some(account => !account.isOwnerAccount);
    const splTokenPositions = (splTokenScan?.accounts || []).flatMap(account => (account.tokens || []).map(tokenBalance => ({
        account,
        tokenBalance,
        key: `${account.userId}:${tokenBalance.programId}:${tokenBalance.mint}`,
    })));
    const splTransferablePositions = splTokenPositions.filter(position => position.account.hasSigningKey
        && (splTokenDestinationMode === 'owner_vault'
            ? !!splTokenScan?.ownerVaultAddress
            : !!position.account.walletAddress));
    const splSelectedTransferableCount = splTransferablePositions.filter(position => splTokenSelection.has(position.key)).length;
    const splScanErrorCount = (splTokenScan?.accounts || []).filter(account => account.error).length;

    const filteredLiveFeed = liveCategoryFilter
        ? liveFeed.filter(item => item.category === liveCategoryFilter)
        : liveFeed;

    const filteredRewardOwners = (rewardOwnership?.owners || []).filter(owner => {
        const search = rewardOwnerSearch.trim().toLowerCase();
        return !search || owner.username?.toLowerCase().includes(search) || owner.email?.toLowerCase().includes(search);
    });
    const visibleRewardOwners = filteredRewardOwners.slice(0, rewardLimit);
    const selectableRewards = visibleRewardOwners.filter(owner => owner.resetBlocked === null);
    const selectedRewards = selectableRewards.filter(owner => selectedRewardIds.has(owner.id));
    const rewardBusy = actionLoading || rewardOwnershipLoading;
    const recentRewardClaims = (rewardHistory?.claims || []).slice(0, 12);
    const recentWalletActivity = (rewardHistory?.walletActivity || []).slice(0, 14);
    const recentRewardActivity = (rewardHistory?.activity || []).slice(0, 10);
    const rewardTotals = rewardOwnership?.totals || {};
    const rewardWalletBalanceUsd = Number(wallets?.rewardWallet?.balanceUsd) || 0;
    const rewardWalletLiabilityUsd = Number(rewardTotals.rewardWalletLiabilityUsd) || 0;
    const pendingHouseRewardUsd = Number(rewardTotals.pendingHouseUsd) || 0;
    const rewardWalletCoverageUsd = rewardWalletBalanceUsd + pendingHouseRewardUsd - rewardWalletLiabilityUsd;

    const openUserFromFeed = (userId) => {
        if (userId) setSelectedUserId(String(userId));
    };

    const updateBugReportStatus = async (reportId, status) => {
        let resolutionMessage = '';
        if (status === 'resolved') {
            const reply = window.prompt('Write a message to the user about what was resolved (optional):');
            if (reply == null) return;
            resolutionMessage = reply.trim();
        }
        setActionLoading(true);
        setActionMsg('');
        try {
            const data = await fetchAdmin(`/api/admin/bug-reports/${reportId}`, {
                method: 'PATCH',
                body: JSON.stringify({ status, resolutionMessage }),
            });
            setBugReports(current => current.map(report => String(report._id) === String(reportId) ? data.report : report));
            setActionMsg(status === 'resolved' ? '✅ Bug report marked as resolved.' : '✅ Bug report reopened.');
        } catch (err) {
            setActionMsg(`❌ ${err.message}`);
        } finally {
            setActionLoading(false);
        }
    };

    const updateAdminIssueStatus = async (issueId, status) => {
        setActionLoading(true);
        setActionMsg('');
        try {
            await fetchAdmin(`/api/admin/issues/${issueId}`, {
                method: 'PATCH',
                body: JSON.stringify({ status }),
            });
            await fetchAdminIssues(true);
            setActionMsg(status === 'resolved' ? '✅ Issue marked as resolved.' : '✅ Issue reopened.');
        } catch (err) {
            setActionMsg(`❌ ${err.message}`);
        } finally {
            setActionLoading(false);
        }
    };

    const overviewAnalytics = overview?.analytics || {};
    const overviewTotals = overviewAnalytics.totals || {};
    const overviewPrevious = overviewAnalytics.previous || {};
    const overviewChanges = overviewAnalytics.changes || {};
    const overviewAverages = overviewAnalytics.averages || {};
    const overviewRates = overviewAnalytics.rates || {};
    const overviewGrowth = Number(overviewAnalytics.schemaVersion) >= 4 ? overviewAnalytics.growth : null;
    const overviewPeriodSuffix = overviewRangeDays === 1 ? 'today' : `· ${overviewRangeDays}D`;
    const overviewPreviousLabel = overviewRangeDays === 1 ? 'Yesterday' : `Previous ${overviewRangeDays}D`;
    const pendingAttention = rewardAlerts.filter(alert => alert.status === 'pending').length
        + pendingRewardClaims.length
        + (adminIssueSummary.totalOpen || 0);
    const onlineNow = Math.max(activeUsers?.sitePresence?.length ?? 0, activeUsers?.currentlyInGame ?? 0);

    return (
        <div className="page-shell page-shell--with-topbar page-shell--scroll">
            <Background />
            <AppTopbar />

            <div className="page-content product-page--admin">
                <ProductPageHeader
                    eyebrow="Admin"
                    title="Dashboard"
                    onBack={() => navigate('/pre-game')}
                    actions={(
                        <>
                            <LiveIndicator active={tab === 'activity' || tab === 'overview'} />
                            <label className={`admin-free-play-toggle${user?.personalFreePlay ? ' is-active' : ''}`}>
                                <input
                                    type="checkbox"
                                    checked={!!user?.personalFreePlay}
                                    disabled={actionLoading}
                                    onChange={event => togglePersonalFreePlay(event.target.checked)}
                                />
                                Sandbox free play
                            </label>
                            <button className="btn btn-ghost admin-header-action" onClick={() => { loadData(); if (tab === 'overview') fetchOverview(overviewRangeDays, { force: true }).catch(err => setError(err.message)); }} disabled={loading || overviewRefreshing}>
                                {loading || overviewRefreshing ? 'Refreshing…' : 'Refresh'}
                            </button>
                        </>
                    )}
                />

                {actionMsg && (
                    <div className={`product-alert ${actionMsg.startsWith('✅') ? 'product-alert--success' : 'product-alert--error'}`}>{actionMsg}
                    </div>
                )}

                {error && (
                    <div className="product-alert product-alert--error">{error}
                    </div>
                )}

                <label className="admin-section-picker">Dashboard section
                    <select className="input" value={tab} onChange={event => setTab(event.target.value)}>
                        {TABS.map(t => <option key={t.id} value={t.id}>{t.label}{t.id === 'issues' && adminIssueSummary.totalOpen > 0 ? ` (${adminIssueSummary.totalOpen})` : ''}</option>)}
                    </select>
                </label>
                <div className="admin-tabs admin-tabs--main" aria-label="Dashboard sections">
                    {TABS.map(t => (
                        <button
                            key={t.id}
                            type="button"
                            className={`tab-btn${tab === t.id ? ' active' : ''}`}
                            aria-pressed={tab === t.id}
                            onClick={() => setTab(t.id)}

                        >
                            {t.label}{t.id === 'issues' && adminIssueSummary.totalOpen > 0 ? ` (${adminIssueSummary.totalOpen})` : ''}
                        </button>
                    ))}
                </div>

                {tab === 'overview' && (
                    <div className="admin-overview-dashboard">
                        <section className="admin-overview-intro">
                            <div>
                                <span className="admin-overview-eyebrow">PLATFORM PULSE</span>
                                <h2>Overview</h2>
                                <p>Visitors → accounts → deposits → real play. Customer metrics exclude your accounts and free play money.</p>
                            </div>
                            <div className="admin-overview-intro__controls">
                                <span>{overviewRefreshing ? 'Updating…' : overviewUpdatedAt ? `Updated ${new Date(overviewUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Waiting for data'}</span>
                                <button type="button" className="admin-overview-refresh" disabled={overviewRefreshing} onClick={() => fetchOverview(overviewRangeDays, { force: true }).catch(err => setError(err.message))} aria-label="Refresh overview">↻</button>
                                <div className="admin-overview-range" role="group" aria-label="Overview period">
                                    {ADMIN_OVERVIEW_RANGES.map(days => (
                                        <button key={days} type="button" className={overviewRangeDays === days ? 'is-active' : ''} onClick={() => selectOverviewRange(days)}>{days}D</button>
                                    ))}
                                </div>
                            </div>
                        </section>

                        <div className="admin-overview-live-strip">
                            <button type="button" onClick={() => setTab('activity')}><i className="is-live" /><span>Online now</span><strong>{onlineNow}</strong><small>{activeUsers?.currentlyInGame ?? 0} playing</small></button>
                            <div><span>Avg. players / day</span><strong>{overviewAverages.uniquePlayersPerDay ?? 0}</strong><small>{overviewAverages.gamesPerDay ?? 0} games / day</small></div>
                            <div><span>Unique players</span><strong>{overviewTotals.uniquePlayers ?? 0}</strong><small>{overviewTotals.uniquePaidPlayers ?? 0} real-money players</small></div>
                            <div><span>New account → deposit</span><strong>{overviewGrowth ? `${overviewGrowth.signupDepositPct}%` : '—'}</strong><small>{overviewGrowth?.newUsersWhoDeposited ?? '—'} new depositors</small></div>
                            <button type="button" className={pendingAttention > 0 ? 'has-attention' : ''} onClick={() => setTab('issues')}><i /><span>Needs attention</span><strong>{pendingAttention}</strong><small>issues &amp; reward checks</small></button>
                        </div>

                        <div className="admin-overview-kpi-grid">
                            <OverviewKpiCard
                                label={`Unique visitors ${overviewPeriodSuffix}`}
                                value={overviewGrowth?.visitors == null ? '—' : formatCompactNumber(overviewGrowth.visitors, 0)}
                                sub="Distinct browsers, not verified people"
                                note={overviewGrowth?.visitorTrackingSince
                                    ? `${overviewGrowth.visitorPeriodComplete ? 'Full period' : 'Partial history'} · tracked since ${new Date(overviewGrowth.visitorTrackingSince).toLocaleDateString()}`
                                    : overviewGrowth ? 'Waiting for the first tracked visit' : 'Starts collecting after the backend update'}
                                accent="cyan"
                                selected={overviewChartMetric === 'audience'}
                                onClick={() => selectOverviewMetric('audience', 'visitors')}
                            />
                            <OverviewKpiCard
                                label={`New registrations ${overviewPeriodSuffix}`}
                                value={formatCompactNumber(overviewTotals.newUsers, 0)}
                                sub={`${overviewAverages.registrationsPerDay ?? 0} average per day`}
                                note={overviewGrowth?.signupBrowsers == null ? overviewGrowth ? `${overviewGrowth.unattributedSignups} registrations without browser attribution` : 'Signup browser counts require the backend update' : `${overviewGrowth.signupBrowsers} known signup browsers · ${overviewGrowth.unattributedSignups} older / unattributed accounts`}
                                change={overviewChanges.newUsers}
                                previous={formatCompactNumber(overviewPrevious.newUsers, 0)}
                                previousLabel={overviewPreviousLabel}
                                accent="violet"
                                selected={overviewChartMetric === 'audience'}
                                onClick={() => selectOverviewMetric('audience', 'registrations')}
                            />
                            <OverviewKpiCard
                                label={`Unique depositors ${overviewPeriodSuffix}`}
                                value={overviewGrowth ? formatCompactNumber(overviewGrowth.depositors, 0) : '—'}
                                sub="Each depositing account counted once"
                                previous={overviewGrowth ? formatCompactNumber(overviewGrowth.previousDepositors, 0) : null}
                                previousLabel={overviewPreviousLabel}
                                accent="blue"
                                selected={overviewChartMetric === 'audience'}
                                onClick={() => selectOverviewMetric('audience', 'depositors')}
                            />
                            <OverviewKpiCard
                                label={`First-time depositors ${overviewPeriodSuffix}`}
                                value={overviewGrowth ? formatCompactNumber(overviewGrowth.firstDepositors, 0) : '—'}
                                sub="First confirmed deposit, ever"
                                previous={overviewGrowth ? formatCompactNumber(overviewGrowth.previousFirstDepositors, 0) : null}
                                previousLabel={overviewPreviousLabel}
                                accent="pink"
                                selected={overviewChartMetric === 'audience'}
                                onClick={() => selectOverviewMetric('audience', 'firstDepositors')}
                            />
                            <OverviewKpiCard
                                label={`Games played ${overviewPeriodSuffix}`}
                                value={formatCompactNumber(overviewTotals.games, 0)}
                                sub={`${overviewTotals.paidGames ?? 0} paid · ${overviewTotals.freeGames ?? 0} free`}
                                change={overviewChanges.games}
                                previous={formatCompactNumber(overviewPrevious.games, 0)}
                                previousLabel={overviewPreviousLabel}
                                accent="green"
                                selected={overviewChartMetric === 'games'}
                                onClick={() => selectOverviewMetric('games', 'mode')}
                            />
                            <OverviewKpiCard
                                label={`Played volume ${overviewPeriodSuffix}`}
                                value={formatUsd(overviewTotals.paidVolumeUsd)}
                                sub={`${formatUsd(overviewAverages.paidEntryUsd)} average paid entry`}
                                change={overviewChanges.paidVolumeUsd}
                                previous={formatUsd(overviewPrevious.paidVolumeUsd)}
                                previousLabel={overviewPreviousLabel}
                                accent="amber"
                                selected={overviewChartMetric === 'money'}
                                onClick={() => selectOverviewMetric('money', 'played')}
                            />
                            <OverviewKpiCard
                                label={`Deposits ${overviewPeriodSuffix}`}
                                value={formatUsd(overviewTotals.depositsUsd)}
                                sub={`${overviewTotals.deposits ?? 0} confirmed deposits`}
                                note={Number(overviewAnalytics.schemaVersion) >= 3
                                    ? `${formatUsd(overviewTotals.accountWithdrawalsUsd)} withdrawn from accounts · ${overviewTotals.accountWithdrawals ?? 0} withdrawal${overviewTotals.accountWithdrawals === 1 ? '' : 's'}`
                                    : 'Account withdrawals available after the pending backend update'}
                                change={overviewChanges.depositsUsd}
                                previous={formatUsd(overviewPrevious.depositsUsd)}
                                previousLabel={overviewPreviousLabel}
                                accent="cyan"
                                selected={overviewChartMetric === 'money'}
                                onClick={() => selectOverviewMetric('money', 'deposits')}
                            />
                            <OverviewKpiCard
                                label={`Sweep earnings ${overviewPeriodSuffix}`}
                                value={formatUsd(overviewTotals.ownerSweepUsd)}
                                sub={`${overviewTotals.ownerSweepCount ?? 0} confirmed sweeps · ${formatUsd(overviewAverages.ownerSweepUsdPerDay)} / day`}
                                change={overviewChanges.ownerSweepUsd}
                                previous={formatUsd(overviewPrevious.ownerSweepUsd)}
                                previousLabel={overviewPreviousLabel}
                                accent="green"
                                selected={overviewChartMetric === 'earnings'}
                                onClick={() => selectOverviewMetric('earnings', 'source')}
                            />
                        </div>

                        <div className="admin-overview-primary-grid">
                            <OverviewTrendChart
                                daily={overviewAnalytics.daily || []}
                                breakdowns={overviewAnalytics.breakdowns}
                                breakdownKey={overviewBreakdownKey}
                                onBreakdownChange={setOverviewBreakdownKey}
                                metric={overviewChartMetric}
                                onMetricChange={setOverviewChartMetric}
                                rangeDays={overviewRangeDays}
                                refreshing={overviewRefreshing}
                            />
                            <AdminGrowthPanel growth={overviewGrowth} totals={overviewTotals} rates={overviewRates} averages={overviewAverages} formatUsd={formatUsd} />
                        </div>

                        <div className="admin-overview-secondary-grid">
                            <OverviewModeBreakdown modes={overviewAnalytics.modes || []} onOpenActivity={() => setTab('activity')} />
                            <section className="admin-overview-card admin-overview-lifetime">
                                <header className="admin-overview-card-header"><div><span>All time</span><h2>Platform snapshot</h2><p>Current totals across real accounts and wallets.</p></div></header>
                                <div className="admin-overview-lifetime__grid">
                                    <button type="button" onClick={() => setTab('users')}><span>Registered accounts</span><strong>{overview?.totalAccounts ?? '—'}</strong><small>{formatUsd(overview?.totalUserBalanceUsd)} held</small></button>
                                    <button type="button" onClick={() => { setTxFilter(current => ({ ...current, category: 'deposit' })); setTab('activity'); }}><span>Total deposits</span><strong>{formatUsd(overview?.totalDepositsUsd)}</strong><small>{overview?.depositCount ?? 0} deposits</small></button>
                                    <button type="button" onClick={() => setTab('operations')}><span>Platform earnings</span><strong>{formatUsd(overview?.ownerEarningsUsd)}</strong><small>{overview?.ownerSweepCount ?? 0} sweeps</small></button>
                                    <button type="button" onClick={() => setTab('rewards')}><span>Rewards owed</span><strong>{formatUsd((overview?.totalSponsoredRewards ?? 0) + (overview?.totalPermanentRewards ?? 0) + (overview?.totalPermanentProgressReserve ?? 0) + (overview?.totalRetainedWinnings ?? 0))}</strong><small>{overview?.activeSponsoredPlayers ?? 0} reward users</small></button>
                                    <button type="button" onClick={() => { setUserAccountType('owner'); setUserPage(1); setTab('users'); }}><span>Your accounts</span><strong>{formatUsd(overview?.ownerAccountBalanceUsd)}</strong><small>{overview?.ownerAccountCount ?? 0} accounts</small></button>
                                    <div><span>Skins &amp; {overview?.tokenSymbol || 'ARC'}</span><strong>{overview?.skinBuyerCount ?? '—'} buyers</strong><small>{overview?.userTokenBalanceUsd == null ? 'Market value unavailable' : `${formatUsd(overview.userTokenBalanceUsd)} user holdings`}</small></div>
                                </div>
                            </section>
                        </div>

                        <details className="admin-overview-details admin-growth-definitions">
                            <summary><span><strong>How these numbers are counted</strong><small>Data coverage, unique people and money definitions · UTC periods</small></span><i>›</i></summary>
                            <div>
                                {!overviewGrowth && <p className="admin-growth-warning">The new analytics require the backend update. Missing metrics are shown as —, not zero.</p>}
                                <p><strong>Visitors &amp; registrations.</strong> Visitors are estimated unique browsers, not verified humans. A browser is counted once per UTC day and deduplicated across the selected period. Clearing storage or changing device can count again; shared browsers can undercount. Registration totals are accounts; known signup browsers group new accounts from the same browser. Older accounts without a browser ID stay unattributed.</p>
                                <p><strong>Coverage.</strong> Visitor history is retained for 400 days, survives server restarts and starts only after deployment. Partial periods are labeled. Visitor charts leave untracked dates blank. Chart averages are daily averages, not unique people summed across days.</p>
                                <p><strong>Depositors &amp; conversion.</strong> A depositor is one account with a positive confirmed deposit. First-time means the earliest reportable deposit in its full history. New account conversion only includes accounts created and depositing/playing in the selected period. Returning players played in both this period and the previous one; this is not a retention cohort study.</p>
                                <p><strong>Money.</strong> Customer period statistics exclude owner/excluded accounts and simulated funds. Real free-ticket games count as free entries, not paid volume. Deposit USD values use the current SOL price; net account funding is deposits minus account withdrawals, never platform profit. All-time wallet figures below are separate platform totals.</p>
                            </div>
                        </details>

                        <details className="admin-overview-details">
                            <summary><span><strong>On-chain wallets</strong><small>House, rewards, tournaments, Clash and owner funds</small></span><i>›</i></summary>
                            <div className="admin-overview-wallet-grid">
                                <WalletCard title="Main House" label="Automated" address={wallets?.mainHouse?.address} sol={wallets?.mainHouse ? formatSol(wallets.mainHouse.balanceSol) : '—'} usd={wallets?.mainHouse ? formatUsd(wallets.mainHouse.balanceUsd) : '—'} themeColor="#3b82f6" />
                                <ClashWalletCard title="Clash Escrow" label="Holds match stakes" supported={!!wallets?.clashWallets} wallet={wallets?.clashWallets?.escrow} themeColor="#f59e0b" />
                                <WalletCard title="Reward Wallet" label="Rewards & Affiliates" address={wallets?.rewardWallet?.address} sol={wallets?.rewardWallet ? formatSol(wallets.rewardWallet.balanceSol) : '—'} usd={wallets?.rewardWallet ? formatUsd(wallets.rewardWallet.balanceUsd) : '—'} themeColor="#a855f7" />
                                <WalletCard title="Tournament Wallet" label="Entry Fees & Prizes" address={wallets?.tournamentWallet?.address} sol={wallets?.tournamentWallet ? formatSol(wallets.tournamentWallet.balanceSol) : '—'} usd={wallets?.tournamentWallet ? formatUsd(wallets.tournamentWallet.balanceUsd) : '—'} themeColor="#ec4899" />
                                <WalletCard title="Owner Vault" label="Profits" address={wallets?.ownerVault?.address} sol={wallets?.ownerVault ? formatSol(wallets.ownerVault.balanceSol) : '—'} usd={wallets?.ownerVault ? formatUsd(wallets.ownerVault.balanceUsd) : '—'} themeColor="#22c55e" />
                                <WalletCard title="BR Wallets (Sum)" label="Matches" address={wallets?.brWallets?.length ? `${wallets.brWallets.length} active wallets` : 'None active'} sol={wallets?.brWallets ? formatSol(wallets.brWallets.reduce((acc, wallet) => acc + wallet.balanceSol, 0)) : '0.0000 SOL'} usd={wallets?.brWallets ? formatUsd(wallets.brWallets.reduce((acc, wallet) => acc + wallet.balanceUsd, 0)) : '$0.00'} themeColor="#f59e0b" />
                            </div>
                        </details>

                        <details className="admin-overview-details">
                            <summary><span><strong>Displayed “Playing” base values</strong><small>Manual public counters for Pregame and Gamemodes</small></span><i>›</i></summary>
                            <div className="admin-overview-playing-settings">
                                <p>Each base value is added to live players. If the base is 10 and one player joins, visitors see 11.</p>
                                <div>
                                    {PREGAME_PLAYING_MODES.map(mode => (
                                        <label key={mode.key}><span>{mode.label}</span><input className="admin-input" type="number" min="0" max="999999" step="1" value={pregamePlayingOffsets[mode.key] ?? 0} onChange={event => setPregamePlayingOffsets(current => ({ ...current, [mode.key]: event.target.value }))} /></label>
                                    ))}
                                </div>
                                <footer>
                                    <button type="button" className="btn btn-primary" disabled={actionLoading} onClick={() => savePregamePlayingOffsets()}>Save for everyone</button>
                                    <button type="button" className="btn btn-ghost" disabled={actionLoading} onClick={() => savePregamePlayingOffsets({ ...EMPTY_PREGAME_PLAYING })}>Reset all to 0</button>
                                </footer>
                            </div>
                        </details>
                    </div>
                )}

                {tab === 'token-launch' && <TokenLaunchAdminPanel fetchAdmin={fetchAdmin} />}

                {tab === 'issues' && (
                    <section className="admin-issues" aria-labelledby="admin-issues-title">
                        <div className="admin-issues__header">
                            <div>
                                <span>SYSTEM MONITOR</span>
                                <h2 id="admin-issues-title">Issues</h2>
                                <p>Cashout, wallet, Solana and game-value problems collected by the backend.</p>
                            </div>
                            <div className="admin-issues__actions">
                                <div className="admin-issues__view-toggle" role="group" aria-label="Issue view">
                                    <button type="button" className={adminIssueStatus === 'open' ? 'is-active' : ''} onClick={() => { setAdminIssueStatus('open'); setAdminIssueSeverity('all'); setAdminIssuePage(1); }}>Open</button>
                                    <button type="button" className={adminIssueStatus === 'all' ? 'is-active' : ''} onClick={() => { setAdminIssueStatus('all'); setAdminIssueSeverity('all'); setAdminIssuePage(1); }}>History</button>
                                </div>
                                <button type="button" className="btn btn-ghost" disabled={adminIssuesLoading} onClick={() => fetchAdminIssues(false).catch(err => setError(err.message))}>
                                    {adminIssuesLoading ? 'Loading…' : 'Refresh'}
                                </button>
                            </div>
                        </div>

                        <div className="admin-issues__summary">
                            {[['all', 'Open', 'totalOpen'], ['critical', 'Critical', 'critical'], ['error', 'Errors', 'error'], ['warning', 'Warnings', 'warning']].map(([key, label, countKey]) =>
                                <button key={key} type="button" className={`is-${key === 'all' ? 'total' : key}${adminIssueStatus === 'open' && adminIssueSeverity === key ? ' is-selected' : ''}`}
                                    aria-pressed={adminIssueStatus === 'open' && adminIssueSeverity === key}
                                    onClick={() => { setAdminIssueStatus('open'); setAdminIssueSeverity(key); setAdminIssuePage(1); }}>
                                    <span>{label}</span><strong>{adminIssueSummary[countKey]}</strong>
                                </button>)}
                        </div>

                        <div className="admin-issues__category-tabs" role="tablist" aria-label="Issue category">
                            {ISSUE_CATEGORY_TABS.map(category => (
                                <button
                                    key={category.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={adminIssueCategory === category.id}
                                    className={adminIssueCategory === category.id ? 'is-active' : ''}
                                    onClick={() => { setAdminIssueCategory(category.id); setAdminIssuePage(1); }}
                                >
                                    {category.label}
                                    {adminIssueStatus === 'open' && category.id !== 'all' && Number(adminIssueSummary.byCategory?.[category.id]) > 0
                                        ? <span>{adminIssueSummary.byCategory[category.id]}</span>
                                        : null}
                                </button>
                            ))}
                        </div>

                        <AdminFilterBar>
                            <label className="admin-filter-field">
                                <span className="admin-filter-label">Search issues</span>
                                <input className="admin-filter-input" type="search" placeholder="User, code or message…" value={adminIssueSearch} onChange={event => { setAdminIssueSearch(event.target.value); setAdminIssuePage(1); }} />
                            </label>
                        </AdminFilterBar>

                        {adminIssuesCompatibilityNotice && (
                            <div className="admin-issues__compatibility-notice">{adminIssuesCompatibilityNotice}</div>
                        )}

                        {adminIssuesLoading && adminIssues.length === 0 && rewardAlerts.length === 0 ? (
                            <div className="admin-issues__empty">Loading issues…</div>
                        ) : issueTotal === 0 ? (
                            <div className="admin-issues__empty">{(adminIssueSearch || adminIssueSeverity !== 'all') ? 'No issues match these filters.' : adminIssueStatus === 'open' ? 'No open issues.' : 'No issues have been recorded yet.'}</div>
                        ) : (
                            <div className="admin-issues__list">
                                {visibleRewardAlerts.map(alert => (
                                    <article key={`reward-${alert._id}`} className={`admin-issue admin-issue--reward is-warning${alert.status !== 'pending' ? ' is-resolved' : ''}`}>
                                        <div className="admin-issue__topline">
                                            <div className="admin-issue__badges">
                                                <span className="admin-issue__severity is-warning">warning</span>
                                                <span>rewards</span>
                                                <code>shared_deposit_wallet</code>
                                            </div>
                                            <span>{formatRelativeTime(alert.updatedAt || alert.createdAt)}</span>
                                        </div>
                                        <div className="admin-issue__body">
                                            <div>
                                                <h3>Accounts share a deposit wallet</h3>
                                                <p>Informational account-link alert. Nothing is disabled automatically; review the linked accounts below.</p>
                                                <code className="admin-issue__wallet">{alert.sourceWallet}</code>
                                            </div>
                                        </div>
                                        <div className="admin-issue__accounts">
                                            {(alert.accounts || []).map(account => (
                                                <div key={account.userId} className="admin-issue__account">
                                                    <strong>{account.username || account.email || account.userId}</strong>
                                                    <div>
                                                        {account.signals?.reusedIp && <span>Reused IP</span>}
                                                        {account.signals?.reusedDevice && <span>Same device</span>}
                                                        {account.signals?.similarName && <span>Similar name</span>}
                                                        {account.signals?.antiCheatIssueCount > 0 && <span className="is-risk">Anti-cheat {account.signals.antiCheatIssueCount}</span>}
                                                        {account.signals?.priorIssueCount > 0 && <span>Prior issues {account.signals.priorIssueCount}</span>}
                                                        {account.rewardsDisabled && <span className="is-risk">Rewards disabled</span>}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        <div className="admin-issue__footer">
                                            <div>
                                                <span>Status: <strong>{alert.status}</strong></span>
                                                <span>Accounts: <strong>{(alert.accounts || []).length}</strong></span>
                                                <span>First: {formatDate(alert.createdAt)}</span>
                                            </div>
                                            {alert.status === 'pending' && (
                                                <div className="admin-issue__reward-actions">
                                                    <button type="button" className="btn btn-ghost" disabled={actionLoading} onClick={() => resolveRewardAlert(alert, 'approve')}>Dismiss</button>
                                                    <button type="button" className="btn btn-danger" disabled={actionLoading} onClick={() => resolveRewardAlert(alert, 'deny')}>Disable rewards</button>
                                                </div>
                                            )}
                                        </div>
                                    </article>
                                ))}
                                {visibleAdminIssues.map(issue => {
                                    const hasAmounts = issue.expectedUsd != null || issue.actualUsd != null || issue.differenceUsd != null;
                                    const signals = issue.accountSignals;
                                    return (
                                        <article key={issue._id} className={`admin-issue is-${issue.severity}${issue.status === 'resolved' ? ' is-resolved' : ''}`}>
                                            <div className="admin-issue__topline">
                                                <div className="admin-issue__badges">
                                                    <span className={`admin-issue__severity is-${issue.severity}`}>{issue.severity}</span>
                                                    <span>{issue.category}</span>
                                                    <code>{issue.code}</code>
                                                </div>
                                                <span>{formatRelativeTime(issue.lastSeenAt)}</span>
                                            </div>
                                            <div className="admin-issue__body">
                                                <div>
                                                    <h3>{issue.title}</h3>
                                                    <p>{issue.message}</p>
                                                    {issue.category === 'anticheat' && issue.context?.riskScore != null && (
                                                        <div className="admin-issue__risk-score">Review score <strong>{issue.context.riskScore}/100</strong> · no automatic action taken</div>
                                                    )}
                                                    {issue.category === 'anticheat' && (
                                                        <div className="admin-issue__anticheat-facts">
                                                            {issue.context?.signal && <span>Signal: <strong>{String(issue.context.signal).replaceAll('_', ' ')}</strong></span>}
                                                            {issue.context?.shotSamples != null && <span>Shots sampled: <strong>{issue.context.shotSamples}</strong></span>}
                                                            {issue.context?.rapidSnaps != null && <span>Rapid snaps: <strong>{issue.context.rapidSnaps}</strong></span>}
                                                            {issue.context?.perfectTrackingSamples != null && <span>Perfect tracking: <strong>{issue.context.perfectTrackingSamples}/{issue.context.trackingSamples}</strong></span>}
                                                            {issue.context?.peakPerSecond != null && <span>Peak inputs/s: <strong>{issue.context.peakPerSecond}</strong></span>}
                                                            {issue.context?.invalidInputsInWindow != null && <span>Invalid inputs: <strong>{issue.context.invalidInputsInWindow}</strong></span>}
                                                            {issue.context?.reason && <span>Reason: <strong>{issue.context.reason}</strong></span>}
                                                            {(issue.context?.xType || issue.context?.yType) && (
                                                                <span>Input shape: <strong>x={issue.context?.hasX ? issue.context.xType : 'missing'}, y={issue.context?.hasY ? issue.context.yType : 'missing'}</strong></span>
                                                            )}
                                                            {(issue.context?.inGameUsername || issue.reportedUsername) && <span>In-game name: <strong>{issue.context?.inGameUsername || issue.reportedUsername}</strong></span>}
                                                        </div>
                                                    )}
                                                </div>
                                                {hasAmounts && (
                                                    <div className="admin-issue__amounts">
                                                        <div><span>Expected</span><strong>{issue.expectedUsd == null ? '—' : formatUsd(issue.expectedUsd)}</strong></div>
                                                        <div><span>Actual</span><strong>{issue.actualUsd == null ? '—' : formatUsd(issue.actualUsd)}</strong></div>
                                                        <div><span>Difference</span><strong>{issue.differenceUsd == null ? '—' : formatUsd(issue.differenceUsd)}</strong></div>
                                                    </div>
                                                )}
                                            </div>
                                            {signals && (
                                                <div className="admin-issue__signals">
                                                    {signals.reusedIp && <span>Reused IP</span>}
                                                    {signals.reusedDevice && <span>Same device</span>}
                                                    {signals.similarName && <span>Similar account name</span>}
                                                    {signals.antiCheatIssueCount > 1 && <span className="is-risk">Anti-cheat history {signals.antiCheatIssueCount}</span>}
                                                    {signals.priorIssueCount > 1 && <span>Prior issues {signals.priorIssueCount}</span>}
                                                    {signals.pendingRewardAlertCount > 0 && <span>Reward alert</span>}
                                                    {signals.linkedAccounts?.map(account => (
                                                        <span key={account.userId} title={account.reasons.join(', ')}>
                                                            Linked: {account.username} ({account.reasons.map(reason => reason.replaceAll('_', ' ')).join(', ')})
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                            {issue.category === 'anticheat' && issue.context?.evidenceReplay && (
                                                <AntiCheatEvidence replay={issue.context.evidenceReplay} />
                                            )}
                                            <div className="admin-issue__footer">
                                                <div>
                                                    {issue.username && <span>User: <strong>{issue.username}</strong></span>}
                                                    {issue.mode && <span>Mode: <strong>{issue.mode}</strong></span>}
                                                    {issue.roomId && <span>Room: <code>{issue.roomId}</code></span>}
                                                    <span>Seen: <strong>{issue.occurrences || 1}×</strong></span>
                                                    <span>First: {formatDate(issue.firstSeenAt)}</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    className="btn btn-ghost"
                                                    disabled={actionLoading}
                                                    onClick={() => updateAdminIssueStatus(issue._id, issue.status === 'resolved' ? 'open' : 'resolved')}
                                                >
                                                    {issue.status === 'resolved' ? 'Reopen' : 'Mark resolved'}
                                                </button>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                        <AdminPager page={safeIssuePage} totalPages={issueTotalPages} total={issueTotal} pageSize={ISSUE_PAGE_SIZE} onChange={setAdminIssuePage} />
                    </section>
                )}

                {tab === 'reports' && (
                    <section className="admin-bug-reports" aria-labelledby="admin-bug-reports-title">
                        <div className="admin-bug-reports__header">
                            <div>
                                <span>USER FEEDBACK</span>
                                <h2 id="admin-bug-reports-title">Bug reports</h2>
                                <p>{bugReports.filter(report => report.status === 'open').length} open · {bugReports.length} total</p>
                            </div>
                            <button type="button" className="btn btn-ghost" disabled={bugReportsLoading} onClick={() => fetchBugReports().catch(err => setError(err.message))}>
                                {bugReportsLoading ? 'Loading…' : 'Refresh'}
                            </button>
                        </div>

                        <AdminFilterBar>
                            <FilterSelect label="Status" value={bugReportStatus} onChange={event => { setBugReportStatus(event.target.value); setBugReportPage(1); }} options={[
                                { value: 'all', label: 'All reports' },
                                { value: 'open', label: 'Open' },
                                { value: 'resolved', label: 'Resolved' },
                            ]} />
                            <label className="admin-filter-field">
                                <span className="admin-filter-label">Search reports</span>
                                <input className="admin-filter-input" type="search" placeholder="User or report text…" value={bugReportSearch} onChange={event => { setBugReportSearch(event.target.value); setBugReportPage(1); }} />
                            </label>
                        </AdminFilterBar>

                        {bugReportsLoading && bugReports.length === 0 ? (
                            <div className="admin-bug-reports__empty">Loading reports…</div>
                        ) : filteredBugReports.length === 0 ? (
                            <div className="admin-bug-reports__empty">No bug reports match these filters.</div>
                        ) : (
                            <div className="admin-bug-reports__list">
                                {visibleBugReports.map(report => (
                                    <article key={report._id} className={`admin-bug-report${report.status === 'resolved' ? ' is-resolved' : ''}`}>
                                        <div className="admin-bug-report__topline">
                                            <div>
                                                <strong>{report.username}</strong>
                                                <span>{formatDate(report.createdAt)}</span>
                                            </div>
                                            <span className={`admin-bug-report__status is-${report.status}`}>{report.status}</span>
                                        </div>
                                        <p>{report.message}</p>
                                        {report.status === 'resolved' && report.resolutionMessage && (
                                            <p style={{ padding: '10px 12px', borderRadius: 10, background: 'rgba(139,92,246,.08)', border: '1px solid rgba(139,92,246,.22)' }}><strong>Reply:</strong> {report.resolutionMessage}</p>
                                        )}
                                        <div className="admin-bug-report__footer">
                                            <div>
                                                <span>{report.gamemode || 'No gamemode'}</span>
                                                <span>{report.page || '/pre-game'}</span>
                                            </div>
                                            <button
                                                type="button"
                                                className="btn btn-ghost"
                                                disabled={actionLoading}
                                                onClick={() => updateBugReportStatus(report._id, report.status === 'resolved' ? 'open' : 'resolved')}
                                            >
                                                {report.status === 'resolved' ? 'Reopen' : 'Mark resolved'}
                                            </button>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        )}
                        <AdminPager page={safeBugPage} totalPages={bugTotalPages} total={filteredBugReports.length} pageSize={BUG_PAGE_SIZE} onChange={setBugReportPage} />
                    </section>
                )}

                {tab === 'affiliates' && (
                    <AffiliateAdminPanel fetchAdmin={fetchAdmin} />
                )}

                {tab === 'tournaments' && (
                    <TournamentAdminPanel
                        fetchAdmin={fetchAdmin}
                        setActionMsg={setActionMsg}
                    />
                )}

                {tab === 'activity' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
                            <StatCard
                                label="Website Visitors"
                                value={activeUsers?.sitePresence?.length ?? 0}
                                sub="Browsing or in lobbies"
                            />
                            <StatCard
                                label="Active Players"
                                value={activeUsers?.currentlyInGame ?? 0}
                                sub="Human players in matches"
                            />
                            <StatCard
                                label="Active Bots"
                                value={activeUsers?.currentlyBots ?? 0}
                                sub="Total bots simulated in arenas"
                            />
                            <StatCard
                                label="Active last 24h"
                                value={activeUsers?.activeLast24h ?? '—'}
                                sub="Accounts with reported activity in the last 24 hours"
                            />
                        </div>

                        <Panel
                            title={`Players in arenas (${activeUsers?.currentlyInGame ?? 0} total)`}
                            sub={livePlayers.length
                                ? `${livePlayers.filter(player => player.playType === 'free-play').length} free play · ${livePlayers.filter(player => player.playType === 'real-money').length} real money`
                                : 'No human players in matches right now'}
                        >
                            <DataTable
                                columns={[
                                    { key: 'username', label: 'Player', render: r => (
                                        <button type="button" className="admin-link-btn" onClick={() => openUserFromFeed(r.id)}>{r.username}</button>
                                    )},
                                    { key: 'mode', label: 'Game', render: r => r.mode?.charAt(0).toUpperCase() + r.mode?.slice(1) },
                                    { key: 'playType', label: 'Play type', render: r => (
                                        <OutcomeBadge outcome={r.playType === 'free-play' ? 'Free play' : r.playType === 'free-ticket' ? 'Free ticket' : 'Real money'} />
                                    )},
                                    { key: 'entryFeeUsd', label: 'Entry stake', render: r => formatUsd(r.entryFeeUsd) },
                                ]}
                                rows={livePlayers}
                                loading={false}
                                emptyMessage="No players in arena"
                            />
                        </Panel>

                        <Panel
                            title={`Bots in arenas (${activeUsers?.currentlyBots ?? 0} total)`}
                            sub={activeUsers?.inGameBots?.length ? 'Currently simulated bots in arenas' : 'No bots in matches right now'}
                        >
                            <DataTable
                                columns={[
                                    { key: 'username', label: 'Bot Name' },
                                    { key: 'mode', label: 'Game Mode', render: r => r.mode?.charAt(0).toUpperCase() + r.mode?.slice(1) },
                                    { key: 'entryFeeUsd', label: 'Entry Tier', render: r => formatUsd(r.entryFeeUsd) },
                                ]}
                                rows={activeUsers?.inGameBots || []}
                                loading={false}
                                emptyMessage="No active bots"
                            />
                        </Panel>

                        <Panel title="Live visitors" sub="Recent website presence, grouped by signed-in account or guest browser.">
                            <AdminLiveVisitors rows={activeUsers?.sitePresence || []} openUser={openUserFromFeed} relativeTime={formatRelativeTime} />
                        </Panel>

                        <Panel
                            title="Live activity feed"
                            sub="Deposits, entries, cashouts, deaths, withdrawals — newest first"
                        >
                            <AdminFilterBar right={
                                <button type="button" className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: '0.72rem' }} onClick={() => fetchLiveFeed(false)} disabled={liveRefreshing}>
                                    {liveRefreshing ? 'Updating…' : 'Refresh now'}
                                </button>
                            }>
                                <FilterSelect
                                    label="Show"
                                    value={liveCategoryFilter}
                                    onChange={e => setLiveCategoryFilter(e.target.value)}
                                    options={LIVE_CATEGORY_FILTERS}
                                />
                            </AdminFilterBar>
                            <DataTable
                                columns={[
                                    { key: 'time', label: 'When', render: r => (
                                        <span title={formatDate(r.createdAt)}>{formatRelativeTime(r.createdAt)}</span>
                                    )},
                                    { key: 'category', label: 'Type', render: r => <CategoryBadge category={r.category} /> },
                                    { key: 'username', label: 'User', render: r => r.userId ? (
                                        <button type="button" className="admin-link-btn" onClick={() => openUserFromFeed(r.userId)}>{r.username}</button>
                                    ) : r.username },
                                    { key: 'label', label: 'What happened', render: r => <span style={{ color: 'var(--text-h)' }}>{r.label}</span> },
                                    { key: 'amountUsd', label: 'Amount', render: r => (
                                        <span style={{ fontWeight: 600, color: r.category === 'death' ? 'var(--text-2)' : 'var(--text-h)' }}>
                                            {r.amountUsd > 0 ? formatUsd(r.amountUsd) : '—'}
                                        </span>
                                    )},
                                ]}
                                rows={filteredLiveFeed}
                                loading={liveFeed.length === 0 && liveRefreshing}
                                emptyMessage="No recent activity"
                            />
                        </Panel>
                    </div>
                )}

                {tab === 'wallets' && (
                    <AdminWalletsPanel balances={wallets} fetchAdmin={fetchAdmin} selected={walletSelection} onSelect={setWalletSelection}
                        onRefreshBalances={() => fetchAdmin('/api/admin/dashboard/wallets').then(setWallets).catch(err => setError(err.message))}
                        onOpenRewards={() => setTab('rewards')}>
                    <div className="admin-house-live">
                        {mainHouseError && (
                            <div className="product-alert product-alert--error">{mainHouseError}</div>
                        )}
                        <div className="admin-house-live__heading">
                            <div>
                                <div className="admin-house-live__eyebrow"><LiveIndicator active /> Current server session</div>
                                <h2>Main house distribution</h2>
                                <p>
                                    Live in-memory ownership since {formatDate(mainHouseLive?.sessionStartedAt)}. Free play, free tickets, tournaments and Battle Royale are excluded.
                                </p>
                            </div>
                            <button type="button" className="btn btn-ghost" disabled={mainHouseLoading} onClick={() => fetchMainHouseLive(false).catch(() => {})}>
                                {mainHouseLoading ? 'Updating…' : 'Refresh'}
                            </button>
                        </div>

                        <div className="admin-house-live__wallet">
                            <div>
                                <span>On-chain main house</span>
                                <strong>{mainHouseLive?.wallet?.balanceUsd == null ? '—' : formatUsd(mainHouseLive.wallet.balanceUsd)}</strong>
                                <small>{mainHouseLive?.wallet?.balanceSol == null
                                    ? (mainHouseLive ? (mainHouseLive.wallet?.error || 'Not configured') : 'Live data unavailable')
                                    : formatSol(mainHouseLive.wallet.balanceSol)}</small>
                            </div>
                            <code className="mono">{mainHouseLive?.wallet?.address || (mainHouseLive ? 'Main house wallet not configured' : 'Waiting for backend data')}</code>
                        </div>

                        <div className="admin-house-metrics">
                            <StatCard label="Players hold" value={formatUsd(mainHouseLive?.totals?.playerBalanceUsd)} sub={`${mainHouseLive?.totals?.activePlayers ?? 0} active player(s)`} />
                            <StatCard label="Food on maps" value={formatUsd(mainHouseLive?.totals?.mapFoodUsd)} sub="Spawned and collectible now" />
                            <StatCard label="Food reserve" value={formatUsd(mainHouseLive?.totals?.unspawnedFoodUsd)} sub="Funded but not spawned yet" />
                            <StatCard label="Active bots hold" value={formatUsd(mainHouseLive?.totals?.activeBotBalanceUsd)} sub={`${mainHouseLive?.totals?.activeBots ?? 0} active bot(s)`} />
                            <StatCard label="Unspawned bot budget" value={formatUsd(mainHouseLive?.totals?.unspawnedBotBudgetUsd)} sub="Available for future bots" />
                            <StatCard label="Owner accrued" value={formatUsd(mainHouseLive?.totals?.ownerAccruedUsd)} sub="Current session, before reset sweep" />
                        </div>

                        <Panel title="Balance by room" sub={`Currently tracked in active worlds: ${formatUsd(mainHouseLive?.totals?.currentTrackedUsd)}. Cashout fields are session history and are not added twice.`}>
                            <DataTable
                                columns={[
                                    { key: 'room', label: 'Room', render: room => <div className="admin-reward-progress-cell"><strong>{room.label}</strong><small>{room.players.length} players · {room.activeBotCount} bots</small></div> },
                                    { key: 'players', label: 'Players', render: room => formatUsd(room.playerBalanceUsd) },
                                    { key: 'mapFood', label: 'Food on map', render: room => formatUsd(room.mapFoodUsd) },
                                    { key: 'reserve', label: 'Unspawned', render: room => <div className="admin-reward-progress-cell"><strong>{formatUsd(room.unspawnedFoodUsd)}</strong><small>{formatUsd(room.unspawnedBotBudgetUsd)} bot budget</small></div> },
                                    { key: 'bots', label: 'Active bots', render: room => formatUsd(room.activeBotBalanceUsd) },
                                    { key: 'owner', label: 'Owner', render: room => formatUsd(room.ownerAccruedUsd) },
                                    { key: 'cashouts', label: 'Session cashouts', render: room => <div className="admin-reward-progress-cell"><strong>{formatUsd(room.playerCashoutsUsd)} players</strong><small>{formatUsd(room.botCashoutsUsd)} from {room.botCashoutCount} bot cashout(s)</small></div> },
                                ]}
                                rows={mainHouseLive?.rooms || []}
                                loading={mainHouseLoading && !mainHouseLive}
                                emptyMessage="No paid rooms are active"
                            />
                        </Panel>

                        <Panel title="Who owns the live player balance" sub="Every real-money player balance currently held inside a paid game.">
                            <DataTable
                                columns={[
                                    { key: 'player', label: 'Player', render: row => <strong>{row.username}</strong> },
                                    { key: 'game', label: 'Game', render: row => row.mode },
                                    { key: 'room', label: 'Room', render: row => row.roomLabel },
                                    { key: 'balance', label: 'Balance', render: row => <strong className="mono">{formatUsd(row.balanceUsd)}</strong> },
                                    { key: 'status', label: 'Status', render: row => row.cashingOut ? <span className="admin-reward-processing">Cashing out</span> : row.disconnected ? 'Disconnected' : 'Playing' },
                                ]}
                                rows={(mainHouseLive?.rooms || []).flatMap(room => room.players.map(player => ({ ...player, id: `${room.id}:${player.id}`, roomLabel: room.label })))}
                                loading={mainHouseLoading && !mainHouseLive}
                                emptyMessage="No real-money players currently in game"
                            />
                        </Panel>

                        <div className="admin-house-session-note">
                            <strong>Session totals</strong>
                            <span>Players cashed out {formatUsd(mainHouseLive?.totals?.playerCashoutsUsd)} · bots cashed out {formatUsd(mainHouseLive?.totals?.botCashoutsUsd)} across {mainHouseLive?.totals?.botCashoutCount ?? 0} completed bot cashouts.</span>
                        </div>
                    </div>
                    </AdminWalletsPanel>
                )}

                {tab === 'rewards' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div className="admin-reward-summary">
                            <StatCard
                                label="Reward wallet"
                                value={formatUsd(rewardWalletBalanceUsd)}
                                sub={wallets?.rewardWallet?.balanceSol != null ? formatSol(wallets.rewardWallet.balanceSol) : 'On-chain balance'}
                            />
                            <StatCard
                                label="Protected liabilities"
                                value={formatUsd(rewardWalletLiabilityUsd)}
                                sub={`${formatUsd(rewardTotals.affiliateUsd)} affiliate · ${formatUsd(rewardTotals.playerRewardWalletLiabilityUsd)} player rewards`}
                            />
                            <StatCard
                                label="Pending from house"
                                value={formatUsd(pendingHouseRewardUsd)}
                                sub="Still in the house wallet; transferred at the next settlement"
                            />
                            <StatCard
                                label={rewardWalletCoverageUsd >= 0 ? 'Wallet coverage' : 'Wallet shortfall'}
                                value={formatUsd(Math.abs(rewardWalletCoverageUsd))}
                                sub={rewardWalletCoverageUsd >= 0 ? 'Wallet plus pending reserve after player liabilities' : 'Still required after pending house reserve'}
                            />
                            <StatCard
                                label="Tournament rewards"
                                value={formatUsd(rewardTotals.tournamentLiabilityUsd)}
                                sub="Separate from the main reward wallet"
                            />
                        </div>

                        <Panel title="Arenifi Credits" sub="Reward conversions and settlement history">
                            <RewardCreditAdmin />
                        </Panel>
                        <Panel title="Add funds manually" sub="Send SOL directly to the Reward Wallet. This does not change any reward or affiliate balances; it only covers the wallet on-chain.">
                            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                                <code className="mono" style={{ overflowWrap: 'anywhere', color: 'var(--text-h)' }}>
                                    {wallets?.rewardWallet?.address || 'Reward Wallet is not configured'}
                                </code>
                                <button type="button" className="btn btn-primary" disabled={!wallets?.rewardWallet?.address} onClick={copyRewardWalletAddress}>
                                    Copy deposit address
                                </button>
                                <button type="button" className="btn btn-ghost" onClick={() => loadData()} disabled={actionLoading}>
                                    Refresh balance
                                </button>
                            </div>
                        </Panel>

                        <Panel title="What the reward wallet owes" sub="Protected player and affiliate liabilities. Only the remainder can be withdrawn as owner surplus.">
                            <div className="admin-reward-breakdown">
                                <div><span>Starter reserve</span><strong>{formatUsd(rewardTotals.starterUsd)}</strong><small>Only the funded or unlocked part</small></div>
                                <div><span>Unfunded potential</span><strong>{formatUsd(rewardTotals.starterUnfundedUsd)}</strong><small>Not currently owed by the reward wallet</small></div>
                                <div><span>Permanent available</span><strong>{formatUsd(rewardTotals.permanentUsd)}</strong><small>Completed $50 cashout-volume cycles</small></div>
                                <div><span>Permanent progress</span><strong>{formatUsd(rewardTotals.permanentProgressUsd)}</strong><small>Earned reserve in incomplete cycles</small></div>
                                <div><span>Retained cashouts</span><strong>{formatUsd(rewardTotals.retainedUsd)}</strong><small>Could not be sent below Solana rent minimum</small></div>
                                <div><span>Active claims</span><strong>{formatUsd(rewardTotals.reservedUsd)}</strong><small>Locked while a payout settles</small></div>
                                <div><span>Affiliate commissions</span><strong>{formatUsd(rewardTotals.affiliateUsd)}</strong><small>Pending, available and active affiliate payouts</small></div>
                            </div>
                        </Panel>

                        <Panel title={`Who is owed rewards (${filteredRewardOwners.length})`} sub="One compact list for every player reward, challenge and balance. Click a user for full details.">
                            <AdminFilterBar right={
                                <button type="button" className="btn btn-ghost" onClick={() => fetchRewardOwnership().catch(err => setError(err.message))} disabled={rewardBusy}>
                                    {rewardOwnershipLoading ? 'Updating…' : 'Refresh'}
                                </button>
                            }>
                                <label className="admin-filter-field">
                                    <span className="admin-filter-label">Find user</span>
                                    <input className="admin-filter-input" value={rewardOwnerSearch} onChange={event => {
                                        setRewardOwnerSearch(event.target.value);
                                        setRewardLimit(50);
                                        setSelectedRewardIds(new Set());
                                    }} placeholder="Username or email" />
                                </label>
                                <button type="button" className="btn btn-ghost" disabled={rewardBusy || !selectableRewards.length}
                                    onClick={() => setSelectedRewardIds(new Set(selectableRewards.slice(0, 50).map(owner => owner.id)))}>
                                    Select {selectableRewards.length > 50 ? 'first 50' : 'eligible shown (' + selectableRewards.length + ')'}
                                </button>
                                <button type="button" className="btn btn-danger" disabled={rewardBusy || !selectedRewards.length}
                                    onClick={() => resetUnfinishedRewards(selectedRewards)}>
                                    Reset unfinished ({selectedRewards.length})
                                </button>
                                {selectedRewards.length > 0 && (
                                    <button type="button" className="btn btn-ghost" disabled={rewardBusy} onClick={() => setSelectedRewardIds(new Set())}>Clear selection</button>
                                )}
                            </AdminFilterBar>
                            {rewardResetReport && (
                                <div role="status" style={{ padding: '12px 0' }}>
                                    {rewardResetReport.message}
                                    {rewardResetReport.skipped?.map(item => <div key={item.id}>Skipped {item.username}: {item.reason}</div>)}
                                </div>
                            )}
                            <div className="admin-reward-scroll-region">
                            <DataTable
                                columns={[
                                    { key: 'select', label: 'Select', render: owner => (
                                        <input type="checkbox" aria-label={'Select ' + owner.username}
                                            title={owner.resetBlocked || 'Select for reset'}
                                            disabled={rewardBusy || owner.resetBlocked !== null || (selectedRewards.length >= 50 && !selectedRewardIds.has(owner.id))}
                                            checked={selectedRewardIds.has(owner.id)}
                                            onChange={() => setSelectedRewardIds(previous => {
                                                const next = new Set(previous);
                                                if (next.has(owner.id)) next.delete(owner.id);
                                                else if (next.size < 50) next.add(owner.id);
                                                return next;
                                            })} />
                                    )},
                                    { key: 'user', label: 'User', render: owner => (
                                        <div className="admin-reward-owner-user">
                                            <button type="button" className="admin-link-btn" onClick={() => setSelectedUserId(String(owner.id))}>{owner.username}</button>
                                            <small>{owner.email || 'No email'}{owner.isOwnerAccount ? ' · Your account' : ''}</small>
                                        </div>
                                    )},
                                    { key: 'owed', label: 'Currently owed', render: owner => (
                                        <div className="admin-reward-progress-cell">
                                            <strong className="mono">{formatUsd(owner.rewardWalletUsd)}</strong>
                                            <div className="admin-reward-reasons">
                                                {owner.reasons?.length
                                                    ? owner.reasons.map(reason => <span key={reason.key}>{reason.label} <strong>{formatUsd(reason.amountUsd)}</strong></span>)
                                                    : <small>No current balance</small>}
                                            </div>
                                        </div>
                                    )},
                                    { key: 'progress', label: 'Progress & status', render: owner => (
                                        <div className="admin-reward-progress-cell">
                                            <strong>Starter: {owner.starterChallenge.status.replace('-', ' ')}</strong>
                                            <small>$5 {owner.starterChallenge.fiveDollarGames}/{owner.starterChallenge.fiveDollarRequired} · $10 {owner.starterChallenge.tenDollarGames}/{owner.starterChallenge.tenDollarRequired}</small>
                                            <small>Permanent {formatUsd(owner.breakdown.permanentProgressVolumeUsd)} / {formatUsd(owner.breakdown.permanentCycleVolumeUsd)} · {owner.breakdown.permanentCyclesCompleted} cycles</small>
                                            <div className="admin-reward-inline-status">
                                                {owner.freeTicket.available && <span>Free ticket</span>}
                                                {owner.rewardsDisabled && <span className="admin-reward-blocked">Rewards blocked</span>}
                                                {(owner.claimInProgress || owner.tournamentClaimInProgress) && <span className="admin-reward-processing">Claim processing</span>}
                                            </div>
                                        </div>
                                    )},
                                    { key: 'actions', label: 'Actions', render: owner => {
                                        return (
                                            <button
                                                type="button"
                                                className="btn btn-danger"
                                                disabled={rewardBusy || owner.resetBlocked !== null}
                                                title={owner.resetBlocked || 'Forfeit only unfinished reward progress'}
                                                onClick={() => resetUnfinishedRewards([owner])}
                                                style={{ padding: '8px 10px', fontSize: '0.7rem', whiteSpace: 'nowrap' }}
                                            >
                                                Reset unfinished
                                            </button>
                                        );
                                    } },
                                ]}
                                rows={visibleRewardOwners}
                                loading={rewardOwnershipLoading && !rewardOwnership}
                                emptyMessage="No users currently have reward ownership or challenge progress"
                            />
                            </div>
                            {filteredRewardOwners.length > rewardLimit && (
                                <div className="admin-reward-list-footer">
                                    <span>Showing {visibleRewardOwners.length} of {filteredRewardOwners.length}</span>
                                    <button type="button" className="btn btn-ghost" onClick={() => setRewardLimit(value => value + 50)}>
                                        Show more
                                    </button>
                                </div>
                            )}
                        </Panel>
                        {rewardHistoryError && <div role="alert">Could not refresh reward history: {rewardHistoryError}</div>}

                        <Panel title="Reward wallet movement" sub="Latest recorded money entering or leaving the reward wallet. Reserved amounts are shown separately and have not moved on-chain yet.">
                            <div className="admin-reward-scroll-region">
                            <DataTable
                                columns={[
                                    { key: 'createdAt', label: 'When', render: row => <span title={formatDate(row.createdAt)}>{formatRelativeTime(row.createdAt)}</span> },
                                    { key: 'title', label: 'Movement', render: row => <div className="admin-reward-activity-title"><strong>{row.title}</strong><small>{row.details}</small></div> },
                                    { key: 'direction', label: 'Type', render: row => <span className={`admin-wallet-flow is-${row.direction}`}>{row.direction === 'in' ? 'Received' : row.direction === 'out' ? 'Paid out' : 'Reserved'}</span> },
                                    { key: 'amountUsd', label: 'Amount', render: row => (
                                        <div className="admin-reward-flow-amount">
                                            <strong className="mono" style={{ color: row.direction === 'out' ? 'var(--red)' : row.direction === 'in' ? 'var(--green)' : 'var(--text-h)' }}>
                                                {row.amountUsd ? `${row.direction === 'out' ? '-' : row.amountUsd > 0 ? '+' : ''}${formatUsd(Math.abs(row.amountUsd))}` : '—'}
                                            </strong>
                                            {row.solAmount != null && <small>{formatSol(row.solAmount)}</small>}
                                        </div>
                                    )},
                                    { key: 'status', label: 'Status', render: row => <strong className={`admin-claim-status is-${row.status}`}>{row.status}</strong> },
                                ]}
                                rows={recentWalletActivity}
                                loading={!rewardHistory && !rewardHistoryError}
                                emptyMessage="No recorded reward-wallet movement yet"
                            />
                            </div>
                        </Panel>

                        <Panel title="Recent reward claims" sub="Latest player claims with the exact reward sources, settlement status and transaction reference.">
                            <div className="admin-reward-scroll-region">
                            <DataTable
                                columns={[
                                    { key: 'createdAt', label: 'When', render: claim => <span title={formatDate(claim.createdAt)}>{formatRelativeTime(claim.createdAt)}</span> },
                                    { key: 'user', label: 'User', render: claim => claim.userId ? <button type="button" className="admin-link-btn" onClick={() => setSelectedUserId(String(claim.userId))}>{claim.username}</button> : claim.username },
                                    { key: 'amount', label: 'Claim', render: claim => <div className="admin-reward-progress-cell"><strong className="mono">{formatUsd(claim.amountUsd)}</strong><small>Starter {formatUsd(claim.sponsoredAmountUsd)} · permanent {formatUsd(claim.permanentAmountUsd)} · retained {formatUsd(claim.retainedAmountUsd)}</small></div> },
                                    { key: 'status', label: 'Status', render: claim => <div className="admin-reward-progress-cell"><strong className={`admin-claim-status is-${claim.status}`}>{claim.status}</strong>{claim.error && <small className="admin-claim-error">{claim.error}</small>}</div> },
                                    { key: 'signature', label: 'Transaction', render: claim => claim.signature ? <span className="mono" title={claim.signature}>{truncateAddr(claim.signature)}</span> : <span style={{ color: 'var(--text-3)' }}>Not broadcast</span> },
                                ]}
                                rows={recentRewardClaims}
                                loading={!rewardHistory && !rewardHistoryError}
                                emptyMessage="No reward claims yet"
                            />
                            </div>
                        </Panel>

                        <details className="admin-reward-secondary">
                            <summary>Other reward events <span>{rewardHistory?.activity?.length || 0}</span></summary>
                            <DataTable
                                columns={[
                                    { key: 'createdAt', label: 'When', render: row => <span title={formatDate(row.createdAt)}>{formatRelativeTime(row.createdAt)}</span> },
                                    { key: 'user', label: 'User', render: row => row.userId ? <button type="button" className="admin-link-btn" onClick={() => setSelectedUserId(String(row.userId))}>{row.username}</button> : row.username },
                                    { key: 'title', label: 'What happened', render: row => <div className="admin-reward-activity-title"><strong>{row.title}</strong><small>{row.details}</small></div> },
                                    { key: 'amountUsd', label: 'Amount', render: row => <strong className="mono">{row.amountUsd ? formatUsd(Math.abs(row.amountUsd)) : '—'}</strong> },
                                ]}
                                rows={recentRewardActivity}
                                loading={!rewardHistory && !rewardHistoryError}
                                emptyMessage="No other reward activity"
                            />
                        </details>

                    </div>
                )}
                {tab === 'operations' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
                            <StatCard
                                label="Time Until Arena Reset"
                                value={serverStatus?.isResetting ? 'Resetting…' : formatCountdown(serverStatus?.msUntilReset)}
                                sub={serverStatus ? `Elapsed: ${formatCountdown(serverStatus.msElapsed)} / ${formatCountdown(serverStatus.arenaDurationMs)}` : 'Loading…'}
                            />
                            <StatCard
                                label="Arena Cycle Length"
                                value={formatDuration(serverStatus?.arenaDurationMs)}
                                sub={serverStatus?.devFreePlay ? 'DEV_FREE_PLAY on' : 'Production mode'}
                            />
                            <StatCard
                                label="Active BR Matches"
                                value={serverStatus?.battleRoyale?.activeMatchCount ?? '—'}
                                sub={`${serverStatus?.battleRoyale?.queuedPlayers ?? 0} players in BR queue · unaffected by arena reset`}
                            />
                            <StatCard
                                label="Arena Status"
                                value={serverStatus?.newGameJoinsLocked ? 'Draining' : serverStatus?.isResetting ? 'Resetting' : 'Live'}
                                sub={serverStatus?.newGameJoinsLocked ? 'New entries locked · existing players stay live' : serverStatus?.brUntouchedOnArenaReset ? 'BR wallets never swept on arena reset' : ''}
                            />
                        </div>

                        <Panel
                            title="Arena reset timer"
                            sub={serverStatus ? `Started ${formatDate(serverStatus.arenaStartedAt)} · Resets ${formatDate(serverStatus.arenaResetAt)}` : ''}
                        >
                            <div style={{ padding: '20px' }}>
                                <div style={{
                                    height: '8px',
                                    borderRadius: 'var(--r-full)',
                                    background: 'rgba(255,255,255,0.06)',
                                    overflow: 'hidden',
                                    marginBottom: '12px',
                                }}>
                                    <div style={{
                                        height: '100%',
                                        width: serverStatus?.arenaDurationMs
                                            ? `${Math.min(100, ((serverStatus.msElapsed || 0) / serverStatus.arenaDurationMs) * 100)}%`
                                            : '0%',
                                        background: serverStatus?.isResetting ? 'var(--yellow)' : 'var(--accent)',
                                        transition: 'width 1s linear',
                                    }} />
                                </div>
                                <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-2)' }}>
                                    Automatic reset sweeps <strong style={{ color: 'var(--text-h)' }}>main house wallet only</strong> → owner vault.
                                    BR house wallets and ongoing BR matches are on a separate system and are not touched.
                                </p>
                            </div>
                        </Panel>

                        <Panel title="Admin actions" sub="No terminal commands needed">
                            <div style={{ padding: '20px', display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                                <button
                                    type="button"
                                    className={serverStatus?.newGameJoinsLocked ? 'btn btn-primary' : 'btn btn-danger'}
                                    disabled={actionLoading}
                                    onClick={() => setNewGameJoinLock(!serverStatus?.newGameJoinsLocked)}
                                    style={{ padding: '12px 20px', fontSize: '0.82rem' }}
                                >
                                    {serverStatus?.newGameJoinsLocked ? 'Open New Game Entries' : 'Lock New Entries & Drain'}
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-primary"
                                    disabled={actionLoading || serverStatus?.isResetting}
                                    onClick={() => runAdminAction(
                                        '/api/admin/trigger-reset',
                                        'Trigger global arena reset?\n\n• All arena players will be cashed out\n• Main house wallet will be swept to owner vault\n• BR matches and BR wallets are NOT affected'
                                    )}
                                    style={{ padding: '12px 20px', fontSize: '0.82rem' }}
                                >
                                    {actionLoading ? 'Working…' : 'Trigger Arena Reset + Sweep'}
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-ghost"
                                    disabled={actionLoading || serverStatus?.isResetting}
                                    onClick={() => runAdminAction(
                                        '/api/admin/trigger-sweep',
                                        'Reset everything and sweep main house wallet now?\n\n- All arena players will be cashed out\n- Food, bots, loot and in-memory pools will be cleared\n- BR matches and BR wallets will NOT be touched'
                                    )}
                                    style={{ padding: '12px 20px', fontSize: '0.82rem' }}
                                >
                                    Full Reset + Sweep Wallet
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-ghost"
                                    disabled={actionLoading}
                                    onClick={() => runAdminAction(
                                        '/api/admin/tournaments/trigger-sweep',
                                        'Sweep Tournament Wallet to Owner Vault?\n\n- This will withdraw all accumulated SOL entry fees (retaining a minor rent exemption buffer) and send it directly to your OWNER_VAULT_ADDRESS on-chain.'
                                    )}
                                    style={{ padding: '12px 20px', fontSize: '0.82rem', borderColor: '#f97316', color: '#f97316' }}
                                >
                                    {actionLoading ? 'Working…' : 'Sweep Tournament Wallet'}
                                </button>
                            </div>
                        </Panel>

                        {serverStatus?.battleRoyale?.matches?.length > 0 && (
                            <Panel title="Active BR matches (unaffected by arena reset)" sub="These run on separate BR house wallets">
                                <DataTable
                                    columns={[
                                        { key: 'id', label: 'Match', render: r => <span className="mono" style={{ fontSize: '0.72rem' }}>{r.id?.slice(-10)}</span> },
                                        { key: 'variant', label: 'Variant' },
                                        { key: 'entryFeeUsd', label: 'Entry', render: r => formatUsd(r.entryFeeUsd) },
                                        { key: 'status', label: 'Status' },
                                        { key: 'playerCount', label: 'Players' },
                                        { key: 'prizePool', label: 'Prize pool', render: r => formatUsd(r.prizePool) },
                                    ]}
                                    rows={serverStatus.battleRoyale.matches}
                                    loading={false}
                                    emptyMessage="No active BR matches"
                                />
                            </Panel>
                        )}

                        {serverStatus?.arenaRooms?.length > 0 && (
                            <Panel title="Arena rooms (reset together)" sub="Normal Agar/Slither stake tiers">
                                <DataTable
                                    columns={[
                                        { key: 'entryFeeUsd', label: 'Tier', render: r => formatUsd(r.entryFeeUsd) },
                                        { key: 'playerCount', label: 'Players' },
                                        { key: 'foodPoolBalance', label: 'Food pool', render: r => formatUsd(r.foodPoolBalance) },
                                        { key: 'isResetting', label: 'Status', render: r => r.isResetting ? 'Resetting' : 'Live' },
                                    ]}
                                    rows={serverStatus.arenaRooms}
                                    loading={false}
                                    emptyMessage="No arena rooms"
                                />
                            </Panel>
                        )}
                    </div>
                )}

                {tab === 'operations' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
                            <StatCard
                                label="Total earned (sweeps)"
                                value={formatUsd(overview?.ownerEarningsUsd)}
                                sub={`${overview?.ownerEarningsSol?.toFixed(4) ?? '0'} SOL → owner vault`}
                            />
                            <StatCard
                                label="Owner vault (on-chain)"
                                value={wallets?.ownerVault ? formatSol(wallets.ownerVault.balanceSol) : '—'}
                                sub={wallets?.ownerVault ? formatUsd(wallets.ownerVault.balanceUsd) : 'Not configured'}
                            />
                            <StatCard
                                label="Main house wallet"
                                value={wallets?.mainHouse ? formatSol(wallets.mainHouse.balanceSol) : '—'}
                                sub={wallets?.mainHouse ? formatUsd(wallets.mainHouse.balanceUsd) : 'Not configured'}
                            />
                            <StatCard
                                label="Reward safety surplus"
                                value={formatUsd(overview?.rewardOwnerSurplusUsd)}
                                sub="Tracked separately from player rewards"
                            />
                        </div>
                        <Panel
                            title="Reward Pool Management"
                            sub="Factory reset clears all player reward balances and sweeps available funds."
                        >
                            <div style={{ padding: '20px', display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'flex-start' }}>
                                <button
                                    type="button"
                                    className="btn btn-primary"
                                    disabled={actionLoading || !(Number(overview?.rewardOwnerSurplusUsd) > 0)}
                                    onClick={sweepRewardSurplus}
                                    style={{ padding: '11px 18px', fontSize: '0.8rem' }}
                                >
                                    WITHDRAW SAFE SURPLUS
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-ghost"
                                    disabled={actionLoading}
                                    onClick={factoryResetRewardPool}
                                    style={{ padding: '11px 18px', fontSize: '0.8rem', color: 'var(--red)', borderColor: 'rgba(239,68,68,0.45)' }}
                                >
                                    FACTORY RESET REWARD POOL
                                </button>
                            </div>
                        </Panel>
                        <Panel title="On-chain wallets" sub={`Live Solana balances · SOL @ $${wallets?.solPrice?.toFixed(2) ?? '—'}`}>
                            <DataTable
                                columns={[
                                    { key: 'label', label: 'Wallet', render: r => <span style={{ fontWeight: 600, color: 'var(--text-h)' }}>{r.label}</span> },
                                    { key: 'address', label: 'Address', render: r => <span className="mono" style={{ fontSize: '0.72rem' }} title={r.address}>{truncateAddr(r.address)}</span> },
                                    { key: 'balanceSol', label: 'Balance', render: r => formatSol(r.balanceSol) },
                                    { key: 'balanceUsd', label: 'USD', render: r => formatUsd(r.balanceUsd) },
                                    { key: 'sweptOnReset', label: 'Sweep rule', render: r => typeof r.sweptOnReset === 'string' ? r.sweptOnReset : r.sweptOnReset === false ? '8% after BR match' : r.sweptOnReset ? 'On arena reset' : '—' },
                                ]}
                                rows={[
                                    ...(wallets?.mainHouse ? [wallets.mainHouse] : []),
                                    ...(wallets?.brWallets ?? []),
                                    ...(wallets?.rewardWallet ? [{ ...wallets.rewardWallet, sweptOnReset: 'Manual surplus only' }] : []),
                                    ...(wallets?.tournamentWallet ? [{ ...wallets.tournamentWallet, sweptOnReset: 'Manual tournament sweep' }] : []),
                                    ...(wallets?.ownerVault ? [wallets.ownerVault] : []),
                                ]}
                                loading={loading}
                                emptyMessage="No wallets configured"
                            />
                        </Panel>
                        <Panel title="Arena pools (in-memory)" sub="Per stake tier — resets with arena">
                            <DataTable
                                columns={[
                                    { key: 'entryFeeUsd', label: 'Tier', render: r => formatUsd(r.entryFeeUsd) },
                                    { key: 'foodPoolBalance', label: 'Food Pool', render: r => formatUsd(r.foodPoolBalance) },
                                    { key: 'aiBudgetBalance', label: 'AI Budget', render: r => formatUsd(r.aiBudgetBalance) },
                                    { key: 'ownerBalance', label: 'Owner Cut', render: r => formatUsd(r.ownerBalance) },
                                    { key: 'playersInRoom', label: 'Players' },
                                ]}
                                rows={wallets?.roomPools ?? []}
                                loading={loading}
                                emptyMessage="No active rooms"
                            />
                        </Panel>
                        <Panel title="Sweep history" sub="House/reward wallets → owner vault">
                            <DataTable
                                columns={[
                                    { key: 'solAmount', label: 'SOL', render: r => r.solAmount != null ? formatSol(r.solAmount) : '—' },
                                    { key: 'usdAmount', label: 'USD', render: r => r.usdAmount != null ? formatUsd(r.usdAmount) : '—' },
                                    { key: 'from', label: 'From', render: r => <span className="mono" style={{ fontSize: '0.72rem' }} title={r.from}>{truncateAddr(r.from)}</span> },
                                    { key: 'signature', label: 'Tx', render: r => r.signature ? (
                                        <a href={`https://solscan.io/tx/${r.signature}`} target="_blank" rel="noreferrer" className="mono" style={{ fontSize: '0.72rem', color: 'var(--accent)' }}>
                                            {truncateAddr(r.signature)}
                                        </a>
                                    ) : '—' },
                                    { key: 'createdAt', label: 'Date', render: r => formatDate(r.createdAt) },
                                ]}
                                rows={sweeps}
                                loading={loading}
                                emptyMessage="No sweeps yet"
                            />
                        </Panel>
                    </div>
                )}

                {tab === 'users' && (
                    <div className="admin-users-stack">
                    <details className="admin-spl-disclosure" open={splExpanded} onToggle={event => setSplExpanded(event.currentTarget.open)}>
                        <summary><strong>Token recovery</strong> · Scan and manage SPL balances</summary>
                    <section className="admin-spl-manager">
                        <header className="admin-spl-manager__header">
                            <div>
                                <span>SPL ASSET RECOVERY</span>
                                <h2>Token balances across all accounts</h2>
                                <p>Saved balances load automatically. On-chain balances refresh in the background about once a minute while this tab is open.</p>
                                {splTokenScan?.refreshingAccounts > 0 && <small>{splTokenScan.refreshingAccounts} wallets updating in the background — saved balances remain visible.</small>}
                            </div>
                            <div className="admin-spl-manager__actions">
                                <button type="button" className="btn btn-ghost" disabled={splTokenScanning || splTokenTransferring} onClick={() => scanAllSplTokens({ cachedOnly: true })}>Load token balances</button>
                                <button type="button" className="btn btn-ghost" disabled={splTokenScanning || splTokenTransferring} onClick={() => scanAllSplTokens({ force: true, cachedOnly: false })}>Rescan all accounts</button>
                            </div>
                        </header>

                        {splTokenScanning && (
                            <div className="admin-spl-progress" aria-live="polite">
                                <i><span style={{ width: `${Math.min(100, (splScanProgress.done / Math.max(1, splScanProgress.total || 1)) * 100)}%` }} /></i>
                                <span>{splScanProgress.force ? 'Rescanning on-chain' : 'Loading balances'} · {splScanProgress.done} / {splScanProgress.total ?? '…'} accounts</span>
                            </div>
                        )}

                        {splTokenScan && (
                            <>
                                <div className="admin-spl-manager__toolbar">
                                    <div className="admin-overview-segmented" role="group" aria-label="SPL transfer fee payer">
                                        <button type="button" disabled={splTokenTransferring} className={splFeeMode === 'source' ? 'is-active' : ''} onClick={() => setSplFeeMode('source')}>Source pays fees</button>
                                        <button type="button" disabled={splTokenTransferring || !splTokenScan.feeSponsor?.configured} className={splFeeMode === 'admin_sponsor' ? 'is-active' : ''} onClick={() => setSplFeeMode('admin_sponsor')}>Admin fee wallet</button>
                                    </div>
                                    {splTokenScan.feeSponsor?.configured ? (
                                        <span className="text-muted" style={{ fontSize: 12, overflowWrap: 'anywhere' }}>Fee wallet: {splTokenScan.feeSponsor.address} · {formatSol(splTokenScan.feeSponsor.balanceSol || 0)}</span>
                                    ) : <span className="text-muted" style={{ fontSize: 12 }}>To pay fees centrally, configure SPL_FEE_SPONSOR_SECRET on the backend, then scan again.</span>}
                                    {splFeeMode === 'admin_sponsor' && <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                                        Max fees + rent (SOL)
                                        <input type="number" min="0.000001" max={splTokenScan.feeSponsor?.maxFeeSol || 0.25} step="0.001" value={splMaxFeeSol} disabled={splTokenTransferring} onChange={event => setSplMaxFeeSol(event.target.value)} style={{ width: 100 }} />
                                    </label>}
                                </div>
                                <div className="admin-spl-manager__toolbar">
                                    <div className="admin-overview-segmented" role="group" aria-label="SPL token destination">
                                        <button type="button" className={splTokenDestinationMode === 'owner_vault' ? 'is-active' : ''} disabled={!splTokenScan.ownerVaultAddress} onClick={() => setSplTokenDestinationMode('owner_vault')}>Owner Vault</button>
                                        <button type="button" className={splTokenDestinationMode === 'user_wallet' ? 'is-active' : ''} onClick={() => setSplTokenDestinationMode('user_wallet')}>User wallets</button>
                                    </div>
                                    <div className="admin-spl-manager__summary">
                                        <span><strong>{splTokenPositions.length}</strong> balances</span>
                                        <span><strong>{new Set(splTokenPositions.map(position => position.account.userId)).size}</strong> accounts</span>
                                        {splScanErrorCount > 0 && <span className="is-warning"><strong>{splScanErrorCount}</strong> scan errors</span>}
                                    </div>
                                    <div className="admin-spl-manager__actions">
                                        <button type="button" className="btn btn-ghost" disabled={!splTransferablePositions.length || splTokenTransferring} onClick={() => setSplTokenSelection(new Set(splTransferablePositions.map(position => position.key)))}>Select transferable</button>
                                        <button type="button" className="btn btn-ghost" disabled={!splTokenSelection.size || splTokenTransferring} onClick={() => setSplTokenSelection(new Set())}>Clear</button>
                                        <button type="button" className="btn btn-primary" disabled={!splSelectedTransferableCount || splTokenScanning || splTokenTransferring} onClick={transferSelectedSplTokens}>
                                            {splTokenTransferring ? 'Transferring…' : `Transfer ${splSelectedTransferableCount} balance${splSelectedTransferableCount === 1 ? '' : 's'}`}
                                        </button>
                                    </div>
                                </div>

                                {splTokenPositions.length > 0 ? (
                                    <div className="admin-spl-table-wrap">
                                        <table className="admin-spl-table">
                                            <thead><tr><th /><th>Account</th><th>Token balance</th><th>Mint / program</th><th>Destination</th><th>Status</th></tr></thead>
                                            <tbody>
                                                {splTokenPositions.map(position => {
                                                    const canTransfer = position.account.hasSigningKey
                                                        && (splTokenDestinationMode === 'owner_vault'
                                                            ? !!splTokenScan.ownerVaultAddress
                                                            : !!position.account.walletAddress);
                                                    const destination = splTokenDestinationMode === 'owner_vault'
                                                        ? splTokenScan.ownerVaultAddress
                                                        : position.account.walletAddress;
                                                    return (
                                                        <tr key={position.key} className={!canTransfer ? 'is-disabled' : ''}>
                                                            <td><input type="checkbox" disabled={!canTransfer || splTokenTransferring} checked={splTokenSelection.has(position.key) && canTransfer} onChange={() => setSplTokenSelection(current => {
                                                                const next = new Set(current);
                                                                if (next.has(position.key)) next.delete(position.key); else next.add(position.key);
                                                                return next;
                                                            })} /></td>
                                                            <td><strong>{position.account.username}</strong><small className="mono">{truncateAddr(position.account.depositAddress)}</small></td>
                                                            <td><strong>{position.tokenBalance.amount} {position.tokenBalance.symbol || 'tokens'}</strong><small>{position.tokenBalance.tokenAccountCount} token account{position.tokenBalance.tokenAccountCount === 1 ? '' : 's'}</small></td>
                                                            <td><span className="mono">{truncateAddr(position.tokenBalance.mint)}</span><small>{position.tokenBalance.programId === 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb' ? 'Token-2022' : 'SPL Token'}</small></td>
                                                            <td><span className="mono">{destination ? truncateAddr(destination) : 'Missing wallet'}</span><small>{splTokenDestinationMode === 'owner_vault' ? 'Owner Vault' : 'Connected user wallet'}</small></td>
                                                            <td>{!position.account.hasSigningKey ? <span className="admin-spl-status is-error">No signing key</span> : !destination ? <span className="admin-spl-status is-warning">No user wallet</span> : <span className="admin-spl-status is-ready">Ready</span>}</td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : !splTokenScanning && <div className="admin-spl-empty">No SPL token balances were found.</div>}

                                {splScanErrorCount > 0 && (
                                    <details className="admin-spl-errors">
                                        <summary>{splScanErrorCount} wallet scan error{splScanErrorCount === 1 ? '' : 's'}</summary>
                                        {(splTokenScan.accounts || []).filter(account => account.error).map(account => <p key={account.userId}><strong>{account.username}</strong> · {account.error}</p>)}
                                    </details>
                                )}
                            </>
                        )}
                    </section>
                    </details>
                    <Panel
                        title={`${userMeta.total} registered accounts`}
                        sub="25 accounts per page · search and filters run on the server for faster loading."
                    >
                        <AdminFilterBar right={
                            <>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>{selectedUserIds.size} selected</span>
                                <button
                                    type="button"
                                    className="btn btn-ghost"
                                    style={{ padding: '6px 12px', fontSize: '0.72rem' }}
                                    disabled={actionLoading || !filteredUsers.some(account => account.isOwnerAccount && Number(account.balanceSol) > 0)}
                                    onClick={() => setSelectedUserIds(new Set(
                                        filteredUsers
                                            .filter(account => account.isOwnerAccount && Number(account.balanceSol) > 0)
                                            .map(account => String(account.id)),
                                    ))}
                                >
                                    Select funded accounts
                                </button>
                                <button type="button" className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '0.72rem' }} disabled={actionLoading || selectedUserIds.size === 0} onClick={() => setSelectedOwnerStatus(true)}>Add to your accounts</button>
                                <button type="button" className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: '0.72rem' }} disabled={actionLoading || selectedUserIds.size === 0} onClick={() => setSelectedOwnerStatus(false)}>Remove ownership</button>
                                <button
                                    type="button"
                                    className="btn btn-danger"
                                    style={{ padding: '6px 12px', fontSize: '0.72rem' }}
                                    disabled={actionLoading || selectedOwnerUsers.length === 0 || selectedUsersIncludePlayerAccount}
                                    title={selectedUsersIncludePlayerAccount ? 'All selected accounts must be marked as Your account' : 'Withdraw each selected owner account’s full balance to one wallet'}
                                    onClick={bulkWithdrawOwnerBalances}
                                >
                                    {actionLoading ? 'Processing…' : `Withdraw full balances${selectedOwnerUsers.length ? ` · ${formatUsd(selectedOwnerBalanceUsd)}` : ''}`}
                                </button>
                                <button type="button" className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: '0.72rem' }} disabled={actionLoading || selectedUserIds.size === 0} onClick={bulkExcludeUsers}>Exclude</button>
                                <button type="button" className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: '0.72rem' }} disabled={actionLoading || selectedUserIds.size === 0} onClick={bulkRestoreUsers}>Restore</button>
                            </>
                        }>
                            <FilterSelect label="Sort" value={userSort} onChange={e => {
                                const nextSort = e.target.value;
                                setUserSort(nextSort);
                                setUserPage(1);
                                fetchUsers(showExcludedUsers, nextSort, false, 1).catch(err => setError(err.message));
                            }} options={USER_SORT_OPTIONS} />
                            <FilterSelect label="Account" value={userAccountType} onChange={e => {
                                const nextType = e.target.value;
                                setUserAccountType(nextType);
                                setUserPage(1);
                                fetchUsers(showExcludedUsers, userSort, false, 1, userSearch, nextType).catch(err => setError(err.message));
                            }} options={[
                                { value: 'all', label: 'All accounts' },
                                { value: 'player', label: 'Players' },
                                { value: 'owner', label: 'Your accounts' },
                            ]} />
                            <label className="admin-filter-field">
                                <span className="admin-filter-label">Search</span>
                                <input className="admin-filter-input" type="text" placeholder="Username, email or wallet…" value={userSearch} onChange={e => setUserSearch(e.target.value)} />
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--text-2)', cursor: 'pointer', alignSelf: 'flex-end', paddingBottom: '2px' }}>
                                <input type="checkbox" checked={showExcludedUsers} onChange={e => {
                                    setShowExcludedUsers(e.target.checked);
                                    setUserPage(1);
                                    fetchUsers(e.target.checked, userSort, false, 1).catch(err => setError(err.message));
                                }} />
                                Show excluded
                            </label>
                        </AdminFilterBar>
                        {loading ? (
                            <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-2)' }}>
                                <span className="spinner" style={{ marginRight: '8px' }} />
                                Loading…
                            </div>
                        ) : filteredUsers.length === 0 ? (
                            <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-2)' }}>No users match your search</div>
                        ) : (
                            <>
                            <ul className="admin-user-mobile" aria-label="Accounts">
                                {filteredUsers.map(u => {
                                    const id = String(u.id);
                                    return <li key={id}>
                                        <input aria-label={`Select ${u.username}`} type="checkbox" checked={selectedUserIds.has(id)} onChange={() => toggleUserSelection(id)} />
                                        <div className="admin-user-mobile__account">
                                            <button type="button" className="admin-link-btn" onClick={() => setSelectedUserId(id)}>{u.username}</button>
                                            <UserActivityBadge status={u.activityStatus} />
                                            {u.currentDevice ? <AdminDevice device={u.currentDevice} /> : <small>Last active {formatRelativeTime(u.lastActiveAt)}</small>}
                                        </div>
                                        <div className="admin-user-mobile__detail"><strong>{formatUsd(u.balanceUsd)}</strong>
                                            <small>{u.depositCount || 0} deposits</small>{u.isOwnerAccount && <small>Your account</small>}</div>
                                    </li>;
                                })}
                            </ul>
                            <div className="admin-user-desktop" style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                    <thead>
                                        <tr style={{ borderBottom: '1px solid var(--border)' }}>
                                            <th style={{ padding: '12px 16px', width: 40 }}>
                                                <input
                                                    type="checkbox"
                                                    checked={filteredUsers.length > 0 && selectedUserIds.size === filteredUsers.length}
                                                    onChange={() => {
                                                        if (selectedUserIds.size === filteredUsers.length) setSelectedUserIds(new Set());
                                                        else setSelectedUserIds(new Set(filteredUsers.map(u => String(u.id))));
                                                    }}
                                                />
                                            </th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Username</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Activity</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Last active</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Current location</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Joined</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Balance</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Rewards</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Playtime</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Deposited</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Account</th>                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredUsers.map(u => {
                                            const id = String(u.id);
                                            const isExcluded = u.excludedFromReports;
                                            return (
                                                <tr
                                                    key={id}
                                                    className="admin-user-row"
                                                    style={{
                                                        borderBottom: '1px solid var(--border)',
                                                        opacity: isExcluded ? 0.55 : 1,
                                                        background: isExcluded ? 'rgba(148,163,184,0.06)' : 'transparent',
                                                        cursor: 'pointer',
                                                    }}
                                                    onClick={() => setSelectedUserId(id)}
                                                >
                                                    <td style={{ padding: '12px 16px' }} onClick={e => e.stopPropagation()}>
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedUserIds.has(id)}
                                                            onChange={() => toggleUserSelection(id)}
                                                        />
                                                    </td>
                                                    <td style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--text-h)' }}>
                                                        <button type="button" className="admin-link-btn" onClick={event => { event.stopPropagation(); setSelectedUserId(id); }}>{u.username}</button>
                                                        {u.email ? (
                                                            <div style={{ marginTop: '3px', color: 'var(--text-3)', fontSize: '0.68rem', fontWeight: 400 }}>
                                                                {u.email}
                                                                <span
                                                                    title={u.emailVerifiedAt ? `Verified ${formatDate(u.emailVerifiedAt)}` : 'Email has not been verified'}
                                                                    style={{
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        gap: 3,
                                                                        marginLeft: 7,
                                                                        color: u.emailVerified ? '#4ade80' : '#f59e0b',
                                                                        fontWeight: 700,
                                                                    }}
                                                                >
                                                                    {u.emailVerified ? '✓ Verified' : '○ Unverified'}
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <div style={{ marginTop: '3px', color: '#94a3b8', fontSize: '0.68rem', fontWeight: 600 }}>— No email</div>
                                                        )}
                                                    </td>
                                                    <td style={{ padding: '12px 16px' }}><UserActivityBadge status={u.activityStatus} /></td>
                                                    <td style={{ padding: '12px 16px', color: 'var(--text-2)', whiteSpace: 'nowrap' }} title={formatDate(u.lastActiveAt)}>
                                                        {formatRelativeTime(u.lastActiveAt)}
                                                    </td>
                                                    <td style={{ padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.76rem' }}>
                                                        {u.activityStatus === 'playing' ? (
                                                            <>
                                                                <strong style={{ color: 'var(--text-h)', textTransform: 'capitalize' }}>{u.currentGamemode || 'Game'}</strong>
                                                                {u.currentEntryFeeUsd != null && <div style={{ marginTop: 2, color: 'var(--text-3)', fontSize: '0.66rem' }}>{formatUsd(u.currentEntryFeeUsd)} room</div>}
                                                            </>
                                                        ) : u.activityStatus === 'active' ? (
                                                            <span className="mono" style={{ fontSize: '0.68rem' }}>{u.currentPage || 'Website'}</span>
                                                        ) : '—'}
                                                        {u.currentDevice && <AdminDevice device={u.currentDevice} />}
                                                    </td>
                                                    <td style={{ padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.78rem' }}>{u.createdAt ? formatDate(u.createdAt) : '—'}</td>
                                                    <td style={{ padding: '12px 16px' }}>{formatUsd(u.balanceUsd)}<div style={{ color: 'var(--text-3)', fontSize: '0.68rem' }}>{formatSol(u.balanceSol)}</div></td>
                                                    <td style={{ padding: '12px 16px' }}>{formatUsd(u.totalRewardsBalance)}{u.rewardsDisabled && <div style={{ color: '#ef4444', fontSize: '0.68rem' }}>Blocked</div>}</td>
                                                    <td style={{ padding: '12px 16px' }}>{formatDuration(u.playtime)}</td>
                                                    <td style={{ padding: '12px 16px' }}>{formatUsd(u.totalDepositedUsd)}<div style={{ color: 'var(--text-3)', fontSize: '0.68rem' }}>{u.depositCount} deposits</div></td>
                                                    <td style={{ padding: '12px 16px' }}>                                                        {isExcluded ? <OutcomeBadge outcome="excluded" /> : u.isOwnerAccount ? (
                                                            <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 'var(--r-full)', background: 'rgba(139,92,246,0.16)', color: '#a78bfa', fontSize: '0.72rem', fontWeight: 700 }}>Your account</span>
                                                        ) : 'Active'}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            </>
                        )}
                        <AdminPager
                            page={userMeta.page}
                            totalPages={userMeta.totalPages}
                            total={userMeta.total}
                            pageSize={userMeta.limit}
                            onChange={nextPage => {
                                setUserPage(nextPage);
                                setSelectedUserIds(new Set());
                                fetchUsers(showExcludedUsers, userSort, false, nextPage).catch(err => setError(err.message));
                            }}
                        />
                    </Panel>
                    </div>
                )}

                {tab === 'activity' && (
                    <Panel
                        title={`${transactions.length} transactions`}
                        sub="Filter by category, user, or search · auto-refreshes every 5s on this tab"
                    >
                        <AdminFilterBar right={
                            <>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>{selectedTxIds.size} selected</span>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: 'var(--text-2)', cursor: 'pointer' }}>
                                    <input type="checkbox" checked={showExcluded} onChange={e => { setShowExcluded(e.target.checked); fetchTransactions(txFilter, e.target.checked); }} />
                                    Show excluded
                                </label>
                                <button type="button" className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: '0.72rem' }} disabled={actionLoading || selectedTxIds.size === 0} onClick={bulkExcludeTx}>Exclude</button>
                                <button type="button" className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: '0.72rem' }} disabled={actionLoading || selectedTxIds.size === 0} onClick={bulkRestoreTx}>Restore</button>
                            </>
                        }>
                            <FilterSelect label="Category" value={txFilter.category} onChange={e => applyTxFilters({ category: e.target.value })} options={TX_CATEGORY_OPTIONS} />
                            <FilterSelect label="Type" value={txFilter.type} onChange={e => applyTxFilters({ type: e.target.value })} options={TX_TYPE_OPTIONS} />
                            <FilterSelect label="User" value={txFilter.userId} onChange={e => { setFilterUserId(e.target.value); applyTxFilters({ userId: e.target.value }); }} options={[{ value: '', label: 'All users' }, ...users.map(u => ({ value: String(u.id), label: u.username }))]} />
                            <label className="admin-filter-field">
                                <span className="admin-filter-label">Search user</span>
                                <input
                                    className="admin-filter-input"
                                    type="text"
                                    placeholder="Username…"
                                    value={txFilter.search}
                                    onChange={e => setTxFilter(prev => ({ ...prev, search: e.target.value }))}
                                    onKeyDown={e => { if (e.key === 'Enter') runTxSearch(); }}
                                />
                            </label>
                            <button type="button" className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: '0.72rem', alignSelf: 'flex-end' }} onClick={runTxSearch}>Apply</button>
                            {(txFilter.category || txFilter.type || txFilter.userId || txFilter.search) && (
                                <button type="button" className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: '0.72rem', alignSelf: 'flex-end' }} onClick={clearTxFilters}>Clear</button>
                            )}
                        </AdminFilterBar>
                        {transactions.length === 0 ? (
                            <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-2)' }}>No transactions match your filters</div>
                        ) : (
                            <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                    <thead>
                                        <tr style={{ borderBottom: '1px solid var(--border)' }}>
                                            <th style={{ padding: '12px 16px', width: 40 }}>
                                                <input type="checkbox" checked={visibleTransactions.length > 0 && visibleTransactions.every(tx => selectedTxIds.has(String(tx.id)))} onChange={toggleSelectAllTx} />
                                            </th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>When</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Category</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>User</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Description</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Amount</th>
                                            <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-2)', fontSize: '0.72rem' }}>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {visibleTransactions.map(tx => {
                                            const id = String(tx.id);
                                            const isExcluded = tx.excludedFromReports;
                                            const isFreePlay = tx.meta?.simulated === true;
                                            return (
                                                <tr key={id} style={{ borderBottom: '1px solid var(--border)', opacity: isExcluded && !isFreePlay ? 0.55 : 1 }}>
                                                    <td style={{ padding: '12px 16px' }}>
                                                        <input type="checkbox" checked={selectedTxIds.has(id)} onChange={() => toggleTxSelection(id)} />
                                                    </td>
                                                    <td style={{ padding: '12px 16px', color: 'var(--text)' }} title={formatDate(tx.createdAt)}>{formatRelativeTime(tx.createdAt)}</td>
                                                    <td style={{ padding: '12px 16px' }}><CategoryBadge category={tx.category} /></td>
                                                    <td style={{ padding: '12px 16px' }}>
                                                        {tx.userId ? (
                                                            <button type="button" className="admin-link-btn" onClick={() => openUserFromFeed(tx.userId)}>{tx.username}</button>
                                                        ) : tx.username}
                                                    </td>
                                                    <td style={{ padding: '12px 16px', color: 'var(--text-h)' }}>{tx.label}</td>
                                                    <td style={{ padding: '12px 16px', fontWeight: 600 }}>{formatUsd(tx.amountUsd)}</td>
                                                    <td style={{ padding: '12px 16px' }}>
                                                        {isFreePlay ? <OutcomeBadge outcome="Free play" /> : isExcluded ? <OutcomeBadge outcome="excluded" /> : tx.status}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                        <AdminPager page={safeTxPage} totalPages={txTotalPages} total={transactions.length} pageSize={TX_PAGE_SIZE} onChange={next => { setTxPage(next); setSelectedTxIds(new Set()); }} />
                    </Panel>
                )}
            </div>

            {selectedUserId && (
                <UserDetailModal
                    userId={selectedUserId}
                    fetchAdmin={fetchAdmin}
                    onClose={() => setSelectedUserId(null)}
                    onExclude={excludeUsersById}
                    onRestore={restoreUsersById}
                    onRefresh={loadData}
                    onDeleted={message => {
                        setSelectedUserId(null);
                        setActionMsg(`✅ ${message}`);
                        loadData();
                    }}
                    actionLoading={actionLoading}
                />
            )}
        </div>
    );
}
