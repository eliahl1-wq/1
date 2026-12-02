export function getClashOutcome(match, self) {
    const result = match?.result;
    if (match?.state === 'completed' && result) {
        if (result.winnerId === null) return 'draw';
        if (self && result.winnerId === self) return 'win';
        if (self && result.winnerId && match.players?.some(player => player.id === result.winnerId)) return 'loss';
    }
    return 'neutral';
}

// Future renderer contract only. Never infer a payout from a score, stake, or client balance.
export function getClashWinPayout(match, self) {
    const settlement = match?.result?.settlement;
    if (!self || match?.entry !== 'sol' || getClashOutcome(match, self) !== 'win'
        || settlement?.status !== 'settled' || settlement.recipientId !== self) return null;
    const raw = settlement.amountLamports;
    if (typeof raw !== 'number' && !(typeof raw === 'string' && /^\d{1,16}$/.test(raw))) return null;
    const amount = Number(raw);
    return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

export function formatClashPayout(lamports) {
    const whole = Math.floor(lamports / 1_000_000_000).toLocaleString('en-US');
    const decimals = String(lamports % 1_000_000_000).padStart(9, '0').replace(/0+$/, '');
    return decimals ? `${whole}.${decimals}` : whole;
}
