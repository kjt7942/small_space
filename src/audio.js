// 정원의 소리. Web Audio + HRTF 공간음향, 잡음 기반 물방울·바람·풀벌레, 이음매 교차 페이드.
import * as THREE from 'three';
import * as G from './ground.js';
import { LOW } from './shared.js';

const BASE = `${import.meta.env?.BASE_URL || ''}snd/`;
const MANIFEST = {
  shower: ['shower.mp3'],
  rill: ['rill.mp3'],
  drizzle: ['drizzle.mp3'],
  wind: ['wind.mp3'],
  canopy: [0, 1, 2, 3].map(i => `canopy_${i}.mp3`),
  leaf_brush: [0, 1, 2, 3].map(i => `leaf_brush_${i}.mp3`),
  moss_rustle: [0, 1, 2, 3, 4, 5].map(i => `moss_rustle_${i}.mp3`),
  step_soil: [0, 1, 2, 3, 4, 5].map(i => `step_soil_${i}.mp3`),
  step_leaf: [0, 1, 2, 3].map(i => `step_leaf_${i}.mp3`),
  step_wood: [0, 1, 2, 3].map(i => `step_wood_${i}.mp3`),
  contact_moss: [0, 1, 2, 3].map(i => `contact_moss_${i}.mp3`),
  contact_soil: [0, 1, 2, 3].map(i => `contact_soil_${i}.mp3`),
  drop_moss: [0, 1, 2, 3].map(i => `drop_moss_${i}.mp3`),
  drop_well: [0, 1, 2, 3].map(i => `drop_well_${i}.mp3`),
  cricket: [0, 1, 2].map(i => `cricket_${i}.mp3`),
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const makeCurve = (fadeIn, n = 32) => {
  const arr = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    arr[i] = fadeIn ? Math.sin(u * Math.PI * 0.5) : Math.cos(u * Math.PI * 0.5);
  }
  return arr;
};
const FADE_IN = makeCurve(true);
const FADE_OUT = makeCurve(false);

function nearestOnLine(line, x, z) {
  let bestD = 1e9, bx = line[0][0], bz = line[0][1];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const px = ax + dx * t, pz = az + dz * t;
    const d = (x - px) ** 2 + (z - pz) ** 2;
    if (d < bestD) { bestD = d; bx = px; bz = pz; }
  }
  return [bx, G.height(bx, bz), bz, Math.sqrt(bestD)];
}

function posXYZ(p) {
  if (!p) return [0, 0, 0];
  if (Array.isArray(p)) return [p[0] || 0, p[1] || 0, p[2] || 0];
  return [p.x || 0, p.y || 0, p.z || 0];
}

// MP3 패딩을 건너뛰고 두 보이스를 등전력 교차 페이드로 겹쳐 이음매 없는 무한 루프 구성
class CrossfadeLoop {
  constructor(ac, buffer, dest, initialOffset = 0, xfade = 3.5) {
    this.ac = ac;
    this.buffer = buffer;
    this.gain = ac.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(dest);
    this.padStart = 0.05;
    this.usable = Math.max(2, buffer.duration - 0.12);
    this.xfade = Math.min(xfade, this.usable * 0.25);
    this.nextAt = ac.currentTime + 0.05;
    this.firstOffset = initialOffset % Math.max(1, this.usable - this.xfade);
    this.started = false;
    this.active = [];
  }

