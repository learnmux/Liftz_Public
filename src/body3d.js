// The app's body map as a 3D figure you can turn and tap. Loaded after the page is already usable.
import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, RepeatWrapping, Scene, SpotLight, Vector2, Vector3, WebGLRenderer,
} from 'three';
// The plain JavaScript decoder: no WebAssembly, so it also runs where that is switched off. A few milliseconds for this shape.
import { MeshoptDecoder } from 'meshoptimizer/meshopt_decoder_reference.js';
import data from './body-data.js';

const FIBRE = { CHEST: 74, SHOULDERS: 28, BICEPS: 32, TRICEPS: 30, FOREARMS: 36, TRAPS: 62, LATS: -34, UPPER_BACK: 30, LOWER_BACK: 4, ABS: 0, OBLIQUES: 30, QUADS: -7, TIBIALIS: 3, CALVES: 2, HAMS_INNERTHIGH: 4, GLUTES: 48 };
// The drawing has one shape for hamstrings and inner thigh; the rule calls it hamstrings.
const NAME = { HAMS_INNERTHIGH: 'HAMSTRINGS' };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

function streaks() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512);
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1500; i++) {
    const l = 60 + R() * 260, px = R() * 512, py = R() * 512, v = R() < .5 ? 0 : 255;
    x.strokeStyle = `rgba(${v},${v},${v},${.05 + R() * .1})`; x.lineWidth = .6 + R() * 1.8;
    for (const dy of [0, -512]) { x.beginPath(); x.moveTo(px, py + dy); x.lineTo(px + R() * 4 - 2, py + dy + l); x.stroke(); }
  }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4; return t;
}
// The map has no hands, feet or head, so its ends melt into the page.
function fade(P, core) {
  const n = P.length / 3, C = new Float32Array(n * 4).fill(1), k = (v, a, b) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
  for (let i = 0; i < n; i++) {
    const x = Math.abs(P[i * 3]), y = P[i * 3 + 1]; let a = 1;
    if (x > 215) a = 1 - k(-y * .62 + x * .78, 170, 262);
    if (y < -400) a = Math.min(a, 1 - k(-y, 415, 492));
    if (core && x < 70 && y > 390) a = Math.min(a, 1 - k(y, 398, 434));
    C[i * 4 + 3] = a;
  }
  return C;
}
function fibreUV(P, deg) {
  const U = new Float32Array(P.length / 3 * 2), a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  for (let i = 0; i < P.length / 3; i++) { const m = P[i * 3] < 0 ? -1 : 1, x = P[i * 3] * m, y = P[i * 3 + 1]; U[i * 2] = (x * c + y * s) / 210; U[i * 2 + 1] = (y * c - x * s) / 520; }
  return U;
}
async function build(fine) {
  await MeshoptDecoder.ready;
  const raw = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), hl = new DataView(raw.buffer).getUint32(0, true);
  const parts = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + hl))), base = 4 + hl;
  const g = new Group(), muscles = [], fib = fine ? streaks() : null;
  const Mat = MeshPhysicalMaterial, extra = fine ? { clearcoat: .55, clearcoatRoughness: .32, bumpMap: fib, bumpScale: 1.6 } : {};
  const coreMat = new Mat({ color: '#0d0d10', roughness: .62, metalness: .1, vertexColors: true, transparent: true });
  for (const o of parts) {
    const vb = new Uint8Array(o.n * 12), ib = new Uint8Array(o.i * 2);
    MeshoptDecoder.decodeVertexBuffer(vb, o.n, 12, raw.subarray(base + o.v[0], base + o.v[0] + o.v[1]));
    MeshoptDecoder.decodeIndexBuffer(ib, o.i, 2, raw.subarray(base + o.x[0], base + o.x[0] + o.x[1]));
    const d = new DataView(vb.buffer), P = new Float32Array(o.n * 3), N = new Float32Array(o.n * 3);
    for (let i = 0; i < o.n; i++) for (let a = 0; a < 3; a++) { P[i * 3 + a] = d.getInt16(i * 12 + a * 2, true) / 50; N[i * 3 + a] = d.getInt8(i * 12 + 8 + a) / 127; }
    const q = new BufferGeometry(), core = o.m === 'CORE';
    q.setAttribute('position', new BufferAttribute(P, 3)); q.setAttribute('normal', new BufferAttribute(N, 3)); q.setAttribute('color', new BufferAttribute(fade(P, core), 4));
    if (!core && fine) q.setAttribute('uv', new BufferAttribute(fibreUV(P, FIBRE[o.m]), 2));
    q.setIndex(new BufferAttribute(new Uint16Array(ib.buffer), 1));
    const e = new Mesh(q, core ? coreMat : new Mat({ color: '#2c2c31', roughness: .46, metalness: .05, emissive: '#ff4a00', emissiveIntensity: 0, vertexColors: true, transparent: true, ...extra }));
    e.castShadow = e.receiveShadow = true; e.userData = { muscle: NAME[o.m] || o.m, side: o.s, k: 0, to: 0, glow: 0 };
    g.add(e); if (!core) muscles.push(e);
  }
  return { g, muscles };
}
function light(scene, renderer, D, W, H) {
  const e = new Scene(); e.background = new Color('#020202');
  const panel = (c, i, w, h, x, y, z) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  panel('#dfe8ff', 6.3, 1.1, 7, -6, 1, -3); panel('#ff9a55', 5.6, 1, 7, 6, 1, -3); panel('#ffffff', 1.8, 5, .8, 0, 7, 2); panel('#ffffff', .7, 1.2, 5, -5, 1, 4);
  const pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(e, .03).texture; scene.environmentIntensity = .85; pm.dispose();
  const spot = (c, i, x, y, z, shadow) => {
    const l = new SpotLight(c, i, 0, .62, .8, 0); l.position.set(x, y, z);
    if (shadow) { l.castShadow = true; l.shadow.mapSize.set(shadow, shadow); l.shadow.camera.near = D * .3; l.shadow.camera.far = D * 3; l.shadow.bias = -.0006; l.shadow.normalBias = 2.4; l.shadow.radius = 4; }
    scene.add(l, l.target); return l;
  };
  return { spot };
}

