# Tidebound Emberline

[![Make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![Rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Namskuy/tidebound-emberline/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![Reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Namskuy/tidebound-emberline/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game built for the [Make.fun bounty "Make the best turn-based tactics game"](https://make.fun/c/best-turn-based-tactics-game-20261213-1600).

**The game:** five heroes — Bladewarden Kessa, Longshot Ivo, Embermystic Sari, Bulwark Doru and Skirmisher Lena — fight the Ashen Host across three hand-designed missions that form one campaign with an ending: Ashen Crossing, The Ember Ford, and the Emberlord's Stand. A grid, units with moves and ranges, a visible speed-ordered turn order with portraits, and an enemy force to defeat on maps that end.

**The twist:** the Ember Tide. Every round a tide of fire scorches one more column of the board (the dashed column is next). Scorched ground burns any unit standing on it for 2 HP — but attacks launched from it deal +2 damage. Positioning is never free: the board itself changes under your feet, and every round re-prices every tile.

**Depth:** five hero classes with cooldown abilities (Whirlwind, Piercing Shot, Ember Nova, Stonewall, Shadowstep), status effects (Burn, Shield, Stun, Slow, Taunt, Regen), flanking, high ground and Emberwood cover, attack forecasts that name every modifier plus the counterattack and why a shot missed, a tile-scoring enemy AI (damage, kills, cover, fleeing the Tide), a two-phase boss who enrages, summons raiders and telegraphs meteors, XP and levels that carry between missions, a choice of party upgrades between missions, move undo, and a score per mission.

**Feel:** drawn character sprites with distinct silhouettes, textured terrain, floating damage numbers, particles, attack lunges, projectiles, hit flashes, screen shake, and synthesized WebAudio effects plus a quiet arpeggio. An objective banner and first-turn hints onboard you in seconds.

**Play it:** serve `game/` with any static server and open `game/index.html` in desktop Chrome. Mouse and keyboard (arrows/WSD cursor, Enter select, A ability, Space end turn, U undo, Tab cycle, H help, P pause, M mute). Everything is static files — no network request, all art drawn on canvas, all sound synthesized.

**Hand-in:** `main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's `vendor/makefun-game.ts`. The cover screenshot is a real mid-battle moment: forecast, flanking, a burning raider and the Tide front all readable at a glance.
