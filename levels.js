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
          c: 1,
          type: "addition",
          symbol: "＋",
          label: "ADD",
          targetStage: 0,
          challenge: { left: 4, op: "+", target: 12 }
        },
        {
          r: 4,
          c: 2,
          type: "subtraction",
          symbol: "−",
          label: "SUB",
          targetStage: 1
        },
        {
          r: 2,
          c: 3,
          type: "multiplication",
          symbol: "×",
          label: "MUL",
          targetStage: 2
        },
        {
          r: 0,
          c: 3,
          type: "checkpoint",
          symbol: "⚑",
          label: "CP",
          bonusPoints: 50
        },
        {
          r: 5,
          c: 2,
          type: "bonus",
          symbol: "★",
          label: "+250",
          bonusPoints: 250
        }
      ],
      mistakePenalty: { scorePenalty: 60, movePenalty: 0, lifePenalty: 1, maxMistakes: 5, maxLives: 3 },
      walls: [
        [1, 0], [4, 4]
      ],
      numbers: mapNumbers([
        [5, 1, 5],  [5, 3, 7],  [5, 4, 9],  [5, 5, 12],
        [4, 0, 3],  [4, 1, 8],  [4, 3, 2],  [4, 5, 14],
        [3, 0, 6],  [3, 2, 4],  [3, 3, 6],  [3, 4, 10], [3, 5, 15],
        [2, 0, 11], [2, 1, 7],  [2, 2, 13], [2, 4, 4],  [2, 5, 16],
        [1, 1, 8],  [1, 2, 12], [1, 3, 9],  [1, 4, 3],  [1, 5, 4],
        [0, 0, 14], [0, 1, 5],  [0, 2, 18], [0, 4, 7]
      ]),
      hazards: {
        spikes: [],
        redTiles: [],
        dangerZones: [
          { r: 5, c: 3, period: 3, warningOn: 0, armedOn: 1 }
        ],
        tempBlocked: [
          { r: 3, c: 4, period: 3, warningOn: 1, blockedOn: 2 }
        ],
        safeTiles: [],
        crumbles: [],
        sentinels: [
          { path: [[1, 1], [1, 2], [2, 2], [2, 1]], index: 0, dir: 1, pattern: "loop" }
        ],
        switches: [],
        gates: []
      }
    },
    {
      id: 4,
      name: "Sequence Matrix",
      subtitle: "Prime → Fibonacci → Hidden Pattern",
      difficulty: "Medium-Hard",
      theme: "Number Sequences",
      rows: 6,
      cols: 6,
      par: 10,
      timeLimit: 120,
      showInitialBriefing: true,
      explainOnRuleChange: true,
      safePathHighlight: false,
      start: { r: 5, c: 0 },
      goal: { r: 0, c: 5 },
      rule: { mode: "PRIME_NUMBERS" },
      ruleStages: [
        { atCount: null, rule: { mode: "PRIME_NUMBERS" } },
        { atCount: null, rule: { mode: "FIBONACCI" } },
        { atCount: null, rule: { mode: "NUMBER_PATTERN", base: 4, step: 4, hidden: true } }
      ],
      specialTiles: [
        { r: 3, c: 1, type: "checkpoint", symbol: "⚑", label: "CHK 1", order: 1, targetStage: 1, bonusPoints: 50 },
        { r: 2, c: 3, type: "checkpoint", symbol: "⚑", label: "CHK 2", order: 2, targetStage: 2, bonusPoints: 75 },
        { r: 4, c: 3, type: "bonus", symbol: "★", label: "+250", bonusPoints: 250 }
      ],
      mistakePenalty: { scorePenalty: 75, movePenalty: 0, lifePenalty: 1, maxMistakes: 5, maxLives: 3 },
      walls: [
        [1, 0], [5, 4]
      ],
      numbers: mapNumbers([
        [5, 1, 2], [5, 2, 5], [5, 3, 9], [5, 5, 15],
        [4, 0, 3], [4, 1, 11], [4, 2, 7], [4, 4, 14], [4, 5, 18],
        [3, 0, 7], [3, 2, 8], [3, 3, 6], [3, 4, 10], [3, 5, 22],
        [2, 0, 15], [2, 1, 3], [2, 2, 5], [2, 4, 8], [2, 5, 14],
        [1, 1, 9], [1, 2, 10], [1, 3, 4], [1, 4, 12], [1, 5, 16],
        [0, 0, 21], [0, 1, 6], [0, 2, 18], [0, 3, 8], [0, 4, 20]
      ]),
      hazards: {
        dangerZones: [
          { r: 3, c: 2, period: 3, warningOn: 0, armedOn: 1 }
        ],
        sentinels: [
          { path: [[1, 1], [1, 2], [2, 2], [2, 1]], index: 0, dir: 1, pattern: "loop" }
        ],
        restrictedZones: [
          { r: 2, c: 4, dr: -1, dc: 0, symbol: "↑" },
          { r: 0, c: 3, dr: 0, dc: 1, symbol: "→" }
        ]
      }
    },
    {
      id: 5,
      name: "Ultimate Arithmetic",
      subtitle: "Even → Odd → ×3 → +, −, × → Prime → Fib",
      difficulty: "Hard",
      theme: "Ultimate Arithmetic Challenge",
      rows: 8,
      cols: 8,
      par: 30,
      timeLimit: 150,
      showInitialBriefing: true,
      explainOnRuleChange: true,
      safePathHighlight: false,
      start: { r: 7, c: 0 },
      goal: { r: 0, c: 7 },
      rule: { mode: "EVEN_NUMBERS" },
      ruleStages: [
        { atCount: null, rule: { mode: "EVEN_NUMBERS" } },
        { atCount: null, rule: { mode: "ODD_NUMBERS" } },
        { atCount: null, rule: { mode: "MULTIPLES", divisor: 3 } },
        {
          atCount: null,
          rule: { mode: "OP_ADDITION" },
          challenges: [{ left: 6, op: "+", target: 14 }]
        },
        {
          atCount: null,
          rule: { mode: "OP_SUBTRACTION" },
          challenges: [{ left: 12, op: "-", target: 5 }]
        },
        {
          atCount: null,
          rule: { mode: "OP_MULTIPLICATION" },
          challenges: [{ left: 4, op: "×", target: 24 }]
        },
        { atCount: null, rule: { mode: "PRIME_NUMBERS" } },
        { atCount: null, rule: { mode: "FIBONACCI" } }
      ],
      specialTiles: [
        { r: 5, c: 2, type: "checkpoint", symbol: "⚑", label: "ODD", order: 1, targetStage: 1, bonusPoints: 60 },
        { r: 7, c: 4, type: "checkpoint", symbol: "⚑", label: "×3", order: 2, targetStage: 2, bonusPoints: 80 },
        {
          r: 5,
          c: 7,
          type: "addition",
          symbol: "＋",
          label: "ADD",
          targetStage: 3,
          challenge: { left: 6, op: "+", target: 14 }
        },
        {
          r: 3,
          c: 7,
          type: "subtraction",
          symbol: "－",
          label: "SUB",
          targetStage: 4,
          challenge: { left: 12, op: "-", target: 5 }
        },
        {
          r: 3,
          c: 5,
          type: "multiplication",
          symbol: "×",
          label: "MUL",
          targetStage: 5,
          challenge: { left: 4, op: "×", target: 24 }
        },
        { r: 2, c: 4, type: "checkpoint", symbol: "⚑", label: "PRIME", order: 3, targetStage: 6, bonusPoints: 100 },
        { r: 1, c: 2, type: "checkpoint", symbol: "⚑", label: "FIB", order: 4, targetStage: 7, bonusPoints: 120 },
        { r: 4, c: 1, type: "bonus", symbol: "★", label: "+500", bonusPoints: 500 }
      ],
      mistakePenalty: { scorePenalty: 100, movePenalty: 0, lifePenalty: 1, maxMistakes: 6, maxLives: 3 },
      walls: [
        [3, 1], [4, 2], [4, 3], [4, 4], [4, 5], [4, 6], [3, 4], [2, 6], [2, 7]
      ],
      numbers: mapNumbers([
        // Stage 1: EVEN NUMBERS -> CP1 (5,2)
        [7, 1, 2], [7, 2, 4], [6, 2, 6],
        [6, 0, 4], [6, 1, 8], [5, 1, 10],
        [5, 0, 7],

        // Stage 2: ODD NUMBERS -> CP2 (7,4)
        [5, 3, 3], [6, 3, 5], [7, 3, 9],
        [5, 4, 7], [6, 4, 11],
        [4, 0, 8],

        // Stage 3: MULTIPLES OF 3 -> +ADD (5,7)
        [7, 5, 6], [6, 5, 9], [6, 6, 12], [5, 6, 15],
        [5, 5, 18], [7, 6, 14],

        // Stages 4-6: Operations (+ADD 8, -SUB 7, xMUL 6)
        [4, 7, 8],
        [3, 6, 7],
        [2, 5, 6],

        // Stage 7: PRIME NUMBERS -> CP3 (2,4) -> CP4 (1,2)
        [2, 3, 7], [2, 2, 11],
        [1, 4, 5], [1, 3, 13],
        [3, 3, 3], [3, 2, 17],
        [2, 1, 9],

        // Stage 8: FIBONACCI -> EXIT (0,7)
        [0, 2, 5], [0, 3, 8], [0, 4, 13], [0, 5, 21], [0, 6, 34],
        [1, 5, 13], [1, 6, 21], [1, 7, 34],
        [0, 1, 10], [0, 0, 12], [1, 0, 4], [1, 1, 6], [2, 0, 14]
      ]),
      hazards: {
        redTiles: [
          [3, 0], [6, 7]
        ],
        dangerZones: [
          { r: 6, c: 1, period: 3, warningOn: 0, armedOn: 1 },
          { r: 6, c: 5, period: 3, warningOn: 1, armedOn: 2 },
          { r: 0, c: 4, period: 3, warningOn: 0, armedOn: 1 }
        ],
        sentinels: [
          { path: [[7, 2], [6, 2], [7, 2]], index: 0, dir: 1, pattern: "pingpong" },
          { path: [[1, 4], [1, 5], [1, 6], [1, 5]], index: 0, dir: 1, pattern: "pingpong" },
          { path: [[3, 2], [3, 3], [2, 3], [2, 2]], index: 0, dir: 1, pattern: "loop" }
        ],
        restrictedZones: [
          { r: 4, c: 7, dr: -1, dc: 0, symbol: "↑" },
          { r: 0, c: 5, dr: 0, dc: 1, symbol: "→" }
        ]
      },
      masterGate: {
        name: "NUMBER MASTER GATE",
        bonusPoints: 500,
        stages: [
          {
            stage: 1,
            type: "EVEN",
            title: "Stage 1 · Even-Number Seal",
            prompt: "Select the EVEN number to unlock Seal 1:",
            hint: "Even numbers divide evenly by 2 (0, 2, 4, 6, 8...).",
            choices: [17, 24, 31, 45],
            answer: 24,
            bonusPoints: 150
          },
          {
            stage: 2,
            type: "MULTIPLICATION",
            title: "Stage 2 · Multiplication Seal",
            prompt: "Solve 7 × 8 = ? to unlock Seal 2:",
            hint: "Multiply 7 × 8 to open the second lock.",
            left: 7,
            right: 8,
            choices: [48, 54, 56, 64],
            answer: 56,
            bonusPoints: 200
          },
          {
            stage: 3,
            type: "PRIME",
            title: "Stage 3 · Prime-Number Seal",
            prompt: "Select the PRIME number to break Seal 3:",
            hint: "Prime numbers > 1 divide only by 1 and themselves.",
            choices: [21, 27, 29, 35],
            answer: 29,
            bonusPoints: 250
          }
        ]
      }
    }
  ];

  NumberPath.LEVELS = LEVELS;
})(window);
