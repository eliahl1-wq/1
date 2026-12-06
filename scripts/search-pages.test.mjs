import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { canonicalUrl, isNoIndexPath, PUBLIC_SEO } from '../src/utils/seoRoutes.js';
import { lobbyCopy, snakeGuidePath, survivGuidePath } from '../src/utils/searchContent.js';

const dist = new URL('../dist/', import.meta.url);
const read = file => readFile(new URL(file, dist), 'utf8');
const readPage = path => read(path === '/' ? 'index.html' : `${path.slice(1)}.html`);
const getHead = html => html.slice(0, html.indexOf('</head>'));
const getLocs = sitemap => Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g), m => m[1]);

test('every public route has a unique first-response title, description, canonical and visible heading', async () => {
    const titles = new Set(), descriptions = new Set();
    for (const {path} of PUBLIC_SEO) {
        const html = await readPage(path);
        assert.equal((getHead(html).match(/rel="canonical"/g) ?? []).length, 1, path);
        assert.ok(getHead(html).includes(`rel="canonical" href="${canonicalUrl(path)}"`), path);
        assert.ok(getHead(html).includes(`property="og:url" content="${canonicalUrl(path)}"`), path);
        assert.doesNotMatch(getHead(html), /noindex/i, path);
        const title = html.match(/<title>(.*?)<\/title>/)?.[1];
        const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1];
        assert.ok(title && !titles.has(title), path);
        assert.ok(description && !descriptions.has(description), path);
        titles.add(title);
        descriptions.add(description);
        assert.equal((html.match(/<h1>/g) ?? []).length, 1, path);
        const rawData = getHead(html).matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g);
        assert.ok([...rawData].every(([, data]) => JSON.parse(data)['@context'] === 'https://schema.org'), path);
        if (lobbyCopy[path]) assert.ok(html.includes(lobbyCopy[path].title), path);
    }
});

test('sitemap lists exactly the public canonicals, and HTML navigation reaches every listed route', async () => {
    const sitemap = await read('sitemap.xml');
    const locs = getLocs(sitemap);
    assert.deepEqual(locs, PUBLIC_SEO.map(({path}) => canonicalUrl(path)));
    const home = await readPage('/');
    for (const {path} of PUBLIC_SEO.filter(({path}) => path !== '/')) assert.ok(home.includes(`href="${path}"`), path);
    assert.match(await read('robots.txt'), /Sitemap: https:\/\/arenifi\.fun\/sitemap\.xml/);
    await access(new URL('google680c9e97322f5664.html', dist));
});

test('existing React routes keep a playable shell; the public guide is a real no-JS page', async () => {
    const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8');
    const appPaths = Array.from(app.matchAll(/<Route\s+path="([^"]+)"/g), m => m[1]);
    const redirects = await read('_redirects');
    const publicPaths = new Set(PUBLIC_SEO.map(page => page.path));
    for (const path of appPaths) {
        if (publicPaths.has(path)) continue;
        if (path.includes('/:')) {
            assert.ok(redirects.includes(`${path} /private-app-shell 200`), path);
        } else {
            const html = await readPage(path);
            assert.match(html, /name="robots" content="noindex, nofollow"/, path);
            assert.doesNotMatch(html, /rel="canonical"/, path);
            assert.match(html, /<script type="module"[^>]+src="\/assets\//, path);
            assert.match(html, /id="root"/, path);
        }
    }
    for (const [path, title, mode] of [[snakeGuidePath, 'Games like Slither.io', '/slither'], [survivGuidePath, 'Surviv.io alternatives', '/surviv']]) {
        const guide = await readPage(path);
        assert.ok(guide.includes(`<h1>${title}`));
        assert.ok(guide.includes(`href="${mode}"`));
        assert.doesNotMatch(guide, /<script(?![^>]+application\/ld\+json)|href="\/assets\//);
    }
    const notFound = await readPage('/404');
    assert.match(notFound, /Page not found/);
    assert.match(notFound, /name="robots" content="noindex, nofollow"/);
});

test('homepage title, public login and Clash routes agree across HTML, app policy and hosting headers', async () => {
    const home = await readPage('/');
    assert.match(home, /<title>Arenifi \| Agar, Slither &amp; Clash Royale with SOL Stakes<\/title>/);
    const headers = await read('_headers');
    const headerBlock = path => headers.split(/\r?\n(?=\/)/).find(section => section.split(/\r?\n/, 1)[0] === path) || '';
    for (const path of ['/login', '/clash-royale']) {
        assert.ok(!isNoIndexPath(path));
        assert.doesNotMatch(headerBlock(path), /noindex/i);
        assert.match(await readPage(path), /<script type="module"[^>]+src="\/assets\//);
    }
    for (const path of ['/pre-game', '/external-games', '/external-games/room/example']) {
        assert.ok(isNoIndexPath(path));
    }
    assert.match(headerBlock('/external-games/*'), /noindex/i);
});
