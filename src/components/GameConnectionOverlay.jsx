import { useEffect, useState } from 'react';
import { getArenaConnectionPhase } from '../utils/arenaConnectionPhase';
import { MatchProgressRail, MatchScene } from './MatchPresentation';

const steps = [['Connect', 'link'], ['Check entry', 'shield'], ['Enter arena', 'arrow']];
const copy = {
    prepare: { title: 'Loading arena', text: 'Getting the game ready on this device.', icon: 'layers', step: -1 },
    connect: { title: 'Connecting to the arena', text: 'Opening a connection to the game server.', icon: 'radar', step: 0 },
    entry: { title: 'Checking your entry', text: 'Waiting for the server to confirm your session.', icon: 'shield', step: 1 },
    sync: { title: 'Getting the arena ready', text: 'Syncing your match. You’ll enter automatically.', icon: 'arrow', step: 2 },
    reconnect: { title: 'Reconnecting to your match', text: 'We’re trying to restore your connection automatically.', icon: 'link', tone: 'warning', step: 0 },
    error: { title: 'Could not join the arena', icon: 'alert', tone: 'error' },
};

export default function GameConnectionOverlay({
    active,
    connected,
    ready,
    reconnecting = false,
    preparing = false,
    modeLabel = 'Arenifi arena',
    progressMessage = '',
    reconnectMessage,
    error = '',
    onExit,
}) {
    const [longWait, setLongWait] = useState(false);
    const [showExit, setShowExit] = useState(false);
    const canExit = Boolean(onExit);
    useEffect(() => {
        setLongWait(false);
        setShowExit(false);
        if (!active || preparing || error) return undefined;
        const hint = window.setTimeout(() => setLongWait(true), 5000);
        const exit = canExit ? window.setTimeout(() => setShowExit(true), 10_000) : null;
        return () => { window.clearTimeout(hint); window.clearTimeout(exit); };
        // The timer is scoped to the current connection attempt, not the callback or progress text.
    }, [active, connected, preparing, error, canExit]);

    if (!active) return null;

    const phase = getArenaConnectionPhase({ connected, ready, reconnecting, preparing, error, progressMessage });
    const status = copy[phase];
    const detail = phase === 'entry' && progressMessage !== 'Checking your match…' ? progressMessage : '';
    const note = longWait && !error ? 'Still working… you don’t need to refresh.' : '';
    return <div className={`game-connection-overlay match-stage-backdrop${preparing ? ' match-stage-backdrop--fixed' : ''}`} data-phase={phase}>
        <MatchScene eyebrow={modeLabel} title={status.title} description={error ? undefined : (reconnecting && reconnectMessage) || status.text}
            tone={status.tone} icon={status.icon} motion={error ? 'settle' : 'pulse'}
            footer={(note || ((error || showExit) && onExit)) ? <>
                {note && <small>{note}</small>}
                {(error || showExit) && onExit && <button type="button" className="btn btn-ghost" onClick={onExit}>Back to pregame</button>}
            </> : undefined}>
            <div className="arena-connection-status" role={error ? 'alert' : 'status'}>
                {error ? error : <MatchProgressRail label="Arena loading progress" steps={steps} current={status.step} />}
                {detail && detail !== status.title && <p className="match-scene__detail">{detail}</p>}
            </div>
        </MatchScene>
    </div>;
}
