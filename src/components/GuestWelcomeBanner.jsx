import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { browseGames, lobbyCopy, snakeGuidePath, survivGuidePath } from '../utils/searchContent.js';
import { normalizePath } from '../utils/seoRoutes.js';
import '../styles/searchHelp.css';

export default function GuestWelcomeBanner({
    title, subtitle, search = '', busy = false, onStart, onRegister,
}) {
    const { pathname } = useLocation();
    const publicPath = normalizePath(pathname);
    const copy = lobbyCopy[publicPath];
    return (
        <section className="guest-banner" aria-labelledby="guest-welcome-title">
            <div className="guest-banner-content">
                <p className="guest-banner-tag">Free Demo &amp; SOL arenas</p>
                <h1 id="guest-welcome-title" className="guest-banner-title">{copy?.title ?? title}</h1>
                <p className="guest-banner-sub">{copy?.subtitle ?? subtitle}</p>
                {publicPath === '/' && <nav className="public-guide-links guest-banner-game-links" aria-label="Game lobbies">
                    {browseGames.map(([url, label]) => <Link key={url} to={url}>{label.split(':', 1)[0]}</Link>)}
                </nav>}
                {copy && (
                    <details className="guest-banner-guide">
                        <summary>{publicPath === '/' ? 'Explore the games' : 'Rules and tips'}</summary>
                        {copy.sections.map(([heading, copy]) => (
                            <div key={heading}><h2>{heading}</h2><p>{copy}</p></div>
                        ))}
                        <nav aria-label="More games and guides">
                            {publicPath !== '/' && browseGames.filter(([url]) => url !== publicPath).map(([url, label]) => (
                                <Link key={url} to={url}>{label}</Link>
                            ))}
                            {(publicPath === '/slither' || publicPath === '/') &&
                                <a href={snakeGuidePath}>Games like Slither.io</a>}
                            {(publicPath === '/surviv' || publicPath === '/') &&
                                <a href={survivGuidePath}>Surviv.io alternatives</a>}
                        </nav>
                    </details>
                )}
            </div>
            <div className="guest-banner-actions">
                <button type="button" className="btn btn-primary guest-banner-cta" disabled={busy} onClick={onStart}>
                    {busy ? 'Connecting…' : 'Play Free Demo'}
                </button>
                <small className="guest-banner-register">No account or deposit needed</small>
                <Link className="guest-banner-register" to={{ pathname: '/register', search }} onClick={onRegister}>
                    Create Account
                </Link>
                <Link className="guest-banner-register" to={{ pathname: '/login', search }}>Log in</Link>
            </div>
        </section>
    );
}
