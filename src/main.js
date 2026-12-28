// 담벼락 밑 우주. 입력, 카메라, 하루와 날씨, 이슬과 우물, 한 프레임의 순서.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { U, params, LOW, MIN, MID, LITE, AUTO, TIER, setQuality, lower, asset, tick } from './shared.js';
import { surface, stampMesh } from './surface.js';
import { settleCosts } from './walk.js';
import * as G from './ground.js';
import { createPost } from './post.js';
import { createSky } from './sky.js';
import { createLand } from './land.js';
import { createWater, ripple } from './water.js';
import { createAir } from './air.js';
import { createCrowd, join } from './crowd.js';
import { SITES, entries, stage } from './book.js';

const { clamp, lerp } = THREE.MathUtils, V3 = THREE.Vector3, num = (k, d) => params.has(k) ? +params.get(k) : d;
const canvas = document.getElementById('view'), cover = document.getElementById('wait'), sorry = m => { cover.textContent = m; };
addEventListener('error', () => cover.isConnected && sorry('정원을 열지 못했어요. 새로고침해 주세요')); addEventListener('unhandledrejection', () => cover.isConnected && sorry('정원을 열지 못했어요. 새로고침해 주세요'));
if (!document.createElement('canvas').getContext('webgl2')) sorry('이 브라우저는 WebGL2를 지원하지 않아 정원을 열 수 없어요');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false; renderer.debug.checkShaderErrors = import.meta.env.DEV; // 배포판은 셰이더마다 오류를 되묻느라 멈추지 않는다
const scene = new THREE.Scene(); scene.background = new THREE.Color(); const camera = new THREE.PerspectiveCamera(21.5, 1, 0.6, 110);
const env = await new HDRLoader().loadAsync(asset('tex/env.hdr')); env.mapping = THREE.EquirectangularReflectionMapping; env.wrapS = THREE.RepeatWrapping; scene.environment = env; tick(9);
renderer.compile(new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial()), camera, scene); // 하늘빛 지도를 미리 만들게 한다. 늦게 만들면 모든 셰이더가 그 뒤에서 기다린다
const post = createPost(renderer, { samples: LITE ? 2 : 4, taps: LOW ? 20 : MID ? 28 : 56, low: LITE }), sky = createSky({ scene, renderer }, post), landing = createLand(scene, LOW), water = createWater({ scene, camera }, post, env, sky), air = createAir(scene), crowd = createCrowd(scene, camera, post);
const kst = () => new Date(Date.now() + 9 * 36e5); const SEASONS = ['auto', 'spring', 'summer', 'autumn', 'winter'], month = kst().getUTCMonth() + 1, native = month < 3 || month > 11 ? 'winter' : month < 6 ? 'spring' : month < 9 ? 'summer' : 'autumn'; let pickedSeason = SEASONS.includes(params.get('season')) ? params.get('season') : 'auto', season = pickedSeason === 'auto' ? native : pickedSeason;
const KEY = 'small_space', save = JSON.parse(localStorage.getItem(KEY) || '{"well":0,"full":0}'), FULL = 12, store = () => localStorage.setItem(KEY, JSON.stringify(save));
const spot = [save.at].flat(), known = spot.length === 3 && spot.every(Number.isFinite) && G.reachable(spot[0], spot[1]); // 땅이 바뀌어 설 수 없는 자리면 처음 자리에서
const ctx = { scene, camera, renderer, season, at: known ? spot : undefined, life: save.life }, parts = [], files = import.meta.glob(['./veg.js', './ant.js', './critters.js', './audio.js', './ui.js']), only = params.get('only')?.split(',');
const code = Object.fromEntries(['veg', 'ant', 'audio', 'ui'].filter(n => !only || only.includes(n)).map(n => [n, files[`./${n}.js`]()])); // 코드는 한꺼번에 받고 짓기는 차례로
for (const n in code) { try { ctx[n] = await (await code[n]).create(ctx); parts.push(ctx[n]); } catch (e) { if (!import.meta.env.DEV) throw e; console.error(n, e.stack); } tick(n === 'veg' ? 15 : 3); }
const { veg, ant, audio, ui } = ctx, land = await landing; tick(10); for (const o of [...land.stones, ...land.boulders, land.button]) stampMesh(o); settleCosts(); // 땅은 다른 스레드가 셈하는 동안 나머지를 먼저 짓는다

// ---- 하루, 계절, 날씨 (한국 시간) ----
const HOURS = { dawn: 6.6, morning: 8.3, noon: 12.5, dusk: 17.2, night: 22 }, clock = () => { const d = kst(); return d.getUTCHours() + d.getUTCMinutes() / 60; };
let wantHour = params.get('time'); wantHour = wantHour == null || wantHour === 'now' ? null : HOURS[wantHour] ?? +wantHour; let hour = wantHour ?? clock(), weather = params.get('weather') ?? 'auto', rain = weather === 'rain' ? 1 : 0, wet = rain, shower = 0, nextRain = 420 + Math.random() * 400;
let critters, settled = false;
/** 새로 지은 것을 장면에 넣는다. 셰이더가 준비될 때까지 어느 층에도 두지 않아 그려지지 않는다 */
async function reveal(group) {
  const late = []; group.traverse(m => m.isMesh && late.push([m, m.layers.mask])); const show = on => { for (const [m, mask] of late) m.layers.mask = on ? mask : 0; };
  scene.add(group); const ready = post.warm(scene, camera); show(false); await ready; show(true);
}

