// A single touch owns steering. Extra contacts can use action buttons without
// stealing the wheel; releasing one of those fingers cannot end steering.
export function attachMobilePointer(surface, { canStart, onStart, onMove, onEnd }) {
    let activeId = null;
    const reset = () => {
        if (activeId === null) return;
        const id = activeId;
        activeId = null;
        if (surface.hasPointerCapture?.(id)) surface.releasePointerCapture(id);
        onEnd?.();
    };
    const start = event => {
        if (event.pointerType === 'mouse' || activeId !== null || !canStart()) return;
        event.preventDefault();
        activeId = event.pointerId;
        try { surface.setPointerCapture?.(activeId); } catch { /* Window listeners also catch releases. */ }
        onStart(event);
    };
    const move = event => {
        if (activeId !== event.pointerId) return;
        if (!canStart()) { reset(); return; }
        onMove(event);
    };
    const end = event => {
        if (activeId === event.pointerId) reset();
    };
    const onVisibilityChange = () => { if (document.hidden) reset(); };
    surface.addEventListener('pointerdown', start);
    surface.addEventListener('lostpointercapture', end);
    for (const [type, handler] of [['pointermove', move], ['pointerup', end], ['pointercancel', end],
        ['blur', reset], ['pagehide', reset], ['orientationchange', reset]]) {
        window.addEventListener(type, handler);
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return {
        reset,
        destroy() {
            reset();
            surface.removeEventListener('pointerdown', start);
            surface.removeEventListener('lostpointercapture', end);
            for (const [type, handler] of [['pointermove', move], ['pointerup', end], ['pointercancel', end],
                ['blur', reset], ['pagehide', reset], ['orientationchange', reset]]) {
                window.removeEventListener(type, handler);
            }
            document.removeEventListener('visibilitychange', onVisibilityChange);
        },
    };
}

export function mobileSteeringCue(distance, radius) {
    // Keep it near the head even when the steering thumb is at the screen edge.
    const size = Math.max(7, Math.min(12, radius * 0.62));
    const travel = Math.min(1, Math.max(0, (distance - 8) / 150));
    return { size, gap: radius + size + 8 + travel * 27 };
}

export function survivTouchFire(strength, wasFiring) {
    // Hysteresis prevents tiny thumb movements from toggling a new trigger pull.
    return strength >= (wasFiring ? 0.17 : 0.28);
}