  tick() {
    const now = this.ac.currentTime;
    while (this.nextAt < now + 1.5) {
      const src = this.ac.createBufferSource();
      src.buffer = this.buffer;
      const g = this.ac.createGain();
      src.connect(g).connect(this.gain);

      const offset = this.started ? this.padStart : this.padStart + this.firstOffset;
      const dur = this.started ? this.usable : Math.max(this.xfade * 1.5, this.usable - this.firstOffset);
      const t0 = Math.max(now + 0.01, this.nextAt);
      const fade = Math.min(this.xfade, dur * 0.4);

      if (this.started) {
        g.gain.setValueAtTime(0, t0);
        g.gain.setValueCurveAtTime(FADE_IN, t0, fade);
      } else {
        g.gain.setValueAtTime(1, t0);
      }
      g.gain.setValueCurveAtTime(FADE_OUT, t0 + dur - fade, fade);
      src.start(t0, offset, dur + 0.02);
      src.onended = () => {
        src.disconnect(); g.disconnect();
        const i = this.active.indexOf(src);
        if (i >= 0) this.active.splice(i, 1);
      };
      this.active.push(src);
      this.nextAt = t0 + dur - fade;
      this.started = true;
    }
  }

  setTarget(v, dt, speed = 2.0) {
    const cur = this.gain.gain.value;
    const next = cur + (v - cur) * (1 - Math.exp(-speed * dt));
    this.gain.gain.setValueAtTime(next, this.ac.currentTime);
  }
}

