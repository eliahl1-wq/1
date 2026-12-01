import { useEffect, useRef } from 'react';

function canScroll(element, direction) {
    if (!element) return false;
    return direction > 0
        ? element.scrollHeight - element.clientHeight - element.scrollTop > 2
        : element.scrollTop > 2;
}

function canScrollFrom(target, scope, direction) {
    for (let element = target; element; element = element.parentElement) {
        if (canScroll(element, direction) && /^(auto|scroll|overlay)$/.test(getComputedStyle(element).overflowY)) return true;
        if (element === scope) break;
    }
    return false;
}

// The library follows the direction of the reveal: wheel up (or swipe up) to go deeper.
// Wheel is inverted only in the library; touch and keyboard keep their native scrolling.
export default function useModeDrawerGesture(scopeRef, { enabled, scrollportRef, onGesture }) {
    const action = useRef(onGesture);
    action.current = onGesture;

    useEffect(() => {
        const scope = scopeRef.current;
        if (!enabled || !scope) return;
        const scrollport = scrollportRef?.current;
        const eligible = target => target instanceof Element
            && !target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), .rewards-widget-wrapper');
        const atEdge = (target, direction) => !canScroll(scrollport, direction)
            && !canScrollFrom(target, scope, direction)
            && (scrollport || target.closest('.lobby-discovery-trigger') || !canScroll(document.scrollingElement, direction));
        let edgeDistance = 0;
        let lastWheel = 0;
        let touch = null;
        let activated = false;
        const trigger = () => {
            if (activated) return;
            activated = true;
            action.current();
        };
        const onWheel = event => {
            const { target, deltaMode, deltaX, deltaY } = event;
            if (activated || event.defaultPrevented || event.ctrlKey || event.shiftKey || !eligible(target)
                || Math.abs(deltaY) <= Math.abs(deltaX)) {
                edgeDistance = 0;
                return;
            }
            const pixels = deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? (scrollport?.clientHeight || innerHeight) : 1);
            if (scrollport) {
                if (event.cancelable) event.preventDefault();
                if (pixels < 0 || !atEdge(target, -1)) {
                    edgeDistance = 0;
                    scrollport.scrollBy({ top: -pixels, behavior: 'instant' });
                    return;
                }
            } else if (pixels >= 0 || !atEdge(target, -1)) {
                edgeDistance = 0;
                return;
            }
            const now = performance.now();
            if (now - lastWheel > 180) edgeDistance = 0;
            lastWheel = now;
            edgeDistance += Math.abs(pixels);
            if (edgeDistance < 48) return;
            if (event.cancelable) event.preventDefault();
            trigger();
        };
        const onTouchStart = event => {
            touch = null;
            const direction = scrollport ? -1 : 1;
            if (activated || event.touches.length !== 1 || !eligible(event.target) || !atEdge(event.target, direction)) return;
            const { identifier, clientX, clientY } = event.touches[0];
            touch = { identifier, x: clientX, y: clientY };
        };
        const onTouchEnd = event => {
            if (!touch) return;
            const point = Array.from(event.changedTouches).find(item => item.identifier === touch.identifier);
            const dx = point ? point.clientX - touch.x : 0;
            const dy = point ? point.clientY - touch.y : 0;
            touch = null;
            if (dy * (scrollport ? 1 : -1) >= 56 && Math.abs(dy) > Math.abs(dx) * 1.25) trigger();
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
    }, [enabled, scopeRef, scrollportRef]);
}
