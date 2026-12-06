export const snakeGuidePath = '/guides/games-like-slither-io';

export const browseGames = [
    ['/agar', 'Agar: grow a cell'],
    ['/slither', 'Slither: grow a snake'],
    ['/surviv', 'Surviv: top-down shooter'],
    ['/clash-royale', 'Clash Royale: 1v1 matchmaking'],
];

export const clashRoyaleInfo = {
    title: 'Clash Royale 1v1 matchmaking on Arenifi',
    subtitle: 'Find an opponent on Arenifi, then play the battle in the official Clash Royale app. Choose Classic 1v1 or Triple Draft.',
    sections: [
        ['Choose a format', 'Classic 1v1 uses your own deck. Triple Draft has both players select cards before the battle. You need a Clash Royale player tag and the official app; Arenifi does not run the battle in your browser.'],
        ['How SOL-staked matches work', 'Where paid entry is available, choose a stake in the lobby and accept the match. Both stakes must be confirmed before play. The winner receives the pot less the fee shown for that entry and applicable network fees. Free Demo matches have no stake or withdrawable prize.'],
        ['How a result is verified', 'Confirm the start with your opponent in the match room and play one friendly battle. Arenifi compares both official battle logs for the players, format and score. Conflicting results do not trigger an automatic winner payout.'],
    ],
};

export const lobbyCopy = {
    '/': {
        title: 'Multiplayer browser games on Arenifi',
        subtitle: 'Play Agar, Slither or Surviv in your browser, or find a Clash Royale opponent. Try a browser-game demo without an account or deposit.',
        sections: [
            ['Choose a game', 'In Agar you grow a cell by eating pellets and smaller cells. In Slither you steer a snake and cut off rivals. In Surviv you collect equipment and fight from a top-down view. None of these browser games requires an installation.'],
            ['Free demo vs. SOL matches', 'The demo lets you try the controls without a wallet, account or deposit. Demo balances are not withdrawable. Optional SOL matches are separate and only available in eligible modes.'],
            ['Which game should I try first?', 'Start with Agar if you prefer a slower build-up and decisions about when to split. Try Slither if you like quick turns and close calls, or Surviv Normal if you want to practice moving between cover and picking up supplies. Use the game links to go straight to the lobby for that mode.'],
        ],
    },
    '/agar': {
        title: 'Play Agar online',
        subtitle: 'Grow your cell, pick your moment to split and dodge larger cells. Try the free demo in your browser.',
        sections: [
            ['How to play Arenifi Agar', 'Start by collecting small pellets away from the busiest part of the arena. As your cell gets larger, go after smaller cells, but leave yourself a path away from any player big enough to absorb you.'],
            ['When should you split?', 'Splitting can close a gap to a smaller cell, but both pieces are easier targets than your original cell. Look past the target before committing. If a bigger player can intercept either half, keep collecting instead.'],
            ['Try it without a deposit', 'Choose Start Playing in the Agar lobby to start a guest demo. Practice first and switch to another mode whenever you want. Playing the demo does not earn withdrawable funds.'],
        ],
    },
    '/slither': {
        title: 'Play Slither online',
        subtitle: 'Grow your snake, boost past rivals and avoid their bodies. Start a free demo without an account.',
        sections: [
            ['How to play Arenifi Slither', 'Collect food to grow your snake. If your head hits another snake’s body, you lose that run. To take out a rival, move ahead of its head and turn across its path without hitting it yourself. A long body can help you close off space, but even a short snake can take out a long one.'],
            ['Slither Normal vs. Slither Arena', 'Normal is the place to learn food routes and practice a short boost into a turn. Arena uses a round map with a boundary that shrinks before a reset. Keep an escape route toward the center instead of chasing along the outside edge.'],
            ['Play for free in your browser', 'Open the Slither lobby and choose Start Playing to launch a guest demo. There is no download or deposit, and the demo balance is not withdrawable.'],
        ],
    },
    '/surviv': {
        title: 'Play Surviv online',
        subtitle: 'Loot equipment and fight for position in a top-down browser shooter. Try Surviv Normal in a free demo.',
        sections: [
            ['How Surviv Normal works', 'Look for equipment and supplies before you take a fight. Walls and obstacles break line of sight. Watch the shrinking zone and move early enough that you can choose where to cross open ground.'],
            ['How Battle Royale is different', 'Surviv Battle Royale is a separate mode with one life and a last-survivor finish. Unlike Normal, it does not offer a mid-match cashout. Check the game-mode menu for the current queue and entry rules.'],
            ['Is this the original Surviv.io?', 'No. Arenifi Surviv is a separate top-down shooter inspired by browser battle royales. You can try Surviv Normal in a guest demo without installing anything or making a deposit.'],
        ],
    },
};

