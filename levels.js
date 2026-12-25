/* ==========================================================================
   levels.js — Level 1 Tutorial + 4 Progressive Multi-Stage Levels
   ========================================================================== */
(function (global) {
  "use strict";

  const NumberPath = (global.NumberPath = global.NumberPath || {});

  function mapNumbers(tuples) {
    return tuples.map((item) => ({ r: item[0], c: item[1], value: item[2] }));
  }

  const LEVELS = [
    {
      id: 1,
      name: "Tutorial Trail",
      subtitle: "Easy · Even → Odd → Multiples of 3",
      difficulty: "Easy",
      isTutorial: true,
      unlimitedTime: true,
      rows: 5,
      cols: 5,
      par: 8,
      start: { r: 4, c: 0 },
      goal: { r: 0, c: 4 },
      rule: { mode: "EVEN_NUMBERS" },
      ruleStages: [
        { atCount: 0, rule: { mode: "EVEN_NUMBERS" } },
        { atCount: 2, rule: { mode: "ODD_NUMBERS" } },
        { atCount: 4, rule: { mode: "MULTIPLES_OF_3" } }
      ],
      tutorialPath: [
        [4, 0], [4, 1], [3, 1], [2, 1], [2, 2], [2, 3], [1, 3], [1, 4], [0, 4]
      ],
      mistakePenalty: { scorePenalty: 25, movePenalty: 0, lifePenalty: 1, maxMistakes: 0, maxLives: 3 },
      walls: [],
      numbers: mapNumbers([
        [0, 0, 10], [0, 1, 7],  [0, 2, 14], [0, 3, 8],
        [1, 0, 3],  [1, 1, 16], [1, 2, 11], [1, 3, 12], [1, 4, 15],
        [2, 0, 8],  [2, 1, 5],  [2, 2, 7],  [2, 3, 9],  [2, 4, 10],
        [3, 0, 5],  [3, 1, 4],  [3, 2, 6],  [3, 3, 13], [3, 4, 11],
        [4, 1, 2],  [4, 2, 11], [4, 3, 14], [4, 4, 7]
      ]),
      hazards: {
        spikes: [],
        crumbles: [],
        sentinels: [],
        switches: [],
        gates: []
      }
    },
    {
      id: 2,
      name: "Hazard Shift",
      subtitle: "Even → ×3 → Odd · Hazards",
      difficulty: "Easy–Medium",
      safePathHighlight: true,
      rows: 6,
      cols: 6,
      par: 12,
      timeLimit: 90,
      start: { r: 5, c: 0 },
      goal: { r: 0, c: 5 },
      rule: { mode: "EVEN_NUMBERS" },
      ruleStages: [
        { atCount: 0, rule: { mode: "EVEN_NUMBERS" } },
        { atCount: 2, rule: { mode: "MULTIPLES_OF_3" } },
        { atCount: 4, rule: { mode: "ODD_NUMBERS" } }
      ],
      mistakePenalty: { scorePenalty: 50, movePenalty: 0, lifePenalty: 1, maxMistakes: 5, maxLives: 3 },
      walls: [],
      numbers: mapNumbers([
        [5, 1, 2],  [5, 2, 7],  [5, 4, 8],  [5, 5, 10],
        [4, 1, 4],  [4, 2, 6],  [4, 3, 12], [4, 5, 14],
        [3, 1, 6],  [3, 2, 9],  [3, 3, 15], [3, 4, 11], [3, 5, 13],
        [2, 0, 12], [2, 1, 8],  [2, 2, 5],  [2, 4, 9],  [2, 5, 17],
        [1, 0, 14], [1, 2, 18], [1, 3, 7],  [1, 4, 15],
        [0, 0, 16], [0, 1, 21], [0, 2, 13], [0, 4, 11]
      ]),
      hazards: {
        spikes: [],
        redTiles: [
          [4, 0], [1, 1], [4, 4], [1, 5]
        ],
        dangerZones: [
          { r: 3, c: 2, period: 3, warningOn: 0, armedOn: 1 },
          { r: 1, c: 3, period: 3, warningOn: 1, armedOn: 2 },
          { r: 2, c: 4, period: 3, warningOn: 0, armedOn: 1 }
        ],
        safeTiles: [
          [3, 0], [2, 3], [0, 3], [5, 3]
        ],
        crumbles: [],
        sentinels: [
          { path: [[2, 0], [2, 1], [2, 2], [2, 1]], index: 0, dir: 1 },
          { path: [[4, 2], [4, 3], [3, 3], [4, 3]], index: 0, dir: 1 }
        ],
        switches: [],
        gates: []
      }
    },
    {
      id: 3,
      name: "Operation Vault",
      subtitle: "Addition → Subtraction → Multiply",
      difficulty: "Medium",
      safePathHighlight: true,
      rows: 6,
      cols: 6,
      par: 10,
      timeLimit: 110,
      start: { r: 5, c: 0 },
      goal: { r: 0, c: 5 },
      rule: { mode: "OP_ADDITION" },
      ruleStages: [
        {
          atCount: 0,
          rule: { mode: "OP_ADDITION" },
          challenges: [
            { left: 5, op: "+", target: 10 },
            { left: 4, op: "+", target: 12 }
          ]
        },
        {
          atCount: null,
          rule: { mode: "OP_SUBTRACTION" },
          challenges: [
            { left: 8, op: "-", target: 4 },
            { left: 11, op: "-", target: 5 }
          ]
        },
        {
          atCount: null,
          rule: { mode: "OP_MULTIPLICATION" },
          challenges: [
            { left: 3, op: "×", target: 12 },
            { left: 6, op: "×", target: 18 },
            { left: 5, op: "×", target: 20 }
          ]
        }
      ],
      specialTiles: [
        {
          r: 3,
