import { getVisibleGamemodes } from './gamemodes.js';

export const CLASH_MODE = 'clash-royale';
export const CLASH_CLASSIC_MODE = 'clash-royale-classic';
export const isClashMode = mode => mode === CLASH_MODE || mode === CLASH_CLASSIC_MODE;
export const clashMatchPath = roomId => `/external-games/room/${encodeURIComponent(roomId)}`;
export function clashPregamePath({ pathname = '/pre-game', search = '', roomId, mode = CLASH_MODE } = {}) {
    const params = new URLSearchParams(search);
    params.set('mode', mode);
    if (roomId) params.set('room', roomId);
    else params.delete('room');
    return `${pathname}?${params.toString()}`;
}

export function readClashPregame(search = '') {
    const params = new URLSearchParams(search);
    const mode = params.get('mode');
    return isClashMode(mode) ? { mode, roomId: params.get('room') } : null;
}

export function clearClashPregame(search = '') {
    if (!readClashPregame(search)) return search;
    const params = new URLSearchParams(search);
    params.delete('mode');
    params.delete('room');
    const query = params.toString();
    return query ? `?${query}` : '';
}
export const clashCatalogEntry = {
    id: CLASH_MODE, tab: 'external', title: 'Clash Royale', subtitle: 'Triple Draft',
    desc: 'Find a rival on Arenifi, then play a friendly 1v1 in the official app.',
    tags: 'draft cards supercell friendly battle private free play',
};
export const clashClassicCatalogEntry = {
    id: CLASH_CLASSIC_MODE, tab: 'external', title: 'Clash Royale', subtitle: 'Classic 1v1',
    desc: 'Play a standard Friendly Battle using your own deck.',
    tags: 'classic standard friendly own deck private free play',
};
export const getClashCatalogEntry = mode => mode === CLASH_CLASSIC_MODE ? clashClassicCatalogEntry : clashCatalogEntry;

const shelves = [
    ['slither', 'Slither', 'Snake arenas'],
    ['agar', 'Agar', 'Cell arenas'],
    ['surviv', 'Surviv', 'Top-down action'],
    ['external', 'External Games', 'Play in the official app'],
];
const playingKeys = {
    agar: 'agar', slither: 'slither', 'competitive-slither': 'competitiveSlither', surviv: 'surviv',
    'br-agar': 'brAgar', 'br-slither': 'brSlither', 'br-surviv': 'brSurviv',
};

export function getGamemodePlayingCount(counts, id) {
    const value = Number(counts?.[playingKeys[id]]);
    return Number.isFinite(value) && value > 0 ? value : 0;
}

export function getModeShelves({ brAvailable, externalAccess, query = '' } = {}) {
    let modes = getVisibleGamemodes(brAvailable);
    if (externalAccess === true) modes.push(clashCatalogEntry, clashClassicCatalogEntry);
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (terms.length) {
        const matches = fields => {
            const text = fields.join(' ').toLowerCase();
            return terms.every(term => text.includes(term));
        };
        const direct = modes.filter(mode => matches([mode.title, mode.subtitle]));
        modes = direct.length ? direct : modes.filter(mode => matches([mode.title, mode.subtitle, mode.desc, mode.tags]));
    }
    return shelves.map(([id, title, subtitle]) => ({
        id, title, subtitle,
        modes: modes.filter(mode => mode.tab === id),
    })).filter(shelf => shelf.modes.length);
}
