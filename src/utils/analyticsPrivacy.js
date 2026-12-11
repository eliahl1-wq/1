export const CONSENT_KEY = 'arenifi_optional_analytics_v1';

export function browserBlocksAnalytics(env) {
    const navigator = env.navigator;
    return navigator?.globalPrivacyControl === true
        || [navigator?.doNotTrack, env.doNotTrack, navigator?.msDoNotTrack].some(value => value === '1' || value === 'yes' || value === 1);
}

export function analyticsAllowed(env) {
    if (browserBlocksAnalytics(env)) return false;
    try { return env.localStorage.getItem(CONSENT_KEY) === 'on'; } catch { return false; }
}

const EVENTS = {
    app_opened: [],
    account_play_free_clicked: ['mode'],
    guest_play_free_clicked: ['mode'],
    game_started: ['mode', 'free_mode', 'is_rejoin'],
    paid_game_joined: ['mode'],
    guest_demo_joined: ['mode'],
    paid_stake_selected: ['mode', 'guest'],
    sign_up_completed: [],
    deposit_clicked: [],
    lobby_registration_started: [],
    highlight_completed: ['mode', 'format'],
};
const MODES = new Set(['agar', 'slither', 'competitive-slither', 'surviv', 'br-surviv', 'br-slither', 'br-agar', 'clash-royale', 'clash-royale-classic', 'tournament-agar', 'tournament-slither']);

export function analyticsPayload(eventName, input = {}) {
    if (!Object.hasOwn(EVENTS, eventName)) return null;
    const payload = { platform: 'web' };
    for (const prop of EVENTS[eventName]) {
        const value = input[prop];
        if (prop === 'mode' ? MODES.has(value)
            : prop === 'format' ? value === 'portrait' || value === 'landscape'
                : typeof value === 'boolean') payload[prop] = value;
    }
    return payload;
}
