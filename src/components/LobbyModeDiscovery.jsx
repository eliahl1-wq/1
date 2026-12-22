import React, { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import ModeCatalog, { ModeArtwork, ModeChevron } from './ModeCatalog';
import { getGamemodeConfig } from '../constants/gamemodes';
import { getClashCatalogEntry, isClashMode } from '../constants/modeCatalog';
import useModeDrawerGesture from '../hooks/useModeDrawerGesture';

export function LobbyModeCard({ mode, playing, entryFeeLabel, cardRef, onBrowse }) {
    const isClash = isClashMode(mode);
    const config = isClash ? getClashCatalogEntry(mode) : getGamemodeConfig(mode);
    return <section className={`lobby-mode-brief${config ? ' lobby-mode-brief--filled' : ''}${isClash ? ' lobby-mode-brief--clash' : ''}`} ref={cardRef} aria-label="Selected game">
        {config && <div className="lobby-mode-brief__art">{isClash
            ? <div className="clash-artwork clash-lobby-artwork"><img src="/clash-royale-lobby.png" alt="" draggable={false} /></div>
            : <ModeArtwork mode={mode} />}</div>}
        <div className="lobby-mode-brief__body">
            <span className="discovery-eyebrow">{config ? 'Selected game' : 'Game selection'}</span>
            <h2>{config?.title || 'Find your arena'}</h2>
            <p>{isClash ? `${config.subtitle}. Match here, then play in the official app.` : config?.desc || 'Browse the library to choose a game and see its entry options.'}</p>
            {config && <dl className="lobby-mode-brief__details">
                {isClash ? <div><dt>Format</dt><dd>Friendly 1v1</dd></div>
                    : <div><dt>Playing</dt><dd><i aria-hidden="true" />{playing}</dd></div>}
                <div><dt>Entry</dt><dd>{entryFeeLabel}</dd></div>
            </dl>}
            <button type="button" className="lobby-mode-brief__browse" aria-haspopup="dialog" onClick={onBrowse}>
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

export function LobbyModeDrawer({ expanded, dockRef, scopeRef, gestureEnabled, onClose, onSelect, ...catalogProps }) {
    const titleId = useId();
    const opener = useRef(null);
    const dialog = useRef(null);
    const backdrop = useRef(null);
    const closeButton = useRef(null);
    const scrollport = useRef(null);
    const travel = useRef({ value: 0, max: 1, first: 0 });
    const scrollMotion = useRef({ frame: 0, target: 0 });
    const stopMotion = useCallback(() => {
        cancelAnimationFrame(scrollMotion.current.frame);
        scrollMotion.current.frame = 0;
    }, []);
    const [active, setActive] = useState(false);
    const paint = useCallback(() => {
        const el = dialog.current;
        if (!el) return;
        const { value, max, first } = travel.current;
        const ratio = Math.min(1, value / max);
        el.style.transform = `translate3d(0,${Math.max(0, max - value)}px,0)`;
        el.style.clipPath = value >= first ? 'none' : `inset(${first - value}px 0 0 0)`;
        el.style.opacity = String(.58 + ratio * .42);
        el.dataset.progress = String(ratio);
        el.dataset.active = value > 0 ? 'true' : 'false';
        el.inert = value <= 0;
        el.setAttribute('aria-hidden', String(value <= 0));
        backdrop.current.style.opacity = String(ratio);
        backdrop.current.style.pointerEvents = value > 0 ? 'auto' : 'none';
        setActive(value > 0);
    }, []);
    const measurePeek = useCallback(() => {
        const el = dialog.current;
        const card = el?.querySelector('.discovery-tile,.discovery-empty');
        const dock = dockRef.current;
        if (!el?.open || !card || !dock) return;
        const first = card.getBoundingClientRect().top - el.getBoundingClientRect().top + scrollport.current.scrollTop;
        const old = travel.current;
        const max = Math.max(1, el.offsetHeight - dock.offsetHeight - 22 - first);
        travel.current = { first, max, value: old.value >= old.max ? max : Math.min(old.value, max) };
        el.dataset.peekReady = 'true';
        paint();
    }, [dockRef, paint]);
    useLayoutEffect(() => {
        const el = dialog.current;
        el.show();
        return () => { stopMotion(); el.close(); };
    }, [stopMotion]);
    useLayoutEffect(() => {
        const observer = new ResizeObserver(measurePeek);
        for (const el of [dialog.current, dockRef.current, ...dialog.current.querySelectorAll('.discovery-masthead,.discovery-shelves,.discovery-shelf__heading')]) {
            if (el) observer.observe(el);
        }
        measurePeek();
        return () => observer.disconnect();
    }, [dockRef, measurePeek]);
    const dismiss = useCallback((callback = onClose) => {
        stopMotion();
        travel.current.value = 0;
        scrollport.current.scrollTop = 0;
        paint();
        onClose();
        if (callback !== onClose) callback();
    }, [onClose, paint, stopMotion]);
    useLayoutEffect(() => {
        if (!expanded) return;
        if (!dialog.current.contains(document.activeElement)) opener.current = document.activeElement;
        stopMotion();
        const motion = scrollMotion.current;
        const initialProgress = travel.current.value / travel.current.max;
        const finish = () => {
            motion.frame = 0;
            dialog.current.dataset.scrollSettled = 'true';
            travel.current.value = travel.current.max;
            paint();
            if (!dialog.current.contains(document.activeElement)) closeButton.current?.focus({ preventScroll: true });
        };
        if (initialProgress >= 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
            finish();
            return;
        }
        motion.target = travel.current.max;
        dialog.current.dataset.scrollSettled = 'false';
        const start = performance.now();
        const tick = now => {
            const progress = Math.min(1, (now - start) / 280);
            if (progress === 1) { finish(); return; }
            travel.current.value = travel.current.max * (1 - (1 - initialProgress) * (1 - progress) ** 3);
            paint();
            motion.frame = requestAnimationFrame(tick);
        };
        motion.frame = requestAnimationFrame(tick);
        return stopMotion;
    }, [expanded, paint, stopMotion]);
    useLayoutEffect(() => {
        if (!active && !expanded && opener.current) {
            opener.current.focus({ preventScroll: true });
            opener.current = null;
        }
    }, [active, expanded]);
    useLayoutEffect(() => {
        if (!active) return;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const key = event => {
            if (event.key === 'Escape') { event.preventDefault(); dismiss(); }
            if (event.key === 'Tab') {
                const controls = [...dialog.current.querySelectorAll('button:not(:disabled),input,a[href],summary')]
                    .filter(el => el.getClientRects().length);
                const index = controls.indexOf(document.activeElement);
                if (index < 0 || !event.shiftKey && index === controls.length - 1 || event.shiftKey && index === 0) {
                    event.preventDefault();
                    controls[event.shiftKey ? controls.length - 1 : 0]?.focus({ preventScroll: true });
                }
            }
        };
        document.addEventListener('keydown', key);
        return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', key); };
    }, [active, dismiss]);
    useModeDrawerGesture({ scopeRef, enabled: gestureEnabled, controller: {
        active: () => travel.current.value > 0 || scrollMotion.current.frame > 0,
        usesNativeTouchScroll: target => travel.current.value >= travel.current.max
            && scrollport.current?.contains(target),
        move: (delta, immediate) => {
            const position = travel.current;
            const port = scrollport.current;
            const motion = scrollMotion.current;
            const current = position.value + port.scrollTop;
            const target = Math.max(0, Math.min(position.max + port.scrollHeight - port.clientHeight,
                (motion.frame ? motion.target : current) + delta));
            stopMotion();
            motion.target = target;
            const apply = coordinate => {
                position.value = Math.min(position.max, coordinate);
                port.scrollTop = Math.max(0, coordinate - position.max);
                paint();
            };
            const finish = () => {
                motion.frame = 0;
                dialog.current.dataset.scrollSettled = 'true';
                apply(target);
                if (!target) onClose();
            };
            if (immediate || matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
            dialog.current.dataset.scrollSettled = 'false';
            const start = performance.now();
            const tick = now => {
                const t = Math.min(1, (now - start) / 160);
                if (t >= 1) { finish(); return; }
                apply(current + (target - current) * (1 - (1 - t) ** 3));
                motion.frame = requestAnimationFrame(tick);
            };
            motion.frame = requestAnimationFrame(tick);
        },
    } });
    return <>
        <div ref={backdrop} className="lobby-discovery-backdrop" aria-hidden="true" onClick={() => dismiss()} />
        <dialog ref={dialog} className="lobby-discovery-drawer" aria-labelledby={titleId} aria-hidden="true">
            <ModeCatalog {...catalogProps} titleId={titleId} scrollport={scrollport} active={active}
                onSelect={mode => dismiss(() => onSelect(mode))}>
                <button ref={closeButton} type="button" className="discovery-icon-button" aria-label="Close game library" onClick={() => dismiss()}>
                    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
                </button>
            </ModeCatalog>
            <footer className="lobby-discovery-drawer__footer">
                <button type="button" className="lobby-discovery-trigger lobby-discovery-return" onClick={() => dismiss()}>
                    <span className="lobby-discovery-arrow" aria-hidden="true"><ModeChevron up /></span>Back to lobby
                </button>
            </footer>
        </dialog>
    </>;
}
