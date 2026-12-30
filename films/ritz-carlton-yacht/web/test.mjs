import { createRequire } from 'node:module';
// Uses a globally installed Playwright if the project has none.
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const url = 'file://' + new URL('dist/index.html', import.meta.url).pathname, shots = process.env.SHOTS;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log('FAIL', m); } };
async function open(opts, suffix = '') {
  const page = await browser.newPage(opts); page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => fails.push('pageerror ' + e.message)); page.on('console', (m) => m.type() === 'error' && fails.push('console ' + m.text()));
  page.on('request', (r) => ok(r.url().startsWith('file:') || r.url().startsWith('data:') || r.url().startsWith('blob:'), 'network request ' + r.url()));
  await page.goto(url + suffix); return page;
}
const page = await open({ viewport: { width: 1280, height: 720 } });
await page.waitForFunction(() => window.sim); await page.evaluate(() => (sim.S.hold = true));
const settle = () => page.waitForFunction(() => !sim.state().fading);
const go = async (i) => { await page.evaluate((i) => sim.goto(i), i); await page.waitForTimeout(30); await settle(); };
const shot = async (name) => { if (!shots) return; await page.evaluate(() => { sim.advance(.001, .001); sim.draw(); }); await page.screenshot({ path: `${shots}/${name}.png` }); };

