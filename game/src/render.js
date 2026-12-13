// Tidebound Emberline — rendering: a board you can read at a glance, big
// character sprites, turn-order portraits, a forecast panel that names every
// modifier, floating damage numbers, particles, shake and hit flashes.
import { BOARD_W, BOARD_H, TILE, BOARD_X, BOARD_Y, TERRAIN, STATUS, UPGRADES, HEROES } from './config.js';
import { currentUnit, forecastAttack, isScorched, living, reachableTiles, attackTiles, terrainAt, abilityTargets } from './state.js';
import { drawTerrainTile, drawCharacter, drawFlame } from './sprites.js';

export const W = 1280, H = 800;
export const PANEL_X = 692;
export const BUTTONS = [
  { id: 'end', label: 'End Turn  [Space]', x: 24, y: 664, w: 190, h: 46 },
  { id: 'ability', label: 'Ability  [A]', x: 226, y: 664, w: 170, h: 46 },
  { id: 'undo', label: 'Undo  [U]', x: 408, y: 664, w: 140, h: 46 },
  { id: 'help', label: 'Help  [H]', x: 560, y: 664, w: 130, h: 46 },
];
export function upgradeCardRect(i) { return { x: 150 + i * 340, y: 300, w: 300, h: 300 }; }
export const tileCenter = (x, y) => [BOARD_X + x * TILE + TILE / 2, BOARD_Y + y * TILE + TILE / 2];

