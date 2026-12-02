import React from 'react';

export function PregameStakeButton({ active = false, locked = false, needsSelection = false, children, ...props }) {
    return <button type="button" className={`lobby-tier-btn${active ? ' lobby-tier-btn--active' : ''}${locked ? ' lobby-tier-btn--locked' : ''}${needsSelection ? ' lobby-tier-btn--needs-selection' : ''}`}
        aria-pressed={active} {...props}>{children}</button>;
}

export default function PregameStakePicker({ demo, tiers, children }) {
    return <div className="lobby-stake-selection">
        {demo && <label className="lobby-demo-checkbox">
            <input type="checkbox" checked={demo.checked} disabled={demo.disabled}
                onChange={event => demo.onChange(event.target.checked)} />
            <span>Free Demo</span>
        </label>}
        <div className="lobby-tier-row">{tiers}</div>
        {children}
    </div>;
}
