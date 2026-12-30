import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export { THREE };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- procedural textures and materials (no downloaded assets) ---------- */
function canvasTex(size, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let seed = 7; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const speckle = (g, s, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${rnd() * a})`; g.fillRect(rnd() * s, rnd() * s, 2, 2); } };
const planks = (g, s) => { for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(30,${38 + rnd() * 10}%,${42 + rnd() * 10}%)`; g.fillRect(0, i * s / 8, s, s / 8);
  g.fillStyle = 'rgba(40,22,8,.55)'; g.fillRect(0, i * s / 8, s, 2); g.fillRect(rnd() * s, i * s / 8, 2, s / 8); } speckle(g, s, 2500, .12); };
const marble = (g, s) => { g.fillStyle = '#e9e4dc'; g.fillRect(0, 0, s, s); for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(120,110,100,${.08 + rnd() * .18})`; g.lineWidth = rnd() * 2;
  let x = rnd() * s, y = rnd() * s; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) g.lineTo(x += rnd() * 50 - 15, y += rnd() * 50 - 25); g.stroke(); } };
const weave = (g, s) => { g.fillStyle = '#d8d0c2'; g.fillRect(0, 0, s, s); speckle(g, s, 9000, .14); };
const stone = (g, s) => { g.fillStyle = '#b9ab95'; g.fillRect(0, 0, s, s); speckle(g, s, 6000, .2); g.strokeStyle = 'rgba(70,60,48,.35)';
  for (let y = 0; y < s; y += s / 4) for (let x = (y / (s / 4)) % 2 * s / 8; x < s; x += s / 4) g.strokeRect(x, y, s / 4, s / 4); };
const cache = new Map();
export function mat(name) {
  if (cache.has(name)) return cache.get(name);
  const S = (color, roughness = .7, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const tex = (fn, rx, ry) => canvasTex(256, fn, rx, ry);
  const M = {
    teak: () => S(0xffffff, .55, 0, { map: tex(planks, 6, 6) }), wood: () => S(0x6b4a30, .35, 0, { map: tex(planks, 1, 1) }),
    marble: () => S(0xffffff, .12, .05, { map: tex(marble, 2, 2) }), carpet: () => S(0x9c9284, .98, 0, { map: tex(weave, 8, 8) }),
    linen: () => S(0xf4f0e8, .9, 0, { map: tex(weave, 2, 2) }), stone: () => S(0xffffff, .85, 0, { map: tex(stone, 8, 8) }),
    white: () => S(0xf3f1ec, .32, .08), cream: () => S(0xe6dccb, .8), navy: () => S(0x12213d, .45, .2), velvet: () => S(0x1c2f52, .95),
    gold: () => S(0xc9a266, .25, .9), steel: () => S(0xbfc3c8, .25, .95), black: () => S(0x15161a, .5, .3), leather: () => S(0x8a5a3b, .55),
    sand: () => S(0xd2c3a4, .95), green: () => S(0x3f5d38, .9), terra: () => S(0xb06a48, .85), plaster: () => S(0xe8d9c0, .9), rose: () => S(0xc98c7a, .9),
    glass: () => new THREE.MeshStandardMaterial({ color: 0x9fc4d8, roughness: .04, metalness: .6, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide }),
    window: () => S(0x0e2236, .08, .9, { emissive: 0xffc678, emissiveIntensity: 0 }),
    lamp: () => S(0xfff1d6, .5, 0, { emissive: 0xffc678, emissiveIntensity: 1.4 }),
    wine: () => new THREE.MeshStandardMaterial({ color: 0xe9c77b, roughness: .1, metalness: .3, transparent: true, opacity: .8 }),
    water: () => new THREE.MeshStandardMaterial({ color: 0x1f9bb0, roughness: .03, metalness: .55, transparent: true, opacity: .78 }),
  };
  const m = (M[name] || (() => S(new THREE.Color(name), .75)))(); m.userData.shared = true; cache.set(name, m); return m;
}

/* ---------- primitives ---------- */
export function mesh(parent, geo, m, x = 0, y = 0, z = 0, ry = 0) {
  const o = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.rotation.y = ry;
  o.castShadow = !o.material.transparent; o.receiveShadow = true; parent.add(o); return o;
}
export const box = (p, w, h, d, m, x, y, z, ry) => mesh(p, new THREE.BoxGeometry(w, h, d), m, x, y, z, ry);
export const soft = (p, w, h, d, m, x, y, z, ry) => mesh(p, new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * .3), m, x, y, z, ry);
export const cyl = (p, r, h, m, x, y, z, r2 = r, seg = 16) => mesh(p, new THREE.CylinderGeometry(r, r2, h, seg), m, x, y, z);
export const ball = (p, r, m, x, y, z, seg = 14) => mesh(p, new THREE.SphereGeometry(r, seg, seg), m, x, y, z);
export const group = (p, x = 0, y = 0, z = 0, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); return g; };
/** Mark a subtree as moving so that merge() leaves it alone. */
export const dyn = (o) => { o.userData.dyn = true; return o; };

/** Merge every static mesh that shares a material, to cut draw calls. */
export function merge(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), buckets = new Map(), gone = [];
  (function walk(o) {
    if (o !== root && o.userData.dyn) return;
    if (o.isMesh && !o.isInstancedMesh && !o.material.isShaderMaterial) {
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(inv.clone().multiply(o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      const key = o.material.uuid + (o.castShadow ? 'c' : '');
      if (!buckets.has(key)) buckets.set(key, { m: o.material, cast: o.castShadow, list: [] });
      buckets.get(key).list.push(g); gone.push(o);
    }
    o.children.forEach(walk);
  })(root);
  gone.forEach((o) => { o.geometry.dispose(); o.removeFromParent(); });
  for (const { m, cast, list } of buckets.values()) {
    const o = new THREE.Mesh(mergeGeometries(list), m); o.castShadow = cast; o.receiveShadow = true; root.add(o); list.forEach((g) => g.dispose());
  }
}

/* ---------- people and objects ---------- */
const SKIN = ['#c99a7c', '#8d5f45', '#e0b79a', '#a9745a'];
export function person(p, x, z, { y = 0, ry = 0, top = '#e8e2d6', legs = '#26303f', crew = false, sit = false } = {}) {
  const g = dyn(group(p, x, y, z, ry)), skin = SKIN[Math.floor(rnd() * 4)], coat = crew ? 'navy' : top, hip = sit ? .52 : .92;
  const limb = (px, py, len, r, m) => { const j = group(g, px, py, 0); mesh(j, new THREE.CapsuleGeometry(r, len - r * 2, 4, 8), m, 0, -len / 2, 0); return j; };
  const legl = limb(-.1, hip, sit ? .45 : .9, .075, crew ? 'navy' : legs), legr = limb(.1, hip, sit ? .45 : .9, .075, crew ? 'navy' : legs);
  if (sit) { legl.rotation.x = legr.rotation.x = -Math.PI / 2; for (const s of [-.1, .1]) limb(s, hip, .48, .06, legs).position.z = .42; }
  const torso = mesh(g, new THREE.CapsuleGeometry(.17, .38, 6, 12), coat, 0, hip + .34, 0); torso.scale.z = .68;
  if (crew) { box(g, .07, .3, .02, 'white', 0, hip + .42, .115); box(g, .1, .025, .02, 'gold', -.08, hip + .46, .12); }
  const arml = limb(-.23, hip + .56, .62, .048, coat), armr = limb(.23, hip + .56, .62, .048, coat);
  cyl(g, .045, .08, skin, 0, hip + .66, 0); const head = ball(g, .11, skin, 0, hip + .8, 0); head.scale.y = 1.15;
  const hair = ball(g, .115, rnd() > .5 ? '#2b1d14' : '#6a4a2c', 0, hip + .83, -.022); hair.scale.set(1.02, 1.05, 1);
  g.userData.walk = (phase, amt = 1) => { const s = Math.sin(phase) * .5 * amt; legl.rotation.x = s; legr.rotation.x = -s; arml.rotation.x = -s * .6; armr.rotation.x = s * .6; };
  g.userData.arm = (a) => { armr.rotation.x = -a; };
  return g;
}
export function suitcase(p, x, y, z, m = 'leather', s = 1) {
  const g = group(p, x, y, z); soft(g, .45 * s, .65 * s, .24 * s, m, 0, .36 * s, 0); box(g, .46 * s, .04, .25 * s, 'gold', 0, .42 * s, 0);
  box(g, .18 * s, .03, .04, 'black', 0, .76 * s, 0); for (const i of [-1, 1]) box(g, .02, .1, .02, 'steel', .08 * i * s, .72 * s, 0); return g;
}
export function flute(p, x, y, z, m = 'wine') { const g = group(p, x, y, z); cyl(g, .03, .006, 'steel', 0, .003, 0); cyl(g, .004, .09, 'steel', 0, .05, 0); cyl(g, .032, .1, 'glass', 0, .15, 0, .012); cyl(g, .027, .06, m, 0, .135, 0, .012); return g; }
export function chair(p, x, z, ry, m = 'cream', y = 0) { const g = group(p, x, y, z, ry); soft(g, .55, .1, .55, m, 0, .46, 0); soft(g, .55, .55, .1, m, 0, .76, -.24);
  for (const i of [-.22, .22]) for (const k of [-.22, .22]) cyl(g, .018, .44, 'gold', i, .22, k); return g; }
export function table(p, x, z, { y = 0, r = .55, seats = 2, candle = false } = {}) {
  const g = group(p, x, y, z); cyl(g, r, .03, 'linen', 0, .76, 0, r, 28); cyl(g, r * 1.02, .14, 'linen', 0, .68, 0, r * 1.06, 28); cyl(g, .05, .72, 'steel', 0, .36, 0); cyl(g, .28, .03, 'steel', 0, .02, 0);
  for (let i = 0; i < seats; i++) { const a = i / seats * Math.PI * 2 + Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    chair(g, c * (r + .35), s * (r + .35), Math.atan2(-c, -s)); cyl(g, .15, .012, 'white', c * (r - .2), .782, s * (r - .2)); cyl(g, .07, .014, i % 2 ? 'terra' : 'green', c * (r - .2), .793, s * (r - .2));
    flute(g, c * (r - .2) - s * .2, .775, s * (r - .2) + c * .2); box(g, .015, .006, .18, 'steel', c * (r - .2) + s * .19, .781, s * (r - .2) - c * .19, Math.atan2(c, s)); }
  if (candle) { cyl(g, .025, .12, 'cream', 0, .84, 0); ball(g, .018, 'lamp', 0, .915, 0, 6); }
  return g;
}
export function lounger(p, x, z, ry = 0, y = 0) { const g = group(p, x, y, z, ry); box(g, .72, .14, 1.9, 'wood', 0, .28, 0); soft(g, .66, .12, 1.35, 'linen', 0, .4, .22);
  const b = soft(g, .66, .1, .72, 'linen', 0, .62, -.68); b.rotation.x = .75; soft(g, .5, .09, .3, 'velvet', 0, .5, -.25); for (const i of [-.3, .3]) for (const k of [-.8, .8]) box(g, .06, .24, .06, 'wood', i, .12, k); return g; }
export function umbrella(p, x, z, y = 0) { cyl(p, .025, 2.4, 'steel', x, y + 1.2, z); cyl(p, .05, .45, 'cream', x, y + 2.5, z, 1.35, 8); }
export function palm(p, x, z, y = 0, h = 3) { cyl(p, .09, h, '#7a5c3e', x, y + h / 2, z, .16, 7); for (let i = 0; i < 9; i++) { const a = i * .7, l = group(p, x, y + h, z, a);
  const f = mesh(l, new THREE.SphereGeometry(.8, 8, 6), 'green', .65, -.05, 0); f.scale.set(1.2, .06, .26); f.rotation.z = -.35; } }
export function plant(p, x, z, y = 0) { cyl(p, .22, .45, 'stone', x, y + .22, z, .16); for (let i = 0; i < 9; i++) ball(p, .14 + rnd() * .09, 'green', x + rnd() * .3 - .15, y + .55 + rnd() * .35, z + rnd() * .3 - .15, 7); }
export function railing(p, x0, z0, x1, z1, y = 0) { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), a = Math.atan2(-dz, dx);
  box(p, L, .06, .08, 'wood', (x0 + x1) / 2, y + 1.08, (z0 + z1) / 2, a); const gl = box(p, L, .9, .02, 'glass', (x0 + x1) / 2, y + .55, (z0 + z1) / 2, a); gl.castShadow = false;
  for (let i = 0, n = Math.max(1, Math.round(L / 2)); i <= n; i++) cyl(p, .025, 1.08, 'steel', x0 + dx * i / n, y + .54, z0 + dz * i / n, .025, 8); }
export function sofa(p, x, z, ry = 0, w = 2, y = 0, m = 'cream') { const g = group(p, x, y, z, ry); soft(g, w, .3, .9, m, 0, .3, 0); soft(g, w, .55, .22, m, 0, .68, -.36);
  for (const i of [-1, 1]) soft(g, .2, .42, .9, m, i * (w / 2 - .1), .52, 0); for (let i = -1; i <= 1; i += 2) soft(g, .42, .36, .14, 'velvet', i * w * .25, .64, -.2); return g; }
export function lamp(p, x, z, y = 0) { cyl(p, .14, .03, 'gold', x, y + .015, z); cyl(p, .015, .45, 'gold', x, y + .24, z); cyl(p, .13, .24, 'lamp', x, y + .57, z, .19); }

/* ---------- yacht exterior (illustrative silhouette, not a naval drawing) ---------- */
export const YACHTS = {
  evrima: { name: 'Evrima', year: 2022, suites: 149, guests: 298, length: 190, tiers: 4 },
  ilma: { name: 'Ilma', year: 2024, suites: 224, guests: 448, length: 241, tiers: 5 },
  luminara: { name: 'Luminara', year: 2025, suites: 226, guests: 452, length: 241, tiers: 5 },
};
export function yacht(p, spec, x = 0, z = 0, ry = 0) {
  const g = group(p, x, 0, z, ry), L = spec.length, B = L > 200 ? 29 : 24;
  const hullShape = (len, beam, bow) => { const s = new THREE.Shape(); s.moveTo(-beam / 2, -len / 2); s.lineTo(beam / 2, -len / 2); s.lineTo(beam / 2, len / 2 - bow);
    s.quadraticCurveTo(beam / 2 * .8, len / 2 - bow * .25, 0, len / 2); s.quadraticCurveTo(-beam / 2 * .8, len / 2 - bow * .25, -beam / 2, len / 2 - bow); s.closePath(); return s; };
  const slab = (len, beam, bow, h, m, y, cz = 0) => { const geo = new THREE.ExtrudeGeometry(hullShape(len, beam, bow), { depth: h, bevelEnabled: false, curveSegments: 10 }); geo.rotateX(Math.PI / 2); return mesh(g, geo, m, 0, y + h, cz); };
  slab(L, B, L * .22, 2.2, 'navy', -1); slab(L, B + .1, L * .22, .35, 'gold', 1.2); slab(L, B, L * .22, 4.2, 'navy', 1.55); slab(L, B + .4, L * .22, .9, 'white', 5.75);
  let len = L * .78, cz = -L * .04, y = 6.65;
  for (let i = 0; i < spec.tiers; i++) {
    const beam = B - 2 - i * 1.4; slab(len - 2, beam - 2.4, len * .18, 2.5, 'window', y, cz); slab(len + 2.5, beam + .6, len * .2, .45, 'white', y + 2.5, cz);
    for (let k = -len / 2 + 3; k < len / 2 - len * .2; k += 4.2) for (const s of [-1, 1]) box(g, .25, 2.5, .25, 'white', s * (beam - 2.3) / 2, y + 1.25, cz + k);
    y += 2.95; len *= .82; cz -= L * .025;
  }
  cyl(g, .35, 9, 'white', 0, y + 4.5, cz, .9); box(g, 7, .25, .6, 'white', 0, y + 6, cz); ball(g, 1.3, 'white', 0, y + 2.4, cz - 5);
  for (let k = -L / 2 + 8; k < L * .25; k += 7) for (const s of [-1, 1]) { const port = cyl(g, .45, .08, 'window', s * (B / 2 + .03), 3.6, k, .45, 12); port.rotation.z = Math.PI / 2; }
  return g;
}

/* ---------- ocean: four Gerstner-style swells, the same function on GPU and CPU ---------- */
const WAVES = [[1, .25, 34, .32], [.6, 1, 19, .18], [-.8, .7, 9.5, .08], [.2, -1, 5.2, .04]].map(([x, z, len, amp]) => { const k = Math.PI * 2 / len, n = Math.hypot(x, z); return { x: x / n, z: z / n, k, w: Math.sqrt(9.81 * k), amp }; });
export const seaState = { rough: 1 };
export const waveHeight = (x, z, t) => WAVES.reduce((h, w) => h + Math.sin((w.x * x + w.z * z) * w.k - w.w * t) * w.amp * seaState.rough, 0);
export function makeOcean(light) {
  const glslWaves = WAVES.map((w) => { const d = `vec2(${w.x.toFixed(4)},${w.z.toFixed(4)})`, ph = `(dot(${d},p)*${w.k.toFixed(4)}-${w.w.toFixed(4)}*uT)`;
    return `h+=sin${ph}*${w.amp.toFixed(3)}*uR; g+=cos${ph}*${(w.amp * w.k).toFixed(4)}*uR*${d};`; }).join('\n');
  const geo = new THREE.PlaneGeometry(1400, 1400, 280, 280); geo.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uR: { value: 1 }, ...light },
    vertexShader: `uniform float uT,uR; varying vec3 vW;
      void main(){ vec3 q=(modelMatrix*vec4(position,1.)).xyz; vec2 p=q.xz; float h=0.; vec2 g=vec2(0.);
      ${glslWaves}
      q.y+=h*(1.-smoothstep(150.,420.,length(q.xz-cameraPosition.xz))); vW=q; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
    fragmentShader: `uniform float uT,uR; uniform vec3 uTop,uHor,uSun,uSunDir,uSea; varying vec3 vW;
      void main(){ vec2 p=vW.xz; float h=0.; vec2 g=vec2(0.);
      ${glslWaves}
      float d=length(vW-cameraPosition); float detail=1./(1.+d*.02);
      for(int i=0;i<4;i++){ float a=float(i)*2.4+.7; vec2 dir=vec2(cos(a),sin(a)); float k=2.2+float(i)*1.7; g+=dir*cos(dot(dir,p)*k-uT*(2.+float(i))+sin(dot(dir.yx,p)*.7)*2.)*.055*detail; }
      vec3 n=normalize(vec3(-g.x,1.,-g.y)), v=normalize(cameraPosition-vW), r=reflect(-v,n); r.y=abs(r.y);
      float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);
      vec3 sky=mix(uHor,uTop,pow(clamp(r.y,0.,1.),.5));
      vec3 col=mix(uSea*(.7+.5*max(h,0.)),sky,f);
      col+=uSun*(pow(max(dot(r,uSunDir),0.),420.)*3.+pow(max(dot(r,uSunDir),0.),40.)*.18);
      col=mix(col,uHor,smoothstep(220.,680.,d));
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(geo, m); o.frustumCulled = false; return o;
}
export function makeSky(light) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: light,
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position=p.xyww; }`,
    fragmentShader: `uniform vec3 uTop,uHor,uSun,uSunDir; uniform float uStars; varying vec3 vD;
      void main(){ vec3 d=normalize(vD); vec3 col=mix(uHor,uTop,pow(clamp(d.y,0.,1.),.5));
      float s=max(dot(d,uSunDir),0.); col+=uSun*(smoothstep(.9994,.9997,s)*2.5+pow(s,80.)*.35+pow(s,8.)*.12);
      vec3 c=floor(d*260.); float st=step(.9975,fract(sin(dot(c,vec3(12.9,78.2,37.7)))*43758.5)); col+=st*uStars*smoothstep(.02,.3,d.y);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), m); o.frustumCulled = false; return o;
}
/* time-of-day presets: sky top, horizon, sun colour, sun direction, sea, sun intensity, fill intensity, stars, lit windows, exposure */
const preset = (top, hor, sun, dir, sea, si, fi, stars, glow, exp) => ({ top: new THREE.Color(top), hor: new THREE.Color(hor), sun: new THREE.Color(sun), dir: V(...dir).normalize(), sea: new THREE.Color(sea), si, fi, stars, glow, exp });
export const TIMES = {
  dawn: preset('#4a6da8', '#f2c1a0', '#ffd2a0', [.8, .22, .3], '#13405c', 2.0, .95, 0, .5, 1),
  day: preset('#2e74c0', '#b9dcee', '#fff4dc', [.45, .75, .35], '#0c4f73', 2.6, 1.0, 0, 0, .92),
  sunset: preset('#33285e', '#f08a5c', '#ff9a4a', [-.75, .12, -.5], '#1d2a50', 1.8, .8, .15, 1, 1.05),
  night: preset('#040918', '#182d52', '#aebfe8', [-.3, .55, -.6], '#061426', .5, .55, 1, 1.8, 1.15),
};
