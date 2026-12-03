import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import '../styles/matchChat.css';

export const CHAT_TTL_MS = 12000;
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

export default function MatchChat({
    messages, onSend, open, onOpenChange, onLoadOlder, busy = false, maxLength = 180, game = false, keyboard = false,
}) {
    const [draft, setDraft] = useState('');
    const [sending, setSending] = useState(false);
    const [, refreshClock] = useState(0);
    const input = useRef(null);
    const log = useRef(null);
    const scroll = useRef({ follow: true, height: 0, first: null });
    const pending = useRef(false);
    const now = Date.now();
    const recent = messages.filter(message => now - (message.receivedAt ?? message.sentAt) < CHAT_TTL_MS).slice(-6);
    const hasRecent = !open && recent.length > 0;
    const visible = open ? messages : recent;
    const first = visible[0]?.id;
    const last = visible.at(-1)?.id;

    useLayoutEffect(() => {
        const node = log.current;
        const position = scroll.current;
        if (open && node) {
            if (position.follow) node.scrollTop = node.scrollHeight;
            else if (position.first !== first) node.scrollTop += node.scrollHeight - position.height;
            position.height = node.scrollHeight;
            position.first = first;
        } else {
            scroll.current = { follow: true, height: 0, first: null };
        }
    }, [open, first, last]);

    useEffect(() => {
        if (!hasRecent) return;
        const timer = window.setInterval(() => refreshClock(value => value + 1), 250);
        return () => window.clearInterval(timer);
    }, [hasRecent]);

    useEffect(() => {
        if (open) input.current?.focus({ preventScroll: true });
    }, [open]);

    useEffect(() => {
        if (open) return;
        const handleEnter = event => {
            if (event.key !== 'Enter' || event.repeat || event.isComposing || event.defaultPrevented
                || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
            if (event.target instanceof Element && event.target.closest(
                'input, textarea, select, button, a[href], summary, [contenteditable], [role="button"], [role="dialog"]',
            )) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            onOpenChange(true);
        };
        window.addEventListener('keydown', handleEnter, true);
        return () => window.removeEventListener('keydown', handleEnter, true);
    }, [open, onOpenChange]);

    const send = async closeAfterSend => {
        const text = draft.trim();
        if (!text || busy || pending.current) return;
        pending.current = true;
        setSending(true);
        try {
            if (await onSend(text)) {
                setDraft(current => current === draft ? '' : current);
                if (closeAfterSend) onOpenChange(false);
            }
        } finally {
            pending.current = false;
            setSending(false);
        }
    };

    return <section className={`match-chat${game ? ' match-chat--in-game' : ''}${open ? ' match-chat--open' : ''}`} aria-label="Match chat">
        <div ref={log} className="match-chat__log" role="log" aria-label="Messages" tabIndex={open ? 0 : undefined}
            onScroll={event => {
                if (!open) return;
                const node = event.currentTarget;
                scroll.current.follow = node.scrollHeight - node.clientHeight - node.scrollTop < 24;
                if (node.scrollTop < 24 && !scroll.current.follow) onLoadOlder?.();
            }}>
            {open && onLoadOlder && <button className="match-chat__older" type="button" onClick={onLoadOlder}>Load older messages</button>}
            {visible.map((entry, index) => {
                const age = Math.max(0, now - (entry.receivedAt ?? entry.sentAt));
                const opacity = Math.max(0, Math.min(1, (CHAT_TTL_MS - age) / 3000));
                const distance = visible.length - 1 - index;
                const timestamp = Number.isFinite(entry.sentAt) ? new Date(entry.sentAt) : null;
                return <div key={entry.id} className={`match-chat__line${entry.system ? ' match-chat__line--system' : ''}`}
                    style={open ? undefined : { opacity: opacity * (1 - distance * .12) }}>
                    {timestamp && <time dateTime={timestamp.toISOString()}>{timeFormat.format(timestamp)}</time>}
                    <span className="match-chat__message">
                        {entry.sender && <><strong>{entry.sender}</strong>{' '}</>}
                        <span>{entry.message}</span>
                    </span>
                </div>;
            })}
        </div>
        {open ? <form className="match-chat__composer" onSubmit={event => {
            event.preventDefault();
            void send(game);
        }}
            onKeyDown={event => {
                event.stopPropagation();
                if (event.key === 'Escape') onOpenChange(false);
                if (event.key === 'Enter' && event.target === input.current && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    if (event.repeat || pending.current) return;
                    if (draft.trim()) void send(true);
                    else onOpenChange(false);
                }
            }} onKeyUp={event => event.stopPropagation()}>
            <input ref={input} aria-label="Write a message" autoComplete="off" maxLength={maxLength}
                value={draft} onChange={event => setDraft(event.target.value)} placeholder="Write a message…" />
            <button type="submit" disabled={busy || sending || !draft.trim()}>Send</button>
            <button type="button" className="match-chat__close" aria-label="Close chat" onClick={() => onOpenChange(false)}>×</button>
        </form> : <button type="button" className="match-chat__toggle" onClick={() => onOpenChange(true)}>
            Chat {keyboard && <kbd>Enter</kbd>}
        </button>}
    </section>;
}
