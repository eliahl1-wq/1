export const SITE_URL = (import.meta.env?.VITE_SITE_URL || 'https://arenifi.fun').replace(/\/$/, '');

export const DEFAULT_SOCIAL_IMAGE = `${SITE_URL}/arenifi-logo.png`;


const NOINDEX_EXACT_PATHS = new Set([
    '/register',
    '/verify-email',
    '/lobby',
    '/game',
    '/slither-game',
    '/surviv-game',
    '/transactions',
    '/profile',
    '/rewards',
    '/shop',
    '/br-lobby',
    '/surviv-battle-royale',
    '/pre-game',
    '/affiliate',
    '/affiliate-program',
]);

export function normalizePath(pathname = '/') {
    const path = String(pathname || '/').split(/[?#]/, 1)[0] || '/';
    if (path === '/') return '/';
    return `/${path.replace(/^\/+|\/+$/g, '')}`;
}

export function isNoIndexPath(pathname = '/') {
    const path = normalizePath(pathname);
    return NOINDEX_EXACT_PATHS.has(path)
        || path === '/admin'
        || path === '/studio'
        || path === '/external-games'
        || path.startsWith('/external-games/')
        || path.startsWith('/admin/')
        || path.startsWith('/studio/')
        || /^\/tournaments\/[^/]+\/lobby$/.test(path);
}

export function canonicalUrl(path = '/') {
    const normalized = normalizePath(path);
    return normalized === '/' ? `${SITE_URL}/` : `${SITE_URL}${normalized}`;
}

export function breadcrumbSchema(label, path) {
    if (!path || path === '/') return null;
    return {
        '@type': 'BreadcrumbList',
        itemListElement: [
            {
                '@type': 'ListItem',
                position: 1,
                name: 'Arenifi',
                item: `${SITE_URL}/`,
            },
            {
                '@type': 'ListItem',
                position: 2,
                name: label,
                item: canonicalUrl(path),
            },
        ],
    };
}

function gameSchema(name, description, path) {
    return {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'VideoGame',
                name,
                description,
                url: canonicalUrl(path),
                gamePlatform: 'Web browser',
                applicationCategory: 'Game',
                operatingSystem: 'Any',
                isAccessibleForFree: true,
                publisher: { '@id': `${SITE_URL}/#organization` },
            },
            breadcrumbSchema(name, path),
        ].filter(Boolean),
    };
}

const HOME_DESCRIPTION = 'Play Agar, Slither and Surviv in your browser, or find a Clash Royale opponent on Arenifi. SOL-staked matches are available in eligible modes.';
const AGAR_DESCRIPTION = 'Play a free Agar-style cell game in your browser. Eat pellets, grow your cell and use splits to outmaneuver bigger opponents.';
const SLITHER_DESCRIPTION = 'Play Slither online in a free browser demo. Collect food, boost past rivals and cut across their path without crashing into another snake.';
const SURVIV_DESCRIPTION = 'Try a free demo of Arenifi Surviv, a top-down browser shooter, and see how Surviv Normal differs from the last-player-standing Battle Royale mode.';

