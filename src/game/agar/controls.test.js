import test from 'node:test';
import assert from 'node:assert/strict';
import { agarCameraZoom, agarKeyboardAction, agarZoneGuide, sendAgarAction } from './controls.js';
import { agarInputSignature, createLatestInputSender } from '../latestInput.js';

test('Agar hotkeys leave text fields, focused controls and browser shortcuts alone', () => {
    assert.equal(agarKeyboardAction({ code: 'Space' }), 'split');
    assert.equal(agarKeyboardAction({ code: 'KeyW' }), 'eject');
    for (const key of ['ctrlKey', 'metaKey', 'altKey', 'repeat', 'isComposing', 'defaultPrevented']) {
        assert.equal(agarKeyboardAction({ code: 'KeyW', [key]: true }), null);
    }
    for (const tag of ['input', 'textarea', 'button', 'select']) {
        assert.equal(agarKeyboardAction({ code: 'Space', target: { closest: s => s.includes(tag) } }), null);
    }
});

test('a same-frame aim change reaches the server before the split, including under backpressure', () => {
    const sent = [];
    const socket = { connected: true, emit: (...args) => sent.push(args), io: { engine: { transport: { writable: false } } } };
    const sender = createLatestInputSender({ socket, event: '0', signature: agarInputSignature, now: () => 0 });
    const aim = { x: -120, y: 80 };
    const steer = (_, options) => sender.send(aim, options);
    steer();
    assert.deepEqual(sent, []);
    sendAgarAction(socket, steer, 'split');
    assert.deepEqual(sent, [['0', aim], ['2']]);
    socket.connected = false;
    sendAgarAction(socket, steer, 'eject');
    assert.equal(sent.length, 2);
});

test('split framing accounts for horizontal and vertical spread and respects zoom limits', () => {
    const me = { x: 0, y: 0, cells: [{ x: 0, y: 0, radius: 32 }] };
    assert.equal(agarCameraZoom(me, 390, 844), 1);
    me.cells.push({ x: 280, y: 0, radius: 20 });
    assert.ok(agarCameraZoom(me, 390, 844) * 300 < 195);
    assert.equal(agarCameraZoom(me, 1200, 800), 1);
    me.cells[1].y = -320;
    assert.ok(agarCameraZoom(me, 844, 390) * 340 < 195);
    me.cells[1].y = 1200;
    assert.equal(agarCameraZoom(me, 844, 390), .38);
});

test('only players beyond the next zone need guidance, and the final zone has no countdown', () => {
    const zone = { targetX: 400, targetY: 400, radius: 300, targetRadius: 200, nextShrinkAt: 60000 };
    const guide = agarZoneGuide(zone, 51600, { x: 650, y: 400 });
    assert.deepEqual(guide, { seconds: 9, outside: true, angle: Math.PI });
    assert.equal(agarZoneGuide(zone, 51600, { x: 600, y: 400 }).outside, false);
    assert.equal(agarZoneGuide({ ...zone, radius: 200 }, 51600, { x: 400, y: 400 }), null);
});
