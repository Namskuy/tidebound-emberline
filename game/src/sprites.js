// Tidebound Emberline — every unit is a drawn character, not an icon: cloak,
// head, hair or horns, and a weapon silhouette you can name at a glance.
// Terrain is textured tile by tile (pines, waves, ruins, glowing cracks).
import { tileHash } from './config.js';

function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
}
function line(ctx, x1, y1, x2, y2, color, w) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke();
}

export function drawTerrainTile(ctx, ch, px, py, size, x, y, scorched, warn, time) {
  const h = tileHash(x, y);
  const base = scorched ? '#4a1e12' : { '.': '#3f7a3a', T: '#2e6330', '^': '#8a7a4a', '~': '#1d5f8a', '=': '#7a5a34', '#': '#4c4a55', R: '#6e6a58' }[ch];
  ctx.fillStyle = base; ctx.fillRect(px, py, size, size);
  ctx.fillStyle = scorched ? 'rgba(255,110,40,0.16)' : `rgba(255,255,255,${0.03 + h * 0.05})`;
  ctx.fillRect(px, py, size, size / 2);
  ctx.strokeStyle = 'rgba(10,20,16,0.45)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, size - 1, size - 1);

  if (ch === '.' || ch === 'T') { // grass tufts
    ctx.strokeStyle = scorched ? '#7a3a1e' : '#57a047'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const gx = px + 8 + tileHash(x, y, i) * (size - 16), gy = py + 14 + tileHash(y, x, i) * (size - 20);
      line(ctx, gx, gy, gx - 3, gy - 7, ctx.strokeStyle, 2);
      line(ctx, gx, gy, gx + 3, gy - 8, ctx.strokeStyle, 2);
    }
  }
  if (ch === 'T') drawPineCluster(ctx, px, py, size, scorched);
  if (ch === '^') drawHighGround(ctx, px, py, size, scorched);
  if (ch === '~') drawRiver(ctx, px, py, size, x, y, time);
  if (ch === '=') drawBridge(ctx, px, py, size);
  if (ch === '#') drawRuinedWall(ctx, px, py, size, x, y);
  if (ch === 'R') drawRuinStones(ctx, px, py, size, x, y);
  if (scorched) drawScorchedCracks(ctx, px, py, size, x, y, time);
  if (warn) {
    ctx.fillStyle = 'rgba(255,140,40,0.20)'; ctx.fillRect(px, py, size, size);
    ctx.strokeStyle = 'rgba(255,170,60,0.9)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
    ctx.strokeRect(px + 3, py + 3, size - 6, size - 6); ctx.setLineDash([]);
  }
}

function drawPineCluster(ctx, px, py, size, scorched) {
  const trees = [[0.30, 0.62, 1], [0.68, 0.55, 1.2], [0.5, 0.78, 0.85]];
  for (const [fx, fy, s] of trees) {
    const cx = px + fx * size, base = py + fy * size, hgt = 34 * s;
    line(ctx, cx, base, cx, base - 8 * s, '#4a2f18', 4);
    const greens = scorched ? ['#5e2c14', '#74381a', '#8a451f'] : ['#1e5226', '#276b31', '#33853e'];
    for (let i = 0; i < 3; i++) {
      const w = (22 - i * 5) * s, ty = base - 6 * s - i * 9 * s;
      poly(ctx, [[cx - w / 2, ty], [cx + w / 2, ty], [cx, ty - hgt / 2.4]], greens[i]);
    }
  }
}

function drawHighGround(ctx, px, py, size, scorched) {
  poly(ctx, [[px + 6, py + size - 8], [px + size / 2, py + 10], [px + size - 6, py + size - 8]], scorched ? '#6e3a1e' : '#a08a54');
  poly(ctx, [[px + size / 2, py + 10], [px + size - 6, py + size - 8], [px + size / 2, py + size - 8]], scorched ? '#59301a' : '#877144');
  poly(ctx, [[px + size / 2 - 9, py + 24], [px + size / 2, py + 10], [px + size / 2 + 9, py + 24], [px + size / 2, py + 30]], '#f2ead8');
  circle(ctx, px + size - 13, py + 13, 5, '#ffd23c');
}

