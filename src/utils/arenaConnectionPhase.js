export function getArenaConnectionPhase({ connected, ready, reconnecting, preparing, error, progressMessage } = {}) {
    if (error) return 'error';
    if (preparing) return 'prepare';
    if (reconnecting) return 'reconnect';
    if (!connected) return 'connect';
    if (ready || /^preparing the .+ arena/i.test(progressMessage || '')) return 'sync';
    return 'entry';
}
