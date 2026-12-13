// Tidebound Emberline — the tactics engine: turn order, movement, forecasts
// with every modifier named, counterattacks, flanking, status effects, the
// Ember Tide, boss phases with meteor telegraphs, XP, upgrades, undo.
import { BOARD_W, BOARD_H, TERRAIN, HEROES, ENEMIES, TIDE, chebyshev, manhattan, tileKey, clamp } from './config.js';
import { MISSIONS } from './maps.js';

let uid = 1;
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

export function newCampaign(seed = 20261214) {
  return {
    seed, rng: makeRng(seed), missionIndex: 0, score: 0, kills: 0,
    upgrades: [], phoenixUsed: false,
    party: HEROES.map((h) => ({ id: h.id, level: 1, xp: 0, hpBonus: 0, dmgBonus: 0, moveBonus: 0 })),
    phase: 'title', battle: null, upgradeChoices: [], message: '',
  };
}

function makeUnit(kind, spec, x, y, partyEntry) {
  const base = kind === 'hero' ? spec : ENEMIES[spec];
  const lvl = partyEntry ? partyEntry.level : 1;
  const maxHp = base.hp + (partyEntry ? partyEntry.hpBonus + (lvl - 1) * 4 : 0);
  return {
    uid: uid++, kind, cls: kind === 'hero' ? spec.id : spec,
    name: base.name, title: base.title || base.name,
    x, y, hp: maxHp, maxHp,
    move: base.move + (partyEntry ? partyEntry.moveBonus : 0),
    range: base.range, dmg: base.dmg + (partyEntry ? partyEntry.dmgBonus + (lvl - 1) : 0),
    speed: base.speed, color: base.color, cloak: base.cloak, hair: base.hair || '#222',
    weapon: base.weapon, ability: base.ability || null, xpValue: base.xp || 0,
    level: lvl, cd: 0, acted: false, moved: false, alive: true,
    status: {}, shield: 0, facing: kind === 'hero' ? 1 : -1, bossPhase: 1,
  };
}

export function startMission(camp, index) {
  const m = MISSIONS[index];
  camp.missionIndex = index; camp.phase = 'battle'; camp.phoenixUsed = false;
  const units = [];
  m.heroes.forEach(([x, y], i) => units.push(makeUnit('hero', HEROES[i], x, y, camp.party[i])));
  m.foes.forEach(([cls, x, y]) => units.push(makeUnit('foe', cls, x, y, null)));
  camp.battle = {
    mission: m, grid: m.grid, units, round: 1, tideColumn: -1,
    meteors: [], log: [`Mission ${index + 1}: ${m.name}`, m.objective],
    order: [], turnIdx: 0, selected: null, undoStack: [], over: null, tutorialStep: 0,
  };
  beginRound(camp);
  return camp.battle;
}

export const unitAt = (b, x, y) => b.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const terrainAt = (b, x, y) => TERRAIN[b.grid[y][x]];
export const isScorched = (b, x) => x <= b.tideColumn;
export const living = (b, kind) => b.units.filter((u) => u.alive && u.kind === kind);
export const currentUnit = (b) => b.order[b.turnIdx] || null;

export function turnOrder(b) {
  return b.units.filter((u) => u.alive)
    .sort((a, c) => c.speed - a.speed || a.uid - c.uid);
}

function beginRound(camp) {
  const b = camp.battle;
  b.order = turnOrder(b); b.turnIdx = 0;
  b.units.forEach((u) => { u.acted = false; u.moved = false; if (u.cd > 0) u.cd--; });
  advanceToHeroOrFoe(camp);
}

function log(b, text) { b.log.push(text); if (b.log.length > 40) b.log.shift(); }

// --- movement -------------------------------------------------------------
export function reachableTiles(b, unit) {
  const budget = unit.move - (unit.status.slow ? 2 : 0);
  const dist = new Map([[tileKey(unit.x, unit.y), 0]]);
  const queue = [[unit.x, unit.y, 0]];
  while (queue.length) {
    const [x, y, d] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= BOARD_W || ny >= BOARD_H) continue;
      const cost = terrainAt(b, nx, ny).move;
      if (cost >= 99) continue;
      const occupant = unitAt(b, nx, ny);
      if (occupant && occupant.kind !== unit.kind) continue;
      const nd = d + cost;
      if (nd > budget) continue;
      const k = tileKey(nx, ny);
      if (dist.has(k) && dist.get(k) <= nd) continue;
      dist.set(k, nd); queue.push([nx, ny, nd]);
    }
  }
  for (const k of [...dist.keys()]) {
    const [x, y] = k.split(',').map(Number);
    if (unitAt(b, x, y) && !(x === unit.x && y === unit.y)) dist.delete(k);
  }
  return dist;
}

