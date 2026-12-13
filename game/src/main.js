// Tidebound Emberline — bootstrap: game loop, fx (damage numbers, particles,
// lunges, projectiles, shake), enemy-turn pacing, screens and ?shot= scenes
// that stage real mid-battle moments for the dossier screenshots.
import { BOARD_W, BOARD_H, chebyshev } from './config.js';
import { newCampaign, startMission, currentUnit, unitAt, reachableTiles, resolveAttack, useAbility, abilityTargets, moveUnit, undoMove, endTurn, offerUpgrades, applyUpgrade, telegraphMeteors } from './state.js';
import { enemyTakeTurn } from './ai.js';
import { drawGame, tileCenter, W, H } from './render.js';
import { attachInput, tileFromPixel, buttonFromPixel, upgradeCardFromPixel } from './input.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) { // deterministic particles so screenshot re-renders are byte-identical
  let s = 987654321;
  Math.random = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

let camp = newCampaign(20261214);
const view = {
  cursor: [1, 6], hover: null, inspect: null, forecastTarget: null, mode: 'move',
  particles: [], floaters: [], projectiles: [], lunges: new Map(), flashes: new Map(),
  shake: 0, banner: null, help: false, paused: false, hoverCard: -1,
};
let enemyTimer = 0, frozenTime = null;

function banner(text, ms = 1600) { view.banner = { text, until: performance.now() + ms }; }

function spawnParticles(x, y, color, n = 16, speed = 2.6) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * speed;
    view.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, r: 2 + Math.random() * 3.5, color, life: 1 });
  }
}
function floater(x, y, text, color, size = 30) {
  view.floaters.push({ x, y, text, color, size, life: 1.15 });
}

function playFx(fxList) {
  for (const fx of fxList || []) {
    const [cx, cy] = fx.x !== undefined ? tileCenter(fx.x, fx.y) : [0, 0];
    switch (fx.type) {
      case 'damage':
        floater(cx, cy - 44, `-${fx.amount}`, fx.color, fx.amount >= 10 ? 40 : 31);
        spawnParticles(cx, cy - 10, '#ffb03c', 10, 2.2); sfx.hit(); break;
      case 'miss': floater(cx, cy - 44, 'MISS', '#b8c8d4', 26); sfx.miss(); break;
      case 'hitflash': view.flashes.set(fx.uid, 1); break;
      case 'lunge': {
        const u = camp.battle.units.find((x) => x.uid === fx.uid);
        if (u) {
          const [tx, ty] = tileCenter(fx.tx, fx.ty), [ux, uy] = tileCenter(u.x, u.y);
          view.lunges.set(fx.uid, { dx: (tx - ux) * 0.32, dy: (ty - uy) * 0.32, t: 1 });
          if (u.range > 1) sfx.bow(); else sfx.sword();
        }
        break;
      }
      case 'projectile': {
        const [x, y] = tileCenter(fx.x, fx.y), [tx, ty] = tileCenter(Math.min(9, Math.max(0, fx.tx)), Math.min(7, Math.max(0, fx.ty)));
        view.projectiles.push({ x, y: y - 24, tx, ty: ty - 24, t: 0, color: fx.color || '#ffd23c' });
        break;
      }
      case 'nova': spawnParticles(cx, cy - 14, '#ff7a3c', 42, 4.2); spawnParticles(cx, cy - 14, '#c86bff', 20, 3); view.shake = 9; sfx.nova(); break;
      case 'whirlwind': spawnParticles(cx, cy - 14, '#dfe6ee', 30, 3.6); sfx.sword(); break;
      case 'slam': spawnParticles(cx, cy, '#c8a888', 26, 3); view.shake = 8; sfx.hit(); break;
      case 'meteor': spawnParticles(cx, cy, '#ff5a3c', 46, 4.6); view.shake = 12; sfx.meteor(); break;
      case 'tide': banner(`THE EMBER TIDE SCORCHES COLUMN ${fx.column + 1}`, 1500); sfx.tide(); break;
      case 'bossphase': banner('THE EMBERLORD ENRAGES — METEORS INBOUND!', 2200); view.shake = 10; sfx.nova(); break;
      case 'death': spawnParticles(cx, cy - 14, fx.color, 30, 3.4); floater(cx, cy - 52, 'FALLEN', '#ffffff', 24); sfx.death(); break;
      case 'phoenix': spawnParticles(cx, cy - 20, '#ffd23c', 44, 3.8); floater(cx, cy - 58, 'PHOENIX!', '#ffd23c', 32); sfx.phoenix(); break;
      case 'shield': spawnParticles(cx, cy - 18, '#39c2d7', 12, 1.8); sfx.shield(); break;
      case 'shadowstep': spawnParticles(cx, cy - 14, '#5ee06e', 22, 2.6); sfx.shadowstep(); break;
      case 'move': sfx.move(); break;
    }
  }
}
function drainPendingFx() {
  if (camp.battle && camp.battle.pendingFx && camp.battle.pendingFx.length) {
    playFx(camp.battle.pendingFx.splice(0));
  }
}

