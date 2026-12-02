import { getPremiumSkinId } from '../constants/flagSkins';
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { io } from 'socket.io-client';
import PregameGameBackground from '../components/PregameGameBackground';
import { normalizeBREntryFee, formatUsd } from '../constants/economy';
import { getOrCreatePresenceId } from '../utils/sitePresence';
import '../styles/ui.css';
import { API_URL } from '../utils/apiBase';
import BrandLogo from '../components/BrandLogo';
import { MatchScene } from '../components/MatchPresentation';
import '../game/surviv/survivBattleRoyale.css';
import { isPublicFreeModeEnabled } from '../utils/freeMode';

const MIN_PLAYERS = 5;
const MAX_PLAYERS = 10;

export default function BRLobby() {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, token } = useAuth();
    const socketRef = useRef(null);
    const joinedRef = useRef(false);
    const matchStartedRef = useRef(false);

    const variant = location.state?.variant || localStorage.getItem('selected_gamemode')?.replace('br-', '') || 'agar';
    const freePlay = !!user?.freePlay || (variant === 'surviv' && isPublicFreeModeEnabled());
    const entryFeeUsd = variant === 'surviv' && freePlay ? 10 : normalizeBREntryFee(
        location.state?.entryFeeUsd ?? localStorage.getItem('selected_entry_fee')
    );
    const brMode = `br-${variant}`;

    const [queueStatus, setQueueStatus] = useState(null);
    const [countdown, setCountdown] = useState(null);
    const [error, setError] = useState('');
    const [joining, setJoining] = useState(false);
    const [, setTick] = useState(0);

    const hideNames = localStorage.getItem('hide_player_names') === 'true';
    const matchNickname = hideNames ? ' ' : (location.state?.nickname || user?.username || 'Guest');

    useEffect(() => {
        const id = setInterval(() => setTick(t => t + 1), 1000);
        return () => clearInterval(id);
    }, []);

    useEffect(() => {
        document.title = 'Battle Royale Queue | Arenifi';
        if (!token) {
            navigate('/login');
            return;
        }

        localStorage.setItem('selected_gamemode', brMode);
        localStorage.setItem('selected_entry_fee', String(entryFeeUsd));

        const socket = io(API_URL, {
            auth: { token, presenceId: getOrCreatePresenceId() },
            transports: ['websocket', 'polling'],
            reconnection: true,
        });
        socketRef.current = socket;

        socket.on('connect', () => {
            if (joinedRef.current) return;
            joinedRef.current = true;
            setJoining(true);
            const skinKey = variant === 'surviv' ? 'selected_skin_surviv' : variant === 'slither' ? 'selected_skin' : 'selected_skin_agar';
            const preferredSkin = localStorage.getItem(skinKey) || '#c080ff';
            socket.emit('brJoinQueue', {
                variant,
                token,
                username: matchNickname,
                entryFeeUsd,
                publicFreeMode: variant === 'surviv' && freePlay,
                skinColor: preferredSkin,
                skinId: getPremiumSkinId(preferredSkin)
            });
        });

        socket.on('brQueueStatus', (status) => {
            setQueueStatus({ ...status, graceEndsAt: status.graceRemainingMs == null ? null : Date.now() + status.graceRemainingMs });
            setError('');
            setJoining(false);
        });

        socket.on('disconnect', () => {
            if (matchStartedRef.current) return;
            setQueueStatus(null);
            setJoining(false);
            setError('Connection lost. Return to the lobby and check your balance before rejoining.');
        });

        socket.on('brMatchCountdown', ({ seconds, prizePool, playerCount, variant: v }) => {
            matchStartedRef.current = true;
            const mode = `br-${v}`;
            localStorage.setItem('selected_gamemode', mode);
            localStorage.setItem('current_game_mode', mode);
            if (v === 'surviv') {
                navigate('/surviv-game', { state: { nickname: matchNickname, battleRoyale: true } });
                return;
            }
            const sec = Math.max(1, Math.ceil(Number(seconds) || 15));
            setCountdown({
                endsAt: Date.now() + sec * 1000,
                prizePool,
                playerCount,
            });
        });

        socket.on('brMatchStart', ({ variant: v }) => {
            matchStartedRef.current = true;
            const path = v === 'surviv' ? '/surviv-game' : v === 'slither' ? '/slither-game' : '/game';
            navigate(path, { state: { nickname: matchNickname, battleRoyale: true } });
        });

        socket.on('error', (msg) => {
            setError(typeof msg === 'string' ? msg : 'Queue error');
            setJoining(false);
            joinedRef.current = false;
        });

        return () => {
            if (!matchStartedRef.current) {
                socket.emit('brLeaveQueue');
            }
            socket.off();
            socket.disconnect();
            joinedRef.current = false;
        };
    }, [token, variant, entryFeeUsd, navigate, matchNickname, brMode, freePlay]);

    const leaveQueue = () => {
        if (!matchStartedRef.current) {
            socketRef.current?.emit('brLeaveQueue');
        }
        navigate('/pre-game', { state: { selectedMode: brMode } });
    };

    const playersInQueue = queueStatus?.playersInQueue ?? 0;
    const minPlayers = queueStatus?.minPlayers ?? (variant === 'surviv' ? 10 : MIN_PLAYERS);
    const maxPlayers = queueStatus?.maxPlayers ?? (variant === 'surviv' ? 25 : MAX_PLAYERS);
    const needMore = Math.max(0, minPlayers - playersInQueue);
    const fillPct = Math.min(100, (playersInQueue / minPlayers) * 100);

    const graceSecondsLeft = queueStatus?.graceEndsAt
        ? Math.max(0, Math.ceil((queueStatus.graceEndsAt - Date.now()) / 1000))
        : queueStatus?.graceRemainingMs != null
            ? Math.max(0, Math.ceil(queueStatus.graceRemainingMs / 1000))
            : null;

    const matchCountdownSec = countdown?.endsAt
        ? Math.max(0, Math.ceil((countdown.endsAt - Date.now()) / 1000))
        : null;

    return (
        <div className={`br-lobby-shell${variant === 'surviv' ? ' br-lobby-shell--surviv' : ''}`}>
            <PregameGameBackground
                mode={brMode}
                slitherColor={localStorage.getItem('selected_skin')}
                agarColor={localStorage.getItem('selected_skin_agar')}
                survivColor={localStorage.getItem('selected_skin_surviv')}
            />
            <nav className="topbar" style={{ width: '100%', zIndex: 2 }}>
                <div className="topbar-left">
                    <button type="button" className="logo" onClick={() => navigate('/pre-game')} aria-label="Arenifi home">
                        <BrandLogo responsive />
                    </button>
                </div>
            </nav>

            <div className="br-lobby-content">
                <MatchScene className="match-scene--enter" eyebrow={`Battle Royale · ${variant} · ${freePlay ? 'Free test' : formatUsd(entryFeeUsd)}`}
                    title={error ? 'Could not join the queue' : countdown ? 'Match Starting' : 'Searching for Players'}
                    description={error ? undefined : countdown ? 'Get ready — the zone closes in, and there is no cashout.' : `${minPlayers} players to start · up to ${maxPlayers} per match`}
                    tone={error ? 'error' : undefined} icon={error ? 'alert' : countdown ? 'clock' : 'radar'} motion={error ? 'settle' : 'pulse'}
                    footer={<><small>{freePlay ? 'Test match · No real SOL charged' : 'Last player standing wins'}</small>
                        <button className="btn btn-ghost" type="button" onClick={leaveQueue}>{countdown ? 'Leave Match' : 'Cancel Search'}</button></>}>
                    {error ? <p className="match-queue-warning" role="alert">{error}</p> : countdown ? <div className="match-queue-stats">
                        <div><small>Starts in</small><strong>{matchCountdownSec ?? '—'}s</strong></div>
                        <div><small>Prize pool · {countdown.playerCount} players</small><strong>${countdown.prizePool?.toFixed(2)}</strong></div>
                    </div> : queueStatus ? <>
                        <div className="match-queue-stats"><div><small>Players in queue</small><strong>{playersInQueue} <span>/ {maxPlayers}</span></strong></div></div>
                        {variant === 'surviv' ? <div className="sbr-lobby-slots" aria-hidden="true">
                            {Array.from({ length: maxPlayers }, (_, i) => <i key={i} className={i < playersInQueue ? 'is-filled' : ''} />)}
                        </div> : <div className="match-queue-meter" role="progressbar" aria-label="Players in queue" aria-valuemin={0} aria-valuemax={maxPlayers} aria-valuenow={playersInQueue}>
                            <span style={{ width: `${fillPct}%` }} />
                        </div>}
                        <p className="match-scene__detail" role="status">{graceSecondsLeft > 0
                            ? `Match starting in ${graceSecondsLeft}s — waiting for more players`
                            : needMore > 0 ? `Waiting for ${needMore} more player${needMore !== 1 ? 's' : ''} to start` : 'Minimum reached — filling lobby…'}</p>
                    </> : <p className="match-scene__detail" role="status">{joining ? 'Joining the matchmaking queue…' : 'Waiting for the server…'}</p>}
                    {!error && variant === 'surviv' && <p className="match-scene__detail match-queue-rules">One life · No cashout · Last survivor wins</p>}
                </MatchScene>
            </div>
        </div>
    );
}