function drawRiver(ctx, px, py, size, x, y, time) {
  ctx.strokeStyle = 'rgba(160,225,255,0.75)'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const wy = py + 14 + i * 18, off = Math.sin(time / 500 + x + i * 2) * 4;
    ctx.beginPath();
    for (let s = 0; s <= 4; s++) {
      const wx = px + 6 + s * ((size - 12) / 4);
      const yy = wy + Math.sin(s * 1.7 + i + y) * 3 + off * 0.3;
      s ? ctx.lineTo(wx, yy) : ctx.moveTo(wx, yy);
    }
    ctx.stroke();
  }
}

function drawBridge(ctx, px, py, size) {
  ctx.fillStyle = '#1d5f8a'; ctx.fillRect(px, py, 7, size); ctx.fillRect(px + size - 7, py, 7, size);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#8a683c' : '#77572f';
    ctx.fillRect(px + 7, py + 3 + i * 12, size - 14, 10);
  }
  line(ctx, px + 9, py + 2, px + 9, py + size - 2, '#543d20', 3);
  line(ctx, px + size - 9, py + 2, px + size - 9, py + size - 2, '#543d20', 3);
}

function drawRuinedWall(ctx, px, py, size, x, y) {
  ctx.fillStyle = '#5c5a68'; ctx.fillRect(px + 4, py + 8, size - 8, size - 16);
  ctx.fillStyle = '#6e6c7c'; ctx.fillRect(px + 4, py + 8, size - 8, 10);
  ctx.strokeStyle = 'rgba(20,20,28,0.6)'; ctx.lineWidth = 2;
  for (let r = 0; r < 3; r++) {
    line(ctx, px + 4, py + 24 + r * 14, px + size - 4, py + 24 + r * 14, 'rgba(20,20,28,0.6)', 2);
    const off = (r % 2) * 14 + tileHash(x, y, r) * 6;
    line(ctx, px + 18 + off, py + 10 + r * 14, px + 18 + off, py + 24 + r * 14, 'rgba(20,20,28,0.6)', 2);
  }
  poly(ctx, [[px + 4, py + 8], [px + 22, py + 8], [px + 12, py + 20]], '#4c4a55');
}

function drawRuinStones(ctx, px, py, size, x, y) {
  for (let i = 0; i < 4; i++) {
    const sx = px + 10 + tileHash(x, y, i + 9) * (size - 26), sy = py + 16 + tileHash(y, x, i + 9) * (size - 30);
    const w = 12 + tileHash(x, y, i + 20) * 12;
    ctx.fillStyle = i % 2 ? '#7d7862' : '#8f8970';
    ctx.fillRect(sx, sy, w, w * 0.62);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(sx, sy, w, 3);
  }
}

function drawScorchedCracks(ctx, px, py, size, x, y, time) {
  const glow = 0.65 + Math.sin(time / 280 + x * 2 + y) * 0.35;
  ctx.strokeStyle = `rgba(255,${Math.floor(120 + glow * 80)},30,${0.55 + glow * 0.4})`;
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    let cx = px + 10 + tileHash(x, y, i + 40) * (size - 20), cy = py + 8;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    for (let s = 0; s < 4; s++) { cx += (tileHash(x + s, y, i) - 0.5) * 22; cy += size / 4.4; ctx.lineTo(cx, cy); }
    ctx.stroke();
  }
  circle(ctx, px + 14 + tileHash(x, y, 77) * (size - 28), py + 14 + tileHash(y, x, 77) * (size - 28), 3, `rgba(255,190,70,${glow})`);
}

