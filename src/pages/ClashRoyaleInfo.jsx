import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import AppTopbar from '../components/AppTopbar';
import AppFooter from '../components/AppFooter';
import Background from '../components/Background';
import { useAuth } from '../context/AuthContext';
import { CLASH_CLASSIC_MODE, clashPregamePath } from '../constants/modeCatalog';
import { clashRoyaleInfo } from '../utils/searchContent';
import { SEO, setPageSeo } from '../utils/seo';
import '../styles/searchHelp.css';

export default function ClashRoyaleInfo() {
    const { user, isAuthenticated } = useAuth();
    useEffect(() => { setPageSeo(SEO.clashRoyale); }, []);
    return <div className="page-shell page-shell--with-topbar page-shell--scroll">
        <Background />
        <AppTopbar />
        <main className="page-content mode-catalog-page">
            <header>
                <h1>{clashRoyaleInfo.title}</h1>
                <p>{clashRoyaleInfo.subtitle}</p>
            </header>
            <nav className="public-guide-links" aria-label="Clash Royale lobbies">
                {user?.externalGamesAccess === true ? <>
                    <Link to={clashPregamePath({ mode: CLASH_CLASSIC_MODE })}>Open Classic 1v1</Link>
                    <Link to={clashPregamePath()}>Open Triple Draft</Link>
                </> : isAuthenticated ? <p>Matchmaking is not available for this account right now.</p>
                    : <Link to="/login">Log in to check matchmaking availability</Link>}
                <Link to="/gamemodes">Browse game modes</Link>
            </nav>
            <div className="public-page-help">
                {clashRoyaleInfo.sections.map(([title, copy]) => <section key={title}>
                    <h2>{title}</h2><p>{copy}</p>
                </section>)}
            </div>
        </main>
        <AppFooter />
    </div>;
}
