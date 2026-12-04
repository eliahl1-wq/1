import { formatBalanceAmount } from '../utils/displayCurrency.js';

export default function ArenaLeaderboard({ entries, playerId, hideNames, battleRoyale, solPrice, currency, unnamedLabel }) {
    if (!entries.length) return null;
    const title = battleRoyale ? 'Eliminations' : 'Leaderboard';

    return (
        <section className="arena-leaderboard" aria-label={title}>
            <h4>{title}</h4>
            <ol>
                {entries.map((player, index) => {
                    const isMe = player.id === playerId;
                    return (
                        <li key={player.id ?? index} className={isMe ? 'is-me' : undefined} aria-current={isMe ? 'true' : undefined}>
                            <span className="arena-leaderboard__name">
                                {index + 1}. {hideNames && !isMe ? '???' : ((player.name ?? player.username) || unnamedLabel)}
                            </span>
                            <span className="arena-leaderboard__value">
                                {battleRoyale ? `${player.kills ?? 0} kills` : formatBalanceAmount(player.balance ?? 0, solPrice, currency)}
                            </span>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
