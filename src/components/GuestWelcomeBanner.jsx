import React from 'react';
import { Link } from 'react-router-dom';

export default function GuestWelcomeBanner({
    title, subtitle, search = '', busy = false, onStart, onRegister,
}) {
    return (
        <section className="guest-banner" aria-labelledby="guest-welcome-title">
            <div className="guest-banner-content">
                <p className="guest-banner-tag">Free Demo &amp; SOL arenas</p>
                <h1 id="guest-welcome-title" className="guest-banner-title">{title}</h1>
                <p className="guest-banner-sub">{subtitle}</p>
            </div>
            <div className="guest-banner-actions">
                <button type="button" className="btn btn-primary guest-banner-cta" disabled={busy} onClick={onStart}>
                    {busy ? 'Connecting…' : 'Start Playing'}
                </button>
                <Link className="guest-banner-register" to={{ pathname: '/register', search }} onClick={onRegister}>
                    Create Account
                </Link>
            </div>
        </section>
    );
}
