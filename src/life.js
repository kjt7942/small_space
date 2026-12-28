import { BOUND, WATER_Y, clearance, height, mossMask, ROCKS, rng, smooth, stemDist } from './ground.js';
import { solid, surface } from './surface.js';

const { atan2, cos, sin, hypot, PI } = Math;
const tau = 2 * PI;
export const turn = (from, to) => atan2(sin(to - from), cos(to - from));
export const dry = (x, z) => Math.abs(x) < BOUND.x - .4 && z > BOUND.z0 + .4 && z < BOUND.z1 - .4 && height(x, z) > WATER_Y + .12;
export const clear = (x, z, r) => dry(x, z) && clearance(x, z) > r && stemDist(x, z) > r && solid(x, z) < .12;

export function crawl(x, z, { seed, speed, safe, rest = [1, 3], active = [4, 11], forward = 0, turning = 2 }) {
  const rand = rng(seed), time = ([lo, hi]) => lo + rand() * (hi - lo);
  const me = { x, z, yaw: rand() * tau, moving: false, held: false, around: [] }; // around: 비켜 갈 다른 생물 {x, z, r}
  const blocked = (x, z) => me.around.some(o => { const d = hypot(x - o.x, z - o.z); return d < o.r && d < hypot(me.x - o.x, me.z - o.z); });
  let wait = rand() * rest[1], walk = 0, hold = 0, heading = me.yaw;
  function start() {
    const offset = .5 + rand() * 1.5, side = rand() < .5 ? -1 : 1;
    for (let i = 0; i < 8; i++) {
      const a = me.yaw + side * (offset + i * tau / 8);
      if (!safe(me.x + sin(a) * .35, me.z + cos(a) * .35) || blocked(me.x + sin(a) * .1, me.z + cos(a) * .1)) continue;
      heading = a; walk = time(active); return;
    }
    wait = time(rest);
  }
  return Object.assign(me, {
    /** 지난번에 있던 자리에서 잇는다. 설 수 없는 곳이면 처음 자리 그대로 */
    resume(x, z, yaw = me.yaw) { if (safe(x, z)) { Object.assign(me, { x, z, yaw }); heading = yaw; } },
    hide(seconds, extension = 0) { hold = Math.max(Math.min(40, hold + extension), seconds); me.held = true; },
    step(dt, asleep = false, opening = false) {
      me.moving = false;
      hold = Math.max(0, hold - dt); me.held = hold > 0 || asleep;
      if (me.held || opening) return;
      if (wait > 0) { wait -= dt; return; }
      if (walk <= 0) { start(); return; }
      walk -= dt;
      const left = turn(me.yaw, heading); me.yaw += Math.max(-dt * turning, Math.min(dt * turning, left));
      const dx = sin(me.yaw), dz = cos(me.yaw), d = speed * dt;
      const x = me.x + dx * d, z = me.z + dz * d;
      const shut = !safe(x, z) || !safe(x + dx * forward, z + dz * forward) || blocked(x, z);
      if (shut && turning < 2 && walk > 0 && Math.abs(left) > .02) return; // 몸이 긴 달팽이는 제자리에서 고개를 천천히 돌려 나간다
      if (shut || walk <= 0) {
        walk = 0; wait = time(rest); return;
      }
      Object.assign(me, { x, z, moving: true });
    },
  });
}

export const pillWalk = () => crawl(-.72, 2.6, { seed: 19, speed: .23, safe: (x, z) => clear(x, z, .34), forward: .23 });
/** 유니티판에서 온 달팽이. x, z는 길을 이끄는 목이고 몸은 뒤따라온다(snail.js의 spine) */
export const landSnailWalk = () => crawl(3.4, 1.1, { seed: 811, speed: .075, turning: .09, safe: (x, z) => clear(x, z, .78) && [0, 1, 2, 3, 4, 5].every(i => solid(x + .45 * sin(i * tau / 6), z + .45 * cos(i * tau / 6)) < .12), forward: 1.3, rest: [2, 6], active: [16, 34] });
export const ladyFlight = (home, sites) => flight(home, sites, { seed: 76, speed: 5.7, rest: [8, 25], lift: 1.55, weave: .48, prepare: .32, settle: .34, roam: .2, near: 12 });
const visitors = [
  { speed: 3.25, rest: [3, 6], lift: 1.15, weave: .65, near: 8 },
  { speed: 4.1, rest: [5, 12], lift: 1.95, weave: .46, near: 12 },
  { speed: 2.7, rest: [1.8, 5.4], lift: .73, weave: .92, near: 6 },
  { speed: 8.2, rest: [.4, 1.3], lift: .16, cruise: true },
];
export const visitorFlight = (i, home, sites) => flight(home, sites, { ...visitors[i], seed: 109 + i * 71, settle: i < 3 ? .28 : 0 });
export const dragonFlight = (home, sites) => flight(home, sites, { seed: 385, speed: 12, rest: [.9, 4.6], lift: .22, settle: .24 });
export function landingSites(seed) {
  const rand = rng(seed), sites = [];
  for (let i = 0; i < 240 && sites.length < 16; i++) {
    const x = (rand() - .5) * 29, z = (rand() - .5) * 21;
    if (clear(x, z, .55) && mossMask(x, z) > .3 && [0, 1, 2, 3, 4, 5, 6, 7].every(k => dry(x + .5 * sin(k * PI / 4), z + .5 * cos(k * PI / 4)))) sites.push({ x, z, height: surface, roam: .5 }); // 거니는 둘레까지 마른 곳
  }
  for (const { x, z } of ROCKS) if (dry(x, z)) sites.push({ x, z, height: surface, roam: .12 });
  return sites;
}

