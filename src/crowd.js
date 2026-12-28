// 함께 있는 사람 한 명에 불빛 하나. 서버는 사람 수만 알려 주고, 빛의 자리는 모두의 화면에서 같은 규칙으로 정한다.
import * as THREE from 'three';
import { U, LITE, MIN } from './shared.js';
import { swarm } from './firefly.js';
import { height, fbm, rng, lines, WATER_Y, mossMask } from './ground.js';
import { SITES } from './book.js';

export const FULL = 32768; // 무료 서버 한 곳이 붙들 수 있는 가장 많은 사람. server/worker.js와 같다
const { min, max, sin, cos, sqrt, log, PI } = Math;

/** i번째 빛들의 자리. 처음 온 사람들은 길과 꽈리 등불 가까이, 많아지면 개울을 따라 흐르고 담 너머까지 번진다 */
export function* places(seed = 412) {
  const r = rng(seed), lamp = SITES[1], g = () => sqrt(-2 * log(1 - r() * .9999)) * cos(6.2832 * r());
  for (let i = 0; ; i++) {
    let x, z, y, kind = i < 80 ? 0 : r();
    if (i < 80) { const near = i % 3 ? [1.5, 1] : [lamp.x, lamp.z], d = i % 3 ? 5.5 : 2; x = near[0] + g() * d * .6; z = near[1] + g() * d * .5; y = .5 + 1.7 * r(); }
    else if (kind < .2) { const L = lines.brook, q = L[r() * L.length | 0]; x = q[0] + g() * .9; z = q[1] + g() * .3; y = .15 + .9 * r() ** 2; } // 개울 위를 흐르는 빛
    else if (kind < .27) { const a = r() * 40, k = r(); x = lamp.x + cos(a) * (.8 + 4.6 * k); z = lamp.z + sin(a) * (.8 + 4.6 * k); y = .3 + 5 * k * k + r() * .9; } // 꽈리 등불을 감아 오르는 빛
    else { let n = 0; do { x = (r() - .5) * 33; z = -14.2 + r() * 27; } while (++n < 5 && fbm(x * .28 + 4, z * .28 + 9, 3) < .3 + .3 * r()); y = kind < .9 ? .12 - log(1 - r() * .995) * .75 : 1.5 + 7 * r(); } // 이끼 위에 무리 지은 빛과 높이 뜬 빛
    x = max(-16.5, min(16.5, x)); z = max(-14.3, min(13, z)); yield [x, max(height(x, z), WATER_Y) + .4 * mossMask(x, z) + y, z];
  }
}

export function createCrowd(scene, camera, post) {
  const people = swarm(scene, { cap: FULL, near: MIN ? 12 : LITE ? 20 : 64, next: places(), hue: [[2.1, 1.22, .34], [2.0, 1.48, .44]] }); let want = 0, shown = 0;
  // 본디 이 정원에 사는 반딧불이. 연둣빛이고 겨울과 낮, 비에는 나오지 않는다
  const r = rng(33), wild = swarm(scene, { cap: 26, near: LITE ? 6 : 14, seed: 34, hue: [[1.1, 1.75, .3], [1.45, 1.9, .4]], next: (function* () { for (;;) { const x = r() * 26 - 13, z = r() * 18 - 10; yield [x, max(height(x, z), WATER_Y) + .5 + 2.2 * r(), z]; } })() }); wild.grow(26); wild.uniforms.size.value = .8;
  const fires = post.S.fires.value, P = new THREE.Vector3();
  return {
    /** 지금 함께 있는 사람 수 */
    set count(n) { want = max(0, min(FULL, n | 0)); }, get count() { return want; }, get shown() { return shown; },
    /** 하늘빛과 카메라가 정해진 뒤에 부른다. 빛이 모이면 정원과 공기가 함께 밝아진다 */
    update(dt, sky, haze, rain, season) {
      people.grow(min(FULL, max(want, 256))); const goal = min(want, people.built), step = goal - shown; shown += Math.sign(step) * min(Math.abs(step), dt * (1.2 + Math.abs(step) * .55));
      const many = min(1, log(1 + shown) / log(1 + FULL)), night = sky.state.night, lamps = [], u = people.uniforms; u.size.value = .87 - .52 * many ** 2.5; u.sync.value = .7 * max(0, many * 2 - 1);
      people.update(dt, camera, shown, (.3 + .7 * night) * (1 - (MIN ? .68 : .45) * many ** 5), lamps); wild.update(dt, camera, 26, night * (1 - rain) * (season === 'winter' ? 0 : 1), lamps);
      lamps.sort((a, b) => a[4] - b[4]); const edge = lamps.length > fires.length ? lamps[fires.length][4] : 99;
      fires.forEach((f, i) => { const l = lamps[i]; if (!l) return f.set(0, 0, 0, 0); P.set(l[0], l[1], l[2]).applyMatrix4(camera.matrixWorldInverse); f.set(P.x, P.y, P.z, l[3] * night * min(1, (edge - l[4]) * 1.5)); });
      const lit = (shown / FULL) ** .55 * (.06 + .94 * night) * (.9 + .1 * sin(U.uTime.value * .62)), { color: c, groundColor: e } = sky.dome; c.r += 3.5 * lit; c.g += 2.05 * lit; c.b += .74 * lit; e.r += 1.5 * lit; e.g += .8 * lit; e.b += .25 * lit;
      haze.r += .10 * lit; haze.g += .055 * lit; haze.b += .017 * lit;
    },
  };
}

/** 서버에 붙어 사람 수를 받는다. 서버가 없거나 끊겨도 정원은 그대로다. 오래 가려 둔 창은 자리를 비운다 */
export function join(url, tell) {
  let ws, wait = 2, timer, away;
  const open = () => {
    clearTimeout(timer); if (ws || document.hidden) return; try { ws = new WebSocket(url); } catch { return; }
    ws.onmessage = e => { const n = +e.data; if (Number.isInteger(n) && n >= 0) { wait = 2; tell(n); } };
    ws.onclose = () => { ws = null; tell(0); if (!document.hidden) { timer = setTimeout(open, wait * 1000 * (.7 + .6 * Math.random())); wait = min(600, wait * 2.5); } }; // 다 함께 다시 몰리지 않게 흩어 둔다
  };
  document.addEventListener('visibilitychange', () => { clearTimeout(away); if (document.hidden) away = setTimeout(() => ws?.close(), 6e4); else open(); });
  open();
}
