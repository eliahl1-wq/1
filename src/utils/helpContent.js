import { ENTRY_TIERS, COMPETITIVE_ENTRY_TIERS } from '../constants/economy.js';

export const FAQ_ITEMS = [
    {
        q: 'Can I try Arenifi without an account or deposit?',
        a: 'Yes. Start a guest demo from the Agar, Slither or Surviv lobby. The demo does not use real funds, and its balance cannot be withdrawn.',
    },
    {
        q: 'Does Arenifi support real-money matches?',
        a: 'Yes, where staked play is available. You deposit Solana (SOL), choose an eligible entry option and play for an arena balance. Successful cashouts credit your Arenifi account balance, which can then be withdrawn as SOL.',
    },
    {
        q: 'How do I deposit?',
        a: 'After creating an account, go to the lobby and send SOL to your personal deposit address by copying the address or scanning its QR code.',
    },
    {
        q: 'How does cashing out work?',
        a: 'While in a supported game, hold the cash-out button for a few seconds. After the server confirms it, your arena balance minus the displayed fee is credited to your Arenifi account. You can then request a withdrawal to a Solana address.',
    },
    {
        q: 'What happens if I die?',
        a: 'In supported staked arenas, dying can end the run and its in-game balance may drop as loot for other players. Check the rules of the selected mode before joining.',
    },
    {
        q: 'What are the entry tiers?',
        a: 'Entry tiers depend on the mode. The lobby shows the current price for each available option before you join; modes with different tiers can use separate matchmaking pools.',
    },
    {
        q: 'Do games use bots?',
        a: 'Some Arenifi modes use server-controlled bots to keep the arena active. Live player counts are shown separately in the mode selector when available.',
    },
    {
        q: 'How are deposits held?',
        a: 'Arenifi uses custodial deposit wallets and processes withdrawals on Solana. Crypto and custodial services involve risk. Never share your password or wallet secret with anyone claiming to be support.',
    },
    {
        q: 'Which wallets can I deposit from?',
        a: 'You can send SOL from any Solana wallet to your personal deposit address. No wallet connection is required.',
    },
    {
        q: 'Can I play on mobile?',
        a: 'Yes. Arenifi works in mobile browsers with touch controls for movement and actions. For the best experience, use landscape mode on larger phones.',
    },
    {
        q: 'How do I contact support?',
        a: 'Email support@arenifi.fun with your username and a description of the issue, or use the Report bug button for technical problems.',
    },
];

export const STEPS = [
    {
        num: '01',
        title: 'Create your account',
        desc: 'Sign up in seconds with email or Google. Your wallet is generated automatically — no seed phrase needed.',
        icon: '👤',
    },
    {
        num: '02',
        title: 'Deposit Solana',
        desc: 'Send SOL to your personal deposit address by copying it or scanning the QR code. Funds appear after Solana confirmation.',
        icon: '◎',
    },
    {
        num: '03',
        title: 'Pick a mode & stake',
        desc: 'Choose a mode and review the current entry options in the lobby. Availability and rules vary by mode.',
        icon: '⚔',
    },
    {
        num: '04',
        title: 'Grow & dominate',
        desc: 'Collect resources, outplay opponents and grow your arena balance. Some modes also use server-controlled bots to keep matches active.',
        icon: '🎯',
    },
    {
        num: '05',
        title: 'Cash out in supported modes',
        desc: 'In supported modes, hold the cash-out button when you\'re ready. After server confirmation and the displayed fee, the balance is credited to your Arenifi account for withdrawal.',
        icon: '💰',
    },
];

export const MODES = [
    {
        name: 'Agar Normal',
        desc: 'Classic blob arena. Grow by eating pellets and other players. Golden blobs are worth extra.',
        stakes: `$${ENTRY_TIERS.join(' / $')}`,
    },
    {
        name: 'Slither Normal',
        desc: 'High-stakes snake battles. Trap opponents, grow longer, and cash out your dollar balance.',
        stakes: `$${ENTRY_TIERS.join(' / $')}`,
    },
    {
        name: 'Slither Arena',
        desc: 'Competitive mode with shrinking zones and separate stake pools.',
        stakes: `$${COMPETITIVE_ENTRY_TIERS.join(' / $')}`,
    },
];

