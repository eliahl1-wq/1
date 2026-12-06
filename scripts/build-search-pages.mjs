import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { canonicalUrl, SEO, PUBLIC_SEO, breadcrumbSchema } from '../src/utils/seoRoutes.js';
import { browseGames, clashRoyaleInfo, gameModeSummary, modeSelectionHelp, tournamentSummary, lobbyCopy, snakeGuide, snakeGuidePath, survivGuide, survivGuidePath } from '../src/utils/searchContent.js';
import { FAQ_ITEMS, STEPS, MODES } from '../src/utils/helpContent.js';

const out = new URL('../dist/', import.meta.url);
const template = await readFile(new URL('index.html', out), 'utf8');
const escape = value => String(value).replace(/[&<>"']/g, char => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
));
const textLink = ([url, label]) => `<a href="${escape(url)}">${escape(label)}</a>`;
const nav = [
    ['/login', 'Log in'],
    ['/gamemodes', 'Game modes'],
    ['/tournaments', 'Tournaments'],
    ['/how-it-works', 'How it works'],
    ['/faq', 'FAQ'],
];
const guides = new Map([[snakeGuidePath, snakeGuide], [survivGuidePath, survivGuide]]);
const style = '<link rel="stylesheet" href="/guide.css">';
const wrap = (path, body) => `<div class="public-reading">
<header>${textLink(['/', 'Arenifi'])}${nav.filter(([url]) => url !== path).map(textLink).join(' ')}</header>
<main>${body}</main>
<footer aria-label="More games and guides">${[
    ...browseGames, [snakeGuidePath, 'Games like Slither.io'], [survivGuidePath, 'Surviv.io alternatives'],
].filter(([url]) => url !== path).map(textLink).join(' ')}</footer>
</div>`;
const heading = (title, copy) => `<h1>${escape(title)}</h1><p>${escape(copy)}</p>`;
const sections = entries => entries.map(([title, copy]) =>
    `<section><h2>${escape(title)}</h2><p>${escape(copy)}</p></section>`).join('\n');
const cleanJson = value => JSON.stringify(value).replaceAll('<', '\\u003c');

function getPublicBody(page) {
    const path = page.path;
    if (path === SEO.login.path) {
        return heading('Log in to Arenifi', SEO.login.description)
            + '<p>Enable JavaScript to sign in with your Arenifi account or Google.</p>'
            + `<p>New to Arenifi? ${textLink(['/register', 'Create an account'])}.</p>`;
    }
    if (path === SEO.clashRoyale.path) {
        return heading(clashRoyaleInfo.title, clashRoyaleInfo.subtitle)
            + `<p>${textLink(['/pre-game?mode=clash-royale', 'Open Clash Royale matchmaking'])}</p>`
            + sections(clashRoyaleInfo.sections);
    }
    if (lobbyCopy[path]) {
        const { title, subtitle, sections: details } = lobbyCopy[path];
        return heading(title, subtitle)
            + '<noscript><p>Enable JavaScript to start a match. The rules and links below are available without it.</p></noscript>'
            + sections(details);
    }
    if (path === SEO.gamemodes.path) {
        return heading('Game modes', 'Compare the browser games available on Arenifi.')
            + sections(gameModeSummary) + sections(modeSelectionHelp);
    }
    if (path === SEO.tournaments.path) {
        return heading('Tournaments', 'Timed competitions with a shared prize pool, limited attempts and live standings.')
            + '<noscript><p>JavaScript is required to load the live event list.</p></noscript>'
            + sections(tournamentSummary);
    }
    if (path === SEO.howItWorks.path) {
        return heading('How Arenifi works', 'Try a free demo without signing up or depositing. The five steps below explain optional SOL-staked play.')
            + sections(STEPS.map(step => [step.title, step.desc]))
            + sections(MODES.map(mode => [mode.name, mode.desc]));
    }
    if (path === SEO.faq.path) {
        return heading('FAQ', 'Everything you need to know about playing, depositing, and cashing out.')
            + sections(FAQ_ITEMS.map(({q, a}) => [q, a]));
    }
    const guide = guides.get(path);
    if (guide) {
        return heading(guide.title, guide.subtitle)
            + guide.sections.map(({title, body, link}) =>
                `<section><h2>${escape(title)}</h2><p>${escape(body)}</p><p>${textLink(link)}</p></section>`).join('\n')
            + `<p>${escape(guide.closing)}</p>` + (guide.original ? `<p>${textLink(guide.original)}</p>` : '');
    }
    throw new Error(`Missing essential HTML for ${path}`);
}