export function attackTiles(b, unit, fromX = unit.x, fromY = unit.y) {
  const tiles = [];
  for (let y = 0; y < BOARD_H; y++) for (let x = 0; x < BOARD_W; x++) {
    const d = chebyshev({ x: fromX, y: fromY }, { x, y });
    if (d >= 1 && d <= unit.range) tiles.push([x, y]);
  }
  return tiles;
}

// --- combat forecast: every modifier named, counterattack included --------
export function isFlanked(b, attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x), dy = Math.sign(defender.y - attacker.y);
  const behind = unitAt(b, defender.x + dx, defender.y + dy);
  return !!(behind && behind.kind === attacker.kind && behind !== attacker);
}

export function forecastAttack(camp, attacker, defender) {
  const b = camp.battle;
  const notes = [];
  let dmg = attacker.dmg, hit = 90;
  const aT = terrainAt(b, attacker.x, attacker.y), dT = terrainAt(b, defender.x, defender.y);
  if (aT.height > dT.height) { dmg += 2; hit += 10; notes.push('high ground +2 dmg, +10 hit'); }
  if (dT.cover) { dmg -= dT.cover; hit -= dT.cover * 7; notes.push(`${dT.name} cover -${dT.cover} dmg`); }
  if (isScorched(b, attacker.x)) {
    const bonus = camp.upgrades.includes('tidewalker') && attacker.kind === 'hero' ? 4 : TIDE.bonus;
    dmg += bonus; notes.push(`scorched ground +${bonus} dmg (the Tide empowers)`);
  }
  if (isFlanked(b, attacker, defender)) { dmg += 2; hit += 10; notes.push('flanked! +2 dmg, +10 hit'); }
  if (attacker.bossPhase === 2) { dmg += 3; notes.push('enraged +3 dmg'); }
  dmg = Math.max(1, dmg); hit = clamp(hit, 35, 100);
  const dist = chebyshev(attacker, defender);
  const canCounter = defender.alive && dist <= defender.range && dmg < defender.hp + defender.shield;
  return {
    dmg, hit, crit: 10, notes, lethal: dmg >= defender.hp + defender.shield,
    counter: canCounter ? { dmg: Math.max(1, Math.ceil(defender.dmg / 2)), hit: 80 } : null,
    missReason: dT.cover ? `a miss means the ${dT.name} ate the shot` : 'a miss is a clean dodge',
  };
}

function applyDamage(camp, target, amount, source, fx) {
  const b = camp.battle;
  let left = amount;
  if (target.shield > 0) { const absorbed = Math.min(target.shield, left); target.shield -= absorbed; left -= absorbed; }
  target.hp -= left;
  fx.push({ type: 'damage', x: target.x, y: target.y, amount, absorbed: amount - left, color: target.kind === 'hero' ? '#ff5a4a' : '#ffd23c' });
  if (target.hp <= 0 && target.alive) {
    if (target.kind === 'hero' && camp.upgrades.includes('phoenix') && !camp.phoenixUsed) {
      camp.phoenixUsed = true; target.hp = Math.ceil(target.maxHp / 2);
      log(b, `${target.name} falls — and rises in phoenix fire at ${target.hp} HP!`);
      fx.push({ type: 'phoenix', x: target.x, y: target.y });
      return;
    }
    target.hp = 0; target.alive = false;
    log(b, `${target.name} falls${source ? ' to ' + source.name : ''}.`);
    fx.push({ type: 'death', x: target.x, y: target.y, color: target.color });
    if (target.kind === 'foe') {
      camp.kills++; camp.score += target.xpValue;
      if (source && source.kind === 'hero') gainXp(camp, source, target.xpValue);
    }
  }
  checkBossPhase(camp, target, fx);
}

