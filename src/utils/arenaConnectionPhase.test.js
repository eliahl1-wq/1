import assert from 'node:assert/strict';
import test from 'node:test';
import { getArenaConnectionPhase as phase } from './arenaConnectionPhase.js';

test('match loading progress advances only on a real link or a server update', () => {
    assert.equal(phase({ preparing: true }), 'prepare');
    assert.equal(phase({ connected: false }), 'connect');
    assert.equal(phase({ connected: true, progressMessage: 'Checking your account…' }), 'entry');
    assert.equal(phase({ connected: true, progressMessage: 'Preparing your arena entry…' }), 'entry');
    assert.equal(phase({ connected: true, progressMessage: 'Confirming your entry on Solana…' }), 'entry');
    for (const mode of ['Agar', 'Slither', 'Surviv']) {
        assert.equal(phase({ connected: true, progressMessage: `Preparing the ${mode} arena…` }), 'sync');
    }
    assert.equal(phase({ connected: true, ready: true }), 'sync');
});

test('rejoining and errors take priority over stale progress messages', () => {
    assert.equal(phase({ connected: false, ready: true, reconnecting: true, progressMessage: 'Preparing the Agar arena…' }), 'reconnect');
    assert.equal(phase({ connected: true, error: 'Arena closed', reconnecting: true, ready: true }), 'error');
});
