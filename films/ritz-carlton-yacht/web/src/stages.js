import { THREE, mat, mesh, box, soft, cyl, ball, group, dyn, person, suitcase, flute, chair, table, lounger, umbrella, palm, plant, railing, sofa, lamp, yacht, waveHeight, rnd } from './kit.js';
const { PI, sin, cos, min, max } = Math;
const lerp = (a, b, u) => a + (b - a) * u;
/* Source tags shown next to every fact. */
const L = 'Cruise-line pages (seen via web search)', T = 'Third-party listings', G = 'From your guide, not re-checked', I = 'Illustrative only';
const hs = (at, title, text, src, act) => ({ at, title, text, src, act });
const stop = (p, look, say, o = {}) => ({ p, look, say, dwell: 6, ...o });

/* ---------- shared architecture ---------- */
function floor(g, x0, z0, x1, z1, y, m, th = .3) { return box(g, x1 - x0, th, z1 - z0, m, (x0 + x1) / 2, y - th / 2, (z0 + z1) / 2); }
/** wall along a line with door gaps [from,to] measured from the start */
function wall(g, x0, z0, x1, z1, y, h, m, gaps = []) {
  const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, a = Math.atan2(-uz, ux);
  const part = (s, e, m2, hh, yy) => e - s > .01 && box(g, e - s, hh, .14, m2, x0 + ux * (s + e) / 2, yy, z0 + uz * (s + e) / 2, a);
  let s = 0;
  for (const [f, t] of [...gaps, [len, len]]) {
    if (m === 'glass') { const p = part(s, f, 'glass', h, y + h / 2); if (p) p.castShadow = false; part(s, f, 'steel', .08, y + .04); part(s, f, 'steel', .1, y + h);
      for (let q = s; q <= f + .01; q += 2.5) box(g, .08, h, .18, 'steel', x0 + ux * q, y + h / 2, z0 + uz * q, a); }
    else { part(s, f, m, h, y + h / 2); part(s, f, 'wood', .12, y + .06); }
    if (t > f) part(f, t, m === 'glass' ? 'steel' : m, h - 2.4, y + 2.4 + (h - 2.4) / 2);
    s = t;
  }
}
function ceiling(roofs, x0, z0, x1, z1, y) { box(roofs, x1 - x0, .15, z1 - z0, 'cream', (x0 + x1) / 2, y, (z0 + z1) / 2).castShadow = false;
  for (let x = x0 + 1.5; x < x1; x += 3) for (let z = z0 + 1.5; z < z1; z += 3) cyl(roofs, .09, .03, 'lamp', x, y - .09, z).castShadow = false; }
function glow(g, x, y, z, i = 9, d = 14, c = 0xffd6a0) { const p = new THREE.PointLight(c, i, d, 1.6); p.position.set(x, y, z); g.add(p); return p; }
/** hull below an elevated deck, so upper-deck scenes sit on a ship above the sea */
function hull(g, w, z0, z1, y) {
  const len = z1 - z0, s = new THREE.Shape(); s.moveTo(-w / 2, -len / 2); s.lineTo(w / 2, -len / 2); s.lineTo(w / 2, len / 2); s.quadraticCurveTo(w / 2 * .7, len / 2 + 9, 0, len / 2 + 14); s.quadraticCurveTo(-w / 2 * .7, len / 2 + 9, -w / 2, len / 2); s.closePath();
  const part = (d, m, top) => { const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); geo.rotateX(PI / 2); mesh(g, geo, m, 0, top, (z0 + z1) / 2); };
  part(.3, 'white', y - .31); part(y - 7, 'white', y - .62); part(.4, 'gold', 6.4); part(7.2, 'navy', 6);
  for (let z = z0 + 3; z < z1; z += 4) for (const side of [-1, 1]) for (let h = 8.2; h < y - 2; h += 3) box(g, .06, 1.3, 2.4, 'window', side * (w / 2 + .02), h, z);
}
function car(p, x, z, y) { const c = dyn(group(p, x, y, z)); soft(c, 1.9, .7, 4.6, 'black', 0, .72, 0); soft(c, 1.75, .65, 2.4, 'black', 0, 1.3, -.2);
  box(c, 1.77, .36, 2.1, 'window', 0, 1.36, -.2); for (const i of [-.9, .9]) for (const k of [-1.5, 1.5]) { const w = cyl(c, .36, .25, 'black', i, .36, k); w.rotation.z = PI / 2; const h = cyl(c, .16, .27, 'steel', i, .36, k); h.rotation.z = PI / 2; }
  for (const i of [-.6, .6]) box(c, .35, .12, .05, 'lamp', i, .8, 2.3); return c; }
function walker(p, from, to, y, o, speed = 1.1, phase = 0) { const w = person(p, from[0], from[1], { y, ...o }); const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return (t) => { const d = (t * speed + phase) % len / len; w.position.set(lerp(from[0], to[0], d), y, lerp(from[1], to[1], d)); w.rotation.y = Math.atan2(to[0] - from[0], to[1] - from[1]); w.userData.walk(t * 5.5); }; }
function quay(g) { floor(g, 0, -70, 60, 70, 1.6, 'stone', 4.6); for (let z = -60; z <= 60; z += 8) { cyl(g, .22, .6, 'black', .7, 1.9, z); ball(g, .24, 'black', .7, 2.2, z); }
  for (let z = -53; z <= 53; z += 14) { cyl(g, .07, 4, 'black', 8, 3.6, z); ball(g, .2, 'lamp', 8, 5.7, z); palm(g, 32, z + 5, 1.6, 4.5); } }
/** cut a clean opening in the hull (like an open shell door) around an interior room */
function shellDoor(ship, x0, y0, y1, z) {
  const P = (x, y, zz, c) => new THREE.Plane(new THREE.Vector3(x, y, zz), c), planes = [P(-1, 0, 0, x0), P(0, -1, 0, y0), P(0, 1, 0, -y1), P(0, 0, 1, -z), P(0, 0, -1, -z)], made = new Map();
  ship.traverse((o) => { if (!o.isMesh) return; let m = made.get(o.material); if (!m) { m = o.material.clone(); m.userData = {}; m.clippingPlanes = planes; m.clipIntersection = m.clipShadows = true; m.side = THREE.DoubleSide; made.set(o.material, m); } o.material = m; });
}
function gangway(g, x0, x1, z, y0, y1) { const dx = x1 - x0, len = Math.hypot(dx, y1 - y0), a = Math.atan2(y1 - y0, dx);
  const tilt = (o) => (o.rotation.z = a, o); tilt(box(g, len, .14, 2, 'teak', (x0 + x1) / 2, (y0 + y1) / 2 - .09, z));
  for (const s of [-1.05, 1.05]) { tilt(box(g, len, .06, .07, 'wood', (x0 + x1) / 2, (y0 + y1) / 2 + 1, z + s)); tilt(box(g, len, .8, .03, 'navy', (x0 + x1) / 2, (y0 + y1) / 2 + .45, z + s));
    for (let i = 0; i <= 6; i++) cyl(g, .025, 1, 'steel', x0 + dx * i / 6, lerp(y0, y1, i / 6) + .5, z + s, .025, 8); } }