function setAttribute(html, attr, key, value) {
    const prefix = `<meta ${attr}="${key}" content="`;
    if (!html.includes(prefix)) throw new Error(`HTML template is missing ${key}`);
    return html.replace(new RegExp(`(${prefix})[^"]*"`), (_, start) => `${start}${escape(value)}"`);
}

function renderPage(page, body, { privatePage = false, standalone = false } = {}) {
    let html = template.replace(/<title>[^<]+<\/title>/, () => `<title>${escape(page.tabTitle)}</title>`)
        .replace(/<noscript>[\s\S]*?<\/noscript>/, '')
        .replace('<div id="root"></div>', () => standalone ? body : `<div id="root">${body}</div>`);
    if (body) html = html.replace('</head>', () => `  ${style}\n  </head>`);
    for (const [attr, key, value] of [
        ['name', 'description', page.description],
        ['name', 'twitter:title', page.tabTitle],
        ['name', 'twitter:description', page.description],
        ['property', 'og:title', page.tabTitle],
        ['property', 'og:description', page.description],
        ['property', 'og:url', canonicalUrl(page.path)],
    ]) html = setAttribute(html, attr, key, value);
    if (privatePage) {
        for (const key of ['robots', 'googlebot']) {
            html = setAttribute(html, 'name', key, 'noindex, nofollow');
        }
        html = html.replace(/\s*<link rel="canonical"[^>]+>/, '')
            .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, '');
    } else {
        const canonical = canonicalUrl(page.path);
        html = html.replace(/(<link rel="canonical" href=")[^"]+"/, (_, start) => `${start}${escape(canonical)}"`);
        const schema = page.structuredData ?? {
            '@context': 'https://schema.org',
            '@graph': [breadcrumbSchema(guides.get(page.path)?.title ?? 'FAQ', page.path)],
        };
        html = html.replace('</head>', () =>
            `  <script id="arenifi-route-structured-data" type="application/ld+json">${cleanJson(schema)}</script>\n  </head>`);
    }
    if (standalone) {
        html = html.replace(/\s*<script\b(?![^>]*type="application\/ld\+json")[^>]*>[\s\S]*?<\/script>/g, '')
            .replace(/\s*<link rel="(?:modulepreload|stylesheet)"[^>]*href="\/assets\/[^"]*"[^>]*>/g, '')
            .replace(/(<meta name="viewport" content=")[^"]*"/, '$1width=device-width, initial-scale=1"');
    }
    return html;
}

async function emit(path, html) {
    const filename = path === '/' ? 'index.html' : `${path.slice(1)}.html`;
    const folder = filename.slice(0, filename.lastIndexOf('/') + 1);
    if (folder) await mkdir(new URL(folder, out), { recursive: true });
    await writeFile(new URL(filename, out), html);
}
for (const page of PUBLIC_SEO) {
    await emit(page.path, renderPage(page, wrap(page.path, getPublicBody(page)), { standalone: guides.has(page.path) }));
}

const privateShell = {
    tabTitle: 'Arenifi game lobby',
    description: 'Open your Arenifi account or game session.',
    path: '/private-app-shell',
};
const privatePaths = [
    '/register', '/verify-email', '/lobby', '/pre-game',
    '/game', '/slither-game', '/surviv-game', '/transactions', '/profile',
    '/rewards', '/shop', '/br-lobby', '/surviv-battle-royale', '/admin',
    '/admin/sandbox', '/studio/slither', '/studio/slither/render',
    '/external-games', '/affiliate', '/affiliate-program',
    privateShell.path,
];
for (const path of privatePaths) {
    const page = [SEO.register, SEO.profile, SEO.transactions, SEO.lobby].find(item => item.path === path);
    await emit(path, renderPage({ ...privateShell, ...page, path }, '', { privatePage: true }));
}

const notFound = { path: '/404', tabTitle: 'Page not found | Arenifi', description: 'This Arenifi page could not be found.' };
await emit(notFound.path, renderPage(notFound, wrap(notFound.path, heading('Page not found', 'This address is no longer available. Use the links to find a game or return to Arenifi.')), { privatePage: true, standalone: true }));

const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + PUBLIC_SEO.map(({path}) => `  <url><loc>${escape(canonicalUrl(path))}</loc></url>`).join('\n')
    + '\n</urlset>\n';
await writeFile(new URL('sitemap.xml', out), sitemap);
console.log(`Generated ${PUBLIC_SEO.length} public routes, ${privatePaths.length} noindex game/auth routes and a 404 page.`);
