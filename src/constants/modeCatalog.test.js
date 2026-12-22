import test from 'node:test';
import assert from 'node:assert/strict';
import { clashPregamePath, clearClashPregame, readClashPregame, getModeShelves, getGamemodePlayingCount } from './modeCatalog.js';

test('the library groups browser modes and does not advertise the private test to guests', () => {
    const shelves = getModeShelves();
    assert.deepEqual(shelves.map(shelf => shelf.id), ['slither', 'agar', 'surviv']);
    assert.deepEqual(shelves[0].modes.map(mode => mode.id), ['slither', 'competitive-slither']);
    assert.equal(getModeShelves({ brAvailable: true })[0].modes.at(-1).id, 'br-slither');
    assert.deepEqual(getModeShelves({ externalAccess: true }).at(-1).modes.map(mode => mode.id), ['clash-royale', 'clash-royale-classic']);
});

test('search matches both game names and variants without leaking private modes', () => {
    assert.deepEqual(getModeShelves({ query: '  bAttLe surviv  ' }).flatMap(shelf => shelf.modes.map(mode => mode.id)), ['br-surviv']);
    assert.deepEqual(getModeShelves({ query: 'triple draft' }), []);
    assert.deepEqual(getModeShelves({ query: 'Agario' })[0].modes.map(mode => mode.id), ['agar']);
    assert.deepEqual(getModeShelves({ query: 'surviv.io br' })[0].modes.map(mode => mode.id), ['br-surviv']);
    assert.deepEqual(getModeShelves({ query: 'agar.io br' }), []);
    assert.equal(getModeShelves({ externalAccess: true, query: ' draft clash ' })[0].modes[0].id, 'clash-royale');
    assert.equal(getGamemodePlayingCount({ competitiveSlither: '71' }, 'competitive-slither'), 71);
});

test('private room links keep the pregame path and can clear just the Clash context', () => {
    assert.equal(clashPregamePath({ roomId: 'match-1' }), '/pre-game?mode=clash-royale&room=match-1');
    const path = clashPregamePath({ pathname: '/', search: '?utm_source=example', roomId: 'room/value' });
    const url = new URL(path, 'https://example.test');
    assert.equal(url.pathname, '/');
    assert.deepEqual(readClashPregame(url.search), { mode: 'clash-royale', roomId: 'room/value' });
    assert.equal(clashPregamePath({ mode: 'clash-royale-classic', roomId: 'second' }), '/pre-game?mode=clash-royale-classic&room=second');
    assert.deepEqual(readClashPregame('?mode=clash-royale-classic&room=second'), { mode: 'clash-royale-classic', roomId: 'second' });
    assert.equal(clearClashPregame(url.search), '?utm_source=example');
    assert.equal(readClashPregame('?mode=agar&room=3'), null);
});
