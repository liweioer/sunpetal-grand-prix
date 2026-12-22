// Sunpetal Grand Prix — game state, input, race flow and the main loop.
// Title -> countdown on the grid -> 3 laps vs 7 AI rivals -> results.

import { TRACK_LEN, START_IDX, pointAt, surfaceAt } from './track.js';
import { makeKarts, stepKart, aiInput, collideKarts, spinKart } from './karts.js';
import { makePickups, useItem, stepItems, ITEMS } from './items.js';
import { initAudio, engineSound, setMuted, isMuted, sfx } from './audio.js';
import {
  VIEW, prerenderTrack, drawKart, drawPickups, drawHud,
  drawTitle, drawCountdown, drawResults, drawConfetti,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const trackCanvas = prerenderTrack();
const LAPS_TOTAL = 3;

const state = {
  phase: 'title', // title | countdown | race | results
  karts: [], player: null, world: null,
  raceTime: 0, countT: 3.6, lastCount: 4,
  banner: '', bannerT: 0, paused: false,
  particles: [], confetti: [], bestLap: Infinity, lapStart: 0,
  lapsTotal: LAPS_TOTAL, shake: 0, goFlashT: 0,
};

const keys = new Set();
let camX = 0, camY = 0;

function resetRace() {
  state.karts = makeKarts();
  state.player = state.karts[0];
  state.world = makePickups();
  state.raceTime = 0;
  state.banner = ''; state.bannerT = 0;
  state.particles = []; state.confetti = [];
  state.bestLap = Infinity; state.lapStart = 0;
  state.paused = false;
  snapCamera();
}

function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  state.countT = 3.6;
  state.lastCount = 4;
  initAudio();
}

function snapCamera() {
  const p = state.player;
  camX = clampCam(p.x - VIEW.w / 2, 2600 - VIEW.w);
  camY = clampCam(p.y - VIEW.h / 2, 1900 - VIEW.h);
}
function clampCam(v, max) { return Math.max(0, Math.min(max, v)); }

function banner(text, dur = 2.2) {
  state.banner = text;
  state.bannerT = dur;
}

function spawnParticles(x, y, color, count, speed = 130, life = 0.6, size = 5) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.6 + Math.random() * 0.7), maxLife: life, color, size,
    });
  }
}

function onSpin(kart, cause) {
  if (!spinKart(kart)) return;
  spawnParticles(kart.x, kart.y, '#ffe066', 16, 170, 0.55, 5);
  if (kart.isPlayer) {
    state.shake = 0.35;
    if (cause === 'peel') sfx.banana(); else sfx.hit();
    banner(cause === 'peel' ? 'SLIPPED!' : 'SPUN OUT!', 1.4);
  }
}

function onItemEvent(name, kart) {
  if (name === 'itemBox') sfx.itemBox();
  else if (name === 'itemReady') { sfx.itemReady(); banner(ITEMS[kart.item].label + '!', 1.1); }
  else if (name === 'coin') { sfx.coin(); spawnParticles(kart.x, kart.y, '#ffd94d', 7, 90, 0.4, 4); }
  else if (name === 'boost') sfx.boost();
}

function playerInput() {
  const up = keys.has('ArrowUp') || keys.has('KeyW');
  const down = keys.has('ArrowDown') || keys.has('KeyS');
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  return {
    throttle: up ? 1 : down ? -1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space'),
  };
}

function tryUseItem() {
  if (state.phase !== 'race' || state.player.roulette > 0) return;
  const ev = useItem(state.player, state.world, state.karts);
  if (ev === 'boost') sfx.boost();
  else if (ev === 'star') { sfx.star(); banner('SUN STAR!', 1.2); }
  else if (ev === 'shell') sfx.shellFire();
  else if (ev === 'peel') sfx.banana();
}

