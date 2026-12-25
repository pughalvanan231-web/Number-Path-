/* ==========================================================================
   rules.js — Reusable Mathematical Rules, Scoring & Mistake Penalties
   ========================================================================== */
(function (global) {
  "use strict";

  const NumberPath = (global.NumberPath = global.NumberPath || {});

  const DEFAULT_PENALTY_CONFIG = {
    scorePenalty: 50,
    movePenalty: 0,
    lifePenalty: 1,
    maxMistakes: 5,
    maxLives: 3,
    pointsPerValidNumber: 100,
    pointsPerSafeTile: 20,
    checkpointBonus: 75,
    noMistakesBonus: 300,
    lifeBonusPerLife: 100,
    exitClearBonus: 500
  };

  // ========================================================================
  // Reusable Mathematical Rule Functions (each returns boolean validity)
  // ========================================================================

  function isEven(n) {
    return Number.isInteger(n) && n % 2 === 0;
  }

  function isOdd(n) {
    return Number.isInteger(n) && Math.abs(n) % 2 === 1;
  }

  function isMultipleOf(n, divisor) {
    if (!Number.isInteger(n) || !Number.isInteger(divisor) || divisor === 0) return false;
    return n % divisor === 0;
  }

  function isMultipleOf2(n) {
    return isMultipleOf(n, 2);
  }

  function isMultipleOf3(n) {
    return isMultipleOf(n, 3);
  }

  function isMultipleOf5(n) {
    return isMultipleOf(n, 5);
  }

  function isPrime(n) {
    if (!Number.isInteger(n) || n < 2) return false;
    if (n === 2) return true;
    if (n % 2 === 0) return false;
    for (let d = 3; d * d <= n; d += 2) {
      if (n % d === 0) return false;
    }
    return true;
  }

  function isPerfectSquare(x) {
    if (x < 0 || !Number.isInteger(x)) return false;
    const root = Math.round(Math.sqrt(x));
    return root * root === x;
  }

  function isFibonacci(n) {
    if (!Number.isInteger(n) || n < 0) return false;
    return isPerfectSquare(5 * n * n + 4) || isPerfectSquare(5 * n * n - 4);
  }

  function isAdditionValid(value, prevValue, step = 1) {
    if (!Number.isFinite(value)) return false;
    if (prevValue === -Infinity || prevValue === null || prevValue === undefined) return true;
    return value === prevValue + step;
  }

  function isSubtractionValid(value, prevValue, step = 1) {
    if (!Number.isFinite(value)) return false;
    if (prevValue === -Infinity || prevValue === null || prevValue === undefined) return true;
    return value === prevValue - step;
  }

  function isMultiplicationValid(value, prevValue, factor = 2) {
    if (!Number.isFinite(value)) return false;
    if (prevValue === -Infinity || prevValue === null || prevValue === undefined) return true;
    return value === prevValue * factor;
  }

  function isAscending(value, prevValue) {
    if (!Number.isFinite(value)) return false;
    if (prevValue === -Infinity || prevValue === null || prevValue === undefined) return true;
    return value > prevValue;
  }

  function isNumberPattern(n, step = 4, base = 4) {
    if (!Number.isInteger(n) || !Number.isInteger(step) || step <= 0) return false;
    return n >= base && (n - base) % step === 0;
  }

  function isOperationAnswerValid(challenge, value) {
    if (!challenge || !Number.isFinite(value)) return false;
    if (challenge.op === "+") return challenge.left + value === challenge.target;
    if (challenge.op === "-") return challenge.left - value === challenge.target;
    if (challenge.op === "×" || challenge.op === "*") {
      return challenge.left * value === challenge.target;
    }
    return false;
  }

  /**
   * Unified boolean rule evaluator for any rule descriptor and number value.
   */
  function isNumberValid(rule, value, context = {}) {
    const mode = typeof rule === "string" ? rule : rule.mode;
    const divisor = (typeof rule === "object" && rule.divisor) || context.divisor || 3;
    const step = (typeof rule === "object" && rule.step) || context.step || 4;
    const base = (typeof rule === "object" && rule.base) || context.base || 4;
    const factor = (typeof rule === "object" && rule.factor) || context.factor || 2;
    const prevValue = context.lastValue !== undefined ? context.lastValue : -Infinity;

    switch (mode) {
      case "EVEN_NUMBERS":
        return isEven(value);
      case "ODD_NUMBERS":
        return isOdd(value);
      case "MULTIPLES_OF_2":
        return isMultipleOf2(value);
      case "MULTIPLES_OF_3":
        return isMultipleOf3(value);
      case "MULTIPLES_OF_5":
        return isMultipleOf5(value);
      case "MULTIPLES":
        return isMultipleOf(value, divisor);
      case "PRIME_NUMBERS":
        return isPrime(value);
      case "FIBONACCI":
        return isFibonacci(value);
      case "NUMBER_PATTERN":
        return isNumberPattern(value, step, base);
      case "ADDITION":
        return isAdditionValid(value, prevValue, step);
      case "SUBTRACTION":
        return isSubtractionValid(value, prevValue, step);
      case "MULTIPLICATION":
        return isMultiplicationValid(value, prevValue, factor);
      case "ASCENDING":
        return isAscending(value, prevValue);
      default:
        return true;
    }
  }

  // ========================================================================
  // Rule Metadata & State Management
  // ========================================================================

  function getPenaltyConfig(level) {
    return Object.assign({}, DEFAULT_PENALTY_CONFIG, (level && level.mistakePenalty) || {});
  }

  function getRuleMeta(rule) {
    const mode = typeof rule === "string" ? rule : rule.mode;
    const divisor = (typeof rule === "object" && rule.divisor) || 3;
    const step = (typeof rule === "object" && rule.step) || 2;
    const factor = (typeof rule === "object" && rule.factor) || 2;

    switch (mode) {
      case "EVEN_NUMBERS":
        return {
          label: "EVEN NUMBERS",
          cue: "Walk only on 2, 4, 6, 8, 10...",
          badgeClass: "mode-sequence",
          explanation: "Even numbers divide evenly by 2 and end in 0, 2, 4, 6, or 8.",
          description: "Walk only on even numbers (2, 4, 6, 8, 10...) to reach EXIT."
        };
      case "ODD_NUMBERS":
        return {
          label: "ODD NUMBERS",
          cue: "Walk only on 1, 3, 5, 7, 9...",
          badgeClass: "mode-parity",
          explanation: "Odd numbers are not divisible by 2 and end in 1, 3, 5, 7, or 9.",
          description: "Walk only on odd numbers (1, 3, 5, 7, 9...) to reach EXIT."
        };
      case "MULTIPLES_OF_2":
        return {
          label: "MULTIPLES OF 2",
          cue: "Walk only on 2, 4, 6, 8, 10...",
          badgeClass: "mode-sequence",
          explanation: "Multiples of 2 are all numbers evenly divisible by 2.",
          description: "Walk only on multiples of 2 to reach EXIT."
        };
      case "MULTIPLES_OF_3":
        return {
          label: "MULTIPLES OF 3",
          cue: "Walk only on 3, 6, 9, 12, 15...",
          badgeClass: "mode-target_sum",
          explanation: "Multiples of 3 divide evenly by 3 (like 3, 6, 9, 12, 15...).",
          description: "Walk only on multiples of 3 (3, 6, 9, 12...) to reach EXIT."
        };
      case "MULTIPLES_OF_5":
        return {
          label: "MULTIPLES OF 5",
          cue: "Walk only on 5, 10, 15, 20, 25...",
          badgeClass: "mode-target_sum",
          explanation: "Multiples of 5 always end in 0 or 5.",
          description: "Walk only on multiples of 5 (5, 10, 15, 20...) to reach EXIT."
        };
      case "MULTIPLES":
        return {
          label: "MULTIPLES OF " + divisor,
          cue: "Walk only on " + divisor + ", " + divisor * 2 + ", " + divisor * 3 + "...",
          badgeClass: "mode-target_sum",
          explanation: "Multiples of " + divisor + " divide evenly by " + divisor + " with no remainder.",
          description:
            "Walk only on multiples of " +
            divisor +
            " (" +
            divisor +
            ", " +
            divisor * 2 +
            ", " +
            divisor * 3 +
            "...) to reach EXIT."
        };
      case "PRIME_NUMBERS":
        return {
          label: "PRIME NUMBERS",
          cue: "Walk only on 2, 3, 5, 7, 11, 13...",
          badgeClass: "mode-parity",
          explanation: "Prime numbers are greater than 1 and have only two factors: 1 and themselves (e.g. 2, 3, 5, 7, 11, 13).",
          description: "Walk only on prime numbers (2, 3, 5, 7, 11, 13...) to reach EXIT."
        };
      case "FIBONACCI":
        return {
          label: "FIBONACCI NUMBERS",
          cue: "Walk only on 1, 1, 2, 3, 5, 8, 13...",
          badgeClass: "mode-ascending",
          explanation: "Each Fibonacci number is the sum of the two previous numbers (1, 1, 2, 3, 5, 8, 13...).",
          description: "Walk only on Fibonacci numbers (1, 1, 2, 3, 5, 8, 13...) to reach EXIT."
        };
      case "NUMBER_PATTERN": {
        const pBase = (typeof rule === "object" && rule.base) || 4;
        const pStep = (typeof rule === "object" && rule.step) || 4;
        const isHidden = !!(typeof rule === "object" && rule.hidden);
        const examples = [0, 1, 2, 3, 4].map((k) => pBase + k * pStep).join(", ");
        const clue = [0, 1, 2].map((k) => pBase + k * pStep).join(", ") + ", ?, ?";
        if (isHidden) {
          return {
            label: "HIDDEN PATTERN",
            cue: "Clue: " + clue + " — find the next terms!",
            badgeClass: "mode-target_sum",
            explanation:
              "Hidden sequence clue: " +
              clue +
              ". Each term increases by +" +
              pStep +
              " (" +
              examples +
              "...).",
            description:
              "Deduce the hidden pattern (" +
              clue +
              ") and walk on valid terms (" +
              examples +
              "...) to reach EXIT."
          };
        }
        return {
          label: "NUMBER PATTERN (+" + pStep + ")",
          cue: "Walk only on " + examples + "...",
          badgeClass: "mode-target_sum",
          explanation: "Numbers follow an arithmetic pattern increasing by +" + pStep + " each term (" + examples + ").",
          description: "Identify and walk on the +" + pStep + " number pattern (" + examples + "...) to reach EXIT."
        };
      }
      case "ADDITION":
        return {
          label: "ADD +" + step + " RULE",
          cue: "Each number must equal previous + " + step,
          badgeClass: "mode-sequence",
          explanation: "Add " + step + " to your previous number to find the next valid tile.",
          description: "Step on numbers increasing by +" + step + " at every numbered tile."
        };
      case "SUBTRACTION":
        return {
          label: "SUBTRACT −" + step + " RULE",
          cue: "Each number must equal previous − " + step,
          badgeClass: "mode-target_sum",
          explanation: "Subtract " + step + " from your previous number to find the next valid tile.",
          description: "Step on numbers decreasing by −" + step + " at every numbered tile."
        };
      case "MULTIPLICATION":
        return {
          label: "MULTIPLY ×" + factor + " RULE",
          cue: "Each number must equal previous × " + factor,
          badgeClass: "mode-ascending",
          explanation: "Multiply your previous number by " + factor + " to find the next valid tile.",
          description: "Step on numbers multiplied by ×" + factor + " at every numbered tile."
        };
      case "ASCENDING":
        return {
          label: "ASCENDING ORDER",
          cue: "Each number must be greater than the last",
          badgeClass: "mode-ascending",
          explanation: "Every new number you step on must be strictly larger than the previous one.",
          description: "Each number you step on must be strictly greater than the previous number."
        };
      case "OP_ADDITION":
        return {
          label: "ADDITION (+)",
          cue: "Solve Target = Left + Tile",
          badgeClass: "mode-sequence",
          explanation: "Pick the tile number that adds to the left number to equal the Target.",
          description: "Step on the number that solves the Addition target."
        };
      case "OP_SUBTRACTION":
        return {
          label: "SUBTRACTION (−)",
          cue: "Solve Target = Left − Tile",
          badgeClass: "mode-target_sum",
          explanation: "Pick the tile number subtracted from the left number to equal the Target.",
          description: "Step on the number that solves the Subtraction target."
        };
      case "OP_MULTIPLICATION":
        return {
          label: "MULTIPLICATION (×)",
          cue: "Solve Target = Left × Tile",
          badgeClass: "mode-parity",
          explanation: "Pick the tile number that multiplies with the left number to equal the Target.",
          description: "Step on the number that solves the Multiplication target."
        };
      default:
        return {
          label: "NUMBER RULE",
          cue: "Follow the active rule to EXIT",
          badgeClass: "mode-sequence",
          explanation: "Only step on tiles matching the current mathematical rule.",
          description: "Follow the mathematical rule to reach EXIT."
        };
    }
  }

  function normalizeStages(level) {
    if (Array.isArray(level.ruleStages) && level.ruleStages.length > 0) {
      return level.ruleStages.map((s) => ({
        atCount: s.atCount !== undefined ? s.atCount : null,
        challenges: Array.isArray(s.challenges)
          ? s.challenges.map((ch) => ({ ...ch }))
          : null,
        rule: { ...s.rule }
      }));
    }
    return [{ atCount: 0, challenges: null, rule: { ...(level.rule || { mode: "EVEN_NUMBERS" }) } }];
  }

  function _syncActiveRuleProps(state, rule) {
    state.mode = rule.mode;
    state.divisor = rule.divisor || 3;
    state.step = rule.step || 2;
    state.base = rule.base || 4;
    state.factor = rule.factor || 2;
  }

  function createRuleState(level) {
    const stages = normalizeStages(level);
    const firstRule = stages[0].rule;
    const penalty = getPenaltyConfig(level);
    const state = {
      stages,
      stageIndex: 0,
      challengeIndex: 0,
      mode: firstRule.mode,
      divisor: firstRule.divisor || 3,
      step: firstRule.step || 2,
      base: firstRule.base || 4,
      factor: firstRule.factor || 2,
      lastValue: -Infinity,
      score: 0,
      mistakes: 0,
      lives: penalty.maxLives,
      maxLives: penalty.maxLives,
      penaltyConfig: penalty,
      collectedKeys: [],
      scoredKeys: [],
      activatedOpKeys: [],
      checkpointOrder: 0,
      checkpointsCompleted: 0,
      discoveredInvalidKeys: []
    };
    return state;
  }

  function cloneRuleState(state) {
    return {
      stages: state.stages.map((s) => ({
        atCount: s.atCount,
        challenges: s.challenges ? s.challenges.map((ch) => ({ ...ch })) : null,
        rule: { ...s.rule }
      })),
      stageIndex: state.stageIndex,
      challengeIndex: state.challengeIndex,
      mode: state.mode,
      divisor: state.divisor,
      step: state.step,
      base: state.base,
      factor: state.factor,
      lastValue: state.lastValue,
      score: state.score,
      mistakes: state.mistakes,
      lives: state.lives,
      maxLives: state.maxLives,
      penaltyConfig: { ...state.penaltyConfig },
      collectedKeys: state.collectedKeys.slice(),
      scoredKeys: state.scoredKeys.slice(),
      activatedOpKeys: state.activatedOpKeys.slice(),
      checkpointOrder: state.checkpointOrder || 0,
      checkpointsCompleted: state.checkpointsCompleted || 0,
      discoveredInvalidKeys: state.discoveredInvalidKeys.slice()
    };
  }

  function getActiveRule(ruleState) {
    return ruleState.stages[ruleState.stageIndex].rule;
  }

  function getActiveChallenge(ruleState) {
    const stage = ruleState.stages[ruleState.stageIndex];
    if (!stage || !stage.challenges || stage.challenges.length === 0) return null;
    const idx = Math.min(ruleState.challengeIndex, stage.challenges.length - 1);
    return stage.challenges[idx];
  }

  function getOpTileAt(level, r, c) {
    return getSpecialTileAt(level, r, c);
  }

  function getSpecialTileAt(level, r, c) {
    if (!level) return null;
    if (Array.isArray(level.specialTiles)) {
      const found = level.specialTiles.find((st) => st.r === r && st.c === c);
      if (found) return found;
    }
    if (Array.isArray(level.opTiles)) {
      const op = level.opTiles.find((o) => o.r === r && o.c === c);
      if (op) {
        const inferredType =
          op.symbol === "−" || op.symbol === "-"
            ? "subtraction"
            : op.symbol === "×" || op.symbol === "*"
            ? "multiplication"
            : "addition";
        return { ...op, type: op.type || inferredType };
      }
    }
    return null;
  }

  function isSpecialTileUsed(ruleState, r, c) {
    return ruleState.activatedOpKeys.indexOf(tileKey(r, c)) !== -1;
  }

  function canActivateSpecialTile(ruleState, specialTile) {
    if (!specialTile) return { ok: true, reason: "" };
    if (isSpecialTileUsed(ruleState, specialTile.r, specialTile.c)) {
      return { ok: true, reason: "" };
    }
    if (specialTile.type === "checkpoint" && specialTile.order !== undefined) {
      const expected = (ruleState.checkpointOrder || 0) + 1;
      if (specialTile.order > expected) {
        return {
          ok: false,
          reason: "Sequential Checkpoint: Activate ⚑" + expected + " before ⚑" + specialTile.order + "!"
        };
      }
    }
    return { ok: true, reason: "" };
  }

  function activateOperationTile(ruleState, opTile) {
    return activateSpecialTile(ruleState, opTile);
  }

  function activateSpecialTile(ruleState, specialTile) {
    if (!specialTile) return { activated: false, ruleChanged: false };
    const key = tileKey(specialTile.r, specialTile.c);
    if (ruleState.activatedOpKeys.indexOf(key) !== -1) {
      return { activated: false, ruleChanged: false };
    }
    const check = canActivateSpecialTile(ruleState, specialTile);
    if (!check.ok) {
      return { activated: false, ruleChanged: false, reason: check.reason };
    }
    ruleState.activatedOpKeys.push(key);
    if (specialTile.type === "checkpoint" && specialTile.order !== undefined) {
      ruleState.checkpointOrder = Math.max(ruleState.checkpointOrder || 0, specialTile.order);
    }

    const type = specialTile.type || "addition";
    let ruleChanged = false;
    let previousRule = { ...getActiveRule(ruleState) };
    let newRule = previousRule;

    // 1. Stage switch if targetStage is provided
    if (
      specialTile.targetStage !== undefined &&
      specialTile.targetStage !== ruleState.stageIndex &&
      specialTile.targetStage < ruleState.stages.length
    ) {
      ruleState.stageIndex = specialTile.targetStage;
      ruleState.challengeIndex = 0;
      newRule = { ...getActiveRule(ruleState) };
      _syncActiveRuleProps(ruleState, newRule);
      ruleState.discoveredInvalidKeys = [];
      ruleChanged = true;
    }

    // 2. Direct challenge override (e.g. Addition/Subtraction/Multiplication tile)
    if (specialTile.challenge) {
      const stage = ruleState.stages[ruleState.stageIndex];
      const opModeMap = {
        addition: "OP_ADDITION",
        subtraction: "OP_SUBTRACTION",
        multiplication: "OP_MULTIPLICATION"
      };
      if (opModeMap[type]) {
        stage.rule = { ...stage.rule, mode: opModeMap[type] };
        _syncActiveRuleProps(ruleState, stage.rule);
        newRule = { ...stage.rule };
      }
      stage.challenges = [{ ...specialTile.challenge }];
      ruleState.challengeIndex = 0;
      ruleState.discoveredInvalidKeys = [];
      ruleChanged = true;
    }

    // 3. Points & visual effect metadata
    let pointsAwarded = 0;
    let effectText = "";
    let color = "#38bdf8";
    let isCheckpoint = false;

    if (type === "bonus") {
      pointsAwarded = specialTile.bonusPoints || 250;
      ruleState.score += pointsAwarded;
      effectText = "★ +" + pointsAwarded + " BONUS!";
      color = "#fbbf24";
    } else if (type === "checkpoint") {
      pointsAwarded = specialTile.bonusPoints !== undefined ? specialTile.bonusPoints : 50;
      ruleState.score += pointsAwarded;
      ruleState.checkpointsCompleted = (ruleState.checkpointsCompleted || 0) + 1;
      isCheckpoint = true;
      effectText = specialTile.order !== undefined
        ? "⚑ CHECKPOINT " + specialTile.order + "!"
        : "⚑ CHECKPOINT!";
      color = "#2dd4bf";
    } else if (type === "addition") {
