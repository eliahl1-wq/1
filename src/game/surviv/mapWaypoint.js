const SURVIV_MAP_EDGE_PADDING = 14;

export function getSurvivMapProjection(canvasSize, worldHalf) {
    const padding = SURVIV_MAP_EDGE_PADDING;
    const size = canvasSize - padding * 2;
    const scale = size / (worldHalf * 2);
    return {
        padding,
        size,
        scale,
        toMap: (x, y) => ({
            x: padding + (x + worldHalf) * scale,
            y: padding + (y + worldHalf) * scale,
        }),
        toWorld: (x, y) => {
            if (x < padding || y < padding || x > padding + size || y > padding + size) return null;
            return { x: (x - padding) / scale - worldHalf, y: (y - padding) / scale - worldHalf };
        },
    };
}

const WAYPOINT_ARRIVAL_RADIUS = 64;
const WORLD_UNITS_PER_METER = 40;
const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function getSurvivWaypointGuidance(player, waypoint) {
    const dx = waypoint.x - player.x;
    const dy = waypoint.y - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= WAYPOINT_ARRIVAL_RADIUS) return null;

    const angle = Math.atan2(dx, -dy) * 180 / Math.PI;
    return {
        angle: Math.round(angle / 5) * 5,
        direction: COMPASS_POINTS[(Math.round(angle / 45) + 8) % 8],
        distance: Math.max(5, Math.round(distance / WORLD_UNITS_PER_METER / 5) * 5),
    };
}