/* 1. every yacht and stage: path stays on the floor, free mode is connected, hotspots and actions work */
for (const key of ['evrima', 'ilma', 'luminara']) {
  await page.click(`[data-yacht=${key}]`); await page.waitForTimeout(30); await settle();
  for (let i = 0; i < 9; i++) {
    await go(i);
    const tag = `${key} stage ${i + 1}`;
    const bad = await page.evaluate(() => {
      const { walk, stops } = sim.walking(), out = [];
      const inside = (w, x, z) => x >= w.r[0] - 1e-6 && x <= w.r[2] + 1e-6 && z >= w.r[1] - 1e-6 && z <= w.r[3] + 1e-6;
      for (let k = 1; k < stops.length; k++) {
        const pts = [stops[k - 1].p, ...(stops[k].via || []), stops[k].p];
        for (let s = 1; s < pts.length; s++) for (let u = 0; u <= 1; u += .005) { const x = pts[s - 1][0] + (pts[s][0] - pts[s - 1][0]) * u, z = pts[s - 1][1] + (pts[s][1] - pts[s - 1][1]) * u;
          if (!walk.some((w) => inside(w, x, z))) { out.push(`off floor between stop ${k} and ${k + 1} at ${x.toFixed(1)},${z.toFixed(1)}`); u = 2; } }
      }
      const step = .1, seen = new Set(), q = [stops[0].p];
      while (q.length) { const [x, z] = q.pop(); const id = Math.round(x / step) + ':' + Math.round(z / step); if (seen.has(id) || !walk.some((w) => inside(w, x, z))) continue; seen.add(id); q.push([x + step, z], [x - step, z], [x, z + step], [x, z - step]); }
      walk.forEach((w, n) => { const [a, b, c, d] = w.r; let hit = false; for (const id of seen) { const [x, z] = id.split(':').map((v) => v * step); if (x >= a - .06 && x <= c + .06 && z >= b - .06 && z <= d + .06) { hit = true; break; } } if (!hit) out.push('unreachable area ' + n); });
      return out;
    });
    ok(!bad.length, `${tag}: ${bad.join('; ')}`);
    /* full tour of the stage */
    const seen = await page.evaluate(() => { sim.S.guided = false; sim.S.playing = true; const acts = {}; for (let k = 0; k < 1500 && !sim.state().done; k++) { sim.advance(.5); for (const [n, v] of Object.entries(sim.state().acts)) acts[n] = Math.max(acts[n] || 0, v); } sim.draw(); return { ...sim.state(), acts }; });
    ok(seen.done, `${tag}: tour did not finish (${seen.t}/${seen.total})`);
    ok(seen.calls > 5 && seen.calls < 700, `${tag}: draw calls ${seen.calls}`);
    if (key === 'evrima') console.log(`${tag}: ${Math.round(seen.total)}s tour, ${seen.calls} draw calls, ${Math.round(seen.triangles / 1000)}k triangles`);
    const spots = await page.locator('#list button').count(); ok(spots >= 3, `${tag}: only ${spots} hotspots`);
    for (let k = 0; k < spots; k++) { await page.evaluate((k) => { document.querySelector('#panel').classList.add('open'); document.querySelectorAll('#list button')[k].click(); }, k); ok(await page.locator('#card').isVisible(), `${tag}: hotspot ${k} did not open`); await page.click('#card .x'); }
    for (let k = 0; k < await page.locator('#actions button').count(); k++) {
      const moved = await page.evaluate((k) => { const before = JSON.stringify(sim.state().acts); document.querySelectorAll('#actions button')[k].click(); sim.advance(30, .5); const after = JSON.stringify(sim.state().acts); return before !== after; }, k);
      ok(moved, `${tag}: action ${k} changed nothing`);
    }
    for (const mode of ['over', 'free', 'tour']) { await page.click(`[data-mode=${mode}]`); await page.evaluate(() => { sim.advance(2); sim.draw(); }); ok((await page.evaluate(() => sim.state().mode)) === mode, `${tag}: mode ${mode}`); }
    /* screenshots at each tour stop */
    if (shots && key === 'evrima') {
      await go(i); await page.evaluate(() => { sim.S.playing = true; });
      const n = await page.evaluate(() => sim.walking().stops.length);
      for (let s = 0; s < n; s++) { await page.evaluate((s) => { if (s) document.querySelector('#skip').click(); sim.S.playing = true; sim.advance(s === 0 && sim.state().i === 6 ? 9 : 4.5); }, s); await shot(`s${i + 1}_${s + 1}`); }
      await page.click('[data-mode=over]'); await page.evaluate(() => sim.advance(3)); await shot(`s${i + 1}_over`); await page.click('[data-mode=tour]');
    }
  }
}
/* 2. guided tour runs the whole journey by itself */
await page.click('#restart'); await page.waitForTimeout(30); await settle();
await page.selectOption('#speed', '4');
const visited = new Set();
for (let k = 0; k < 400; k++) { const s = await page.evaluate(() => { sim.advance(2); return sim.state(); }); visited.add(s.i); if (s.done && s.i === 8) break; await page.waitForTimeout(5); await settle(); }
ok(visited.size === 9 && (await page.evaluate(() => sim.state().done && sim.state().i === 8)), 'guided tour visited ' + [...visited]);
/* 3. controls */
await page.selectOption('#speed', '1'); await page.click('#replay'); await page.evaluate(() => sim.advance(3));
let a = await page.evaluate(() => sim.state().t); ok(a > 2.5 && a < 3.5, 'replay ' + a);
await page.click('#play'); await page.evaluate(() => sim.advance(3)); ok(Math.abs((await page.evaluate(() => sim.state().t)) - a) < .01, 'pause');
await page.click('#play'); await page.selectOption('#speed', '2'); await page.evaluate(() => sim.advance(3)); ok((await page.evaluate(() => sim.state().t)) - a > 5.5, 'speed 2x');
a = await page.evaluate(() => sim.state().t); await page.click('#skip'); ok((await page.evaluate(() => sim.state().t)) > a, 'skip'); await page.click('#back');
await page.locator('#scrub').fill('500'); ok(await page.evaluate(() => Math.abs(sim.state().t / sim.state().total - .5) < .01), 'scrub');
for (let i = 0; i < 9; i++) { await page.click(`[data-stage="${i}"]`); await page.waitForTimeout(30); await settle(); ok((await page.evaluate(() => sim.state().i)) === i, 'timeline ' + i); }
for (const v of ['dawn', 'day', 'sunset', 'night', 'auto']) { await page.selectOption('#time', v); await page.evaluate(() => { sim.advance(.2); sim.draw(); }); }
for (const key of ['evrima', 'ilma', 'luminara']) {
  await page.click(`[data-yacht=${key}]`); await page.waitForTimeout(30); await settle(); await page.click('#deckBtn');
  const n = await page.locator('#deckList button').count(); ok(n > 0, key + ' decks');
  for (let k = 0; k < n; k++) { if (k) await page.click('#deckBtn'); await page.locator('#deckList button').nth(k).click(); await page.waitForTimeout(30); await settle(); ok(await page.evaluate(() => sim.state().mode === 'tour'), 'deck visit'); }
}
await page.click('#guideBtn'); ok((await page.locator('#guideBody section').count()) === 22, 'guide sections'); await page.click('#closeGuide');
/* 4. explore mode cannot leave the floor */
await go(2); await page.click('[data-mode=free]');
for (const [k, yaw] of [['w', 0], ['w', 1.6], ['w', 3.1], ['w', 4.7], ['a', 0], ['d', 2]]) {
  await page.evaluate(([y]) => { sim.look(y, 0); }, [yaw]); await page.keyboard.down(k); await page.evaluate(() => sim.advance(8)); await page.keyboard.up(k);
  ok(await page.evaluate(() => { const { walk, free } = sim.walking(); return walk.some((w) => free[0] >= w.r[0] && free[0] <= w.r[2] && free[2] >= w.r[1] && free[2] <= w.r[3]); }), 'left the floor going ' + k);
}
await page.click('#recentre');
/* 5. phone */
const phone = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await phone.waitForFunction(() => window.sim); await phone.evaluate(() => { sim.S.hold = true; sim.advance(4); sim.draw(); });
if (shots) await phone.screenshot({ path: `${shots}/phone.png` });
ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'phone overflows');
await phone.click('[data-mode=free]'); const p0 = await phone.evaluate(() => sim.walking().free);
const pad = await phone.locator('[data-key=w]').boundingBox(); ok(!!pad && pad.y > 0, 'pad visible');
await phone.mouse.move(pad.x + 20, pad.y + 20); await phone.mouse.down(); await phone.evaluate(() => sim.advance(1.5)); await phone.mouse.up();
ok(JSON.stringify(await phone.evaluate(() => sim.walking().free)) !== JSON.stringify(p0), 'touch pad moves');
if (shots) { await phone.evaluate(() => sim.draw()); await phone.screenshot({ path: `${shots}/phone_free.png` }); }
/* 6. fallbacks */
const lite = await open({}, '?lite'); ok(await lite.locator('#guide').isVisible() && (await lite.locator('#guideBody section').count()) === 22, 'lite fallback');
const nogl = await browser.newPage(); await nogl.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; });
await nogl.goto(url); await nogl.waitForSelector('#guideBody section'); ok(await nogl.locator('#guide').isVisible(), 'no-WebGL fallback');
await browser.close();
console.log(fails.length ? `${fails.length} failures:\n${[...new Set(fails)].slice(0, 30).join('\n')}` : 'ALL CHECKS PASSED');
process.exit(fails.length ? 1 : 0);