function panel(ctx, x, y, w, h, fill = 'rgba(16,30,42,0.92)') {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(255,176,60,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#f2ead8', bold = false, align = 'left') {
  ctx.font = `${bold ? '700 ' : ''}${size}px system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, size, color, lineH = size + 5) {
  ctx.font = `${size}px system-ui, sans-serif`;
  const words = str.split(' '); let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { text(ctx, line, x, yy, size, color); yy += lineH; line = ''; }
    line += word + ' ';
  }
  if (line) text(ctx, line.trim(), x, yy, size, color);
  return yy;
}

export function drawGame(ctx, camp, view, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#12242f'); grad.addColorStop(0.6, '#0e1a24'); grad.addColorStop(1, '#1a120c');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (view.shake > 0) ctx.translate((Math.random() - 0.5) * view.shake, (Math.random() - 0.5) * view.shake);
  if (camp.phase === 'title') drawTitleScreen(ctx, camp, view, time);
  else if (camp.phase === 'upgrade') drawUpgradeScreen(ctx, camp, view, time);
  else if (camp.phase === 'victory') drawEndScreen(ctx, camp, true, time);
  else if (camp.phase === 'defeat') drawEndScreen(ctx, camp, false, time);
  else drawBattle(ctx, camp, view, time);
  ctx.restore();
  if (view.help) drawHelpOverlay(ctx);
  if (view.paused && camp.phase === 'battle') {
    ctx.fillStyle = 'rgba(6,12,18,0.72)'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', W / 2, 380, 64, '#ffd23c', true, 'center');
    text(ctx, 'Press P to resume', W / 2, 430, 22, '#f2ead8', false, 'center');
  }
}

function drawBattle(ctx, camp, view, time) {
  const b = camp.battle, active = currentUnit(b);
  drawTopBar(ctx, camp, time);
  drawTurnOrderStrip(ctx, camp, view, time);
  drawBoard(ctx, camp, view, time);
  drawSidePanel(ctx, camp, view, time);
  drawButtons(ctx, camp, view);
  drawHintBar(ctx, camp, view, time);
  drawParticlesAndFloaters(ctx, view);
  if (view.banner && time < view.banner.until) {
    ctx.fillStyle = 'rgba(10,18,26,0.82)';
    ctx.beginPath(); ctx.roundRect(180, 330, 920, 84, 16); ctx.fill();
    ctx.strokeStyle = '#ffb03c'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, view.banner.text, W / 2, 384, 36, '#ffd23c', true, 'center');
  }
  if (b.over) {
    ctx.fillStyle = 'rgba(8,14,20,0.66)'; ctx.fillRect(0, 120, W, 560);
    text(ctx, b.over === 'won' ? 'MISSION WON!' : 'THE PARTY HAS FALLEN', W / 2, 380, 58, b.over === 'won' ? '#7df0a0' : '#ff6a5a', true, 'center');
    text(ctx, b.over === 'won'
      ? (camp.missionIndex < 2 ? 'Press Enter to choose a party upgrade' : 'Press Enter for the campaign ending')
      : 'Press Enter to retry the campaign', W / 2, 432, 24, '#f2ead8', false, 'center');
    text(ctx, `Score ${camp.score} · Kills ${camp.kills} · Heroes standing ${living(b, 'hero').length}/5`, W / 2, 472, 21, '#ffd23c', true, 'center');
  }
  void active;
}

function drawTopBar(ctx, camp, time) {
  const b = camp.battle;
  text(ctx, 'TIDEBOUND EMBERLINE', 24, 38, 26, '#ffb03c', true);
  text(ctx, 'turn-based tactics · the Tide scorches a column each round', 24, 60, 13.5, '#b8c8d4');
  panel(ctx, 452, 10, 478, 54, 'rgba(60,26,12,0.92)');
  text(ctx, 'OBJECTIVE', 691, 30, 12, '#ffb03c', true, 'center');
  const obj = b.mission.objective;
  text(ctx, obj.length > 58 ? obj.slice(0, 58) + '…' : obj, 691, 54, 15.5, '#fff3da', true, 'center');
  text(ctx, `Mission ${camp.missionIndex + 1}/3 — ${b.mission.name}`, 1256, 34, 17.5, '#f2ead8', true, 'right');
  text(ctx, `Round ${b.round} · Tide ${Math.max(0, b.tideColumn + 1)}/10 · Score ${camp.score}`, 1256, 58, 15, '#ffd23c', false, 'right');
  drawFlame(ctx, 438, 58, 0.75, time, 1); drawFlame(ctx, 944, 58, 0.75, time, 2);
}

function drawTurnOrderStrip(ctx, camp, view, time) {
  const b = camp.battle, active = currentUnit(b);
  text(ctx, 'TURN ORDER', 24, 92, 13, '#ffb03c', true);
  const units = b.order.filter((u) => u.alive);
  units.slice(0, 14).forEach((u, i) => {
    const x = 118 + i * 80, y = 72;
    const isActive = u === active;
    panel(ctx, x, y, 74, 56, isActive ? 'rgba(90,52,14,0.97)' : 'rgba(16,30,42,0.9)');
    if (isActive) { ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, y, 74, 56, 12); ctx.stroke(); }
    drawCharacter(ctx, u, x + 19, y + 30, 0.5, time);
    const short = { 'Ember-Eye': 'Eye', 'Ash Raider': 'Raider', 'Tide Cultist': 'Cultist', 'Cinder Brute': 'Brute', 'The Emberlord': 'Lord' }[u.name] || u.name;
    text(ctx, short, x + 50, y + 24, 12, u.kind === 'hero' ? '#b8ffd0' : '#ffc0b8', true, 'center');
    ctx.fillStyle = '#26313c'; ctx.fillRect(x + 40, y + 32, 30, 7);
    ctx.fillStyle = u.hp / u.maxHp > 0.4 ? '#5ee06e' : '#ff5a4a';
    ctx.fillRect(x + 40, y + 32, 30 * Math.max(0, u.hp / u.maxHp), 7);
    text(ctx, `${u.hp}`, x + 55, y + 52, 11, '#f2ead8', true, 'center');
    if (u.acted) { ctx.fillStyle = 'rgba(8,14,20,0.55)'; ctx.fillRect(x, y, 74, 56); }
  });
}

function drawBoard(ctx, camp, view, time) {
  const b = camp.battle, active = currentUnit(b);
  // board frame
  ctx.fillStyle = '#08121a'; ctx.fillRect(BOARD_X - 8, BOARD_Y - 8, BOARD_W * TILE + 16, BOARD_H * TILE + 16);
  ctx.strokeStyle = '#ffb03c'; ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_X - 8, BOARD_Y - 8, BOARD_W * TILE + 16, BOARD_H * TILE + 16);

  const reach = active && active.kind === 'hero' && !active.moved && !active.acted && !b.over
    ? reachableTiles(b, active) : new Map();
  const atk = active && active.kind === 'hero' && !active.acted && !b.over
    ? new Set(attackTiles(b, active).map(([x, y]) => x + ',' + y)) : new Set();
  const abilityFoes = view.mode === 'ability' && active
    ? new Set(abilityTargets(camp, active).map((u) => u.uid)) : new Set();

  for (let y = 0; y < BOARD_H; y++) for (let x = 0; x < BOARD_W; x++) {
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    drawTerrainTile(ctx, b.grid[y][x], px, py, TILE, x, y, isScorched(b, x), x === b.tideColumn + 1, time);
    if (reach.has(x + ',' + y) && !(active.x === x && active.y === y)) {
      ctx.fillStyle = 'rgba(70,190,255,0.20)'; ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(160,230,255,0.85)'; ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      circleBadge(ctx, px + TILE / 2, py + TILE / 2, 4, 'rgba(190,240,255,0.95)');
    }
    if (atk.has(x + ',' + y)) {
      const foe = b.units.find((u) => u.alive && u.x === x && u.y === y && u.kind === 'foe');
      if (foe) {
        ctx.strokeStyle = abilityFoes.has(foe.uid) ? '#c86bff' : '#ff4a3c'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 27, 0, Math.PI * 2); ctx.stroke();
        text(ctx, '!', px + TILE - 13, py + 20, 22, '#ff6a5a', true, 'center');
      }
    }
    if (b.meteors.some((m) => m.x === x && m.y === y)) {
      ctx.fillStyle = `rgba(255,50,30,${0.3 + Math.sin(time / 160) * 0.14})`;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = '#ff3c2e'; ctx.lineWidth = 4; ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      text(ctx, 'METEOR', px + TILE / 2, py + TILE - 6, 12, '#ffffff', true, 'center');
    }
  }
  // tide front flames
  if (b.tideColumn >= 0) {
    const fx = BOARD_X + (b.tideColumn + 1) * TILE;
    for (let y = 0; y < BOARD_H; y++) drawFlame(ctx, fx, BOARD_Y + y * TILE + TILE - 4, 0.85, time, y);
  }
  // cursor + hover
  const [cx, cy] = view.cursor;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_X + cx * TILE + 2, BOARD_Y + cy * TILE + 2, TILE - 4, TILE - 4);
  if (active && active.kind === 'hero') {
    const [ax, ay] = tileCenter(active.x, active.y);
    ctx.strokeStyle = `rgba(255,210,60,${0.7 + Math.sin(time / 200) * 0.3})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(ax, ay + 8, 30, 0, Math.PI * 2); ctx.stroke();
    // bouncing turn arrow
    const ayy = ay - 52 + Math.sin(time / 240) * 5;
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath(); ctx.moveTo(ax - 11, ayy); ctx.lineTo(ax + 11, ayy); ctx.lineTo(ax, ayy + 16); ctx.closePath(); ctx.fill();
  }
  // units sorted by row so southern units overlap northern ones
  const sorted = b.units.filter((u) => u.alive).sort((a, c) => a.y - c.y);
  for (const u of sorted) {
    let [ux, uy] = tileCenter(u.x, u.y);
    const lunge = view.lunges.get(u.uid);
    if (lunge) { ux += lunge.dx; uy += lunge.dy; }
    drawCharacter(ctx, u, ux, uy - 4, 1, time, view.flashes.get(u.uid) || 0);
    drawUnitPlate(ctx, u, ux, uy);
  }
  drawProjectiles(ctx, view);
}

