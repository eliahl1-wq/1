import test from 'node:test';
import assert from 'node:assert/strict';
import {
    drawCraftedFurniture, drawCraftedFixtures, drawRoofCourses, drawRoofWingRelief,
    drawInteriorAccessories, drawDestinationRoof, drawDestinationFloorMarkings,
} from './architectureArt.js';

function recorder() {
    const calls = [];
    const ctx = new Proxy({}, {
        set(target, key, value) { calls.push([key, value]); target[key] = value; return true; },
        get(target, key) {
            if (key in target) return target[key];
            return (...args) => {
                assert.ok(args.every(value => typeof value !== 'number' || Number.isFinite(value)), `finite ${key}`);
                if (key === 'arc') assert.ok(args[2] >= 0);
                if (key === 'roundRect') assert.ok(args[2] > 0 && args[3] > 0);
                calls.push([key, ...args]);
            };
        },
    });
    return { ctx, calls };
}
test('furniture art is deterministic across horizontal, vertical and small footprints', () => {
    for (const variant of ['bed','bunkBed','hospitalBed','sofa','armchair','entryBench','prisonBench','dresser','locker','medicalCabinet','workbench','desk','nightstand','coffeeTable']) {
        for (const [w,h] of [[82,44],[44,82],[28,28]]) {
            const a = recorder(), b = recorder();
            const obstacle = { w, h, x: 240, y: -100, variant };
            assert.equal(drawCraftedFurniture(a.ctx, obstacle, variant), true);
            drawCraftedFurniture(b.ctx, obstacle, variant);
            assert.deepEqual(a.calls, b.calls);
            assert.equal(a.calls.filter(c => c[0] === 'save').length, a.calls.filter(c => c[0] === 'restore').length);
            assert.ok(a.calls.length < 500, 'bounded drawing cost');
        }
    }
    assert.equal(drawCraftedFurniture(recorder().ctx, {w:40,h:40}, 'unknown'), false);
});
test('roof courses and remaining interior details have bounded, stable geometry', () => {
    const outline = [[-380,-230],[380,-230],[380,20],[150,20],[150,230],[-150,230],[-150,20],[-380,20]].map(([x,y]) => ({x,y}));
    const wingA = recorder(), wingB = recorder();
    drawRoofWingRelief(wingA.ctx, outline); drawRoofWingRelief(wingB.ctx, outline);
    assert.deepEqual(wingA.calls, wingB.calls);
    assert.ok(wingA.calls.length < 180);
    for (const variant of ['residence-clay','warehouse','barn']) {
        const a = recorder(), b = recorder();
        drawRoofCourses(a.ctx, 720, 560, variant); drawRoofCourses(b.ctx, 720, 560, variant);
        assert.deepEqual(a.calls, b.calls);
        assert.ok(a.calls.length < 30000);
    }
    for (const variant of ['bookshelf','diningTable','kitchenCounter','labBench','toilet','bathtub','vanity','generator','housePlant']) {
        const a = recorder();
        drawInteriorAccessories(a.ctx, {w:82,h:44}, variant);
        assert.ok(a.calls.length > 2);
    }
});

test('crafted fixtures stay deterministic, clipped and bounded across authoritative aspect ratios', () => {
    const variants = ['kitchenCounter', 'labBench', 'bookshelf', 'displayShelf', 'storageShelf', 'controlConsole', 'machine', 'industrial', 'generator', 'serverRack', 'bathtub', 'vanity', 'marketStall', 'pumpAssembly'];
    for (const variant of variants) {
        for (const [w, h] of [[118, 34], [34, 118], [82, 44], [24, 24]]) {
            const a = recorder(), b = recorder();
            const o = { w, h, x: 200, y: -700, variant, hp: 34, maxHp: 48 };
            assert.equal(drawCraftedFixtures(a.ctx, o, variant), true);
            assert.equal(drawCraftedFixtures(b.ctx, { ...o, x: -500, y: 800 }, variant), true);
            assert.deepEqual(a.calls, b.calls, `${variant} remains reusable at other world coordinates`);
            assert.equal(a.calls.filter(c => c[0] === 'save').length, 1);
            assert.equal(a.calls.filter(c => c[0] === 'restore').length, 1);
            assert.equal(a.calls.filter(c => c[0] === 'clip').length, 1);
            assert.deepEqual(a.calls.find(c => c[0] === 'rect'), ['rect', -Math.max(w, h) / 2, -Math.min(w, h) / 2, Math.max(w, h), Math.min(w, h)]);
            assert.equal(a.calls.some(c => c[0] === 'rotate'), h > w);
            assert.ok(a.calls.length < 650, `${variant} has bounded sprite generation cost`);
            assert.ok(!a.calls.some(c => ['shadowBlur', 'createLinearGradient', 'createRadialGradient', 'filter'].includes(c[0])), 'no frame-dependent or expensive material effects');
        }
    }
    for (const o of [{ w: 20, h: 60 }, { w: 30, h: Infinity }, { w: NaN, h: 30 }]) {
        const a = recorder();
        assert.equal(drawCraftedFixtures(a.ctx, o, 'labBench'), false);
        assert.deepEqual(a.calls, [], 'unsupported geometry preserves the fallback canvas state');
    }
    assert.equal(drawCraftedFixtures(recorder().ctx, { w: 34, h: 70 }, 'unknown'), false);
});

test('destination roofs have distinct bounded geometry and rotate with portrait buildings', () => {
    const roofPalettes = new Set();
    for (const variant of ['canalPump', 'rangerPost', 'marketHall']) {
        const landscape = recorder();
        const portrait = recorder();
        assert.equal(drawDestinationRoof(landscape.ctx, 640, 380, variant), true);
        assert.equal(drawDestinationRoof(portrait.ctx, 380, 640, variant), true);
        assert.deepEqual(portrait.calls[1], ['rotate', Math.PI / 2]);
        assert.deepEqual(portrait.calls.slice(2), landscape.calls.slice(1));
        assert.equal(landscape.calls[0][0], 'save');
        assert.equal(landscape.calls.at(-1)[0], 'restore');
        assert.ok(landscape.calls.length < 450);
        roofPalettes.add(landscape.calls.find(([key]) => key === 'fillStyle')?.[1]);
    }
    assert.equal(roofPalettes.size, 3);

    const unaffected = recorder();
    assert.equal(drawDestinationRoof(unaffected.ctx, 640, 380, 'cabin'), false);
    assert.equal(drawDestinationFloorMarkings(unaffected.ctx, 640, 380, 'rangerPost'), false);
    assert.deepEqual(unaffected.calls, []);
});
