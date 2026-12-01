import React, { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import ModeCatalog, { ModeArtwork, ModeChevron } from './ModeCatalog';
import { getGamemodeConfig } from '../constants/gamemodes';
import { CLASH_MODE, clashCatalogEntry } from '../constants/modeCatalog';
import useModeDrawerGesture from '../hooks/useModeDrawerGesture';

export function LobbyModeCard({ mode, playing, entryFeeLabel, cardRef, onBrowse }) {
    const isClash = mode === CLASH_MODE;
    const config = isClash ? clashCatalogEntry : getGamemodeConfig(mode);
    return <section className={`lobby-mode-brief${config ? ' lobby-mode-brief--filled' : ''}`} ref={cardRef} aria-label="Selected game">
        {config && <div className="lobby-mode-brief__art"><ModeArtwork mode={mode} /></div>}
        <div className="lobby-mode-brief__body">
            <span className="discovery-eyebrow">{config ? 'Selected game' : 'Game selection'}</span>
            <h2>{config?.title || 'Find your arena'}</h2>
            <p>{isClash ? 'Triple Draft. Match here, then play in the official app.' : config?.desc || 'Browse the library to choose a game and see its entry options.'}</p>
            {config && <dl className="lobby-mode-brief__details">
                {isClash ? <div><dt>Format</dt><dd>Friendly 1v1</dd></div>
                    : <div><dt>Playing</dt><dd><i aria-hidden="true" />{playing}</dd></div>}
                <div><dt>Entry</dt><dd>{entryFeeLabel}</dd></div>
            </dl>}
            <button type="button" className="lobby-mode-brief__browse" onClick={onBrowse}>
                {config ? 'Change game' : 'Browse games'} <ModeChevron />
            </button>
        </div>
    </section>;
}

export function LobbyModeHandle({ onOpen, expanded, guide }) {
    return <div className="lobby-discovery-anchor">
        <button type="button" className={`lobby-discovery-trigger lobby-discovery-open${guide ? ' is-guided' : ''}`}
            aria-haspopup="dialog" aria-expanded={expanded}
            onClick={onOpen}>
            <span className="lobby-discovery-open__label">
                <span className="lobby-discovery-arrow" aria-hidden="true"><ModeChevron up /></span>
                {guide ? 'Choose gamemode' : 'Gamemodes'}
            </span>
        </button>
    </div>;
}

export function LobbyModeDrawer({ expanded, dockRef, onClose, onSelect, ...catalogProps }) {
    const dialog = useRef(null);
    const closeButton = useRef(null);
    const closeTimer = useRef(0);
    const scrollport = useRef(null);
    const [closing, setClosing] = useState(false);
    const [lifted, setLifted] = useState(false);
    const [query, setQuery] = useState('');
    const titleId = useId();
    const measurePeek = useCallback(() => {
        const el = dialog.current;
        const card = el?.querySelector('.discovery-tile');
        const dock = dockRef.current;
        if (!card || !dock || !el.open) return;
        // The entire sheet is translated; the difference between the two boxes stays fixed.
        const offset = card.getBoundingClientRect().top - el.getBoundingClientRect().top + scrollport.current.scrollTop;
        el.style.setProperty('--mode-first-card-top', `${Math.floor(offset)}px`);
        el.style.setProperty('--mode-dock-height', `${dock.offsetHeight}px`);
        el.dataset.peekReady = 'true';
    }, [dockRef]);

    useLayoutEffect(() => {
        const el = dialog.current;
        el.show();
        const observer = new ResizeObserver(measurePeek);
        for (const element of [el, dockRef.current, el.querySelector('.discovery-masthead'), el.querySelector('.discovery-shelves')]) {
            if (element) observer.observe(element);
        }
        measurePeek();
        return () => {
            observer.disconnect();
            clearTimeout(closeTimer.current);
            el.close();
        };
    }, [dockRef, measurePeek]);

    useLayoutEffect(() => {
        if (!expanded) {
            setLifted(false);
            return;
        }
        const el = dialog.current;
        const opener = document.activeElement;
        el.close();
        el.showModal();
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closeButton.current?.focus({ preventScroll: true });
        // Establish the clipped position in the modal layer before asking CSS to lift it.
        el.getBoundingClientRect();
        const frame = requestAnimationFrame(() => setLifted(true));
        return () => {
            cancelAnimationFrame(frame);
            el.close();
            if (el.isConnected) el.show();
            document.body.style.overflow = overflow;
            if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
        };
    }, [expanded]);

    useLayoutEffect(() => {
        if (!query) measurePeek();
    }, [query, measurePeek]);

    const dismiss = (callback = onClose) => {
        if (closeTimer.current) return;
        setQuery('');
        scrollport.current.scrollTop = 0;
        scrollport.current.querySelector('.discovery-rail')?.scrollTo({ left: 0, behavior: 'instant' });
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { callback(); return; }
        setClosing(true);
        closeTimer.current = window.setTimeout(() => {
            closeTimer.current = 0;
            callback();
            setClosing(false);
        }, 260);
    };
    useModeDrawerGesture(dialog, { enabled: expanded && !closing, scrollportRef: scrollport, onGesture: () => dismiss() });
    return <dialog ref={dialog} className={`lobby-discovery-drawer${expanded && lifted && !closing ? ' is-expanded' : ''}${closing ? ' is-closing' : ''}`}
        inert={!expanded} aria-hidden={!expanded} aria-labelledby={titleId}
        onCancel={e => { e.preventDefault(); dismiss(); }}
        onClick={e => { if (e.target === e.currentTarget) dismiss(); }}>
        <div className="lobby-discovery-drawer__bar">
            <span className="lobby-discovery-drawer__label">Game library</span>
            <button ref={closeButton} type="button" className="discovery-icon-button" aria-label="Close game library" onClick={() => dismiss()}>
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
            </button>
        </div>
        <div ref={scrollport} className="lobby-discovery-drawer__inside">
            <ModeCatalog {...catalogProps} inDrawer titleId={titleId} searchQuery={query} onSearchChange={setQuery}
                onSelect={mode => dismiss(() => onSelect(mode))} />
        </div>
        <footer className="lobby-discovery-drawer__footer">
            <button type="button" className="lobby-discovery-trigger lobby-discovery-return" onClick={() => dismiss()}>
                <span className="lobby-discovery-arrow" aria-hidden="true"><ModeChevron up /></span>
                Back to lobby
            </button>
        </footer>
    </dialog>;
}
