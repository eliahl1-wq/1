import React, { useEffect, useState } from 'react';
import './survivBattleRoyale.css';
import { playSurvivMatchCue } from '../../audio/synthSounds.js';
import { MatchScene } from '../../components/MatchPresentation';

export default function SurvivBRHud({ stateRef, alive, kills = 0, outsideZone = false, result, onLobby, onQueue, highlightAction }) {
    const [now, setNow] = useState(() => performance.now());
    useEffect(() => {
        const timer = setInterval(() => setNow(performance.now()), 200);
        return () => clearInterval(timer);
    }, []);
    const state = stateRef.current || {};
    const elapsed = Math.max(0, now - (state.receivedAt || now));
    const zone = state.zone;
    const countdown = Math.max(0, Math.ceil(((state.countdownRemainingMs || 0) - elapsed) / 1000));
    const phaseSeconds = Math.max(0, Math.ceil(((zone?.shrinking ? zone.endsInMs : zone?.startsInMs) || 0) / 1000 - elapsed / 1000));
    const waiting = state.matchStatus === 'countdown';
    const phaseKey = `${zone?.phase || 1}:${zone?.shrinking ? 'moving' : 'waiting'}`;
    const won = result?.placement === 1;
    useEffect(() => {
        if (waiting && countdown > 0 && countdown <= 3) playSurvivMatchCue('countdown');
    }, [waiting, countdown]);
    useEffect(() => {
        if (!waiting && zone && !result) playSurvivMatchCue(zone.phase === 1 && !zone.shrinking ? 'start' : 'zone');
    }, [waiting, phaseKey]);
    useEffect(() => { if (won) playSurvivMatchCue('victory'); }, [won]);
    return <>
        {!result && !waiting && <div className={`sbr-zone-status${zone?.shrinking || zone?.final ? ' is-closing' : ''}`}>
            <div className="sbr-survivors"><strong>{alive}</strong><small>ALIVE</small></div>
            <span className="sbr-zone-glyph" aria-hidden="true" />
            <div><small>{zone?.final ? 'FINAL STAND' : zone?.shrinking ? 'RED ZONE ADVANCING' : 'NEXT SAFE ZONE'}</small>
                <strong>{zone?.final ? 'No safe ground' : `${phaseSeconds}s`} <span>· {kills} ELIMS</span></strong></div>
            <span className="sbr-pot">${Number(state.prizePool || 0).toFixed(2)}<small>WINNER POT</small></span>
        </div>}
        {!result && !waiting && !outsideZone && zone && <div key={phaseKey} className="sbr-announcement" role="status">
            {zone.shrinking ? 'Red zone is moving. Get to safety.' : zone.phase === 1 ? 'Loot up. Last survivor wins.' : 'Next safe zone marked on your map.'}
        </div>}
        {!result && !waiting && alive > 0 && alive <= 5 && <div className="sbr-final-players" key={alive}>{alive === 2 ? 'FINAL DUEL' : `${alive} SURVIVORS LEFT`}</div>}
        {waiting && !result && <div className="sbr-countdown match-stage-backdrop">
            <MatchScene className="match-scene--enter" eyebrow="Surviv · Battle Royale" title="Match starting" icon="clock" motion="pulse"
                description="One life. Make it count." footer={<small>Loot gear · Stay inside the safe zone · Be the last survivor</small>}>
                <div className="match-queue-stats">
                    <div><small>Starts in</small><strong key={countdown}>{countdown || 'GO'}</strong></div>
                    <div><small>Winner pot · {state.playerCount} survivors</small><strong>${Number(state.prizePool || 0).toFixed(2)}</strong></div>
                </div>
            </MatchScene>
        </div>}
        {result && <div className="sbr-result-backdrop match-stage-backdrop" role="dialog" aria-label="Surviv Battle Royale result">
            <MatchScene className="sbr-result match-scene--enter" eyebrow="Surviv · Battle Royale" icon={won ? 'crown' : 'flag'}
                motion={won ? 'celebrate' : 'settle'} tone={won ? 'win' : result.cancelled ? undefined : 'loss'}
                title={won ? 'Last Survivor' : result.cancelled ? 'Match Ended' : 'Eliminated'}
                description={won ? 'The island is yours.' : result.cancelled ? result.refunded ? 'No survivor remained. Entries have been refunded.' : 'No survivor remained. Contact support about your entry.' : result.reason === 'red_zone' ? 'Caught by the red zone.' : 'One round ends. Your next starts here.'}
                footer={<div className="match-footer-actions"><button className="btn btn-primary" type="button" onClick={onQueue} disabled={won && !result.confirmed && !result.payoutError}>Find another match</button><button className="btn btn-ghost" type="button" onClick={onLobby}>Back to lobby</button></div>}>
                <div className="match-queue-stats">
                    {result.placement && <div><small>Placement</small><strong>#{result.placement}</strong></div>}
                    <div><small>Eliminations</small><strong>{result.kills || 0}</strong></div>
                    <div><small>Players</small><strong>{result.playerCount || state.playerCount || 0}</strong></div>
                    <div><small>{won ? 'Your prize' : 'Winner pot'}</small><strong>${Number(won ? result.amount ?? state.prizePool : state.prizePool || 0).toFixed(2)}</strong></div>
                </div>
                {won && <p className="match-scene__detail sbr-payout-note" role="status">{result.payoutError ? 'Payout needs attention. Contact support.' : result.confirmed ? result.simulated ? 'Test match — no real money paid.' : 'Prize sent to your wallet.' : 'Confirming your prize…'}</p>}
                {highlightAction}
            </MatchScene>
        </div>}
    </>;
}
