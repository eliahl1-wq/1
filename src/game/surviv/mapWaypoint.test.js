import assert from 'node:assert/strict';
import test from 'node:test';
import { getSurvivMapProjection, getSurvivWaypointGuidance } from './mapWaypoint.js';

test('a map waypoint uses the drawn geometry in normal and BR matches', () => {
    for (const [size, worldHalf] of [[640, 10000], [240, 4200]]) {
        const { toMap, toWorld } = getSurvivMapProjection(size, worldHalf);
        assert.deepEqual(toWorld(size / 2, size / 2), { x: 0, y: 0 });
        assert.equal(toWorld(1, size / 2), null, 'the canvas frame is not playable');
        assert.deepEqual(toWorld(14, 14), { x: -worldHalf, y: -worldHalf });

        const target = { x: worldHalf * 0.6, y: worldHalf * -0.5 };
        const mapPoint = toMap(target.x, target.y);
        const waypoint = toWorld(mapPoint.x, mapPoint.y);
        assert.ok(Math.abs(waypoint.x - target.x) < 0.001);
        assert.ok(Math.abs(waypoint.y - target.y) < 0.001);
    }
});

test('waypoint bearings follow world axes and finish on arrival', () => {
    const player = { x: 150, y: 500 };
    assert.deepEqual(getSurvivWaypointGuidance(player, { x: 150, y: -500 }), {
        angle: 0, direction: 'N', distance: 25,
    });
    assert.deepEqual(getSurvivWaypointGuidance(player, { x: 550, y: 900 }), {
        angle: 135, direction: 'SE', distance: 15,
    });
    assert.deepEqual(getSurvivWaypointGuidance(player, { x: -250, y: 500 }), {
        angle: -90, direction: 'W', distance: 10,
    });
    assert.equal(getSurvivWaypointGuidance(player, { x: 190, y: 525 }), null);
});
