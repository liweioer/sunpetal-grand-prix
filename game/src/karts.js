// Karts: arcade physics with intentional drift, AI rivals that follow a
// racing line, rubber-banding kept gentle so comebacks come from items.

import { CENTER, TRACK_LEN, START_IDX, pointAt, surfaceAt } from './track.js';

export const RACERS = [
  { name: 'YOU',   body: '#e63b2e', suit: '#ffffff', helmet: '#ffd94d' },
  { name: 'MIO',   body: '#2e7de6', suit: '#dceeff', helmet: '#ffffff' },
  { name: 'PIP',   body: '#37b24d', suit: '#eaffea', helmet: '#ff8fb2' },
  { name: 'ZED',   body: '#845ef7', suit: '#f0eaff', helmet: '#ffd94d' },
  { name: 'NOVA',  body: '#f08c00', suit: '#fff3e0', helmet: '#2e7de6' },
  { name: 'KIKI',  body: '#e64980', suit: '#ffeef5', helmet: '#ffffff' },
  { name: 'OTTO',  body: '#0ca678', suit: '#e6fcf5', helmet: '#ffe066' },
  { name: 'RUE',   body: '#495057', suit: '#f1f3f5', helmet: '#ff8787' },
];

// Grid slots: two columns behind the start line, player starts 6th.
export function makeKarts() {
  return RACERS.map((r, i) => {
    const slot = i === 0 ? 5 : (i <= 5 ? i - 1 : i);
    const row = Math.floor(slot / 2), col = slot % 2;
    const p = pointAt(START_IDX - 10 - row * 13, col === 0 ? -44 : 44);
    return {
      ...r, id: i, isPlayer: i === 0,
      x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0,
      idx: START_IDX - 10 - row * 13, progress: START_IDX - 10 - row * 13,
      lap: 1, finished: false, finishTime: 0, place: slot + 1,
      coins: 0, item: null, roulette: 0,
      boostT: 0, starT: 0, spinT: 0, spinDir: 1,
      drifting: false, driftDir: 0, driftCharge: 0,
      steerVis: 0, wheelSpin: 0, offroad: false, onDirt: false,
      skill: i === 0 ? 1 : 0.885 + ((i * 37) % 10) * 0.0095, // 0.885..0.97
      laneBias: ((i * 53) % 90) - 45,
      aiItemT: 4 + i * 1.7, stuckT: 0,
    };
  });
}

const BASE_TOP = 438; // px/s on road