const level = p => p.height ? p.height(p.x, p.z) : p.y;

// 이륙과 착지는 같은 위치에서 이어지고, 중간 높이는 경로 아래의 겉면을 확인한다.
// roam이 있으면(무당벌레) 밤과 겨울에도 굳지 않는다. 졸다가 앉은자리를 거닐고, 낮보다 드물게 자리를 옮기며, 놀라면 바로 난다.
export function flight(home, sites, { seed, speed, rest, lift, weave = 0, prepare = 0, settle = 0, roam = 0, cruise, near = 0 }) {
  const rand = rng(seed), me = { x: home.x, y: level(home), z: home.z, yaw: 0, wings: 0, flying: false };
  let site = home, dest, route, elapsed = 0, wait = delay(), phase = 'rest', startled = false, stride = 0, doze = 0, wish, dance;
  if (home.flower) home.flower.claimed = true;
  function delay() { return rest[0] + rand() * (rest[1] - rest[0]); }
  function start() {
    const free = p => p !== site && !p.flower?.claimed && (!p.ride || p.ride()) && hypot(p.x - me.x, p.z - me.z) > .7;
    let choices = sites.filter(free);
    if (me.asleep && roam) choices = choices.filter(p => p.roam); // 잠은 잎이나 이끼, 돌에서 잔다
    const rides = choices.filter(p => p.ride);
    if (near) {
      const local = rand() < .72;
      const subset = choices.filter(p => (hypot(p.x - me.x, p.z - me.z) < near) === local);
      if (subset.length) choices = subset;
    }
    if (!choices.length) { wait = delay(); return; }
    if (rides.length && rand() < .3) choices = rides; // 다른 생물의 등이나 머리
    if (wish) { const p = sites.find(p => p.flower === wish && free(p)); if (p) choices = [p]; wish = null; }
    dest = choices[Math.floor(rand() * choices.length)];
    if (site.flower) site.flower.claimed = false;
    if (dest.flower) dest.flower.claimed = true;
    const { x, y, z } = me, dx = dest.x - x, dz = dest.z - z, dy = level(dest) - y;
    const d = hypot(dx, dz, dy), horizontal = hypot(dx, dz), bend = (rand() < .5 ? -1 : 1) * weave, beat = 8 + rand() * 10;
    const point = u => {
      const arch = sin(PI * u), side = bend * arch * sin(u * beat);
      return [x + dx * u - dz / horizontal * side, z + dz * u + dx / horizontal * side, arch];
    };
    let rise = lift;
    const count = Math.max(24, Math.ceil(horizontal * 8));
    for (let i = 1; i < count; i++) {
      const u = smooth(0, count, i), [px, pz, arch] = point(u);
      rise = Math.max(rise, (surface(px, pz) + .13 * arch - y - dy * u) / arch);
    }
    rise += cruise ? .02 : .2;
    route = { point, y, dy, rise, tx: dest.x, ty: level(dest), tz: dest.z, duration: Math.max(.45, (d + 1.3 * rise + 2 * weave) / speed) };
    phase = prepare ? 'prepare' : 'fly'; elapsed = 0;
  }
  function face(dx, dz, dt) {
    if (hypot(dx, dz) > 1e-5) me.yaw += Math.max(-dt * 12, Math.min(dt * 12, turn(me.yaw, atan2(dx, dz))));
  }
  const api = Object.assign(me, {
    poke() { if (phase === 'rest') startled = true; },
    /** 자리를 뜬다. flower를 주면 그 꽃으로 간다 */
    go(flower) { wish = flower; if (phase === 'rest') startled = true; },

    /** 지난번에 있던 자리에서 가장 가까운 쉴 곳에 앉아서 시작한다 */
    resume(x, z) {
      const p = sites.filter(p => p === site || !p.flower?.claimed && (!p.ride || p.ride())).sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z))[0]; if (!p) return;
      if (site.flower) site.flower.claimed = false; if (p.flower) p.flower.claimed = true;
      site = p; Object.assign(me, { x: p.x, z: p.z, y: level(p) });
    },
    /** seconds 동안 path(t)의 {x, y, z}를 따라 난다 */
    dance(path, seconds) {
      const held = phase === 'fly' || phase === 'prepare' ? dest : site; if (held.flower) held.flower.claimed = false;
      const p = path(0); dance = { path, seconds, from: { x: me.x, y: me.y, z: me.z }, join: Math.max(.6, hypot(p.x - me.x, p.y - me.y, p.z - me.z) / speed * 1.9) };
      site = { x: me.x, y: me.y, z: me.z }; dest = null; phase = 'dance'; elapsed = 0; startled = false;
    },
    step(dt, resting = false) {
      elapsed += dt; me.asleep = resting; me.flying = phase === 'fly' || phase === 'dance' || (phase === 'rest' && !!site.hover);
      if (phase === 'dance') {
        const p = dance.path(elapsed), k = smooth(0, dance.join, elapsed), f = dance.from, x = f.x + (p.x - f.x) * k, z = f.z + (p.z - f.z) * k;
        face(x - me.x, z - me.z, dt);
        Object.assign(me, { x, z, y: Math.max(surface(x, z) + .02, f.y + (p.y - f.y) * k), wings: 1 });
        if (elapsed > dance.join + dance.seconds) { site = { x, z, y: me.y }; phase = 'rest'; start(); }
      } else if (phase === 'rest') {
        if (site.ride) { Object.assign(me, { x: site.x, y: site.y, z: site.z }); if (!site.ride()) startled = true; } // 탄 생물과 함께 움직인다
        if (resting && roam && (doze -= dt) < -9) doze = 2 + rand() * 4;
        if ((!resting || roam) && (startled || (wait -= resting ? dt / 2 : dt) <= 0)) { startled = false; start(); }
        else if ((!resting || doze < 0) && site.roam && roam) {
          stride += dt;
          const a = stride * roam / site.roam * .62, r = site.roam * sin(a * .43);
          const x = site.x + r * sin(a), z = site.z + r * cos(a);
          face(x - me.x, z - me.z, dt);
          Object.assign(me, { x, z, y: level({ ...site, x, z }) });
        } else if (site.hover) {
          if (site.face) face(site.face.x - me.x, site.face.z - me.z, dt);
          me.y = level(site) + .045 * sin(elapsed * 9) * smooth(0, .3, elapsed);
        }
        if (phase === 'rest') me.wings = site.hover ? 1 : 0;
      } else if (phase === 'prepare') {
        me.wings = smooth(0, prepare, elapsed);
        face(dest.x - me.x, dest.z - me.z, dt);
        if (elapsed >= prepare) { phase = 'fly'; elapsed = 0; }
      } else if (phase === 'fly') {
        if (dest.ride && !dest.ride()) { dest.flower.claimed = false; site = { x: me.x, y: me.y, z: me.z }; phase = 'rest'; elapsed = 0; start(); return site; } // 앉으려던 등이 가 버렸다
        const u = smooth(0, route.duration, elapsed), [px, pz, arch] = route.point(u), x = px + (dest.x - route.tx) * u, z = pz + (dest.z - route.tz) * u;
        face(x - me.x, z - me.z, dt);
        Object.assign(me, { x, z, y: Math.max(surface(x, z), route.y + (route.dy + level(dest) - route.ty) * u + route.rise * arch), wings: 1 });
        if (u === 1) {
          site = dest; wait = delay(); stride = elapsed = 0;
          phase = settle && !site.hover ? 'settle' : 'rest';
        }
      } else {
        me.wings = 1 - smooth(0, settle, elapsed);
        if (elapsed >= settle) { phase = 'rest'; elapsed = 0; }
      }
      return site;
    },
  });
  return Object.defineProperties(api, { site: { get: () => site }, busy: { get: () => phase === 'dance' } });
}