/* ---------- 1 terminal ---------- */
function terminal({ g, spec, roofs }) {
  const Y = 1.6; quay(g); const ship = dyn(group(g)); yacht(ship, spec, -(spec.length > 200 ? 18.5 : 16), 10);
  floor(g, 11, -18, 27, 4, Y + .03, 'marble', .1);
  for (const x of [11.3, 19, 26.7]) for (const z of [-17.7, -7, 3.7]) cyl(g, .14, 4.2, 'white', x, Y + 2.1, z);
  box(roofs, 17, .2, 23, 'white', 19, Y + 4.3, -7); wall(g, 27, -18, 27, 4, Y, 4.2, 'glass'); wall(g, 11, -18, 27, -18, Y, 4.2, 'glass');
  box(g, 1.1, 1.1, 5, 'wood', 22, Y + .55, -10); box(g, 1.25, .08, 5.2, 'marble', 22, Y + 1.14, -10); box(g, .1, 1.4, 5.4, 'navy', 24, Y + 2.6, -10); box(g, .12, .08, 4.4, 'gold', 23.9, Y + 3, -10);
  for (const z of [-11.5, -8.5]) { person(g, 23, z, { y: Y, ry: -PI / 2, crew: true }); box(g, .04, .3, .45, 'black', 21.9, Y + 1.35, z); lamp(g, 22, z + 1, Y + 1.18); }
  const card = dyn(group(g, 21.75, Y + 1.19, -9.4)); box(card, .09, .006, .15, 'gold', 0, 0, 0);
  sofa(g, 14, -15, 0, 2.6, Y); sofa(g, 18, -15, 0, 2.6, Y); plant(g, 12, -16.5, Y); plant(g, 25.5, 2, Y); plant(g, 25.5, -16.5, Y);
  const crew = [0, 1, 2].map((i) => person(g, 6.2, -2 - i * 1.3, { y: Y, ry: .9, crew: true }));
  for (const [i, m] of ['leather', 'navy', 'black', 'leather', 'navy'].entries()) suitcase(g, 15 + (i % 3) * .55, Y, 9 + i * .4, m);
  const trolley = dyn(group(g, 12, Y, 6)); box(trolley, .8, .08, 1.3, 'gold', 0, .25, 0); for (const s of [-.6, .6]) cyl(trolley, .02, 1.5, 'gold', 0, .95, s); box(trolley, .04, .04, 1.2, 'gold', 0, 1.7, 0); suitcase(trolley, 0, .28, -.3); suitcase(trolley, 0, .28, .3, 'navy');
  person(trolley, .7, 0, { crew: true, ry: PI }); car(g, 21, 18, Y); person(g, 17.5, 10, { y: Y, ry: PI }); person(g, 18.4, 10.6, { y: Y, ry: PI, top: '#c98c7a' });
  const guests = [walker(g, [19, 24], [17, 5], Y, { top: '#dccfb8' }, 1), walker(g, [16, 22], [13, 6], Y, { top: '#7d93a8' }, 1.1, 9), walker(g, [9, 30], [9, 4], Y, { top: '#e8e2d6' }, 1.2, 4)];
  gangway(g, 5, -4, -12, Y, 5);
  return { time: 'day', ship, walk: [[5, -20, 26, 28]], y: Y,
    stops: [stop([19, 25], [-8, 8, 0], `${spec.name} waits alongside. Guests arrive by car and hand their luggage to porters.`),
      stop([17, 8], [13, 2.4, 3], 'Porters take the bags from the kerb straight to the yacht.'),
      stop([19.4, -9.6], [23, 2.6, -10], 'At the counter: passport, payment card and ID photo, then your suite key.', { act: 'checkin', dwell: 8 }),
      stop([9.5, -4], [5, 3, -3], 'Crew welcome you by name before you board.', { act: 'welcome', via: [[14, -6]] }),
      stop([6.5, -12], [-8, 5.5, -12], 'The gangway is ahead. Embarkation is next.', { dwell: 4 })],
    hotspots: [hs([21.9, 3.3, -10], 'Check-in', 'Check-in generally opens around 12:30 PM, depending on port and itinerary. One passenger review reported about five minutes.', G, 'checkin'),
      hs([6.2, 3.8, -3.3], 'Welcome', 'A personal welcome. The counter, terminal and uniforms shown here are invented for this scene.', I, 'welcome'),
      hs([12, 3.6, 6], 'Luggage', 'Hand your bags to porters on arrival.', G), hs([-4.5, 12, 14], spec.name, `Launched ${spec.year}. ${spec.suites} suites, up to ${spec.guests} guests. The model is a simplified silhouette.`, G)],
    acts: { checkin: { label: 'Issue suite key', apply: (v) => { card.position.set(21.75 - v * .25, Y + 1.19 + v * .32, -9.4); card.rotation.z = v * 1.2; card.rotation.y = v * 3; } },
      welcome: { label: 'Crew welcome', apply: (v, t) => crew.forEach((c, i) => { c.userData.arm(v * (2.3 + sin(t * 4 + i) * .2)); }) } },
    update: (t) => { guests.forEach((f) => f(t)); trolley.position.z = 6 - (t * .6) % 16; },
    over: { c: [6, 4, -2], r: 62, h: 30 } };
}

/* ---------- 2 embarkation ---------- */
function embark({ g, spec, roofs, eye }) {
  const Y = 1.6, D = 5; quay(g); const ship = dyn(group(g)); yacht(ship, spec, -(spec.length > 200 ? 18.5 : 16), 10);
  gangway(g, 5, -4, 0, Y, D);
  floor(g, -18, -8, -4, 8, D, 'marble'); ceiling(roofs, -18, -8, -4, 8, D + 3.6);
  wall(g, -4, -8, -4, 8, D, 3.6, 'white', [[6.5, 9.5]]); wall(g, -18, -8, -4, -8, D, 3.6, 'cream'); wall(g, -18, 8, -4, 8, D, 3.6, 'cream'); wall(g, -18, -8, -18, 8, D, 3.6, 'wood');
  for (const z of [-5, 5]) for (const x of [-7, -14.5]) { cyl(g, .22, 3.6, 'marble', x, D + 1.8, z); cyl(g, .26, .08, 'gold', x, D + .3, z); }
  soft(g, 1.1, 1.1, 4.5, 'wood', -16, D + .55, 0); box(g, 1.3, .07, 4.7, 'marble', -16, D + 1.13, 0); person(g, -17, 0, { y: D, ry: PI / 2, crew: true }); for (let z = -6; z <= 6; z += .5) box(g, .06, 2.6, .12, 'gold', -17.85, D + 1.8, z);
  sofa(g, -12, -6.4, 0, 3, D, 'velvet'); sofa(g, -12, 6.4, PI, 3, D, 'velvet'); cyl(g, .6, .06, 'marble', -12, D + .45, -5); cyl(g, .6, .06, 'marble', -12, D + .45, 5); lamp(g, -9.6, -6.6, D + .4); lamp(g, -9.6, 6.6, D + .4); plant(g, -5, -7, D); plant(g, -5, 7, D);
  cyl(g, 2.2, .02, 'navy', -10, D + .02, 0, 2.2, 40); cyl(g, 1.9, .025, 'carpet', -10, D + .02, 0, 1.9, 40);
  const ring = group(g, -10, D + 3.3, 0); for (let i = 0; i < 24; i++) ball(ring, .07, 'lamp', cos(i / 24 * 2 * PI) * 1.4, sin(i * 2) * .08, sin(i / 24 * 2 * PI) * 1.4, 8);
  const steward = person(g, -6, 1.7, { y: D, ry: 1.2, crew: true }); const tray = dyn(group(g, -5.55, D + 1.1, 1.55));
  cyl(tray, .24, .02, 'steel', 0, 0, 0); for (const [i, m] of ['wine', 'wine', 'rose', 'rose'].entries()) flute(tray, cos(i * PI / 2) * .12, .01, sin(i * PI / 2) * .12, m);
  const held = [flute(eye, .24, -.34, -.62, 'wine'), flute(eye, .24, -.34, -.62, 'rose')]; held.forEach((h) => (h.visible = false));
  glow(g, -10, D + 3, 0, 26, 18); glow(g, -16, D + 2.6, 0, 8);
  const acts = { champagne: { label: 'Take champagne', apply: (v) => (held[0].visible = v > .5), excl: 'mocktail' }, mocktail: { label: 'Take a mocktail', apply: (v) => (held[1].visible = v > .5), excl: 'champagne' } };
  return { time: 'day', ship, acts, cut: [-19, 4.9, 8.8, 8.3], walk: [{ r: [4.8, -.8, 14, 8], y: Y }, { r: [-4.2, -.8, 5, .8], y: D, y1: Y, x0: -4, x1: 5 }, { r: [-15.2, -4.4, -4, 4.4], y: D }],
    stops: [stop([10, 0], [-4, 6, 0], 'Walk across the gangway, in your own point of view.', { dwell: 4 }),
      stop([0, 0], [-6, 6.4, 0], 'Halfway up. The sea is below, the reception door ahead.', { dwell: 2 }),
      stop([-4.8, -.2], [-6, 6.2, 1.7], 'A welcome drink: champagne, or a mocktail if you prefer.', { act: 'champagne', dwell: 7 }),
      stop([-9, 0], [-17, 6.4, 0], 'The reception area. Your Suite Ambassador will find you here or in your suite.', { dwell: 7 })],
    hotspots: [hs([-6, D + 2.2, 1.7], 'Welcome drink', 'Choose champagne or a mocktail. Selected premium drinks and mocktails are part of the fare.', G, 'champagne'),
      hs([-5.4, D + 1.3, 1.4], 'Alcohol-free', 'Mocktails are included too.', G, 'mocktail'), hs([-16, D + 2.2, 0], 'Reception', 'This lobby is an invented room. The real arrival lounge and its deck are not reproduced here.', I),
      hs([2, 4.8, 0], 'Gangway', 'Guests must generally be aboard two hours before departure.', G)],
    update: (t) => { steward.userData.arm(.95); tray.position.y = D + 1.1 + sin(t * 1.3) * .01; },
    over: { c: [-3, 6, 0], r: 26, h: 17 } };
}