export function topSpeed(kart, rubber = 1) {
  return BASE_TOP * kart.skill * rubber * (1 + Math.min(kart.coins, 10) * 0.006);
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// input: {throttle -1..1, steer -1..1, drift bool}
// Returns events worth a sound/particle: 'driftBoost' tier, 'spinEnd'.
export function stepKart(kart, input, dt, rubber = 1) {
  const events = [];
  const surf = surfaceAt(kart.x, kart.y, kart.idx);
  kart.idx = surf.idx;
  kart.offroad = surf.kind === 'grass';
  kart.onDirt = surf.kind === 'dirt';

  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fwd = kart.vx * fx + kart.vy * fy;
  let lat = -kart.vx * fy + kart.vy * fx;
  const speed = Math.hypot(kart.vx, kart.vy);

  if (kart.spinT > 0) {
    kart.spinT -= dt;
    kart.angle += kart.spinDir * 9.5 * dt * Math.min(1, kart.spinT + 0.25);
    kart.vx *= Math.pow(0.12, dt); kart.vy *= Math.pow(0.12, dt);
    kart.drifting = false; kart.driftCharge = 0;
    kart.x += kart.vx * dt; kart.y += kart.vy * dt;
    if (kart.spinT <= 0) events.push('spinEnd');
    return events;
  }

  // Steering: sharper while drifting, scaled by speed so standstill can't spin.
  const steerAuthority = Math.min(1, Math.abs(fwd) / 130) * Math.sign(fwd || 1);
  let turnRate = 2.55 * steerAuthority;
  const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fwd > 215 && !kart.offroad;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = Math.sign(input.steer);
    kart.driftCharge = 0;
  }
  if (kart.drifting) {
    if (!input.drift || fwd < 150) {
      // Release: charged drift pays out as a boost.
      if (kart.driftCharge > 1.15) { kart.boostT = Math.max(kart.boostT, 0.85); events.push('driftBoost2'); }
      else if (kart.driftCharge > 0.45) { kart.boostT = Math.max(kart.boostT, 0.45); events.push('driftBoost1'); }
      kart.drifting = false; kart.driftCharge = 0;
    } else {
      kart.driftCharge += dt * (0.75 + Math.abs(input.steer) * 0.55);
      turnRate = 2.95 * steerAuthority;
      input = { ...input, steer: kart.driftDir * (0.62 + 0.38 * input.steer * kart.driftDir) };
    }
  }
  kart.angle += input.steer * turnRate * dt;
  kart.steerVis += (input.steer - kart.steerVis) * Math.min(1, dt * 10);

  // Engine, brake/reverse, boost and surface drag.
  const boosting = kart.boostT > 0 || kart.starT > 0;
  if (kart.boostT > 0) kart.boostT -= dt;
  if (kart.starT > 0) kart.starT -= dt;
  let top = topSpeed(kart, rubber);
  if (surf.kind === 'grass' && !boosting) top *= 0.42;
  if (surf.kind === 'dirt' && !boosting) top *= 0.86;
  if (boosting) top = Math.max(top, BASE_TOP * 1.34);
  const accel = boosting ? 560 : 335;
  if (input.throttle > 0) {
    fwd += accel * input.throttle * dt * Math.max(0, 1 - fwd / (top * 1.12));
    if (fwd > top && !boosting) fwd = Math.max(top, fwd - 260 * dt);
  } else if (input.throttle < 0) {
    fwd += (fwd > 12 ? -520 : -190) * dt;
    fwd = Math.max(fwd, -118);
  } else {
    fwd -= fwd * 0.55 * dt;
  }
  if (surf.kind === 'grass' && !boosting) fwd -= fwd * 1.15 * dt;

  // Grip: lateral velocity bleeds off; drifting keeps the slide alive.
  const grip = kart.drifting ? 2.1 : 9.5;
  lat *= Math.exp(-grip * dt);
  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fwd - nfy * lat;
  kart.vy = nfy * fwd + nfx * lat;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.wheelSpin += fwd * dt * 0.09;
  kart.speed = speed;
  kart.fwdSpeed = fwd;
  return events;
}

// AI: aim at a point ahead on the centreline, brake for curvature,
// wander lanes a little, use the shortcut sometimes, recover if stuck.
export function aiInput(kart, dt, playerProgress) {
  const look = 26 + Math.abs(kart.fwdSpeed || 0) * 0.075;
  const wobble = Math.sin(kart.progress * 0.012 + kart.id * 2.1) * 26;
  const target = pointAt(kart.idx + look, kart.laneBias * 0.55 + wobble);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = wrapAngle(want - kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.3));
  const curveAhead = Math.abs(CENTER[(kart.idx + 42) % TRACK_LEN].curve);
  let throttle = 1;
  if (curveAhead > 0.95 && (kart.fwdSpeed || 0) > 300) throttle = 0.25;
  else if (curveAhead > 0.62 && (kart.fwdSpeed || 0) > 360) throttle = 0.6;
  if (Math.abs(diff) > 1.15) throttle = -0.4; // turned around: reverse out
  const drift = Math.abs(diff) > 0.42 && (kart.fwdSpeed || 0) > 300 && curveAhead > 0.5;
  // Gentle rubber-banding around the player keeps the pack honest.
  const gap = (playerProgress - kart.progress) / TRACK_LEN; // in laps
  const rubber = Math.max(0.94, Math.min(1.055, 1 + gap * 0.16));
  kart.aiItemT -= dt;
  return { throttle, steer, drift, rubber };
}

// Kart-vs-kart: soft circle push; a star kart spins anyone it touches.
export function collideKarts(karts, onSpin) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0 || d > 46) continue;
      const push = (46 - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) {
        a.vx += ux * rel * 0.42; a.vy += uy * rel * 0.42;
        b.vx -= ux * rel * 0.42; b.vy -= uy * rel * 0.42;
      }
      if (a.starT > 0 && b.spinT <= 0 && b.starT <= 0) onSpin(b, a);
      else if (b.starT > 0 && a.spinT <= 0 && a.starT <= 0) onSpin(a, b);
    }
  }
}

export function spinKart(kart) {
  if (kart.starT > 0 || kart.spinT > 0) return false;
  kart.spinT = 1.15;
  kart.spinDir = kart.id % 2 ? 1 : -1;
  kart.coins = Math.max(0, kart.coins - 3);
  kart.drifting = false; kart.driftCharge = 0;
  return true;
}
