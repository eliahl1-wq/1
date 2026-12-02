import { useEffect, useRef, useState } from 'react';
import { formatBalanceAmount, getBalanceDisplayParts, getStoredBalanceCurrency } from '../utils/displayCurrency.js';
import { MatchScene } from './MatchPresentation';

function useMatchAmount(target, duration) {
    const [amount, setAmount] = useState(0);
    useEffect(() => {
        if (target <= 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setAmount(target);
            return undefined;
        }
        setAmount(0);
        let frame;
        let start;
        const tick = time => {
            start ??= time;
            const progress = Math.min(1, (time - start) / duration);
            setAmount(target * (1 - (1 - progress) ** 3));
            if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [target, duration]);
    return amount;
}

function Amount({ value, solPrice, currency, label }) {
    const parts = getBalanceDisplayParts(value, solPrice, currency);
    return <div className="match-featured-amount" aria-label={label}>
        {parts.unitPosition === 'prefix' && <span>{parts.unit}</span>}{parts.amount}{parts.unitPosition === 'suffix' && <span>{parts.unit}</span>}
    </div>;
}

export function BRIntroOverlay({ show, prizePool, playerCount, entryFeeUsd = 5, solPrice = 0, currency = getStoredBalanceCurrency(), onComplete }) {
    const [snapshot, setSnapshot] = useState(null);
    const [starting, setStarting] = useState(false);
    const latest = useRef(null);
    latest.current = { prizePool, playerCount, entryFeeUsd, onComplete };
    const hasPool = Number(prizePool) > 0;
    const displayed = useMatchAmount(snapshot?.prizePool || 0, 1400);

    useEffect(() => {
        setStarting(false);
        if (!show || !hasPool) {
            setSnapshot(null);
            return undefined;
        }
        setSnapshot({ ...latest.current, prizePool: Number(latest.current.prizePool) });
        const revealStart = window.setTimeout(() => setStarting(true), 1800);
        const finish = window.setTimeout(() => latest.current.onComplete?.(), 3200);
        return () => { window.clearTimeout(revealStart); window.clearTimeout(finish); };
    }, [show, hasPool]);

    if (!show || !snapshot) return null;
    return <div className="match-stage-backdrop match-stage-backdrop--fixed match-stage-backdrop--br-intro">
        <MatchScene className="match-scene--enter" eyebrow="Battle Royale" title={starting ? 'Fight!' : 'Prize pool'}
            description={starting ? 'Last player standing wins.' : 'The match is about to begin.'} icon={starting ? 'sword' : 'coins'} motion="settle">
            {starting ? <p className="match-scene__detail" role="status">Get ready to enter the arena.</p> : <>
                <Amount value={displayed} solPrice={solPrice} currency={currency} label={`Prize pool: ${formatBalanceAmount(snapshot.prizePool, solPrice, currency)}`} />
                <p className="match-scene__detail">{snapshot.playerCount || 0} players · {formatBalanceAmount(snapshot.entryFeeUsd, solPrice, currency)} entry · Winner takes all</p>
            </>}
        </MatchScene>
    </div>;
}

export function BRVictoryOverlay({ show, amount, solPrice = 0, currency = getStoredBalanceCurrency() }) {
    const displayed = useMatchAmount(show ? Number(amount) || 0 : 0, 950);
    if (!show || amount == null) return null;
    return <div className="match-stage-backdrop match-stage-backdrop--fixed match-stage-backdrop--br-result">
        <MatchScene className="match-scene--enter" eyebrow="Battle Royale" title="You Won!" description="Last player standing" icon="crown" tone="win" motion="celebrate">
            <Amount value={displayed} solPrice={solPrice} currency={currency} label={`Prize: ${formatBalanceAmount(amount, solPrice, currency)}`} />
            <p className="match-scene__detail">Prize sent to your account</p>
        </MatchScene>
    </div>;
}