// Unwrap centreline index into total progress; count laps at the line.
function updateProgress(kart) {
  const surf = surfaceAt(kart.x, kart.y, kart.idx);
  kart.idx = surf.idx;
  let delta = surf.idx - (kart.lastIdx ?? surf.idx);
  if (delta > TRACK_LEN / 2) delta -= TRACK_LEN;
  if (delta < -TRACK_LEN / 2) delta += TRACK_LEN;
  kart.lastIdx = surf.idx;
  const before = kart.progress;
  kart.progress += delta;
  const lapLine = START_IDX + (kart.lap) * TRACK_LEN;
  if (!kart.finished && before < lapLine && kart.progress >= lapLine) {
    kart.lap++;
    if (kart.isPlayer) {
      const lapTime = state.raceTime - state.lapStart;
      if (state.lapStart > 0 || kart.lap > 2) state.bestLap = Math.min(state.bestLap, lapTime);
      state.lapStart = state.raceTime;
      if (kart.lap === LAPS_TOTAL) { banner('FINAL LAP!', 2.4); sfx.lap(); }
      else if (kart.lap <= LAPS_TOTAL) { banner(`LAP ${kart.lap}`, 1.8); sfx.lap(); }
    }
    if (kart.lap > LAPS_TOTAL) finishKart(kart);
  }
}

function finishKart(kart) {
  kart.finished = true;
  kart.finishTime = state.raceTime;
  if (kart.isPlayer) {
    state.phase = 'results';
    sfx.fanfare();
    for (let i = 0; i < 130; i++) {
      state.confetti.push({
        x: Math.random() * VIEW.w, y: -30 - Math.random() * 320,
        w: 7 + Math.random() * 7, h: 10 + Math.random() * 8,
        rot: Math.random() * 6.28, spin: 1 + Math.random() * 3,
        fall: 90 + Math.random() * 130,
        color: ['#ffd94d', '#ff8fb2', '#74c0fc', '#51cf66', '#ff922b'][i % 5],
      });
    }
    // Project unfinished rivals so the table is complete.
    const rest = state.karts.filter((k) => !k.finished)
      .sort((a, b) => b.progress - a.progress);
    rest.forEach((k, i) => { k.projected = state.raceTime + 2.5 + i * 1.8; });
  }
}

function updatePlaces() {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((kart, i) => { kart.place = i + 1; });
}

function stepRace(dt) {
  state.raceTime += dt;
  const player = state.player;
  for (const kart of state.karts) {
    let input, rubber = 1;
    if (kart.isPlayer) {
      if (window.__autopilot && !kart.finished) {
        const ai = aiInput(kart, dt, kart.progress);
        input = ai;
        if (kart.item && kart.roulette <= 0) tryUseItem();
      } else {
        input = kart.finished ? { throttle: 0.6, steer: 0, drift: false } : playerInput();
      }
    } else {
      const ai = aiInput(kart, dt, player.progress);
      input = ai; rubber = ai.rubber;
      // AI spends items: boost on straights, peel when chased, shell when behind.
      if (kart.item && kart.roulette <= 0 && kart.aiItemT <= 0 && !kart.finished) {
        const ev = useItem(kart, state.world, state.karts);
        kart.aiItemT = 5 + Math.random() * 7;
        if (ev && Math.hypot(kart.x - player.x, kart.y - player.y) < 700) {
          if (ev === 'shell') sfx.shellFire();
        }
      }
    }
    const events = stepKart(kart, input, dt, rubber);
    for (const ev of events) {
      if (kart.isPlayer && ev.startsWith('driftBoost')) {
        sfx.driftBoost();
        banner(ev === 'driftBoost2' ? 'DRIFT BOOST MAX!' : 'DRIFT BOOST!', 0.9);
      }
    }
    if (kart.drifting) {
      const back = 24;
      spawnParticles(
        kart.x - Math.cos(kart.angle) * back, kart.y - Math.sin(kart.angle) * back,
        kart.driftCharge > 1.15 ? '#ff922b' : kart.driftCharge > 0.45 ? '#74c0fc' : '#e9ecef',
        2, 55, 0.42, 4.5,
      );
    }
    if (kart.offroad && Math.abs(kart.fwdSpeed || 0) > 120) {
      spawnParticles(kart.x, kart.y, '#8a6b45', 1, 70, 0.5, 5);
    }
    updateProgress(kart);
  }
  collideKarts(state.karts, (victim) => onSpin(victim, 'star'));
  stepItems(state.world, state.karts, dt, onSpin, onItemEvent);
  updatePlaces();
}