function drawUnitPlate(ctx, u, ux, uy) {
  const w = 52, x = ux - w / 2, y = uy + 26;
  ctx.fillStyle = 'rgba(8,14,20,0.85)'; ctx.fillRect(x - 2, y - 2, w + 4, 15);
  ctx.fillStyle = '#26313c'; ctx.fillRect(x, y, w, 8);
  ctx.fillStyle = u.kind === 'hero' ? '#5ee06e' : '#ff5a4a';
  if (u.hp / u.maxHp <= 0.3) ctx.fillStyle = '#ff2e2e';
  ctx.fillRect(x, y, w * Math.max(0, u.hp / u.maxHp), 8);
  if (u.shield > 0) { ctx.fillStyle = '#39c2d7'; ctx.fillRect(x, y - 4, Math.min(w, u.shield * 3), 3); }
  text(ctx, `${u.hp}`, ux, y + 8, 11, '#ffffff', true, 'center');
  // status pips
  const statuses = Object.keys(u.status).filter((k) => u.status[k] > 0);
  statuses.forEach((k, i) => {
    const sx = ux - (statuses.length - 1) * 11 + i * 22, sy = uy - 48;
    circleBadge(ctx, sx, sy, 10, STATUS[k].color);
    text(ctx, STATUS[k].icon, sx, sy + 4.5, 12, '#10161c', true, 'center');
  });
  if (u.cls === 'boss') text(ctx, u.bossPhase === 2 ? 'EMBERLORD · ENRAGED' : 'THE EMBERLORD', ux, uy - 62, 13, '#ff8a7a', true, 'center');
}
function circleBadge(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = '#10161c'; ctx.lineWidth = 2; ctx.stroke();
}