// --- characters -------------------------------------------------------------
export function drawCharacter(ctx, unit, cx, cy, scale = 1, time = 0, flash = 0) {
  const bob = Math.sin(time / 420 + unit.uid * 1.7) * 1.6 * scale;
  const big = unit.cls === 'boss' ? 1.45 : unit.cls === 'brute' ? 1.22 : 1;
  const s = scale * big, f = unit.facing || 1;
  ctx.save();
  ctx.translate(cx, cy + bob);
  // shadow + team ring
  ctx.beginPath(); ctx.ellipse(0, 24 * scale, 17 * s, 6 * scale, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 24 * scale, 19 * s, 7 * scale, 0, 0, Math.PI * 2);
  ctx.strokeStyle = unit.kind === 'hero' ? '#7df0a0' : '#ff6a5a'; ctx.lineWidth = 2.5 * scale; ctx.stroke();
  if (flash > 0) { ctx.globalAlpha = 0.85; }
  // cloak body
  poly(ctx, [[-13 * s, 22 * s], [-9 * s, -6 * s], [0, -13 * s], [9 * s, -6 * s], [13 * s, 22 * s]], flash > 0 ? '#ffffff' : unit.cloak);
  poly(ctx, [[-13 * s, 22 * s], [0, -13 * s], [0, 22 * s]], 'rgba(255,255,255,0.10)');
  // chest emblem in class colour
  poly(ctx, [[0, -8 * s], [6 * s, 2 * s], [0, 12 * s], [-6 * s, 2 * s]], flash > 0 ? '#fff' : unit.color);
  // belt
  ctx.fillStyle = '#2c1c10'; ctx.fillRect(-10 * s, 12 * s, 20 * s, 4 * s);
  circle(ctx, 0, 14 * s, 3 * s, '#ffd23c');
  // head
  circle(ctx, 0, -19 * s, 9 * s, flash > 0 ? '#ffffff' : (unit.kind === 'hero' ? '#f0c8a0' : '#c8a888'));
  drawHeadgear(ctx, unit, s, flash);
  // eyes
  circle(ctx, -3.2 * s + f * 1.5 * s, -19 * s, 1.4 * s, '#1c1410');
  circle(ctx, 3.2 * s + f * 1.5 * s, -19 * s, 1.4 * s, '#1c1410');
  drawWeapon(ctx, unit, s, f, flash);
  ctx.restore();
}