function refreshInspect() {
  if (camp.phase !== 'battle' || !camp.battle) { view.inspect = null; view.forecastTarget = null; return; }
  const b = camp.battle, active = currentUnit(b);
  const hovered = unitAt(b, view.cursor[0], view.cursor[1]);
  view.inspect = hovered || active;
  view.forecastTarget = null;
  if (active && active.kind === 'hero' && !active.acted) {
    if (hovered && hovered.kind === 'foe' && chebyshev(active, hovered) <= active.range) view.forecastTarget = hovered;
    else if (shot) {
      const inRange = b.units.filter((u) => u.alive && u.kind === 'foe' && chebyshev(active, u) <= active.range);
      if (inRange.length) view.forecastTarget = inRange[0];
    }
  }
}

function afterPlayerAction() {
  drainPendingFx(); refreshInspect();
  const b = camp.battle;
  if (b.over === 'won') { sfx.victory(); banner('MISSION WON!', 2400); }
  if (b.over === 'lost') { sfx.defeat(); }
}

function heroActOnTile(x, y) {
  const b = camp.battle, active = currentUnit(b);
  if (!active || active.kind !== 'hero' || b.over) return;
  const target = unitAt(b, x, y);
  if (view.mode === 'ability') {
    const targets = abilityTargets(camp, active);
    if (active.cls === 'doru') { playFx(useAbility(camp, active, null)); view.mode = 'move'; afterPlayerAction(); maybeAutoEnd(); return; }
    if (target && targets.includes(target)) {
      playFx(useAbility(camp, active, target)); view.mode = 'move'; afterPlayerAction(); maybeAutoEnd();
    }
    return;
  }
  if (target && target.kind === 'foe' && !active.acted && chebyshev(active, target) <= active.range) {
    playFx(resolveAttack(camp, active, target));
    afterPlayerAction(); maybeAutoEnd(); return;
  }
  if (!active.moved && !active.acted) {
    const reach = reachableTiles(b, active);
    if (reach.has(x + ',' + y) && !(x === active.x && y === active.y)) {
      playFx(moveUnit(camp, active, x, y));
      view.cursor = [x, y];
      afterPlayerAction(); return;
    }
  }
  if (target) { view.inspect = target; sfx.select(); }
}

function maybeAutoEnd() {
  const b = camp.battle, active = currentUnit(b);
  if (active && active.kind === 'hero' && active.acted && !b.over) {
    setTimeout(() => { if (currentUnit(camp.battle) === active && !camp.battle.over) { endTurn(camp); drainPendingFx(); refreshInspect(); } }, 650);
  }
}

function confirmAdvance() {
  ensureAudio();
  if (camp.phase === 'title') { startMission(camp, 0); banner('MISSION 1 — ASHEN CROSSING', 1800); refreshInspect(); return; }
  if (camp.phase === 'victory' || camp.phase === 'defeat') { camp = newCampaign(20261214 + Math.floor(Math.random() * 9999)); return; }
  if (camp.phase === 'battle' && camp.battle.over) {
    if (camp.battle.over === 'lost') { camp.phase = 'defeat'; return; }
    if (camp.missionIndex >= 2) { camp.phase = 'victory'; return; }
    offerUpgrades(camp); sfx.upgrade(); return;
  }
}