function drawSidePanel(ctx, camp, view, time) {
  const b = camp.battle, active = currentUnit(b);
  const x = PANEL_X, w = W - PANEL_X - 24;
  const focus = view.inspect || active;
  panel(ctx, x, 136, w, 196);
  if (focus) {
    drawCharacter(ctx, focus, x + 58, 208, focus.cls === 'boss' ? 0.9 : 1.25, time);
    text(ctx, `${focus.name}`, x + 112, 172, 27, focus.kind === 'hero' ? '#b8ffd0' : '#ffc0b8', true);
    text(ctx, `${focus.title} · Level ${focus.level}${focus.cls === 'boss' ? ' · Phase ' + focus.bossPhase : ''}`, x + 112, 196, 15, '#b8c8d4');
    text(ctx, `HP ${focus.hp}/${focus.maxHp}${focus.shield ? '  +' + focus.shield + ' shield' : ''}   Move ${focus.move}   Range ${focus.range}   Damage ${focus.dmg}`, x + 112, 222, 16.5, '#f2ead8', true);
    const t = terrainAt(b, focus.x, focus.y);
    text(ctx, `Standing on ${t.name}${isScorched(b, focus.x) ? ' · SCORCHED (burns, empowers)' : ''}`, x + 112, 246, 14.5, isScorched(b, focus.x) ? '#ffb03c' : '#b8c8d4');
    const statuses = Object.keys(focus.status).filter((k) => focus.status[k] > 0);
    text(ctx, statuses.length ? 'Status: ' + statuses.map((k) => `${STATUS[k].name} (${STATUS[k].desc})`).join(' · ') : 'Status: clear', x + 24, 274, 14.5, '#ffd23c');
    if (focus.ability) {
      const ready = focus.cd === 0;
      text(ctx, `Ability: ${focus.ability.name} — ${ready ? 'READY [A]' : 'cooldown ' + focus.cd}`, x + 24, 300, 17, ready ? '#c89aff' : '#8a97a5', true);
      wrap(ctx, focus.ability.desc, x + 24, 322, w - 48, 14, '#d8e2ea');
    } else {
      text(ctx, focus.cls === 'boss' ? 'Boss: enrages at half HP, summons raiders, calls meteors' :
        focus.cls === 'cultist' ? 'Ability: cinderfire blast + Burn' :
        focus.cls === 'brute' ? 'Ability: slam — damage + Stun' : 'Ashen Host — defeat them all', x + 24, 300, 15, '#ffc0b8', true);
    }
  }
  drawForecastPanel(ctx, camp, view, x, 344, w);
  panel(ctx, x, 516, w, 132);
  text(ctx, 'COMBAT LOG', x + 18, 540, 13, '#ffb03c', true);
  b.log.slice(-6).forEach((lineStr, i) => {
    const s = lineStr.length > 72 ? lineStr.slice(0, 72) + '…' : lineStr;
    text(ctx, s, x + 18, 564 + i * 15.5, 12.5, i === 5 ? '#fff3da' : '#aebfcc');
  });
}

