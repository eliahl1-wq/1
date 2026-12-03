import { useEffect, useRef, useState } from 'react';
import '../styles/matchChat.css';

export const CHAT_TTL_MS = 12000;
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

export default function MatchChat({
    messages, onSend, open, onOpenChange, busy = false, maxLength = 180, game = false, keyboard = false,
}) {
    const [draft, setDraft] = useState('');
    const [sending, setSending] = useState(false);
    const [, refreshClock] = useState(0);
    const input = useRef(null);
    const pending = useRef(false);
    const now = Date.now();
    const recent = messages.filter(message => now - (message.receivedAt ?? message.sentAt) < CHAT_TTL_MS).slice(-6);
    const hasRecent = recent.length > 0;

    useEffect(() => {
        if (!hasRecent) return;
        const timer = window.setInterval(() => refreshClock(value => value + 1), 250);
        return () => window.clearInterval(timer);
    }, [hasRecent]);

    useEffect(() => {
        if (open) input.current?.focus({ preventScroll: true });
    }, [open]);

    const submit = async event => {
        event.preventDefault();
        const text = draft.trim();
        if (!text || busy || pending.current) return;
        pending.current = true;
        setSending(true);
        try {
            if (await onSend(text)) {
                setDraft(current => current === draft ? '' : current);
                if (game) onOpenChange(false);
            }
        } finally {
            pending.current = false;
            setSending(false);
        }
    };

    return <section className={`match-chat${game ? ' match-chat--in-game' : ''}`} aria-label="Match chat">
        <div className="match-chat__log" role="log" aria-label="Recent messages">
            {recent.map((entry, index) => {
                const age = Math.max(0, now - (entry.receivedAt ?? entry.sentAt));
                const opacity = Math.max(0, Math.min(1, (CHAT_TTL_MS - age) / 3000));
                const distance = recent.length - 1 - index;
                const timestamp = Number.isFinite(entry.sentAt) ? new Date(entry.sentAt) : null;
                return <div key={entry.id} className={`match-chat__line${entry.system ? ' match-chat__line--system' : ''}`}
                    style={{ opacity: opacity * (1 - distance * .12) }}>
                    {timestamp && <time dateTime={timestamp.toISOString()}>{timeFormat.format(timestamp)}</time>}
                    <span className="match-chat__message">
                        {entry.sender && <><strong>{entry.sender}</strong>{' '}</>}
                        <span>{entry.message}</span>
                    </span>
                </div>;
            })}
        </div>
        {open ? <form className="match-chat__composer" onSubmit={submit}
            onKeyDown={event => {
                event.stopPropagation();
                if (event.key === 'Escape') onOpenChange(false);
            }} onKeyUp={event => event.stopPropagation()}>
            <input ref={input} aria-label="Write a message" autoComplete="off" maxLength={maxLength}
                value={draft} onChange={event => setDraft(event.target.value)} placeholder="Write a message…" />
            <button type="submit" disabled={busy || sending || !draft.trim()}>Send</button>
            <button type="button" className="match-chat__close" aria-label="Close chat" onClick={() => onOpenChange(false)}>×</button>
        </form> : <button type="button" className="match-chat__toggle" onClick={() => onOpenChange(true)}>
            Chat {keyboard && <kbd>T</kbd>}
        </button>}
    </section>;
}
