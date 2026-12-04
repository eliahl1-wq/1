import assert from 'node:assert/strict';
import test from 'node:test';
import { attachMobilePointer, mobileSteeringCue, survivTouchFire } from './mobilePointer.js';

test('steering owns exactly one finger, releases on interruptions and starts again', () => {
    globalThis.window = new EventTarget();
    globalThis.document = new EventTarget();
    const surface = new EventTarget();
    let captured = null;
    surface.setPointerCapture = id => { captured = id; };
    surface.hasPointerCapture = id => captured === id;
    surface.releasePointerCapture = () => { captured = null; };
    const events = [];
    let enabled = true;
    const controls = attachMobilePointer(surface, {
        canStart: () => enabled,
        onStart: e => events.push(`start:${e.pointerId}`),
        onMove: e => events.push(`move:${e.pointerId}`),
        onEnd: () => events.push('end'),
    });
    const send = (target, type, id, pointerType = 'touch') => target.dispatchEvent(
        Object.assign(new Event(type, { cancelable: true }), { pointerId: id, pointerType }),
    );
    try {
        send(surface, 'pointerdown', 1, 'mouse');
        send(surface, 'pointerdown', 1);
        send(surface, 'pointerdown', 2);
        send(window, 'pointerup', 2);
        send(window, 'pointermove', 1);
        window.dispatchEvent(new Event('orientationchange'));
        assert.equal(captured, null);
        send(surface, 'pointerdown', 3);
        send(surface, 'lostpointercapture', 3);
        send(surface, 'pointerdown', 4);
        enabled = false;
        send(window, 'pointermove', 4);
        assert.deepEqual(events, ['start:1', 'move:1', 'end', 'start:3', 'end', 'start:4', 'end']);
    } finally {
        controls.destroy();
        delete globalThis.window;
        delete globalThis.document;
    }
});

test('steering cue distance is responsive yet capped and Surviv fire has hysteresis', () => {
    assert.ok(mobileSteeringCue(110, 12).gap > mobileSteeringCue(20, 12).gap);
    assert.equal(mobileSteeringCue(1000, 12).gap, mobileSteeringCue(3000, 12).gap);
    assert.equal(survivTouchFire(0.25, false), false);
    assert.equal(survivTouchFire(0.32, false), true);
    assert.equal(survivTouchFire(0.25, true), true);
    assert.equal(survivTouchFire(0, true), false);
});
