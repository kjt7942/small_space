import { BOUND, WATER_Y, clearance, height, mossMask, ROCKS, rng, smooth, stemDist } from './ground.js';
import { solid, surface } from './surface.js';

const { atan2, cos, sin, hypot, PI } = Math;
const tau = 2 * PI;
export const turn = (from, to) => atan2(sin(to - from), cos(to - from));
export const dry = (x, z) => Math.abs(x) < BOUND.x - .4 && z > BOUND.z0 + .4 && z < BOUND.z1 - .4 && height(x, z) > WATER_Y + .12;
export const clear = (x, z, r) => dry(x, z) && clearance(x, z) > r && stemDist(x, z) > r && solid(x, z) < .12;

export function crawl(x, z, { seed, speed, safe, rest = [1, 3], active = [4, 11], forward = 0 }) {
  const rand = rng(seed), time = ([lo, hi]) => lo + rand() * (hi - lo);
  const me = { x, z, yaw: rand() * tau, moving: false, held: false };
  let wait = rand() * rest[1], walk = 0, hold = 0, heading = me.yaw;
  function start() {
    const offset = .5 + rand() * 1.5, side = rand() < .5 ? -1 : 1;
    for (let i = 0; i < 8; i++) {
      const a = me.yaw + side * (offset + i * tau / 8);
      if (!safe(me.x + sin(a) * .35, me.z + cos(a) * .35)) continue;
      heading = a; walk = time(active); return;
    }
    wait = time(rest);
  }
  return Object.assign(me, {
    hide(seconds, extension = 0) { hold = Math.max(Math.min(40, hold + extension), seconds); me.held = true; },
    step(dt, asleep = false, opening = false) {
      me.moving = false;
      hold = Math.max(0, hold - dt); me.held = hold > 0 || asleep;
      if (me.held || opening) return;
      if (wait > 0) { wait -= dt; return; }
      if (walk <= 0) { start(); return; }
      walk -= dt;
      me.yaw += Math.max(-dt * 2, Math.min(dt * 2, turn(me.yaw, heading)));
      const dx = sin(me.yaw), dz = cos(me.yaw), d = speed * dt;
      const x = me.x + dx * d, z = me.z + dz * d;
      if (!safe(x, z) || !safe(x + dx * forward, z + dz * forward) || walk <= 0) {
        walk = 0; wait = time(rest); return;
      }
      Object.assign(me, { x, z, moving: true });
    },
  });
}

export const pillWalk = () => crawl(-.72, 2.6, { seed: 19, speed: .23, safe: (x, z) => clear(x, z, .34), forward: .23 });
export const snailWalk = () => crawl(3, 7.2, { seed: 803, speed: .075, safe: (x, z) => clear(x, z, .78), forward: .85, rest: [1, 3], active: [8, 21] });
export const ladyFlight = (home, sites) => flight(home, sites, { seed: 76, speed: 5.7, rest: [8, 25], lift: 1.55, weave: .48, prepare: .32, settle: .34, roam: .105, near: 12 });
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
    if (clear(x, z, .55) && mossMask(x, z) > .3) sites.push({ x, z, height: surface, roam: .5 });
  }
  for (const { x, z } of ROCKS) if (dry(x, z)) sites.push({ x, z, height: surface, roam: .12 });
  return sites;
}

const level = p => p.height ? p.height(p.x, p.z) : p.y;

// 이륙과 착지는 같은 위치에서 이어지고, 중간 높이는 경로 아래의 겉면을 확인한다.
export function flight(home, sites, { seed, speed, rest, lift, weave = 0, prepare = 0, settle = 0, roam = 0, cruise, near = 0 }) {
  const rand = rng(seed), me = { x: home.x, y: level(home), z: home.z, yaw: 0, wings: 0, flying: false };
  let site = home, dest, route, elapsed = 0, wait = delay(), phase = 'rest', startled = false, stride = 0;
  if (home.flower) home.flower.claimed = true;
  function delay() { return rest[0] + rand() * (rest[1] - rest[0]); }
  function start() {
    let choices = sites.filter(p => p !== site && !p.flower?.claimed && hypot(p.x - me.x, p.z - me.z) > .7);
    if (near) {
      const local = rand() < .72;
      const subset = choices.filter(p => (hypot(p.x - me.x, p.z - me.z) < near) === local);
      if (subset.length) choices = subset;
    }
    if (!choices.length) { wait = delay(); return; }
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
    route = { point, y, dy, rise, duration: Math.max(.45, (d + 1.3 * rise + 2 * weave) / speed) };
    phase = prepare ? 'prepare' : 'fly'; elapsed = 0;
  }
  function face(dx, dz, dt) {
    if (hypot(dx, dz) > 1e-5) me.yaw += Math.max(-dt * 12, Math.min(dt * 12, turn(me.yaw, atan2(dx, dz))));
  }
  return Object.assign(me, {
    poke() { if (phase === 'rest') startled = true; },
    step(dt, resting = false) {
      elapsed += dt; me.flying = phase === 'fly' || (phase === 'rest' && !!site.hover);
      if (phase === 'rest') {
        if (!resting && (startled || (wait -= dt) <= 0)) { startled = false; start(); }
        else if (!resting && site.roam && roam) {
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
        const u = smooth(0, route.duration, elapsed), [x, z, arch] = route.point(u);
        face(x - me.x, z - me.z, dt);
        Object.assign(me, { x, z, y: Math.max(surface(x, z), route.y + route.dy * u + route.rise * arch), wings: 1 });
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
}
