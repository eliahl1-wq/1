import assert from 'node:assert/strict';
import test from 'node:test';
import { getClashOutcome, getClashWinPayout, formatClashPayout } from './clashResult.js';

const match = {
    state: 'completed', entry: 'sol', players: [{ id: 'you' }, { id: 'other' }],
    result: { winnerId: 'you', settlement: { status: 'settled', recipientId: 'you', amountLamports: '123456789' } },
};

test('only a verified completed match yields a personal result', () => {
    assert.equal(getClashOutcome(match, 'you'), 'win');
    assert.equal(getClashOutcome(match, 'other'), 'loss');
    assert.equal(getClashOutcome({ ...match, result: { winnerId: null } }, 'you'), 'draw');
    assert.equal(getClashOutcome({ ...match, result: {} }, 'you'), 'neutral');
    assert.equal(getClashOutcome({ ...match, result: { winnerId: 'unknown' } }, 'you'), 'neutral');
    assert.equal(getClashOutcome({ ...match, state: 'disputed' }, 'you'), 'neutral');
    assert.equal(getClashOutcome(match), 'neutral');
});

test('the payout display requires a confirmed SOL settlement to the winner', () => {
    const withSettlement = settlement => ({ ...match, result: { ...match.result, settlement } });
    assert.equal(getClashWinPayout(match, 'you'), 123456789);
    assert.equal(getClashWinPayout(match, 'other'), null);
    assert.equal(getClashWinPayout({ ...match, entry: 'free' }, 'you'), null);
    assert.equal(getClashWinPayout({ ...match, state: 'battle' }, 'you'), null);
    assert.equal(getClashWinPayout(withSettlement(undefined), 'you'), null);
    const valid = match.result.settlement;
    for (const patch of [{ status: 'pending' }, { recipientId: 'other' }, ...[null, 0, -1, 0.1, '1e9', true, '9007199254740992'].map(amountLamports => ({ amountLamports }))]) {
        assert.equal(getClashWinPayout(withSettlement({ ...valid, ...patch }), 'you'), null);
    }
});

test('SOL amounts preserve every lamport without trailing zeroes', () => {
    assert.equal(formatClashPayout(0), '0');
    assert.equal(formatClashPayout(1), '0.000000001');
    assert.equal(formatClashPayout(123456789), '0.123456789');
    assert.equal(formatClashPayout(1000000000), '1');
    assert.equal(formatClashPayout(1234567890123), '1,234.567890123');
});
