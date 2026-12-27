// 생물끼리의 만남. 가까워진 둘을 알아보고 저마다의 반응을 시킨다. 그림과 무관해 Node에서 시험한다.
import { height, rng, WATER_Y } from './ground.js';

const { cos, hypot, max, min, PI, sin } = Math;
const flat = (a, b) => hypot(a.x - b.x, a.z - b.z), gap = (a, b) => hypot(flat(a, b), a.y - b.y);

/** w: { ants: [{pos, speed, afloat, look, startle}], pill, snail, frog, lady, butterflies, bee, dragonfly, fish }. 아직 없는 생물은 비워 둔다 */
export function meetings(w, { seed = 58, on, ripple } = {}) {
  const rand = rng(seed), next = new Map(), sunk = new Map(); let clock = 0, lure = null, tapping = false, touching = false;
  /** 같은 만남은 한참 지나야 다시 일어난다 */
  const once = (key, seconds, first = 0) => {
    if (!next.has(key)) next.set(key, first);
    if (next.get(key) > clock) return false;
    next.set(key, clock + seconds * (.7 + .6 * rand())); on?.(key); return true;
  };
  const still = f => f && !f.flying && f.wings === 0;

  return dt => {
    clock += dt;
    const { ants, pill, snail, frog, lady, butterflies = [], bee, dragonfly, fish } = w, perched = [lady, ...butterflies].filter(still);

    ants.forEach((ant, i) => {
      const p = ant.pos;
      if (ant.speed > .05 && !ant.afloat) {
        if (pill && !pill.held && flat(p, pill) < .95 && once('개미-공벌레' + i, 25)) { pill.hide(6 + 5 * rand()); ant.look(pill, 2); }
        if (snail && flat(p, snail.face) < 1.05 && once('개미-달팽이' + i, 28)) { snail.flinch(); ant.look(snail.face, 2); }
        if (frog?.mode === 'sit' && flat(p, frog) < 1.35 && once('개미-개구리' + i, 30)) { frog.go(); ant.look(frog, 2); }
        for (const f of perched) if (gap(p, f) < 1.05 && once('개미-앉은 곤충' + i, 14)) f.go();
      }
      // 물에 빠지면 물고기가 흩어졌다가, 잠잠해지면 궁금해서 모여든다
      if (ant.afloat && !sunk.get(ant)) fish?.scare(p.x, p.z, 1.3);
      sunk.set(ant, ant.afloat);
    });

    if (frog?.landed) {
      const by = r => o => o && flat(o, frog) < r;
      for (const f of perched.filter(by(2.8))) { on?.('개구리-앉은 곤충'); f.go(); }
      if (by(1.8)(pill)) { on?.('개구리-공벌레'); pill.hide(6); }
      if (snail && by(2.4)(snail.face)) { on?.('개구리-달팽이'); snail.flinch(); }
      for (const ant of ants) if (by(2.6)(ant.pos)) { on?.('개구리-개미'); ant.startle?.(frog); }
    }
    if (frog) { // 앉은 개구리는 가까이 나는 곤충을 고개로 좇는다
      let best = 5; frog.watch = null;
      for (const f of [dragonfly, bee, lady, ...butterflies]) if (f?.flying && gap(f, frog) < best) { best = gap(f, frog); frog.watch = f; }
    }

    // 나비 둘이 서로를 돌며 떠오른다
    for (let i = 0; i < butterflies.length; i++) for (let j = 0; j < i; j++) {
      const a = butterflies[i], b = butterflies[j];
      if (a.busy || b.busy || a.asleep || b.asleep || gap(a, b) > 5.5 || !once('나비-나비', 40, 9)) continue;
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, y = max(a.y, b.y) + .3, way = rand() < .5 ? -1 : 1, at = rand() * 2 * PI;
      [a, b].forEach((f, k) => f.dance(t => { const s = way * t * 2.6 + at + k * PI, r = .72 + .1 * sin(t * 1.7); return { x: x + r * cos(s), z: z + r * sin(s), y: y + .1 * t + .12 * sin(t * 3 + k * PI) }; }, 6));
    }
    // 잠자리가 나는 나비를 잠깐 따라간다. 다리 너머로는 가지 않는다
    if (dragonfly && !dragonfly.busy && !dragonfly.asleep) {
      const f = butterflies.find(f => f.flying && !f.asleep && f.z < 0 && gap(f, dragonfly) < 8);
      if (f && once('잠자리-나비', 45)) dragonfly.dance(() => ({ x: f.x - 1.25 * sin(f.yaw), z: min(.2, f.z - 1.25 * cos(f.yaw)), y: f.y + .3 }), 4);
      // 물낯을 꼬리로 톡톡 치면 물고기가 구경 온다
      else if (fish && dragonfly.flying && height(dragonfly.x, dragonfly.z) < WATER_Y - .25 && once('잠자리-물고기', 38, 6)) {
        const { x, z } = dragonfly; lure = { x, z, left: 8 }; tapping = true;
        dragonfly.dance(t => ({ x: x + .16 * sin(t * 1.3), z: z + .16 * t, y: WATER_Y + .16 + .5 * cos(t * PI) ** 2 }), 3.1);
      } else tapping = false;
    }
    const low = tapping && dragonfly.y < WATER_Y + .24; if (low && !touching) ripple?.(dragonfly.x, dragonfly.z, .5); touching = low;

    // 벌이 다가오면 나비가 꽃을 비켜 준다
    if (bee && !bee.busy && !bee.asleep) for (const f of butterflies) if (still(f) && f.site.flower && flat(f, bee) < 4.5 && once('벌-나비', 22, 5)) { const flower = f.site.flower; f.go(); bee.go(flower); }

    if (fish) { // 떠가는 개미가 먼저고, 없으면 잠자리가 친 자리
      const ant = ants.find(a => a.afloat);
      if (lure && (lure.left -= dt) < 0) lure = null;
      fish.lure = ant?.pos ?? lure;
      if (ant && fish.fish.some(f => flat(f, ant.pos) < .7)) once('개미-물고기', 20);
    }
  };
}

/** 몸이 차지하는 원 {x, z, r}들 밖으로 p를 밀어낸다. 밀렸으면 그 원을 돌려준다 */
export function sidestep(p, circles, margin, ok) {
  for (const c of circles) {
    const dx = p.x - c.x, dz = p.z - c.z, d = hypot(dx, dz) || 1e-4, r = c.r + margin; if (d >= r) continue;
    const x = c.x + dx / d * r, z = c.z + dz / d * r; if (!ok(x, z)) return c;
    p.x = x; p.z = z; return c;
  }
  return null;
}