/* ---------- 3 suite ---------- */
function suite({ g, spec, roofs }) {
  const Y = 14; hull(g, 13, -16, 14, Y);
  floor(g, -6, -6, 3, 4, Y, 'carpet'); floor(g, 3, -6, 5.2, 4, Y, 'teak'); floor(g, -6, 4, 3, 7, Y, 'teak'); floor(g, -6, -6, -2.5, -1.5, Y + .02, 'marble', .05);
  ceiling(roofs, -6, -6, 3, 4, Y + 3);
  wall(g, -6, 4, 3, 4, Y, 3, 'cream', [[6.6, 7.8]]); wall(g, -6, 7, 3, 7, Y, 3, 'wood'); wall(g, -6, 4, -6, 7, Y, 3, 'wood'); wall(g, 3, 4, 3, 7, Y, 3, 'wood');
  wall(g, -6, -6, -6, 4, Y, 3, 'cream'); wall(g, -6, -6, 3, -6, Y, 3, 'cream'); wall(g, 3, -6, 3, 4, Y, 3, 'glass', [[3.6, 6.4]]);
  const door = dyn(group(g, .6, Y, 4)); box(door, 1.2, 2.4, .08, 'wood', .6, 1.2, 0); ball(door, .05, 'gold', 1, 1.05, -.08); ball(door, .05, 'gold', 1, 1.05, .08);
  const slide = dyn(group(g, 3, Y, -1)); const pane = box(slide, .05, 2.4, 2.8, 'glass', 0, 1.2, 0); pane.castShadow = false; box(slide, .08, 2.4, .08, 'steel', 0, 1.2, 1.38); box(slide, .08, 2.4, .08, 'steel', 0, 1.2, -1.38);
  // bedroom
  box(g, 2.5, .3, 2.2, 'wood', -4.55, Y + .2, 1.1); soft(g, 2.35, .3, 2.05, 'linen', -4.5, Y + .5, 1.1); soft(g, 1.5, .14, 2.12, 'white', -4.05, Y + .66, 1.1); soft(g, .5, .16, 2.14, 'velvet', -3.55, Y + .7, 1.1);
  for (const z of [.55, 1.65]) soft(g, .4, .18, .8, 'white', -5.4, Y + .72, z); box(g, .15, 1.3, 2.8, 'velvet', -5.85, Y + .95, 1.1);
  for (const z of [-.45, 2.7]) { box(g, .5, .5, .5, 'wood', -5.65, Y + .26, z); lamp(g, -5.65, z, Y + .51); }
  sofa(g, -.2, -5.3, 0, 2.4, Y); cyl(g, .45, .05, 'marble', -.2, Y + .42, -4.1); cyl(g, .05, .4, 'gold', -.2, Y + .2, -4.1); flute(g, -.3, Y + .45, -4.1); flute(g, -.05, Y + .45, -4);
  box(g, 1.8, .9, .55, 'wood', 1.7, Y + .46, 3.6); box(g, .34, .4, .3, 'steel', 1.3, Y + 1.11, 3.6); cyl(g, .045, .08, 'white', 1.62, Y + .95, 3.5); box(g, .5, .5, .03, 'window', 2.2, Y + .5, 3.31);
  for (const i of [0, 1, 2]) cyl(g, .04, .3, i ? 'green' : 'black', 2 + i * .13, Y + 1.06, 3.65);
  // bathroom: double vanity and glass shower, as listed for the Terrace Suite
  wall(g, -6, -1.5, -2.5, -1.5, Y, 3, 'marble', [[2.3, 3.4]]); wall(g, -2.5, -6, -2.5, -1.5, Y, 3, 'marble');
  box(g, .6, .8, 2.4, 'wood', -5.6, Y + .5, -3.1); box(g, .66, .06, 2.5, 'marble', -5.57, Y + .93, -3.1);
  for (const z of [-3.7, -2.5]) { cyl(g, .22, .1, 'white', -5.55, Y + 1, z); cyl(g, .015, .22, 'gold', -5.8, Y + 1.06, z); box(g, .03, 1, .8, 'window', -5.9, Y + 1.75, z); }
  wall(g, -4.6, -6, -4.6, -4.5, Y, 2.3, 'glass'); wall(g, -6, -4.5, -5.4, -4.5, Y, 2.3, 'glass'); cyl(g, .16, .04, 'steel', -5.3, Y + 2.3, -5.3); for (let i = 0; i < 4; i++) soft(g, .35, .06, .25, 'white', -3, Y + .9 + i * .07, -5.6); box(g, .5, .84, .4, 'wood', -3, Y + .43, -5.6);
  // terrace
  railing(g, 5.15, -6, 5.15, 4, Y); railing(g, 3, -6, 5.2, -6, Y); railing(g, 3, 4, 5.2, 4, Y);
  chair(g, 4.3, .4, -PI / 2 - .4, 'linen', Y); chair(g, 4.3, -1.9, -PI / 2 + .4, 'linen', Y); cyl(g, .28, .04, 'marble', 4.4, Y + .55, -.75); cyl(g, .03, .55, 'steel', 4.4, Y + .28, -.75); flute(g, 4.35, Y + .57, -.7); flute(g, 4.5, Y + .57, -.85);
  const amb = person(g, 1.6, 5.6, { y: Y, ry: -2.6, crew: true });
  glow(g, -3, Y + 2.6, 0, 7, 9); glow(g, -4.2, Y + 2.6, -3.6, 4, 5); glow(g, .5, Y + 2.6, -3, 5, 8);
  return { time: 'day', walk: [{ r: [-5.8, 4.1, 2.8, 6.8], y: Y }, { r: [.8, 2.9, 1.6, 4.3], y: Y, needs: 'door' }, { r: [-2.3, -3.4, 2.8, 3.1], y: Y }, { r: [-3.35, -1.3, -2.2, 3.1], y: Y }, { r: [-3.5, -1.8, -2.8, -1], y: Y }, { r: [-5.1, -4.3, -2.8, -1.7], y: Y }, { r: [2.6, -2.2, 3.4, .2], y: Y, needs: 'slider' }, { r: [3.2, -5.6, 4.9, 3.6], y: Y }],
    stops: [stop([1.2, 6], [1.2, Y + 1.3, 3], 'Your suite door. Every accommodation on board is a suite.', { dwell: 4 }),
      stop([1.2, 5], [1, Y + 1.2, 0], 'The key opens the door.', { act: 'door', dwell: 3 }),
      stop([.6, 1.6], [-5, Y + .8, 1], 'The bedroom, with sitting area, espresso machine and minibar.', { via: [[1.2, 3.4]], dwell: 8 }),
      stop([-3.15, -2.3], [-6, Y + 1.1, -3.6], 'The bathroom: a double vanity and a shower.', { via: [[-1.5, 0], [-3.15, -.6]], dwell: 7 }),
      stop([3.9, -.7], [20, Y - 3, -2], 'Out on your private terrace, above the sea.', { act: 'slider', via: [[-3.15, -.6], [-1, -1], [2.8, -1]], dwell: 9 }),
      stop([.4, -.6], [1.6, Y + 1.2, 2], 'Your Suite Ambassador calls by to arrange dining, excursions and requests.', { act: 'ambassador', via: [[2.8, -1]], dwell: 8 })],
    hotspots: [hs([1.2, Y + 1.5, 4], 'Suite door', 'Open or close it.', I, 'door'), hs([3, Y + 1.5, -1], 'Terrace door', 'Slides open to the terrace.', I, 'slider'),
      hs([-4.5, Y + 1.2, 1.1], 'Bedroom', 'The line lists its Evrima Terrace Suite at roughly 264 to 300 sq ft (its pages differ) plus a terrace of about 5 to 8 m². This room is an approximation, not the floor plan.', L),
      hs([-5.5, Y + 1.7, -3.1], 'Bathroom', 'Double vanity and modern shower system, as listed for the Terrace Suite. Fittings are invented.', L),
      hs([1.6, Y + 1.4, 3.6], 'Espresso and minibar', 'Espresso machine and a minibar replenished to your preferences.', G),
      hs([4.4, Y + 1.3, -.7], 'Private terrace', 'Every suite has a private terrace.', L), hs([1.6, Y + 2.1, 2.2], 'Suite Ambassador', 'An assigned ambassador for reservations, excursions and special requests.', L, 'ambassador')],
    acts: { door: { label: 'Suite door', apply: (v) => (door.rotation.y = v * 1.9) }, slider: { label: 'Terrace door', apply: (v) => (slide.position.z = -1 - v * 2.6) },
      ambassador: { label: 'Call Suite Ambassador', apply: (v, t) => { amb.position.set(lerp(1.6, 1.4, v), Y, v < .45 ? lerp(5.6, 3.4, v / .45) : lerp(3.4, 2, (v - .45) / .55)); amb.rotation.y = v > .05 ? lerp(PI, 3.6, v) : -2.6; amb.userData.walk(t * 6, v > .02 && v < .98 ? 1 : 0); } } },
    over: { c: [-.5, Y, -.5], r: 15, h: 13 } };
}

