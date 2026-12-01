import React, { useEffect, useId, useRef, useState } from 'react';
import ModeCatalog, { ModeArtwork, ModeChevron } from './ModeCatalog';
import { getGamemodeConfig } from '../constants/gamemodes';
import { CLASH_MODE, clashCatalogEntry } from '../constants/modeCatalog';
import useModeDrawerGesture from '../hooks/useModeDrawerGesture';

const peekModes = ['slither', 'agar', 'surviv'];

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
            <span className="lobby-discovery-peek" aria-hidden="true">
                {peekModes.map(mode => <span key={mode} className={`lobby-discovery-peek__card discovery-tile--${mode}`}>
                    <ModeArtwork mode={mode} />
                </span>)}
            </span>
        </button>
    </div>;
}

export function LobbyModeDrawer({ onClose, onSelect, ...catalogProps }) {
    const dialog = useRef(null);
    const closeButton = useRef(null);
    const closeTimer = useRef(0);
    const scrollport = useRef(null);
    const [closing, setClosing] = useState(false);
    const titleId = useId();
    useEffect(() => {
        const el = dialog.current;
        const opener = document.activeElement;
        el.showModal();
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closeButton.current?.focus({ preventScroll: true });
        return () => {
            clearTimeout(closeTimer.current);
            el.close();
            document.body.style.overflow = overflow;
            if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
        };
    }, []);
    const dismiss = (callback = onClose) => {
        if (closeTimer.current) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { callback(); return; }
        setClosing(true);
        closeTimer.current = window.setTimeout(callback, 260);
    };
    useModeDrawerGesture(dialog, { enabled: !closing, scrollportRef: scrollport, onGesture: () => dismiss() });
    return <dialog ref={dialog} className={`lobby-discovery-drawer${closing ? ' is-closing' : ''}`} aria-labelledby={titleId}
        onCancel={e => { e.preventDefault(); dismiss(); }}
        onClick={e => { if (e.target === e.currentTarget) dismiss(); }}>
        <div className="lobby-discovery-drawer__bar">
            <span className="lobby-discovery-drawer__label">Game library <small>Scroll up to browse</small></span>
            <button ref={closeButton} type="button" className="discovery-icon-button" aria-label="Close game library" onClick={() => dismiss()}>
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
            </button>
        </div>
        <div ref={scrollport} className="lobby-discovery-drawer__inside">
            <ModeCatalog {...catalogProps} inDrawer titleId={titleId} onSelect={mode => dismiss(() => onSelect(mode))} />
        </div>
        <footer className="lobby-discovery-drawer__footer">
            <button type="button" className="lobby-discovery-trigger lobby-discovery-return" onClick={() => dismiss()}>
                <span className="lobby-discovery-arrow" aria-hidden="true"><ModeChevron up /></span>
                Back to lobby
            </button>
        </footer>
    </dialog>;
}
