
import { useCallback, useEffect, useRef, useState } from 'react';
import { getChatBubbleLayout } from '../game/chatBubbleLayout.js';
import MatchChat from './MatchChat';

// Keep source ASCII-only so deployment tooling cannot corrupt UTF-8 emoji bytes.
export const EMOTES = [
    { id: 'smile', value: '\u{1F604}', label: 'Smile' },
    { id: 'laugh', value: '\u{1F602}', label: 'Laugh' },
    { id: 'cry', value: '\u{1F62D}', label: 'Cry' },
    { id: 'angry', value: '\u{1F621}', label: 'Angry' },
    { id: 'question', value: '?', label: 'Confused' },
    { id: 'thumbs-up', value: '\u{1F44D}', label: 'Thumbs up' },
    { id: 'thumbs-down', value: '\u{1F44E}', label: 'Thumbs down' },
    { id: 'skull', value: '\u{1F480}', label: 'Defeated' },
].map(emote => ({ ...emote, image: '/emotes/' + emote.id + '.webp' }));

const EMOTE_BY_VALUE = new Map(EMOTES.map((emote) => [emote.value, emote]));
const EMOTE_IMAGE_CACHE = new Map();

export function drawGameEmote(ctx, value, x, y, size = 40) {
    const emote = EMOTE_BY_VALUE.get(value);
    if (!emote?.image || typeof Image === 'undefined') return false;
    let image = EMOTE_IMAGE_CACHE.get(emote.id);
    if (!image) {
        image = new Image();
        image.decoding = 'async';
        image.src = emote.image;
        EMOTE_IMAGE_CACHE.set(emote.id, image);
    }
    if (!image.complete || !image.naturalWidth) return false;
    ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
    return true;
}