function gainXp(camp, hero, amount) {
  const entry = camp.party.find((p) => p.id === hero.cls);
  if (!entry) return;
  entry.xp += amount;
  while (entry.xp >= entry.level * 100) {
    entry.xp -= entry.level * 100; entry.level++; hero.level = entry.level;
    hero.maxHp += 4; hero.hp += 4; hero.dmg += 1;
    log(camp.battle, `${hero.name} reaches level ${entry.level}! +4 HP, +1 damage.`);
  }
}

function checkBossPhase(camp, unit, fx) {
  const b = camp.battle;
  if (unit.cls !== 'boss' || !unit.alive || unit.bossPhase !== 1) return;
  if (unit.hp > unit.maxHp / 2) return;
  unit.bossPhase = 2;
  log(b, 'THE EMBERLORD BLEEDS — phase two! He calls meteors down and wakes the ash.');
  fx.push({ type: 'bossphase', x: unit.x, y: unit.y });
  for (const [x, y] of [[2, 1], [8, 1]]) {
    if (!unitAt(b, x, y)) { const r = makeUnit('foe', 'raider', x, y, null); b.units.push(r); b.order.push(r); }
  }
  telegraphMeteors(camp);
}

export function telegraphMeteors(camp) {
  const b = camp.battle;
  b.meteors = living(b, 'hero').slice(0, 3).map((h) => ({ x: h.x, y: h.y }));
  if (b.meteors.length) log(b, 'Red tiles: meteors land there at round end. Move!');
}

export function resolveAttack(camp, attacker, defender) {
  const b = camp.battle, fx = [{ type: 'lunge', uid: attacker.uid, tx: defender.x, ty: defender.y }];
  if (attacker.range > 1) fx.push({ type: 'projectile', x: attacker.x, y: attacker.y, tx: defender.x, ty: defender.y, color: attacker.color });
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  const f = forecastAttack(camp, attacker, defender);
  const roll = camp.rng() * 100;
  if (roll > f.hit) {
    log(b, `${attacker.name} attacks ${defender.name} — MISS (${f.hit}% to hit; ${f.missReason}).`);
    fx.push({ type: 'miss', x: defender.x, y: defender.y });
  } else {
    const crit = camp.rng() * 100 < f.crit;
    const dmg = crit ? Math.ceil(f.dmg * 1.5) : f.dmg;
    log(b, `${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' CRITICAL' : ''} (${f.notes.join('; ') || 'clean hit'}).`);
    fx.push({ type: 'hitflash', uid: defender.uid });
    applyDamage(camp, defender, dmg, attacker, fx);
    if (defender.alive && f.counter && camp.rng() * 100 <= f.counter.hit) {
      log(b, `${defender.name} counters for ${f.counter.dmg}.`);
      applyDamage(camp, attacker, f.counter.dmg, defender, fx);
    }
  }
  attacker.acted = true;
  afterAction(camp, fx);
  return fx;
}

// --- abilities --------------------------------------------------------------
export function abilityTargets(camp, unit) {
  const b = camp.battle, foes = living(b, unit.kind === 'hero' ? 'foe' : 'hero');
  switch (unit.cls) {
    case 'kessa': return foes.filter((f) => chebyshev(unit, f) === 1);
    case 'ivo': return foes.filter((f) => (f.x === unit.x || f.y === unit.y) && chebyshev(unit, f) <= 5);
    case 'sari': return foes.filter((f) => chebyshev(unit, f) <= 3);
    case 'doru': return living(b, 'hero');
    case 'lena': return foes.filter((f) => chebyshev(unit, f) <= 4);
    case 'cultist': return living(b, 'hero').filter((h) => chebyshev(unit, h) <= 3);
    case 'brute': return living(b, 'hero').filter((h) => chebyshev(unit, h) === 1);
    default: return [];
  }
}

