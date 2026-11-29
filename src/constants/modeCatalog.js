import { getVisibleGamemodes } from './gamemodes.js';

export const CLASH_MODE = 'clash-royale';
export const CLASH_LOBBY = '/clash-royale';
export const clashCatalogEntry = {
    id: CLASH_MODE, tab: 'external', title: 'Clash Royale', subtitle: 'Triple Draft',
    desc: 'Find a rival on Arenifi, then play a friendly 1v1 in the official app.',
    tags: 'draft cards supercell friendly battle private free play',
};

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
    if (externalAccess === true) modes.push(clashCatalogEntry);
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
