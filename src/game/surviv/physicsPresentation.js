export function grenadeSnapshotBounced(bullet, previous) {
    return !!(bullet.isGrenade || bullet.weaponType === 'grenade')
        && (Number(bullet.bounceCount) || 0) !== (Number(previous.bounceCount) || 0);
}

export function projectileLeadTicks(bullet, ageMs) {
    // A grenade's next velocity is not proof of a free path. Do not invent a
    // position beyond the last collision-checked server snapshot.
    if (bullet.isGrenade || bullet.weaponType === 'grenade') return 0;
    return Math.max(0, Math.min(1.15, ageMs / 25));
}

export function lootBurstPosition(item, progress) {
    const t = Math.max(0, Math.min(1, progress));
    const ease = 1 - (1 - t) ** 3;
    // Pop/rotation/scale carry the airborne impression. A screen-Y arc moved
    // otherwise valid indoor loot over the north wall and through the roof.
    return { x: item.spawnX + (item.x - item.spawnX) * ease,
        y: item.spawnY + (item.y - item.spawnY) * ease };
}
