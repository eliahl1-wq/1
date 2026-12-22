import test from 'node:test';
import assert from 'node:assert/strict';
import { SlitherPresentation } from './presentation.js';

function snake(x, extra = {}) {
    return {
        id: 'me', isYou: true, angle: 0,
        segments: [{ x, y: 1 }, { x: x - 4, y: 1 }],
        ...extra,
    };
}

test('40 Hz motion stays even at different refresh rates and with uneven packet delivery', () => {
    for (const hz of [60, 90, 120, 144, 240]) {
        for (const jitter of [0, 5, 12]) {
            const view = new SlitherPresentation();
            let tick = 0;
            let previous = 0;
            let squaredError = 0;
            const arrival = () => tick * 25 + jitter * Math.sin(tick * 2.7);
            for (let frame = 0; frame <= hz * 4; frame++) {
                const now = frame * 1000 / hz;
                while (arrival() <= now) {
                    view.update([snake(tick * 2.5), snake(tick * 2.5 + 20, { id: 'other', isYou: false })], arrival());
                    tick++;
                }
                view.sample(now, 1 / hz);
                const [head, tail] = view.states.get('me').segments;
                const other = view.states.get('other').segments[0];
                assert.ok(Math.abs(head.x - tail.x - 4) < 1e-6);
                assert.ok(Math.abs(other.x - head.x - 20) < 1e-6);
                if (frame > hz) {
                    const speed = (head.x - previous) * hz;
                    squaredError += (speed / 100 - 1) ** 2;
                    assert.ok(now - head.x * 10 < (jitter ? 45 : 30), 'bounded presentation delay');
                }
                previous = head.x;
            }
            const rms = Math.sqrt(squaredError / (3 * hz));
            assert.ok(rms < (jitter ? 0.05 : 1e-6), `${hz} Hz, ${jitter} ms jitter, speed error ${rms}`);
        }
    }
});

test('turns follow the short arc and a missing update never predicts a collision', () => {
    const view = new SlitherPresentation();
    const a = snake(0, { angle: Math.PI - 0.1 });
    const b = snake(4, { angle: -Math.PI + 0.1 });
    view.update([a], 0);
    view.update([b], 25);
    view.sample(40, 1 / 60);
    const state = view.states.get('me');
    assert.ok(state.segments[0].x > 0 && state.segments[0].x < 4);
    assert.ok(Math.abs(Math.abs(state.angle) - Math.PI) < 0.03);
    assert.equal(a.segments[0].x, 0);
    assert.equal(b.segments[0].x, 4);
    view.sample(300, 0.1);
    assert.deepEqual(state.segments, b.segments);
    view.update([snake(24)], 325);
    assert.equal(view.states.get('me').segments[0].x, 24);
});

test('teleport, disappearance and reset discard old positions immediately', () => {
    const view = new SlitherPresentation();
    view.update([snake(0)], 0);
    view.update([snake(350)], 25);
    view.sample(30, 0.01);
    assert.equal(view.states.get('me').segments[0].x, 350);
    view.update([], 50);
    assert.equal(view.states.size, 0);
    view.update([snake(340)], 75);
    assert.equal(view.states.get('me').segments[0].x, 340);
    view.reset();
    assert.equal(view.states.size, 0);
    view.update([snake(10)], 100);
    assert.equal(view.states.get('me').segments[0].x, 10);
});

test('a change in network point density keeps the bend and tail in place', () => {
    const view = new SlitherPresentation();
    const spine = xs => xs.map(x => ({ x, y: Math.min(x, 40 - x) }));
    view.update([snake(0, { sct: 12, segments: spine([0, 20, 40]) })], 0);
    view.update([snake(0, { sct: 12, segments: spine([0, 10, 20, 30, 40]) })], 25);
    view.sample(40, 1 / 60);
    assert.deepEqual(view.states.get('me').segments, spine([0, 10, 20, 30, 40]));
});

test('burst delivery is bounded even when the display is paused', () => {
    const view = new SlitherPresentation();
    for (let i = 0; i < 30; i++) view.update([snake(i)], 50);
    assert.ok(view.states.get('me').frames.length <= 4);
    view.sample(180, 0.1);
    assert.equal(view.states.get('me').segments[0].x, 29);
});