function stepCountdown(dt) {
  state.countT -= dt;
  const n = Math.ceil(state.countT);
  if (n !== state.lastCount && n >= 1 && n <= 3) {
    state.lastCount = n;
    sfx.countBeep();
  }
  if (state.countT <= 0) {
    state.phase = 'race';
    state.raceTime = 0;
    state.lapStart = 0;
    state.goFlashT = 0.9;
    sfx.goBeep();
    // Launch boost for holding accelerate as GO! flashes.
    if (playerInput().throttle > 0) {
      state.player.boostT = 0.8;
      banner('LAUNCH BOOST!', 1.3);
    } else {
      banner('GO!', 0.9);
    }
  }
}

function stepFx(dt) {
  if (state.bannerT > 0) state.bannerT -= dt;
  if (state.shake > 0) state.shake -= dt;
  if (state.goFlashT > 0) state.goFlashT -= dt;
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.exp(-2.4 * dt); p.vy *= Math.exp(-2.4 * dt);
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const piece of state.confetti) {
    piece.y += piece.fall * dt;
    piece.x += Math.sin(piece.y * 0.02 + piece.rot) * 34 * dt;
    if (piece.y > VIEW.h + 30) piece.y = -30;
  }
}

function draw(time) {
  const player = state.player;
  // Camera: lead the player a little in the facing direction.
  const leadX = Math.cos(player.angle) * 90, leadY = Math.sin(player.angle) * 70;
  const targetX = clampCam(player.x + leadX - VIEW.w / 2, 2600 - VIEW.w);
  const targetY = clampCam(player.y + leadY - VIEW.h / 2, 1900 - VIEW.h);
  camX += (targetX - camX) * 0.08;
  camY += (targetY - camY) * 0.08;
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * 14 * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * 14 * state.shake : 0;

  ctx.save();
  ctx.translate(-Math.round(camX + shakeX), -Math.round(camY + shakeY));
  ctx.drawImage(trackCanvas, 0, 0);
  drawPickups(ctx, state.world, time);
  const drawOrder = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of drawOrder) drawKart(ctx, kart, time);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.85;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (state.goFlashT > 0 && state.phase === 'race') {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.goFlashT * 1.6);
    ctx.textAlign = 'center';
    ctx.font = 'bold 150px Trebuchet MS';
    ctx.lineWidth = 20; ctx.strokeStyle = 'rgba(16,28,22,0.9)';
    ctx.strokeText('GO!', VIEW.w / 2, VIEW.h / 2 - 70);
    ctx.fillStyle = '#51cf66';
    ctx.fillText('GO!', VIEW.w / 2, VIEW.h / 2 - 70);
    ctx.restore();
  }

  drawHud(ctx, state, time);
  if (state.phase === 'title') drawTitle(ctx, state, time);
  if (state.phase === 'countdown') drawCountdown(ctx, state);
  if (state.phase === 'results') {
    drawResults(ctx, state, time);
    drawConfetti(ctx, state.confetti, time);
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(10,30,20,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px Trebuchet MS'; ctx.fillStyle = '#ffffff';
    ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2);
    ctx.font = 'bold 24px Trebuchet MS'; ctx.fillStyle = '#d3f9d8';
    ctx.fillText('P to resume · R to restart', VIEW.w / 2, VIEW.h / 2 + 48);
    ctx.textAlign = 'left';
  }
}

