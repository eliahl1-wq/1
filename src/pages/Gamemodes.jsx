import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Background from '../components/Background';
import AppTopbar from '../components/AppTopbar';
import AppFooter from '../components/AppFooter';
import ModeCatalog from '../components/ModeCatalog';
import { useAuth } from '../context/AuthContext';
import { isBattleRoyaleAvailable } from '../constants/features';
import { clearClashPregame } from '../constants/modeCatalog';
import { setPageSeo, SEO } from '../utils/seo';
import { browseGames, modeSelectionHelp, snakeGuidePath, survivGuidePath } from '../utils/searchContent.js';
import '../styles/searchHelp.css';
import { API_URL } from '../utils/apiBase';

export default function Gamemodes() {
    const navigate = useNavigate();
    const { search } = useLocation();
    const { user } = useAuth();
    const [players, setPlayers] = useState({});
    const selectedMode = localStorage.getItem('selected_gamemode');

    useEffect(() => {
        setPageSeo(SEO.gamemodes);
        let alive = true;
        const poll = async () => {
            if (document.hidden) return;
            try {
                const response = await fetch(`${API_URL}/api/stats?t=${Date.now()}`, { cache: 'no-store' });
                if (!response.ok) return;
                const data = await response.json();
                if (alive) setPlayers(data.displayPlayersByGamemode || data.playersByGamemode || {});
            } catch { /* Keep the last good counters when offline. */ }
        };
        poll();
        const timer = setInterval(poll, 5000);
        return () => { alive = false; clearInterval(timer); };
    }, []);

    function select(mode) {
        localStorage.setItem('selected_gamemode', mode);
        if (mode !== selectedMode) localStorage.removeItem('selected_entry_fee');
        navigate({ pathname: '/pre-game', search: clearClashPregame(search) }, { state: { selectedMode: mode } });
    }

    return <div className="page-shell page-shell--with-topbar page-shell--scroll">
        <Background />
        <AppTopbar />
        <main className="page-content mode-catalog-page">
            <ModeCatalog brAvailable={isBattleRoyaleAvailable(!!user?.isAdmin)} externalAccess={user?.externalGamesAccess}
                externalPublicDemo={user?.externalGamesPublicDemo} players={players} selectedMode={selectedMode} onSelect={select} />
            <section className="public-page-help" aria-labelledby="game-mode-help">
                <h2 id="game-mode-help">Which game should I play?</h2>
                {modeSelectionHelp.map(([title, copy]) => <div key={title}><h3>{title}</h3><p>{copy}</p></div>)}
            </section>
            <nav className="public-guide-links" aria-label="Game guides">
                {browseGames.map(([url, label]) => <Link key={url} to={url}>{label}</Link>)}
                <a href={snakeGuidePath}>Games like Slither.io</a>
                <a href={survivGuidePath}>Surviv.io alternatives</a>
            </nav>
        </main>
        <AppFooter />
    </div>;
}
