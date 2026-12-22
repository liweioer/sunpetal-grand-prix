// Rendering: the circuit is pre-rendered once to an offscreen canvas
// (grass, curbs, asphalt, shortcut, start gantry, grandstand), then each
// frame draws the camera window, pickups, karts, particles and HUD.

import { WORLD, CENTER, TRACK_LEN, ROAD_HALF, START_IDX, SHORTCUT, DECOR, pointAt } from './track.js';
import { ITEMS } from './items.js';

export const VIEW = { w: 1152, h: 810 };

function strokePath(ctx, pts, width, style, close = true) {
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x ?? p[0], p.y ?? p[1]) : ctx.lineTo(p.x ?? p[0], p.y ?? p[1])));
  if (close) ctx.closePath();
  ctx.lineWidth = width; ctx.strokeStyle = style;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.stroke();
}

export function prerenderTrack() {
  const c = document.createElement('canvas');
  c.width = WORLD.w; c.height = WORLD.h;
  const ctx = c.getContext('2d');

  // Mowed grass stripes.
  ctx.fillStyle = '#6fbf57'; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.fillStyle = 'rgba(255,255,255,0.055)';
  for (let x = 0; x < WORLD.w; x += 260) ctx.fillRect(x, 0, 130, WORLD.h);
  for (const f of DECOR.flowers) {
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, 3.2, 0, 6.29); ctx.fill();
  }

  // Shortcut dirt first, under the road edges.
  const sc = SHORTCUT.map(([x, y]) => ({ x, y }));
  strokePath(ctx, sc, 104, '#a9805a', false);
  strokePath(ctx, sc, 88, '#c49a68', false);
  ctx.save();
  ctx.setLineDash([16, 22]);
  strokePath(ctx, sc, 5, 'rgba(120,84,50,0.55)', false);
  ctx.restore();

  // Curbs: alternating red/white blocks along both edges.
  for (let i = 0; i < TRACK_LEN; i += 6) {
    const p = CENTER[i], q = CENTER[(i + 6) % TRACK_LEN];
    for (const side of [-1, 1]) {
      const nx = Math.cos(p.angle + Math.PI / 2) * side, ny = Math.sin(p.angle + Math.PI / 2) * side;
      const mx = Math.cos(q.angle + Math.PI / 2) * side, my = Math.sin(q.angle + Math.PI / 2) * side;
      ctx.fillStyle = (i / 6) % 2 === 0 ? '#e63b2e' : '#f8f9fa';
      ctx.beginPath();
      ctx.moveTo(p.x + nx * (ROAD_HALF - 2), p.y + ny * (ROAD_HALF - 2));
      ctx.lineTo(q.x + mx * (ROAD_HALF - 2), q.y + my * (ROAD_HALF - 2));
      ctx.lineTo(q.x + mx * (ROAD_HALF + 15), q.y + my * (ROAD_HALF + 15));
      ctx.lineTo(p.x + nx * (ROAD_HALF + 15), p.y + ny * (ROAD_HALF + 15));
      ctx.closePath(); ctx.fill();
    }
  }

  // Asphalt with a soft centre wear band and dashed racing line.
  strokePath(ctx, CENTER, ROAD_HALF * 2, '#454b54');
  strokePath(ctx, CENTER, ROAD_HALF * 2 - 26, '#4d545f');
  ctx.save();
  ctx.setLineDash([34, 40]);
  strokePath(ctx, CENTER, 5, 'rgba(255,255,255,0.5)');
  ctx.restore();

  // Start/finish checker band + painted grid slots.
  const sp = pointAt(START_IDX, 0);
  ctx.save();
  ctx.translate(sp.x, sp.y); ctx.rotate(sp.angle);
  for (let r = 0; r < 4; r++) for (let col = 0; col < 12; col++) {
    ctx.fillStyle = (r + col) % 2 ? '#212529' : '#f8f9fa';
    ctx.fillRect(-14 + r * 7, -ROAD_HALF + col * (ROAD_HALF * 2 / 12), 7, ROAD_HALF * 2 / 12);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 4;
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2), col = slot % 2;
    const p = pointAt(START_IDX - 10 - row * 13, col === 0 ? -44 : 44);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.strokeRect(-30, -24, 60, 48);
    ctx.restore();
  }

  // Grandstand + banners by the start straight.
  const gx = 760, gy = 1740;
  ctx.fillStyle = '#868e96'; ctx.fillRect(gx - 260, gy, 520, 96);
  ctx.fillStyle = '#e63b2e'; ctx.fillRect(gx - 260, gy - 16, 520, 18);
  const crowd = ['#ffd94d', '#ff8fb2', '#74c0fc', '#b2f2bb', '#ffffff', '#ffa8a8'];
  for (let i = 0; i < 340; i++) {
    ctx.fillStyle = crowd[i % crowd.length];
    ctx.beginPath();
    ctx.arc(gx - 245 + (i * 37) % 490, gy + 14 + (i * 23) % 72, 5, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#212529';
  ctx.font = 'bold 30px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('SUNPETAL GRAND PRIX', gx, gy - 30);

  // Trees last, with soft shadows.
  for (const t of DECOR.trees) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(t.x + 8, t.y + 10, t.r, t.r * 0.8, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = t.hue > 0.82 ? '#e8a13a' : (t.hue > 0.5 ? '#2f9e44' : '#27853a');
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.arc(t.x - t.r * 0.32, t.y - t.r * 0.32, t.r * 0.55, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7a5230';
    ctx.beginPath(); ctx.arc(t.x, t.y, 4.5, 0, 6.29); ctx.fill();
  }
  return c;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// One kart, top-down: shadow, wheels, body, driver, spoiler, exhaust flames.
export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(4, 7, 30, 21, kart.angle, 0, 6.29); ctx.fill();
  ctx.rotate(kart.angle);

  if (kart.boostT > 0 || kart.starT > 0) {
    const flick = 16 + Math.sin(time * 42 + kart.id) * 7;
    for (const oy of [-9, 9]) {
      const grad = ctx.createLinearGradient(-26, oy, -26 - flick - 22, oy);
      grad.addColorStop(0, kart.starT > 0 ? '#ffe066' : '#74c0fc');
      grad.addColorStop(0.5, kart.starT > 0 ? '#ff922b' : '#ff922b');
      grad.addColorStop(1, 'rgba(255,80,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-25, oy - 6); ctx.lineTo(-25 - flick - 24, oy); ctx.lineTo(-25, oy + 6);
      ctx.closePath(); ctx.fill();
    }
  }

  // Wheels (front pair steers).
  ctx.fillStyle = '#212529';
  for (const [wx, wy, front] of [[17, -19, 1], [17, 19, 1], [-17, -20, 0], [-17, 20, 0]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (front) ctx.rotate(kart.steerVis * 0.42);
    roundRect(ctx, -9, -5.5, 18, 11, 4); ctx.fill();
    ctx.fillStyle = '#adb5bd';
    ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#212529';
    ctx.restore();
  }

  // Body: nose, side pods, seat, rear wing.
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.moveTo(30, 0); ctx.quadraticCurveTo(28, -13, 12, -15);
  ctx.lineTo(-14, -17); ctx.quadraticCurveTo(-26, -16, -26, -6);
  ctx.lineTo(-26, 6); ctx.quadraticCurveTo(-26, 16, -14, 17);
  ctx.lineTo(12, 15); ctx.quadraticCurveTo(28, 13, 30, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(14, -5, 13, 5, -0.25, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#343a40';
  roundRect(ctx, -30, -21, 9, 42, 3); ctx.fill();           // rear wing
  ctx.fillStyle = kart.body;
  roundRect(ctx, -31, -21, 4, 42, 2); ctx.fill();
  ctx.fillStyle = '#212529';
  roundRect(ctx, -13, -11, 20, 22, 6); ctx.fill();           // seat

  // Driver: suit, arms to the wheel, helmet with visor stripe.
  ctx.fillStyle = kart.suit;
  ctx.beginPath(); ctx.ellipse(-2, 0, 11, 10, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = kart.suit; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(13, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2, 8); ctx.lineTo(13, 6); ctx.stroke();
  ctx.strokeStyle = '#212529'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(15, 0, 6.5, 0, 6.29); ctx.stroke();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-3, 0, 9.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath(); ctx.arc(-3, 0, 9.5, -0.62, 0.62); ctx.lineTo(-3, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.arc(-6, -3.5, 3.2, 0, 6.29); ctx.fill();

  if (kart.starT > 0) {
    ctx.strokeStyle = `rgba(255,209,0,${0.65 + Math.sin(time * 10) * 0.3})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 37, 0, 6.29); ctx.stroke();
  }
  ctx.restore();

  if (kart.isPlayer) {
    // Floating marker so the player is unmistakable in a pack.
    const bob = Math.sin(time * 5) * 3;
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(kart.x - 11, kart.y - 52 + bob);
    ctx.lineTo(kart.x + 11, kart.y - 52 + bob);
    ctx.lineTo(kart.x, kart.y - 38 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

export function drawPickups(ctx, world, time) {
  for (const pad of world.pads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(255,146,43,0.9)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const ox = -26 + i * 24, pulse = 0.75 + 0.25 * Math.sin(time * 7 - i);
      ctx.globalAlpha = pulse;
      ctx.moveTo(ox, -30); ctx.lineTo(ox + 20, 0); ctx.lineTo(ox, 30);
      ctx.lineTo(ox + 9, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }
  for (const coin of world.coins) {
    if (!coin.active) continue;
    const squash = Math.abs(Math.sin(time * 3.4 + coin.phase)) * 0.75 + 0.25;
    ctx.save(); ctx.translate(coin.x, coin.y + Math.sin(time * 2.6 + coin.phase) * 2.5);
    ctx.scale(squash, 1);
    ctx.fillStyle = '#ffd94d'; ctx.strokeStyle = '#e8a13a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8a13a'; ctx.font = 'bold 15px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText('☀', 0, 5.5);
    ctx.restore();
  }
  for (const box of world.boxes) {
    if (!box.active) continue;
    const bobY = Math.sin(time * 3 + box.phase) * 4;
    ctx.save(); ctx.translate(box.x, box.y + bobY);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, 22 - bobY, 17, 6, 0, 0, 6.29); ctx.fill();
    const grad = ctx.createLinearGradient(-18, -18, 18, 18);
    grad.addColorStop(0, '#74c0fc'); grad.addColorStop(0.55, '#b197fc'); grad.addColorStop(1, '#ff8fb2');
    ctx.fillStyle = grad; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.5;
    roundRect(ctx, -18, -18, 36, 36, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText('?', 0, 9);
    ctx.restore();
  }
  for (const peel of world.peels) {
    ctx.save(); ctx.translate(peel.x, peel.y);
    ctx.font = '30px serif'; ctx.textAlign = 'center';
    ctx.fillText('🍌', 0, 10);
    ctx.restore();
  }
  for (const sh of world.shells) {
    ctx.save(); ctx.translate(sh.x, sh.y); ctx.rotate(Math.atan2(sh.vy, sh.vx));
    ctx.fillStyle = '#2e7de6';
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 12, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#a5d8ff';
    ctx.beginPath(); ctx.ellipse(4, -3, 9, 5, -0.3, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(-30, 0); ctx.lineTo(-14, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(16,28,22,${alpha})`;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.6; ctx.stroke();
}

function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][n] || 'th'); }

export function formatTime(sec) {
  if (!isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// HUD: lap counter, position, item slot, coins, speed, minimap, standings.
export function drawHud(ctx, state, time) {
  const { player, karts, lapsTotal } = state;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

  panel(ctx, 18, 16, 252, 96);
  ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 21px Trebuchet MS';
  ctx.fillText('LAP', 36, 48);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 52px Trebuchet MS';
  ctx.fillText(`${Math.min(player.lap, lapsTotal)}/${lapsTotal}`, 96, 62);
  ctx.font = 'bold 19px Trebuchet MS'; ctx.fillStyle = '#cfe8d8';
  ctx.fillText(formatTime(state.raceTime), 36, 94);
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(`☀ ${player.coins}`, 150, 94);

  panel(ctx, VIEW.w - 196, 16, 178, 96);
  ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 21px Trebuchet MS';
  ctx.fillText('POS', VIEW.w - 178, 48);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 52px Trebuchet MS';
  ctx.fillText(ordinal(player.place), VIEW.w - 118, 62);
  ctx.font = 'bold 18px Trebuchet MS'; ctx.fillStyle = '#cfe8d8';
  ctx.fillText(`of ${karts.length} karts`, VIEW.w - 178, 94);

  // Item slot with roulette spin.
  panel(ctx, 18, VIEW.h - 128, 112, 112, 0.72);
  ctx.strokeStyle = player.item ? ITEMS[player.item].color : 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 4; roundRect(ctx, 24, VIEW.h - 122, 100, 100, 12); ctx.stroke();
  ctx.textAlign = 'center';
  if (player.roulette > 0) {
    const icons = Object.values(ITEMS);
    const icon = icons[Math.floor(time * 14) % icons.length].icon;
    ctx.font = '54px serif'; ctx.fillText(icon, 74, VIEW.h - 48);
  } else if (player.item) {
    ctx.fillStyle = ITEMS[player.item].color;
    ctx.beginPath(); ctx.arc(74, VIEW.h - 74, 34, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(74, VIEW.h - 74, 29, 0, 6.29); ctx.fill();
    ctx.font = '46px serif';
    ctx.fillText(ITEMS[player.item].icon, 74, VIEW.h - 58);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px Trebuchet MS';
    ctx.fillText(ITEMS[player.item].label, 74, VIEW.h - 30);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = 'bold 40px Trebuchet MS';
    ctx.fillText('?', 74, VIEW.h - 52);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = 'bold 13px Trebuchet MS';
  ctx.fillText('E / CLICK', 74, VIEW.h - 6);
  ctx.textAlign = 'left';

  // Speed bar + drift charge.
  const speed01 = Math.min(1, Math.abs(player.fwdSpeed || 0) / 590);
  panel(ctx, VIEW.w - 252, VIEW.h - 74, 234, 58);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, VIEW.w - 236, VIEW.h - 52, 202, 14, 7); ctx.fill();
  ctx.fillStyle = player.boostT > 0 ? '#ff922b' : '#51cf66';
  roundRect(ctx, VIEW.w - 236, VIEW.h - 52, 202 * speed01, 14, 7); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px Trebuchet MS';
  ctx.fillText(`${Math.round(Math.abs(player.fwdSpeed || 0) * 0.32)} km/h`, VIEW.w - 236, VIEW.h - 24);
  if (player.drifting) {
    ctx.fillStyle = player.driftCharge > 1.15 ? '#ff922b' : '#74c0fc';
    ctx.textAlign = 'right';
    ctx.fillText(player.driftCharge > 1.15 ? 'DRIFT MAX!' : 'DRIFTING…', VIEW.w - 34, VIEW.h - 24);
    ctx.textAlign = 'left';
  }

  drawMinimap(ctx, state);
  drawStandings(ctx, state);

  if (state.banner && state.bannerT > 0) {
    const a = Math.min(1, state.bannerT);
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
    ctx.font = 'bold 64px Trebuchet MS';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(16,28,22,0.85)';
    ctx.strokeText(state.banner, VIEW.w / 2, 168);
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(state.banner, VIEW.w / 2, 168);
    ctx.restore(); ctx.textAlign = 'left';
  }
}

function drawMinimap(ctx, state) {
  const w = 252, h = 186, x = VIEW.w - w - 18, y = 126;
  panel(ctx, x, y, w, h, 0.55);
  const sx = (w - 24) / WORLD.w, sy = (h - 24) / WORLD.h;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  CENTER.forEach((p, i) => {
    const px = x + 12 + p.x * sx, py = y + 12 + p.y * sy;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = 'rgba(230,59,46,0.9)'; ctx.lineWidth = 3;
  const sp = pointAt(START_IDX, 0);
  ctx.beginPath();
  ctx.moveTo(x + 12 + sp.x * sx - 6, y + 12 + sp.y * sy);
  ctx.lineTo(x + 12 + sp.x * sx + 6, y + 12 + sp.y * sy);
  ctx.stroke();
  for (const kart of state.karts) {
    ctx.fillStyle = kart.body;
    ctx.strokeStyle = kart.isPlayer ? '#ffd94d' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.4;
    ctx.beginPath();
    ctx.arc(x + 12 + kart.x * sx, y + 12 + kart.y * sy, kart.isPlayer ? 7 : 5.5, 0, 6.29);
    ctx.fill(); ctx.stroke();
  }
}

function drawStandings(ctx, state) {
  const sorted = [...state.karts].sort((a, b) => a.place - b.place);
  panel(ctx, 18, 126, 168, 30 + sorted.length * 27, 0.5);
  ctx.font = 'bold 17px Trebuchet MS';
  sorted.forEach((kart, i) => {
    const y = 156 + i * 27;
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(42, y - 6, 8, 0, 6.29); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd94d' : '#ffffff';
    ctx.fillText(`${kart.place}. ${kart.name}`, 58, y);
    if (kart.finished) { ctx.fillStyle = '#b2f2bb'; ctx.fillText('🏁', 140, y); }
  });
}

export function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(10,30,20,0.42)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px Trebuchet MS';
  ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(16,28,22,0.9)';
  ctx.strokeText('SUNPETAL', VIEW.w / 2, 176);
  ctx.fillStyle = '#ffd94d'; ctx.fillText('SUNPETAL', VIEW.w / 2, 176);
  ctx.font = 'bold 58px Trebuchet MS';
  ctx.strokeText('GRAND PRIX', VIEW.w / 2, 244);
  ctx.fillStyle = '#ffffff'; ctx.fillText('GRAND PRIX', VIEW.w / 2, 244);
  ctx.font = 'bold 24px Trebuchet MS'; ctx.fillStyle = '#d3f9d8';
  ctx.fillText('8 karts · 3 laps · items, drift boosts and one sneaky shortcut', VIEW.w / 2, 292);

  panel(ctx, VIEW.w / 2 - 330, 330, 660, 196, 0.78);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 23px Trebuchet MS';
  const lines = [
    '↑ / W  accelerate      ↓ / S  brake & reverse',
    '← → / A D  steer      SHIFT / SPACE  drift (release for boost)',
    'E / ENTER / CLICK  use item      P pause · R restart · M mute',
    'Grab ? boxes and ☀ coins. Grass is slow — the dirt cut is not.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, 378 + i * 40));

  const pulse = 0.72 + Math.sin(time * 4.4) * 0.28;
  ctx.save(); ctx.globalAlpha = pulse;
  ctx.font = 'bold 36px Trebuchet MS'; ctx.fillStyle = '#ffd94d';
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', VIEW.w / 2, 604);
  ctx.restore();
  ctx.textAlign = 'left';
}

export function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countT);
  ctx.textAlign = 'center';
  ctx.font = 'bold 170px Trebuchet MS';
  ctx.lineWidth = 22; ctx.strokeStyle = 'rgba(16,28,22,0.9)';
  const label = state.countT > 0 ? String(Math.min(3, n)) : 'GO!';
  ctx.strokeText(label, VIEW.w / 2, VIEW.h / 2 - 60);
  ctx.fillStyle = state.countT > 0 ? '#ffffff' : '#51cf66';
  ctx.fillText(label, VIEW.w / 2, VIEW.h / 2 - 60);
  ctx.font = 'bold 26px Trebuchet MS'; ctx.fillStyle = '#ffd94d';
  ctx.fillText('Hold ↑ as GO! flashes for a launch boost', VIEW.w / 2, VIEW.h / 2 + 6);
  ctx.textAlign = 'left';
}

export function drawResults(ctx, state, time) {
  ctx.fillStyle = 'rgba(10,30,20,0.5)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 320, 92, 640, 560, 0.88);
  ctx.textAlign = 'center';
  ctx.font = 'bold 56px Trebuchet MS'; ctx.fillStyle = '#ffd94d';
  ctx.fillText(state.player.place === 1 ? '🏆 YOU WIN!' : `FINISHED ${ordinal(state.player.place)}`, VIEW.w / 2, 172);
  ctx.font = 'bold 23px Trebuchet MS'; ctx.fillStyle = '#d3f9d8';
  ctx.fillText(`Your time ${formatTime(state.player.finishTime)} · best lap ${formatTime(state.bestLap)}`, VIEW.w / 2, 212);
  const sorted = [...state.karts].sort((a, b) => a.place - b.place);
  ctx.textAlign = 'left'; ctx.font = 'bold 27px Trebuchet MS';
  sorted.forEach((kart, i) => {
    const y = 272 + i * 44;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,217,77,0.18)';
      roundRect(ctx, VIEW.w / 2 - 290, y - 32, 580, 40, 10); ctx.fill();
    }
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(VIEW.w / 2 - 252, y - 9, 13, 0, 6.29); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd94d' : '#ffffff';
    ctx.fillText(`${kart.place}.  ${kart.name}`, VIEW.w / 2 - 224, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cfe8d8';
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : 'racing…', VIEW.w / 2 + 272, y);
    ctx.textAlign = 'left';
  });
  const pulse = 0.72 + Math.sin(time * 4.4) * 0.28;
  ctx.save(); ctx.globalAlpha = pulse; ctx.textAlign = 'center';
  ctx.font = 'bold 30px Trebuchet MS'; ctx.fillStyle = '#ffd94d';
  ctx.fillText('PRESS ENTER TO RACE AGAIN', VIEW.w / 2, 626);
  ctx.restore(); ctx.textAlign = 'left';
}

export function drawConfetti(ctx, pieces, time) {
  for (const p of pieces) {
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.rot + time * p.spin);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
}
