// Tidebound Emberline — headless campaign simulation for balance testing:
// a greedy hero policy (use ready abilities, take lethal/flanked attacks,
// advance out of the Tide) plays full campaigns against the real enemy AI.
import { chebyshev } from './config.js';
import { newCampaign, startMission, currentUnit, living, reachableTiles, forecastAttack, resolveAttack, useAbility, abilityTargets, moveUnit, endTurn, offerUpgrades, applyUpgrade } from './state.js';
import { enemyTakeTurn } from './ai.js';

function greedyHeroTurn(camp) {
  const b = camp.battle, hero = currentUnit(b);
  if (!hero || hero.kind !== 'hero') return;
  const foes = living(b, 'foe');
  // Ability when it clearly pays.
  if (hero.ability && hero.cd === 0) {
    const targets = abilityTargets(camp, hero);
    if (hero.cls === 'doru' && b.round > 1) { useAbility(camp, hero, null); endTurn(camp); return; }
    if (hero.cls === 'kessa' && targets.length >= 2) { useAbility(camp, hero, null); endTurn(camp); return; }
    if ((hero.cls === 'sari' || hero.cls === 'lena' || hero.cls === 'ivo') && targets.length) {
      targets.sort((a, c) => a.hp - c.hp);
      if (hero.cls !== 'ivo' || targets.length >= 1) { useAbility(camp, hero, targets[0]); endTurn(camp); return; }
    }
  }
  // Move: best reachable tile by attack value, fleeing Tide and meteors.
  const reach = reachableTiles(b, hero);
  let best = { x: hero.x, y: hero.y, score: -Infinity };
  for (const k of reach.keys()) {
    const [x, y] = k.split(',').map(Number);
    const ghost = { ...hero, x, y };
    let score = -Math.min(...foes.map((f) => chebyshev(ghost, f))) * 2;
    if (x <= b.tideColumn) score -= 25;
    if (b.meteors.some((m) => m.x === x && m.y === y)) score -= 40;
    for (const f of foes) if (chebyshev(ghost, f) <= hero.range) {
      const fc = forecastAttack(camp, ghost, f);
      score += fc.dmg * 4 + (fc.lethal ? 80 : 0);
    }
    if (score > best.score) best = { x, y, score };
  }
  if (best.x !== hero.x || best.y !== hero.y) moveUnit(camp, hero, best.x, best.y);
  const inRange = foes.filter((f) => chebyshev(hero, f) <= hero.range);
  if (inRange.length && !b.over) {
    inRange.sort((a, c) => a.hp - c.hp);
    resolveAttack(camp, hero, inRange[0]);
  }
  if (!b.over && currentUnit(b) === hero) endTurn(camp);
}

export function simulateCampaign(seed) {
  const camp = newCampaign(seed);
  const missionResults = [];
  for (let m = 0; m < 3; m++) {
    startMission(camp, m);
    let guard = 0;
    while (!camp.battle.over && guard++ < 600) {
      const active = currentUnit(camp.battle);
      if (!active) break;
      if (active.kind === 'hero') greedyHeroTurn(camp);
      else enemyTakeTurn(camp);
      camp.battle.pendingFx = [];
    }
    missionResults.push({ mission: m + 1, result: camp.battle.over, rounds: camp.battle.round, heroesLeft: living(camp.battle, 'hero').length });
    if (camp.battle.over !== 'won') break;
    if (m < 2) { offerUpgrades(camp); applyUpgrade(camp, camp.upgradeChoices[0]); camp.missionIndex = m; }
  }
  return { seed, missions: missionResults, score: camp.score, kills: camp.kills, upgrades: camp.upgrades };
}

export function simulateMany(seeds) {
  return seeds.map((s) => simulateCampaign(s));
}