const handlers = {
  onHover(px, py) {
    if (camp.phase === 'upgrade') { view.hoverCard = upgradeCardFromPixel(px, py, camp.upgradeChoices.length); return; }
    const tile = tileFromPixel(px, py);
    if (tile) { view.cursor = tile; refreshInspect(); }
  },
  onClick(px, py) {
    ensureAudio();
    if (view.help) { view.help = false; return; }
    if (camp.phase === 'title' || camp.phase === 'victory' || camp.phase === 'defeat') { confirmAdvance(); return; }
    if (camp.phase === 'upgrade') {
      const i = upgradeCardFromPixel(px, py, camp.upgradeChoices.length);
      if (i >= 0) { applyUpgrade(camp, camp.upgradeChoices[i]); banner(`MISSION ${camp.missionIndex + 1} — ${camp.battle.mission.name.toUpperCase()}`, 1800); refreshInspect(); }
      return;
    }
    if (camp.battle.over) { confirmAdvance(); return; }
    const btn = buttonFromPixel(px, py);
    if (btn) { pressButton(btn.id); return; }
    const tile = tileFromPixel(px, py);
    if (tile) { view.cursor = tile; heroActOnTile(tile[0], tile[1]); refreshInspect(); }
  },
  onKey(key) {
    ensureAudio();
    if (key === 'h' || key === 'H') { view.help = !view.help; return; }
    if (view.help && key === 'Escape') { view.help = false; return; }
    if (key === 'p' || key === 'P') { view.paused = !view.paused; return; }
    if (key === 'm' || key === 'M') { toggleMute(); return; }
    if (camp.phase === 'upgrade' && ['1', '2', '3'].includes(key)) {
      const i = Number(key) - 1;
      if (camp.upgradeChoices[i]) { applyUpgrade(camp, camp.upgradeChoices[i]); banner(`MISSION ${camp.missionIndex + 1}`, 1600); refreshInspect(); }
      return;
    }
    if (key === 'Enter') {
      if (camp.phase !== 'battle' || camp.battle.over) { confirmAdvance(); return; }
      heroActOnTile(view.cursor[0], view.cursor[1]); refreshInspect(); return;
    }
    if (camp.phase !== 'battle' || view.paused) return;
    const [cx, cy] = view.cursor;
    if (key === 'ArrowLeft' || key === 'a' && false) view.cursor = [Math.max(0, cx - 1), cy];
    else if (key === 'ArrowRight' || key === 'd' || key === 'D') view.cursor = [Math.min(BOARD_W - 1, cx + 1), cy];
    else if (key === 'ArrowUp' || key === 'w' || key === 'W') view.cursor = [cx, Math.max(0, cy - 1)];
    else if (key === 'ArrowDown' || key === 's' || key === 'S') view.cursor = [cx, Math.min(BOARD_H - 1, cy + 1)];
    else if (key === ' ') pressButton('end');
    else if (key === 'a' || key === 'A') pressButton('ability');
    else if (key === 'u' || key === 'U') pressButton('undo');
    else if (key === 'Escape') view.mode = 'move';
    else if (key === 'Tab') {
      const heroes = camp.battle.units.filter((u) => u.alive && u.kind === 'hero');
      const cur = heroes.findIndex((u) => u.x === cx && u.y === cy);
      const next = heroes[(cur + 1) % heroes.length];
      if (next) view.cursor = [next.x, next.y];
    }
    refreshInspect();
  },
};

function pressButton(id) {
  const b = camp.battle, active = currentUnit(b);
  if (!active || b.over) return;
  if (id === 'help') { view.help = true; return; }
  if (active.kind !== 'hero') return;
  if (id === 'end') { view.mode = 'move'; endTurn(camp); drainPendingFx(); refreshInspect(); }
  if (id === 'undo') { if (undoMove(camp)) { sfx.select(); refreshInspect(); } }
  if (id === 'ability') {
    if (active.ability && active.cd === 0 && !active.acted) {
      if (active.cls === 'doru') { playFx(useAbility(camp, active, null)); afterPlayerAction(); maybeAutoEnd(); }
      else { view.mode = view.mode === 'ability' ? 'move' : 'ability'; sfx.select(); }
    }
  }
}