function drawForecastPanel(ctx, camp, view, x, y, w) {
  const b = camp.battle, active = currentUnit(b);
  panel(ctx, x, y, w, 160, 'rgba(52,24,12,0.94)');
  text(ctx, 'ATTACK FORECAST', x + 18, y + 26, 13, '#ffb03c', true);
  const target = view.forecastTarget;
  if (active && target && target.alive && active.kind === 'hero') {
    const f = forecastAttack(camp, active, target);
    drawCharacter(ctx, active, x + 44, y + 78, 0.8, 0);
    text(ctx, 'VS', x + 92, y + 84, 18, '#ffd23c', true, 'center');
    drawCharacter(ctx, target, x + 140, y + 78, 0.8, 0);
    text(ctx, `${active.name} → ${target.name}`, x + 182, y + 58, 20, '#fff3da', true);
    text(ctx, `${f.dmg} damage · ${f.hit}% hit · ${f.crit}% crit${f.lethal ? ' · LETHAL!' : ''}`, x + 182, y + 84, 19, f.lethal ? '#7df0a0' : '#ffd23c', true);
    text(ctx, f.counter ? `Counter: ${target.name} strikes back for ${f.counter.dmg} (${f.counter.hit}%)` : 'No counterattack', x + 182, y + 108, 15, f.counter ? '#ff9a8a' : '#b8ffd0');
    wrap(ctx, f.notes.length ? f.notes.join(' · ') : 'clean hit, no modifiers', x + 18, y + 138, w - 36, 13.5, '#d8c8a8');
  } else if (active && active.kind === 'hero') {
    text(ctx, `${active.name}'s turn — blue tiles: move · red rings: attack`, x + 18, y + 62, 17.5, '#fff3da', true);
    wrap(ctx, 'Hover or cursor an enemy to preview damage, hit chance, flanking, cover, high ground, Tide bonus and the counterattack — before you commit. Undo [U] takes a move back.', x + 18, y + 90, w - 36, 14.5, '#d8e2ea', 20);
  } else if (active) {
    text(ctx, `${active.name} is acting…`, x + 18, y + 62, 18, '#ffc0b8', true);
    wrap(ctx, 'The Ashen Host scores every tile: damage, kills, cover, high ground, and fleeing the Tide. Watch the log.', x + 18, y + 90, w - 36, 14.5, '#d8e2ea', 20);
  }
  void b;
}

function drawButtons(ctx, camp, view) {
  const active = currentUnit(camp.battle);
  for (const btn of BUTTONS) {
    const isAbility = btn.id === 'ability';
    const ready = isAbility && active && active.kind === 'hero' && active.ability && active.cd === 0;
    panel(ctx, btn.x, btn.y, btn.w, btn.h, view.mode === 'ability' && isAbility ? 'rgba(91,42,134,0.97)' : ready ? 'rgba(52,30,80,0.97)' : 'rgba(16,30,42,0.94)');
    const label = isAbility && active && active.ability
      ? `${active.ability.name} [A]${active.cd ? ' (' + active.cd + ')' : ''}` : btn.label;
    text(ctx, label, btn.x + btn.w / 2, btn.y + 30, 16.5, ready || !isAbility ? '#fff3da' : '#8a97a5', true, 'center');
  }
  text(ctx, `Heroes ${living(camp.battle, 'hero').length}/5 · Foes ${living(camp.battle, 'foe').length} left`, 1256, 692, 17, '#ffd23c', true, 'right');
  if (camp.upgrades.length) {
    text(ctx, 'Upgrades: ' + camp.upgrades.map((id) => UPGRADES.find((u) => u.id === id).name).join(' · '), 1256, 716, 13.5, '#b8ffd0', false, 'right');
  }
}

function drawHintBar(ctx, camp, view, time) {
  const b = camp.battle, active = currentUnit(b);
  let hint = 'Mouse: click blue tile to move, click red-ringed enemy to attack.  Keys: arrows/WSD cursor · Enter select · A ability · Space end turn · U undo · Tab next · H help · P pause · M mute';
  if (camp.missionIndex === 0 && b.round === 1 && active && active.kind === 'hero') {
    hint = view.mode === 'ability'
      ? 'Ability mode: click a purple-ringed enemy (Esc to cancel).'
      : `First turn: ${active.name} is highlighted. Click a blue tile to move toward the bridge, then click a red-ringed enemy — the forecast shows damage and counter before you commit.`;
  } else if (view.mode === 'ability') hint = 'Ability mode: click a highlighted target (Esc to cancel).';
  text(ctx, hint, 24, 742, 14.5, '#c8d6e2');
  text(ctx, 'Ember Tide: one column scorches each round (dashed = next). Scorched ground burns 2 HP but attacks from it deal +2. Flank +2 · High ground +2 · Emberwood cover.', 24, 766, 14.5, '#ffb98a');
  void time;
}