export const SEO = {
    survivGuide: {
        tabTitle: 'Surviv.io Alternatives: 3 Browser Battle Royales | Arenifi',
        description: 'Compare Suroi, ZombsRoyale and Arenifi Surviv by match format, practice options and which parts of Surviv.io they keep.',
        path: '/guides/surviv-io-alternatives',
    },
    snakeGuide: {
        tabTitle: 'Games Like Slither.io: 3 Browser Alternatives | Arenifi',
        description: 'Compare Arenifi Slither, Snake.io and Wormate.io. Find out how each browser snake game changes boosting, growth and survival.',
        path: '/guides/games-like-slither-io',
    },
    home: {
        tabTitle: 'Arenifi | Agar, Slither & Clash Royale with SOL Stakes',
        description: HOME_DESCRIPTION,
        path: '/',
        structuredData: {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Arenifi browser game arenas',
            description: HOME_DESCRIPTION,
            url: `${SITE_URL}/`,
            isPartOf: { '@id': `${SITE_URL}/#website` },
        },
    },
    agar: {
        tabTitle: 'Play Agar Online: Free Browser Cell Game | Arenifi',
        description: AGAR_DESCRIPTION,
        path: '/agar',
        structuredData: gameSchema('Arenifi Agar', AGAR_DESCRIPTION, '/agar'),
    },
    slither: {
        tabTitle: 'Play Slither Online: Free Browser Snake Game | Arenifi',
        description: SLITHER_DESCRIPTION,
        path: '/slither',
        structuredData: gameSchema('Arenifi Slither', SLITHER_DESCRIPTION, '/slither'),
    },
    surviv: {
        tabTitle: 'Play Surviv Online: 2D Browser Battle Royale | Arenifi',
        description: SURVIV_DESCRIPTION,
        path: '/surviv',
        structuredData: gameSchema('Arenifi Surviv', SURVIV_DESCRIPTION, '/surviv'),
    },
    clashRoyale: {
        tabTitle: 'Clash Royale 1v1 with SOL Stakes | Arenifi',
        description: 'Find a Clash Royale Classic 1v1 or Triple Draft opponent on Arenifi. Learn how optional SOL stakes and match verification work.',
        path: '/clash-royale',
        structuredData: {
            '@context': 'https://schema.org',
            '@graph': [breadcrumbSchema('Clash Royale', '/clash-royale')],
        },
    },
    gamemodes: {
        tabTitle: 'Arenifi Game Modes | Agar, Slither, Surviv & Clash Royale',
        description: 'Compare Agar, Slither, Surviv and Clash Royale modes on Arenifi. Find lobbies, live player counts and available entry options.',
        path: '/gamemodes',
        structuredData: {
            '@context': 'https://schema.org',
            '@graph': [
                {
                    '@type': 'CollectionPage',
                    name: 'Arenifi game modes',
                    url: `${SITE_URL}/gamemodes`,
                    description: 'A catalog of Arenifi game modes and Clash Royale matchmaking formats.',
                },
                breadcrumbSchema('Game modes', '/gamemodes'),
            ],
        },
    },
    gamemodesAgar: {
        tabTitle: 'Agar Game Modes | Arenifi',
        description: 'Compare Arenifi Agar modes, live player counts and available entry options.',
        path: '/gamemodes',
    },
    gamemodesSlither: {
        tabTitle: 'Slither Game Modes | Arenifi',
        description: 'Compare Arenifi Slither modes, live player counts and available entry options.',
        path: '/gamemodes',
    },
    gamemodesSurviv: {
        tabTitle: 'Surviv Game Modes | Arenifi',
        description: 'Compare Arenifi Surviv modes, live player counts and available entry options.',
        path: '/gamemodes',
    },
    tournaments: {
        tabTitle: 'Arenifi Tournaments | Live Browser Game Competitions',
        description: 'View live and scheduled Arenifi tournaments, including entry fees, prize pools, attempts and standings.',
        path: '/tournaments',
        structuredData: {
            '@context': 'https://schema.org',
            '@graph': [
                {
                    '@type': 'CollectionPage',
                    name: 'Arenifi tournaments',
                    url: `${SITE_URL}/tournaments`,
                    description: 'Live and scheduled Arenifi browser game tournaments.',
                },
                breadcrumbSchema('Tournaments', '/tournaments'),
            ],
        },
    },
    lobby: {
        tabTitle: 'Wallet & Lobby | Arenifi',
        description: 'Manage your Arenifi balance and deposits.',
        path: '/lobby',
        noindex: true,
    },
    login: {
        tabTitle: 'Log In | Arenifi',
        description: 'Log in securely to your Arenifi account.',
        path: '/login',
        structuredData: {
            '@context': 'https://schema.org',
            '@graph': [breadcrumbSchema('Log in', '/login')],
        },
    },
    register: {
        tabTitle: 'Create an Account | Arenifi',
        description: 'Create an Arenifi account to join multiplayer arenas and manage your balance.',
        path: '/register',
        noindex: true,
    },
    profile: {
        tabTitle: 'Profile & Performance | Arenifi',
        description: 'Review your Arenifi profile and game performance.',
        path: '/profile',
        noindex: true,
    },
    transactions: {
        tabTitle: 'Transaction History | Arenifi',
        description: 'Review your Arenifi account transactions.',
        path: '/transactions',
        noindex: true,
    },
    howItWorks: {
        tabTitle: 'How Arenifi Works | Games, Stakes & Cashouts',
        description: 'Learn how Arenifi accounts, free play, SOL deposits, entry options, arena balances, fees and withdrawals work.',
        path: '/how-it-works',
        structuredData: {
            '@context': 'https://schema.org',
            '@graph': [
                {
                    '@type': 'HowTo',
                    name: 'How to play on Arenifi',
                    description: 'Create an account, choose a mode, select free play or an available SOL-staked match, play and withdraw eligible account funds.',
                    step: [
                        { '@type': 'HowToStep', position: 1, name: 'Create an account' },
                        { '@type': 'HowToStep', position: 2, name: 'Choose a game mode' },
                        { '@type': 'HowToStep', position: 3, name: 'Select free play or an entry option' },
                        { '@type': 'HowToStep', position: 4, name: 'Play the match' },
                        { '@type': 'HowToStep', position: 5, name: 'Cash out and withdraw eligible funds' },
                    ],
                },
                breadcrumbSchema('How it works', '/how-it-works'),
            ],
        },
    },
    faq: {
        tabTitle: 'Arenifi Help & FAQ | Accounts, Games & Payments',
        description: 'Find answers about Arenifi accounts, gameplay, deposits, withdrawals, fees and game rules.',
        path: '/faq',
    },
};

export const PUBLIC_SEO = [SEO.home, SEO.login, SEO.agar, SEO.slither, SEO.surviv, SEO.clashRoyale, SEO.gamemodes, SEO.tournaments, SEO.howItWorks, SEO.faq, SEO.snakeGuide, SEO.survivGuide];
