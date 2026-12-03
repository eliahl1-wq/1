import { useEffect, useRef } from 'react';

// Sheet travel and content scrolling share one continuous coordinate.
export default function useModeDrawerGesture({ scopeRef, enabled, controller }) {
    const latest = useRef({ enabled, controller });
    latest.current = { enabled, controller };
    useEffect(() => {
        let touch = null;
        function consume(target, delta, immediate = false) {
            const { enabled, controller } = latest.current;
            if (!enabled || !(target instanceof Element) || !scopeRef.current?.contains(target)
                || target.closest('input,textarea,select,[contenteditable="true"],.rewards-widget-wrapper')) return false;
            if (!controller.active()) {
                if (delta <= 0) return false;
                for (let el = target; el && el !== scopeRef.current; el = el.parentElement) {
                    if (/auto|scroll/.test(getComputedStyle(el).overflowY)
                        && el.scrollHeight - el.clientHeight - el.scrollTop > 2) return false;
                }
                const page = document.scrollingElement;
                if (!target.closest('.lobby-discovery-trigger') && page.scrollHeight - page.clientHeight - page.scrollTop > 2) return false;
            }
            controller.move(delta, immediate);
            return true;
        }
        const wheel = event => {
            if (event.ctrlKey || event.shiftKey || event.defaultPrevented || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
            const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
            if (consume(event.target, delta) && event.cancelable) event.preventDefault();
        };
        const start = event => {
            // Let the browser own the entire swipe inside the open scrollport, including inertia.
            touch = event.touches.length === 1 && !latest.current.controller.usesNativeTouchScroll(event.target) ? {
                x: event.touches[0].clientX, y: event.touches[0].clientY, target: event.target,
            } : null;
        };
        const move = event => {
            if (!touch || event.touches.length !== 1) return;
            const point = event.touches[0];
            const delta = touch.y - point.clientY;
            if (Math.abs(delta) <= Math.abs(touch.x - point.clientX)) return;
            if (consume(touch.target, delta, true) && event.cancelable) event.preventDefault();
            touch.x = point.clientX;
            touch.y = point.clientY;
        };
        const end = () => { touch = null; };
        document.addEventListener('wheel', wheel, { passive: false });
        document.addEventListener('touchstart', start, { passive: true });
        document.addEventListener('touchmove', move, { passive: false });
        document.addEventListener('touchend', end);
        document.addEventListener('touchcancel', end);
        return () => {
            document.removeEventListener('wheel', wheel);
            document.removeEventListener('touchstart', start);
            document.removeEventListener('touchmove', move);
            document.removeEventListener('touchend', end);
            document.removeEventListener('touchcancel', end);
        };
    }, [scopeRef]);
}
