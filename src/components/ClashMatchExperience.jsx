import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatClashPayout, getClashOutcome, getClashWinPayout } from '../utils/clashResult';
import { MatchIcon as ClashIcon, MatchProgressRail, MatchSignal } from './MatchPresentation';
import '../styles/clashMatchExperience.css';

export { ClashIcon };

const steps = [['Set up', 'link'], ['Confirm start', 'flag'], ['In Clash', 'sword'], ['Result', 'crown']];

export function ClashProgress({ state, reviewing }) {
    const current = ({ ready: 0, baseline: 1, armed: 1, battle: reviewing ? 3 : 2 })[state] ?? 3;
    return <MatchProgressRail className="clash-progress" steps={steps} current={current} />;
}

export function ClashSearchCard({ format, elapsed, busy, onCancel }) {
    return <div className="clash-search-card">
        <MatchSignal icon="radar" compact motion="pulse" />
        <div className="clash-search-copy">
            <strong role="status">Searching {format}</strong>
            <p>Keep this lobby open for the ready check.</p>
        </div>
        <div className="clash-search-meta">
            <span className="external-clock">{elapsed}</span>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={onCancel}>Cancel</button>
        </div>
    </div>;
}

const outcomes = {
    win: ['Victory', 'crown', 'You won the battle.'],
    loss: ['Defeat', 'flag', 'Your opponent won this one.'],
    draw: ['Draw', 'shield', 'The battle ended level.'],
};
const terminal = {
    completed: ['Match complete', 'check', 'The match has ended.'],
    disputed: ['Needs review', 'shield', 'No winner has been recorded.'],
    expired: ['Match expired', 'clock', 'The match window closed without a confirmed result.'],
    cancelled: ['Match cancelled', 'flag', 'No result was recorded.'],
};
const reasons = {
    mutual_abort: 'Both players agreed to abort. No result was recorded.',
    ambiguous_evidence: 'Arenifi found more than one candidate battle, or the logs disagreed. No winner was selected.',
    battle_already_claimed: 'This battle has already been counted in another room.',
    start_not_confirmed: 'Both players did not confirm the start in time.',
    stake_unavailable: 'A stake could not be funded. No payment was submitted for this match.',
};
const paidMessages = {
    awaiting_review: ['Settlement needs review', 'This match could not be settled automatically. Arenifi is checking it.'],
    processing: ['Settlement in progress', 'The result is verified. This screen updates automatically once the transfer is final on Solana.'],
    refund_pending: ['Refund pending', 'Any confirmed stake will be returned after funding has been reconciled.'],
    refund_fee_buffer_required: ['Refund pending', 'Your full stake is reserved. The escrow needs a network fee buffer before the refund can be sent.'],
    refunded: ['Refund complete', 'Confirmed stakes were returned. No platform fee was taken.'],
    no_funds: ['No SOL collected', 'No confirmed stake was received for this match.'],
    funding_review: ['Funding needs review', 'A transfer is not fully reconciled. Do not send a second payment.'],
    settlement_review: ['Settlement needs review', 'Arenifi is checking the transaction. Do not retry the payment.'],
    settled: ['Settlement finalized', 'The winner’s payout was confirmed on Solana.'],
};

function AnimatedPayout({ amount, stake }) {
    const profit = Number.isSafeInteger(stake) && amount >= stake ? amount - stake : null;
    const target = profit ?? amount;
    const [shown, setShown] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? target : 0);
    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setShown(target);
            return;
        }
        let frame;
        let first;
        const tick = time => {
            first ??= time;
            const progress = Math.min(1, (time - first) / 1450);
            setShown(progress === 1 ? target : Math.floor(target * (1 - (1 - progress) ** 2)));
            if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [target]);
    return <section className="clash-result-payout" aria-label={`Settled payout: ${formatClashPayout(amount)} SOL`}>
        <span className="clash-payout-icon"><ClashIcon name="coins" size={22} /></span>
        <div><small>{profit === null ? 'Payout settled' : 'Match profit'}</small>
            <strong aria-hidden="true">+{formatClashPayout(shown)} <span>SOL</span></strong>
            {profit !== null && <small>{formatClashPayout(amount)} SOL paid out, including stake</small>}</div>
    </section>;
}

export function ClashResultScreen({ match, self, format, back }) {
    const outcome = getClashOutcome(match, self);
    const [headline, icon, defaultCopy] = outcomes[outcome] || terminal[match.state] || ['Match ended', 'flag', 'No result was recorded.'];
    const players = [match.players?.find(player => player.id === self), match.players?.find(player => player.id !== self)];
    const scores = players.map(player => match.result?.scores?.[player?.id]);
    const hasScore = outcome !== 'neutral' && scores.every(score => Number.isInteger(score) && score >= 0);
    const payout = getClashWinPayout(match, self);
    const paidStatus = paidMessages[match.paid?.status];
    const heading = useRef(null);
    useEffect(() => {
        window.scrollTo(0, 0);
        heading.current?.focus({ preventScroll: true });
    }, [match.id]);

    return <section className="clash-result-scene match-outcome" data-tone={outcome} aria-labelledby="clash-result-title" data-outcome={outcome}>
        <div className="clash-result-hero">
            <div className="clash-result-stripes" aria-hidden="true" />
            <MatchSignal className="clash-result-emblem" icon={icon} motion={outcome === 'win' ? 'celebrate' : 'settle'} />
            <div className="clash-result-copy">
                <span className="external-kicker">{outcome !== 'neutral' ? 'Official match verified' : 'Clash Royale · Match report'}</span>
                <h2 id="clash-result-title" ref={heading} tabIndex={-1}>{headline}</h2>
                <p>{reasons[match.reason] || defaultCopy}</p>
            </div>
        </div>
        {payout !== null && <AnimatedPayout key={match.id} amount={payout} stake={match.paid?.stakeLamports} />}
        {hasScore && <div className="clash-result-scoreboard" aria-label={`Final score: you ${scores[0]}, opponent ${scores[1]}`}>
            {players.map((player, index) => <div key={player.id} className={`clash-score-side${player.id === match.result.winnerId ? ' is-winner' : ''}`}>
                <div><small>{index === 0 ? 'You' : 'Opponent'}</small><strong>{player.name}</strong></div>
                <strong className="clash-score-number">{scores[index]}<ClashIcon name="crown" size={16} /></strong>
            </div>)}
        </div>}
        {paidStatus && payout === null && <div className="clash-paid-status" role="status" data-payment={match.paid.status}>
            <ClashIcon name={['settled', 'refunded', 'no_funds'].includes(match.paid.status) ? 'check' : 'clock'} size={21} />
            <div><strong>{paidStatus[0]}</strong><p>{paidStatus[1]}</p></div>
        </div>}
        <footer className="clash-result-footer">
            <div><strong>{format}</strong><small>{match.entry === 'sol'
                ? (Number.isSafeInteger(match.paid?.stakeUsd) ? `SOL match · $${match.paid.stakeUsd} entry` : 'SOL match')
                : 'Free Demo'}{outcome !== 'neutral' ? ' · Confirmed by both battle logs' : ''}</small></div>
            <Link className="btn btn-primary" to={back}>Back to matchmaking</Link>
        </footer>
    </section>;
}
