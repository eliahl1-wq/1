import { API_URL } from './apiBase.js';
import { getFreeModeEntryFee } from './freeMode.js';
import { trackMixpanelEvent } from './mixpanel.js';
import { clearPendingResult } from './gamePendingResult.js';

const key = 'arenifi_guest_demo';
export const demoGamePath = mode => ({
    agar: '/game',
    slither: '/slither-game',
    'competitive-slither': '/slither-game',
    surviv: '/surviv-game',
})[mode];

let inMemoryLaunch = null;
function readLaunch() {
    try { return JSON.parse(window.sessionStorage.getItem(key)) ?? inMemoryLaunch; }
    catch { return inMemoryLaunch; }
}

export function getGuestDemoLaunch(pathname) {
    const launch = readLaunch();
    return launch?.expiresAt > Date.now() && demoGamePath(launch.mode) === pathname ? launch : null;
}

export async function prepareGuestDemo(mode) {
    if (!demoGamePath(mode)) throw new Error('Free Demo is not available in this mode.');
    let session = readLaunch();
    if (!session?.token || session.expiresAt <= Date.now() + 60_000) {
        const response = await fetch(`${API_URL}/api/guest-demo/session`, {
            method: 'POST', cache: 'no-store', credentials: 'omit', signal: globalThis.AbortSignal?.timeout?.(10_000),
        });
        if (!response.ok) throw new Error(response.status === 429
            ? 'Too many attempts. Please wait a minute and try again.'
            : 'Free Demo is temporarily unavailable. Try again shortly.');
        session = await response.json();
        if (typeof session.token !== 'string' || !session.token.startsWith('demo:') || !(session.expiresAt > Date.now())) {
            throw new Error('Free Demo did not connect. Please try again.');
        }
    }
    const launch = { ...session, mode, entryFeeUsd: getFreeModeEntryFee(mode) };
    clearPendingResult(mode === 'competitive-slither' ? 'guest-slither' : `guest-${mode}`);
    inMemoryLaunch = launch;
    try { window.sessionStorage.setItem(key, JSON.stringify(launch)); } catch { /* in-memory fallback */ }
    return launch;
}

const tracked = new Set();
export function trackArenaWelcome(player, world) {
    if (!world || world.rejoin || (!world.guestDemo && !world.paidEntry)) return;
    const id = player?.gameSessionId;
    if (id && tracked.has(id)) return;
    if (id) {
        if (tracked.size >= 128) tracked.delete(tracked.values().next().value);
        tracked.add(id);
    }
    trackMixpanelEvent(world.guestDemo ? 'guest_demo_joined' : 'paid_game_joined', {
        mode: world.mode, ...(world.paidEntry ? { entry_fee_usd: world.entryFeeUsd } : {}), platform: 'web',
    });
}