// --- screenshot staging: real engine states, frozen fx -----------------------
function stageShot(name) {
  frozenTime = 4200;
  if (name === 'cover' || name === 'ability') {
    startMission(camp, 1);
    const b = camp.battle;
    b.round = 3; b.tideColumn = 1;
    const hero = Object.fromEntries(b.units.filter((u) => u.kind === 'hero').map((u) => [u.cls, u]));
    const foes = b.units.filter((u) => u.kind === 'foe');
    // mid-battle tableau: heroes pressed up to the ford guard
    camp.score = 1240;
    Object.assign(hero.kessa, { x: 4, y: 3, hp: 21 });
    Object.assign(hero.ivo, { x: 3, y: 2, hp: 18 });
    Object.assign(hero.sari, { x: 5, y: 3, hp: 14 });
    Object.assign(hero.doru, { x: 7, y: 5, hp: 29, shield: 8 });
    Object.assign(hero.lena, { x: 5, y: 2, hp: 16 });
    const spots = [[6, 3], [6, 4], [8, 1], [8, 5], [8, 3], [9, 6], [7, 2]];
    foes.forEach((f, i) => { f.x = spots[i][0]; f.y = spots[i][1]; });
    foes[0].hp = 9; foes[0].status.burn = 2; // raider burning from a nova
    foes[1].hp = 22;
    b.order = b.units.filter((u) => u.alive).sort((a, c) => c.speed - a.speed);
    b.turnIdx = b.order.indexOf(hero.sari);
    b.selected = hero.sari;
    b.log = [
      'Round 3: the Ember Tide scorches column 2.',
      'Lena Shadowsteps behind Ash Raider — 10 damage.',
      'Cinder Brute slams Doru — shield absorbs 8.',
      'Sari Ember Nova — Ash Raider is Burning.',
      "Sari's turn: Ember Nova READY. Forecast shows the counter.",
    ];
    view.cursor = [6, 4];
    if (name === 'cover') {
      view.forecastTarget = foes[1];
      const [fx, fy] = tileCenter(6, 3);
      view.floaters.push({ x: fx, y: fy - 58, text: '-10', color: '#ffd23c', size: 38, life: 1.1 });
      view.floaters.push({ x: fx + 6, y: fy - 92, text: 'BURNING', color: '#ff7a3c', size: 20, life: 1.1 });
      const [lx, ly] = tileCenter(5, 2);
      spawnParticles(lx, ly - 16, '#5ee06e', 14, 2);
    } else {
      view.mode = 'ability';
      const [nx, ny] = tileCenter(7, 4);
      spawnParticles(nx, ny - 16, '#ff7a3c', 46, 4.4);
      spawnParticles(nx, ny - 16, '#c86bff', 24, 3.2);
      view.floaters.push({ x: nx - 40, y: ny - 70, text: '-7', color: '#ffd23c', size: 36, life: 1.1 });
      view.floaters.push({ x: nx + 44, y: ny - 46, text: '-7 BURN', color: '#ff7a3c', size: 27, life: 1.1 });
      view.floaters.push({ x: nx - 10, y: ny - 118, text: 'EMBER NOVA!', color: '#c89aff', size: 34, life: 1.1 });
      b.log.push('EMBER NOVA — 3x3 blast catches Brute and Cultist!');
    }
    view.inspect = hero.sari;
    if (name === 'cover') view.forecastTarget = foes[1];
  } else if (name === 'boss') {
    camp.score = 2960; camp.kills = 20;
    camp.upgrades = ['tidewalker', 'sharpened'];
    camp.party.forEach((p) => { p.level = 3; p.dmgBonus = 2; });
    startMission(camp, 2);
    const b = camp.battle;
    b.round = 6; b.tideColumn = 3;
    const hero = Object.fromEntries(b.units.filter((u) => u.kind === 'hero').map((u) => [u.cls, u]));
    const boss = b.units.find((u) => u.cls === 'boss');
    Object.assign(hero.kessa, { x: 4, y: 4, hp: 19 });
    Object.assign(hero.ivo, { x: 2, y: 5, hp: 15 });
    Object.assign(hero.sari, { x: 5, y: 6, hp: 12 });
    Object.assign(hero.doru, { x: 6, y: 4, hp: 27, shield: 8 });
    Object.assign(hero.lena, { x: 6, y: 3, hp: 14 });
    boss.x = 5; boss.y = 3; boss.hp = 24; boss.bossPhase = 2; boss.status.burn = 1;
    b.meteors = [{ x: 4, y: 4 }, { x: 6, y: 4 }, { x: 5, y: 6 }];
    b.order = b.units.filter((u) => u.alive).sort((a, c) => c.speed - a.speed);
    b.turnIdx = b.order.indexOf(hero.lena);
    b.log = [
      'THE EMBERLORD BLEEDS — phase two! Meteors inbound.',
      'Red tiles: meteors land there at round end. Move!',
      'Doru Stonewall — every hero shielded, taunt active.',
      'Kessa flanks the Emberlord: +2 damage, +10 hit.',
      "Lena's turn: Shadowstep READY behind the boss.",
    ];
    view.cursor = [5, 3];
    view.inspect = boss;
    const [bx, by] = tileCenter(5, 3);
    spawnParticles(bx, by - 30, '#ff5a3c', 30, 3.4);
    view.floaters.push({ x: bx + 52, y: by - 84, text: 'ENRAGED!', color: '#ff5a4a', size: 30, life: 1.1 });
  } else if (name === 'upgrade') {
    camp.score = 2840; camp.kills = 13; camp.missionIndex = 1;
    camp.party.forEach((p, i) => { p.level = 2 + (i % 2); });
    camp.upgrades = ['sharpened'];
    camp.upgradeChoices = ['tidewalker', 'phoenix', 'boots'];
    camp.phase = 'upgrade';
    view.hoverCard = 0;
  }
  refreshInspect();
  if (name === 'cover') {
    const b = camp.battle;
    view.forecastTarget = b.units.find((u) => u.cls === 'brute');
    view.inspect = b.units.find((u) => u.cls === 'sari');
  }
  if (name === 'boss') {
    const b = camp.battle;
    view.forecastTarget = b.units.find((u) => u.cls === 'boss');
    view.inspect = b.units.find((u) => u.cls === 'boss');
  }
  window.__shotReady = true;
}

