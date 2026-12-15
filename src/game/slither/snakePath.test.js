import test from 'node:test';
import assert from 'node:assert/strict';
import { alignDrawnNeck, densifySpine, fitSpineToArcLength, stepSnakeBody, updateBodyAlongPath } from './snakePath.js';

test('resampled neck follows the displayed angle without moving the head or trailing body', () => {
    const points = Array.from({ length: 10 }, (_, i) => ({ x: 7 + i / 2, y: 10 - 3 * i }));
    const before = structuredClone(points);
    alignDrawnNeck(points, Math.PI / 2, 7, 3);
    assert.deepEqual(points[0], before[0]);
    for (let i = 1; i <= 2; i++) {
        assert.ok(Math.abs(points[i].x - 7) < 1e-8);
        assert.equal(points[i].y, 10 - i * 3);
    }
    assert.ok(points[3].x > 7 && points[3].x < before[3].x);
    assert.deepEqual(points.slice(4), before.slice(4));
});

test('an already dense large spine is reused without per-frame allocations', () => {
    const spine = Array.from({ length: 1200 }, (_, index) => ({ x: -index * 5, y: Math.sin(index * 0.03) * 20 }));
    assert.equal(densifySpine(spine, 8), spine);
});

test('long network edges are still subdivided for smooth bends', () => {
    const spine = [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 30, y: 10 }];
    const dense = densifySpine(spine, 6);
    assert.notEqual(dense, spine);
    assert.ok(dense.length > spine.length);
});

test('downsampled curve loss cannot become a long rigid tail extension', () => {
    const spine = [{ x: 0, y: 0 }, { x: -4, y: 0 }, { x: -8, y: 0 }];
    const grown = fitSpineToArcLength(spine, 48, 3.6);
    const tail = grown[grown.length - 1];
    const originalTail = spine[spine.length - 1];
    const extension = Math.hypot(tail.x - originalTail.x, tail.y - originalTail.y);

    assert.ok(extension <= 3.601, `tail may only use fractional segment growth, got ${extension}`);
    assert.equal(fitSpineToArcLength(spine, 48).length, spine.length,
        'curve compression alone must not synthesize any tail');
});
test('a 1200-segment tail stays distributed when path history must be extended', () => {
    const segments = Array.from({ length: 1200 }, () => ({ x: 0, y: 0 }));
    const state = { path: [{ x: 0, y: 0 }, { x: -5.4, y: 0 }] };
    updateBodyAlongPath(state, segments, 5.4, 0, 0, 0, 1200);

    const tail = segments[segments.length - 1];
    const beforeTail = segments[segments.length - 2];
    assert.ok(Math.hypot(tail.x - beforeTail.x, tail.y - beforeTail.y) > 5,
        'the final tail points must not collapse into one rigid collision pile');
    assert.ok(state.path.length >= 1200, 'path history should cover the full large body');
});
test('the local snake can use faster smoothing without changing remote snake smoothing', () => {
    const makeState = () => ({ segments: [{ x: 0, y: 0 }], angle: 0 });
    const local = makeState();
    const remote = makeState();
    const target = [{ x: 10, y: 0 }];
    const meta = { segmentCount: 1, fam: 0 };

    stepSnakeBody(local, meta, target, 1, 1 / 60, 0, {
        skipDensify: true,
        smoothTime: 0.024,
        angleSmoothTime: 0.018,
    });
    stepSnakeBody(remote, meta, target, 1, 1 / 60, 0, {
        skipDensify: true,
        smoothTime: 0.06,
        angleSmoothTime: 0.045,
    });

    assert.ok(local.segments[0].x > remote.segments[0].x * 2);
    assert.ok(local.angle > remote.angle);
});
