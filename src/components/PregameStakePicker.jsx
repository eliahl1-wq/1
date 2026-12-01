import React from 'react';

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