/* ---------- 4 dining ---------- */
function dining({ g, key, roofs }) {
  const Y = 12; hull(g, 17, -36, 16, Y);
  const special = key === 'evrima' ? 'S.E.A.' : 'Seta su', asian = key === 'evrima' ? 'Talaat Nam' : 'Memorī';
  floor(g, -7, -8, 7, 12, Y, 'teak'); floor(g, -7, -24, 7, -8, Y, 'carpet'); floor(g, -7, -34, 7, -24, Y, 'carpet'); ceiling(roofs, -7, -34, 7, 12, Y + 3.3);
  wall(g, -7, -34, -7, 12, Y, 3.3, 'wood'); wall(g, 7, -34, 7, 12, Y, 3.3, 'glass'); wall(g, -7, 12, 7, 12, Y, 3.3, 'glass'); wall(g, -7, -34, 7, -34, Y, 3.3, 'cream');
  wall(g, -7, -8, 7, -8, Y, 3.3, 'cream', [[5.5, 8.5]]); wall(g, -7, -24, 7, -24, Y, 3.3, 'cream', [[5.5, 8.5]]);
  for (const z of [-4, 1.5, 7]) for (const x of [-4.4, 4.4]) table(g, x, z, { y: Y, candle: true });
  box(g, 1, 1.05, 6, 'marble', -6.2, Y + .52, 2); for (let z = -.5; z < 5; z += .5) cyl(g, .05, .32, rnd() > .5 ? 'green' : 'black', -6.3, Y + 1.22, z);
  for (const z of [-20, -13]) for (const x of [-4, 4]) table(g, x, z, { y: Y, r: .65, candle: true }); for (const z of [-21, -16, -11]) { box(g, .06, 1.4, 1.8, 'gold', -6.9, Y + 1.8, z); box(g, .07, 1.2, 1.6, 'navy', -6.88, Y + 1.8, z); }
  table(g, -1.6, -16.5, { y: Y, r: .7, candle: true });
  const dish = dyn(group(g, -1.6, Y + .79, -16.5)); cyl(dish, .26, .02, 'white', 0, 0, 0); ball(dish, .06, 'terra', .04, .05, 0); ball(dish, .045, 'leather', -.06, .04, .05); ball(dish, .035, 'green', -.02, .045, -.07); for (let i = 0; i < 7; i++) ball(dish, .012, 'gold', cos(i) * .15, .02, sin(i) * .15, 6);
  const cloche = dyn(group(g, -1.6, Y + .8, -16.5)); mesh(cloche, new THREE.SphereGeometry(.24, 20, 10, 0, PI * 2, 0, PI / 2), 'steel'); ball(cloche, .03, 'gold', 0, .26, 0);
  const waiter = person(g, -.4, -17, { y: Y, ry: -1.2, crew: true });
  // suite dining corner and room-service cart
  box(g, 2.4, .5, 2.2, 'linen', -5.2, Y + .35, -31); box(g, .14, 1.3, 2.6, 'velvet', -6.8, Y + .9, -31); sofa(g, 3, -32.8, 0, 2.6, Y); table(g, 4, -29, { y: Y, seats: 2, r: .5 });
  const cart = dyn(group(g, 0, Y, -25)); box(cart, .9, .04, 1.2, 'linen', 0, .8, 0); box(cart, .86, .35, 1.16, 'linen', 0, .62, 0); for (const i of [-.4, .4]) for (const k of [-.55, .55]) { cyl(cart, .015, .5, 'gold', i, .3, k); ball(cart, .05, 'black', i, .05, k, 8); }
  mesh(cart, new THREE.SphereGeometry(.2, 16, 8, 0, PI * 2, 0, PI / 2), 'steel', 0, .82, -.25); cyl(cart, .08, .22, 'steel', .2, .93, .25); flute(cart, -.2, .82, .25); ball(cart, .07, 'rose', -.1, .87, .4); person(cart, 0, .95, { ry: PI, crew: true });
  for (const z of [3, -16, -29]) glow(g, 0, Y + 2.9, z, 16, 15);
  return { time: 'day', walk: [{ r: [-2.6, -7.8, 2.6, 11], y: Y }, { r: [-1.2, -8.4, 1.2, -7.6], y: Y }, { r: [-.6, -23.8, 2.8, -8.2], y: Y }, { r: [-1.2, -24.4, 1.2, -23.6], y: Y }, { r: [-2.6, -33, 2.4, -24.2], y: Y }],
    stops: [stop([0, 10], [3, Y + .9, 0], 'Most restaurants are included, with no fixed early or late seating.'),
      stop([1.6, 1.5], [5.5, Y + .7, 1.5], 'Ocean-view tables along the glass.', { dwell: 7 }),
      stop([.2, -15], [-1.6, Y + .75, -16.5], `${special} is the speciality venue that costs extra. Here a course is presented at the table.`, { act: 'serve', via: [[0, -8]], dwell: 10 }),
      stop([.6, -28], [0, Y + .8, -26], 'Room service is included, day and night. It arrives at your door.', { act: 'roomservice', via: [[1, -20], [0, -24]], dwell: 10 })],
    hotspots: [hs([4.4, Y + 1.3, -4], 'Ocean-view dining', `Also on board ${key === 'evrima' ? 'Evrima' : 'this yacht'}: ${asian}, listed as an Asian venue at no extra charge.${key === 'ilma' ? ' Ilma listings also name Mistral on deck 10.' : ''} Room design here is invented.`, T),
      hs([-1.6, Y + 1.5, -16.5], special, `${special} carries an additional charge. ${key === 'evrima' ? 'Chef-inspired tasting menu.' : key === 'ilma' ? 'Mediterranean, with chef Fabio Trabocchi.' : ''} The dish and room are illustrative, not the real menu or interior.`, T, 'serve'),
      hs([0, Y + 1.5, -26], 'Room service', '24-hour room service without the usual fee.', G, 'roomservice'), hs([-6, Y + 1.6, 2], 'Drinks', 'Selected premium wines and spirits are included. Rare and reserve bottles cost extra.', G)],
    acts: { serve: { label: 'Present the course', apply: (v, t) => { cloche.position.set(-1.6 + v * .45, Y + .8 + sin(min(1, v * 1.3) * PI / 2) * .5, -16.5); cloche.rotation.z = -v * .9; dish.rotation.y = t * .25; waiter.userData.arm(v * 1.4); } },
      roomservice: { label: 'Order room service', dur: 5, apply: (v) => { cart.position.z = lerp(-21.5, -28.2, v) - .95; cart.visible = v > .01; } } },
    over: { c: [0, Y, -11], r: 34, h: 30 } };
}

