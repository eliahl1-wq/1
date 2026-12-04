import { canonicalUrl, DEFAULT_SOCIAL_IMAGE, isNoIndexPath, normalizePath, PUBLIC_SEO } from './seoRoutes.js';
export { SEO, SITE_URL, isNoIndexPath } from './seoRoutes.js';

const ROUTE_SCHEMA_ID = 'arenifi-route-structured-data';

function upsertMeta(selector, attrs) {
    let el = document.head.querySelector(selector);
    if (!el) {
        el = document.createElement('meta');
        document.head.appendChild(el);
    }
    for (const [key, value] of Object.entries(attrs)) {
        el.setAttribute(key, value);
    }
}

function upsertLink(rel, href) {
    let el = document.head.querySelector(`link[rel="${rel}"]`);
    if (!el) {
        el = document.createElement('link');
        el.setAttribute('rel', rel);
        document.head.appendChild(el);
    }
    el.setAttribute('href', href);
}

function setStructuredData(value) {
    document.getElementById(ROUTE_SCHEMA_ID)?.remove();
    if (!value) return;

    const script = document.createElement('script');
    script.id = ROUTE_SCHEMA_ID;
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(value);
    document.head.appendChild(script);
}

export function applyRouteSeoPolicy(pathname = window.location.pathname) {
    const noindex = isNoIndexPath(pathname);
    const content = noindex
        ? 'noindex, nofollow, noarchive'
        : 'index, follow, max-image-preview:large';
    upsertMeta('meta[name="robots"]', { name: 'robots', content });
    upsertMeta('meta[name="googlebot"]', { name: 'googlebot', content });
    if (noindex || !PUBLIC_SEO.some(page => page.path === normalizePath(pathname))) {
        setStructuredData(null);
        document.head.querySelector('link[rel="canonical"]')?.remove();
    }
    return noindex;
}

/** Update route-specific metadata after React navigation. */
export function setPageSeo({
    tabTitle,
    description,
    path = '/',
    noindex,
    ogType = 'website',
    socialImage = DEFAULT_SOCIAL_IMAGE,
    structuredData,
}) {
    if (tabTitle) document.title = tabTitle;

    if (description) {
        upsertMeta('meta[name="description"]', { name: 'description', content: description });
        upsertMeta('meta[property="og:description"]', { property: 'og:description', content: description });
        upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: description });
    }

    if (tabTitle) {
        upsertMeta('meta[property="og:title"]', { property: 'og:title', content: tabTitle });
        upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: tabTitle });
    }

    const shouldNoIndex = noindex ?? isNoIndexPath(window.location.pathname);
    const canonical = canonicalUrl(path);
    if (shouldNoIndex) document.head.querySelector('link[rel="canonical"]')?.remove();
    else upsertLink('canonical', canonical);
    upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonical });
    upsertMeta('meta[property="og:type"]', { property: 'og:type', content: ogType });
    upsertMeta('meta[property="og:image"]', { property: 'og:image', content: socialImage });
    upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image', content: socialImage });
    upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card', content: 'summary_large_image' });

    const robots = shouldNoIndex
        ? 'noindex, nofollow, noarchive'
        : 'index, follow, max-image-preview:large';
    upsertMeta('meta[name="robots"]', { name: 'robots', content: robots });
    upsertMeta('meta[name="googlebot"]', { name: 'googlebot', content: robots });
    setStructuredData(shouldNoIndex ? null : structuredData);
}
