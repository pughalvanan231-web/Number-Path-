/* ==========================================================================
   game.js — Main Game Loop, State Machine & Module Orchestration
   ========================================================================== */
(function (global) {
  "use strict";

  const NumberPath = (global.NumberPath = global.NumberPath || {});

  class NumberPathGame {
    constructor() {
      this.levels = NumberPath.LEVELS;
      this.currentLevelIndex = 0;
      this.status = "playing"; // "playing" | "victory" | "defeat"

      // Guarantee every level has at least one valid route from START to EXIT
      this.levels.forEach((lvl) => {
        NumberPath.Hazards.validateOrPruneHazards(lvl);
        NumberPath.Rules.ensureSolvableLevel(lvl);
      });

      this.canvas = document.getElementById("game-canvas");
      this.audio = new NumberPath.Audio();
      this.board = new NumberPath.Board(this.canvas);
      this.player = new NumberPath.Player();

      this.ruleState = null;
      this.hazardState = null;
      this.history = [];
      this.victoryTimer = null;
      this.timeRemaining = null;
      this._lastTimerSecond = null;

      this.ui = new NumberPath.UI({
        onPrevLevel: () => this.loadLevel(this.currentLevelIndex - 1),
        onNextLevel: () => this.loadLevel(this.currentLevelIndex + 1),
        onSelectLevel: (idx) => this.loadLevel(idx),
        onUndo: () => this.undo(),
        onRestart: () => this.restartLevel(),
        onTogglePause: () => this.togglePause(),
        onHint: () => this.showHint(),
        onToggleMute: () => this.toggleMute(),
        onButtonClick: () => this.audio.playButtonClick(),
        onProgressReset: () => this.loadLevel(0),
        onLockedClick: () => this.audio.playInvalid(),
        onPlayFromIntro: () => this.audio.playCollect(2),
        onPlayFinalChallenge: () => {
          this.loadLevel(this.levels.length - 1, { force: true });
          this.audio.playCollect(2);
        },
        onMasterGateChoice: (val) => this.handleMasterGateChoice(val),
        onEnterGame: () => this.board.resize(),
        getCurrentLevelIndex: () => this.currentLevelIndex
      });

      this.controls = new NumberPath.Controls({
        canvas: this.canvas,
        board: this.board,
        onMove: (dr, dc) => this.tryMove(dr, dc),
        onUndo: () => this.undo(),
        onRestart: () => this.restartLevel(),
        onPause: () => this.togglePause(),
        onHint: () => this.showHint(),
        onToggleMute: () => this.toggleMute(),
        onEscape: () => {
          if (this.ui.isPauseOpen()) {
            this.ui.hidePause();
          } else if (this.ui.isRuleChangeOpen()) {
            this.ui.hideRuleChange();
          } else if (this.ui.isModalOpen()) {
            this.ui.closeModals();
          } else if (this.ui.isMainMenuVisible()) {
            this.ui.hideMainMenu();
          }
        },
        onConfirm: () => {
          if (this.ui.isRuleChangeOpen()) {
            this.ui.hideRuleChange();
          }
        },
        getPlayerPos: () => ({ r: this.player.r, c: this.player.c })
      });

      global.addEventListener("resize", () => this.board.resize());
      this.ui.updateMuteButton(this.audio.isMuted());

      this.loadLevel(0);
      this._startLoop();
    }

    get level() {
      return this.levels[this.currentLevelIndex];
    }

    loadLevel(index, options = {}) {
      if (index < 0 || index >= this.levels.length) return;
      if (!options.force && !this.ui.isLevelUnlocked(index)) return;
      this.currentLevelIndex = index;
      const lvl = this.level;
      NumberPath.Hazards.validateOrPruneHazards(lvl);
      NumberPath.Rules.ensureSolvableLevel(lvl);

      if (this.victoryTimer) {
        clearTimeout(this.victoryTimer);
        this.victoryTimer = null;
      }
      this.status = "playing";
      this.history = [];
      this.player.reset(lvl.start);
      this.ruleState = NumberPath.Rules.createRuleState(lvl);
      this.hazardState = NumberPath.Hazards.createHazardState(lvl);
      this.masterGateState = NumberPath.Rules.createMasterGateState(lvl);
      this.board.clearEffects();
      this.board.computeMetrics(lvl);
      this.timeRemaining = lvl.timeLimit > 0 ? lvl.timeLimit : null;
      this._lastTimerSecond = this.timeRemaining !== null ? Math.ceil(this.timeRemaining) : null;
      this.ui.hideOverlays();
      this._syncHUD();
      this.ui.updateTimer(this.timeRemaining);

      if (
        lvl.showInitialBriefing &&
        !this.ui.isIntroVisible() &&
        !this.ui.isMainMenuVisible()
      ) {
        this.ui.showRuleChange({
          stageNumber: 1,
          totalStages: this.ruleState.stages.length,
          newRule: NumberPath.Rules.getActiveRule(this.ruleState),
          challenge: NumberPath.Rules.getActiveChallenge(this.ruleState),
          isInitial: true
        });
      }
    }

    restartLevel() {
      if (this.ui.isIntroVisible() || this.ui.isMainMenuVisible()) return;
      this.loadLevel(this.currentLevelIndex, { force: true });
    }

    toggleMute() {
      const muted = this.audio.toggleMute();
      this.ui.updateMuteButton(muted);
    }

    togglePause() {
      if (this.ui.isIntroVisible() || this.ui.isMainMenuVisible() || this.ui.isMasterGateOpen()) return;
      if (this.status !== "playing") return;
      if (this.ui.isPauseOpen()) {
        this.ui.hidePause();
      } else {
        this.ui.showPause();
      }
    }

    showHint() {
      if (
        this.ui.isModalOpen() ||
        this.ui.isIntroVisible() ||
        this.ui.isMainMenuVisible() ||
        this.ui.isRuleChangeOpen() ||
        this.ui.isMasterGateOpen() ||
        this.ui.isPauseOpen()
      ) {
        return;
      }
      if (this.status !== "playing") return;
      const hint = NumberPath.Rules.getHintNextStep(
        this.level,
        { r: this.player.r, c: this.player.c },
        this.player.moves,
        this.ruleState,
        this.hazardState
      );
      if (hint.ok && hint.cell) {
        this.board.triggerHintHighlight(hint.cell.r, hint.cell.c);
        this.audio.playCollect(3);
        this.ui.showToast("💡 Hint: " + hint.reason, "success");
      } else {
        this.ui.showToast("💡 " + (hint.reason || "Check adjacent valid tiles."), "warning");
      }
    }

    _pushHistory() {
      this.history.push({
        player: this.player.createSnapshot(),
        ruleState: NumberPath.Rules.cloneRuleState(this.ruleState),
        hazardState: NumberPath.Hazards.cloneHazardState(this.hazardState),
        masterGateState: NumberPath.Rules.cloneMasterGateState(this.masterGateState)
      });
    }

    undo() {
      if (
        this.ui.isModalOpen() ||
        this.ui.isIntroVisible() ||
        this.ui.isMainMenuVisible() ||
        this.ui.isMasterGateOpen() ||
        this.ui.isPauseOpen()
      ) {
        return;
      }
      if (this.history.length === 0) return;

      const snap = this.history.pop();
      this.player.restoreSnapshot(snap.player);
      this.ruleState = snap.ruleState;
      this.hazardState = snap.hazardState;
      this.masterGateState = snap.masterGateState;
      if (this.victoryTimer) {
        clearTimeout(this.victoryTimer);
        this.victoryTimer = null;
      }
      this.status = "playing";
      this.board.newlyValidHighlights = [];
      this.board.ruleWave = null;

      this.ui.hideOverlays();
      this.audio.playUndo();
      this._syncHUD();
    }

    _isWall(r, c) {
      return this.level.walls.some((w) => w[0] === r && w[1] === c);
    }

    _getNumberAt(r, c) {
      return this.level.numbers.find((n) => n.r === r && n.c === c) || null;
    }

    tryMove(dr, dc) {
      if (
        this.ui.isModalOpen() ||
        this.ui.isIntroVisible() ||
        this.ui.isMainMenuVisible() ||
        this.ui.isRuleChangeOpen() ||
        this.ui.isMasterGateOpen() ||
        this.ui.isPauseOpen()
      ) {
        return;
      }
      if (this.status !== "playing") return;
      if (Math.abs(dr) + Math.abs(dc) !== 1) return;

      const lvl = this.level;
      const nr = this.player.r + dr;
      const nc = this.player.c + dc;

      // 1. Bounds check — prevent movement outside the board
      if (nr < 0 || nr >= lvl.rows || nc < 0 || nc >= lvl.cols) {
        this.player.triggerBump(dr, dc);
        this.audio.playInvalid();
        this.ui.showToast("Cannot move outside the board!", "warning");
        return;
      }

      // 1b. Restricted Movement Zone exit check
      if (NumberPath.Hazards.canLeaveRestrictedZone) {
        const zoneCheck = NumberPath.Hazards.canLeaveRestrictedZone(
          this.hazardState,
          this.player.r,
          this.player.c,
          dr,
          dc
        );
        if (!zoneCheck.ok) {
          this.player.triggerBump(dr, dc);
          this.board.triggerInvalidFlash(nr, nc);
          this.audio.playInvalid();
          this.ui.showToast(zoneCheck.reason, "warning");
          return;
        }
      }

      // 2. Wall check
      if (this._isWall(nr, nc)) {
        this.player.triggerBump(dr, dc);
        this.board.triggerInvalidFlash(nr, nc);
        this.audio.playInvalid();
        return;
      }

      // 3. Static / temporary / toggleable hazard block check
      const blockCheck = NumberPath.Hazards.isTileBlocked(
        this.hazardState,
        nr,
        nc,
        this.player.moves + 1
      );
      if (blockCheck.blocked) {
        this.player.triggerBump(dr, dc);
        this.board.triggerInvalidFlash(nr, nc);
        this.audio.playInvalid();
        this.ui.showToast(blockCheck.reason, "warning");
        return;
      }

      // 4. Number Rule validation
      const numTile = this._getNumberAt(nr, nc);
      if (numTile) {
        const ruleCheck = NumberPath.Rules.canStepOnNumber(this.ruleState, numTile);
        if (!ruleCheck.ok) {
          this.player.triggerBump(dr, dc);
          this.board.triggerInvalidFlash(nr, nc);
          this.board.triggerErrorShake();
          this.audio.playInvalid();

          const penalty = NumberPath.Rules.applyMistakePenalty(this.ruleState, nr, nc);
          const floatMsg =
            penalty.lifePenalty > 0
              ? "-" + penalty.scorePenalty + " · -" + penalty.lifePenalty + "♥"
              : "-" + penalty.scorePenalty;
          this.board.spawnFloatingText(nr, nc, floatMsg, "#fb7185");
          this._syncHUD();

          if (penalty.outOfLives || penalty.exceeded) {
            this.status = "defeat";
            this.audio.playGameOver();
            const defeatReason = penalty.outOfLives
              ? ruleCheck.reason + " No lives remaining!"
              : ruleCheck.reason +
                " Max mistakes reached (" +
                penalty.mistakes +
                "/" +
                penalty.maxMistakes +
                ").";
            this.ui.showDefeat({
              title: "GAME OVER",
              reason: defeatReason,
              finalScore: this.ruleState.score,
              canUndo: !penalty.outOfLives && this.history.length > 0,
              hideUndo: penalty.outOfLives
            });
            return;
          }

          this.ui.showToast(
            ruleCheck.reason +
              " (-" +
              penalty.scorePenalty +
              " pts" +
              (penalty.lifePenalty > 0 ? ", -" + penalty.lifePenalty + " ♥" : "") +
              ")",
            "error"
          );
          return;
        }
      }

      // 4b. Sequential Checkpoint order validation
      const preSpecialTile = NumberPath.Rules.getSpecialTileAt(lvl, nr, nc);
      if (preSpecialTile && NumberPath.Rules.canActivateSpecialTile) {
        const stOrderCheck = NumberPath.Rules.canActivateSpecialTile(
          this.ruleState,
          preSpecialTile
        );
        if (!stOrderCheck.ok) {
          this.player.triggerBump(dr, dc);
          this.board.triggerInvalidFlash(nr, nc);
          this.board.triggerErrorShake();
          this.audio.playInvalid();
          this.ui.showToast(stOrderCheck.reason, "warning");
          return;
        }
      }

      // 5. EXIT unlock check
      const isGoal = nr === lvl.goal.r && nc === lvl.goal.c;
      if (isGoal && !NumberPath.Rules.isGoalUnlocked(this.ruleState)) {
        this.player.triggerBump(dr, dc);
        this.board.triggerInvalidFlash(nr, nc);
        this.board.triggerErrorShake();
        this.audio.playInvalid();
        this.ui.showToast("Unlock EXIT first!", "warning");
        return;
      }

      // Valid move — save undo snapshot before mutating state
      this._pushHistory();

      const fromPos = { r: this.player.r, c: this.player.c };
      const toPos = { r: nr, c: nc };
      this.player.moveTo(nr, nc);
      this.board.triggerTileSelection(nr, nc);

      // Apply number collection, special tiles & live score updates
      let collectedNow = false;
      let specialActivated = null;
      let ruleChangeInfo = null;
      const specialTile = NumberPath.Rules.getSpecialTileAt(lvl, nr, nc);
      if (numTile) {
        const outcome = NumberPath.Rules.applyNumberTile(this.ruleState, numTile);
        collectedNow = outcome.newlyCollected;
        if (collectedNow) {
          const combo = this.ruleState.collectedKeys.length - 1;
          this.audio.playCollect(combo);
          this.board.spawnBurst(nr, nc, "#34d399", 14);
          if (outcome.pointsAwarded > 0 || outcome.checkpointBonus > 0) {
            const floatPts =
              outcome.checkpointBonus > 0
                ? "+" + outcome.pointsAwarded + " · ⚑ +" + outcome.checkpointBonus
                : "+" + outcome.pointsAwarded;
            this.board.spawnFloatingText(nr, nc, floatPts, outcome.checkpointBonus > 0 ? "#fde047" : "#34d399");
          }
          if (outcome.ruleChanged) {
            ruleChangeInfo = { ...outcome, fromCheckpointCount: true };
          }
        }
      } else if (specialTile) {
        const stOutcome = NumberPath.Rules.activateSpecialTile(this.ruleState, specialTile);
        if (stOutcome.activated) {
          specialActivated = stOutcome;
          this.board.spawnBurst(nr, nc, stOutcome.color, 18);
          this.board.spawnFloatingText(nr, nc, stOutcome.effectText, stOutcome.color);
          if (stOutcome.ruleChanged) {
            ruleChangeInfo = { ...stOutcome, fromSpecialTile: true };
          }
        }
      } else if (!isGoal) {
        const safePts = NumberPath.Rules.applySafeTileScore(this.ruleState, nr, nc);
        if (safePts > 0) {
          this.board.spawnFloatingText(nr, nc, "+" + safePts, "#7dd3fc");
        }
      }

      // Advance turn-based hazards
      const hazardOutcome = NumberPath.Hazards.advanceTurn(
        this.hazardState,
        fromPos,
        toPos,
        this.player.moves
      );

      if (hazardOutcome.hit) {
        this.audio.playHazardHit();
        this.board.triggerDangerWarning(nr, nc);
        this.board.spawnFloatingText(nr, nc, "-1 ♥", "#fb7185");

        const lifeResult = NumberPath.Rules.applyLifePenalty(this.ruleState, 1);
        if (lifeResult.outOfLives) {
          this.status = "defeat";
          this.audio.playGameOver();
          this._syncHUD();
          this.ui.showDefeat({
            title: "GAME OVER",
            reason: "Out of lives! " + hazardOutcome.reason,
            finalScore: this.ruleState.score,
            canUndo: false,
            hideUndo: true
          });
          return;
        }

        // Reset player to latest safe position while keeping the life penalty
        const preStepSnap = this.history.pop();
        const safePos = { ...this.player.lastSafePos };
        const remainingLives = this.ruleState.lives;
        this.player.restoreSnapshot(preStepSnap.player);
        this.ruleState = preStepSnap.ruleState;
        this.ruleState.lives = remainingLives;
        this.hazardState = preStepSnap.hazardState;
        this.player.resetToSafePos(safePos);
        this._syncHUD();
        this.ui.showToast(
          "⚠ " + hazardOutcome.reason + " −1 Life! Reset to safe tile.",
          "error"
        );
        return;
      }

      // Record latest safe position when standing safely
      if (!NumberPath.Hazards.getCrumbleAt(this.hazardState, nr, nc)) {
        this.player.markSafePos(nr, nc);
      }

      if (hazardOutcome.crumbled) {
        this.audio.playCrumble();
        this.board.spawnBurst(fromPos.r, fromPos.c, "#94a3b8", 8);
      }

      if (hazardOutcome.switchToggled) {
        this.audio.playSwitch();
        this.board.spawnBurst(nr, nc, "#fbbf24", 12);
        this.ui.showToast("Laser Gate toggled!", "success");
      }

      // Check Victory — engage NUMBER MASTER GATE if sealed, else celebrate & win
      if (isGoal) {
        if (this.masterGateState && !this.masterGateState.unlocked) {
          this.masterGateState.active = true;
          this.audio.playRuleShift();
          this._syncHUD();
          this.ui.showMasterGate(
            this.masterGateState,
            "Complete all 3 mathematical seals to unlock EXIT!",
            false
          );
          return;
        }
        this._completeLevelVictory(nr, nc);
        return;
      }

      if (!collectedNow && !hazardOutcome.switchToggled && !specialActivated) {
        this.audio.playStep();
      }

      // Trigger hazard warning sound if standing near an armed/warning hazard tile
      if (NumberPath.Hazards.getWarningIndicators) {
        const warns = NumberPath.Hazards.getWarningIndicators(this.hazardState, this.player.moves);
        const nearWarn = warns.some(
          (w) => Math.abs(w.r - nr) + Math.abs(w.c - nc) <= 1
        );
        if (nearWarn) {
          this.audio.playHazardWarning();
        }
      }

      // Trigger Exit Opening effect when all checkpoints are completed
      if (NumberPath.Rules.getCheckpointProgress) {
        const cpNow = NumberPath.Rules.getCheckpointProgress(this.ruleState, lvl);
        if ((ruleChangeInfo || (specialActivated && specialActivated.isCheckpoint)) && cpNow.total > 0 && cpNow.completed >= cpNow.total) {
          this.board.triggerExitUnlock(lvl.goal.r, lvl.goal.c);
        }
      }

      // Synchronously update HUD & displayed rule instruction first
      this._syncHUD();

      // Special Tile Effect Feedback & Continuous Gameplay
      if (specialActivated) {
        if (specialActivated.ruleChanged) {
          this.audio.playRuleShift();
          const newlyValid = NumberPath.Rules.getNewlyValidTiles(this.ruleState, lvl);
          this.board.triggerRuleChange(toPos, newlyValid);
          this.ui.pulseRuleBanner();
          if (lvl.explainOnRuleChange) {
            this.ui.showRuleChange({
              stageNumber: specialActivated.stageNumber,
              totalStages: specialActivated.totalStages,
              newRule: specialActivated.newRule,
              challenge: NumberPath.Rules.getActiveChallenge(this.ruleState)
            });
          }
        } else {
          this.audio.playCollect(4);
        }
        this.ui.showToast(specialActivated.effectText, "success");
      } else if (ruleChangeInfo) {
        // Checkpoint count rule-change animation + comprehension overlay
        this.audio.playRuleShift();
        const newlyValid = NumberPath.Rules.getNewlyValidTiles(this.ruleState, lvl);
        this.board.triggerRuleChange(toPos, newlyValid);
        this.ui.showRuleChange({
          stageNumber: ruleChangeInfo.stageNumber,
          totalStages: ruleChangeInfo.totalStages,
          newRule: ruleChangeInfo.newRule,
          challenge: NumberPath.Rules.getActiveChallenge(this.ruleState)
        });
      }
    }

    handleMasterGateChoice(choiceValue) {
      if (!this.masterGateState || this.masterGateState.unlocked || this.status !== "playing") {
        return;
      }
      const res = NumberPath.Rules.evaluateMasterGateAnswer(
        this.masterGateState,
        this.ruleState,
        choiceValue
      );

      if (!res.ok) {
        this.audio.playInvalid();
        this.board.triggerErrorShake();
        this._syncHUD();
        this.ui.updateMasterGate(
          this.masterGateState,
          res.reason + " (−" + res.penalty + " pts)",
          true
        );
        return;
      }

      if (!res.allUnlocked) {
        this.audio.playMasterGateSeal(res.stageNumber);
        this.board.spawnBurst(this.level.goal.r, this.level.goal.c, "#34d399", 14);
        this._syncHUD();
        this.ui.updateMasterGate(
          this.masterGateState,
          "✓ Seal " + res.stageNumber + " unlocked! (+" + res.pointsAwarded + " pts)",
          false
        );
        return;
      }

      // All 3 stages solved — unlock NUMBER MASTER GATE with gate-opening & final success effects!
      const goal = this.level.goal;
      this.status = "victory";
      this.ui.hideMasterGate();
      this.audio.playMasterGateOpen();
      this.board.triggerMasterGateOpening(goal.r, goal.c);
      const { stars, score, breakdown } = this.ui.recordWin(
        this.level,
        this.player.moves,
        this.ruleState
      );
      this._syncHUD();

      this.victoryTimer = setTimeout(() => {
        this.board.triggerFinalSuccessCelebration(goal.r, goal.c);
        this.audio.playWin();
        this.victoryTimer = setTimeout(() => {
          this.victoryTimer = null;
          this.ui.showVictory({
            stars,
            score,
            breakdown,
            moves: this.player.moves,
            par: this.level.par,
            hasNext: this.currentLevelIndex < this.levels.length - 1,
            isTutorial: Boolean(this.level.isTutorial),
            customTitle: "NUMBER MASTER VICTORY!",
            customSubtitle:
              "NUMBER MASTER GATE unlocked! All 3 seals broken in " +
              this.player.moves +
              " moves · Final Score: " +
              score.toLocaleString() +
              " pts"
          });
        }, 620);
      }, 540);
    }

    _completeLevelVictory(nr, nc) {
      const lvl = this.level;
      this.status = "victory";
      this.audio.playWin();
      this.board.triggerSuccessCelebration(nr, nc);
      const { stars, score, breakdown } = this.ui.recordWin(lvl, this.player.moves, this.ruleState);
      this._syncHUD();
      this.victoryTimer = setTimeout(() => {
        this.victoryTimer = null;
        this.ui.showVictory({
          stars,
          score,
          breakdown,
          moves: this.player.moves,
          par: lvl.par,
          hasNext: this.currentLevelIndex < this.levels.length - 1,
          isTutorial: Boolean(lvl.isTutorial)
        });
      }, 520);
    }

    _syncHUD() {
      this.ui.updateHUD({
        levelIndex: this.currentLevelIndex,
        totalLevels: this.levels.length,
        level: this.level,
        moves: this.player.moves,
        playerPos: { r: this.player.r, c: this.player.c },
        ruleState: this.ruleState,
        canUndo: this.history.length > 0
      });
    }

    _startLoop() {
      let lastTime = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        if (
          this.status === "playing" &&
          this.timeRemaining !== null &&
          !this.ui.isModalOpen() &&
          !this.ui.isIntroVisible() &&
          !this.ui.isMainMenuVisible() &&
          !this.ui.isRuleChangeOpen() &&
          !this.ui.isMasterGateOpen() &&
          !this.ui.isPauseOpen()
        ) {
          this.timeRemaining = Math.max(0, this.timeRemaining - dt);
          const curSec = Math.ceil(this.timeRemaining);
          if (curSec !== this._lastTimerSecond) {
            this._lastTimerSecond = curSec;
            this.ui.updateTimer(this.timeRemaining);
          }
          if (this.timeRemaining <= 0) {
            this.status = "defeat";
            this.audio.playGameOver();
            this.board.triggerErrorShake();
            this._syncHUD();
            this.ui.showDefeat({
              title: "GAME OVER",
              reason: "Time's up! The countdown timer expired before reaching EXIT.",
              finalScore: this.ruleState.score,
              canUndo: false,
              hideUndo: true
            });
          }
        }

        this.player.update(dt);
        this.board.update(dt);
        this.board.render({
          level: this.level,
          player: this.player,
          ruleState: this.ruleState,
          hazardState: this.hazardState,
          masterGateState: this.masterGateState,
          timeSec: now / 1000,
          status: this.status
        });

        global.requestAnimationFrame(tick);
      };

      global.requestAnimationFrame(tick);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    NumberPath.game = new NumberPathGame();
  });
})(window);
