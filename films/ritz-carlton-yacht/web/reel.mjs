// Renders a 9:16 reel from the walkthrough: node reel.mjs <first shot> <step> <frame dir>
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const [first, step, dir] = [+process.argv[2], +process.argv[3], process.argv[4]], FPS = 30;
/* seconds, stage, action, pre-roll, camera from/to, look from/to, tag, headline, detail */
const SHOTS = [
  [3, 0, null, 2, [46, 16, 92], [32, 11, 66], [-12, 9, 20], [-12, 9, 6], '', 'Luxury yacht cruise', 'What’s free and what isn’t'],
  [3, 2, 'slider', 4, [-.4, 15.7, .6], [3.5, 15.7, -.2], [8, 14.8, -2], [20, 12.5, -3], 'INCLUDED', 'A suite with a terrace', 'Every room on board'],
  [3, 3, null, 2, [1, 14.3, 6.8], [2.1, 14, 4.6], [4.6, 12.7, 1.2], [4.8, 12.7, .6], 'INCLUDED', 'Most dining and drinks', 'Room service and tips too'],
  [3, 5, 'marina', 8, [13, 7, -1], [11, 4.6, -7], [-3, 0, -15], [-4, 0, -18], 'INCLUDED', 'The marina', 'Only if the sea allows'],
  [3, 3, 'serve', .2, [.9, 14.1, -14], [-.1, 13.6, -15.3], [-1.6, 12.8, -16.5], [-1.6, 12.85, -16.5], 'EXTRA', 'Tasting-menu restaurants', 'Also reserve wines and caviar'],
  [3, 6, 'tender', 11, [34, 9, 86], [26, 6.5, 68], [4, 4, 10], [6, 3, 6], 'EXTRA', 'Shore trips and spa', 'Also laundry and flights'],
  [3, 7, 'band', 3, [1.5, 14, 30], [.3, 13.9, 25], [-2.5, 13.2, -8], [-2, 13, -10], '', 'Who would you bring?', 'Send this to them'],
];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } }); page.setDefaultTimeout(180000);
await page.goto('file://' + new URL('dist/index.html', import.meta.url).pathname); await page.waitForFunction(() => window.sim);
await page.addStyleTag({ content: `header,footer,#panel,#spots,#toast,#pad{display:none!important}
 #reel{position:fixed;left:60px;right:60px;top:230px;text-align:center;color:#fff;text-shadow:0 2px 14px rgba(0,0,0,.6)}
 #reel b{display:inline-block;font:700 36px Inter,sans-serif;letter-spacing:.18em;padding:12px 30px;border-radius:99px;background:#d6b06c;color:#09162c;text-shadow:none}
 #reel h1{font:700 82px/1.1 Caladea,Georgia,serif;margin:26px 0 16px} #reel p{display:inline-block;font:500 40px Inter,sans-serif;background:rgba(9,22,44,.72);padding:12px 28px;border-radius:18px}
 #legal{position:fixed;left:0;right:0;bottom:330px;text-align:center;font:500 25px Inter,sans-serif;color:#fff;text-shadow:0 1px 6px #000}` });
await page.evaluate(() => { sim.S.hold = true; sim.S.guided = false; document.body.insertAdjacentHTML('beforeend', '<div id="reel"></div><div id="legal">Independent guide · illustrative 3D · check what your fare includes</div>'); });
for (let n = first; n < SHOTS.length; n += step) {
  const [sec, stage, act, pre, p0, p1, l0, l1, tag, head, detail] = SHOTS[n];
  await page.evaluate((i) => sim.goto(i), stage); await page.waitForTimeout(200); await page.waitForFunction(() => !sim.state().fading);
  await page.evaluate(([act, pre, tag, head, detail, stage]) => { sim.S.playing = true; sim.S.time = stage === 7 ? 'sunset' : 'auto'; if (act) sim.setAct(act, true); sim.advance(pre);
    document.querySelector('#reel').innerHTML = `${tag ? `<b>${tag}</b>` : ''}<h1>${head}</h1><p>${detail}</p>`; }, [act, pre, tag, head, detail, stage]);
  for (let f = 0; f < sec * FPS; f++) {
    const u = f / (sec * FPS - 1);
    await page.evaluate(([u, p0, p1, l0, l1, fade]) => { sim.advance(1 / 30, 1 / 30); const mix = (a, b) => a.map((v, i) => v + (b[i] - v) * u);
      sim.camera.position.set(...mix(p0, p1)); sim.camera.lookAt(...mix(l0, l1)); document.querySelector('#reel').style.opacity = fade; sim.draw(); },
    [u, p0, p1, l0, l1, n === 0 ? 1 : Math.min(1, f / 6)]);
    await page.screenshot({ path: `${dir}/f${String(n * 90 + f).padStart(4, '0')}.jpg`, quality: 93 });
    if (process.env.PREVIEW) f += 44;
  }
}
await browser.close();
