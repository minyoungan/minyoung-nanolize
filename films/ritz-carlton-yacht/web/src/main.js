import { THREE, mat, merge, makeOcean, makeSky, TIMES, YACHTS, seaState } from './kit.js';
import { STAGES, DECKS, shellDoor } from './stages.js';
import GUIDE from './guide.json';
const $ = (s) => document.querySelector(s), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const { min, max, PI } = Math, clamp = (v, a, b) => min(b, max(a, v)), ease = (u) => u * u * (3 - 2 * u), V = () => new THREE.Vector3();
const WALK = 1.35, EYE = 1.65;

/* ---------- text guide: also the fallback when 3D is unavailable ---------- */
function fillGuide() {
  const body = $('#guideBody'); if (body.childElementCount) return;
  for (const s of GUIDE) {
    const sec = el('section', {}, el('small', { textContent: s.kicker }), el('h3', { textContent: s.title }), el('p', { textContent: s.text }));
    if (s.body?.rows) sec.append(el('table', {}, ...s.body.rows.map((r) => el('tr', {}, ...r.map((c) => el('td', { textContent: c }))))));
    else if (s.body) for (const [head, items] of s.body) sec.append(el('h4', { textContent: head }), el('ul', {}, ...items.map((i) => el('li', { textContent: i }))));
    if (s.note) sec.append(el('em', { textContent: s.note }));
    body.append(sec);
  }
}
function fallback(reason) {
  fillGuide(); document.body.classList.add('lite'); $('#why').textContent = reason; $('#guide').hidden = false; $('#closeGuide').hidden = true; $('#loading').hidden = true;
}
function start() {
  if (new URLSearchParams(location.search).has('lite')) return fallback('Text version requested.');
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 800;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: !mobile, powerPreference: 'high-performance' }); }
  catch { return fallback('This device or browser cannot show 3D graphics, so here is the whole journey as text.'); }
  $('#view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); fallback('The 3D view stopped (graphics memory was lost). Reload to try again.'); });
  renderer.localClippingEnabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const maxRatio = min(devicePixelRatio, mobile ? 1.5 : 1.75);
  let ratio = mobile ? min(maxRatio, 1.25) : maxRatio;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(65, 1, .08, 2000); scene.add(camera);
  const light = Object.fromEntries(['uTop', 'uHor', 'uSun', 'uSea'].map((k) => [k, { value: new THREE.Color() }]));
  light.uSunDir = { value: V() }; light.uStars = { value: 0 };
  const ocean = makeOcean(light); scene.add(makeSky(light), ocean);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(mobile ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 220 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  const hemi = new THREE.HemisphereLight(); scene.add(sun, sun.target, hemi);
  const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(); envScene.add(makeSky(light)); let envRT, envKey = '';
  function setLight(a, b, u) {
    const A = TIMES[a], B = TIMES[b];
    for (const [k, p] of [['uTop', 'top'], ['uHor', 'hor'], ['uSun', 'sun'], ['uSea', 'sea']]) light[k].value.lerpColors(A[p], B[p], u);
    const n = (p) => A[p] + (B[p] - A[p]) * u;
    light.uSunDir.value.lerpVectors(A.dir, B.dir, u).normalize(); light.uStars.value = n('stars');
    sun.color.copy(light.uSun.value); sun.intensity = n('si'); hemi.color.copy(light.uTop.value).lerp(new THREE.Color('#ffffff'), .55); hemi.groundColor.set('#6b5846'); hemi.intensity = n('fi');
    mat('window').emissiveIntensity = n('glow') * .8; mat('lamp').emissiveIntensity = .5 + n('glow'); renderer.toneMappingExposure = n('exp');
    const key = a + b + Math.round(u * 6);
    if (key !== envKey) { envKey = key; envRT?.dispose(); envRT = pmrem.fromScene(envScene, 0, .1, 1000); scene.environment = envRT.texture; scene.environmentIntensity = .55; }
  }

  const S = { yacht: 'evrima', i: 0, mode: 'tour', playing: true, guided: true, speed: 1, t: 0, amb: 0, time: 'auto', done: false, hold: false };
  let stage, tour, manual = {}, acts = {}, blend = null, orbit = { a: .9, el: 0, zoom: 1, idle: 0 }, look = { yaw: 0, pitch: 0 }, free = { pos: V(), yaw: 0, pitch: 0 }, snap = true;
  const keys = new Set();

  /* ---------- stage loading (built on demand, disposed on leaving) ---------- */
  function dispose() {
    if (!stage) return;
    scene.remove(stage.g); camera.clear();
    stage.g.traverse((o) => { o.geometry?.dispose(); if (o.material && !o.material.userData.shared) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); });
    stage = null;
  }
  function compile(stops) {
    const segs = []; let at = 0, from = stops[0].p, lastLook = stops[0].look;
    stops.forEach((s, i) => {
      if (i) {
        const pts = [from, ...(s.via || []), s.p], lens = pts.slice(1).map((p, k) => Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1])), len = lens.reduce((a, b) => a + b, 0), dur = max(1, len / WALK + .5);
        segs.push({ type: 'move', t0: at, dur, pts, lens, len, look0: lastLook, look1: s.look, stop: i }); at += dur;
      }
      segs.push({ type: 'dwell', t0: at, dur: s.dwell, stop: i }); at += s.dwell; from = s.p; lastLook = s.look;
    });
    return { segs, total: at };
  }
  function load(i) {
    dispose(); S.i = i; S.t = 0; S.done = false; manual = {}; seaState.rough = 1;
    const g = new THREE.Group(), roofs = new THREE.Group(), eye = new THREE.Group(); g.add(roofs); camera.add(eye);
    const def = STAGES[i], data = def.build({ g, roofs, eye, spec: YACHTS[S.yacht], key: S.yacht });
    merge(roofs); roofs.userData.dyn = true; if (data.ship) merge(data.ship); if (data.cut) shellDoor(data.ship, ...data.cut); merge(g); scene.add(g);
    const walk = data.walk.map((w) => Array.isArray(w) ? { r: w, y: data.y } : w);
    stage = { ...data, walk, g, roofs, eye, def }; tour = compile(stage.stops);
    acts = Object.fromEntries(Object.keys(stage.acts).map((k) => [k, { on: false, v: 0 }]));
    free.pos.set(stage.stops[0].p[0], 0, stage.stops[0].p[1]); snap = true; orbit.idle = 0; orbit.zoom = 1; orbit.el = 0; orbit.a = .9;
    ui(); step(0, false);
  }
  let fading = false;
  function goto(i, after) {
    if (fading) return; fading = true; $('#fade').classList.add('on');
    setTimeout(() => { try { load(i); after?.(); } catch (e) { console.error(e); fallback('This scene could not be built on this device.'); } renderer.render(scene, camera); $('#fade').classList.remove('on'); fading = false; }, S.hold ? 0 : 320);
  }

  /* ---------- actions: tour triggers them, hotspots override ---------- */
  function setAct(name, on) {
    const a = stage.acts[name]; if (!a) return;
    if (on && a.excl) manual[a.excl] = false;
    manual[name] = on;
    if (name === 'rough') toast(on ? 'Rough seas: the Marina is closed.' : 'Calmer water: the Marina can open.');
    else if (on && stage.acts.rough && manual.rough && stage.acts.rough.closes === name) toast('Not in rough seas. Turn off “Rough seas” first.');
    ui();
  }
  const wanted = (name) => {
    if (manual.rough && stage.acts.rough?.closes === name) return false;
    if (name in manual) return manual[name];
    const fired = tour.segs.filter((s) => s.type === 'dwell' && s.t0 <= S.t && (S.t > 0) && stage.stops[s.stop].act);
    const act = (x) => stage.stops[x.stop].act;
    const excl = stage.acts[name].excl;
    if (excl && manual[excl]) return false;
    return fired.some((x) => act(x) === name);
  };

  /* ---------- walking surface ---------- */
  const open = (w) => !w.needs || acts[w.needs]?.v > .9;
  const inside = (w, x, z) => x >= w.r[0] && x <= w.r[2] && z >= w.r[1] && z <= w.r[3];
  const areaAt = (x, z, any) => stage.walk.find((w) => inside(w, x, z) && (any || open(w)));
  function floorY(x, z) { const w = areaAt(x, z, true) || stage.walk[0]; return w.y1 === undefined ? w.y : THREE.MathUtils.mapLinear(clamp(x, w.x0, w.x1), w.x0, w.x1, w.y, w.y1); }
  function move(dx, dz) {
    if (areaAt(free.pos.x + dx, free.pos.z)) free.pos.x += dx;
    if (areaAt(free.pos.x, free.pos.z + dz)) free.pos.z += dz;
  }

  /* ---------- camera ---------- */
  const pos = V(), target = V(), dummy = new THREE.Object3D(); dummy.rotation.order = 'YXZ';
  const aim = (from, to) => ({ yaw: Math.atan2(from.x - to.x, from.z - to.z), pitch: Math.atan2(to.y - from.y, Math.hypot(to.x - from.x, to.z - from.z)) });
  const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  const current = () => tour.segs.findLast((s) => s.t0 <= S.t) || tour.segs[0];
  function tourPose() {
    const s = current(), stop = stage.stops[s.stop], u = clamp((S.t - s.t0) / s.dur, 0, 1);
    let x = stop.p[0], z = stop.p[1], walking = 0, ahead = null;
    if (s.type === 'move') {
      const ramp = min(.2, .8 / s.dur), v = 1 / (1 - ramp), d = s.len * (u < ramp ? v * u * u / (2 * ramp) : u > 1 - ramp ? 1 - v * (1 - u) ** 2 / (2 * ramp) : v * (u - ramp / 2));
      const point = (dist) => { let k = 0; while (k < s.lens.length - 1 && dist > s.lens[k]) dist -= s.lens[k++]; const f = s.lens[k] ? clamp(dist / s.lens[k], 0, 1) : 0, a = s.pts[k], b = s.pts[k + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
      [x, z] = point(d); walking = s.len > .3 ? 1 : 0;
      if (u < .65 && s.len - d > 1.5) ahead = point(min(s.len, d + 2.5));
    }
    const riding = stop.ride && stage.rideEye && acts.tender.v < .999;
    if (riding) stage.rideEye(pos); else pos.set(x, floorY(x, z) + EYE + (walking && S.playing ? Math.sin(S.t * 11) * .025 : 0), z);
    if (ahead) target.set(ahead[0], floorY(...ahead) + EYE - .25, ahead[1]); else target.set(...stop.look);
    free.pos.set(x, 0, z);
    return { walking };
  }
  function pose(dt) {
    if (S.mode === 'tour') {
      tourPose(); const a = aim(pos, target), k = snap ? 1 : 1 - Math.exp(-dt * 3.2);
      look.yaw = turn(look.yaw, a.yaw, k); look.pitch += (a.pitch - look.pitch) * k;
      dummy.position.copy(pos); dummy.rotation.set(look.pitch, look.yaw, 0);
      free.yaw = look.yaw; free.pitch = look.pitch;
    } else if (S.mode === 'free') {
      const f = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
      const r = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      for (let left = WALK * 1.9 * dt * (f || r ? 1 : 0); left > 0; left -= .1) { const n = Math.hypot(f, r), d = min(.1, left);
        move((-Math.sin(free.yaw) * f + Math.cos(free.yaw) * r) / n * d, (-Math.cos(free.yaw) * f - Math.sin(free.yaw) * r) / n * d); }
      if (!areaAt(free.pos.x, free.pos.z)) free.pos.set(stage.stops[0].p[0], 0, stage.stops[0].p[1]);
      dummy.position.set(free.pos.x, floorY(free.pos.x, free.pos.z) + EYE, free.pos.z); dummy.rotation.set(free.pitch, free.yaw, 0);
    } else {
      const o = stage.over; orbit.idle += dt; if (orbit.idle > 4 && S.playing) orbit.a += dt * .05;
      const fit = max(1, 1.15 / camera.aspect) ** .7, r = o.r * orbit.zoom * fit;
      dummy.position.set(o.c[0] + Math.sin(orbit.a) * r, max(o.c[1] + 3, o.c[1] + o.h * orbit.zoom * fit + orbit.el), o.c[2] + Math.cos(orbit.a) * r);
      const a = aim(dummy.position, pos.set(...o.c)); dummy.rotation.set(a.pitch, a.yaw, 0);
    }
    if (blend) {
      blend.u = min(1, blend.u + dt / 1.6); const u = ease(blend.u);
      camera.position.lerpVectors(blend.pos, dummy.position, u); camera.position.y += Math.sin(u * PI) * blend.lift; camera.quaternion.slerpQuaternions(blend.quat, dummy.quaternion, u);
      if (blend.u >= 1) blend = null;
    } else { camera.position.copy(dummy.position); camera.quaternion.copy(dummy.quaternion); }
    snap = false;
  }
  function setMode(m) {
    if (m === S.mode) return;
    blend = { u: 0, pos: camera.position.clone(), quat: camera.quaternion.clone(), lift: m === 'over' || S.mode === 'over' ? 6 : 0 };
    if (m === 'free' && !areaAt(free.pos.x, free.pos.z)) free.pos.set(stage.stops[0].p[0], 0, stage.stops[0].p[1]);
    S.mode = m; orbit.idle = 0; keys.clear(); ui();
  }

  /* ---------- frame ---------- */
  function step(dt, draw = true) {
    if (!stage) return;
    const running = S.playing || S.mode !== 'tour';
    if (running) S.amb += dt * min(S.speed, 2);
    if (S.mode === 'tour' && S.playing && !S.done) {
      S.t = min(tour.total, S.t + dt * S.speed);
      if (S.t >= tour.total) {
        if (S.guided && S.i < STAGES.length - 1) goto(S.i + 1);
        else { S.done = true; S.playing = false; toast(S.i === STAGES.length - 1 ? 'Journey complete. Choose “Restart journey” to sail again.' : 'End of this stage.'); ui(); }
      }
    }
    for (const [name, a] of Object.entries(acts)) {
      const def = stage.acts[name]; a.on = wanted(name);
      const d = dt * (manual[name] === undefined ? (S.playing ? S.speed : 0) : max(1, S.speed)) / (def.dur || 2);
      a.v = a.on ? min(1, a.v + d) : max(0, a.v - d * (name === 'marina' ? 2 : 1));
      def.apply(ease(a.v), S.amb);
    }
    seaState.rough += ((manual.rough ? stage.acts.rough?.sea ?? 1 : 1) - seaState.rough) * min(1, dt * 1.5);
    ocean.material.uniforms.uT.value = S.amb;
    stage.update?.(S.amb, { v: (n) => ease(acts[n].v) });
    const progress = tour.total ? S.t / tour.total : 0;
    if (S.time !== 'auto') setLight(S.time, S.time, 0); else if (Array.isArray(stage.time)) setLight(stage.time[0], stage.time[1], ease(clamp((progress - .25) / .6, 0, 1))); else setLight(stage.time, stage.time, 0);
    pose(dt);
    stage.roofs.visible = S.mode !== 'over';
    stage.eye.visible = S.mode !== 'over';
    const focus = S.mode === 'over' ? pos.set(...stage.over.c) : camera.position;
    sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(light.uSunDir.value, 100);
    if (draw) renderer.render(scene, camera);
    overlay();
  }

  /* ---------- overlay: hotspots, captions, progress ---------- */
  const proj = V(); let toastTimer;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 4500); }
  function overlay() {
    camera.updateMatrixWorld();
    const spots = $('#spots').children;
    stage.hotspots.forEach((h, k) => {
      proj.set(...h.at); const dist = proj.distanceTo(camera.position); proj.project(camera);
      const show = proj.z < 1 && Math.abs(proj.x) < .95 && Math.abs(proj.y) < .9 && (S.mode === 'over' || dist < 32);
      spots[k].hidden = !show; if (show) spots[k].style.transform = `translate(${(proj.x + 1) / 2 * innerWidth}px,${(1 - proj.y) / 2 * innerHeight}px)`;
    });
    const s = current(), say = S.mode === 'tour' ? stage.stops[s.stop].say : S.mode === 'free' ? 'Free exploration: drag to look, use WASD, arrows or the pad to walk.' : 'Overview: drag to orbit, scroll or pinch to zoom.';
    if ($('#caption').textContent !== say) $('#caption').textContent = say;
    if (document.activeElement !== $('#scrub')) $('#scrub').value = Math.round(S.t / tour.total * 1000);
    $('#clock').textContent = `${Math.floor(S.t)}s / ${Math.round(tour.total)}s`;
  }
  function showSpot(k) {
    const h = stage.hotspots[k], card = $('#card');
    card.replaceChildren(el('button', { className: 'x', textContent: '×', ariaLabel: 'Close', onclick: () => (card.hidden = true) }), el('h3', { textContent: h.title }), el('p', { textContent: h.text }), el('span', { className: 'src', textContent: 'Source: ' + h.src }));
    if (h.act) card.append(el('button', { className: 'primary', textContent: (acts[h.act].on ? 'Undo: ' : '') + stage.acts[h.act].label, onclick: () => { setAct(h.act, !acts[h.act].on); card.hidden = true; } }));
    card.hidden = false;
  }
  function ui() {
    if (!stage) return;
    $('#title').textContent = `${S.i + 1}. ${stage.def.name}`;
    $('#yachtInfo').textContent = `${YACHTS[S.yacht].suites} suites · up to ${YACHTS[S.yacht].guests} guests · ${YACHTS[S.yacht].year}`;
    document.querySelectorAll('[data-yacht]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.yacht === S.yacht));
    document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === S.mode));
    document.querySelectorAll('[data-stage]').forEach((b) => { const on = +b.dataset.stage === S.i; b.setAttribute('aria-current', on ? 'step' : 'false'); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.clientWidth / 2 + b.clientWidth / 2, behavior: 'smooth' }); });
    $('#play').textContent = S.playing ? '❚❚ Pause' : '▶ Play';
    $('#pad').hidden = S.mode !== 'free';
    if ($('#spots').dataset.key !== S.yacht + S.i) {
      $('#spots').dataset.key = S.yacht + S.i; $('#card').hidden = true;
      $('#spots').replaceChildren(...stage.hotspots.map((h, k) => el('button', { textContent: k + 1, title: h.title, ariaLabel: h.title, onclick: () => showSpot(k) })));
      $('#list').replaceChildren(...stage.hotspots.map((h, k) => el('li', {}, el('button', { textContent: h.title, onclick: () => showSpot(k) }))));
    }
    $('#actions').replaceChildren(...Object.entries(stage.acts).map(([name, a]) => { const on = name in manual ? manual[name] : acts[name].on; return el('button', { textContent: a.label, ariaPressed: String(on), onclick: () => setAct(name, !on) }); }));
  }
  function decks() {
    const d = DECKS[S.yacht];
    $('#deckTitle').textContent = `${YACHTS[S.yacht].name} decks`; $('#deckNote').textContent = d.note;
    $('#deckList').replaceChildren(...d.decks.map(([n, what, id, at]) => { const row = el('li', {}, el('b', { textContent: 'Deck ' + n }), el('span', { textContent: what }));
      if (id) row.append(el('button', { textContent: 'Visit', onclick: () => { $('#decks').hidden = true; goto(STAGES.findIndex((s) => s.id === id), () => { S.t = tour.segs.find((g) => g.type === 'dwell' && g.stop === at).t0; S.playing = true; snap = true; setMode('tour'); ui(); }); } }));
      return row; }));
    $('#decks').hidden = false;
  }

  /* ---------- controls ---------- */
  const seek = (t) => { S.t = clamp(t, 0, tour.total); S.done = false; manual = manual.rough ? { rough: true } : {}; snap = true; blend = null; };
  const play = (on) => { S.playing = on; if (on && S.done) seek(0); if (on) setMode('tour'); ui(); };
  $('#play').onclick = () => play(!S.playing || S.mode !== 'tour');
  $('#replay').onclick = () => { seek(0); for (const a of Object.values(acts)) a.v = 0; play(true); };
  $('#skip').onclick = () => { const next = tour.segs.find((s) => s.type === 'dwell' && s.t0 > S.t + .05); if (next) { seek(next.t0 + .01); setMode('tour'); ui(); } else if (S.i < STAGES.length - 1) goto(S.i + 1); else toast('This is the last stop.'); };
  $('#back').onclick = () => { const prev = tour.segs.findLast((s) => s.type === 'dwell' && s.t0 < S.t - 1.5); if (prev) { seek(prev.t0 + .01); setMode('tour'); ui(); } else if (S.t > 1 || !S.i) seek(0); else goto(S.i - 1); };
  $('#restart').onclick = () => goto(0, () => { S.guided = true; $('#guided').checked = true; S.playing = true; setMode('tour'); ui(); });
  $('#speed').onchange = (e) => (S.speed = +e.target.value);
  $('#guided').onchange = (e) => { S.guided = e.target.checked; if (S.guided && S.done && S.i < STAGES.length - 1) { S.playing = true; goto(S.i + 1); } };
  $('#time').onchange = (e) => (S.time = e.target.value);
  $('#scrub').oninput = (e) => { seek(e.target.value / 1000 * tour.total); setMode('tour'); ui(); };
  document.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
  document.querySelectorAll('[data-yacht]').forEach((b) => (b.onclick = () => { if (b.dataset.yacht === S.yacht || fading) return; S.yacht = b.dataset.yacht; $('#decks').hidden = true; goto(S.i); }));
  $('#timeline').replaceChildren(...STAGES.map((s, i) => { const b = el('button', { onclick: () => goto(i, () => { S.playing = true; setMode('tour'); ui(); }) }, el('i', { textContent: s.icon }), el('span', { textContent: s.name }), el('small', { textContent: s.deck })); b.dataset.stage = i; return b; }));
  $('#deckBtn').onclick = decks; $('#closeDecks').onclick = () => ($('#decks').hidden = true);
  $('#infoBtn').onclick = () => $('#panel').classList.toggle('open'); if (!mobile) $('#panel').classList.add('open');
  $('#guideBtn').onclick = () => { fillGuide(); $('#guide').hidden = false; play(false); }; $('#closeGuide').onclick = () => ($('#guide').hidden = true);

  let drag = null, pinch = 0; const pointers = new Map(), view = $('#view');
  view.addEventListener('pointerdown', (e) => { view.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY]; pinch = 0; });
  const up = (e) => { pointers.delete(e.pointerId); if (!pointers.size) drag = null; pinch = 0; };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  view.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) { const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch && S.mode === 'over') orbit.zoom = clamp(orbit.zoom * pinch / d, .35, 2.2); pinch = d; orbit.idle = 0; return; }
    const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY];
    if (S.mode === 'over') { orbit.a -= dx * .006; orbit.el = clamp(orbit.el + dy * .15, -20, 40); orbit.idle = 0; return; }
    if (S.mode === 'tour' && Math.abs(dx) + Math.abs(dy) > 2) { setMode('free'); blend = null; }
    if (S.mode === 'free') { free.yaw += dx * .005; free.pitch = clamp(free.pitch + dy * .004, -1.2, 1.2); }
  });
  view.addEventListener('wheel', (e) => { e.preventDefault(); if (S.mode === 'over') { orbit.zoom = clamp(orbit.zoom * Math.exp(e.deltaY * .001), .35, 2.2); orbit.idle = 0; } }, { passive: false });
  const walkKeys = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'escape') { $('#card').hidden = $('#decks').hidden = true; if (!document.body.classList.contains('lite')) $('#guide').hidden = true; return; }
    if (/INPUT|SELECT|BUTTON/.test(e.target.tagName) && (k === ' ' || (walkKeys.includes(k) && e.target.tagName !== 'BUTTON'))) return;
    if (k === ' ') { e.preventDefault(); $('#play').click(); }
    if (walkKeys.includes(k)) { e.preventDefault(); if (S.mode !== 'free') setMode('free'); keys.add(k); }
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  document.querySelectorAll('[data-key]').forEach((b) => { const k = b.dataset.key; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); keys.add(k); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => keys.delete(k)); });
  $('#recentre').onclick = () => { free.pos.set(stage.stops[0].p[0], 0, stage.stops[0].p[1]); const a = aim(V().set(free.pos.x, floorY(free.pos.x, free.pos.z) + EYE, free.pos.z), V().set(...stage.stops[0].look)); free.yaw = a.yaw; free.pitch = a.pitch; };

  function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 78 : 62; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  let last = performance.now(), frames = 0, since = last;
  renderer.setAnimationLoop((now) => {
    const dt = min(.1, (now - last) / 1000); last = now; if (S.hold || document.hidden) return;
    step(dt); frames++;
    if (now - since > 2500) { const fps = frames * 1000 / (now - since); frames = 0; since = now; $('#fps').textContent = `${Math.round(fps)} fps`;
      if (fps < 40 && ratio > .7) { ratio = max(.7, ratio - .25); resize(); } else if (fps < 24 && sun.castShadow) sun.castShadow = false; else if (fps > 57 && ratio < maxRatio) { ratio = min(maxRatio, ratio + .25); resize(); } }
  });
  load(0); $('#loading').hidden = true;
  /* hooks for the automated test */
  window.sim = { S, STAGES, YACHTS, goto, setMode, setAct, camera,
    state: () => ({ i: S.i, t: S.t, total: tour.total, mode: S.mode, playing: S.playing, done: S.done, fading, pos: camera.position.toArray(), acts: Object.fromEntries(Object.entries(acts).map(([k, a]) => [k, a.v])), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    advance: (sec, dt = .1) => { for (let k = 0; k < sec / dt; k++) step(dt, false); },
    draw: () => renderer.render(scene, camera),
    look: (yaw, pitch) => { free.yaw = yaw; free.pitch = pitch; },
    walking: () => ({ walk: stage.walk, stops: stage.stops, free: free.pos.toArray() }),
  };
}
try { start(); } catch (e) { console.error(e); fallback('The 3D view could not start here, so this is the text version.'); }
