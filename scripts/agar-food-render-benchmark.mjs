// Isolated draw-submission benchmark: same positions/radii, no network/engine.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE
    ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) });
try {
    const page = await browser.newPage();
    await page.route('**/*', route =>
        new URL(route.request().url()).origin === 'http://127.0.0.1:5176' ? route.continue() : route.abort());
    await page.goto('http://127.0.0.1:5176/@vite/client');
    const result = await page.evaluate(async () => {
        const { drawFood, drawFoodBatch } = await import('/src/game/agar/render.js');
        const canvas = document.createElement('canvas');
        canvas.width = 842;
        canvas.height = 390;
        const graph = canvas.getContext('2d');
        const pellets = Array.from({ length: 720 }, (_, i) => ({
            x: (i * 331) % 830 + 5, y: (i * 307) % 380 + 5, radius: 2, hue: (i % 18) * 20 + 10,
        }));
        const paints = [
            () => { for (const pellet of pellets) drawFood(pellet, pellet, graph, true); },
            () => drawFoodBatch(pellets, graph),
        ];
        let fillCalls = 0;
        const fill = graph.fill.bind(graph);
        graph.fill = (...args) => { fillCalls++; return fill(...args); };
        const counts = paints.map(paint => { fillCalls = 0; paint(); return fillCalls; });
        const samples = [[], []];
        for (let iteration = 0; iteration < 26; iteration++) {
            for (const index of iteration % 2 ? [1, 0] : [0, 1]) {
                graph.clearRect(0, 0, canvas.width, canvas.height);
                const start = performance.now();
                for (let frame = 0; frame < 5; frame++) paints[index]();
                const elapsedMs = (performance.now() - start) / 5;
                if (iteration >= 6) samples[index].push(elapsedMs);
            }
        }
        return { counts, median: samples.map(values => values.sort((a, b) => a - b)[10]) };
    });
    assert.deepEqual(result.counts, [720, 18]);
    console.log(`720 sub-3px mobile pellets: fill calls ${result.counts.join(' → ')}; median draw submission ${result.median.map(ms => ms.toFixed(3)).join(' → ')} ms (not whole-match FPS)`);
} finally {
    await browser.close();
}
