// Tidebound Emberline — three hand-designed missions that form one campaign
// with an ending: cross the river, hold the ford, break the Emberlord.
export const MISSIONS = [
  {
    name: 'Ashen Crossing',
    objective: 'Defeat the Ashen patrol — cross the bridge before the Tide does',
    story: 'The river is the only road east. The Ashen Host holds the bridge, and the Ember Tide is already eating the west bank behind you.',
    grid: [
      '....~~....',
      '.TT.~~.T..',
      '....~~..^.',
      '..^.=...T.',
      '....=..TT.',
      '.T..~~....',
      '....~~.^..',
      '..T.~~....',
    ],
    heroes: [[1, 6], [0, 5], [1, 7], [2, 6], [0, 7]],
    foes: [
      ['raider', 6, 3], ['raider', 7, 5], ['archer', 8, 2],
      ['raider', 8, 6], ['cultist', 9, 4], ['archer', 9, 1],
    ],
  },
  {
    name: 'The Ember Ford',
    objective: 'Break the ford guard — take the high ground, mind the Tide',
    story: 'Hills, Emberwood and a Cinder Brute guard the ford. Every round the Tide scorches another column: the strong ground is the ground that burns.',
    grid: [
      '..T..^^...',
      '.^^..T..T.',
      '....TT....',
      '.T......^.',
      '...~~.....',
      '.^..~~.TT.',
      '....~~....',
      '..T....^^.',
    ],
    heroes: [[0, 6], [1, 7], [0, 7], [1, 6], [2, 7]],
    foes: [
      ['raider', 6, 2], ['brute', 7, 4], ['archer', 8, 1], ['cultist', 8, 5],
      ['raider', 9, 3], ['archer', 9, 6], ['raider', 6, 6],
    ],
  },
  {
    name: "Emberlord's Stand",
    objective: 'Slay the Emberlord — at half health he calls the meteors down',
    story: 'A ruined ring, a throne of scorched stone, and the thing that lit the Tide. When he bleeds, the sky answers: red tiles are where the meteors land.',
    grid: [
      '.R..##..R.',
      '..T....T..',
      '.^..RR..^.',
      '....RR....',
      '.T......T.',
      '..^....^..',
      '.R..TT..R.',
      '..........',
    ],
    heroes: [[3, 7], [1, 7], [4, 7], [5, 7], [7, 7]],
    foes: [
      ['boss', 5, 1], ['cultist', 3, 2], ['cultist', 7, 2],
      ['brute', 4, 3], ['raider', 2, 4], ['raider', 8, 4], ['archer', 5, 0],
    ],
  },
];

export function validateMissions(missions = MISSIONS) {
  const problems = [];
  missions.forEach((m, i) => {
    if (m.grid.length !== 8) problems.push(`mission ${i}: ${m.grid.length} rows`);
    m.grid.forEach((row, y) => { if (row.length !== 10) problems.push(`mission ${i} row ${y}: ${row.length} cols`); });
    if (m.heroes.length !== 5) problems.push(`mission ${i}: ${m.heroes.length} heroes`);
    if (!m.foes.length) problems.push(`mission ${i}: no foes`);
  });
  return problems;
}