// Deterministic scenes for screenshots: #shot=grid|race|item|finish
function setupShot(name) {
  resetRace();
  const place = (kart, idx, lane, boost = 0) => {
    const p = pointAt(idx, lane);
    kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    kart.idx = Math.round(idx); kart.lastIdx = kart.idx;
    kart.progress = idx; kart.boostT = boost;
    kart.vx = Math.cos(p.angle) * 380; kart.vy = Math.sin(p.angle) * 380;
    kart.fwdSpeed = 380;
  };
  if (name === 'grid') {
    state.phase = 'countdown';
    state.countT = 2.4;
    state.karts.forEach((kart) => { kart.vx = 0; kart.vy = 0; kart.fwdSpeed = 0; });
  } else if (name === 'race') {
    state.phase = 'race'; state.raceTime = 47.3;
    const base = TRACK_LEN * 0.30;
    state.karts.forEach((kart, i) => {
      place(kart, base + (7 - i) * 11, [-52, 40, -18, 58, -58, 12, -38, 30][i], i === 0 ? 0.9 : 0);
      kart.lap = 2;
    });
    const p = state.player;
    p.drifting = true; p.driftCharge = 1.3; p.steerVis = 0.8; p.coins = 6; p.item = 'shell';
    banner('LAP 2', 9);
  } else if (name === 'item') {
    state.phase = 'race'; state.raceTime = 96.8;
    const base = TRACK_LEN * 0.74;
    state.karts.forEach((kart, i) => {
      place(kart, base + (7 - i) * 13, [44, -46, 8, -58, 56, -14, 34, -30][i]);
      kart.lap = 3;
    });
    const p = state.player;
    p.starT = 4; p.boostT = 0.8; p.coins = 9; p.item = 'triple';
    state.world.shells.push({
      x: p.x + Math.cos(p.angle) * 150, y: p.y + Math.sin(p.angle) * 150,
      vx: Math.cos(p.angle) * 560, vy: Math.sin(p.angle) * 560,
      owner: 0, targetId: 1, age: 0.4,
    });
    banner('FINAL LAP!', 9);
  } else if (name === 'finish') {
    state.phase = 'race'; state.raceTime = 148.6;
    state.karts.forEach((kart, i) => {
      place(kart, START_IDX + 26 - i * 12, [-40, 42, -8, 58, -58, 16, -30, 34][i], i === 0 ? 0.9 : 0);
      kart.lap = 3;
    });
    state.player.coins = 10;
    state.player.item = 'pepper';
    banner('FINISH!', 9);
    for (let i = 0; i < 90; i++) {
      state.confetti.push({
        x: Math.random() * VIEW.w, y: Math.random() * VIEW.h * 0.7,
        w: 7 + Math.random() * 7, h: 10 + Math.random() * 8,
        rot: Math.random() * 6.28, spin: 1 + Math.random() * 3,
        fall: 60, color: ['#ffd94d', '#ff8fb2', '#74c0fc', '#51cf66', '#ff922b'][i % 5],
      });
    }
  }
  updatePlaces();
  snapCamera();
  // Freeze the staged scene (particles/confetti still animate via stepFx).
  state.frozen = true;
}

resetRace();
const shotMatch = location.hash.match(/shot=(\w+)/);
if (shotMatch) setupShot(shotMatch[1]);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  if (!state.paused && !state.frozen) {
    if (state.phase === 'countdown') stepCountdown(dt);
    else if (state.phase === 'race' || state.phase === 'results') stepRace(dt);
  }
  stepFx(dt);
  draw(time);
  engineSound(
    Math.min(1, Math.abs(state.player.fwdSpeed || 0) / 590),
    state.phase === 'race' && !state.paused,
  );
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  initAudio();
  if (e.code === 'Enter') {
    if (state.phase === 'title' || state.phase === 'results') startCountdown();
    else tryUseItem();
  }
  if (e.code === 'KeyE') tryUseItem();
  if (e.code === 'KeyP' && (state.phase === 'race' || state.phase === 'countdown')) {
    state.paused = !state.paused;
  }
  if (e.code === 'KeyR') startCountdown();
  if (e.code === 'KeyM') setMuted(!isMuted());
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointerdown', () => {
  initAudio();
  if (state.phase === 'title' || state.phase === 'results') startCountdown();
  else tryUseItem();
});

// Exposed for headless verification of a full race simulation.
window.__kart = { state, startCountdown, stepRace, playerInput, keys };
