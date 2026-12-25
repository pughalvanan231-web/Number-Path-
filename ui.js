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
