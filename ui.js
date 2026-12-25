/* ==========================================================================
   ui.js — HUD, Modals, Overlays, Toasts & LocalStorage Progress
   ========================================================================== */
(function (global) {
  "use strict";

  const NumberPath = (global.NumberPath = global.NumberPath || {});
  const PROGRESS_KEY = "numberPath_progress_v2";

  const TILE_PALETTE = [
    { top: "#38bdf8", bottom: "#0284c7", lip: "#0369a1", border: "#bae6fd", text: "#ffffff" },
    { top: "#a78bfa", bottom: "#7c3aed", lip: "#5b21b6", border: "#ddd6fe", text: "#ffffff" },
    { top: "#fbbf24", bottom: "#d97706", lip: "#b45309", border: "#fde68a", text: "#1e1b4b" },
    { top: "#34d399", bottom: "#059669", lip: "#047857", border: "#a7f3d0", text: "#ffffff" },
    { top: "#fb7185", bottom: "#e11d48", lip: "#9f1239", border: "#fecdd3", text: "#ffffff" }
  ];
  const TILE_LABELS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "+3", "+5", "★"];

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  class IntroBackgroundAnimator {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext("2d") : null;
      this.rafId = null;
      this.running = false;
      this.width = 0;
      this.height = 0;
      this.tiles = [];
      this.orbs = [];

      if (this.canvas && this.ctx) {
        this.resize();
        this._seedEntities();
        global.addEventListener("resize", () => this.resize());
      }
    }

    resize() {
      if (!this.canvas || !this.ctx) return;
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.width = global.innerWidth || 1280;
      this.height = global.innerHeight || 720;
      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _seedEntities() {
      const count = 24;
      this.tiles = [];
      for (let i = 0; i < count; i += 1) {
        const size = 42 + (i % 4) * 10;
        this.tiles.push({
          x: Math.random() * (this.width || 1200),
          y: Math.random() * (this.height || 800),
          size,
          speedY: 16 + Math.random() * 24,
          swayAmp: 10 + Math.random() * 18,
          swayFreq: 0.7 + Math.random() * 0.9,
          phase: Math.random() * Math.PI * 2,
          rotAmp: 0.12 + Math.random() * 0.1,
          label: TILE_LABELS[i % TILE_LABELS.length],
          palette: TILE_PALETTE[i % TILE_PALETTE.length],
          alpha: 0.42 + Math.random() * 0.36
        });
      }

      this.orbs = [];
      for (let i = 0; i < 6; i += 1) {
        this.orbs.push({
          yNorm: 0.12 + i * 0.15,
          speed: 0.14 + (i % 3) * 0.05,
          phase: i * 1.1,
          color: TILE_PALETTE[i % TILE_PALETTE.length].top
        });
      }
    }

    start() {
      if (!this.canvas || !this.ctx || this.running) return;
      this.running = true;
      this.resize();
      let last = performance.now();
      const loop = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        this._update(dt);
        this._render(now / 1000);
        this.rafId = global.requestAnimationFrame(loop);
      };
      this.rafId = global.requestAnimationFrame(loop);
    }

    stop() {
      this.running = false;
      if (this.rafId !== null) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _update(dt) {
      const h = this.height || 800;
      const w = this.width || 1200;
      this.tiles.forEach((tile) => {
        tile.y -= tile.speedY * dt;
        if (tile.y < -tile.size - 24) {
          tile.y = h + tile.size + 24;
          tile.x = Math.random() * w;
        }
      });
    }

    _render(timeSec) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      ctx.clearRect(0, 0, w, h);

      // Drifting 2D puzzle grid
      const gridStep = 64;
      const driftX = (timeSec * 14) % gridStep;
      const driftY = (timeSec * 10) % gridStep;

      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
      ctx.lineWidth = 1;
      for (let x = -gridStep + driftX; x < w + gridStep; x += gridStep) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = -gridStep + driftY; y < h + gridStep; y += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Glowing animated path ribbons & cruising runner sparks
      this.orbs.forEach((orb, idx) => {
        const baseY = h * orb.yNorm;
        ctx.save();
        ctx.beginPath();
        for (let x = 0; x <= w; x += 28) {
          const waveY = baseY + Math.sin(x * 0.008 + timeSec * 1.1 + orb.phase) * 24;
          if (x === 0) ctx.moveTo(x, waveY);
          else ctx.lineTo(x, waveY);
        }
        ctx.strokeStyle = orb.color;
        ctx.globalAlpha = 0.14;
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 12]);
        ctx.lineDashOffset = -timeSec * 36 * (idx % 2 === 0 ? 1 : -1);
        ctx.stroke();
        ctx.setLineDash([]);

        const progress = ((timeSec * orb.speed + orb.phase) % 1 + 1) % 1;
        const px = (idx % 2 === 0 ? progress : 1 - progress) * w;
        const py = baseY + Math.sin(px * 0.008 + timeSec * 1.1 + orb.phase) * 24;
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = orb.color;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Floating colorful 2D puzzle number tiles
      this.tiles.forEach((tile) => {
        const drawX = tile.x + Math.sin(timeSec * tile.swayFreq + tile.phase) * tile.swayAmp;
        const drawY = tile.y;
        const rot = Math.sin(timeSec * 0.9 + tile.phase) * tile.rotAmp;
        const s = tile.size;
        const half = s / 2;
        const pal = tile.palette;

        ctx.save();
        ctx.globalAlpha = tile.alpha;
        ctx.translate(drawX, drawY);
        ctx.rotate(rot);

        // 2D bottom bevel lip
        drawRoundedRect(ctx, -half, -half + 5, s, s, 12);
        ctx.fillStyle = pal.lip;
        ctx.fill();

        // Main glossy 2D tile face
        const grad = ctx.createLinearGradient(0, -half, 0, half);
        grad.addColorStop(0, pal.top);
        grad.addColorStop(1, pal.bottom);
        drawRoundedRect(ctx, -half, -half, s, s, 12);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = pal.border;
        ctx.stroke();

        // Top gloss highlight
        drawRoundedRect(ctx, -half + 4, -half + 3, s - 8, s * 0.32, 7);
        ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
        ctx.fill();

        // Number / emblem
        ctx.fillStyle = pal.text;
        ctx.font = "800 " + Math.floor(s * 0.44) + "px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tile.label, 0, 1);

        ctx.restore();
      });

      ctx.restore();
    }
  }

  class UIController {
    constructor(callbacks) {
      this.callbacks = callbacks;
      this.toastTimer = null;
      this.progress = this._loadProgress();

      this.els = {
        introScreen: document.getElementById("intro-screen"),
        introBgCanvas: document.getElementById("intro-bg-canvas"),
        btnIntroPlay: document.getElementById("btn-intro-play"),
        btnIntroLevels: document.getElementById("btn-intro-levels"),
        btnIntroHowTo: document.getElementById("btn-intro-howto"),
        btnIntroSound: document.getElementById("btn-intro-sound"),
        introSoundIcon: document.getElementById("intro-sound-icon"),
        introSoundLabel: document.getElementById("intro-sound-label"),

        btnHome: document.getElementById("btn-home"),
        levelBadge: document.getElementById("hud-level-badge"),
        levelName: document.getElementById("hud-level-name"),
        btnPrevLevel: document.getElementById("btn-prev-level"),
        btnNextLevel: document.getElementById("btn-next-level"),
        btnLevels: document.getElementById("btn-levels"),
        btnHowTo: document.getElementById("btn-how-to"),
        btnMute: document.getElementById("btn-mute"),

        mainMenuScreen: document.getElementById("main-menu-screen"),
        btnMenuContinue: document.getElementById("btn-menu-continue"),
        btnMenuFinalChallenge: document.getElementById("btn-menu-final-challenge"),
        menuContinueLabel: document.getElementById("menu-continue-label"),
        btnMenuHowTo: document.getElementById("btn-menu-howto"),
        btnMenuSound: document.getElementById("btn-menu-sound"),
        btnMenuIntro: document.getElementById("btn-menu-intro"),
        menuProgressPercent: document.getElementById("menu-progress-percent"),
        menuProgressBar: document.getElementById("menu-progress-bar"),
        menuProgressFill: document.getElementById("menu-progress-fill"),
        menuCompletedCount: document.getElementById("menu-completed-count"),
        menuBestScore: document.getElementById("menu-best-score"),
        menuStarsCount: document.getElementById("menu-stars-count"),
        menuLevelsGrid: document.getElementById("menu-levels-grid"),
        menuToast: document.getElementById("menu-toast"),
        btnResetProgress: document.getElementById("btn-reset-progress"),

        canvasStage: document.querySelector(".canvas-stage"),
        tutorialCoach: document.getElementById("tutorial-coach"),
        tutorialStepText: document.getElementById("tutorial-step-text"),
        tutorialRuleExplain: document.getElementById("tutorial-rule-explain"),

        boardRuleBanner: document.getElementById("board-rule-banner"),
        boardRuleStage: document.getElementById("board-rule-stage"),
        boardRuleTitle: document.getElementById("board-rule-title"),
        boardRuleCue: document.getElementById("board-rule-cue"),
        boardRuleNext: document.getElementById("board-rule-next"),
        boardRulePenalty: document.getElementById("board-rule-penalty"),

        overlayRuleChange: document.getElementById("overlay-rule-change"),
        ruleChangeKicker: document.getElementById("rule-change-kicker"),
        ruleChangeTitle: document.getElementById("rule-change-title"),
        ruleChangeDesc: document.getElementById("rule-change-desc"),
        btnRuleContinue: document.getElementById("btn-rule-continue"),

        ruleBadge: document.getElementById("rule-badge"),
        ruleDescription: document.getElementById("rule-description"),
        ruleExplanation: document.getElementById("rule-explanation"),
        ruleProgress: document.getElementById("rule-progress"),

        statScore: document.getElementById("stat-score"),
        statLives: document.getElementById("stat-lives"),
        statMistakes: document.getElementById("stat-mistakes"),
        statMoves: document.getElementById("stat-moves"),
        statTime: document.getElementById("stat-time"),
        statCheckpoints: document.getElementById("stat-checkpoints"),
        statBest: document.getElementById("stat-best"),

        btnUndo: document.getElementById("btn-undo"),
        btnRestart: document.getElementById("btn-restart"),
        btnPause: document.getElementById("btn-pause"),
        btnHint: document.getElementById("btn-hint"),

        overlayPause: document.getElementById("overlay-pause"),
        btnPauseResume: document.getElementById("btn-pause-resume"),
        btnPauseSound: document.getElementById("btn-pause-sound"),
        btnPauseRestart: document.getElementById("btn-pause-restart"),
        btnPauseMenu: document.getElementById("btn-pause-menu"),

        toast: document.getElementById("game-toast"),

        overlayVictory: document.getElementById("overlay-victory"),
        victoryStars: document.getElementById("victory-stars"),
        victoryTitle: document.getElementById("victory-title"),
        victorySubtitle: document.getElementById("victory-subtitle"),
        victoryBreakdown: document.getElementById("victory-breakdown"),
        btnVictoryReplay: document.getElementById("btn-victory-replay"),
        btnVictoryMenu: document.getElementById("btn-victory-menu"),
        btnVictoryNext: document.getElementById("btn-victory-next"),

        overlayDefeat: document.getElementById("overlay-defeat"),
        defeatTitle: document.getElementById("defeat-title"),
        defeatReason: document.getElementById("defeat-reason"),
        defeatScore: document.getElementById("defeat-score"),
        btnDefeatUndo: document.getElementById("btn-defeat-undo"),
        btnDefeatMenu: document.getElementById("btn-defeat-menu"),
        btnDefeatRestart: document.getElementById("btn-defeat-restart"),

        overlayMasterGate: document.getElementById("overlay-master-gate"),
        masterGateSeals: document.getElementById("master-gate-seals"),
        masterGateStageTitle: document.getElementById("master-gate-stage-title"),
        masterGatePrompt: document.getElementById("master-gate-prompt"),
        masterGateHint: document.getElementById("master-gate-hint"),
        masterGateFeedback: document.getElementById("master-gate-feedback"),
        btnGateChoices: [
          document.getElementById("btn-gate-choice-0"),
          document.getElementById("btn-gate-choice-1"),
          document.getElementById("btn-gate-choice-2"),
          document.getElementById("btn-gate-choice-3")
        ],

        modalHowTo: document.getElementById("modal-howto"),
        btnCloseHowTo: document.getElementById("btn-close-howto")
      };

      this.introAnimator = new IntroBackgroundAnimator(this.els.introBgCanvas);
      this._bindButtons();
      this.introAnimator.start();
    }

    _loadProgress() {
      try {
        const raw = global.localStorage.getItem(PROGRESS_KEY);
        return raw ? JSON.parse(raw) : {};
      } catch (_) {
        return {};
      }
    }

    _saveProgress() {
      try {
        global.localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.progress));
      } catch (_) {
        // Ignore storage errors
      }
    }

    calculateStars(moves, par, mistakes = 0) {
      if (moves <= par && mistakes === 0) return 3;
      if (moves <= par + 4 && mistakes <= 2) return 2;
      return 1;
    }

    getScoreBreakdown(moves, par, stars, ruleState) {
      const pathScore = ruleState ? ruleState.score : 0;
      const cfg = ruleState ? ruleState.penaltyConfig : NumberPath.Rules.DEFAULT_PENALTY_CONFIG;
      const clearBonus = cfg.exitClearBonus || 500;
      const noMistakeBonus = ruleState && ruleState.mistakes === 0 ? cfg.noMistakesBonus || 300 : 0;
      const livesCount = ruleState ? ruleState.lives : 0;
      const perLife = cfg.lifeBonusPerLife || 100;
      const livesBonus = livesCount * perLife;
      const efficiency = Math.max(0, (par + 4 - moves) * 50) + stars * 200;
      const total = pathScore + clearBonus + noMistakeBonus + livesBonus + efficiency;
      return {
        pathScore,
        clearBonus,
        noMistakeBonus,
        livesCount,
        livesBonus,
        efficiency,
        total
      };
    }

    calculateScore(moves, par, stars, ruleState) {
      return this.getScoreBreakdown(moves, par, stars, ruleState).total;
    }

    recordWin(level, moves, ruleState) {
      const mistakes = ruleState ? ruleState.mistakes : 0;
      const stars = this.calculateStars(moves, level.par, mistakes);
      const breakdown = this.getScoreBreakdown(moves, level.par, stars, ruleState);
      const score = breakdown.total;
      const prev = this.progress[level.id];
      const bestMoves = prev ? Math.min(prev.bestMoves, moves) : moves;
      const bestScore = prev ? Math.max(prev.bestScore || 0, score) : score;
      const bestStars = prev ? Math.max(prev.stars, stars) : stars;
      this.progress[level.id] = { bestMoves, bestScore, stars: bestStars, completed: true };
      this._saveProgress();
      return { stars, score, breakdown };
    }

    getLevelRecord(levelId) {
      return this.progress[levelId] || null;
    }

    isLevelUnlocked(index) {
      if (index === 0) return true;
      const prevLevel = NumberPath.LEVELS[index - 1];
      if (!prevLevel) return false;
      const prevRec = this.getLevelRecord(prevLevel.id);
      return Boolean(prevRec && prevRec.completed);
    }

    getHighestUnlockedIndex() {
      let highest = 0;
      for (let i = 0; i < NumberPath.LEVELS.length; i += 1) {
        if (this.isLevelUnlocked(i)) highest = i;
      }
      return highest;
    }

    _bindButtons() {
      this.els.btnIntroPlay.addEventListener("click", () => {
        const targetIdx = this.getHighestUnlockedIndex();
        this.hideIntro();
        this.hideMainMenu();
        this.callbacks.onSelectLevel(targetIdx);
        if (this.callbacks.onPlayFromIntro) this.callbacks.onPlayFromIntro();
      });
      this.els.btnIntroLevels.addEventListener("click", () => this.openMainMenu());
      this.els.btnIntroHowTo.addEventListener("click", () => this.openHowToModal());
      this.els.btnIntroSound.addEventListener("click", () => this.callbacks.onToggleMute());
      this.els.btnHome.addEventListener("click", () => this.showIntro());

      this.els.btnMenuContinue.addEventListener("click", () => {
        const targetIdx = this.getHighestUnlockedIndex();
        this.hideMainMenu();
        this.hideIntro();
        this.callbacks.onSelectLevel(targetIdx);
        if (this.callbacks.onPlayFromIntro) this.callbacks.onPlayFromIntro();
      });
      if (this.els.btnMenuFinalChallenge) {
        this.els.btnMenuFinalChallenge.addEventListener("click", () => {
          this.hideMainMenu();
          this.hideIntro();
          if (this.callbacks.onPlayFinalChallenge) {
            this.callbacks.onPlayFinalChallenge();
          }
        });
      }
      this.els.btnGateChoices.forEach((btn) => {
        if (!btn) return;
        btn.addEventListener("click", () => {
          if (this.callbacks.onMasterGateChoice) {
            this.callbacks.onMasterGateChoice(Number(btn.dataset.value));
          }
        });
      });
      this.els.btnMenuHowTo.addEventListener("click", () => this.openHowToModal());
      this.els.btnMenuSound.addEventListener("click", () => this.callbacks.onToggleMute());
      this.els.btnMenuIntro.addEventListener("click", () => {
        this.hideMainMenu();
        this.showIntro();
      });

      this.els.btnPrevLevel.addEventListener("click", () => this.callbacks.onPrevLevel());
      this.els.btnNextLevel.addEventListener("click", () => this.callbacks.onNextLevel());
      this.els.btnUndo.addEventListener("click", () => this.callbacks.onUndo());
      this.els.btnRestart.addEventListener("click", () => this.callbacks.onRestart());
      if (this.els.btnPause) {
        this.els.btnPause.addEventListener("click", () => {
          if (this.callbacks.onTogglePause) this.callbacks.onTogglePause();
        });
      }
      if (this.els.btnHint) {
        this.els.btnHint.addEventListener("click", () => {
          if (this.callbacks.onHint) this.callbacks.onHint();
        });
      }
      if (this.els.btnPauseResume) {
        this.els.btnPauseResume.addEventListener("click", () => {
          if (this.callbacks.onTogglePause) this.callbacks.onTogglePause();
        });
      }
      if (this.els.btnPauseSound) {
        this.els.btnPauseSound.addEventListener("click", () => this.callbacks.onToggleMute());
      }
      if (this.els.btnPauseRestart) {
        this.els.btnPauseRestart.addEventListener("click", () => this.callbacks.onRestart());
      }
      if (this.els.btnPauseMenu) {
        this.els.btnPauseMenu.addEventListener("click", () => this.openMainMenu());
      }
      this.els.btnMute.addEventListener("click", () => this.callbacks.onToggleMute());

      document.addEventListener("click", (e) => {
        const btn = e.target && e.target.closest ? e.target.closest("button") : null;
        if (!btn || btn.disabled || btn.classList.contains("gate-choice-btn")) return;
        if (this.callbacks.onButtonClick) this.callbacks.onButtonClick();
      });

      this.els.btnVictoryReplay.addEventListener("click", () => this.callbacks.onRestart());
      this.els.btnVictoryMenu.addEventListener("click", () => this.openMainMenu());
      this.els.btnVictoryNext.addEventListener("click", () => this.callbacks.onNextLevel());

      this.els.btnDefeatUndo.addEventListener("click", () => this.callbacks.onUndo());
      if (this.els.btnDefeatMenu) {
        this.els.btnDefeatMenu.addEventListener("click", () => this.openMainMenu());
      }
      this.els.btnDefeatRestart.addEventListener("click", () => this.callbacks.onRestart());
      this.els.btnRuleContinue.addEventListener("click", () => this.hideRuleChange());
      this.els.overlayRuleChange.addEventListener("click", (e) => {
        if (e.target === this.els.overlayRuleChange) this.hideRuleChange();
      });

      this.els.btnLevels.addEventListener("click", () => this.openMainMenu());
      this.els.btnResetProgress.addEventListener("click", () => {
        this.progress = {};
        this._saveProgress();
        this.callbacks.onProgressReset();
        this.renderMainMenu();
        this.showMenuToast("Progress reset. Level 1 unlocked.");
      });

      this.els.btnHowTo.addEventListener("click", () => this.openHowToModal());
      this.els.btnCloseHowTo.addEventListener("click", () => this.closeModals());

      this.els.modalHowTo.addEventListener("click", (e) => {
        if (e.target === this.els.modalHowTo) this.closeModals();
      });
    }

    updateMuteButton(isMuted) {
      this.els.btnMute.textContent = isMuted ? "🔇 Sound: OFF" : "🔊 Sound: ON";
      this.els.btnMute.title = isMuted ? "Unmute Sound (M)" : "Mute Sound (M)";
      this.els.btnMute.setAttribute("aria-pressed", String(!isMuted));

      if (this.els.btnPauseSound) {
        this.els.btnPauseSound.textContent = isMuted ? "🔇 Sound: OFF" : "🔊 Sound: ON";
      }

      if (this.els.btnIntroSound) {
        this.els.introSoundIcon.textContent = isMuted ? "🔇" : "🔊";
        this.els.introSoundLabel.textContent = isMuted ? "Sound: OFF" : "Sound: ON";
        this.els.btnIntroSound.classList.toggle("sound-on", !isMuted);
        this.els.btnIntroSound.setAttribute("aria-pressed", String(!isMuted));
      }

      if (this.els.btnMenuSound) {
        this.els.btnMenuSound.textContent = isMuted ? "🔇 Sound: OFF" : "🔊 Sound: ON";
      }
    }

    isMainMenuVisible() {
      return Boolean(
        this.els.mainMenuScreen && !this.els.mainMenuScreen.classList.contains("hidden")
      );
    }

    openMainMenu() {
      if (!this.els.mainMenuScreen) return;
      this.closeModals();
      this.hidePause();
      this.renderMainMenu();
      this.els.mainMenuScreen.classList.remove("hidden");
    }

    hideMainMenu() {
      if (!this.els.mainMenuScreen) return;
      this.els.mainMenuScreen.classList.add("hidden");
    }

    showMenuToast(message) {
      const el = this.els.menuToast;
      if (!el) return;
      el.textContent = message;
      el.classList.remove("hidden");
      if (this.menuToastTimer) clearTimeout(this.menuToastTimer);
      this.menuToastTimer = setTimeout(() => {
        el.classList.add("hidden");
      }, 2200);
    }

    isIntroVisible() {
      return Boolean(
        this.els.introScreen &&
          !this.els.introScreen.classList.contains("hidden") &&
          !this.els.introScreen.classList.contains("intro-leaving")
      );
    }

    showIntro() {
      if (!this.els.introScreen) return;
      this.closeModals();
      this.els.introScreen.classList.remove("hidden", "intro-leaving");
      this.introAnimator.start();
    }

    hideIntro() {
      if (!this.els.introScreen || !this.isIntroVisible()) return;
      this.els.introScreen.classList.add("intro-leaving");
      setTimeout(() => {
        this.els.introScreen.classList.add("hidden");
        this.els.introScreen.classList.remove("intro-leaving");
        this.introAnimator.stop();
        if (this.callbacks.onEnterGame) this.callbacks.onEnterGame();
      }, 240);
    }

    updateHUD({ levelIndex, totalLevels, level, moves, playerPos, ruleState, canUndo }) {
      const Rules = NumberPath.Rules;
      const activeRule = Rules.getActiveRule(ruleState);
      const meta = Rules.getRuleMeta(activeRule);
      const stageInfo = Rules.getStageInfo(ruleState);
      const record = this.getLevelRecord(level.id);
      const maxMistakes = ruleState.penaltyConfig.maxMistakes;

      this.els.levelBadge.textContent = "LEVEL " + (levelIndex + 1) + " / " + totalLevels;
      this.els.levelName.textContent = level.name;
      this.els.btnPrevLevel.disabled = levelIndex === 0;
      this.els.btnNextLevel.disabled =
        levelIndex >= totalLevels - 1 || !this.isLevelUnlocked(levelIndex + 1);

      const activeChallenge = Rules.getActiveChallenge(ruleState);
      if (this.els.boardRuleTitle) {
        this.els.boardRuleStage.textContent =
          "STAGE " + stageInfo.stageNumber + " / " + stageInfo.totalStages;
        this.els.boardRuleTitle.textContent = activeChallenge
          ? meta.label + " · Target = " + activeChallenge.target
          : meta.label;
        this.els.boardRuleCue.textContent = activeChallenge
          ? "Solve: " + activeChallenge.left + " " + activeChallenge.op + " ? = " + activeChallenge.target
          : meta.cue || meta.description;
        const hasSeqCheckpoint =
          Array.isArray(level.specialTiles) &&
          level.specialTiles.some(
            (st) =>
              st.type === "checkpoint" &&
              st.order !== undefined &&
              st.targetStage !== undefined &&
              !Rules.isSpecialTileUsed(ruleState, st.r, st.c)
          );
        this.els.boardRuleNext.textContent = hasSeqCheckpoint
          ? "Next: Reach ⚑" + ((ruleState.checkpointOrder || 0) + 1)
          : stageInfo.shiftByOpTile
          ? "Next: Step on ⚡ OP"
          : stageInfo.remainingToShift > 0
          ? "Shift in " + stageInfo.remainingToShift + (stageInfo.remainingToShift === 1 ? " tile" : " tiles")
          : "Final Stage";
        const lifePen = ruleState.penaltyConfig.lifePenalty || 0;
        this.els.boardRulePenalty.textContent =
          lifePen > 0
            ? "−" + ruleState.penaltyConfig.scorePenalty + " pts · −" + lifePen + " ♥"
            : "−" + ruleState.penaltyConfig.scorePenalty + " pts";
      }

      this.els.ruleBadge.textContent = meta.label;
      this.els.ruleBadge.className = "rule-badge " + meta.badgeClass;
      this.els.ruleDescription.textContent = meta.description;
      if (this.els.ruleExplanation) {
        this.els.ruleExplanation.textContent = meta.explanation || "";
      }
      this.els.ruleProgress.textContent = Rules.getProgressText(ruleState);

      this.els.statScore.textContent = String(ruleState.score);
      if (this.els.statLives) {
        const hearts = "♥".repeat(ruleState.lives) + "♡".repeat(Math.max(0, ruleState.maxLives - ruleState.lives));
        this.els.statLives.textContent = hearts;
      }
      this.els.statMistakes.textContent =
        maxMistakes > 0 ? ruleState.mistakes + " / " + maxMistakes : String(ruleState.mistakes);
      this.els.statMoves.textContent = String(moves);
      if (this.els.statCheckpoints && Rules.getCheckpointProgress) {
        const cpProg = Rules.getCheckpointProgress(ruleState, level);
        this.els.statCheckpoints.textContent = cpProg.completed + " / " + cpProg.total;
      }
      this.els.statBest.textContent = record ? record.bestScore.toLocaleString() : "—";

      // Tutorial Coach Banner (shown on Level 1 Tutorial)
      if (this.els.tutorialCoach && this.els.canvasStage) {
        const isTut = Boolean(level.isTutorial);
        this.els.tutorialCoach.classList.toggle("hidden", !isTut);
        this.els.canvasStage.classList.toggle("has-tutorial", isTut);
        if (isTut) {
          this.els.tutorialStepText.textContent = this._getTutorialInstruction({
            level,
            moves,
            playerPos,
            stageInfo,
            activeRule
          });
          this.els.tutorialRuleExplain.textContent = meta.explanation || meta.description;
        }
      }

      this.els.btnUndo.disabled = !canUndo;
    }

    updateTimer(timeRemaining) {
      if (!this.els.statTime) return;
      if (timeRemaining === null || timeRemaining === undefined) {
        this.els.statTime.textContent = "∞";
        this.els.statTime.className = "stat-value";
        return;
      }
      const secs = Math.max(0, Math.ceil(timeRemaining));
      const mins = Math.floor(secs / 60);
      const rem = secs % 60;
      this.els.statTime.textContent = mins + ":" + (rem < 10 ? "0" + rem : rem);
      this.els.statTime.className =
        secs <= 20 ? "stat-value stat-time-urgent" : "stat-value stat-time-active";
    }

    _getTutorialInstruction({ level, moves, playerPos, stageInfo, activeRule }) {
      const distToExit =
        playerPos && level.goal
          ? Math.abs(playerPos.r - level.goal.r) + Math.abs(playerPos.c - level.goal.c)
          : 99;

      if (stageInfo.stageNumber === stageInfo.totalStages && distToExit === 1) {
        return "Final Step! Follow the golden arrow onto EXIT to complete the Tutorial!";
      }
      if (moves === 0) {
        return "How to Move: Use Arrow Keys / WASD, swipe, or tap the glowing arrow tile (2)!";
      }
      if (stageInfo.stageNumber === 1) {
        return "Great! Step onto one more EVEN number (4) to trigger Checkpoint 1.";
      }
      if (stageInfo.stageNumber === 2) {
        return "Stage 2 (ODD NUMBERS): Follow the golden arrow onto odd tiles (5 → 7)!";
      }
      return (
        "Stage 3 (" +
        NumberPath.Rules.getRuleMeta(activeRule).label +
        "): Follow 9 → 12 → 15 toward EXIT!"
      );
    }

    showToast(message, variant = "warning") {
      const el = this.els.toast;
      el.textContent = message;
      el.className = "game-toast";
      if (variant === "success") el.classList.add("toast-success");
      else if (variant === "error") el.classList.add("toast-error");

      if (this.toastTimer) clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        el.classList.add("hidden");
      }, 2100);
    }

    isRuleChangeOpen() {
      return Boolean(
        this.els.overlayRuleChange && !this.els.overlayRuleChange.classList.contains("hidden")
      );
    }

    pulseRuleBanner() {
      if (!this.els.boardRuleBanner) return;
      this.els.boardRuleBanner.classList.remove("rule-banner-shift");
      void this.els.boardRuleBanner.offsetWidth;
      this.els.boardRuleBanner.classList.add("rule-banner-shift");
    }

    showRuleChange({ stageNumber, totalStages, newRule, challenge, isInitial }) {
      const meta = NumberPath.Rules.getRuleMeta(newRule);

      // Animate banner shift
      this.pulseRuleBanner();

      if (this.els.overlayRuleChange) {
        this.els.ruleChangeKicker.textContent = isInitial
          ? "📘 STAGE " + stageNumber + " / " + totalStages + " · SEQUENCE GUIDE"
          : "⚡ CHECKPOINT · STAGE " + stageNumber + " / " + totalStages;
        this.els.ruleChangeTitle.textContent = challenge
          ? meta.label + " · Target = " + challenge.target
          : meta.label;
        this.els.ruleChangeDesc.textContent = challenge
          ? "Solve: " + challenge.left + " " + challenge.op + " ? = " + challenge.target + " (" + meta.explanation + ")"
          : meta.description + (meta.explanation ? " " + meta.explanation : "");
        this.els.overlayRuleChange.classList.remove("hidden");

        if (this.ruleChangeTimer) clearTimeout(this.ruleChangeTimer);
        this.ruleChangeTimer = setTimeout(() => {
          this.hideRuleChange();
        }, 2600);
      }
    }

    hideRuleChange() {
      if (this.ruleChangeTimer) {
        clearTimeout(this.ruleChangeTimer);
        this.ruleChangeTimer = null;
      }
      if (this.els.overlayRuleChange) {
        this.els.overlayRuleChange.classList.add("hidden");
      }
    }

    hideOverlays() {
      this.els.overlayVictory.classList.add("hidden");
      this.els.overlayDefeat.classList.add("hidden");
      this.hidePause();
      this.hideRuleChange();
      this.hideMasterGate();
    }

    isPauseOpen() {
      return Boolean(
        this.els.overlayPause && !this.els.overlayPause.classList.contains("hidden")
      );
    }

    showPause() {
      if (this.els.overlayPause) {
        this.els.overlayPause.classList.remove("hidden");
      }
    }

    hidePause() {
      if (this.els.overlayPause) {
        this.els.overlayPause.classList.add("hidden");
      }
    }

    isMasterGateOpen() {
      return Boolean(
        this.els.overlayMasterGate && !this.els.overlayMasterGate.classList.contains("hidden")
      );
    }

    showMasterGate(mgState, feedback = "", isError = false) {
      if (!this.els.overlayMasterGate || !mgState) return;
      this.updateMasterGate(mgState, feedback, isError);
      this.els.overlayMasterGate.classList.remove("hidden");
    }

    updateMasterGate(mgState, feedback = "", isError = false) {
      if (!mgState) return;
      const sealEls = this.els.masterGateSeals
        ? this.els.masterGateSeals.querySelectorAll(".gate-seal")
        : [];
      mgState.stages.forEach((st, idx) => {
        const el = sealEls[idx];
        if (!el) return;
        el.classList.toggle("is-solved", Boolean(st.solved));
        el.classList.toggle("is-active", !st.solved && idx === mgState.stageIndex);
        const icon = el.querySelector(".gate-seal-icon");
        if (icon) icon.textContent = st.solved ? "🔓" : idx === mgState.stageIndex ? "⚡" : "🔒";
      });

      const activeStage =
        mgState.stages[Math.min(mgState.stageIndex, mgState.stages.length - 1)];
      if (activeStage) {
        this.els.masterGateStageTitle.textContent = activeStage.title;
        this.els.masterGatePrompt.textContent = activeStage.prompt;
        this.els.masterGateHint.textContent = activeStage.hint;
        activeStage.choices.forEach((val, idx) => {
          const btn = this.els.btnGateChoices[idx];
          if (!btn) return;
          btn.textContent = String(val);
          btn.dataset.value = String(val);
        });
      }
      if (this.els.masterGateFeedback) {
        this.els.masterGateFeedback.textContent = feedback || "";
        this.els.masterGateFeedback.className =
          "master-gate-feedback " + (feedback ? (isError ? "is-err" : "is-ok") : "");
      }
    }

    hideMasterGate() {
      if (this.els.overlayMasterGate) {
        this.els.overlayMasterGate.classList.add("hidden");
      }
    }

    showVictory({ stars, score, moves, par, hasNext, isTutorial, customTitle, customSubtitle, breakdown }) {
      const filled = "★".repeat(stars);
      const empty = "☆".repeat(3 - stars);
      this.els.victoryStars.textContent = filled + empty;
      if (this.els.victoryTitle) {
        this.els.victoryTitle.textContent = customTitle
          ? customTitle
          : isTutorial
          ? "Tutorial Complete!"
          : hasNext
          ? "Path Complete!"
          : "Ultimate Victory!";
      }
      this.els.victorySubtitle.textContent = customSubtitle
        ? customSubtitle
        : "Solved in " + moves + " moves (Par " + par + ") · Score: " + score.toLocaleString() + " pts";
      if (this.els.victoryBreakdown && breakdown) {
        this.els.victoryBreakdown.innerHTML =
          '<div class="breakdown-row"><span>Tiles &amp; Checkpoints</span><strong>+' + breakdown.pathScore.toLocaleString() + " pts</strong></div>" +
          '<div class="breakdown-row"><span>Level Clear Bonus</span><strong>+' + breakdown.clearBonus.toLocaleString() + " pts</strong></div>" +
          '<div class="breakdown-row"><span>No-Mistakes Bonus</span><strong>+' + breakdown.noMistakeBonus.toLocaleString() + " pts</strong></div>" +
          '<div class="breakdown-row"><span>Remaining Lives (' + breakdown.livesCount + ' ♥)</span><strong>+' + breakdown.livesBonus.toLocaleString() + " pts</strong></div>" +
          '<div class="breakdown-row"><span>Speed &amp; Star Rating</span><strong>+' + breakdown.efficiency.toLocaleString() + " pts</strong></div>";
      }
      this.els.btnVictoryNext.textContent = hasNext ? "Next Level →" : "All Levels Clear!";
      this.els.btnVictoryNext.disabled = !hasNext;
      this.els.overlayVictory.classList.remove("hidden");
    }

    showDefeat(reasonOrOpts, canUndo = false, finalScore = 0) {
      const opts =
        typeof reasonOrOpts === "object" && reasonOrOpts !== null
          ? reasonOrOpts
          : { title: "GAME OVER", reason: reasonOrOpts, canUndo, finalScore };
      if (this.els.defeatTitle) {
        this.els.defeatTitle.textContent = opts.title || "GAME OVER";
      }
      this.els.defeatReason.textContent = opts.reason || "Out of lives.";
      if (this.els.defeatScore) {
        const displayScore = opts.finalScore !== undefined ? opts.finalScore : 0;
        this.els.defeatScore.textContent = "Final Score: " + displayScore.toLocaleString() + " pts";
      }
      const allowUndo = Boolean(opts.canUndo && !opts.hideUndo);
      this.els.btnDefeatUndo.disabled = !allowUndo;
      this.els.btnDefeatUndo.classList.toggle("hidden", !allowUndo);
      this.els.overlayDefeat.classList.remove("hidden");
    }

    renderMainMenu() {
      const levels = NumberPath.LEVELS;
      const grid = this.els.menuLevelsGrid;
      grid.innerHTML = "";

      let completedCount = 0;
      let totalStars = 0;
      let totalScore = 0;

      levels.forEach((lvl, idx) => {
        const rec = this.getLevelRecord(lvl.id);
        const unlocked = this.isLevelUnlocked(idx);
        const completed = Boolean(rec && rec.completed);
        const stars = rec ? rec.stars : 0;
        const bestScore = rec && rec.bestScore ? rec.bestScore : 0;

        if (completed) completedCount += 1;
        totalStars += stars;
        totalScore += bestScore;

        const card = document.createElement("article");
        card.className =
          "menu-level-card " +
          (completed ? "is-completed" : unlocked ? "is-unlocked" : "is-locked");

        const ruleMeta = NumberPath.Rules.getRuleMeta(lvl.rule);
        const badgeHtml = completed
          ? '<span class="menu-status-badge badge-completed">✓ COMPLETED</span>'
          : unlocked
          ? '<span class="menu-status-badge badge-ready">UNLOCKED</span>'
          : '<span class="menu-status-badge badge-locked">🔒 LOCKED</span>';

        const starStr = "★".repeat(stars) + "☆".repeat(3 - stars);
        const bestScoreStr = completed ? bestScore.toLocaleString() + " pts" : "—";
        const bestMovesStr = completed ? rec.bestMoves + " (Par " + lvl.par + ")" : "Par " + lvl.par;

        const btnClass = completed
          ? "btn-replay-level"
          : unlocked
          ? "btn-play-level"
          : "btn-locked-level";
        const btnLabel = completed
          ? "↻ Replay Level"
          : unlocked
          ? "▶ Play Level"
          : "🔒 Complete Level " + idx;

        card.innerHTML =
          '<div>' +
          '  <div class="menu-card-top">' +
          '    <span class="menu-card-num">LEVEL ' + lvl.id + "</span>" +
               badgeHtml +
          "  </div>" +
          '  <div class="menu-card-meta-row">' +
          '    <span class="rule-badge ' + ruleMeta.badgeClass + '">' + ruleMeta.label + "</span>" +
          '    <span class="menu-card-stars" aria-label="' + stars + ' of 3 stars">' + starStr + "</span>" +
          "  </div>" +
          "</div>" +
          "<div>" +
          '  <h4 class="menu-card-title">' + lvl.name + "</h4>" +
          '  <p class="menu-card-sub">' + (lvl.subtitle || (lvl.rows + "×" + lvl.cols + " Grid")) + "</p>" +
          "</div>" +
          '<div class="menu-card-scores">' +
          '  <div class="menu-card-score-item">' +
          '    <span class="menu-card-score-label">Best Score</span>' +
          '    <span class="menu-card-score-val">' + bestScoreStr + "</span>" +
          "  </div>" +
          '  <div class="menu-card-score-item">' +
          '    <span class="menu-card-score-label">Best Moves</span>' +
          '    <span class="menu-card-score-val">' + bestMovesStr + "</span>" +
          "  </div>" +
          "</div>" +
          '<button type="button" class="menu-card-btn ' + btnClass + '">' + btnLabel + "</button>";

        const actionBtn = card.querySelector(".menu-card-btn");
        actionBtn.addEventListener("click", () => {
          if (!unlocked) {
            if (this.callbacks.onLockedClick) this.callbacks.onLockedClick();
            this.showMenuToast("Complete Level " + idx + " first to unlock Level " + lvl.id + "!");
            return;
          }
          this.hideMainMenu();
          this.hideIntro();
          this.callbacks.onSelectLevel(idx);
          if (this.callbacks.onPlayFromIntro) this.callbacks.onPlayFromIntro();
        });

        grid.appendChild(card);
      });

      const pct = Math.round((completedCount / levels.length) * 100);
      this.els.menuProgressPercent.textContent = pct + "%";
      this.els.menuProgressFill.style.width = pct + "%";
      this.els.menuProgressBar.setAttribute("aria-valuenow", String(pct));
      this.els.menuCompletedCount.textContent = completedCount + " / " + levels.length;
      this.els.menuBestScore.textContent = totalScore.toLocaleString() + " pts";
      this.els.menuStarsCount.textContent = "★ " + totalStars + " / " + levels.length * 3;

      const highestIdx = this.getHighestUnlockedIndex();
      const highestLvl = levels[highestIdx];
      this.els.menuContinueLabel.textContent =
        completedCount === levels.length
          ? "Replay Level " + highestLvl.id
          : completedCount === 0
          ? "Play Level 1"
          : "Continue: Level " + highestLvl.id;
    }

    openHowToModal() {
      this.els.modalHowTo.classList.remove("hidden");
    }

    closeModals() {
      this.els.modalHowTo.classList.add("hidden");
    }

    isModalOpen() {
      return !this.els.modalHowTo.classList.contains("hidden");
    }
  }

  NumberPath.UI = UIController;
})(window);