export const tournamentSummary = [
    ['Check an event before joining', 'A scheduled event shows a countdown. A live event shows how much time is left, while ended events remain in the list. Use an event’s Rules & Info button to check the fee per attempt, the attempt limit and the prize split.'],
    ['How the leaderboard works', 'The leaderboard adds the amounts banked across your attempts rather than showing only your best run. A run that ends in death banks nothing for that attempt. Free demos in the main game lobbies are separate and do not count toward tournament standings.'],
];

export const modeSelectionHelp = [
    ['Start in a free demo', 'Use the links below to visit the Agar, Slither or Surviv lobby directly. Choose Start Playing in the guest welcome panel to try the controls without a deposit. The Battle Royale queue is separate from the Surviv Normal demo.'],
    ['Choose by pace', 'Agar rewards picking when to split a cell. In Slither Normal the key is controlling space with a single snake; Slither Arena adds a boundary that closes before reset. Surviv switches to top-down movement, equipment and cover.'],
];

export const gameModeSummary = [
    ['Agar Normal', 'Collect pellets and absorb smaller cells while avoiding larger ones.'],
    ['Slither Normal', 'Collect food, boost and steer ahead of other snakes to cut them off.'],
    ['Slither Arena', 'Play in a circular arena with a shrinking boundary before the round resets.'],
    ['Surviv Normal', 'Loot equipment and fight for position in a top-down arena.'],
    ['Surviv Battle Royale', 'A separate last-player-standing mode. One life and no mid-match cashout.'],
    ['Clash Royale', 'Find a Classic 1v1 or Triple Draft opponent, then play in the official mobile app.'],
];

export const snakeGuide = {
    title: 'Games like Slither.io: 3 browser snake games compared',
    subtitle: 'Want the grow-and-dodge loop of Slither.io without installing an app? Here are three browser options, and who each one suits.',
    sections: [
        {
            title: 'Arenifi Slither: learn cutoffs in a free demo',
            body: 'If you like Slither.io for the moment a small snake cuts off a much bigger one, start in Arenifi Slither Normal. The core loop is collecting food, keeping your head clear of other snakes and using a short boost to get ahead of a rival. Slither Arena is a separate variant with a shrinking boundary. Arenifi is the publisher of this guide. Its guest demo needs no deposit or account, and the demo balance cannot be withdrawn.',
            link: ['/slither', 'Open Arenifi Slither'],
        },
        {
            title: 'Snake.io: a colorful take on the same core loop',
            body: 'Pick this if you want to collect dots, grow quickly and chase a high score with a different look. Its official website links to the web version. The browser and app versions are separate offerings, so check the web game if you specifically want to skip the installation.',
            link: ['https://snake.io/', 'Visit the official Snake.io site'],
        },
        {
            title: 'Wormate.io: pickups change how you grow',
            body: 'Wormate.io swaps glowing dots for sweets and adds power-ups. Choose it if you want pickups to change your route, rather than spending every run looking only for an opening in another player’s path.',
            link: ['https://wormate.io/', 'Open the official Wormate.io site'],
        },
    ],
    closing: 'If you want the original rather than an alternative, use the official Slither.io site. The three games above are separate games, not versions of the original.',
    original: ['https://slither.io/', 'Play the original Slither.io'],
};

export const survivGuidePath = '/guides/surviv-io-alternatives';

export const survivGuide = {
    title: 'Surviv.io alternatives: 3 top-down battle royales',
    subtitle: 'If you miss the quick looting, overhead view and shrinking map of Surviv.io, these browser games keep different parts of that experience.',
    sections: [
        {
            title: 'Suroi: closest to the original format',
            body: 'Start here if what you miss is the original loot-and-rotate rhythm. Suroi is an open-source 2D battle royale inspired by Surviv.io. It is an independent game and its developers describe it as a work in progress, so features can change.',
            link: ['https://suroi.io/', 'Open Suroi'],
        },
        {
            title: 'ZombsRoyale: a bigger battle royale lobby',
            body: 'Choose ZombsRoyale if you want to drop into a larger 2D battle royale. The official site describes a format for up to 100 players. Loot quickly after dropping and leave room to move before the safe area shrinks.',
            link: ['https://zombsroyale.io/', 'Open ZombsRoyale'],
        },
        {
            title: 'Arenifi Surviv: practice in a separate Normal mode',
            body: 'Try Arenifi Surviv if you want a free browser demo to learn the controls first. Normal is a separate arena, not the last-player-standing queue. In Surviv Battle Royale, each player gets one life and there is no mid-match cashout. Check the lobby for the current queue and entry rules. Arenifi publishes this guide, and guest demos do not use or earn withdrawable funds.',
            link: ['/surviv', 'Try the Arenifi Surviv demo'],
        },
    ],
    closing: 'If you mainly want to recreate the original match format, start with Suroi. If you want to get comfortable with movement and looting first, try Arenifi’s Normal demo.',
};
