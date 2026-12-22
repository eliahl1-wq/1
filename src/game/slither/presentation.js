import { interpolateSnakeBody, resetVisualGrowth, stepSnakeBody } from './snakePath.js';

const TICK_MS = 1000 / 40;

// Keep the camera and every visible spine on the same timeline. Only positions
// and heading are buffered. Visibility, boost and HUD data use the latest tick.
export class SlitherPresentation {
    constructor() {
        this.states = new Map();
        this.reset();
    }

    reset() {
        this.states.clear();
        this.lastArrival = null;
        this.tickTime = 0;
        this.jitter = 0;
        this.delay = TICK_MS + 3;
        this.sequence = 0;
    }

    update(snakes, now) {
        if (this.lastArrival != null && (now < this.lastArrival || now - this.lastArrival > 150)) {
            this.reset();
        }
        // Ease small delivery jitter toward the 40 Hz simulation clock. Bound
        // drift in both directions after a dropped packet or a burst of ticks.
        const expected = this.lastArrival == null ? now : this.tickTime + TICK_MS;
        const error = now - expected;
        this.jitter += (Math.min(25, Math.abs(error)) - this.jitter) * 0.1;
        this.tickTime = Math.max(now - 14, Math.min(now + 14, expected + error * 0.1));
        this.lastArrival = now;
        this.sequence++;
        for (const snake of snakes) {
            const head = snake.segments?.[0];
            if (!head) continue;
            let state = this.states.get(snake.id);
            const previous = state?.frames.at(-1)?.snake.segments[0];
            if (!previous || (head.x - previous.x) ** 2 + (head.y - previous.y) ** 2 > 220 ** 2) {
                state = {
                    segments: snake.segments.map(({ x, y }) => ({ x, y })),
                    angle: snake.angle ?? 0,
                    frames: [],
                };
                resetVisualGrowth(state, null, snake.fam ?? 0, snake.sct || snake.segments.length);
                this.states.set(snake.id, state);
            }
            state.sequence = this.sequence;
            // Socket snapshots are immutable. Retain their references, never
            // make a second copy of every long snake on every network update.
            const frames = state.frames;
            if (frames.length === 4) frames.shift();
            frames.push({ at: this.tickTime, snake });
        }
        for (const [id, state] of this.states) {
            if (state.sequence !== this.sequence) this.states.delete(id);
        }
    }

    sample(now, dt, offline = false) {
        // Keep only a few ms of headroom on a steady connection. Ease toward
        // a larger margin under sustained jitter without pausing for a frame.
        const margin = Math.max(3, Math.min(18, this.jitter * 1.6 + 1));
        this.delay += (TICK_MS + margin - this.delay) * (1 - Math.exp(-dt / 0.22));
        const time = now - this.delay;
        for (const state of this.states.values()) {
            const frames = state.frames;
            if (offline) {
                // Studio exports drive a fixed simulation step independent of wall time.
                const snake = frames.at(-1).snake;
                stepSnakeBody(state, { segmentCount: snake.sct || snake.segments.length, fam: snake.fam },
                    snake.segments, snake.angle, dt, now, {
                        skipDensify: true,
                        smoothTime: snake.isYou ? 0.024 : 0.06,
                        angleSmoothTime: snake.isYou ? 0.018 : 0.045,
                    });
                continue;
            }
            while (frames.length > 1 && frames[1].at <= time) frames.shift();
            const from = frames[0];
            const to = frames[1] || from;
            // Stop at the last confirmed position when the connection stalls.
            const mix = to.at > from.at ? Math.max(0, (time - from.at) / (to.at - from.at)) : 0;
            interpolateSnakeBody(state, from.snake, to.snake, mix, dt);
        }
    }
}
