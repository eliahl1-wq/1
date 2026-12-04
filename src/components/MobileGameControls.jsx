import React, { useCallback, useEffect, useRef, useState } from 'react';
import { isTouchDevice } from '../utils/mobile';
import { listenForInputInterruption } from '../game/surviv/inputLifecycle.js';

const IS_MOBILE = isTouchDevice();

function stopPointer(e) {
    e.stopPropagation();
    e.preventDefault();
}

/** Gray boost bolt — icon only (no text; avoids mobile text-selection bugs). */
function BoostIcon({ active }) {
    return (
        <svg
            className="game-mobile-btn-icon"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden
        >
            <path
                d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"
                fill={active ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.48)'}
                stroke={active ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.2)'}
                strokeWidth="0.6"
                strokeLinejoin="round"
            />
        </svg>
    );
}

function MobileBtn({ children, ariaLabel, onPress, onRelease, onTap }) {
    const [active, setActive] = useState(false);
    const pointer = useRef(null);
    const button = useRef(null);
    const release = useCallback((event) => {
        const id = pointer.current;
        if (id == null || (event && event.pointerId !== id)) return;
        if (event) stopPointer(event);
        pointer.current = null;
        if (button.current?.hasPointerCapture(id)) button.current.releasePointerCapture(id);
        setActive(false);
        onRelease?.();
    }, [onRelease]);
    useEffect(() => {
        const detach = listenForInputInterruption(window, document, () => release());
        return () => { detach(); release(); };
    }, [release]);

    return (
        <button
            ref={button}
            type="button"
            className={`game-mobile-btn${active ? ' game-mobile-btn--active' : ''}`}
            aria-label={ariaLabel}
            onPointerDown={(e) => {
                stopPointer(e);
                if (pointer.current != null) return;
                pointer.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                setActive(true);
                if (onTap) onTap();
                else onPress?.();
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
        >
            {children}
        </button>
    );
}

/** Slither: hold to boost (same as mouse down on desktop). */
export function SlitherMobileControls({ onBoostChange }) {
    const setBoost = useCallback((active) => onBoostChange?.(active), [onBoostChange]);
    const [boosting, setBoosting] = useState(false);

    const press = useCallback(() => {
        setBoosting(true);
        setBoost(true);
    }, [setBoost]);
    const release = useCallback(() => {
        setBoosting(false);
        setBoost(false);
    }, [setBoost]);
    if (!IS_MOBILE) return null;

    return (
        <div className="game-mobile-controls game-mobile-controls--slither">
            <MobileBtn ariaLabel="Boost" onPress={press} onRelease={release}>
                <BoostIcon active={boosting} />
                <span className="game-mobile-btn-text">Boost</span>
            </MobileBtn>
        </div>
    );
}

/** Agar: split (tap) and eject (tap) buttons. */
export function AgarMobileControls({ onSplit, onEject }) {
    if (!IS_MOBILE) return null;

    return (
        <div className="game-mobile-controls game-mobile-controls--agar">
            <MobileBtn ariaLabel="Eject" onTap={() => onEject?.()}>
                <svg className="game-mobile-btn-icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="7" cy="12" r="3" /><path d="M12 12h8m-3-3 3 3-3 3" />
                </svg>
                <span className="game-mobile-btn-text">Eject</span>
            </MobileBtn>
            <MobileBtn ariaLabel="Split" onTap={() => onSplit?.()}>
                <svg className="game-mobile-btn-icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                    <circle cx="8" cy="12" r="4.25" /><circle cx="17.5" cy="10" r="2.75" />
                </svg>
                <span className="game-mobile-btn-text">Split</span>
            </MobileBtn>
        </div>
    );
}

export { IS_MOBILE as isMobileGameClient };
