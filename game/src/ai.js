// Tidebound Emberline — enemy AI: scores every reachable tile by damage it
// can deal, kills it can finish, cover and high ground it can claim, and
// Tide or meteor ground it must flee. Taunt and focus-fire included.
import { chebyshev, tileKey } from './config.js';
import { reachableTiles, forecastAttack, resolveAttack, useAbility, abilityTargets, moveUnit, endTurn, living, terrainAt, isScorched, currentUnit } from './state.js';

function tileScore(camp, foe, x, y, heroes) {
  const b = camp.battle;
  let score = 0;
  const t = terrainAt(b, x, y);
  score += t.cover * 6 + t.height * 8;
  if (isScorched(b, x)) score -= 14;
  if (b.meteors.some((m) => m.x === x && m.y === y)) score -= 30;
  const ghost = { ...foe, x, y };
  for (const h of heroes) {
    if (chebyshev(ghost, h) <= foe.range) {
      const f = forecastAttack(camp, ghost, h);
      score += f.dmg * 3 + (f.lethal ? 60 : 0) + (h.maxHp - h.hp) * 0.7;
      if (f.counter) score -= f.counter.dmg * 1.5;
    }
  }
  const nearest = Math.min(...heroes.map((h) => chebyshev(ghost, h)));
  score -= nearest * (foe.range > 1 ? 1 : 3);
  if (foe.range > 1 && nearest <= 1) score -= 12; // archers keep their distance
  if (foe.hp <= foe.maxHp / 3 && foe.range > 1) score += nearest * 2; // wounded ranged retreat
  return score;
}

export function enemyTakeTurn(camp) {
  const b = camp.battle;
  const foe = currentUnit(b);
  if (!foe || foe.kind !== 'foe' || b.over) return [];
  const fx = [];
  let heroes = living(b, 'hero');
  const taunter = heroes.find((h) => h.status.taunt);
  if (taunter) heroes = [taunter];

  // Spend a ready ability when it catches value.
  if ((foe.cls === 'cultist' || foe.cls === 'brute') && foe.cd === 0) {
    const targets = abilityTargets(camp, foe).filter((h) => heroes.includes(h));
    if (targets.length) {
      targets.sort((a, c) => a.hp - c.hp);
      fx.push(...useAbility(camp, foe, targets[0]));
      if (!b.over) endTurn(camp);
      return fx;
    }
  }

  const reach = reachableTiles(b, foe);
  let best = { x: foe.x, y: foe.y, score: tileScore(camp, foe, foe.x, foe.y, heroes) };
  for (const k of reach.keys()) {
    const [x, y] = k.split(',').map(Number);
    const s = tileScore(camp, foe, x, y, heroes);
    if (s > best.score) best = { x, y, score: s };
  }
  if (best.x !== foe.x || best.y !== foe.y) fx.push(...moveUnit(camp, foe, best.x, best.y));

  const inRange = heroes.filter((h) => chebyshev(foe, h) <= foe.range);
  if (inRange.length && !b.over) {
    inRange.sort((a, c) => {
      const fa = forecastAttack(camp, foe, a), fc = forecastAttack(camp, foe, c);
      return (fc.lethal - fa.lethal) || (a.hp - c.hp);
    });
    fx.push(...resolveAttack(camp, foe, inRange[0]));
  }
  if (!b.over && currentUnit(b) === foe) endTurn(camp);
  return fx;
}

export function describeAi() {
  return 'tile-scored AI: damage, kills, cover, high ground, Tide and meteor avoidance, taunt respect, focus fire';
}
export { tileKey };
