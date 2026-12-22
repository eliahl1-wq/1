export const PLAYER_WHEEL_ZOOM_MIN = 0.88;
export const PLAYER_WHEEL_ZOOM_MAX = 1;
export const PLAYER_WHEEL_ZOOM_STEP = 0.04;

export function adjustPlayerWheelZoom(current, deltaY) {
    const value = Number.isFinite(current) ? current : PLAYER_WHEEL_ZOOM_MAX;
    if (!Number.isFinite(deltaY) || deltaY === 0) {
        return Math.max(PLAYER_WHEEL_ZOOM_MIN, Math.min(PLAYER_WHEEL_ZOOM_MAX, value));
    }
    const next = value + (deltaY < 0 ? PLAYER_WHEEL_ZOOM_STEP : -PLAYER_WHEEL_ZOOM_STEP);
    return Math.max(PLAYER_WHEEL_ZOOM_MIN, Math.min(PLAYER_WHEEL_ZOOM_MAX, Number(next.toFixed(2))));
}

// Inventory stores only the two firearm slots. Slot 2 always has melee.
export function nextWeaponSlot(currentSlot, deltaY, weapons) {
    const current = [0, 1, 2].includes(currentSlot) ? currentSlot : 2;
    if (!Number.isFinite(deltaY) || !deltaY) return current;
    const direction = deltaY < 0 ? -1 : 1;
    for (let step = 1; step <= 3; step++) {
        const slot = (current + step * direction + 3) % 3;
        if (slot === 2 || !weapons || weapons[slot]) return slot;
    }
    return current;
}
