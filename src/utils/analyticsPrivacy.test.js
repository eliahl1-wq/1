import test from 'node:test';
import assert from 'node:assert/strict';
import { analyticsAllowed, analyticsPayload, CONSENT_KEY } from './analyticsPrivacy.js';

test('optional analytics need explicit consent and honor DNT/GPC even after opt-in', () => {
    const permitted = { localStorage: { getItem: key => key === CONSENT_KEY ? 'on' : null } };
    assert.equal(analyticsAllowed({}), false);
    assert.equal(analyticsAllowed(permitted), true);
    assert.equal(analyticsAllowed({ ...permitted, navigator: { doNotTrack: '1' } }), false);
    assert.equal(analyticsAllowed({ ...permitted, navigator: { globalPrivacyControl: true } }), false);
    assert.equal(analyticsAllowed({ ...permitted, doNotTrack: 'yes' }), false);
});

test('only allowlisted categorical fields are sent, never video or wallet/account details', () => {
    assert.deepEqual(analyticsPayload('game_started', {
        mode: 'slither', free_mode: true, walletAddress: 'secret', username: 'name', entry_fee_usd: 10,
    }), { platform: 'web', mode: 'slither', free_mode: true });
    assert.deepEqual(analyticsPayload('highlight_completed', {
        mode: 'fake id', format: 'portrait', url: 'blob:file', amount: 10,
    }), { platform: 'web', format: 'portrait' });
    assert.equal(analyticsPayload('payout', {}), null);
});
