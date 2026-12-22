// Items that create comebacks: Turbo Pepper boost, Comet Shell that hunts
// the kart ahead, Slip Peel dropped behind, Sun Star invincibility.
// Plus item boxes, sun coins and boost pads placed by track.js.

import { ITEM_ROWS, BOOST_PADS, COIN_ARCS, TRACK_LEN, pointAt } from './track.js';

export const ITEMS = {
  pepper: { label: 'TURBO PEPPER', icon: '🌶', color: '#e63b2e' },
  shell:  { label: 'COMET SHELL',  icon: '☄', color: '#2e7de6' },
  peel:   { label: 'SLIP PEEL',    icon: '🍌', color: '#f5c518' },
  star:   { label: 'SUN STAR',     icon: '★', color: '#ffb400' },
  triple: { label: 'TRIPLE PEPPER', icon: '🌶🌶', color: '#c2255c' },
};

// Weighted by position: leaders get defence, trailers get comebacks.
export function rollItem(place, total) {
  const back = total <= 1 ? 0 : (place - 1) / (total - 1); // 0 leader, 1 last
  const table = [
    ['peel', 0.34 - back * 0.22],
    ['pepper', 0.30],
    ['shell', 0.20 + back * 0.10],
    ['star', 0.04 + back * 0.22],
    ['triple', 0.02 + back * 0.16],
  ];
  let sum = 0; for (const [, w] of table) sum += w;
  let r = Math.random() * sum;
  for (const [name, w] of table) { r -= w; if (r <= 0) return name; }
  return 'pepper';
}

export function makePickups() {
  const boxes = [];
  for (const row of ITEM_ROWS) {
    for (const lane of row.lanes) {
      const p = pointAt(row.at * TRACK_LEN, lane);
      boxes.push({ x: p.x, y: p.y, active: true, respawnT: 0, phase: Math.random() * 6.28 });
    }
  }
  const coins = [];
  for (const arc of COIN_ARCS) {
    for (let i = 0; i < arc.count; i++) {
      const p = pointAt(arc.at * TRACK_LEN + i * 9, arc.lane);
      coins.push({ x: p.x, y: p.y, active: true, respawnT: 0, phase: i * 0.7 });
    }
  }
  const pads = BOOST_PADS.map((pad) => {
    const p = pointAt(pad.at * TRACK_LEN, pad.lane);
    return { x: p.x, y: p.y, angle: p.angle, coolT: 0 };
  });
  return { boxes, coins, pads, shells: [], peels: [] };
}

// Fire/drop/activate the kart's held item. Returns a short event name.
export function useItem(kart, world, karts) {
  if (!kart.item || kart.spinT > 0) return null;
  const item = kart.item;
  kart.item = null;
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  if (item === 'pepper') { kart.boostT = Math.max(kart.boostT, 1.15); return 'boost'; }
  if (item === 'triple') { kart.boostT = Math.max(kart.boostT, 2.6); return 'boost'; }
  if (item === 'star') { kart.starT = 6; kart.boostT = Math.max(kart.boostT, 1.2); return 'star'; }
  if (item === 'peel') {
    world.peels.push({ x: kart.x - fx * 40, y: kart.y - fy * 40, owner: kart.id, age: 0 });
    return 'peel';
  }
  if (item === 'shell') {
    // Hunt the nearest kart ahead in the standings.
    let target = null, bestGap = Infinity;
    for (const other of karts) {
      if (other === kart || other.finished) continue;
      const gap = other.progress - kart.progress;
      if (gap > 4 && gap < bestGap) { bestGap = gap; target = other; }
    }
    world.shells.push({
      x: kart.x + fx * 42, y: kart.y + fy * 42,
      vx: fx * 560 + kart.vx * 0.4, vy: fy * 560 + kart.vy * 0.4,
      owner: kart.id, targetId: target ? target.id : -1, age: 0,
    });
    return 'shell';
  }
  return null;
}

// Advance shells/peels/pickups; call onSpin(kart, cause) for hits,
// onEvent(name, kart) for player-facing feedback.
export function stepItems(world, karts, dt, onSpin, onEvent) {
  for (const box of world.boxes) {
    if (!box.active) { box.respawnT -= dt; if (box.respawnT <= 0) box.active = true; }
  }
  for (const coin of world.coins) {
    if (!coin.active) { coin.respawnT -= dt; if (coin.respawnT <= 0) coin.active = true; }
  }
  for (const pad of world.pads) if (pad.coolT > 0) pad.coolT -= dt;

  for (const kart of karts) {
    if (kart.finished) continue;
    if (kart.roulette > 0) {
      kart.roulette -= dt;
      if (kart.roulette <= 0 && kart.isPlayer) onEvent('itemReady', kart);
    }
    for (const box of world.boxes) {
      if (!box.active || kart.item || kart.roulette > 0) continue;
      if (Math.hypot(box.x - kart.x, box.y - kart.y) < 40) {
        box.active = false; box.respawnT = 6;
        kart.item = rollItem(kart.place, karts.length);
        kart.roulette = kart.isPlayer ? 0.85 : 0.4;
        if (kart.isPlayer) onEvent('itemBox', kart);
      }
    }
    for (const coin of world.coins) {
      if (!coin.active) continue;
      if (Math.hypot(coin.x - kart.x, coin.y - kart.y) < 34) {
        coin.active = false; coin.respawnT = 14;
        if (kart.coins < 10) kart.coins++;
        if (kart.isPlayer) onEvent('coin', kart);
      }
    }
    for (const pad of world.pads) {
      if (Math.hypot(pad.x - kart.x, pad.y - kart.y) < 52 && kart.spinT <= 0) {
        if (kart.boostT < 0.55) { kart.boostT = 0.85; if (kart.isPlayer) onEvent('boost', kart); }
      }
    }
    for (let i = world.peels.length - 1; i >= 0; i--) {
      const peel = world.peels[i];
      if (peel.age > 0.6 && Math.hypot(peel.x - kart.x, peel.y - kart.y) < 32) {
        if (kart.starT > 0) { world.peels.splice(i, 1); continue; }
        world.peels.splice(i, 1);
        onSpin(kart, 'peel');
      }
    }
  }
  for (const peel of world.peels) peel.age += dt;
  world.peels = world.peels.filter((p) => p.age < 45);

  for (let i = world.shells.length - 1; i >= 0; i--) {
    const sh = world.shells[i];
    sh.age += dt;
    const target = karts[sh.targetId];
    if (target && !target.finished) {
      const want = Math.atan2(target.y - sh.y, target.x - sh.x);
      const cur = Math.atan2(sh.vy, sh.vx);
      let diff = want - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
      const speed = Math.min(640, Math.hypot(sh.vx, sh.vy) + 260 * dt);
      sh.vx = Math.cos(cur + turn) * speed;
      sh.vy = Math.sin(cur + turn) * speed;
    }
    sh.x += sh.vx * dt; sh.y += sh.vy * dt;
    let dead = sh.age > 9;
    for (const kart of karts) {
      if (kart.id === sh.owner && sh.age < 0.5) continue;
      if (Math.hypot(kart.x - sh.x, kart.y - sh.y) < 36) {
        if (kart.starT <= 0) onSpin(kart, 'shell');
        dead = true;
        break;
      }
    }
    if (dead) world.shells.splice(i, 1);
  }
}