// ---- 가꾸기: 우물에 담은 이슬의 합으로 시설이 하나씩 서고 손님이 찾아온다 ----
const dewTotal = () => save.full * FULL + save.well, book = Array.isArray(save.book) ? save.book.filter(v => typeof v === 'string') : [], showBook = () => ui?.book?.(entries(book, dewTotal()));
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b), placed = new Set();
/** 도감에 적는다. 처음 만났을 때만 알린다 */
function met(name) {
  if (!name || book.includes(name)) return; book.push(name); save.book = book; store(); showBook();
  ui?.hint?.(`${josa(name, '을', '를')} 만났어요. 도감에 적었어요`);
}
async function raise(i) {
  if (placed.has(i)) return; placed.add(i); const { build } = await import('./village.js'), group = new THREE.Group(), s = SITES[i], one = build(i, group, { land, water, season: () => season });
  await reveal(group); veg?.clear(s.x, s.z, s.r + 0.2); sites.forEach((d, j) => { if (Math.hypot(d.x - s.x, d.z - s.z) < s.r) { d.r = 0; setDew(d, j); } }); water.dew.instanceMatrix.needsUpdate = true;
  one.settle(); settleCosts(); critters?.join(one);
}
/** 이웃은 파일도 셰이더도 많아 첫 화면이 뜬 뒤에 받아 짓는다. 셰이더까지 준비되면 한꺼번에 나타난다. 하나가 실패해도 정원은 그대로 열려 있다 */
async function arrive() {
  const group = new THREE.Group(), own = Object.create(ctx, { scene: { value: group } }), fail = e => { console.error('늦게 오는 것', e); }, need = !only || only.includes('critters');
  const life = need && await files['./critters.js']().then(m => m.create(own)).catch(fail);
  if (life) for (let i = 0; i < 12; i++) { life.season = season; life.update(0, t); await new Promise(requestAnimationFrame); } // 나비와 벌은 몇 번에 나눠 짓는다
  await reveal(group);
  if (life) { life.season = season; critters = ctx.critters = life; parts.push(life); }
  for (let i = 0; i < stage(dewTotal()).built; i++) await raise(i).catch(fail);
  post.warmRest(scene, camera); settled = window.__garden.ready = true;
  // 함께 있는 사람 수만큼 불빛. ?crowd=1000은 그만큼 모인 모습을 미리 본다. 서버 주소가 없으면(아직 배포 전) 아무 일도 하지 않는다
  const url = import.meta.env.VITE_CROWD ?? (params.has('live') ? 'ws://localhost:8787' : ''); if (params.has('crowd')) crowd.count = num('crowd', 0); else if (url) join(url, n => { crowd.count = n; });
}
sky.update(hour, rain, 0); const shaders = post.warm(scene, camera, land.pictures); // 켜진 등의 수가 정해진 다음 맡기고, 그동안 나머지를 준비한다

// ---- 이슬: 잎에 맺힌 것과 개미가 나르는 큰 방울 ----
const sites = (veg?.dewSites ?? []).slice(0, LOW ? 420 : 700).map(s => ({ ...s, k: 1, fall: 0 })), M = new THREE.Matrix4(), falls = [];
const setDew = (s, i) => { const r = s.r * s.k; water.dew.setMatrixAt(i, M.makeScale(r, r * 0.84, r).setPosition(s.x, s.y, s.z)); };
sites.forEach(setDew); water.dew.count = sites.length; water.dew.instanceMatrix.needsUpdate = true;
const pearls = [[1.7, 4.6], [-1.2, 1.6], [3.2, 0.9], [-0.6, 8.6], [6.9, -1.8], [-3.6, 3.0], [2.6, 7.2], [7.4, -6.4], [-9.2, 2.6]].map(([x, z], i) => { const m = water.newDrop(), r = 0.2 + (i * 37 % 10) / 90; m.position.set(x, G.stand(x, z) + r * 0.86, z); return { m, x, z, r, k: 1, state: 'rest' }; });
const wellPos = new V3(G.WELL.x, land.wellY + 0.4, G.WELL.z); let level = save.well / FULL;
function dropFall(x, y, z, r) { if (falls.length > 40) return; const m = water.newDrop(); m.position.set(x, y, z); m.scale.setScalar(r); falls.push({ m, v: 0, r }); }
let carrying = null, errand = 0;
function fetchDew(p) { // 이슬을 물어다 우물에 담는다
  if (!ant || p.state !== 'rest' || p.k < 0.9) return; if (carrying) return pour(); const id = ++errand, d = Math.hypot(ant.pos.x - p.x, ant.pos.z - p.z) || 1, off = Math.min(d, 0.62);
  ant.walkTo(p.x + (ant.pos.x - p.x) / d * off, p.z + (ant.pos.z - p.z) / d * off, () => { if (id !== errand || p.state !== 'rest') return; if (Math.hypot(ant.pos.x - p.x, ant.pos.z - p.z) > 1.4) return; ant.lookAt?.(p.m.position); setTimeout(() => { if (id !== errand) return; ant.lookAt?.(null); p.state = 'held'; carrying = p; p.m.scale.setScalar(p.r * 0.72); const holder = new THREE.Group(); holder.add(p.m); p.m.position.set(0, 0, -p.r * 0.55); ant.hold(holder); audio?.drop(ant.pos, 0.2); setTimeout(() => id === errand && pour(), 700); }, 650); });
}
function pour() {
  const id = ++errand, a = Math.atan2(ant.pos.x - G.WELL.x, ant.pos.z - G.WELL.z), r = G.WELL.r + 0.62;
  ant.walkTo(G.WELL.x + Math.sin(a) * r, G.WELL.z + Math.cos(a) * r, () => { if (id !== errand || !carrying) return; const p = carrying; carrying = null; ant.hold(null); scene.add(p.m); p.m.position.copy(ant.mouth); p.state = 'pour'; p.t = 0; p.from = p.m.position.clone(); });
}
function filled() { save.well++; if (save.well >= FULL) { save.well = 0; save.full++; shower = 55; } store(); showBook(); const now = stage(dewTotal()), was = stage(dewTotal() - 1).built;
  if (now.built > was) { const s = SITES[was]; raise(was).then(() => ui?.hint?.(`${s.built}. ${josa(s.guest, '이', '가')} 찾아왔어요`)).catch(e => { console.error('시설', e); }); }
  else if (now.next) ui?.hint?.(`${now.next.name}까지 이슬 ${now.need - now.have}방울`); else if (!save.well) ui?.hint?.('우물이 가득 찼어요. 비가 지나가요'); }