/* ---------- 5 sea day ---------- */
function seaday({ g, key, roofs }) {
  const Y = 14; hull(g, 19, -54, 30, Y); floor(g, -8, -54, 8, 30, Y, 'teak');
  for (const s of [-8, 8]) railing(g, s, -54, s, 30, Y);
  // infinity pool: open glass edge toward the stern of this terrace
  box(g, 7.4, .55, 10.4, 'marble', 0, Y + .02, 17); const water = box(g, 7, .1, 10, 'water', 0, Y + .34, 17); dyn(water).castShadow = false;
  for (const s of [-3.6, 3.6]) box(g, .2, .12, 10.4, 'stone', s, Y + .37, 17);
  for (const z of [13, 16, 19, 22]) { lounger(g, -5.6, z, PI / 2, Y); lounger(g, 5.6, z, -PI / 2, Y); }
  for (const z of [14.5, 20.5]) { umbrella(g, -6.8, z, Y); umbrella(g, 6.8, z, Y); }
  const swim = [0, 1].map((i) => { const s = dyn(group(g, i ? 1.6 : -1.4, Y + .4, 16 + i * 2)); ball(s, .12, '#c99a7c', 0, .1, 0); ball(s, .125, '#2b1d14', 0, .13, -.02); soft(s, .55, .12, .35, '#8d5f45', 0, -.06, 0); return s; });
  const room = (z0, z1, fm) => { floor(g, -7, z0, 7, z1, Y + .02, fm, .05); ceiling(roofs, -7, z0, 7, z1, Y + 3.2); for (const x of [-7, 7]) wall(g, x, z0, x, z1, Y, 3.2, 'glass'); for (const z of [z0, z1]) wall(g, -7, z, 7, z, Y, 3.2, 'cream', [[5.5, 8.5]]); };
  // spa
  room(-10, 6, 'stone'); for (const z of [-6, 0]) { box(g, .9, .6, 2, 'wood', -4.5, Y + .32, z); soft(g, .85, .14, 1.95, 'linen', -4.5, Y + .68, z); soft(g, .6, .12, .35, 'white', -4.5, Y + .8, z - .65); }
  for (let i = 0; i < 12; i++) { cyl(g, .04, .14, 'cream', -6.4, Y + .5, -8 + i * .9); ball(g, .025, 'lamp', -6.4, Y + .6, -8 + i * .9, 6); } box(g, .7, .42, 11, 'stone', -6.4, Y + .2, -3);
  cyl(g, 2, .55, 'marble', 4.2, Y + .27, -2, 2, 32); const spaWater = cyl(g, 1.8, .06, 'water', 4.2, Y + .57, -2, 1.8, 32); spaWater.castShadow = false; plant(g, 6, -8, Y); plant(g, 6, 4, Y);
  const steam = dyn(group(g, 4.2, Y + .7, -2)); const sm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .09, depthWrite: false }); for (let i = 0; i < 18; i++) ball(steam, .16, sm, cos(i * 2.4) * rnd() * 1.6, rnd() * 1.4, sin(i * 2.4) * rnd() * 1.6, 8);
  // fitness
  room(-28, -12, 'carpet'); const belts = [-25, -21.5, -18].map((z) => { box(g, 1.9, .22, .85, 'black', 4.9, Y + .16, z); for (const s of [-.38, .38]) { box(g, .06, 1.15, .06, 'steel', 5.75, Y + .7, z + s); box(g, .8, .05, .05, 'steel', 5.4, Y + 1.27, z + s); } box(g, .08, .35, .55, 'window', 5.8, Y + 1.45, z); return z; });
  const runner = person(g, 4.8, belts[1], { y: Y + .27, ry: PI / 2, top: '#3b4a63' });
  for (const z of [-25, -22]) box(g, .9, .04, 2, 'velvet', -4.6, Y + .06, z); box(g, .4, .9, 2.6, 'black', -6.5, Y + .45, -16); for (let i = 0; i < 6; i++) { const w = cyl(g, .13, .32, 'steel', -6.25, Y + .98, -17 + i * .4); w.rotation.z = PI / 2; } ball(g, .38, 'velvet', -3, Y + .4, -15);
  // lounge with live music
  room(-52, -30, 'carpet'); box(g, 6, .25, 4, 'wood', 0, Y + .14, -49);
  soft(g, 1.5, .35, 2, 'black', -1.2, Y + 1, -49.3); const lid = box(g, 1.45, .04, 1.9, 'black', -1.55, Y + 1.5, -49.3); lid.rotation.z = .55; box(g, 1.3, .06, .25, 'white', -1.2, Y + 1.08, -48.2); for (const [a, b] of [[-.6, -.8], [.6, -.8], [0, .8]]) cyl(g, .04, .65, 'black', -1.2 + a, Y + .55, -49.3 + b);
  const pianist = person(g, -1.2, -47.6, { y: Y + .25, ry: PI, sit: true, top: '#15161a' }); const singer = person(g, 1.4, -48.4, { y: Y + .27, ry: 0, top: '#8c2f39' }); cyl(g, .012, 1.3, 'steel', 1.4, Y + .9, -48); ball(g, .045, 'black', 1.4, Y + 1.58, -48);
  for (const [x, z] of [[-4.5, -43], [4.5, -43], [-4.5, -36], [4.5, -36]]) { sofa(g, x, z - 1.2, 0, 2, Y, 'velvet'); cyl(g, .45, .05, 'marble', x, Y + .5, z); cyl(g, .05, .48, 'gold', x, Y + .24, z); lamp(g, x, z, Y + .52); }
  box(g, 1, 1.1, 5, 'wood', 6.2, Y + .55, -40); box(g, 1.15, .07, 5.2, 'marble', 6.2, Y + 1.14, -40);
  glow(g, 0, Y + 2.8, -3, 8, 14); glow(g, 0, Y + 2.8, -20, 12, 14); glow(g, 0, Y + 2.8, -46, 22, 16);
  return { time: 'day', walk: [{ r: [-4.8, 4, -4, 29], y: Y }, { r: [4, 4, 4.8, 29], y: Y }, { r: [-4.8, 22.8, 4.8, 29], y: Y }, { r: [-4.8, 6.2, 4.8, 11.4], y: Y }, { r: [-1.2, 5.6, 1.2, 6.4], y: Y }, { r: [-3.4, -9.8, 1.6, 5.8], y: Y }, { r: [-1.2, -12.4, 1.2, -9.6], y: Y }, { r: [-3.4, -27.8, 3, -12.2], y: Y }, { r: [-1.2, -30.4, 1.2, -27.6], y: Y }, { r: [-2.6, -45, 2.6, -30.2], y: Y }],
    stops: [stop([0, 27], [0, Y + 0, 14], 'The pool deck, with loungers in sun and shade.'),
      stop([4.4, 9], [0, Y + .4, 18], 'Poolside: the water meets the sea view.', { via: [[4.4, 27]], dwell: 7 }),
      stop([.5, -2], [-4.5, Y + .7, -4], 'The spa and wellness area. Treatments cost extra.', { via: [[0, 8], [0, 5]], dwell: 8 }),
      stop([0, -18], [5, Y + 1, -22], 'The fitness centre, with sea light on both sides.', { via: [[0, -11]], dwell: 7 }),
      stop([0, -37], [0, Y + 1.2, -49], 'Later, live music in the lounge.', { act: 'music', via: [[0, -29]], dwell: 11 })],
    hotspots: [hs([0, Y + 1, 17], 'Pool', key === 'evrima' ? 'Third-party deck listings put Evrima’s main pool on deck 5. This pool is an illustration.' : 'Third-party deck listings put the main pool on deck 5. This pool is an illustration.', T),
      hs([-4.5, Y + 1.4, 0], 'Spa', key === 'evrima' ? 'The Ritz-Carlton Spa is listed on deck 9 of Evrima.' : key === 'ilma' ? 'Spa and fitness studio are listed on deck 4 of Ilma.' : 'Each yacht has a spa. Luminara’s deck was not confirmed here.', T),
      hs([5, Y + 1.8, -21.5], 'Fitness', key === 'evrima' ? 'Gym and fitness studio are listed on deck 9 of Evrima. Fitness is included.' : 'Fitness is included in the fare.', key === 'evrima' ? T : G),
      hs([0, Y + 2, -48.5], 'Live music', 'Piano and small shows. No Broadway-scale productions or large casino.', G, 'music'), hs([6, Y + 2, 20], 'Sun deck', 'Zones are arranged in one row so you can walk them. On the real yacht they are on different decks.', I)],
    acts: { music: { label: 'Start the music', apply: (v, t) => { pianist.userData.arm(v * (1.2 + sin(t * 9) * .08)); singer.userData.arm(v * (1.5 + sin(t * 1.7) * .2)); singer.rotation.y = v * sin(t * .8) * .3; } } },
    update: (t) => { swim.forEach((s, i) => { s.position.x = sin(t * .3 + i * 3) * 2.4; s.rotation.y = cos(t * .3 + i * 3) > 0 ? PI / 2 : -PI / 2; s.position.y = Y + .42 + sin(t * 2 + i) * .03; }); water.position.y = Y + .34 + sin(t * 1.2) * .006; runner.userData.walk(t * 9);
      steam.children.forEach((s, i) => { s.position.y = (t * .25 + i * .13) % 1.6; s.scale.setScalar(.5 + s.position.y); }); },
    over: { c: [0, Y, -11], r: 50, h: 46 } };
}

