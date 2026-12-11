import test from 'node:test';
import assert from 'node:assert/strict';
import { getClipCrop, highlightSupported, startHighlight, isHighlightWorld, submitHighlightFrame } from './capture.js';

function fixture() {
    let time = 0, recorder, stoppedTracks = 0, frames = 0, nextTimer = 0;
    const timeouts = new Map(), intervals = new Map(), results = [];
    class Canvas {
        constructor() { this.width = 1920; this.height = 1080; }
        getContext() { return { drawImage: () => { frames++; }, fillText() {}, fillRect() {} }; }
        captureStream() { return { getTracks: () => [{ stop: () => { stoppedTracks++; } }] }; }
    }
    class Recorder {
        static isTypeSupported = mime => mime.startsWith('video/webm');
        constructor(_stream, options) {
            this.state = 'inactive'; this.mimeType = options.mimeType; recorder = this;
        }
        start() { this.state = 'recording'; }
        stop() { this.state = 'inactive'; }
    }
    const source = new Canvas();
    const env = {
        HTMLCanvasElement: Canvas, MediaRecorder: Recorder, Blob,
        document: { createElement: () => new Canvas() }, performance: { now: () => time },
        setTimeout: (callback, ms) => { timeouts.set(++nextTimer, { callback, ms }); return nextTimer; },
        clearTimeout: id => timeouts.delete(id),
        setInterval: (callback, ms) => { intervals.set(++nextTimer, { callback, ms }); return nextTimer; },
        clearInterval: id => intervals.delete(id),
    };
    const options = { source, portrait: true, seconds: 5, mode: 'Agar', onComplete: result => results.push(result), env };
    return {
        source, env, results, options, timeouts, intervals,
        get recorder() { return recorder; },
        get stoppedTracks() { return stoppedTracks; },
        get frames() { return frames; },
        paint: (n, step) => { for (let i = 0; i < n; i++) { time += step; submitHighlightFrame(source); } },
    };
}

test('portrait crop stays centered on the actor without stretching the image', () => {
    const [x, y, w, h] = getClipCrop(1920, 1080, 540, 960, 0.6, 0.5);
    assert.equal(w / h, 9 / 16);
    assert.equal(x + w / 2, 1920 * 0.6);
    assert.equal(y + h / 2, 540);
    const [right, , rightWidth] = getClipCrop(1920, 1080, 540, 960, 1, 0);
    assert.equal(right + rightWidth, 1920);
    const [, top, , height] = getClipCrop(400, 900, 960, 540, 0, 1);
    assert.equal(top + height, 900);
});

test('recording is opt-in, time- and frame-rate bounded, with one active session per canvas', () => {
    const f = fixture();
    assert.equal(highlightSupported({}), false);
    assert.equal(isHighlightWorld(f.source), false);
    f.paint(30, 8);
    assert.equal(f.frames, 0);
    assert.throws(() => startHighlight({ ...f.options, seconds: 60 }), /unavailable/);
    startHighlight(f.options);
    assert.ok(isHighlightWorld(f.source));
    assert.throws(() => startHighlight(f.options), /unavailable/);
    f.paint(100, 8);
    assert.ok(f.frames >= 12 && f.frames <= 20);
    [...f.timeouts.values()].find(timer => timer.ms === 5000).callback();
    assert.equal(f.recorder.state, 'inactive');
    assert.equal(isHighlightWorld(f.source), false);
    f.recorder.ondataavailable({ data: new Blob(['recording']) });
    f.recorder.onstop();
    assert.equal(f.results[0].clip.size, 9);
    assert.equal(f.stoppedTracks, 1);
    assert.equal(f.timeouts.size + f.intervals.size, 0);
});

test('sustained slow frames end a clip and an oversized encoder chunk is discarded', () => {
    const f = fixture();
    startHighlight(f.options);
    f.paint(12, 55);
    assert.equal(isHighlightWorld(f.source), false);
    f.recorder.ondataavailable({ data: new Blob(['recording']) });
    f.recorder.onstop();
    assert.match(f.results[0].note, /responsive/);
    startHighlight(f.options);
    f.recorder.ondataavailable({ data: { size: 13 * 1024 * 1024 } });
    assert.equal(f.results[1].clip, undefined);
    assert.match(f.results[1].note, /memory limit/);
    assert.equal(f.stoppedTracks, 2);
});

test('route teardown cancels callbacks and releases pending encoder resources', () => {
    const f = fixture();
    const clip = startHighlight(f.options);
    f.paint(20, 17);
    clip.stop();
    clip.dispose();
    clip.dispose();
    assert.equal(f.results.length, 0);
    assert.equal(f.stoppedTracks, 1);
    assert.equal(f.recorder.onstop, null);
    assert.equal(isHighlightWorld(f.source), false);
});