export function useAbility(camp, unit, target) {
  const b = camp.battle, fx = [];
  const bonus = unit.kind === 'hero' && camp.upgrades.includes('sharpened') ? 2 : 0;
  unit.cd = unit.ability ? unit.ability.cd : 3;
  if (unit.cls === 'kessa') {
    log(b, `${unit.name} WHIRLWIND — every adjacent enemy takes ${7 + bonus}.`);
    fx.push({ type: 'whirlwind', x: unit.x, y: unit.y });
    abilityTargets(camp, unit).forEach((f) => applyDamage(camp, f, 7 + bonus, unit, fx));
  } else if (unit.cls === 'ivo' && target) {
    const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
    log(b, `${unit.name} PIERCING SHOT down the line for ${9 + bonus}.`);
    fx.push({ type: 'projectile', x: unit.x, y: unit.y, tx: unit.x + dx * 5, ty: unit.y + dy * 5, color: '#39c2d7' });
    living(b, 'foe').filter((f) => (dx && f.y === unit.y && Math.sign(f.x - unit.x) === dx) || (dy && f.x === unit.x && Math.sign(f.y - unit.y) === dy))
      .forEach((f) => applyDamage(camp, f, 9 + bonus, unit, fx));
  } else if (unit.cls === 'sari' && target) {
    log(b, `${unit.name} EMBER NOVA on ${target.name} — 3x3 blast, ${7 + bonus} and Burn.`);
    fx.push({ type: 'nova', x: target.x, y: target.y });
    living(b, 'foe').filter((f) => chebyshev(f, target) <= 1).forEach((f) => {
      f.status.burn = 2; applyDamage(camp, f, 7 + bonus, unit, fx);
    });
  } else if (unit.cls === 'doru') {
    log(b, `${unit.name} STONEWALL — every hero shielded for 8; enemies must attack Doru.`);
    unit.status.taunt = 2;
    living(b, 'hero').forEach((h) => { h.shield += 8; fx.push({ type: 'shield', x: h.x, y: h.y }); });
  } else if (unit.cls === 'lena' && target) {
    const spots = [[target.x + 1, target.y], [target.x - 1, target.y], [target.x, target.y + 1], [target.x, target.y - 1]]
      .filter(([x, y]) => x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H && !unitAt(b, x, y) && terrainAt(b, x, y).move < 99);
    if (spots.length) { fx.push({ type: 'shadowstep', x: unit.x, y: unit.y }); [unit.x, unit.y] = spots[0]; }
    log(b, `${unit.name} SHADOWSTEP behind ${target.name} — ${10 + bonus} damage.`);
    applyDamage(camp, target, 10 + bonus, unit, fx);
  } else if (unit.cls === 'cultist' && target) {
    log(b, `${unit.name} hurls cinderfire at ${target.name} — 6 and Burn.`);
    fx.push({ type: 'nova', x: target.x, y: target.y });
    target.status.burn = 2; applyDamage(camp, target, 6, unit, fx);
  } else if (unit.cls === 'brute' && target) {
    log(b, `${unit.name} SLAMS ${target.name} — 8 damage and Stunned.`);
    fx.push({ type: 'slam', x: target.x, y: target.y });
    target.status.stun = 1; applyDamage(camp, target, 8, unit, fx);
  }
  unit.acted = true;
  afterAction(camp, fx);
  return fx;
}

// --- turn flow ---------------------------------------------------------------
export function moveUnit(camp, unit, x, y) {
  const b = camp.battle;
  b.undoStack.push({ uid: unit.uid, x: unit.x, y: unit.y });
  unit.facing = x >= unit.x ? 1 : -1;
  unit.x = x; unit.y = y; unit.moved = true;
  if (b.tutorialStep === 1) b.tutorialStep = 2;
  return [{ type: 'move', uid: unit.uid }];
}

export function undoMove(camp) {
  const b = camp.battle, last = b.undoStack.pop();
  if (!last) return false;
  const u = b.units.find((x) => x.uid === last.uid);
  if (!u || u.acted) return false;
  u.x = last.x; u.y = last.y; u.moved = false;
  log(b, `${u.name} steps back (move undone).`);
  return true;
}

function startOfTurn(camp, unit, fx) {
  const b = camp.battle;
  if (unit.status.burn) {
    log(b, `${unit.name} burns for 2.`);
    applyDamage(camp, unit, 2, null, fx);
    unit.status.burn--;
    if (!unit.status.burn) delete unit.status.burn;
  }
  if (unit.alive && camp.upgrades.includes('medic') && unit.kind === 'hero') {
    unit.hp = Math.min(unit.maxHp, unit.hp + 2);
  }
  if (unit.status.regen && unit.alive) unit.hp = Math.min(unit.maxHp, unit.hp + 3);
}

