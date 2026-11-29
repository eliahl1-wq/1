import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Background from '../components/Background';
import AppTopbar from '../components/AppTopbar';
import AppFooter from '../components/AppFooter';
import ModeCatalog from '../components/ModeCatalog';
import { useAuth } from '../context/AuthContext';
import { isBattleRoyaleAvailable } from '../constants/features';
import { CLASH_LOBBY, CLASH_MODE } from '../constants/modeCatalog';
import { setPageSeo, SEO } from '../utils/seo';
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
        if (mode === CLASH_MODE) {
            navigate({ pathname: CLASH_LOBBY, search });
            return;
        }
        localStorage.setItem('selected_gamemode', mode);
        if (mode !== selectedMode) localStorage.removeItem('selected_entry_fee');
        navigate({ pathname: '/pre-game', search }, { state: { selectedMode: mode } });
    }

    return <div className="page-shell page-shell--with-topbar page-shell--scroll">
        <Background />
        <AppTopbar />
        <main className="page-content mode-catalog-page">
            <ModeCatalog brAvailable={isBattleRoyaleAvailable(!!user?.isAdmin)} externalAccess={user?.externalGamesAccess}
                players={players} selectedMode={selectedMode} onSelect={select} />
        </main>
        <AppFooter />
    </div>;
}
