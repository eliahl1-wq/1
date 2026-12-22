import React from 'react';

export function PregameStakeButton({ active = false, locked = false, children, ...props }) {
    return <button type="button" className={`lobby-tier-btn${active ? ' lobby-tier-btn--active' : ''}${locked ? ' lobby-tier-btn--locked' : ''}`}
        aria-pressed={active} {...props}>{children}</button>;
}

export default function PregameStakePicker({ demo, tiers, children }) {
    return <div className="lobby-stake-selection">
        <div className="lobby-entry-heading">
            <strong>Entry</strong>
            {demo && <label className="lobby-switch lobby-demo-checkbox">
                <input type="checkbox" checked={demo.checked} disabled={demo.disabled}
                    onChange={event => demo.onChange(event.target.checked)} />
                <span>Free Demo</span>
            </label>}
        </div>
        <div className="lobby-tier-row" role="group" aria-label="Entry options">{tiers}</div>
        {children}
    </div>;
}
