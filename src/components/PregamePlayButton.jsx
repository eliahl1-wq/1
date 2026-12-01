import React from 'react';

export default function PregamePlayButton({ variant = 'ready', showIcon = true, children, ...buttonProps }) {
    return <button type="button" className={`play-btn play-btn-${variant}`} {...buttonProps}>
        {showIcon && <svg className="play-button-icon" width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M6.75 4.9v10.2c0 .83.92 1.32 1.6.85l7.15-5.1a1.04 1.04 0 0 0 0-1.7l-7.15-5.1c-.68-.47-1.6.02-1.6.85Z" fill="currentColor" />
        </svg>}
        <span className="play-btn-label">{children}</span>
    </button>;
}
