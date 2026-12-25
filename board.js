/* ==========================================================================
   board.js — Responsive 2D Grid Renderer, Tile States & Particle Effects
   ========================================================================== */
(function (global) {
  "use strict";

  const NumberPath = (global.NumberPath = global.NumberPath || {});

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

  function drawBevelTile(ctx, x, y, size, radius, colors) {
    const lip = Math.max(3, Math.floor(size * 0.075));
    const faceH = size - lip;

    // 2D bottom bevel lip
    drawRoundedRect(ctx, x, y + lip, size, faceH, radius);
    ctx.fillStyle = colors.lip;
    ctx.fill();

    // Main colorful tile face
    const grad = ctx.createLinearGradient(0, y, 0, y + faceH);
    grad.addColorStop(0, colors.top);
    grad.addColorStop(1, colors.bottom);
    drawRoundedRect(ctx, x, y, size, faceH, radius);
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle top gloss highlight
    drawRoundedRect(ctx, x + 4, y + 3, size - 8, Math.max(6, faceH * 0.28), Math.max(4, radius - 3));
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.fill();

    // Crisp outer border
    drawRoundedRect(ctx, x, y, size, faceH, radius);
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = colors.borderWidth || 1.5;
    ctx.stroke();
  }

  function drawCornerReticle(ctx, x, y, size, color, lineWidth) {
    const arm = Math.max(7, size * 0.2);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "round";

    // Top-left
    ctx.beginPath();
    ctx.moveTo(x, y + arm);
    ctx.lineTo(x, y);
    ctx.lineTo(x + arm, y);
    ctx.stroke();

    // Top-right
    ctx.beginPath();
    ctx.moveTo(x + size - arm, y);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x + size, y + arm);
    ctx.stroke();

    // Bottom-left
    ctx.beginPath();
    ctx.moveTo(x, y + size - arm);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x + arm, y + size);
    ctx.stroke();

    // Bottom-right
    ctx.beginPath();
    ctx.moveTo(x + size - arm, y + size);
    ctx.lineTo(x + size, y + size);
    ctx.lineTo(x + size, y + size - arm);
    ctx.stroke();
    ctx.restore();
  }

  class Board {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.logicalSize = 600;
      this.dpr = 1;
      this.hoverCell = null;
      this.shakeTimer = 0;
      this.invalidFlashes = [];
      this.newlyValidHighlights = [];
      this.dangerWarnings = [];
      this.ruleWave = null;
      this.successWave = null;
      this.masterGateOpening = null;
      this.finalSuccess = null;
      this.hintTile = null;
      this.tileSelections = [];
      this.exitOpenAnim = null;
      this.sentinelVisuals = [];
      this.particles = [];
      this.floatingTexts = [];
      this.metrics = null;

      this.resize();
      if (typeof global.ResizeObserver === "function") {
        this._observer = new global.ResizeObserver(() => this.resize());
        this._observer.observe(this.canvas);
      }
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const cssSize = Math.max(240, Math.floor(Math.min(rect.width || 600, rect.height || 600)));
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.logicalSize = cssSize;
      this.canvas.width = Math.floor(cssSize * this.dpr);
      this.canvas.height = Math.floor(cssSize * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    computeMetrics(level) {
      const compact = this.logicalSize < 420;
      const pad = compact ? 6 : Math.max(10, Math.floor(this.logicalSize * 0.025));
      const gap = compact ? 4 : Math.max(5, Math.floor(this.logicalSize * 0.014));
      const maxDim = Math.max(level.rows, level.cols);
      const usable = this.logicalSize - pad * 2 - gap * (maxDim - 1);
      const cellSize = Math.floor(usable / maxDim);

      const totalW = cellSize * level.cols + gap * (level.cols - 1);
      const totalH = cellSize * level.rows + gap * (level.rows - 1);
      const offsetX = Math.floor((this.logicalSize - totalW) / 2);
      const offsetY = Math.floor((this.logicalSize - totalH) / 2);

      this.metrics = {
        cellSize,
        gap,
        offsetX,
        offsetY,
        rows: level.rows,
        cols: level.cols,
        cellTopLeft(r, c) {
          return {
            x: offsetX + c * (cellSize + gap),
            y: offsetY + r * (cellSize + gap)
          };
        },
        cellCenter(r, c) {
          return {
            x: offsetX + c * (cellSize + gap) + cellSize / 2,
            y: offsetY + r * (cellSize + gap) + cellSize / 2
          };
        }
      };

      return this.metrics;
    }

    pixelToCell(clientX, clientY) {
      if (!this.metrics) return null;
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      const { offsetX, offsetY, cellSize, gap, rows, cols } = this.metrics;
      const step = cellSize + gap;
      const c = Math.floor((x - offsetX) / step);
      const r = Math.floor((y - offsetY) / step);

      if (r < 0 || r >= rows || c < 0 || c >= cols) return null;

      const localX = x - offsetX - c * step;
      const localY = y - offsetY - r * step;
      if (localX > cellSize || localY > cellSize) return null;

      return { r, c };
    }

    setHoverCell(cell) {
      this.hoverCell = cell;
    }

    triggerInvalidFlash(r, c) {
      this.invalidFlashes.push({ r, c, life: 0.42, maxLife: 0.42 });
    }

    triggerErrorShake() {
      this.shakeTimer = 0.28;
    }

    triggerDangerWarning(r, c) {
      this.dangerWarnings.push({ r, c, life: 0.85, maxLife: 0.85 });
      this.triggerErrorShake();
      this.spawnBurst(r, c, "#fb7185", 20);
      this.spawnBurst(r, c, "#fbbf24", 10);
    }

    triggerRuleChange(originPos, validTiles = []) {
      this.hintTile = null;
      this.ruleWave = {
        r: originPos.r,
        c: originPos.c,
        life: 0.95,
        maxLife: 0.95
      };
      this.newlyValidHighlights = validTiles.map((t) => ({
        r: t.r,
        c: t.c,
        life: 2.8,
        maxLife: 2.8
      }));
      this.spawnBurst(originPos.r, originPos.c, "#fbbf24", 22);
      validTiles.slice(0, 8).forEach((t) => {
        this.spawnBurst(t.r, t.c, "#38bdf8", 5);
      });
    }

    triggerSuccessCelebration(r, c) {
      this.successWave = { r, c, life: 1.1, maxLife: 1.1 };
      const colors = ["#34d399", "#fde047", "#38bdf8", "#a78bfa", "#fb7185"];
      colors.forEach((col) => {
        this.spawnBurst(r, c, col, 8);
      });
    }

    triggerMasterGateOpening(r, c) {
      this.masterGateOpening = { r, c, life: 1.15, maxLife: 1.15 };
      this.ruleWave = { r, c, life: 1.1, maxLife: 1.1 };
      const colors = ["#fde047", "#38bdf8", "#34d399", "#f472b6"];
      colors.forEach((col) => {
        this.spawnBurst(r, c, col, 14);
      });
      this.spawnFloatingText(r, c, "🔓 GATE OPEN!", "#fde047");
    }

    triggerFinalSuccessCelebration(r, c) {
      this.finalSuccess = { r, c, life: 1.5, maxLife: 1.5 };
      this.triggerSuccessCelebration(r, c);
      if (this.metrics) {
        const { rows, cols } = this.metrics;
        const corners = [
          [0, 0],
          [0, cols - 1],
          [rows - 1, 0],
          [rows - 1, cols - 1]
        ];
        corners.forEach(([cr, cc], idx) => {
          const palette = ["#fde047", "#34d399", "#38bdf8", "#c084fc"];
          this.spawnBurst(cr, cc, palette[idx % palette.length], 10);
        });
      }
    }

    triggerHintHighlight(r, c) {
      this.hintTile = { r, c, life: 3.0, maxLife: 3.0 };
      this.spawnBurst(r, c, "#38bdf8", 12);
    }

    triggerTileSelection(r, c) {
      this.tileSelections.push({ r, c, life: 0.38, maxLife: 0.38 });
    }

    triggerExitUnlock(r, c) {
      this.exitOpenAnim = { r, c, life: 0.9, maxLife: 0.9 };
      this.spawnBurst(r, c, "#34d399", 16);
      this.spawnBurst(r, c, "#fde047", 10);
      this.spawnFloatingText(r, c, "🔓 EXIT OPEN!", "#34d399");
    }

    spawnBurst(r, c, color, count = 14) {
      if (!this.metrics) return;
      const center = this.metrics.cellCenter(r, c);
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 55 + Math.random() * 110;
        this.particles.push({
          x: center.x,
