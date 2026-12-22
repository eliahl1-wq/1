export function agarKeyboardAction(event) {
    if (event.repeat || event.defaultPrevented || event.isComposing || event.altKey || event.metaKey || event.ctrlKey) return null;
    if (event.target?.closest?.('input, textarea, select, button, [role="textbox"], [contenteditable]:not([contenteditable="false"])')) return null;
    if (event.code === 'Space') return 'split';
    if (event.code === 'KeyW') return 'eject';
    return null;
}

// Mouse/touch positions are coalesced. Flush the most recent aim before the
// action so a flick and split in the same frame use the same direction.
export function sendAgarAction(socket, steer, action) {
    if (!socket?.connected || (action !== 'split' && action !== 'eject')) return;
    steer({}, { reliable: true });
    socket.emit(action === 'split' ? '2' : '1');
}

// Use the same mass-weighted centre as the renderer. Zooming based on area
// alone can push the smaller piece off a narrow screen after a split.
export function agarCameraZoom(player, width, height) {
    let area = 0;
    let extentX = 0;
    let extentY = 0;
    for (const cell of player.cells || []) {
        const radius = Number(cell.radius) || 0;
        area += radius * radius;
        extentX = Math.max(extentX, Math.abs(cell.x - player.x) + radius);
        extentY = Math.max(extentY, Math.abs(cell.y - player.y) + radius);
    }
    const sizeZoom = area ? Math.min(1, (58 / Math.sqrt(area)) ** .36) : 1;
    if (player.cells?.length < 2 || !area) return Math.max(.38, sizeZoom);
    const fit = Math.min(width * .44 / extentX, height * .44 / extentY);
    return Math.max(.38, Math.min(sizeZoom, fit));
}

// Both timestamps come from the same snapshot, so the countdown is
// independent of the player's wall clock.
export function agarZoneGuide(zone, snapshotAt, player) {
    if (!(zone?.targetRadius > 0) || zone.targetRadius >= zone.radius
        || !Number.isFinite(zone.targetX) || !Number.isFinite(zone.targetY)
        || !Number.isFinite(player?.x) || !Number.isFinite(player?.y)
        || !Number.isFinite(zone.nextShrinkAt) || !Number.isFinite(snapshotAt)) return null;
    const dx = zone.targetX - player.x;
    const dy = zone.targetY - player.y;
    return {
        seconds: Math.max(0, Math.ceil((zone.nextShrinkAt - snapshotAt) / 1000)),
        outside: Math.hypot(dx, dy) > zone.targetRadius,
        angle: Math.atan2(dy, dx),
    };
}
