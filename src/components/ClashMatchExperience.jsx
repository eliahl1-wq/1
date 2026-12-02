import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatClashPayout, getClashOutcome, getClashWinPayout } from '../utils/clashResult';
import '../styles/clashMatchExperience.css';

const paths = {
    crown: 'M3 8l5 4 4-7 4 7 5-4-2 10H5L3 8Zm3 13h12',
    sword: 'M20 4l-1 6-9 9-5-5 9-9 6-1ZM4 17l3 3m-4 1 4-4',
    flag: 'M5 21V4m0 1c5-5 9 4 14 0v11c-5 4-9-5-14 0',
    check: 'm5 12 4 4L19 6',
    clock: 'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    chat: 'M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.5-3A7.5 7.5 0 1 1 20 11.5Z',
    link: 'M10 14l4-4m-6 7-1 1a3 3 0 0 1-4-4l4-4m9-3 1-1a3 3 0 0 1 4 4l-4 4',
    shield: 'M12 22S5 19 5 13V5l7-3 7 3v8c0 6-7 9-7 9Zm-3-10 2 2 4-4',
    coins: 'M3 8c0 2 4 3 9 3s9-1 9-3-4-3-9-3-9 1-9 3Zm0 0v4c0 2 4 3 9 3s9-1 9-3V8M3 12v4c0 2 4 3 9 3s9-1 9-3v-4',
    radar: 'M12 12 18 6m3 6a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-5 0a4 4 0 1 1-4-4',
};

export function ClashIcon({ name, size = 18, className }) {
    return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={paths[name]} />
    </svg>;
}

const steps = [['Set up', 'link'], ['Confirm start', 'flag'], ['In Clash', 'sword'], ['Result', 'crown']];

export function ClashProgress({ state, reviewing }) {
    const current = ({ ready: 0, baseline: 1, armed: 1, battle: reviewing ? 3 : 2 })[state] ?? 3;
    return <ol className="clash-progress" aria-label="Match progress">
        {steps.map(([label, icon], index) => <li key={label} data-step={index === current ? 'current' : index < current ? 'done' : 'next'}
            aria-current={index === current ? 'step' : undefined}>
            <span className="clash-step-icon"><ClashIcon size={16} name={index < current ? 'check' : icon} /></span>
            <span>{label}</span>
        </li>)}
    </ol>;
}

export function ClashSearchCard({ format, elapsed, busy, onCancel }) {
    return <div className="clash-search-card">
        <span className="clash-search-radar"><ClashIcon name="radar" size={23} /></span>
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
};
const sparks = [[-77, -49], [-47, -58], [-91, -15], [-67, 25], [-34, 24], [33, 29], [72, 22], [83, -24], [63, -61], [29, -59], [-14, -66]];

function AnimatedPayout({ amount }) {
    const [shown, setShown] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? amount : 0);
    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setShown(amount);
            return;
        }
        let frame;
        let first;
        const tick = time => {
            first ??= time;
            const progress = Math.min(1, (time - first) / 850);
            setShown(progress === 1 ? amount : Math.floor(amount * (1 - (1 - progress) ** 3)));
            if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [amount]);
    return <section className="clash-result-payout" aria-label={`Settled payout: ${formatClashPayout(amount)} SOL`}>
        <span className="clash-payout-icon"><ClashIcon name="coins" size={22} /></span>
        <div><small>Payout settled</small><strong aria-hidden="true">+{formatClashPayout(shown)} <span>SOL</span></strong></div>
    </section>;
}

export function ClashResultScreen({ match, self, format, back }) {
    const outcome = getClashOutcome(match, self);
    const [headline, icon, defaultCopy] = outcomes[outcome] || terminal[match.state] || ['Match ended', 'flag', 'No result was recorded.'];
    const players = [match.players?.find(player => player.id === self), match.players?.find(player => player.id !== self)];
    const scores = players.map(player => match.result?.scores?.[player?.id]);
    const hasScore = outcome !== 'neutral' && scores.every(score => Number.isInteger(score) && score >= 0);
    const payout = getClashWinPayout(match, self);
    const heading = useRef(null);
    useEffect(() => {
        window.scrollTo(0, 0);
        heading.current?.focus({ preventScroll: true });
    }, [match.id]);

    return <section className={`clash-result-scene clash-result-scene--${outcome}`} aria-labelledby="clash-result-title" data-outcome={outcome}>
        <div className="clash-result-hero">
            <div className="clash-result-stripes" aria-hidden="true" />
            <div className="clash-result-emblem" aria-hidden="true">
                {outcome === 'win' && sparks.map(([x, y], i) => <i key={i} style={{ '--spark-x': `${x}px`, '--spark-y': `${y}px`, '--spark-delay': `${i * 22}ms` }} />)}
                <span><ClashIcon name={icon} size={39} /></span>
            </div>
            <div className="clash-result-copy">
                <span className="external-kicker">{outcome !== 'neutral' ? 'Official match verified' : 'Clash Royale · Match report'}</span>
                <h2 id="clash-result-title" ref={heading} tabIndex={-1}>{headline}</h2>
                <p>{reasons[match.reason] || defaultCopy}</p>
            </div>
        </div>
        {hasScore && <div className="clash-result-scoreboard" aria-label={`Final score: you ${scores[0]}, opponent ${scores[1]}`}>
            {players.map((player, index) => <div key={player.id} className={`clash-score-side${player.id === match.result.winnerId ? ' is-winner' : ''}`}>
                <div><small>{index === 0 ? 'You' : 'Opponent'}</small><strong>{player.name}</strong></div>
                <strong className="clash-score-number">{scores[index]}<ClashIcon name="crown" size={16} /></strong>
            </div>)}
        </div>}
        {payout !== null && <AnimatedPayout amount={payout} />}
        <footer className="clash-result-footer">
            <div><strong>{format}</strong><small>{match.entry === 'sol' ? 'SOL match' : 'Free Demo'}{outcome !== 'neutral' ? ' · Confirmed by both battle logs' : ''}</small></div>
            <Link className="btn btn-primary" to={back}>Back to matchmaking</Link>
        </footer>
    </section>;
}