if (shot) stageShot(shot);
else attachInput(canvas, handlers);
window.__game = { get camp() { return camp; }, view, handlers, startMission, confirmAdvance };

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last); last = now;
  if (!view.paused && !shot) {
    // enemy pacing
    if (camp.phase === 'battle' && camp.battle && !camp.battle.over) {
      const active = currentUnit(camp.battle);
      if (active && active.kind === 'foe') {
        enemyTimer += dt;
        if (enemyTimer > 780) { enemyTimer = 0; playFx(enemyTakeTurn(camp)); drainPendingFx(); refreshInspect(); afterPlayerAction(); }
      } else enemyTimer = 0;
    }
    for (const p of view.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.life -= dt / 750; }
    view.particles = view.particles.filter((p) => p.life > 0);
    for (const f of view.floaters) { f.y -= dt / 26; f.life -= dt / 1150; }
    view.floaters = view.floaters.filter((f) => f.life > 0);
    for (const p of view.projectiles) p.t += dt / 330;
    view.projectiles = view.projectiles.filter((p) => p.t <= 1);
    for (const [uid, l] of view.lunges) { l.t -= dt / 260; l.dx *= 0.86; l.dy *= 0.86; if (l.t <= 0) view.lunges.delete(uid); }
    for (const [uid, v] of view.flashes) { const nv = v - dt / 240; nv <= 0 ? view.flashes.delete(uid) : view.flashes.set(uid, nv); }
    view.shake = Math.max(0, view.shake - dt / 28);
  }
  drawGame(ctx, camp, view, frozenTime ?? now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
export { telegraphMeteors };