function drawProjectiles(ctx, view) {
  for (const p of view.projectiles) {
    const t = p.t;
    const x = p.x + (p.tx - p.x) * t, y = p.y + (p.ty - p.y) * t - Math.sin(t * Math.PI) * 46;
    ctx.strokeStyle = p.color; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(x - (p.tx - p.x) * 0.06, y - (p.ty - p.y) * 0.06 + 4); ctx.lineTo(x, y); ctx.stroke();
    circleBadge(ctx, x, y, 4.5, '#ffffff');
  }
}

function drawParticlesAndFloaters(ctx, view) {
  for (const p of view.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    circleBadge(ctx, p.x, p.y, p.r, p.color);
  }
  ctx.globalAlpha = 1;
  for (const f of view.floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = `800 ${f.size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,12,16,0.9)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// --- other screens ------------------------------------------------------------
function drawTitleScreen(ctx, camp, view, time) {
  // backdrop: a staged slice of the real board
  for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) {
    const ch = ['.', 'T', '^', '.', '~', '=', '.', 'T'][(x + y * 3) % 8];
    drawTerrainTile(ctx, ch, x * 80, 520 + y * 70, 80, x, y, x < 2, x === 2, time);
  }
  ctx.fillStyle = 'rgba(8,16,24,0.55)'; ctx.fillRect(0, 0, W, 560);
  text(ctx, 'TIDEBOUND', W / 2, 150, 96, '#ffb03c', true, 'center');
  text(ctx, 'EMBERLINE', W / 2, 240, 96, '#ff6a2e', true, 'center');
  text(ctx, 'A turn-based tactics campaign in three missions', W / 2, 292, 27, '#fff3da', true, 'center');
  text(ctx, 'Five heroes. One advancing tide of fire. The Emberlord waits at the end of it.', W / 2, 330, 20, '#c8d6e2', false, 'center');
  const heroes = camp.party.map((p) => p.id);
  void heroes;
  text(ctx, 'Bladewarden Kessa · Longshot Ivo · Embermystic Sari · Bulwark Doru · Skirmisher Lena', W / 2, 378, 18, '#b8ffd0', false, 'center');
  panel(ctx, 340, 404, 600, 64, 'rgba(90,40,10,0.95)');
  text(ctx, 'Press Enter or click to begin Mission 1: Ashen Crossing', W / 2, 445, 22, '#ffd23c', true, 'center');
  text(ctx, 'Mouse + keyboard · forecasts with counterattacks · status effects · boss phases · party upgrades · H for help', W / 2, 506, 16, '#b8c8d4', false, 'center');
  void view;
}

function drawUpgradeScreen(ctx, camp, view, time) {
  text(ctx, 'MISSION WON — CHOOSE A PARTY UPGRADE', W / 2, 110, 40, '#7df0a0', true, 'center');
  text(ctx, `Score ${camp.score} · Kills ${camp.kills} · Next: Mission ${camp.missionIndex + 2}/3 — the Tide does not wait`, W / 2, 152, 20, '#ffd23c', false, 'center');
  // campaign progress pips
  for (let i = 0; i < 3; i++) {
    const x = W / 2 - 160 + i * 160;
    circleBadge(ctx, x, 212, 26, i <= camp.missionIndex ? '#ffb03c' : '#26313c');
    text(ctx, `${i + 1}`, x, 220, 22, '#10161c', true, 'center');
    text(ctx, ['Ashen Crossing', 'The Ember Ford', "Emberlord's Stand"][i], x, 262, 14, '#c8d6e2', false, 'center');
    if (i < 2) line2(ctx, x + 30, 212, x + 130, 212, i < camp.missionIndex ? '#ffb03c' : '#3a4a58');
  }
  camp.upgradeChoices.forEach((id, i) => {
    const u = UPGRADES.find((x) => x.id === id), r = upgradeCardRect(i);
    const hover = view.hoverCard === i;
    panel(ctx, r.x, r.y - (hover ? 8 : 0), r.w, r.h, hover ? 'rgba(70,40,16,0.98)' : 'rgba(16,30,42,0.96)');
    circleBadge(ctx, r.x + r.w / 2, r.y + 74, 40, '#ffb03c');
    text(ctx, u.icon, r.x + r.w / 2, r.y + 88, 30, '#10161c', true, 'center');
    text(ctx, u.name, r.x + r.w / 2, r.y + 158, 27, '#fff3da', true, 'center');
    wrap(ctx, u.desc, r.x + 28, r.y + 196, r.w - 56, 17, '#d8e2ea', 24);
    text(ctx, `Press ${i + 1} or click`, r.x + r.w / 2, r.y + r.h - 24, 15, '#ffd23c', true, 'center');
  });
  text(ctx, 'Heroes keep their levels and XP. The upgrade applies to the whole party for the rest of the campaign.', W / 2, 648, 17, '#b8c8d4', false, 'center');
  HEROES.forEach((h, i) => {
    const x = W / 2 - 320 + i * 160;
    drawCharacter(ctx, { ...h, cls: h.id, kind: 'hero', uid: 50 + i, facing: 1 }, x, 722, 1.05, time);
    text(ctx, `${h.name} Lv${camp.party[i].level}`, x, 772, 15, '#b8ffd0', true, 'center');
  });
}
function line2(ctx, x1, y1, x2, y2, color) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.stroke();
}

function drawEndScreen(ctx, camp, won, time) {
  for (let i = 0; i < 9; i++) drawFlame(ctx, 140 + i * 125, 720, 1.4, time, i);
  text(ctx, won ? 'THE TIDE RECEDES' : 'THE TIDE TAKES ALL', W / 2, 210, 72, won ? '#7df0a0' : '#ff6a5a', true, 'center');
  text(ctx, won
    ? 'The Emberlord is ash. The crossing, the ford and the ring are yours — the campaign ends in victory.'
    : 'The party has fallen and the scorched columns close over the field. The campaign ends here.',
    W / 2, 272, 21, '#fff3da', false, 'center');
  panel(ctx, 390, 320, 500, 190);
  text(ctx, `Final score: ${camp.score}`, W / 2, 382, 34, '#ffd23c', true, 'center');
  text(ctx, `Enemies defeated: ${camp.kills}`, W / 2, 428, 22, '#f2ead8', false, 'center');
  text(ctx, 'Party: ' + camp.party.map((p) => `${p.id} Lv${p.level}`).join(' · '), W / 2, 466, 17, '#b8ffd0', false, 'center');
  if (camp.upgrades.length) text(ctx, 'Upgrades: ' + camp.upgrades.map((id) => UPGRADES.find((u) => u.id === id).name).join(' · '), W / 2, 496, 15, '#c8d6e2', false, 'center');
  text(ctx, 'Press Enter or click to play again', W / 2, 590, 24, '#ffd23c', true, 'center');
}

function drawHelpOverlay(ctx) {
  ctx.fillStyle = 'rgba(6,12,18,0.88)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 240, 70, 800, 660);
  text(ctx, 'HOW TO PLAY — TIDEBOUND EMBERLINE', W / 2, 126, 32, '#ffb03c', true, 'center');
  const lines = [
    'Goal: win all three missions. Defeat every enemy on each map; the campaign ends.',
    'Turn order: fastest unit first (portraits at the top). Blue tiles = move, red rings = attack.',
    'Forecast: hover an enemy to see damage, hit %, crit, flanking, cover, high ground,',
    '  Tide bonus and the counterattack — a miss tells you why (cover ate the shot).',
    'Ember Tide: each round one more column scorches (dashed = next). Standing there burns',
    '  2 HP, but attacks from scorched ground deal +2. The board re-prices every round.',
    'Terrain: Emberwood cover -2 damage taken · High ground +2 damage, +10 hit · River blocks.',
    'Abilities [A]: Whirlwind, Piercing Shot, Ember Nova (Burn), Stonewall (shield + taunt),',
    '  Shadowstep. Status: Burn, Shield, Stun, Slow, Taunt, Regen — pips above each unit.',
    'Boss: at half HP the Emberlord enrages, summons raiders and telegraphs meteors —',
    '  red METEOR tiles are where they land at round end. Move off them!',
    'Between missions choose 1 of 3 party upgrades. XP and levels carry over.',
    'Keys: arrows/WSD cursor · Enter select/confirm · A ability · Space end turn · U undo',
    '  Tab cycle · H help · P pause · M mute. Mouse does everything too.',
    'Press H or Esc to close.',
  ];
  lines.forEach((l, i) => text(ctx, l, 300, 176 + i * 34, 18.5, i === lines.length - 1 ? '#ffd23c' : '#e6eef4'));
}
export { TERRAIN };
