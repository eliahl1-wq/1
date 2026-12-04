import React from 'react';
import '../styles/adminOverviewBreakdown.css';

const int = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const usd = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' });
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const colors = ['#9b87ff', '#55cad8', '#35d69f', '#f2b84b', '#e994ce', '#5ea2ff', '#ed9679', '#a8aebd'];
const numeric = value => Math.max(0, Number(value) || 0);

export default function OverviewBreakdownChart({ options, selected, onSelect, refreshing }) {
    const chart = options?.find(item => item.key === selected) || options?.[0];
    if (!chart) return <p className="admin-breakdown-empty">
        {refreshing ? 'Loading the breakdown…' : 'Breakdowns aren’t available from the current backend. The timeline still works.'}
    </p>;
    const total = chart.rows.reduce((sum, item) => sum + numeric(item.value), 0);
    const format = chart.unit === 'usd' ? usd : int;
    return (
        <div className="admin-breakdown" aria-live="polite">
            <div className="admin-breakdown__intro">
                <div><h3>{chart.title}</h3><p>{chart.description}</p></div>
                {options.length > 1 && <label>Breakdown
                    <select className="input" value={chart.key} onChange={event => onSelect(event.target.value)}>
                        {options.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
                    </select>
                </label>}
            </div>
            {chart.unavailable || !total ? <p className="admin-breakdown-empty">
                {chart.unavailable ? 'No tracking data for this period yet.' : 'No activity in this period yet.'}
            </p> : <>
                <div className="admin-breakdown__head">
                    <span><strong>{format.format(total)}</strong> {chart.unit === 'usd' ? 'total' : chart.unit}</span>
                    {chart.highlight?.total > 0 && <span>
                        <strong>{int.format(chart.highlight.value)} / {int.format(chart.highlight.total)}</strong> {chart.highlight.label} · {percent.format(chart.highlight.value / chart.highlight.total)}
                    </span>}
                    {refreshing && <span>Updating…</span>}
                </div>
                <ul className="admin-breakdown__rows" aria-label={chart.title}>
                    {chart.rows.map((item, index) => {
                        const share = numeric(item.value) / total;
                        return <li key={item.key}>
                            <div className="admin-breakdown__label">{item.label}</div>
                            <div className="admin-breakdown__value">
                                <strong>{format.format(item.value)}</strong><span>{percent.format(share)}</span>
                            </div>
                            <div className="admin-breakdown__bar" aria-hidden="true">
                                <i style={{ width: `${share * 100}%`, background: colors[index % colors.length] }} />
                            </div>
                            {(item.usd != null || item.count != null) && <small className="admin-breakdown__meta">
                                {item.usd != null ? `${usd.format(item.usd)} total` : `${int.format(item.count)} recorded`}
                            </small>}
                        </li>;
                    })}
                </ul>
            </>}
        </div>
    );
}