const GREY = new Color('#2d2d32'), ORANGE = new Color('#ff6d16'), col = new Color();
const UNIT = 960; // the figure is about 930 units tall; the camera sees this many

/** Puts the body on a canvas. fine: full detail (computers and fast phones). */
export async function mount(canvas, { fine = true, still = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0); renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), cam = new PerspectiveCamera(24, 1, 100, 6000), D = UNIT / 2 / Math.tan(12 * Math.PI / 180); cam.position.z = D;
  const { spot } = light(scene, renderer, D);
  spot('#ffffff', 2.6, -UNIT * .5, UNIT * .7, D * .8, fine ? 2048 : 1024); spot('#ff8a3c', 3.2, UNIT * .9, UNIT * .3, -D * .5); spot('#cfdcff', 2.6, -UNIT * .9, UNIT * .3, -D * .5);
  scene.add(new HemisphereLight('#fff4ea', '#3a2a20', .5));
  const { g, muscles } = await build(fine), pivot = new Group(); pivot.add(g); pivot.position.y = 35; scene.add(pivot);
  let dpr = Math.min(devicePixelRatio || 1, fine ? 2 : 1.75), w = 0, h = 0, yaw = 0, yawTo = 0, sway = still ? 0 : 1, swayTo = sway, running = false, raf = 0, dirty = true, last = 0, t0 = performance.now(), slow = 0, held = false, onFrame = null, hover = null;
  const size = () => {
    const r = canvas.getBoundingClientRect(); const W = Math.round(r.width), H = Math.round(r.height); if (!W || !H) return;
    if (W !== w || H !== h) { w = W; h = H; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); dirty = true; }
  };
  const paint = (now) => {
    const dt = Math.min(.1, (now - last) / 1000 || .016); let moving = false;
    for (const e of muscles) {
      const u = e.userData, to = clamp(u.to + (hover && hover === u.group ? (u.to > .5 ? -.12 : .22) : 0));
      if (Math.abs(u.k - to) > .002) { u.k += (to - u.k) * (1 - Math.exp(-dt * 9)); moving = true; } else u.k = to;
      const k = u.k ** 2.6; e.material.color.copy(col.copy(GREY).lerp(ORANGE, k)); e.material.emissiveIntensity = .2 * k;
    }
    if (Math.abs(yaw - yawTo) > .001) { yaw += (yawTo - yaw) * (1 - Math.exp(-dt * (held ? 22 : 5.5))); moving = true; }
    if (sway !== swayTo) { sway += (swayTo - sway) * (1 - Math.exp(-dt * 1.6)); if (Math.abs(sway - swayTo) < .004) sway = swayTo; moving = true; }
    const s = sway && !held ? Math.sin((now - t0) / 1900) * .16 * sway : 0;
    pivot.rotation.set(.02, yaw + s, 0);
    renderer.render(scene, cam); onFrame?.(); return moving;
  };
  const loop = (now) => {
    raf = running ? requestAnimationFrame(loop) : 0; if (!running) return;
    if (now - last < 24) return; // about 40 pictures a second is plenty and saves battery
    const gap = now - last; size();
    if (dirty || sway) { const m = paint(now); dirty = m; }
    last = now;
    if (gap < 400) slow = gap > 58 ? slow + 1 : Math.max(0, slow - .5);
    if (slow > 14 && dpr > 1) { dpr = Math.max(1, dpr - .5); slow = 0; w = 0; } else if (slow > 24) { swayTo = 0; slow = 0; }
  };
  const V = new Vector3(), ray = new Raycaster(), pt = new Vector2();
  const api = {
    muscles, canvas,
    /** levels: { CHEST: 0..1 } where 1 is ready; anything not named is ready. */
    set(levels, groups, now = false) { for (const e of muscles) { const u = e.userData; u.to = u.muscle in levels ? levels[u.muscle] : 1; u.group = groups?.[u.muscle]; if (now) u.k = u.to; } dirty = true; if (!running && w) paint(performance.now()); },
    turn(a, now = false) { yawTo = a; if (now) yaw = a; dirty = true; }, get yaw() { return yawTo; }, get shown() { return pivot.rotation.y; },
    hold(v) { held = v; }, hover(gr) { if (hover !== gr) { hover = gr; dirty = true; } },
    onFrame(f) { onFrame = f; },
    play() { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(loop); } },
    pause() { running = false; cancelAnimationFrame(raf); },
    draw() { w = 0; size(); for (const e of muscles) e.userData.k = e.userData.to; yaw = yawTo; paint(performance.now()); },
    /** Which muscle group is under a point of the canvas (0..1, from the top left)? */
    pick(x, y) { pt.set(x * 2 - 1, 1 - y * 2); ray.setFromCamera(pt, cam); const hit = ray.intersectObjects(g.children, false)[0]; return hit?.object.userData.group || null; },
    /** Where a point of the figure lands on the canvas: [x, y] from 0 to 1, and how much it faces us. */
    at(x, y, z) { V.set(x, y, z).applyMatrix4(pivot.matrixWorld); const facing = V.z; V.project(cam); return [V.x / 2 + .5, .5 - V.y / 2, facing]; },
    get dpr() { return dpr; }, get swaying() { return sway; },
    /** Stand still, gently; or start moving again. */
    rest(v = true) { const to = v || still ? 0 : 1; if (to !== swayTo) { swayTo = to; dirty = true; } },
  };
  size(); renderer.compile(scene, cam); return api;
}
