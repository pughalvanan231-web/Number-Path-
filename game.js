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