// ---- 카메라와 입력 ----
/** 지난번에 보던 시점 [거리, 높이각, 방향각, 방식, x, z]. 값이 이상하면 처음 시점 */
function seen(c) { if (!Array.isArray(c) || ![0, 1, 2, 4, 5].every(i => Number.isFinite(c[i])) || !MODES.includes(c[3])) return { ...HOME, mode: 'follow' }; return { d: clamp(c[0], 3.2, 34), a: clamp(c[1], 7, 68), y: c[2], mode: c[3], ...(c[3] === 'stay' && Math.hypot(c[4], c[5]) < 24 ? { x: c[4], z: c[5] } : {}) }; }
const HOME = { d: innerWidth < innerHeight ? 26 : 19, a: 25, y: -8 }, fixed = params.get('cam')?.split(',').map(Number), view = { x: ant?.pos.x ?? 0, z: ant?.pos.z ?? 2, d: 34, a: 32, y: -22 }, MODES = ['follow', 'stay', 'orbit'], kept = seen(save.cam), want = { ...view, ...kept }; let mode = kept.mode, idle = 0, wanderAt = 24, started = params.has('go');
delete want.mode; if (fixed) { [want.x, want.z, want.d, want.a, want.y] = fixed; Object.assign(view, want); mode = 'stay'; }
let raised = 0; const look = new V3(), ray = new THREE.Raycaster(), hit = new V3(), ndc = new THREE.Vector2();
function aim(dt) {
  const k = 1 - Math.exp(-dt * 2.2), kf = 1 - Math.exp(-dt * 0.9);
  if (mode !== 'stay' && ant && !peek) { const near = want.d < 7 ? 0.1 : 1.1, dx = ant.pos.x - want.x, dz = ant.pos.z - want.z, l = Math.hypot(dx, dz); if (l > near) { want.x += dx * (1 - near / l); want.z += dz * (1 - near / l); } }
  if (mode === 'orbit') want.y += dt * 1.6;
  view.x += (want.x - view.x) * kf; view.z += (want.z - view.z) * kf; for (const q of ['d', 'a', 'y']) view[q] += (want[q] - view[q]) * k;
  const r = Math.PI / 180, breathe = mode === 'stay' && fixed ? 0 : Math.sin(U.uTime.value * 0.23) * 0.25, a = (view.a + breathe) * r, y = (view.y + breathe * 0.7) * r, low = Math.max(G.height(view.x, view.z), G.WATER_Y), up = ant && !fixed ? clamp(ant.pos.y - Math.max(G.height(ant.pos.x, ant.pos.z), G.WATER_Y), 0, 3) * clamp(2 - Math.hypot(ant.pos.x - view.x, ant.pos.z - view.z) / 2, 0, 1) : 0, gy = low + (raised += (up - raised) * kf); // 바위에 오르면 시선도 함께 오른다
  look.set(view.x, gy + lerp(0.25, 0.7, clamp((view.d - 4) / 16, 0, 1)), view.z); camera.position.set(look.x + view.d * Math.cos(a) * Math.sin(y), look.y + view.d * Math.sin(a), look.z + view.d * Math.cos(a) * Math.cos(y));
  camera.position.z = Math.max(camera.position.z, G.WALL_Z + 1.2); camera.position.y = Math.max(camera.position.y, G.height(camera.position.x, camera.position.z) + 0.9); camera.lookAt(look); camera.updateMatrixWorld();
  const f = ant && !fixed ? camera.position.distanceTo(ant.pos) : view.d; post.S.focus.value += (f - post.S.focus.value) * (fixed ? 1 : k);
  post.S.aper.value = num('aper', lerp(2.6, 1.9, clamp((view.d - 4) / 18, 0, 1))); post.S.maxR.value = lerp(0.008, 0.006, clamp((view.d - 4) / 18, 0, 1));
}
function ground(cx, cy) { // 화면의 한 점이 닿는 땅
  ndc.set(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2); ray.setFromCamera(ndc, camera); const o = ray.ray.origin, d = ray.ray.direction;
  for (let t = d.y < 0 ? Math.max(1, (3.6 - o.y) / d.y) : 1; t < 80; t += 0.1) { hit.copy(d).multiplyScalar(t).add(o); if (hit.y < surface(hit.x, hit.z) + 0.03) return hit; } return null;
}
const nearRay = (p, r) => ray.ray.distanceToPoint(p) < r, away = p => p.distanceTo(camera.position);
function tap(cx, cy) {
  const p = ground(cx, cy); if (!ant) return; const c = (critters?.list ?? []).map(c => [ray.ray.distanceToPoint(c.pos) / Math.max(c.r, away(c.pos) * 0.012), c]).filter(q => q[0] < 1).sort((a, b) => a[0] - b[0])[0]?.[1]; // 겹치면 몸 한가운데에 가까운 쪽. 큰 달팽이 옆의 무당벌레도 눌린다
  if (nearRay(ant.pos, 0.55)) { errand++; ant.stop(); return; }
  const d = pearls.find(q => q.state === 'rest' && nearRay(q.m.position, Math.max(q.r * 1.5, away(q.m.position) * 0.014))); if (d && !(c && away(c.pos) < away(d.m.position) - c.r)) return fetchDew(d); // 작은 이슬이 먼저다. 생물 뒤에 가린 것만 빼고
  if (c) { c.poke(); met(c.name); return; }
  if (nearRay(wellPos, G.WELL.r)) return carrying ? pour() : ant.walkTo(G.WELL.x + 0.3, G.WELL.z + G.WELL.r + 0.6);
  const at = y => { const o = ray.ray.origin, d = ray.ray.direction; return hit.copy(d).multiplyScalar((y - o.y) / d.y).add(o); }; // 시선이 그 높이에서 닿는 곳
  if (p && G.height(p.x, p.z) < G.WATER_Y - 0.06) { const b = at(G.BRIDGE.y); if (!G.onBridge(b.x, b.z)) { const w = at(G.WATER_Y); ripple(w.x, w.z, 1); audio?.drop(w, 0.3); critters?.fish.scare(w.x, w.z); if (!G.onBridge(ant.pos.x, ant.pos.z)) { errand++; ant.walkTo(w.x, w.z); } return; } } // 물을 건드리면 물결이 일고 물고기가 흩어진다
  if (p) { errand++; ant.walkTo(p.x, p.z, carrying ? () => pour() : undefined); }
}
let peek = null, onLog = 0;
/** 다리 위에 멈춰 서면 물속을 들여다본다. 다리를 떠나거나 손으로 시점을 바꾸면 그만둔다 */
function peer(dt) {
  if (!ant || fixed || !started) return; const on = G.onBridge(ant.pos.x, ant.pos.z); onLog = on && ant.pos.distanceTo(peer.was) < 0.002 ? onLog + dt : 0; peer.was.copy(ant.pos);
  if (!peek && onLog > 0.9 && mode === 'follow' && !peer.done) { peek = { d: want.d, a: want.a, y: want.y }; if (critters) { met('각시붕어'); met('구피'); } Object.assign(want, { d: Math.min(want.d, 6.5), a: 50, y: 0 }); }
  if (peek && on) { const f = critters?.fish.fish[0]; if (f) ant.lookAt(peer.eye.set(f.x, f.y, f.z)); want.x = (ant.pos.x + G.BRIDGE.x) / 2; want.z = G.BRIDGE.z + 0.85; }
  if (!on) { if (peek) { Object.assign(want, peek); ant.lookAt(null); peek = null; } peer.done = false; }
}
peer.eye = new V3(); peer.was = new V3(); const free = () => { if (peek) { peek = null; peer.done = true; ant.lookAt(null); } };
const fingers = new Map(); let moved = 0, pinch = 0, touchAt = null, touchK = 0;
let led = false; const wake = () => { idle = 0; wanderAt = 24; led = true; };
/** 물멍: 들여다보는 중이거나 손수 개울가에 와 있으면 개미가 혼자 떠나지 않는다 */
const gazing = () => !!peek || (led && G.lineDist(G.lines.brook, view.x, view.z) < 3.4);
canvas.addEventListener('pointerdown', e => { wake(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {} moved = 0; pinch = 0; });
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId), dx = f ? e.clientX - f.x : e.movementX, dy = f ? e.clientY - f.y : e.movementY; if (f) { f.x = e.clientX; f.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); }
  if (fingers.size === 2) { const [a, b] = [...fingers.values()], l = Math.hypot(a.x - b.x, a.y - b.y); free(); if (pinch) want.d = clamp(want.d * pinch / l, 3.2, 34); pinch = l; moved = 99; return; }
  if (f && moved > 7) { free(); want.y -= dx * 0.22; want.a = clamp(want.a + dy * 0.16, 7, 68); if (mode === 'orbit') mode = 'follow'; }
  if (e.pointerType !== 'mouse') { const p = ground(e.clientX, e.clientY); if (p) { if (touchAt) { const v = Math.min(1, Math.hypot(p.x - touchAt.x, p.z - touchAt.z) * 1.4); if (v > 0.04 && G.mossMask(p.x, p.z) > 0.3) stroke(p, v); touchAt.copy(p); } else touchAt = p.clone(); } } // 손끝이 이끼를 쓰다듬는다
});
let lastRustle = 0;
function stroke(p, v) {
  U.uTouch.value.set(p.x, p.y, p.z, Math.max(U.uTouch.value.w, v)); touchK = 0.35; const now = U.uTime.value;
  if (now - lastRustle > 0.16) { lastRustle = now; audio?.rustle(p, v); }
  sites.forEach((s, i) => { if (s.k > 0.6 && (s.x - p.x) ** 2 + (s.z - p.z) ** 2 < 0.55 && Math.random() < 0.3) { dropFall(s.x, s.y, s.z, s.r * s.k); s.k = 0; setDew(s, i); water.dew.instanceMatrix.needsUpdate = true; } });
}
const up = e => { const one = fingers.size === 1; fingers.delete(e.pointerId); if (e.type === 'pointerup' && one && moved < 8 && started) tap(e.clientX, e.clientY); if (e.pointerType !== 'mouse') touchAt = null; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); wake(); free(); want.d = clamp(want.d * Math.exp(e.deltaY * 0.0011), 3.2, 34); }, { passive: false });
const keys = new Set(); let steerAt = 0;
addEventListener('keydown', e => { if (e.target.closest?.('button,input') || e.ctrlKey || e.metaKey) return; wake(); keys.add(e.code); const cyc = (o, v) => o[(o.indexOf(v) + 1) % o.length];
  if (e.code === 'Home') { Object.assign(want, HOME); mode = 'follow'; } if (e.code === 'KeyM') mode = cyc(MODES, mode); if (e.code === 'KeyR') setWeather(cyc(['auto', 'rain', 'clear'], weather));
  if (e.code === 'KeyL') wantHour = { null: 8.3, 8.3: 12.5, 12.5: 17.2, 17.2: 22, 22: null }[wantHour] ?? null; if (e.code === 'KeyN') setSeason(cyc(SEASONS, pickedSeason)); if (e.code === 'KeyP') photo(); if (e.code === 'KeyB') ui?.openBook?.(); if (e.code === 'F11') { e.preventDefault(); full(); } sync(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
function steer(t) { const x = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft')), z = (keys.has('KeyS') || keys.has('ArrowDown')) - (keys.has('KeyW') || keys.has('ArrowUp')); if (keys.has('KeyQ')) want.y -= 0.6; if (keys.has('KeyE')) want.y += 0.6; if (!ant) return;
  if (x || z) { if (t > steerAt) { steerAt = t + 0.14; errand++; const y = view.y * Math.PI / 180, l = Math.hypot(x, z) * 0.8; ant.walkTo(ant.pos.x + (x * Math.cos(y) + z * Math.sin(y)) / l, ant.pos.z + (z * Math.cos(y) - x * Math.sin(y)) / l); } } else if (steerAt) { steerAt = 0; ant.stop(); } }

// ---- 화면 단추 ----
const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(), setWeather = v => { weather = v; shower = 0; };
let turning = 0;
/** 화면을 잠깐 덮은 사이에 계절을 갈아 끼운다. 새로 심는 것의 셰이더까지 준비되면 걷는다 */
async function setSeason(v) {
  pickedSeason = v; sync(); const id = ++turning; ui?.fade?.(1); await new Promise(r => setTimeout(r, 480)); if (id !== turning) return;
  season = ctx.season = v === 'auto' ? native : v; veg?.setSeason(season); if (critters) critters.season = season; U.uSnow.value = season === 'winter' ? num('snow', 0.42) : 0;
  step(0); await post.warm(scene, camera); if (id === turning) ui?.fade?.(0);
}
const sync = () => ui?.set?.({ time: Object.keys(HOURS).find(k => HOURS[k] === wantHour) ?? 'now', season: pickedSeason, weather, camera: mode }); let sleepAt = 0, shooting = false;
ui?.set?.({ quality: TIER }); showBook();
if (ui) Object.assign(ui.on, { quality: v => { delete save.fit; store(); setQuality(v); }, start: () => { started = true; wake(); audio?.start(); if (!save.hello) { save.hello = 1; store(); setTimeout(() => ui.hint?.('땅을 누르면 개미가 걸어가요'), 5000); setTimeout(() => ui.hint?.('맑은 이슬을 누르면 우물로 날라요. 모으면 정원에 새것이 생겨요'), 14000); } },
  time: v => { wantHour = HOURS[v] ?? null; }, season: setSeason, weather: setWeather, camera: v => { mode = v; }, volume: v => audio?.setVolume(v), photo: () => photo(), sleep: m => { sleepAt = m ? performance.now() + m * 6e4 : 0; }, fullscreen: full });
if (started) { ui?.title?.(false); Object.assign(view, want); } else ui?.title?.(true); sync();
if (ant && audio) { ant.onStep = (p, s, v) => audio.step(p, s, v); ant.onSplash = (p, into) => audio.drop(p, into ? 0.55 : 0.3); }
async function photo() { // 멈춘 순간을 160번 쌓아 4K 한 장으로
  if (shooting) return; shooting = true; ui?.hint?.('사진을 현상하는 중이에요'); const p = innerWidth < innerHeight, [w, h] = p ? [2160, 3840] : [3840, 2160], s = Math.min(1, renderer.capabilities.maxTextureSize / 3840) * (LOW ? 0.5 : 1);
  try { const blob = await post.photo(scene, camera, sky.sun, w * s, h * s, LOW ? 48 : 160), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `담벼락-밑-우주-${kst().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.png`; if (window.__shot) window.__shot(blob); else a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); ui?.hint?.(null); } catch (e) { console.error(e); ui?.hint?.('사진을 찍지 못했어요'); }
  fit(true); last = performance.now(); shooting = false;
}

// ---- 해상도: 느리면 조금씩 낮추고, 여유가 있으면 되돌린다 ----
const top = num('dpr', MIN ? Math.min(devicePixelRatio, Math.sqrt((matchMedia('(pointer:coarse)').matches ? 0.6e6 : 0.95e6) / (innerWidth * innerHeight))) : MID ? Math.min(devicePixelRatio, Math.sqrt(2.1e6 / (innerWidth * innerHeight))) : LOW ? Math.min(devicePixelRatio, 1.5, Math.sqrt(1.1e6 / (innerWidth * innerHeight))) : Math.min(devicePixelRatio, 2)), least = MIN || MID ? top * 0.6 : LOW ? Math.min(top, 0.7) : 0.8; let ratio = LITE && save.fit && !params.has('dpr') ? clamp(save.fit, least, top) : top, slow = 0, quick = 0, half = false; // 폰은 지난번에 맞춰 둔 해상도에서 시작한다. half: 그래도 벅차면 초당 30장으로 고르게
function fit(force) { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight); const b = renderer.getDrawingBufferSize(new THREE.Vector2()); if (force) post.resize(4, 4); post.resize(b.x, b.y); camera.aspect = b.x / b.y; camera.fov = innerWidth < innerHeight ? 27 : 21.5; camera.updateProjectionMatrix(); }
addEventListener('resize', () => fit()); fit();
/** 해상도를 다 낮춰도 초당 25장쯤이 안 되면 한 단계 가벼운 화질로 다시 연다. 막 열었을 때만 바로 바꾸고, 놀던 중이면 적어 두었다가 다음에 쓴다 */
let sunk = false;
function sink() { if (sunk || mean < (LITE ? 42 : 36) || !lower()) return; sunk = true; if (performance.now() - opened > 6e4) return; ui?.fade?.(1); ui?.hint?.('기기에 맞춰 더 가볍게 다시 열게요'); setTimeout(() => { delete save.fit; remember(); location.reload(); }, 900); }
function adapt(ms) { if (params.has('dpr') || document.hidden || !settled) return; const due = half ? 2 : 1; if (ms > 21 * due) { slow += ms > 60 ? 3 : 1; quick = 0; } else if (ms < 17.4 * due) { quick++; slow = Math.max(0, slow - 2); }
  if (LITE) { if (slow > 24) { slow = 0; if (ratio > least) ratio = Math.max(least, ratio * 0.85); else if (!half) { half = true; ratio = Math.min(top, ratio * 1.2); } else return sink(); save.fit = +ratio.toFixed(2); fit(); } else if (quick > 420 && ratio < top) { quick = 0; ratio = Math.min(top, ratio * 1.08); save.fit = +ratio.toFixed(2); fit(); } return; }
  if (slow > 45 && ratio <= 0.8) { slow = 0; sink(); } if (slow > 45) { ratio = Math.max(0.8, ratio * 0.87); slow = 0; fit(); } if (quick > 900 && ratio < top) { ratio = Math.min(top, ratio * 1.1); quick = 0; fit(); } }

let opened = 0, last = performance.now(), t = 0, n = 0, mean = 16, cpu = 0;
function step(dt) {
  t += dt; U.uTime.value = t; steer(t); idle += dt;
  const target = wantHour ?? clock(), dh = ((target - hour + 36) % 24) - 12; hour += Math.abs(dh) < 0.02 ? dh : Math.sign(dh) * Math.min(Math.abs(dh), dt * 1.6); hour = (hour + 24) % 24;
  if ((nextRain -= dt) < 0) { nextRain = (season === 'summer' ? 480 : 900) + Math.random() * 200; if (season !== 'winter') shower = 40; } shower = Math.max(0, shower - dt);
  const wantRain = weather === 'rain' ? 1 : weather === 'clear' ? 0 : shower > 0 ? 1 : 0; rain += clamp(wantRain - rain, -dt / 7, dt / 5); wet += (Math.max(rain, 0.16) - wet) * (1 - Math.exp(-dt / (rain > wet ? 6 : 40))); const snowing = season === 'winter' ? num('snow', 0.55) * (1 - rain) : 0;
  U.uWet.value = wet; U.uSnow.value += ((season === 'winter' ? num('snow', 0.42) * (1 - rain * 0.7) : 0) - U.uSnow.value) * Math.min(1, dt * (t < 1 ? 9 : 0.2)); U.uWind.value = 0.3 + 0.22 * Math.sin(t * 0.11) + 0.12 * Math.sin(t * 0.37) + rain * 0.2; touchK -= dt; if (touchK < 0) U.uTouch.value.w *= Math.exp(-dt * 2.2);
  if (ant) { if (started && idle > wanderAt && !carrying && !gazing()) { led = false; wanderAt = idle + 14 + Math.random() * 16; const free = pearls.filter(p => p.state === 'rest' && p.k > 0.9).sort((a, b) => a.m.position.distanceTo(ant.pos) - b.m.position.distanceTo(ant.pos)); if (free.length && Math.random() < 0.6) fetchDew(free[0]); else if (Math.random() < 0.5) { const a = Math.random() * 6.283, d = 2 + Math.random() * 6, x = ant.pos.x + Math.cos(a) * d, z = ant.pos.z + Math.sin(a) * d; if (Math.abs(x) < 14 && z > -12 && z < 10 && G.reachable(x, z) && G.height(x, z) > -0.3) ant.walkTo(x, z); } else { const p = G.lines[Math.random() < 0.65 ? 'path' : 'trail'], q = p[Math.floor((0.15 + Math.random() * 0.6) * p.length)]; if (!G.onBridge(q[0], q[1])) ant.walkTo(q[0], q[1]); } } }
  if (audio?.state) Object.assign(audio.state, { rain, hour, wind: U.uWind.value, season });
  for (const p of parts) p.update?.(dt, t);
  // 이슬
  for (const p of pearls) { if (p.state === 'pour') { p.t += dt * 1.5; const k = Math.min(1, p.t); p.m.position.lerpVectors(p.from, wellPos, k); p.m.position.y += Math.sin(k * Math.PI) * 0.45; if (k === 1) { p.state = 'grow'; p.k = -0.5; p.m.position.set(p.x, G.stand(p.x, p.z) + p.r * 0.86, p.z); p.m.scale.setScalar(0.0001); ripple(G.WELL.x, G.WELL.z, 1); audio?.drop(wellPos, 0.8); filled(); } } else if (p.state === 'grow') { p.k += dt * (0.022 + rain * 0.1); if (p.k >= 1) { p.k = 1; p.state = 'rest'; } } if (p.state !== 'held' && p.state !== 'pour') { const r = p.r * Math.max(0.0001, p.k), w = Math.sin(t * 2.1 + p.x * 9) * 0.012; p.m.scale.set(r * (1 + w), r * (0.9 - w), r * (1 + w)); } }
  if (n % 6 === 0) { let any = false; const f = critters?.frog; sites.forEach((s, i) => { if (f && s.k > 0 && (s.x - f.x) ** 2 + (s.z - f.z) ** 2 < 0.75 && Math.abs(s.y - f.y) < 1.2) { if (s.k > 0.6) dropFall(s.x, s.y, s.z, s.r * s.k); s.k = 0; setDew(s, i); any = true; } else if (s.k < 1) { s.k = Math.min(1, s.k + dt * 6 * (0.016 + rain * 0.12)); setDew(s, i); any = true; } }); if (any) water.dew.instanceMatrix.needsUpdate = true; }
  for (let i = falls.length; i--;) { const f = falls[i], p = f.m.position; f.v += dt * 9; p.y -= f.v * dt; f.m.scale.set(f.r * 0.85, f.r * 1.2, f.r * 0.85); const wetGround = G.height(p.x, p.z) < G.WATER_Y; if (p.y < Math.max(G.height(p.x, p.z), G.WATER_Y)) { if (wetGround) ripple(p.x, p.z, 0.6); audio?.drop(p, clamp(f.r * 3, 0.1, 0.6)); scene.remove(f.m); falls.splice(i, 1); } }
  level += (save.well / FULL - level) * Math.min(1, dt * 0.8); { const s = 0.6 + level * 0.32, [r, y] = land.prof(s); water.pool.position.set(G.WELL.x, land.wellY + y + 0.09, G.WELL.z); water.pool.scale.set(Math.max(0.1, r - 0.06), 1, Math.max(0.1, r - 0.06)); wellPos.y = water.pool.position.y; }
  sky.update(hour, rain, dt); air.update(sky, rain, snowing, season); water.update(rain); peer(dt); aim(dt); crowd.update(dt, sky, post.S.haze.value, rain, season);
  if (sleepAt) { const left = (sleepAt - performance.now()) / 1000, k = clamp(1 - left / 12, 0, 1); post.S.dark.value = k; audio?.setVolume && left < 12 && audio.fade?.(1 - k); if (left < -2) { sleepAt = 0; } } post.S.time.value = t;
}
let peak = 0; // 프레임 정보 창이 마지막으로 읽은 뒤 가장 오래 걸린 프레임(ms)
function frame(now) {
  if (LITE && now - last < (half ? 28 : 10)) return; // 120Hz 폰에서 두 배로 일해 뜨거워지지 않게
  const raw = now - last; last = now; if (shooting) return; const dt = Math.min(0.05, raw / 1000), c = performance.now(); peak = Math.max(peak, raw); if (raw < 1000) { mean += (raw - mean) * 0.05; adapt(raw); }
  step(dt); renderer.info.reset(); if (n % (MIN ? 4 : LITE && !half ? 3 : 2) === 0 || (raw > 30 && !LITE)) renderer.shadowMap.needsUpdate = true; post.render(scene, camera, sky.sun); n++; cpu += (performance.now() - c - cpu) * 0.05;
  if (n === 3) { performance.mark('open'); opened = now; setTimeout(() => { settled = true; }, 9000); cover.textContent = ""; cover.style.opacity = 0; cover.style.pointerEvents = "none"; setTimeout(() => cover.remove(), 700); arrive(); }
}
step(0); tick(8); await shaders; tick(30); last = performance.now(); renderer.setAnimationLoop(frame);
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); remember(); if (Date.now() - (save.lost || 0) > 6e4) { save.lost = Date.now(); store(); location.reload(); } }); // 폰이 메모리를 거둬 가면 보던 자리에서 다시 연다
// 개미와 생물들이 있던 자리를 적어 둔다. 갑자기 꺼져도 몇 초 전 자리는 남는다
const remember = () => { if (!ant) return; save.at = [ant.pos.x, ant.pos.z, ant.yaw].map(v => +v.toFixed(3)); if (critters) save.life = critters.where(); if (!fixed) { const c = peek ?? want; save.cam = [c.d, c.a, c.y % 360, mode, want.x, want.z].map(v => typeof v === 'number' ? +v.toFixed(2) : v); } store(); };
addEventListener('pagehide', remember); document.addEventListener('visibilitychange', () => document.hidden && remember()); setInterval(remember, 5000);
/** 화면 없이도 잴 수 있게: GPU가 끝날 때까지 기다린 한 프레임 시간 */
function bench(k = 40) { renderer.setAnimationLoop(null); const gl = renderer.getContext(), px = new Uint8Array(4), go = () => { frame(last + 16.7); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; for (let i = 0; i < 6; i++) go(); const a = performance.now(); for (let i = 0; i < k; i++) go(); const ms = (performance.now() - a) / k; last = performance.now(); renderer.setAnimationLoop(frame); return +ms.toFixed(2); }
/** 촬영용: 시각, 구도, 비를 바로 맞춘다 */
function set(h, c, r) { hour = wantHour = h; weather = r ? 'rain' : 'clear'; rain = r; wet = r || 0.16; [want.x, want.z, want.d, want.a, want.y] = c; Object.assign(view, want); post.S.focus.value = view.d; }
/** 점검용: 그리지 않고 시간만 빨리 감는다(실제와 같은 1/30초 걸음) */
function skip(sec) { for (let i = 0; i < sec * 30; i++) step(1 / 30); }
window.__garden = { ready: false, crowd, filled, placed, book, set, skip, ctx, U, G, post, sky, land, water, pearls, save, bench, tap, photo, view, want, get hour() { return hour; }, stats: () => ({ ms: +mean.toFixed(1), cpu: +cpu.toFixed(1), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, ratio: +ratio.toFixed(2), buf: renderer.getDrawingBufferSize(new THREE.Vector2()).toArray() }) };
// F1: 프레임 정보 창. 켜 둔 동안만 0.5초마다 읽는다
let info, infoTimer;
addEventListener('keydown', e => {
  if (e.code !== 'F1') return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
  if (info) { clearInterval(infoTimer); info.remove(); info = null; return; }
  info = document.body.appendChild(document.createElement('pre')); info.id = 'info'; info.style.cssText = 'position:fixed;left:12px;top:12px;margin:0;padding:10px 14px;z-index:98;pointer-events:none;border-radius:8px;background:#0c120bcc;color:#dfe8d2;font:13px/1.6 Consolas,monospace;white-space:pre';
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL).replace(/^ANGLE \([^,]*, */, '').replace(/ \(0x.*| Direct3D.*/, '') : '알 수 없음';
  let n0 = n, t0 = performance.now(); peak = 0;
  const show = () => { const s = window.__garden.stats(), t = performance.now(), fps = (n - n0) * 1000 / (t - t0); info.textContent = [`초당 프레임  ${n > n0 ? fps.toFixed(0) : '-'}`, `프레임 시간  ${s.ms} ms (최대 ${peak.toFixed(1)})`, `CPU 시간     ${s.cpu} ms`, `그리기 호출  ${s.calls.toLocaleString()}`, `삼각형       ${(s.tris / 1e6).toFixed(2)}백만`, `함께 있는 빛  ${crowd.count.toLocaleString()}`, `해상도       ${s.buf.join(' x ')} (배율 ${s.ratio})`, `그래픽카드   ${gpu}`, `모드         ${{ high: '높은 화질', mid: '중간 화질', low: '폰', min: '가벼운 화질' }[TIER]}${AUTO ? ' (자동)' : ''}`].join('\n'); n0 = n; t0 = t; peak = 0; };
  show(); infoTimer = setInterval(show, 500);
}, true);
