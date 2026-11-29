import test from 'node:test';
import assert from 'node:assert/strict';
import { getModeShelves, getGamemodePlayingCount } from './modeCatalog.js';

test('the library groups browser modes and does not advertise the private test to guests', () => {
    const shelves = getModeShelves();
    assert.deepEqual(shelves.map(shelf => shelf.id), ['slither', 'agar', 'surviv']);
    assert.deepEqual(shelves[0].modes.map(mode => mode.id), ['slither', 'competitive-slither']);
    assert.equal(getModeShelves({ brAvailable: true })[0].modes.at(-1).id, 'br-slither');
    assert.deepEqual(getModeShelves({ externalAccess: true }).at(-1).modes.map(mode => mode.id), ['clash-royale']);
});

test('search matches both game names and variants without leaking private modes', () => {
    assert.deepEqual(getModeShelves({ query: '  bAttLe surviv  ' }).flatMap(shelf => shelf.modes.map(mode => mode.id)), ['br-surviv']);
    assert.deepEqual(getModeShelves({ query: 'triple draft' }), []);
    assert.equal(getModeShelves({ externalAccess: true, query: ' draft clash ' })[0].modes[0].id, 'clash-royale');
    assert.equal(getGamemodePlayingCount({ competitiveSlither: '71' }, 'competitive-slither'), 71);
});
