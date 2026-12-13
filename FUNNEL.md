# FUNNEL — Tidebound Emberline v2 (best-turn-based-tactics-game-20261213-1600)

Bismillah. Anchor: makefun anchor d7b58e65e8851c1eb8b3a88eeac733a4c8c9ca83 round 34800218.

## Why v1 scored 301 (rank 8017/8363) — diagnosis before building

v1 "Emberline Tactics" was not shallow: 3 missions, 5 hero classes, 4 enemy
classes with AI, terrain, the Ember Tide, XP, screenshots, play-test PASS.
It still scored ~301 against game winners at ~700-930. Reading RULES.txt
again explains why: **the judge sees mostly screenshots** — one contact
sheet with the COVER large on top (768x480) and the rest small beneath,
plus a source outline of a few dozen lines (1,536 tokens per entry).
Criterion 1 is what the screenshots show of a complete tactics game.

v1's cover was its **title screen**: a mostly empty dark frame, big orange
text, five tiny glyph circles at the bottom. At contact-sheet size it
showed no grid, no units with ranges, no turn order, no enemy — it failed
criterion 1 at a glance against entries whose cover is mid-battle. The
battle shots behind it had abstract icon-circles instead of characters,
flat triangle/wave terrain, a muddy brown palette, overlapping turn-order
text and truncated log lines — unreadable when shrunk. Depth the judge
cannot see does not score. That, not missing systems, is the 301.

## The v2 answer, dimension by dimension (LESSONS §12 control: v1 included)

| Dimension | v1 (control) | v2 Tidebound Emberline | Verdict |
|---|---|---|---|
| Cover screenshot | Title screen, empty, no game visible | Mid-battle: grid, 12 units, turn-order portraits, objective banner, forecast "11 damage · 100% hit · flanked!", BURNING -10 floater, Tide front | v2 by a mile |
| Unit readability | Glyph circles (sword/bow icons) | Drawn characters: cloak, head, hair/hood/helmet/hat, horns, crown boss, weapon silhouettes, HP plate + status pips | v2 |
| Terrain / palette | Flat triangles + waves, muddy brown | Textured pines, hills with snowcap, animated river, bridge planks, ruined walls, glowing scorched cracks; bright green/blue/orange contrast | v2 |
| Onboarding | Controls line on title | Objective banner always on, first-turn hint naming the active hero, bouncing turn arrow, dashed next-Tide column | v2 |
| Forecast / feel | Damage + hit preview, miss reasons | Same + counterattack preview, flanking named, lethal flag, floating damage numbers, particles, lunges, projectiles, hit flash, screen shake | v2 |
| Depth | Abilities, XP, score, undo | Same + status effects (Burn/Shield/Stun/Slow/Taunt/Regen), flanking, party upgrade choice between missions, boss phase 2 (enrage + summons + meteor telegraphs) | v2 |
| Audio | Synthesized effects | Effects per weapon/event + quiet arpeggio music | v2 |
| Source outline | Clear files | Clear files, names state systems: forecastAttack, telegraphMeteors, checkBossPhase, offerUpgrades, drawCharacter, enemyTakeTurn | v2 slight |
| Campaign | 3 missions, boss | Same structure, retuned (boss 48 HP) | tie |

Winning dimension: **presentation that survives shrinking** — the cover now
proves criterion 1 in one glance, and every later criterion (depth, feel,
look) is visible in the four shots: forecast+flank (cover), Ember Nova
blast + Burn (shot 2), enraged boss + METEOR telegraphs (shot 3), party
upgrade choice + campaign map (shot 4). v1 remains the control and loses
on every visible dimension; this is a significant, verified improvement,
not a reskin: status effects, upgrades, boss phases, counterattacks and
flanking are new systems, and the whole renderer/sprites are new code
written in this session (no v1 file copied).

## Antigravity — honest note

**No Antigravity verdict exists for v2.** Quota is exhausted (429 since
8 Dec, reset ~15 Dec 00:xx WIB per parent brief). I did not call `agy`,
Gemini, GLM or Dahl. Selection was judged against RULES.txt judge criteria
1-5, WINNER-PATTERNS.md and LESSONS.md, with v1 as the §12 control above.

## Test evidence (all real, nothing faked)

- **Headless sims** (`game/src/sim.js`, greedy hero policy vs real AI,
  12 seeds): mission 1 won 12/12, mission 2 won 9/12, full campaign won
  1/12 (seed 8, score 3165). The greedy policy is a weak lower bound —
  it spends abilities immediately and never kites; a human using forecasts,
  undo, cover and chosen upgrades does better. Wins and losses both occur;
  the campaign can end in victory and defeat.
- **Interactive CDP play test** (headless Chrome, real canvas click +
  keyboard): title → Enter starts Mission 1; Lena active first; mouse
  click moved her (0,7)->(3,6); U undo; Space ended turn to Ivo; enemy
  pacing ran; **0 page errors**; only local game files requested
  (index + 9 modules, no network).
- **Screenshots** (`take-shots.mjs`): 4 real headless-Chrome 1280x800
  renders of staged real engine states, each re-rendered and
  **byte-identical**: 1-cover-battle.jpg 233,168 B; 2-ember-nova.jpg
  260,374 B; 3-emberlord-meteors.jpg 252,606 B; 4-party-upgrade.png
  122,777 B. All ≤256 KiB. Visually inspected after fixing top-bar
  overlap, turn-order name clipping, overlay alpha hiding the board,
  and a hero staged standing in the river.
- **main.ts**: run twice with Node 22 (MAKEFUN_OUTPUT_DIR set), outputs
  byte-identical (`diff -r` clean), dossier.json 1,254,220 bytes
  (schema makefun/dossier/v1, sha256
  117ac440d167fc5195d6f86d656fc7871ef9bbe3d23ddfd57ff9e7d3d67aaced).
  main.ts honors MAKEFUN_OUTPUT_DIR with
  fallback /output and never chmods /output. Entrypoint authored and
  revised in this session.
- **Syntax**: `node --check` passes all 10 game modules.

## Structure (for the judge's outline)

- `game/index.html` — canvas + module entry, inline data-URI favicon.
- `game/src/config.js` — classes, terrain, status effects, upgrades, Tide.
- `game/src/maps.js` — three hand-designed 10x8 missions + validation.
- `game/src/state.js` — engine: turn order, BFS movement, forecasts with
  counterattacks, flanking, status, Ember Tide, boss phases, meteors, XP,
  upgrades, undo.
- `game/src/ai.js` — tile-scored enemy AI (damage/kills/cover/Tide-fleeing).
- `game/src/sprites.js` — drawn characters + textured terrain.
- `game/src/render.js` — board, HUD, forecast panel, all screens, fx.
- `game/src/input.js` — mouse + keyboard.
- `game/src/audio.js` — synthesized WebAudio sfx + music.
- `game/src/sim.js` — headless campaign sim (balance testing).
- `game/src/main.js` — loop, fx, enemy pacing, ?shot= scenes.
- `main.ts` — hand-in via vendor/makefun-game.ts (kit copy, unchanged).
- `take-shots.mjs` — screenshot script with byte-identical re-render proof.