export async function create(ctx = {}) {
  const rand = G.rng(424242);
  const state = { rain: 0, hour: 12, wind: 0.35, season: 'spring' };

  let ac = null, master = null, busAmb = null, busSfx = null, stepLP = null, brookPanner = null, pourPanner = null;
  let started = false, loaded = false, loading = false;
  let volume = 0.85, muted = false, fadeScale = 1;
  let rainSmooth = 0, drizzleGlow = 0, windSmooth = 0.35, wasRain = false;
  let nextBird = 12 + rand() * 18, lastBird = -1;
  let nextGust = 3 + rand() * 4;
  let nextCricket = 2 + rand() * 4;
  let lastStepAt = -1, lastDropAt = -1, lastRustleAt = -1;

  const buffers = {};
  const loops = {};
  const fwd = new THREE.Vector3(0, 0, -1);
  const focus = new THREE.Vector3(0, 0, 2);
  const listenerPos = new THREE.Vector3(0, 2, 6);

  function applyMaster(ramp = 0.08) {
    if (!master || !ac) return;
    const target = muted ? 0 : volume * volume * fadeScale; // 청감 보정(제곱 곡선)
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setTargetAtTime(target, ac.currentTime, ramp);
  }

  function makePanner(x, y, z, refDist = 3.5, maxDist = 40, rolloff = 1.15) {
    const p = ac.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = refDist;
    p.maxDistance = maxDist;
    p.rolloffFactor = rolloff;
    p.positionX.value = x;
    p.positionY.value = y;
    p.positionZ.value = z;
    return p;
  }

  async function loadAll() {
    if (loading || loaded || !ac) return;
    loading = true;
    const entries = Object.entries(MANIFEST);
    await Promise.all(entries.map(async ([key, files]) => {
      const decoded = [];
      for (const file of files) {
        try {
          const res = await fetch(BASE + file);
          if (!res.ok) continue;
          const ab = await res.arrayBuffer();
          decoded.push(await ac.decodeAudioData(ab));
        } catch (_) { /* 일부 실패 시 무시하고 진행 */ }
      }
      if (decoded.length) buffers[key] = decoded;
    }));

    if (buffers.shower?.[0]) loops.shower = new CrossfadeLoop(ac, buffers.shower[0], busAmb, rand() * 50, 3.5);
    if (buffers.drizzle?.[0]) loops.drizzle = new CrossfadeLoop(ac, buffers.drizzle[0], busAmb, rand() * 40, 3.5);
    if (buffers.wind?.[0]) loops.wind = new CrossfadeLoop(ac, buffers.wind[0], busAmb, rand() * 30, 3.5);
    if (buffers.rill?.[0]) loops.rill = new CrossfadeLoop(ac, buffers.rill[0], brookPanner, rand() * 50, 3.5);
    if (buffers.rill?.[0]) loops.pour = new CrossfadeLoop(ac, buffers.rill[0], pourPanner, rand() * 50, 3.5); // 같은 녹음의 다른 대목을 물구멍 자리에서
    loaded = true;
  }

  function start() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC(LOW ? { sampleRate: 24000 } : {}); // 소리 원본이 24kHz라 폰에서는 그대로 풀어 메모리를 절반만 쓴다
      master = ac.createGain();
      master.gain.value = 0;
      master.connect(ac.destination);

      busAmb = ac.createGain();
      busAmb.gain.value = 1;
      busAmb.connect(master);

      busSfx = ac.createGain();
      busSfx.gain.value = 1;
      busSfx.connect(master);

      stepLP = ac.createBiquadFilter();
      stepLP.type = 'lowpass';
      stepLP.frequency.value = 3400;
      stepLP.connect(busSfx);

      brookPanner = makePanner(-6.5, -0.5, 2, 4.5, 36, 1.0);
      brookPanner.connect(busAmb);
      pourPanner = makePanner(-8.9, 0, -14.2, 2.2, 30, 1.6);
      pourPanner.connect(busAmb);
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    started = true;
    applyMaster(0.6);
    if (!loaded && !loading) loadAll();
  }

  function playSpatial(key, pos, gain, rate = 1, dest = busSfx, refDist = 3.0) {
    if (!ac || !started || !loaded || ac.state !== 'running') return;
    const list = buffers[key];
    if (!list || !list.length) return;
    const buf = list[Math.floor(rand() * list.length)];
    const [x, y, z] = posXYZ(pos);
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = clamp(rate, 0.5, 2.0);
    const g = ac.createGain();
    g.gain.value = clamp(gain, 0, 1);
    const pan = makePanner(x, y, z, refDist, 38, 1.2);
    src.connect(g).connect(pan).connect(dest);
    src.onended = () => { src.disconnect(); g.disconnect(); pan.disconnect(); };
    src.start();
  }

  function around(near, far) {
    const a = rand() * Math.PI * 2;
    const r = near + (far - near) * rand();
    return [Math.cos(a) * r, Math.sin(a) * r];
  }

  function updateListener() {
    const cam = ctx.camera;
    if (!cam || !ac) return;
    cam.getWorldDirection(fwd);
    // 카메라 시선과 땅이 만나는 초점 근처에 듣는 이를 배치 (접사 마이크 감각)
    const dist = fwd.y < -0.05 ? clamp((cam.position.y - 0.3) / -fwd.y, 4, 26) : 10;
    focus.copy(cam.position).addScaledVector(fwd, dist);
    focus.y = G.height(focus.x, focus.z) + 0.35;
    listenerPos.lerpVectors(cam.position, focus, 0.72);

    const L = ac.listener;
    const now = ac.currentTime;
    if (L.positionX) {
      L.positionX.setValueAtTime(listenerPos.x, now);
      L.positionY.setValueAtTime(listenerPos.y, now);
      L.positionZ.setValueAtTime(listenerPos.z, now);
      L.forwardX.setValueAtTime(fwd.x, now);
      L.forwardY.setValueAtTime(fwd.y, now);
      L.forwardZ.setValueAtTime(fwd.z, now);
      L.upX.setValueAtTime(cam.up.x, now);
      L.upY.setValueAtTime(cam.up.y, now);
      L.upZ.setValueAtTime(cam.up.z, now);
    } else if (L.setPosition) {
      L.setPosition(listenerPos.x, listenerPos.y, listenerPos.z);
      L.setOrientation(fwd.x, fwd.y, fwd.z, cam.up.x, cam.up.y, cam.up.z);
    }

    // 개울 위치: 물길(lines.brook)에서 초점과 가장 가까운 점
    const [bx, by, bz, bd] = nearestOnLine(G.lines.brook, focus.x, focus.z);
    if (brookPanner) {
      brookPanner.positionX.setValueAtTime(bx, now);
      brookPanner.positionY.setValueAtTime(by, now);
      brookPanner.positionZ.setValueAtTime(bz, now);
    }
    return bd;
  }

  function isWarmNight(hour, season) {
    const night = hour >= 20 || hour < 4.5;
    const s = String(season || '').toLowerCase();
    const warmSeason = s === 'summer' || s === 'autumn' || s === 'fall' || s === '여름' || s === '가을' || season === 1 || season === 2;
    return night && warmSeason;
  }

  function update(dt = 0.016, t = 0) {
    if (!ac || !started || !loaded || ac.state !== 'running') return;
    const stepDt = clamp(dt, 0.001, 0.1);
    const brookDist = updateListener() ?? 6;

    const rainT = clamp(state.rain ?? 0, 0, 1);
    const windT = clamp(state.wind ?? 0.35, 0, 1);
    const hour = ((state.hour ?? 12) % 24 + 24) % 24;
    const deepNight = hour >= 22 || hour < 4.5;
    const nightCalm = deepNight ? 0.65 : 1.0;

    const k = 1 - Math.exp(-2.0 * stepDt);
    rainSmooth += (rainT - rainSmooth) * k;
    windSmooth += (windT - windSmooth) * k;

    // 비가 그친 뒤 약 45초간 낙수(이슬비) 여운 유지
    if (rainT > 0.15) { wasRain = true; drizzleGlow = Math.max(drizzleGlow, rainT); }
    else if (wasRain && rainT < 0.05) wasRain = false;
    if (!wasRain) drizzleGlow = Math.max(0, drizzleGlow - stepDt / 45);
    const mist = Math.max(rainSmooth, drizzleGlow);

    const brookNear = 1 / (1 + brookDist * 0.16);
    if (loops.shower) {
      loops.shower.tick();
      loops.shower.setTarget(Math.min(0.24, 0.28 * Math.pow(rainSmooth, 1.35)), stepDt, 1.6);
    }
    if (loops.drizzle) {
      loops.drizzle.tick();
      loops.drizzle.setTarget(mist * 0.10 * nightCalm, stepDt, 0.9);
    }
    if (loops.rill) {
      loops.rill.tick();
      loops.rill.setTarget(0.05 + 0.14 * brookNear * nightCalm, stepDt, 1.8);
      loops.pour.tick();
      loops.pour.setTarget(0.3 * nightCalm, stepDt, 1.8);
    }
    if (loops.wind) {
      loops.wind.tick();
      loops.wind.setTarget((0.04 + 0.15 * windSmooth) * (1 - 0.55 * rainSmooth) * nightCalm, stepDt, 1.2);
    }

    // 바람에 흔들리는 잎 스침
    nextGust -= stepDt;
    if (nextGust <= 0) {
      nextGust = (1.8 + 4.0 * (1 - windSmooth)) + rand() * 2.5;
      if (windSmooth > 0.25 && rainSmooth < 0.45) {
        const [ox, oz] = around(1.8, 6.5);
        const px = focus.x + ox, pz = focus.z + oz;
        playSpatial('leaf_brush', [px, G.height(px, pz) + 0.5, pz], 0.075 * windSmooth * (1 - rainSmooth), 0.86 + rand() * 0.24);
      }
    }

    // 새소리: 5~18시, 비 없을 때만
    nextBird -= stepDt;
    if (nextBird <= 0) {
      nextBird = 24 + rand() * 38;
      if (hour >= 5 && hour <= 18 && rainSmooth < 0.22 && buffers.canopy?.length) {
        lastBird = (lastBird + 1 + Math.floor(rand() * (buffers.canopy.length - 1 || 1))) % buffers.canopy.length;
        const [ox, oz] = around(4, 10);
        const buf = buffers.canopy[lastBird];
        const src = ac.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = 0.88 + rand() * 0.16;
        const g = ac.createGain();
        g.gain.value = 0.075;
        const pan = makePanner(focus.x + ox, focus.y + 6.5 + rand() * 2.5, focus.z + oz, 5, 45, 0.9);
        src.connect(g).connect(pan).connect(busSfx);
        src.onended = () => { src.disconnect(); g.disconnect(); pan.disconnect(); };
        src.start();
      }
    }

    // 풀벌레: 여름·가을 밤에만 아주 작게
    nextCricket -= stepDt;
    if (nextCricket <= 0) {
      nextCricket = 3.5 + rand() * 7.5;
      if (isWarmNight(hour, state.season) && rainSmooth < 0.15) {
        const [ox, oz] = around(4.5, 11.5);
        const px = focus.x + ox, pz = focus.z + oz;
        playSpatial('cricket', [px, G.height(px, pz) + 0.25, pz], 0.038, 0.92 + rand() * 0.16, busSfx, 4.0);
      }
    }
  }

  function step(pos, surface = 'moss', vol = 0.5) {
    if (!ac || !started || !loaded) return;
    const now = ac.currentTime;
    if (now - lastStepAt < 0.045) return;
    lastStepAt = now;
    const s = String(surface || 'moss').toLowerCase();
    let key = 'moss_rustle', scale = 0.22, rate = 0.95 + rand() * 0.18;
    if (s === 'leaf' || s === 'litter') { key = 'step_leaf'; scale = 0.14; rate = 0.92 + rand() * 0.16; }
    else if (s === 'wood' || s === 'bridge') { key = 'step_wood'; scale = 0.15; rate = 0.94 + rand() * 0.14; }
    else if (s === 'soil' || s === 'path' || s === 'rock') { key = rand() < 0.65 ? 'step_soil' : 'contact_soil'; scale = 0.20; rate = 1.05 + rand() * 0.22; }
    else if (rand() < 0.35) { key = 'contact_moss'; scale = 0.18; }
    const wetDamp = 1 - 0.35 * rainSmooth;
    playSpatial(key, pos, clamp(vol, 0, 1) * scale * wetDamp, rate, stepLP, 2.2);
  }

  function drop(pos, size = 0.5) {
    if (!ac || !started || !loaded) return;
    const now = ac.currentTime;
    if (now - lastDropAt < 0.085) return;
    lastDropAt = now;
    const [x, , z] = posXYZ(pos);
    const sz = clamp(size ?? 0.5, 0.1, 1.2);
    const inWell = Math.hypot(x - G.WELL.x, z - G.WELL.z) < G.WELL.r + 0.85;
    const key = (inWell || sz >= 0.72) ? 'drop_well' : 'drop_moss';
    const rate = clamp(1.16 - 0.34 * sz + (rand() - 0.5) * 0.1, 0.75, 1.35);
    playSpatial(key, pos, (inWell ? 0.26 : 0.18) * (0.65 + 0.45 * sz), rate, busSfx, 2.8);
  }

  function rustle(pos, strength = 0.5) {
    if (!ac || !started || !loaded) return;
    const now = ac.currentTime;
    if (now - lastRustleAt < 0.13) return;
    lastRustleAt = now;
    const st = clamp(strength ?? 0.5, 0.05, 1);
    const key = st > 0.42 ? 'leaf_brush' : 'moss_rustle';
    playSpatial(key, pos, (st > 0.42 ? 0.20 : 0.24) * st, 0.88 + rand() * 0.24, busSfx, 2.8);
  }

  function setVolume(v) {
    volume = clamp(Number(v) || 0, 0, 1);
    if (volume > 0.005 && muted) muted = false;
    applyMaster(0.06);
  }

  function fade(k) {
    fadeScale = clamp(Number(k), 0, 1);
    applyMaster(0.12);
  }

  return {
    update,
    start,
    setVolume,
    fade,
    get muted() { return muted; },
    set muted(v) { muted = Boolean(v); applyMaster(0.06); },
    step,
    drop,
    rustle,
    state,
  };
}