/* ---------- 6 marina ---------- */
function marina({ g, spec }) {
  const ship = dyn(group(g)); yacht(ship, spec, 0, spec.length / 2);
  floor(g, -7, -3, 7, 0, .95, 'teak', .5); box(g, 8, 3.2, .2, 'window', 0, 2.7, -.08);
  const hinge = dyn(group(g, 0, .95, -3)); box(hinge, 14, .25, 9, 'teak', 0, -.125, -4.5); box(hinge, 14.1, .2, 9.1, 'white', 0, -.34, -4.5);
  for (const x of [-6.8, 6.8]) for (const z of [-8.8, -.3]) cyl(hinge, .03, .9, 'steel', x, .45, z);
  const towels = dyn(group(g)); for (const x of [-5.5, 5.5]) { lounger(towels, x, -6.5, 0, .97); umbrella(towels, x + .2, -9.5, .95); }
  const host = person(towels, 3, -2, { y: .95, ry: PI, crew: true });
  const floats = [];
  const paddleGuy = (p, sit) => { const h = person(p, 0, 0, { y: sit ? -.35 : .08, sit, top: '#2a6f97' }); const pad = dyn(group(p, 0, sit ? .55 : .9, .2)); box(pad, 2, .035, .035, 'black', 0, 0, 0); for (const s of [-1, 1]) box(pad, .3, .16, .02, 'gold', s, 0, 0); return pad; };
  const craft = (cx, cz, r, sp, kind, m) => { const c = dyn(group(g)); let pad;
    if (kind === 'kayak') { const k = ball(c, .5, m, 0, .12, 0, 20); k.scale.set(.75, .42, 3.4); box(c, .45, .06, .9, 'black', 0, .33, -.1); pad = paddleGuy(c, true); }
    if (kind === 'sup') { soft(c, .8, .12, 3, m, 0, .04, 0); pad = paddleGuy(c, false); }
    if (kind === 'swim') { ball(c, .13, '#c99a7c', 0, .16, 0); ball(c, .135, '#2b1d14', 0, .2, -.03); soft(c, .5, .14, .4, '#8d5f45', 0, -.05, 0); }
    if (kind === 'raft') { soft(c, 3, .35, 2.2, m, 0, .08, 0); box(c, 2.6, .05, 1.8, 'linen', 0, .28, 0); }
    floats.push({ c, pad, cx, cz, r, sp, kind }); };
  craft(-10, -18, 5, .14, 'kayak', 'gold'); craft(9, -22, 6, -.11, 'kayak', 'terra'); craft(0, -30, 8, .09, 'sup', 'white'); craft(14, -12, 3, .12, 'sup', 'cream'); craft(-3, -16, 2.5, .2, 'swim'); craft(3, -17, 2, -.17, 'swim'); craft(-13, -8, .5, .1, 'raft', 'navy'); craft(5, -13, .4, .12, 'raft', 'white');
  const acts = { marina: { label: 'Open the marina', dur: 6, apply: (v) => { hinge.rotation.x = (1 - v) * PI / 2; towels.visible = v > .97; floats.forEach((f) => (f.c.visible = v > .97)); } },
    rough: { label: 'Rough seas', sea: 2.6, apply: () => {}, closes: 'marina' } };
  return { time: 'day', ship, acts, walk: [{ r: [-6.6, -2.9, 6.6, -.4], y: .95 }, { r: [-6.6, -11.6, 6.6, -2.8], y: .95, needs: 'marina' }],
    stops: [stop([2, -1], [-1, .5, -14], 'The Marina opens at the stern when the yacht is anchored and conditions allow.', { act: 'marina', dwell: 9 }),
      stop([0, -8], [-9, 0, -20], 'Kayaks and paddleboards ride the swell. Each float follows the same wave as the sea surface.', { dwell: 9 }),
      stop([-4, -10.5], [6, 0, -18], 'Swimming off the platform.', { dwell: 7 }),
      stop([4, -10], [0, 3, 8], 'It is never guaranteed: weather, sea, local rules and anchorage decide. Try “Rough seas”.', { dwell: 8 })],
    hotspots: [hs([0, 2.2, -3], 'The Marina', 'Listed on deck 3, at sea level, with watersports at anchor. The shape of the platform here is invented.', T, 'marina'),
      hs([-6, 2, -10], 'Sea conditions', 'Rough seas close the marina. Passengers have reported missing it.', G, 'rough'), hs([7, 1.5, -16], 'Water sports', 'Basic marina water sports are included. Equipment such as Seabobs varies by yacht.', G)],
    update: (t, sim) => { const open = sim.v('marina');
      for (const f of floats) { const a = t * f.sp + f.cx, x = f.cx + cos(a) * f.r, z = f.cz + sin(a) * f.r, h = waveHeight(x, z, t);
        f.c.position.set(x, h, z); f.c.rotation.order = 'YXZ'; f.c.rotation.y = f.sp > 0 ? -a : PI - a; f.c.rotation.x = (waveHeight(x, z - 1, t) - waveHeight(x, z + 1, t)) * .3; f.c.rotation.z = (waveHeight(x + .6, z, t) - waveHeight(x - .6, z, t)) * .5;
        if (f.pad) { f.pad.rotation.z = sin(t * 2.4 + f.cx) * .55; f.pad.rotation.y = cos(t * 2.4 + f.cx) * .3; } }
      host.userData.arm(open > .5 ? .6 + sin(t * 2) * .2 : 0); },
    over: { c: [0, 1, -10], r: 42, h: 20 } };
}