function advanceToHeroOrFoe(camp) {
  const b = camp.battle;
  while (b.turnIdx < b.order.length) {
    const u = b.order[b.turnIdx];
    if (!u.alive) { b.turnIdx++; continue; }
    const fx = [];
    startOfTurn(camp, u, fx);
    b.pendingFx = (b.pendingFx || []).concat(fx);
    if (!u.alive) { b.turnIdx++; continue; }
    if (u.status.stun) {
      log(b, `${u.name} is stunned and loses the turn.`);
      delete u.status.stun; u.acted = true; b.turnIdx++; continue;
    }
    b.selected = u;
    return u;
  }
  endRound(camp);
  return currentUnit(b);
}

export function endTurn(camp) {
  const b = camp.battle, u = currentUnit(b);
  if (u) { u.acted = true; log(b, `${u.name} ends the turn.`); }
  b.undoStack = [];
  b.turnIdx++;
  return advanceToHeroOrFoe(camp);
}

function afterAction(camp, fx) {
  const b = camp.battle;
  b.pendingFx = (b.pendingFx || []).concat(fx);
  checkMissionEnd(camp);
}

function endRound(camp) {
  const b = camp.battle, fx = [];
  // Meteors land where the red tiles promised.
  for (const m of b.meteors) {
    fx.push({ type: 'meteor', x: m.x, y: m.y });
    const victim = unitAt(b, m.x, m.y);
    if (victim) { log(b, `A meteor crushes ${victim.name} for 8!`); applyDamage(camp, victim, 8, null, fx); }
    else log(b, 'A meteor scorches empty ground.');
  }
  b.meteors = [];
  const boss = living(b, 'foe').find((u) => u.cls === 'boss');
  if (boss && boss.bossPhase === 2) telegraphMeteors(camp);
  // The Ember Tide advances one column west to east.
  b.round++; b.tideColumn = Math.min(BOARD_W - 1, b.tideColumn + 1);
  log(b, `Round ${b.round}: the Ember Tide scorches column ${b.tideColumn + 1}. Scorched ground burns 2 HP but empowers attacks.`);
  fx.push({ type: 'tide', column: b.tideColumn });
  for (const u of b.units) {
    if (!u.alive || !isScorched(b, u.x)) continue;
    if (u.kind === 'hero' && camp.upgrades.includes('tidewalker')) continue;
    log(b, `${u.name} stands in the Tide and burns for ${TIDE.burn}.`);
    applyDamage(camp, u, TIDE.burn, null, fx);
  }
  for (const u of b.units) {
    if (u.status.slow) { u.status.slow--; if (!u.status.slow) delete u.status.slow; }
    if (u.status.taunt) { u.status.taunt--; if (!u.status.taunt) delete u.status.taunt; }
  }
  b.pendingFx = (b.pendingFx || []).concat(fx);
  if (!checkMissionEnd(camp)) beginRound(camp);
}

export function checkMissionEnd(camp) {
  const b = camp.battle;
  if (b.over) return true;
  if (!living(b, 'foe').length) {
    b.over = 'won';
    const bonus = Math.max(0, 600 - b.round * 40) + living(b, 'hero').length * 100;
    camp.score += bonus;
    log(b, `Mission won in ${b.round} rounds! Bonus ${bonus}. Score ${camp.score}.`);
    return true;
  }
  if (!living(b, 'hero').length) {
    b.over = 'lost';
    log(b, 'The party has fallen. The Tide takes the field.');
    return true;
  }
  return false;
}

export function offerUpgrades(camp) {
  const pool = ['hearts', 'boots', 'tidewalker', 'sharpened', 'phoenix', 'medic']
    .filter((id) => !camp.upgrades.includes(id));
  camp.upgradeChoices = [];
  while (camp.upgradeChoices.length < 3 && pool.length) {
    camp.upgradeChoices.push(pool.splice(Math.floor(camp.rng() * pool.length), 1)[0]);
  }
  camp.phase = 'upgrade';
  return camp.upgradeChoices;
}

export function applyUpgrade(camp, id) {
  camp.upgrades.push(id);
  for (const p of camp.party) {
    if (id === 'hearts') p.hpBonus += 7;
    if (id === 'boots') p.moveBonus += 1;
    if (id === 'sharpened') p.dmgBonus += 2;
  }
  if (camp.upgrades.includes('medic')) log(camp.battle, 'Field Medic: the party recovers between missions.');
  camp.phase = 'battle';
  startMission(camp, camp.missionIndex + 1);
}
