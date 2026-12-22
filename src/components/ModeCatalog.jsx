import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import GamemodePreview from './GamemodePreview';
import GamemodeBadge from './GamemodeBadge';
import { getGamemodePlayingCount, getModeShelves, isClashMode } from '../constants/modeCatalog';
import '../styles/modeCatalog.css';

export function ModeChevron({ up = false }) {
    return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d={up ? 'm6 15 6-6 6 6' : 'm9 6 6 6-6 6'} strokeLinecap="round" strokeLinejoin="round" />
    </svg>;
}

export function ClashArtwork() {
    return <div className="clash-artwork" aria-hidden="true">
        <img src="/clash-triple-draft.svg" alt="" draggable={false} />
    </div>;
}

export function ModeArtwork({ mode }) {
    return isClashMode(mode)
        ? <ClashArtwork />
        : <GamemodePreview mode={mode} className="mode-discovery-art" fit />;
}

function ModeShelf({ shelf, selectedMode, players, onSelect, externalPublicDemo }) {
    const rail = useRef(null);
    const titleId = useId();
    const [scroll, setScroll] = useState({ left: false, right: false });
    function updateArrows() {
        const el = rail.current;
        if (!el) return;
        const left = el.scrollLeft > 3;
        const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 3;
        setScroll(previous => previous.left === left && previous.right === right ? previous : { left, right });
    }
    useEffect(() => {
        updateArrows();
        const observer = new ResizeObserver(updateArrows);
        if (rail.current) observer.observe(rail.current);
        return () => observer.disconnect();
    }, [shelf.modes.length]);
    return <section className="discovery-shelf" aria-labelledby={titleId}>
        <div className="discovery-shelf__heading">
            <div><h2 id={titleId}>{shelf.title}</h2><p>{shelf.subtitle}</p></div>
            {(scroll.left || scroll.right) && <div className="discovery-shelf__arrows">
                {[-1, 1].map(direction => <button type="button" className="discovery-icon-button" key={direction}
                    aria-label={`Scroll ${shelf.title} ${direction < 0 ? 'left' : 'right'}`}
                    disabled={direction < 0 ? !scroll.left : !scroll.right}
                    onClick={() => rail.current?.scrollBy({ left: direction * rail.current.clientWidth * .8,
                        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
                    <span className={direction < 0 ? 'discovery-arrow--previous' : undefined}><ModeChevron /></span>
                </button>)}
            </div>}
        </div>
        <div ref={rail} className="discovery-rail" onScroll={updateArrows}>
            {shelf.modes.map(mode => {
                const selected = mode.id === selectedMode;
                const external = isClashMode(mode.id);
                return <button key={mode.id} type="button" className={`discovery-tile discovery-tile--${mode.tab}${selected ? ' is-selected' : ''}`}
                    aria-pressed={selected} aria-label={mode.subtitle ? `${mode.title} ${mode.subtitle}` : mode.title}
                    onClick={() => onSelect(mode.id)}>
                    <div className="discovery-tile__art"><ModeArtwork mode={mode.id} /></div>
                    <div className="discovery-tile__top">
                        <span className="discovery-tile__status">{external ? (externalPublicDemo ? 'Free Demo' : 'Private test') : <><i aria-hidden="true" />{getGamemodePlayingCount(players, mode.id)} playing</>}</span>
                        {selected ? <span className="discovery-tile__selected">Selected</span> : mode.badge && <GamemodeBadge type={mode.badge} />}
                    </div>
                    <div className="discovery-tile__caption">
                        <span><strong>{mode.title}</strong><small>{mode.subtitle ? `${mode.subtitle} · 1v1` : mode.desc}</small></span>
                        <span className="discovery-tile__go"><ModeChevron /></span>
                    </div>
                </button>;
            })}
        </div>
    </section>;
}

export default function ModeCatalog({ brAvailable, externalAccess, externalPublicDemo, players, selectedMode, onSelect, titleId, scrollport, active, children }) {
    const [query, setQuery] = useState('');
    const search = useRef(null);
    const inDrawer = !!scrollport;
    const Heading = inDrawer ? 'h2' : 'h1';
    const rows = getModeShelves({ brAvailable, externalAccess, query });
    useLayoutEffect(() => {
        if (inDrawer && !active) setQuery('');
    }, [active, inDrawer]);
    useLayoutEffect(() => {
        if (scrollport?.current) scrollport.current.scrollTop = 0;
    }, [query, scrollport]);
    function clearSearch() {
        setQuery('');
        search.current?.focus({ preventScroll: true });
    }
    function handleSearchKey(event) {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Escape' && query) {
            event.preventDefault();
            event.stopPropagation();
            clearSearch();
        }
        if (event.key === 'Enter' && query.trim() && rows.length === 1 && rows[0].modes.length === 1) {
            event.preventDefault();
            onSelect(rows[0].modes[0].id);
        }
    }
    return <div className={`mode-discovery${inDrawer ? ' mode-discovery--drawer' : ''}`}>
        <header className="discovery-masthead">
            <div>
                <Heading id={titleId}>Discover <em>games.</em></Heading>
                {!inDrawer && <p className="discovery-intro">Pick a mode and head straight to its lobby.</p>}
            </div>
            <label className="discovery-search">
                <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg>
                <input ref={search} type="search" aria-label="Search games" placeholder="Search games or modes"
                    value={query} onChange={e => setQuery(e.target.value)} onKeyDown={handleSearchKey} />
            </label>
            {children}
        </header>
        <div ref={scrollport} className={inDrawer ? 'lobby-discovery-drawer__inside' : undefined}>
            <div className="discovery-shelves">
                {rows.map(shelf => <ModeShelf key={shelf.id} shelf={shelf} selectedMode={selectedMode} players={players} onSelect={onSelect} externalPublicDemo={externalPublicDemo} />)}
                {!rows.length && <div className="discovery-empty" role="status"><strong>No games found</strong><p>Try a game name like Agar or a mode like Battle Royale.</p><button type="button" className="btn btn-ghost" onClick={clearSearch}>Clear search</button></div>}
            </div>
        </div>
    </div>;
}