/* ---------- 7 port ---------- */
function port({ g, spec }) {
  const Y = 1.4; const ship = dyn(group(g)); yacht(ship, spec, 30, 190, PI / 2 + .25);
  floor(g, -40, -80, 40, 0, Y, 'stone', 4); floor(g, -3, 0, 3, 14, Y, 'teak', .3); for (let z = 2; z < 14; z += 3) for (const x of [-2.8, 2.8]) cyl(g, .16, 3, 'wood', x, 0, z);
  const house = (x, z, w, h, d, m) => { box(g, w, h, d, m, x, Y + h / 2, z); const r = mesh(g, new THREE.ConeGeometry(.72, 1.6, 4), 'terra', x, Y + h + .8, z, PI / 4); r.scale.set(w, 1, d);
    for (let wy = 1.5; wy < h - .8; wy += 2) for (let wx = -w / 2 + 1; wx < w / 2 - .5; wx += 1.6) { box(g, .7, 1, .08, 'window', x + wx, Y + wy, z + d / 2 + .02); box(g, .18, 1.05, .1, 'velvet', x + wx - .46, Y + wy, z + d / 2 + .04); } };
  for (const [x, m, h] of [[-21, 'plaster', 7], [-14.5, 'rose', 5.5], [14.5, 'cream', 6], [21, 'plaster', 8]]) house(x, -16, 6, h, 6, m);
  for (const [x, z, m] of [[-18, -30, 'cream'], [-8, -44, 'rose'], [12, -40, 'plaster'], [22, -30, 'rose'], [-26, -48, 'plaster'], [28, -52, 'cream'], [2, -58, 'cream']]) house(x, z, 7, 5 + rnd() * 3, 6, m);
  box(g, 6, 8, 8, 'cream', 0, Y + 4, -38); box(g, 3, 14, 3, 'cream', -4.5, Y + 7, -35); mesh(g, new THREE.ConeGeometry(2.4, 3, 4), 'terra', -4.5, Y + 15.5, -35, PI / 4); mesh(g, new THREE.SphereGeometry(2.6, 20, 10, 0, PI * 2, 0, PI / 2), 'velvet', 0, Y + 8, -38); box(g, 1.6, 3, .1, 'wood', 0, Y + 1.5, -33.9);
  for (const [x, z] of [[-7, -9], [-10, -6], [-6, -4]]) { table(g, x, z, { y: Y, r: .4 }); umbrella(g, x, z, Y); }
  person(g, -8.6, -7, { y: Y, ry: 1.4, top: '#e8e2d6' }); box(g, 3, 1, 1.2, 'wood', 8, Y + .5, -7); box(g, 3.4, .08, 1.8, 'terra', 8, Y + 2.4, -7); for (const x of [6.4, 9.6]) cyl(g, .05, 2.4, 'wood', x, Y + 1.2, -7); for (let i = 0; i < 40; i++) ball(g, .11, ['terra', 'gold', 'green', 'rose'][i % 4], 6.8 + (i % 10) * .27, Y + 1.1, -7.4 + Math.floor(i / 10) * .25, 8); person(g, 8, -8.2, { y: Y });
  railing(g, -40, -.3, -3.4, -.3, Y); railing(g, 3.4, -.3, 40, -.3, Y); for (const x of [-12, 12, -30, 30]) palm(g, x, -3, Y, 4);
  for (let i = 0; i < 70; i++) { const x = (rnd() - .5) * 170, z = -90 - rnd() * 70; const h = ball(g, 9 + rnd() * 14, i % 3 ? 'green' : '#7c7a52', x, -2, z, 10); h.scale.y = .7 + rnd() * .5; }
  for (let i = 0; i < 30; i++) { const x = (rnd() - .5) * 90, z = -62 - rnd() * 18; cyl(g, .1, 4 + rnd() * 2, 'green', x, Y + 2, z, .9, 7); }
  const tender = dyn(group(g)); const h = ball(tender, 1, 'navy', 0, .35, 0, 24); h.scale.set(1.7, .75, 5); box(tender, 2.8, .12, 7.4, 'teak', 0, .9, 0); soft(tender, 2.4, .8, 2.4, 'white', 0, 1.4, -2); box(tender, 2.42, .35, 2.1, 'window', 0, 1.55, -2);
  for (const s of [-1.45, 1.45]) railing(tender, s, -.5, s, 3.6, .95); person(tender, .6, -.4, { y: .95, ry: PI, crew: true }); person(tender, -.8, 1.4, { y: .95, sit: true, ry: PI, top: '#dccfb8' }); sofa(tender, 0, -.7, 0, 2.2, .95);
  const stroll = [walker(g, [-14, -12], [14, -12], Y, { top: '#c98c7a' }, .9), walker(g, [3, -30], [3, -6], Y, { top: '#7d93a8' }, .8, 5)];
  const tAt = (v) => ({ x: lerp(10, 0, v) + sin(v * PI) * 9, z: lerp(120, 19, v) });
  const acts = { tender: { label: 'Run the tender ashore', dur: 24, apply: () => {} } };
  return { time: 'day', ship, acts, walk: [{ r: [-2.4, .2, 2.4, 13.6], y: Y }, { r: [-4.6, -30, 4.6, .6], y: Y }, { r: [-13, -12.5, 13, -10], y: Y }],
    stops: [{ ...stop([0, 0], [0, 6, -40], 'Anchored off a harbour. A tender takes you ashore.', { act: 'tender', dwell: 26 }), ride: true },
      stop([0, 4], [-8, 2.5, -8], 'Ashore. This destination is fictional, loosely Mediterranean.', { dwell: 5 }),
      stop([-3.4, -8.5], [-8, 2.3, -7], 'A harbour café.', { via: [[0, 0]], dwell: 6 }),
      stop([3.6, -11], [8, 2.4, -7], 'The market stall.', { dwell: 6 }),
      stop([0, -27], [-2, 8, -37], 'The old church. Watch your all-aboard time.', { via: [[0, -12]], dwell: 7 }),
      stop([0, -8], [20, 6, 150], 'Look back: the yacht at anchor.', { dwell: 7 })],
    hotspots: [hs([30, 22, 190], `${spec.name} at anchor`, 'Smaller yachts can reach some ports larger ships cannot.', G), hs([0, 4.5, 60], 'Tender', 'Whether you tender or dock depends on the port.', G, 'tender'),
      hs([-8, 4, -7], 'Café', 'Explore on your own, or book an excursion (usually extra).', G), hs([8, 4.2, -7], 'Local food', 'Food tours and tastings are common excursion options.', G), hs([0, 12, -34], 'Historic landmark', 'An invented building in an invented town.', I)],
    update: (t, sim) => { const v = sim.v('tender', true), p = tAt(v), q = tAt(min(1, v + .02)), r = tAt(max(0, v - .02));
      tender.position.set(p.x, waveHeight(p.x, p.z, t) * .6 + .1, p.z); tender.rotation.y = Math.atan2(q.x - r.x, q.z - r.z); tender.rotation.x = sin(t * 1.3) * .012; stroll.forEach((f) => f(t)); },
    rideEye: (cam) => { tender.updateMatrixWorld(); return cam.set(-.5, 2.75, 1.6).applyMatrix4(tender.matrixWorld); },
    over: { c: [0, 4, 10], r: 100, h: 48 } };
}

/* ---------- 8 evening ---------- */
function evening({ g, spec }) {
  const Y = 12; hull(g, 19, -20, 34, Y); floor(g, -8.5, -20, 8.5, 34, Y, 'teak');
  for (const s of [-8.5, 8.5]) railing(g, s, -20, s, 34, Y); railing(g, -8.5, -20, 8.5, -20, Y);
  box(g, 17, 9, 6, 'white', 0, Y + 4.5, 37); for (const h of [1.6, 4.6, 7.4]) box(g, 15, 1.6, .1, 'window', 0, Y + h, 33.95);
  for (const z of [6, 11.5, 17]) for (const x of [-5, 5]) table(g, x, z, { y: Y, candle: true, r: .6 });
  table(g, -1.9, 22, { y: Y, candle: true, r: .7 }); const guest = person(g, -.9, 22, { y: Y, sit: true, ry: -PI / 2, top: '#8c2f39' });
  const waiter = walker(g, [2.8, 4], [2.8, 20], Y, { crew: true }, .7);
  box(g, 9, .3, 5, 'wood', 0, Y + .15, -13); for (const x of [-4.3, 4.3]) cyl(g, .08, 3.6, 'gold', x, Y + 1.8, -15.2); box(g, 8.8, .12, .2, 'gold', 0, Y + 3.6, -15.2);
  const band = [[-2.4, -13.5, '#15161a'], [0, -12.4, '#8c2f39'], [2.4, -13.5, '#15161a']].map(([x, z, c]) => person(g, x, z, { y: Y + .3, top: c })); cyl(g, .012, 1.3, 'steel', 0, Y + .95, -12); ball(g, .05, 'black', 0, Y + 1.65, -12);
  const bass = group(g, -2, Y + .3, -13.2); ball(bass, .35, 'leather', 0, .55, 0).scale.z = .45; ball(bass, .27, 'leather', 0, 1.05, 0).scale.z = .45; box(bass, .07, .9, .05, 'black', 0, 1.6, .1);
  soft(g, 1.6, .2, .5, 'black', 2.4, Y + 1.3, -13); for (const x of [1.8, 3]) cyl(g, .025, .9, 'steel', x, Y + .75, -13);
  const bulbs = []; for (let r = 0; r < 5; r++) { const z = -6 + r * 8; for (const s of [-8.3, 8.3]) cyl(g, .04, 3.6, 'gold', s, Y + 1.8, z); for (let i = 0; i <= 30; i++) bulbs.push([-8.3 + i * .553, Y + 3.6 - sin(i / 30 * PI) * .55, z]); }
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(.055, 8, 6), mat('lamp'), bulbs.length); const m4 = new THREE.Matrix4(); bulbs.forEach((b, i) => im.setMatrixAt(i, m4.makeTranslation(...b))); g.add(im);
  const a = glow(g, 0, Y + 3, 12, 14, 18), b = glow(g, 0, Y + 3.4, -12, 24, 16, 0xffb36b); glow(g, 0, Y + 2.6, 24, 8, 12);
  return { time: ['sunset', 'night'], walk: [{ r: [-2.8, -8, 2.2, 31], y: Y }, { r: [-7.8, -8, -2.6, 2], y: Y }, { r: [2.2, -8, 7.8, 2], y: Y }],
    stops: [stop([0, 30], [-4, Y + 1, -14], 'Sunset on the open deck.', { dwell: 8 }),
      stop([.4, 23.4], [-1.9, Y + .8, 22], 'A candlelit dinner. Evenings are yacht sophisticated: no jacket or tie needed.', { dwell: 9 }),
      stop([0, -4], [0, Y + 1.3, -13], 'Live entertainment on a small stage.', { act: 'band', dwell: 11 }),
      stop([-5.5, -2], [-30, Y, -30], 'Night falls. The yacht’s lights come on over dark water.', { dwell: 8 })],
    hotspots: [hs([-1.9, Y + 1.6, 22], 'Dinner', 'No shorts, flip-flops or baseball caps at dinner. No formal nights.', G), hs([0, Y + 2.4, -12.5], 'Live entertainment', 'Expect music, piano, small shows and DJ sessions.', G, 'band'), hs([6, Y + 3.2, 10], 'Deck lighting', 'String lights and stage are invented set dressing.', I)],
    acts: { band: { label: 'Start the band', apply: (v, t) => { band.forEach((p, i) => { p.userData.arm(v * (1.2 + sin(t * (5 + i)) * .15)); p.rotation.y = v * sin(t * 1.6 + i) * .18; }); b.intensity = 14 + v * (12 + sin(t * 3) * 7); } } },
    update: (t) => { waiter(t); guest.userData.arm(max(0, sin(t * .5)) * 1.1); a.intensity = 14 + sin(t * 11) * .4; },
    over: { c: [0, Y, 6], r: 40, h: 28 } };
}

