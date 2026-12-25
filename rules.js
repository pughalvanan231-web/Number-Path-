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
      pointsAwarded = 30;
      ruleState.score += pointsAwarded;
      effectText = "＋ ADDITION!";
      color = "#38bdf8";
    } else if (type === "subtraction") {
      pointsAwarded = 30;
      ruleState.score += pointsAwarded;
      effectText = "－ SUBTRACTION!";
      color = "#fb923c";
    } else if (type === "multiplication") {
      pointsAwarded = 30;
      ruleState.score += pointsAwarded;
      effectText = "× MULTIPLY!";
      color = "#c084fc";
    }

    return {
      activated: true,
      type,
      ruleChanged,
      previousRule,
      newRule,
      isCheckpoint,
      pointsAwarded,
      effectText,
      color,
      stageNumber: ruleState.stageIndex + 1,
      totalStages: ruleState.stages.length
    };
  }

  function getStageInfo(ruleState) {
    const totalStages = ruleState.stages.length;
    const stageIndex = ruleState.stageIndex;
    const nextStage = stageIndex + 1 < totalStages ? ruleState.stages[stageIndex + 1] : null;
    const collectedCount = ruleState.collectedKeys.length;
    const hasCountShift = nextStage && nextStage.atCount !== null;
    return {
      stageIndex,
      stageNumber: stageIndex + 1,
      totalStages,
      nextAtCount: hasCountShift ? nextStage.atCount : null,
      remainingToShift: hasCountShift ? Math.max(0, nextStage.atCount - collectedCount) : 0,
      shiftByOpTile: Boolean(nextStage && nextStage.atCount === null)
    };
  }

  function getNewlyValidTiles(ruleState, level) {
    if (!level || !level.numbers) return [];
    return level.numbers
      .filter((n) => !isCollected(ruleState, n.r, n.c) && canStepOnNumber(ruleState, n).ok)
      .map((n) => ({ r: n.r, c: n.c, value: n.value }));
  }

  function tileKey(r, c) {
    return r + "," + c;
  }

  function isCollected(ruleState, r, c) {
    return ruleState.collectedKeys.indexOf(tileKey(r, c)) !== -1;
  }

  function isDiscoveredInvalid(ruleState, r, c) {
    return ruleState.discoveredInvalidKeys.indexOf(tileKey(r, c)) !== -1;
  }

  function getInvalidReason(ruleState, val) {
    switch (ruleState.mode) {
      case "EVEN_NUMBERS":
        return val + " is not an Even number!";
      case "ODD_NUMBERS":
        return val + " is not an Odd number!";
      case "MULTIPLES_OF_2":
        return val + " is not a multiple of 2!";
      case "MULTIPLES_OF_3":
        return val + " is not a multiple of 3!";
      case "MULTIPLES_OF_5":
        return val + " is not a multiple of 5!";
      case "MULTIPLES":
        return val + " is not a multiple of " + ruleState.divisor + "!";
      case "PRIME_NUMBERS":
        return val + " is not a Prime number!";
      case "FIBONACCI":
        return val + " is not a Fibonacci number!";
      case "NUMBER_PATTERN":
        return val + " is not in the +" + ruleState.step + " pattern!";
      case "ADDITION":
        return "Need " + (ruleState.lastValue + ruleState.step) + " (+" + ruleState.step + ")!";
      case "SUBTRACTION":
        return "Need " + (ruleState.lastValue - ruleState.step) + " (−" + ruleState.step + ")!";
      case "MULTIPLICATION":
        return "Need " + (ruleState.lastValue * ruleState.factor) + " (×" + ruleState.factor + ")!";
      case "ASCENDING":
        return val + " must be greater than " + ruleState.lastValue + "!";
      case "OP_ADDITION":
      case "OP_SUBTRACTION":
      case "OP_MULTIPLICATION": {
        const ch = getActiveChallenge(ruleState);
        if (ch) {
          return ch.left + " " + ch.op + " " + val + " ≠ " + ch.target + "!";
        }
        return val + " does not solve the target!";
      }
      default:
        return val + " violates the active rule!";
    }
  }

  function canStepOnNumber(ruleState, numberTile) {
    if (!numberTile) return { ok: true };
    if (isCollected(ruleState, numberTile.r, numberTile.c)) {
      return { ok: true };
    }

    if (
      ruleState.mode === "OP_ADDITION" ||
      ruleState.mode === "OP_SUBTRACTION" ||
      ruleState.mode === "OP_MULTIPLICATION"
    ) {
      const ch = getActiveChallenge(ruleState);
      if (ch && !isOperationAnswerValid(ch, numberTile.value)) {
        return { ok: false, reason: getInvalidReason(ruleState, numberTile.value) };
      }
      return { ok: true };
    }

    const valid = isNumberValid(ruleState, numberTile.value, ruleState);
    if (!valid) {
      return { ok: false, reason: getInvalidReason(ruleState, numberTile.value) };
    }
    return { ok: true };
  }

  function applyNumberTile(ruleState, numberTile) {
    if (!numberTile) {
      return { newlyCollected: false, pointsAwarded: 0, ruleChanged: false };
    }
    const key = tileKey(numberTile.r, numberTile.c);
    if (ruleState.collectedKeys.indexOf(key) !== -1) {
      return { newlyCollected: false, pointsAwarded: 0, ruleChanged: false };
    }

    ruleState.collectedKeys.push(key);
    ruleState.lastValue = numberTile.value;

    const stage = ruleState.stages[ruleState.stageIndex];
    if (stage && stage.challenges && ruleState.challengeIndex < stage.challenges.length - 1) {
      ruleState.challengeIndex += 1;
    }

    let pointsAwarded = 0;
    if (ruleState.scoredKeys.indexOf(key) === -1) {
      ruleState.scoredKeys.push(key);
      pointsAwarded = ruleState.penaltyConfig.pointsPerValidNumber;
      ruleState.score += pointsAwarded;
    }

    // Check predefined count-based checkpoint stage transitions
    let ruleChanged = false;
    let previousRule = null;
    let newRule = null;
    const collectedCount = ruleState.collectedKeys.length;
    let nextIdx = ruleState.stageIndex;
    for (let i = ruleState.stageIndex + 1; i < ruleState.stages.length; i += 1) {
      if (ruleState.stages[i].atCount !== null && collectedCount >= ruleState.stages[i].atCount) {
        nextIdx = i;
      }
    }

    let checkpointBonus = 0;
    if (nextIdx !== ruleState.stageIndex) {
      previousRule = { ...getActiveRule(ruleState) };
      ruleState.stageIndex = nextIdx;
      ruleState.challengeIndex = 0;
      ruleState.checkpointsCompleted = (ruleState.checkpointsCompleted || 0) + 1;
      checkpointBonus = ruleState.penaltyConfig.checkpointBonus || 75;
      ruleState.score += checkpointBonus;
      newRule = { ...getActiveRule(ruleState) };
      _syncActiveRuleProps(ruleState, newRule);
      ruleState.discoveredInvalidKeys = [];
      ruleChanged = true;
    }

    return {
      newlyCollected: true,
      pointsAwarded,
      checkpointBonus,
      ruleChanged,
      previousRule,
      newRule,
      stageNumber: ruleState.stageIndex + 1,
      totalStages: ruleState.stages.length
    };
  }

  function applySafeTileScore(ruleState, r, c) {
    const key = tileKey(r, c);
    if (ruleState.scoredKeys.indexOf(key) !== -1) return 0;
    ruleState.scoredKeys.push(key);
    const pts = ruleState.penaltyConfig.pointsPerSafeTile;
    ruleState.score += pts;
    return pts;
  }

  function applyMistakePenalty(ruleState, r, c) {
    const key = tileKey(r, c);
    if (r !== undefined && c !== undefined && ruleState.discoveredInvalidKeys.indexOf(key) === -1) {
      ruleState.discoveredInvalidKeys.push(key);
    }

    const penalty = ruleState.penaltyConfig;
    ruleState.mistakes += 1;
    ruleState.score = Math.max(0, ruleState.score - penalty.scorePenalty);

    const lifePen = penalty.lifePenalty !== undefined ? penalty.lifePenalty : 0;
    const lifeResult =
      lifePen > 0
        ? applyLifePenalty(ruleState, lifePen)
        : { lives: ruleState.lives, maxLives: ruleState.maxLives, outOfLives: false };

    const exceeded = penalty.maxMistakes > 0 && ruleState.mistakes >= penalty.maxMistakes;
    return {
      scorePenalty: penalty.scorePenalty,
      movePenalty: penalty.movePenalty,
      lifePenalty: lifePen,
      lives: lifeResult.lives,
      maxLives: lifeResult.maxLives,
      outOfLives: lifeResult.outOfLives,
      mistakes: ruleState.mistakes,
      maxMistakes: penalty.maxMistakes,
      exceeded
    };
  }

  function applyLifePenalty(ruleState, amount = 1) {
    ruleState.lives = Math.max(0, ruleState.lives - amount);
    return {
      lives: ruleState.lives,
      maxLives: ruleState.maxLives,
      outOfLives: ruleState.lives <= 0
    };
  }

  function getCheckpointProgress(ruleState, level) {
    if (!ruleState) return { completed: 0, total: 0 };
    const specialCps =
      level && Array.isArray(level.specialTiles)
        ? level.specialTiles.filter((st) => st.type === "checkpoint")
        : [];
    if (specialCps.length > 0) {
      const completed = specialCps.filter((st) =>
        isSpecialTileUsed(ruleState, st.r, st.c)
      ).length;
      return { completed, total: specialCps.length };
    }
    const totalStages = ruleState.stages ? ruleState.stages.length : 1;
    const totalCount = Math.max(0, totalStages - 1);
    const completedCount = Math.min(totalCount, ruleState.checkpointsCompleted || 0);
    return { completed: completedCount, total: totalCount };
  }

  function isGoalUnlocked() {
    return true;
  }

  function getProgressText(ruleState) {
    switch (ruleState.mode) {
      case "EVEN_NUMBERS":
        return "Valid: 2, 4, 6, 8, 10... → EXIT";
      case "ODD_NUMBERS":
        return "Valid: 1, 3, 5, 7, 9... → EXIT";
      case "MULTIPLES_OF_2":
        return "Valid: Multiples of 2 → EXIT";
      case "MULTIPLES_OF_3":
        return "Valid: Multiples of 3 → EXIT";
      case "MULTIPLES_OF_5":
        return "Valid: Multiples of 5 → EXIT";
      case "MULTIPLES":
        return "Valid: Multiples of " + ruleState.divisor + " → EXIT";
      case "PRIME_NUMBERS":
        return "Valid: 2, 3, 5, 7, 11... → EXIT";
      case "FIBONACCI":
        return "Valid: 1, 1, 2, 3, 5, 8, 13... → EXIT";
      case "NUMBER_PATTERN": {
        const examples = [0, 1, 2, 3, 4].map((k) => ruleState.base + k * ruleState.step).join(", ");
        return "Valid: " + examples + "... → EXIT";
      }
      case "ADDITION":
        return ruleState.lastValue === -Infinity
          ? "Pick start number (+" + ruleState.step + ")"
          : "Next: " + (ruleState.lastValue + ruleState.step);
      case "SUBTRACTION":
        return ruleState.lastValue === -Infinity
          ? "Pick start number (−" + ruleState.step + ")"
          : "Next: " + (ruleState.lastValue - ruleState.step);
      case "MULTIPLICATION":
        return ruleState.lastValue === -Infinity
          ? "Pick start number (×" + ruleState.factor + ")"
          : "Next: " + (ruleState.lastValue * ruleState.factor);
      case "ASCENDING":
        return ruleState.lastValue === -Infinity
          ? "Pick any starting number → EXIT"
          : "Last: " + ruleState.lastValue + " (Next > " + ruleState.lastValue + ")";
      case "OP_ADDITION":
      case "OP_SUBTRACTION":
      case "OP_MULTIPLICATION": {
        const ch = getActiveChallenge(ruleState);
        return ch
          ? "Target = " + ch.target + " (" + ch.left + " " + ch.op + " ? = " + ch.target + ")"
          : "Reach EXIT";
      }
      default:
        return "Reach EXIT";
    }
  }

  function formatTileValue(_mode, value) {
    return String(value);
  }

  // ========================================================================
  // In-Engine BFS Solvability Validator & Impossible-Board Guard
  // ========================================================================

  const PRIMES_POOL = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53];
  const FIB_POOL = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144];

  function generateValidValueForRule(rule, prevValue, stepIndex = 0) {
    const mode = typeof rule === "string" ? rule : rule.mode;
    const divisor = (typeof rule === "object" && rule.divisor) || 3;
    const step = (typeof rule === "object" && rule.step) || 2;
    const factor = (typeof rule === "object" && rule.factor) || 2;
    const basePrev = prevValue === -Infinity || prevValue === undefined ? null : prevValue;

    switch (mode) {
      case "EVEN_NUMBERS":
      case "MULTIPLES_OF_2":
        return 2 + (stepIndex % 12) * 2;
      case "ODD_NUMBERS":
        return 1 + (stepIndex % 12) * 2;
      case "MULTIPLES_OF_3":
        return 3 + (stepIndex % 12) * 3;
      case "MULTIPLES_OF_5":
        return 5 + (stepIndex % 12) * 5;
      case "MULTIPLES":
        return divisor + (stepIndex % 12) * divisor;
      case "PRIME_NUMBERS":
        return PRIMES_POOL[stepIndex % PRIMES_POOL.length];
      case "FIBONACCI":
        return FIB_POOL[stepIndex % FIB_POOL.length];
      case "NUMBER_PATTERN": {
        const pBase = (typeof rule === "object" && rule.base) || 4;
        const pStep = (typeof rule === "object" && rule.step) || 4;
        return pBase + (stepIndex % 10) * pStep;
      }
      case "ADDITION":
        return basePrev === null ? 2 : basePrev + step;
      case "SUBTRACTION":
        return basePrev === null ? 30 : basePrev - step;
      case "MULTIPLICATION":
        return basePrev === null ? 2 : basePrev * factor;
      case "ASCENDING":
        return basePrev === null ? 2 : basePrev + 3;
      default:
        return 2 + stepIndex * 2;
    }
  }

  function verifyLevelSolvable(level, maxStates = 120000, options = {}) {
    if (!level || !level.start || !level.goal) {
      return { solvable: false, minMoves: null, path: [] };
    }

    const rows = level.rows;
    const cols = level.cols;
    const start = options.startPos || level.start;
    const goal = level.goal;

    if (
      start.r < 0 || start.r >= rows || start.c < 0 || start.c >= cols ||
      goal.r < 0 || goal.r >= rows || goal.c < 0 || goal.c >= cols
    ) {
      return { solvable: false, minMoves: null, path: [] };
    }

    const wallSet = new Set((level.walls || []).map((w) => w[0] + "," + w[1]));
    if (wallSet.has(start.r + "," + start.c) || wallSet.has(goal.r + "," + goal.c)) {
      return { solvable: false, minMoves: null, path: [] };
    }

    const numMap = new Map();
    (level.numbers || []).forEach((n) => numMap.set(n.r + "," + n.c, n));

    const Hazards = NumberPath.Hazards;
    const initRule = options.initialRuleState
      ? cloneRuleState(options.initialRuleState)
      : createRuleState(level);
    const initHazard = options.initialHazardState
      ? Hazards.cloneHazardState(options.initialHazardState)
      : Hazards
      ? Hazards.createHazardState(level)
      : null;
    const initMoves = options.initialMoves || 0;

    function serializeState(r, c, moves, rState, hState) {
      const brokenKey = hState
        ? hState.crumbles.map((cr) => (cr.broken ? "1" : "0")).join("")
        : "";
      const gateKey = hState
        ? hState.gates.map((g) => (g.open ? "1" : "0")).join("")
        : "";
      const sentKey = hState
        ? hState.sentinels.map((s) => s.index + ":" + s.dir).join(",")
        : "";
      const collectedKey = rState.collectedKeys.slice().sort().join(";");
      const lastKey =
        rState.mode === "ASCENDING" ||
        rState.mode === "ADDITION" ||
        rState.mode === "SUBTRACTION" ||
        rState.mode === "MULTIPLICATION"
          ? String(rState.lastValue)
          : "";
      return [
        r,
        c,
        moves % 6,
        rState.stageIndex,
        rState.challengeIndex,
        rState.checkpointOrder || 0,
        lastKey,
        collectedKey,
        rState.activatedOpKeys.join(";"),
        brokenKey,
        gateKey,
        sentKey
      ].join("|");
    }

    const queue = [
      {
        r: start.r,
        c: start.c,
        moves: initMoves,
        ruleState: initRule,
        hazardState: initHazard,
        path: [{ r: start.r, c: start.c }]
      }
    ];
    const visited = new Set([serializeState(start.r, start.c, initMoves, initRule, initHazard)]);
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1]
    ];

    function heuristicScore(node) {
      const dist = Math.abs(goal.r - node.r) + Math.abs(goal.c - node.c);
      return (
        node.ruleState.stageIndex * 250 +
        (node.ruleState.checkpointOrder || 0) * 150 -
        dist * 3 -
        node.moves * 0.25
      );
    }

    function pqPush(heap, node) {
      node._prio = heuristicScore(node);
      heap.push(node);
      let idx = heap.length - 1;
      while (idx > 0) {
        const p = (idx - 1) >> 1;
        if (heap[p]._prio >= heap[idx]._prio) break;
        const tmp = heap[p];
        heap[p] = heap[idx];
        heap[idx] = tmp;
        idx = p;
      }
    }

    function pqPop(heap) {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length > 0) {
        heap[0] = last;
        let idx = 0;
        const len = heap.length;
        while (true) {
          let best = idx;
          const l = idx * 2 + 1;
          const r = idx * 2 + 2;
          if (l < len && heap[l]._prio > heap[best]._prio) best = l;
          if (r < len && heap[r]._prio > heap[best]._prio) best = r;
          if (best === idx) break;
          const tmp = heap[idx];
          heap[idx] = heap[best];
          heap[best] = tmp;
          idx = best;
        }
      }
      return top;
    }

    let head = 0;
    let expansions = 0;
    let heap = null;
    const FIFO_LIMIT = 3500;

    while ((heap ? heap.length > 0 : head < queue.length) && expansions < maxStates) {
      if (!heap && expansions >= FIFO_LIMIT) {
        heap = [];
        for (let k = head; k < queue.length; k += 1) {
          pqPush(heap, queue[k]);
        }
        queue.length = 0;
      }
      const cur = heap ? pqPop(heap) : queue[head++];
      expansions += 1;
      for (let i = 0; i < dirs.length; i += 1) {
        const nr = cur.r + dirs[i][0];
        const nc = cur.c + dirs[i][1];
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;

        if (
          Hazards &&
          cur.hazardState &&
          Hazards.canLeaveRestrictedZone &&
          !Hazards.canLeaveRestrictedZone(cur.hazardState, cur.r, cur.c, dirs[i][0], dirs[i][1]).ok
        ) {
          continue;
        }

        const key = nr + "," + nc;
        if (wallSet.has(key)) continue;
        const nextMoves = cur.moves + 1;
        if (Hazards && cur.hazardState && Hazards.isTileBlocked(cur.hazardState, nr, nc, nextMoves).blocked) {
          continue;
        }

        const nextRule = cloneRuleState(cur.ruleState);
        const numTile = numMap.get(key);
        if (numTile) {
          if (!canStepOnNumber(nextRule, numTile).ok) continue;
          applyNumberTile(nextRule, numTile);
        }
        const opTile = getOpTileAt(level, nr, nc);
        if (opTile) {
          if (!canActivateSpecialTile(nextRule, opTile).ok) continue;
          activateOperationTile(nextRule, opTile);
        }

        let nextHazard = cur.hazardState && Hazards ? Hazards.cloneHazardState(cur.hazardState) : null;
        if (Hazards && nextHazard) {
          const outcome = Hazards.advanceTurn(
            nextHazard,
            { r: cur.r, c: cur.c },
            { r: nr, c: nc },
            nextMoves
          );
          if (outcome.hit) continue;
        }

        const nextPath = cur.path.concat([{ r: nr, c: nc }]);
        if (nr === goal.r && nc === goal.c) {
          return { solvable: true, minMoves: nextMoves, path: nextPath };
        }

        const sig = serializeState(nr, nc, nextMoves, nextRule, nextHazard);
        if (!visited.has(sig)) {
          visited.add(sig);
          const nextNode = {
            r: nr,
            c: nc,
            moves: nextMoves,
            ruleState: nextRule,
            hazardState: nextHazard,
            path: nextPath
          };
          if (heap) pqPush(heap, nextNode);
          else queue.push(nextNode);
        }
      }
    }

    return { solvable: false, minMoves: null, path: [] };
  }

  /**
   * Ensures a level always has at least one valid route from START to EXIT.
   * Repairs any impossible board before returning it.
   */
  function ensureSolvableLevel(level) {
    const initialCheck = verifyLevelSolvable(level);
    if (initialCheck.solvable) {
      return { level, repaired: false, verification: initialCheck };
    }

    // Build a deterministic Manhattan path from START to EXIT and clear blockers/repair tiles
    const repairedPath = [];
    let cr = level.start.r;
    let cc = level.start.c;
    repairedPath.push({ r: cr, c: cc });
    while (cr !== level.goal.r) {
      cr += cr < level.goal.r ? 1 : -1;
      repairedPath.push({ r: cr, c: cc });
    }
    while (cc !== level.goal.c) {
      cc += cc < level.goal.c ? 1 : -1;
      repairedPath.push({ r: cr, c: cc });
    }

    const pathSet = new Set(repairedPath.map((p) => p.r + "," + p.c));
    level.walls = (level.walls || []).filter((w) => !pathSet.has(w[0] + "," + w[1]));
    if (level.hazards) {
      level.hazards.spikes = (level.hazards.spikes || []).filter(
        (s) => !pathSet.has(s.r + "," + s.c)
      );
      level.hazards.redTiles = (level.hazards.redTiles || []).filter(
        (rt) => !pathSet.has(rt[0] + "," + rt[1])
      );
      level.hazards.dangerZones = (level.hazards.dangerZones || []).filter(
        (dz) => !pathSet.has(dz.r + "," + dz.c)
      );
      level.hazards.gates = (level.hazards.gates || []).filter(
        (g) => !pathSet.has(g.r + "," + g.c)
      );
      level.hazards.sentinels = [];
    }

    const stages = normalizeStages(level);
    let stageIdx = 0;
    let collected = 0;
    let lastVal = -Infinity;

    const numByKey = new Map();
    (level.numbers || []).forEach((n) => numByKey.set(n.r + "," + n.c, n));

    repairedPath.forEach((cell, idx) => {
      if (idx === 0) return;
      if (cell.r === level.goal.r && cell.c === level.goal.c) return;

      for (let s = stageIdx + 1; s < stages.length; s += 1) {
        if (stages[s].atCount !== null && collected >= stages[s].atCount) stageIdx = s;
      }
      const activeRule = stages[stageIdx].rule;
      const validVal = generateValidValueForRule(activeRule, lastVal, idx - 1);
      lastVal = validVal;
      collected += 1;

      const key = cell.r + "," + cell.c;
      const existing = numByKey.get(key);
      if (existing) {
        existing.value = validVal;
      } else {
        const added = { r: cell.r, c: cell.c, value: validVal };
        level.numbers.push(added);
        numByKey.set(key, added);
      }
    });

    const finalCheck = verifyLevelSolvable(level);
    if (finalCheck.solvable) {
      level.par = finalCheck.minMoves;
    }
    return { level, repaired: true, verification: finalCheck };
  }

  function getHintNextStep(level, playerPos, currentMoves, ruleState, hazardState) {
    if (!level || !playerPos) return { ok: false };
    const result = verifyLevelSolvable(level, 35000, {
      startPos: { r: playerPos.r, c: playerPos.c },
      initialMoves: currentMoves || 0,
      initialRuleState: ruleState,
      initialHazardState: hazardState
    });
    if (result.solvable && result.path && result.path.length > 1) {
      const next = result.path[1];
      const numTile = (level.numbers || []).find((n) => n.r === next.r && n.c === next.c);
      const special = getSpecialTileAt(level, next.r, next.c);
      const isGoal = level.goal.r === next.r && level.goal.c === next.c;
      let reason = "Move to highlighted tile (" + next.r + ", " + next.c + ")";
      if (isGoal) reason = "Head onto EXIT!";
      else if (special) reason = "Step onto " + (special.label || special.type.toUpperCase()) + " tile!";
      else if (numTile) reason = "Step onto valid number " + formatTileValue(ruleState.mode, numTile.value) + "!";
      return { ok: true, cell: next, reason };
    }
    return { ok: false, reason: "Try Undo (Z) or Restart (R) if blocked!" };
  }

  // ========================================================================
  // NUMBER MASTER GATE — 3-Stage Final Boss Challenge
  // ========================================================================

  function createMasterGateState(level) {
    if (!level || !level.masterGate || !Array.isArray(level.masterGate.stages)) {
      return null;
    }
    return {
      enabled: true,
      name: level.masterGate.name || "NUMBER MASTER GATE",
      bonusPoints: level.masterGate.bonusPoints || 500,
      unlocked: false,
      active: false,
      stageIndex: 0,
      mistakes: 0,
      stages: level.masterGate.stages.map((s) => ({
        stage: s.stage,
        type: s.type,
        title: s.title,
        prompt: s.prompt,
        hint: s.hint,
        left: s.left,
        right: s.right,
        choices: s.choices.slice(),
        answer: s.answer,
        bonusPoints: s.bonusPoints || 150,
        solved: false
      }))
    };
  }

  function cloneMasterGateState(mgState) {
    if (!mgState) return null;
    return {
      ...mgState,
      stages: mgState.stages.map((s) => ({
        ...s,
        choices: s.choices.slice()
      }))
    };
  }

  function evaluateMasterGateAnswer(mgState, ruleState, choiceValue) {
    if (!mgState || mgState.unlocked || mgState.stageIndex >= mgState.stages.length) {
      return { ok: false, reason: "Gate already unlocked." };
    }
    const stage = mgState.stages[mgState.stageIndex];
    let valid = false;
    let wrongReason = "Not valid for this gate seal.";

    if (stage.type === "EVEN") {
      valid = isEven(choiceValue);
      wrongReason = choiceValue + " is odd! Choose an EVEN number (divisible by 2).";
    } else if (stage.type === "MULTIPLICATION") {
      valid = choiceValue === stage.left * stage.right;
      wrongReason = stage.left + " × " + stage.right + " ≠ " + choiceValue + "!";
    } else if (stage.type === "PRIME") {
      valid = isPrime(choiceValue);
      wrongReason = choiceValue + " is not prime! Choose a number with only 1 and itself as factors.";
    }

    if (!valid) {
      mgState.mistakes += 1;
      const penalty = 50;
      if (ruleState) {
        ruleState.score = Math.max(0, ruleState.score - penalty);
      }
      return {
        ok: false,
        penalty,
        reason: wrongReason
      };
    }

    stage.solved = true;
    let pointsAwarded = stage.bonusPoints || 150;
    mgState.stageIndex += 1;
    const allUnlocked = mgState.stageIndex >= mgState.stages.length;
    if (allUnlocked) {
      mgState.unlocked = true;
      mgState.active = false;
      pointsAwarded += mgState.bonusPoints || 500;
    }
    if (ruleState) {
      ruleState.score += pointsAwarded;
    }

    return {
      ok: true,
      stageNumber: stage.stage || mgState.stageIndex,
      pointsAwarded,
      allUnlocked
    };
  }

  NumberPath.Rules = {
    DEFAULT_PENALTY_CONFIG,
    // Reusable mathematical rule functions
    isEven,
    isOdd,
    isMultipleOf,
    isMultipleOf2,
    isMultipleOf3,
    isMultipleOf5,
    isPrime,
    isFibonacci,
    isAdditionValid,
    isSubtractionValid,
    isMultiplicationValid,
    isAscending,
    isNumberPattern,
    isOperationAnswerValid,
    isNumberValid,
    // Rule engine helpers
    getPenaltyConfig,
    getRuleMeta,
    getActiveRule,
    getActiveChallenge,
    getOpTileAt,
    getSpecialTileAt,
    isSpecialTileUsed,
    canActivateSpecialTile,
    activateOperationTile,
    activateSpecialTile,
    getStageInfo,
    getNewlyValidTiles,
    createRuleState,
    cloneRuleState,
    isCollected,
    isDiscoveredInvalid,
    canStepOnNumber,
    applyNumberTile,
    applySafeTileScore,
    applyMistakePenalty,
    applyLifePenalty,
    getCheckpointProgress,
    isGoalUnlocked,
    getProgressText,
    formatTileValue,
    generateValidValueForRule,
    verifyLevelSolvable,
    ensureSolvableLevel,
    getHintNextStep,
    // Number Master Gate helpers
    createMasterGateState,
    cloneMasterGateState,
    evaluateMasterGateAnswer
  };
})(window);