export function drawChatBubble(ctx, text, x, y, size = 12) {
    if (!text) return;

    ctx.save();
    ctx.font = `bold ${size}px "Inter", "Segoe UI", Arial, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    const { lines, lineHeight, bubbleWidth, bubbleHeight } = getChatBubbleLayout(ctx, text, size);
    if (!lines.length) { ctx.restore(); return; }
    const rectX = x - bubbleWidth / 2;
    const rectY = y - bubbleHeight / 2;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = Math.max(2, size * 0.77);
    ctx.shadowOffsetY = Math.max(1, size * 0.3);
    ctx.fillStyle = 'rgba(8, 12, 18, 0.9)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = Math.max(0.5, size * 0.08);

    const radius = Math.max(2, size * 0.46);
    ctx.beginPath();
    ctx.moveTo(rectX + radius, rectY);
    ctx.lineTo(rectX + bubbleWidth - radius, rectY);
    ctx.quadraticCurveTo(rectX + bubbleWidth, rectY, rectX + bubbleWidth, rectY + radius);
    ctx.lineTo(rectX + bubbleWidth, rectY + bubbleHeight - radius);
    ctx.quadraticCurveTo(rectX + bubbleWidth, rectY + bubbleHeight, rectX + bubbleWidth - radius, rectY + bubbleHeight);
    ctx.lineTo(rectX + radius, rectY + bubbleHeight);
    ctx.quadraticCurveTo(rectX, rectY + bubbleHeight, rectX, rectY + bubbleHeight - radius);
    ctx.lineTo(rectX, rectY + radius);
    ctx.quadraticCurveTo(rectX, rectY, rectX + radius, rectY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const ptrSize = Math.max(2, size * 0.38);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(8, 12, 18, 0.9)';
    ctx.beginPath();
    ctx.moveTo(x - ptrSize, rectY + bubbleHeight);
    ctx.lineTo(x + ptrSize, rectY + bubbleHeight);
    ctx.lineTo(x, rectY + bubbleHeight + ptrSize);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    const firstLineY = y - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, index) => ctx.fillText(line, x, firstLineY + index * lineHeight));
    ctx.restore();
}
export default function GameSocialOverlay({ socket, disabled = false, mobile = false, hideNames = false, surviv = false, onEmote, onChat }) {
    const [chatOpen, setChatOpen] = useState(false);
    const [messages, setMessages] = useState([]);
    const [olderBefore, setOlderBefore] = useState(null);
    const historyReads = useRef({ loading: false, initialized: false });
    const [wheelOpen, setWheelOpen] = useState(false);
    const [selected, setSelected] = useState(-1);
    const wheelOpenRef = useRef(false);
    const selectedRef = useRef(-1);

    const closeWheel = useCallback((send = true) => {
        if (!wheelOpenRef.current) return;
        const index = selectedRef.current;
        wheelOpenRef.current = false;
        selectedRef.current = -1;
        setWheelOpen(false);
        setSelected(-1);
        if (send && index >= 0 && socket?.connected) {
            socket.emit('gameEmote', { emote: EMOTES[index].value });
        }
    }, [socket]);

    const append = useCallback((entries, historical = false) => {
        const receivedAt = Date.now();
        setMessages(current => {
            const byId = new Map(current.map(entry => [entry.id, entry]));
            for (const entry of entries) {
                if (!byId.has(entry.id)) {
                    byId.set(entry.id, { ...entry, receivedAt: historical ? entry.sentAt : receivedAt });
                }
            }
            return [...byId.values()].sort((a, b) => (a.sentAt ?? a.receivedAt) - (b.sentAt ?? b.receivedAt));
        });
    }, []);

    const loadHistory = useCallback(before => {
        const read = historyReads.current;
        if (!socket?.connected || read.loading) return;
        read.loading = true;
        socket.timeout(4000).emit('gameChatHistory', { before }, (error, page) => {
            if (read !== historyReads.current) return;
            read.loading = false;
            if (error || !Array.isArray(page?.entries)) return;
            append(page.entries.map(entry => ({ ...entry, system: !entry.playerId })), true);
            if (before != null || !read.initialized) setOlderBefore(page.before);
            read.initialized = true;
        });
    }, [socket, append]);

    useEffect(() => {
        if (!socket) return undefined;
        const handleChatMessage = (message) => {
            if (!message?.playerId || !message?.message) return;
            append([message]);
            onChat?.(message);
        };
        const handleKills = entries => append(entries.map(entry => ({ ...entry, system: true })));
        const handleKill = entry => handleKills([entry]);
        const handleSurvivTick = tick => {
            if (tick.killFeed?.length) handleKills(tick.killFeed);
        };
        const handleEmoteEvent = (payload) => {
            if (payload?.playerId && payload?.emote) onEmote?.(payload);
        };
        const clear = () => {
            historyReads.current = { loading: false, initialized: false };
            setOlderBefore(null);
            setMessages([]);
        };
        clear();
        if (!mobile) {
            socket.on('gameChatMessage', handleChatMessage);
            socket.on('gameKillFeed', handleKill);
            if (surviv) socket.on('survivTick', handleSurvivTick);
        }
        socket.on('gameEmote', handleEmoteEvent);
        socket.on('disconnect', clear);
        return () => {
            socket.off('gameChatMessage', handleChatMessage);
            socket.off('gameKillFeed', handleKill);
            if (surviv) socket.off('survivTick', handleSurvivTick);
            socket.off('gameEmote', handleEmoteEvent);
            socket.off('disconnect', clear);
        };
    }, [socket, onEmote, onChat, surviv, append, mobile]);

    useEffect(() => {
        if (chatOpen && !disabled && !mobile) loadHistory(null);
    }, [chatOpen, disabled, loadHistory, mobile]);

    useEffect(() => {
        if (disabled || mobile) return undefined;
        const updateSelection = (event) => {
            if (!wheelOpenRef.current) return;
            const dx = event.clientX - window.innerWidth / 2;
            const dy = event.clientY - window.innerHeight / 2;
            const distance = Math.hypot(dx, dy);
            const index = distance < 35
                ? -1
                : Math.round((Math.atan2(dy, dx) + Math.PI * 2) / (Math.PI * 2 / EMOTES.length)) % EMOTES.length;
            selectedRef.current = index;
            setSelected(index);
        };
        const onKeyDown = (event) => {
            if (event.repeat && event.key.toLowerCase() !== 'y') return;
            const key = event.key.toLowerCase();
            const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
            if (key === 't' && !typing) {
                event.preventDefault();
                event.stopImmediatePropagation();
                closeWheel(false);
                setChatOpen(true);
            } else if (key === 'escape' && chatOpen) {
                event.preventDefault();
                event.stopImmediatePropagation();
                setChatOpen(false);
            } else if (key === 'y' && !typing && !chatOpen) {
                event.preventDefault();
                event.stopImmediatePropagation();
                if (!wheelOpenRef.current) {
                    wheelOpenRef.current = true;
                    setWheelOpen(true);
                }
            }
        };
        const onKeyUp = (event) => {
            if (event.key.toLowerCase() !== 'y' || !wheelOpenRef.current) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            closeWheel(true);
        };
        const onBlur = () => closeWheel(false);
        window.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('keyup', onKeyUp, true);
        window.addEventListener('mousemove', updateSelection, true);
        window.addEventListener('blur', onBlur);
        return () => {
            window.removeEventListener('keydown', onKeyDown, true);
            window.removeEventListener('keyup', onKeyUp, true);
            window.removeEventListener('mousemove', updateSelection, true);
            window.removeEventListener('blur', onBlur);
        };
    }, [chatOpen, closeWheel, disabled, mobile]);

    const submitChat = message => {
        if (!socket?.connected) return false;
        socket.emit('gameChatSend', { message });
        return true;
    };

    if (disabled || mobile) return null;

    const chatEntries = messages.map(entry => {
        const name = value => String(value ?? '').trim() || '???';
        if (!entry.system) return { ...entry, sender: hideNames ? '???' : name(entry.sender) };
        // A running older server and its chat history can still send "Bot"
        // instead of the anonymous label used by the current server.
        const killName = value => /^bot$/i.test(name(value)) ? '???' : name(value);
        const victim = hideNames ? '???' : killName(entry.victim);
        const killer = hideNames ? '???' : killName(entry.killer);
        const environmental = entry.environmental ?? (surviv && entry.killer === 'Zone');
        const hasKiller = entry.killer && !environmental;
        const result = hasKiller
            ? `${killer} eliminated ${victim}`
            : `${victim} was eliminated`;
        const source = entry.weapon?.replaceAll('_', ' ');
        return {
            ...entry,
            sentAt: entry.sentAt ?? entry.receivedAt,
            message: source ? `${result} · ${source}` : result,
        };
    });

    return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 9500, fontFamily: 'Inter, system-ui, sans-serif' }}>
            <MatchChat messages={chatEntries} onSend={submitChat} open={chatOpen}
                onOpenChange={value => { if (value) closeWheel(false); setChatOpen(value); }}
                onLoadOlder={olderBefore == null ? undefined : () => loadHistory(olderBefore)} game keyboard={!mobile} />

            {wheelOpen && (
                <div style={{ position: 'absolute', left: '50%', top: '50%', width: 250, height: 250, transform: 'translate(-50%, -50%)', borderRadius: '50%', background: 'radial-gradient(circle, rgba(8,12,18,.2) 0 23%, rgba(8,12,18,.9) 24% 100%)', border: '1px solid rgba(255,255,255,.18)', boxShadow: '0 20px 70px rgba(0,0,0,.55)' }}>
                    {EMOTES.map((emote, index) => {
                        const angle = index * Math.PI * 2 / EMOTES.length;
                        const active = selected === index;
                        return (
                            <div key={emote.id} title={emote.label} style={{  position: 'absolute', left: '50%', top: '50%', width: 48, height: 48, transform: `translate(-50%, -50%) translate(${Math.cos(angle) * 88}px, ${Math.sin(angle) * 88}px) scale(${active ? 1.24 : 1})`, display: 'grid', placeItems: 'center', borderRadius: '50%', fontSize: 28, fontFamily: '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif', background: active ? 'rgba(20,241,149,.25)' : 'rgba(255,255,255,.06)', border: active ? '2px solid #14f195' : '1px solid rgba(255,255,255,.08)', transition: 'transform 80ms, background 80ms'  }}>
                                {emote.image
                                    ? <img src={emote.image} alt={emote.label} draggable="false" style={{ position: 'absolute', left: '50%', top: '50%', width: 44, height: 44, objectFit: 'contain', objectPosition: 'center', transform: 'translate(-50%, -50%)', display: 'block', filter: active ? 'drop-shadow(0 0 7px rgba(20,241,149,.65))' : 'none' }} />
                                    : emote.value}
                            </div>
                        );
                    })}
                    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: 'rgba(255,255,255,.55)', fontSize: 10, fontWeight: 850, textAlign: 'center' }}>RELEASE<br />TO SEND</div>
                </div>
            )}

        </div>
    );
}