/* ---------- 9 disembarkation ---------- */
function disembark({ g, spec, roofs }) {
  const Y = 1.6, D = 5; quay(g); const ship = dyn(group(g)); yacht(ship, spec, -(spec.length > 200 ? 18.5 : 16), 10);
  floor(g, -16, -7, -4, 7, D, 'teak'); ceiling(roofs, -16, -7, -4, 7, D + 3.4); wall(g, -4, -7, -4, 7, D, 3.4, 'glass', [[5.5, 8.5]]); wall(g, -16, -7, -4, -7, D, 3.4, 'cream'); wall(g, -16, 7, -4, 7, D, 3.4, 'cream'); wall(g, -16, -7, -16, 7, D, 3.4, 'wood');
  for (const x of [-13, -8]) for (const z of [-4, 4]) table(g, x, z, { y: D }); box(g, .9, 1, 4, 'marble', -15.2, D + .5, 0); for (let i = 0; i < 24; i++) ball(g, .09, ['gold', 'terra', 'green', 'leather'][i % 4], -15.2, D + 1.09, -1.6 + i * .14, 8); person(g, -14.2, 1.5, { y: D, ry: PI / 2, crew: true });
  gangway(g, 5, -4, 0, Y, D);
  floor(g, 9, -16, 16, -6, Y + .03, 'carpet', .06); const bags = []; for (let i = 0; i < 12; i++) { const x = 10 + (i % 4) * 1.5, z = -14 + Math.floor(i / 4) * 2.2; const s = dyn(suitcase(g, x, Y, z, ['leather', 'navy', 'black'][i % 3])); box(s, .08, .12, .01, i === 5 ? 'gold' : 'white', .15, .6, .13); bags.push(s); }
  const crew = [0, 1, 2, 3].map((i) => person(g, 8, 2 + i * 1.2, { y: Y, ry: -PI / 2 + .5, crew: true }));
  const taxi = car(g, 22, 12, Y); person(g, 20.4, 11, { y: Y, ry: PI / 2, crew: true }); const porter = walker(g, [15, -5], [19, 11], Y, { crew: true }, .8);
  glow(g, -10, D + 2.8, 0, 14, 16);
  return { time: ['dawn', 'day'], ship, cut: [-17, 4.9, 8.6, 7.3], walk: [{ r: [-11.4, -2.4, -3.8, 2.4], y: D }, { r: [-4.2, -.8, 5, .8], y: D, y1: Y, x0: -4, x1: 5 }, { r: [4.8, -6.4, 9.4, 8], y: Y }, { r: [9, -7.6, 20, 14], y: Y }],
    stops: [stop([-6, 0], [-13, D + .9, -3], 'Last breakfast. Suites are usually vacated by 8:00 AM.', { dwell: 8 }),
      stop([3, 0], [20, 3, 2], 'Down the gangway, about 8:00 to 9:30, subject to immigration.', { dwell: 3 }),
      stop([11, -7], [11.5, Y + .5, -13], 'Luggage collection. Find your tag.', { act: 'bag', via: [[5, 0]], dwell: 8 }),
      stop([10.8, 3.8], [8, Y + 1.4, 3.8], 'The crew say farewell.', { act: 'farewell', dwell: 6 }),
      stop([17.5, 9], [22, Y + 1, 14], 'Your car leaves. Allow at least four hours from scheduled arrival to a flight.', { act: 'depart', via: [[15, 5]], dwell: 11 })],
    hotspots: [hs([-8, D + 1.6, 4], 'Breakfast', 'Guests are normally asked to leave suites by 8:00 AM.', L), hs([11.5, Y + 1.5, -12], 'Your luggage', 'Procedure and deadlines are announced on board.', G, 'bag'),
      hs([8, Y + 2.3, 3.8], 'Farewell', 'Crew farewell.', I, 'farewell'), hs([22, Y + 2.3, 12], 'Transfer', 'The line’s FAQ says departure flights should not be less than four hours after the yacht’s scheduled arrival. Airport transfers usually cost extra.', L, 'depart')],
    acts: { bag: { label: 'Collect my bag', apply: (v) => { bags[5].position.y = Y + v * .35; bags[5].rotation.y = v * PI; } }, farewell: { label: 'Wave goodbye', apply: (v, t) => crew.forEach((c, i) => c.userData.arm(v * (2.5 + sin(t * 6 + i) * .35))) },
      depart: { label: 'Depart', dur: 8, apply: (v) => { taxi.position.z = 12 + v * v * 45; } } },
    update: (t) => porter(t), over: { c: [4, 4, 0], r: 50, h: 28 } };
}

export { shellDoor };
export const STAGES = [
  { id: 'terminal', name: 'Terminal', icon: '1', build: terminal, deck: 'Ashore' },
  { id: 'embark', name: 'Embarkation', icon: '2', build: embark, deck: 'Gangway' },
  { id: 'suite', name: 'Suite', icon: '3', build: suite, deck: 'Suites' },
  { id: 'dining', name: 'Dining', icon: '4', build: dining, deck: 'Restaurants' },
  { id: 'seaday', name: 'Sea day', icon: '5', build: seaday, deck: 'Pool, spa, lounge' },
  { id: 'marina', name: 'Marina', icon: '6', build: marina, deck: 'Deck 3' },
  { id: 'port', name: 'Port arrival', icon: '7', build: port, deck: 'Ashore' },
  { id: 'evening', name: 'Evening', icon: '8', build: evening, deck: 'Open deck' },
  { id: 'disembark', name: 'Disembarkation', icon: '9', build: disembark, deck: 'Ashore' },
];
/* Deck listings: stage is where "Visit" jumps; stop is the tour stop inside it. */
export const DECKS = {
  evrima: { note: 'From third-party deck listings. Pool placement differs between sources. Check the official deck plan.', decks: [[10, 'Observation Lounge, Humidor', null], [9, 'Spa, gym, fitness studio', 'seaday', 2], [5, 'Pool and Pool House', 'seaday', 0], [4, 'Living Room, café, Boutique, Dining Privée', 'dining', 0], [3, 'Marina and Marina Terrace', 'marina', 0]] },
  ilma: { note: 'Partial, from third-party listings and a 2024 deck plan summary. Venues may have changed.', decks: [[10, 'Mistral, bar and pool bar', 'dining', 0], [5, 'Beach House and main pool', 'seaday', 0], [4, 'Memorī, Spa, fitness studio', 'seaday', 2], [3, 'Seta su, Tides, Dining Privée, Marina', 'marina', 0]] },
  luminara: { note: 'Partial, from third-party listings. Deck 4 placement is unconfirmed.', decks: [[4, 'Talaat Nam (unconfirmed)', null], [3, 'Seta su, Azur, Dining Privée, Marina', 'marina', 0]] },
};
