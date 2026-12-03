const API = 'https://api.geckoterminal.com/api/v2/networks/solana';
const RANGES = {
    '1H': ['minute', 1, 60],
    '6H': ['minute', 5, 72],
    '24H': ['minute', 15, 96],
    '7D': ['hour', 1, 168],
};

function numberOrNull(value) {
    if (value == null || value === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
}

async function getPool(mint, signal) {
    const response = await fetch(`${API}/tokens/${encodeURIComponent(mint)}/pools`, { signal });
    if (!response.ok) throw new Error(`GeckoTerminal market data unavailable (${response.status})`);
    const { data } = await response.json();
    const tokenId = `solana_${mint}`;
    const pools = Array.isArray(data) ? data : [];
    const matching = pools.flatMap(pool => {
        const base = pool.relationships?.base_token?.data?.id === tokenId;
        const quote = pool.relationships?.quote_token?.data?.id === tokenId;
        if ((!base && !quote) || !pool.attributes?.address) return [];
        return [{ ...pool.attributes, side: base ? 'base' : 'quote' }];
    });
    return matching.sort((a, b) => Number(b.reserve_in_usd || 0) - Number(a.reserve_in_usd || 0))[0] ?? null;
}

export async function getGeckoMarketSnapshot({ mint, signal }) {
    const pool = await getPool(mint, signal);
    const price = numberOrNull(pool?.[`${pool.side}_token_price_usd`]);
    if (!(price > 0)) throw new Error('No matching pool price is available');
    return {
        price,
        // These metrics describe the pool's base token.
        priceChange24h: pool.side === 'base' ? numberOrNull(pool.price_change_percentage?.h24) : null,
        fdv: pool.side === 'base' ? numberOrNull(pool.fdv_usd) : null,
        marketCap: pool.side === 'base' ? numberOrNull(pool.market_cap_usd) : null,
        liquidity: numberOrNull(pool.reserve_in_usd),
        volume24h: numberOrNull(pool.volume_usd?.h24),
        updatedAt: new Date().toISOString(),
    };
}

export async function getGeckoMarketCandles({ mint, range, signal }) {
    const pool = await getPool(mint, signal);
    if (!pool) return [];
    const [timeframe, aggregate, limit] = RANGES[range];
    const query = new URLSearchParams({
        aggregate: String(aggregate),
        limit: String(limit),
        currency: 'usd',
        token: pool.side,
        include_empty_intervals: 'true',
    });
    const response = await fetch(`${API}/pools/${encodeURIComponent(pool.address)}/ohlcv/${timeframe}?${query}`, { signal });
    if (!response.ok) throw new Error(`GeckoTerminal chart unavailable (${response.status})`);
    const payload = await response.json();
    const rows = payload?.data?.attributes?.ohlcv_list;
    return (Array.isArray(rows) ? rows : [])
        .map(row => ({ time: Number(row[0]), close: Number(row[4]) }))
        .filter(point => Number.isFinite(point.time) && Number.isFinite(point.close) && point.close > 0)
        .sort((a, b) => a.time - b.time);
}
