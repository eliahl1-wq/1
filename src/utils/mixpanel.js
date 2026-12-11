import { analyticsAllowed, analyticsPayload, browserBlocksAnalytics, CONSENT_KEY } from './analyticsPrivacy.js';

const TOKEN = import.meta.env.VITE_MIXPANEL_TOKEN?.trim() || '';
const API_HOST = import.meta.env.VITE_MIXPANEL_API_HOST?.trim() || '';
let initializationPromise = null;
let instance = null;

export function isMixpanelConfigured() { return Boolean(TOKEN); }
export function isAnalyticsAllowed() { return analyticsAllowed(globalThis); }
export function isAnalyticsBlocked() { return browserBlocksAnalytics(globalThis); }

export function setAnalyticsConsent(enabled) {
    try { globalThis.localStorage.setItem(CONSENT_KEY, enabled && !isAnalyticsBlocked() ? 'on' : 'off'); } catch { /* fail closed */ }
    const permitted = isAnalyticsAllowed();
    if (permitted) void initMixpanel();
    else instance?.reset();
    return permitted;
}

export function initMixpanel() {
    if (!TOKEN || !isAnalyticsAllowed()) return Promise.resolve(null);
    if (!initializationPromise) {
        initializationPromise = import('mixpanel-browser').then(({ default: mixpanel }) => {
            if (!isAnalyticsAllowed()) {
                initializationPromise = null;
                return null;
            }
            mixpanel.init(TOKEN, {
                ...(API_HOST && { api_host: API_HOST }),
                debug: false,
                track_pageview: false,
                autocapture: false,
                ignore_dnt: false,
                disable_persistence: true,
                batch_requests: false,
                record_sessions_percent: 0,
                store_google: false,
                save_referrer: false,
                ip: false,
                property_blacklist: [
                    '$current_url', '$referrer', '$referring_domain', '$initial_referrer', '$initial_referring_domain',
                    '$browser_version', '$screen_height', '$screen_width', '$device',
                    'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
                    'gclid', 'dclid', 'fbclid', 'msclkid', 'ttclid',
                ],
            });
            instance = mixpanel;
            instance.track('app_opened', { platform: 'web' });
            return instance;
        }).catch(() => {
            initializationPromise = null;
            return null;
        });
    }
    return initializationPromise;
}

export function trackMixpanelEvent(eventName, properties = {}) {
    if (!TOKEN || !isAnalyticsAllowed()) return;
    const payload = analyticsPayload(eventName, properties);
    if (!payload) return;
    void initMixpanel().then(mixpanel => {
        if (isAnalyticsAllowed()) mixpanel?.track(eventName, payload);
    });
}