function drawHeadgear(ctx, unit, s, flash) {
  const hair = flash > 0 ? '#fff' : unit.hair;
  if (unit.kind === 'foe') { // horns for every Ashen foe, crown for the boss
    poly(ctx, [[-8 * s, -24 * s], [-15 * s, -34 * s], [-4 * s, -27 * s]], flash > 0 ? '#fff' : '#e8dcc0');
    poly(ctx, [[8 * s, -24 * s], [15 * s, -34 * s], [4 * s, -27 * s]], flash > 0 ? '#fff' : '#e8dcc0');
    if (unit.cls === 'boss') {
      poly(ctx, [[-9 * s, -26 * s], [-9 * s, -36 * s], [-4 * s, -29 * s], [0, -39 * s], [4 * s, -29 * s], [9 * s, -36 * s], [9 * s, -26 * s]], '#ffd23c');
      circle(ctx, 0, -30 * s, 3 * s, '#ff3c2e');
    } else if (unit.cls === 'cultist') {
      poly(ctx, [[-10 * s, -16 * s], [0, -34 * s], [10 * s, -16 * s], [6 * s, -24 * s], [-6 * s, -24 * s]], unit.cloak);
    }
    return;
  }
  if (unit.cls === 'doru') { // helmet with plume
    ctx.beginPath(); ctx.arc(0, -20 * s, 10 * s, Math.PI, 0); ctx.fillStyle = '#c8ccd4'; ctx.fill();
    poly(ctx, [[-2 * s, -30 * s], [8 * s, -36 * s], [3 * s, -27 * s]], '#ffd23c');
  } else if (unit.cls === 'sari') { // tall pointed hat
    poly(ctx, [[-11 * s, -24 * s], [3 * s, -46 * s], [11 * s, -24 * s]], unit.cloak);
    circle(ctx, 3 * s, -46 * s, 3.4 * s, '#ff9a3c');
    ctx.fillStyle = unit.color; ctx.fillRect(-11 * s, -26 * s, 22 * s, 4 * s);
  } else if (unit.cls === 'ivo') { // hood
    poly(ctx, [[-10 * s, -14 * s], [0, -32 * s], [10 * s, -14 * s], [7 * s, -23 * s], [-7 * s, -23 * s]], unit.cloak);
  } else { // hair sweep
    ctx.beginPath(); ctx.arc(0, -21 * s, 9.4 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fillStyle = hair; ctx.fill();
    poly(ctx, [[-9 * s, -22 * s], [-12 * s, -6 * s], [-6 * s, -12 * s]], hair);
    if (unit.cls === 'lena') poly(ctx, [[7 * s, -26 * s], [16 * s, -12 * s], [9 * s, -14 * s]], hair);
  }
}

function drawWeapon(ctx, unit, s, f, flash) {
  const steel = flash > 0 ? '#fff' : '#dfe6ee', wood = flash > 0 ? '#fff' : '#7a5230';
  ctx.save(); ctx.scale(f, 1);
  switch (unit.weapon) {
    case 'sword': case 'greatsword': {
      const len = unit.weapon === 'greatsword' ? 40 : 30;
      line(ctx, 11 * s, 2 * s, 11 * s + len * 0.62 * s, 2 * s - len * 0.78 * s, steel, 4.5 * s);
      line(ctx, 8 * s, 6 * s, 15 * s, -2 * s, '#ffd23c', 3.5 * s);
      poly(ctx, [[-16 * s, -8 * s], [-6 * s, -8 * s], [-7 * s, 10 * s], [-11 * s, 16 * s], [-15 * s, 10 * s]], unit.color);
      break;
    }
    case 'bow': {
      ctx.beginPath(); ctx.arc(14 * s, -4 * s, 17 * s, -1.25, 1.25);
      ctx.strokeStyle = wood; ctx.lineWidth = 3.5 * s; ctx.stroke();
      line(ctx, 19.5 * s, -19 * s, 19.5 * s, 11 * s, '#e8e2d0', 1.6 * s);
      line(ctx, 4 * s, -4 * s, 24 * s, -4 * s, steel, 2.4 * s);
      poly(ctx, [[24 * s, -7 * s], [30 * s, -4 * s], [24 * s, -1 * s]], steel);
      break;
    }
    case 'staff': {
      line(ctx, 13 * s, 18 * s, 16 * s, -26 * s, wood, 4 * s);
      circle(ctx, 16.5 * s, -30 * s, 6.5 * s, unit.color);
      circle(ctx, 14.5 * s, -32 * s, 2.4 * s, '#ffffff');
      break;
    }
    case 'shield': {
      poly(ctx, [[8 * s, -14 * s], [24 * s, -14 * s], [24 * s, 8 * s], [16 * s, 20 * s], [8 * s, 8 * s]], '#c8ccd4');
      poly(ctx, [[11 * s, -11 * s], [21 * s, -11 * s], [21 * s, 7 * s], [16 * s, 15 * s], [11 * s, 7 * s]], unit.color);
      circle(ctx, 16 * s, -1 * s, 4 * s, '#ffd23c');
      line(ctx, -11 * s, 4 * s, -20 * s, -12 * s, steel, 4 * s);
      break;
    }
    case 'daggers': {
      line(ctx, 11 * s, 4 * s, 24 * s, -8 * s, steel, 3.6 * s);
      line(ctx, -11 * s, 4 * s, -22 * s, -6 * s, steel, 3.6 * s);
      break;
    }
    case 'axe': {
      line(ctx, 12 * s, 12 * s, 20 * s, -18 * s, wood, 4 * s);
      poly(ctx, [[20 * s, -20 * s], [32 * s, -14 * s], [30 * s, -2 * s], [20 * s, -6 * s]], steel);
      break;
    }
    case 'maul': {
      line(ctx, 12 * s, 14 * s, 22 * s, -16 * s, wood, 5 * s);
      ctx.fillStyle = '#8a8f9a'; ctx.fillRect(14 * s, -26 * s, 17 * s, 13 * s);
      ctx.fillStyle = unit.color; ctx.fillRect(14 * s, -26 * s, 17 * s, 4 * s);
      break;
    }
  }
  ctx.restore();
}

export function drawFlame(ctx, x, y, s, time, seed = 0) {
  const flick = Math.sin(time / 130 + seed * 7) * 0.18;
  poly(ctx, [[x - 8 * s, y], [x - 3 * s, y - 16 * s], [x + flick * 10 * s, y - 30 * s], [x + 4 * s, y - 15 * s], [x + 8 * s, y]], '#ff6a2e');
  poly(ctx, [[x - 4.5 * s, y], [x, y - 20 * s], [x + 4.5 * s, y]], '#ffb03c');
  poly(ctx, [[x - 2 * s, y], [x + flick * 4 * s, y - 11 * s], [x + 2 * s, y]], '#ffe89a');
}
