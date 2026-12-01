import { useEffect, useRef } from 'react';

function canScroll(element, direction) {
    const remaining = element.scrollHeight - element.clientHeight - element.scrollTop;
    return direction > 0 ? remaining > 1 : element.scrollTop > 1;
}

function hasRoomToScroll(target, scope, direction, includePage) {
    for (let element = target; element; element = element.parentElement) {
        if (canScroll(element, direction) && /^(auto|scroll|overlay)$/.test(getComputedStyle(element).overflowY)) return true;
        if (element === scope) break;
    }
    return includePage && document.scrollingElement && canScroll(document.scrollingElement, direction);
}

export default function useModeDrawerGesture(scopeRef, { enabled, open, onGesture }) {
    const action = useRef(onGesture);
    action.current = onGesture;

    useEffect(() => {
        if (!enabled) return;
        const scope = scopeRef.current;
        if (!scope) return;
        const wheelDirection = open ? 1 : -1;
        const isEligible = target => target instanceof Element && scope.contains(target)
            && !target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), .rewards-widget-wrapper');
        const isHandle = target => target.closest('.lobby-discovery-trigger, .lobby-discovery-drawer__bar');
        let wheelDistance = 0;
        let lastWheel = 0;
        let touch = null;
        let activated = false;
        const trigger = () => {
            if (activated) return;
            activated = true;
            action.current();
        };
        const onWheel = event => {
            const { target, deltaX, deltaY, deltaMode } = event;
            if (activated || event.defaultPrevented || event.ctrlKey || !isEligible(target)
                || Math.abs(deltaY) <= Math.abs(deltaX) || Math.sign(deltaY) !== wheelDirection
                || (!isHandle(target) && hasRoomToScroll(target, scope, wheelDirection, false))) {
                wheelDistance = 0;
                return;
            }
            const now = performance.now();
            if (now - lastWheel > 180) wheelDistance = 0;
            lastWheel = now;
            wheelDistance += Math.abs(deltaY) * (deltaMode === 1 ? 16 : deltaMode === 2 ? innerHeight : 1);
            if (wheelDistance < 34) return;
            if (event.cancelable) event.preventDefault();
            trigger();
        };
        // A finger moving up scrolls the page down; let the page consume that swipe first.
        const onTouchStart = event => {
            touch = null;
            const { target, touches } = event;
            if (activated || touches.length !== 1 || !isEligible(target)) return;
            if (!isHandle(target) && hasRoomToScroll(target, scope, -wheelDirection, !open)) return;
            const { identifier, clientX, clientY } = touches[0];
            touch = { identifier, x: clientX, y: clientY };
        };
        const onTouchEnd = event => {
            if (!touch) return;
            const point = Array.from(event.changedTouches).find(item => item.identifier === touch.identifier);
            const dx = point ? point.clientX - touch.x : 0;
            const dy = point ? point.clientY - touch.y : 0;
            touch = null;
            if (dy * wheelDirection >= 52 && Math.abs(dy) > Math.abs(dx) * 1.25) trigger();
        };
        const onTouchCancel = () => { touch = null; };

        scope.addEventListener('wheel', onWheel, { passive: false });
        scope.addEventListener('touchstart', onTouchStart, { passive: true });
        scope.addEventListener('touchend', onTouchEnd, { passive: true });
        scope.addEventListener('touchcancel', onTouchCancel);
        return () => {
            scope.removeEventListener('wheel', onWheel);
            scope.removeEventListener('touchstart', onTouchStart);
            scope.removeEventListener('touchend', onTouchEnd);
            scope.removeEventListener('touchcancel', onTouchCancel);
        };
    }, [enabled, open, scopeRef]);
}
