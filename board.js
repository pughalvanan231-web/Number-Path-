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
          y: center.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          size: 2.5 + Math.random() * 3,
          color
        });
      }
    }

    spawnFloatingText(r, c, text, color = "#34d399") {
      if (!this.metrics) return;
      const center = this.metrics.cellCenter(r, c);
      this.floatingTexts.push({
        x: center.x,
        y: center.y - 6,
        text,
        color,
        life: 0.75,
        maxLife: 0.75
      });
    }

    clearEffects() {
      this.particles = [];
      this.floatingTexts = [];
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
      this.shakeTimer = 0;
    }

    update(dt) {
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }
      if (this.ruleWave) {
        this.ruleWave.life -= dt;
        if (this.ruleWave.life <= 0) this.ruleWave = null;
      }
      if (this.successWave) {
        this.successWave.life -= dt;
        if (this.successWave.life <= 0) this.successWave = null;
      }
      if (this.masterGateOpening) {
        this.masterGateOpening.life -= dt;
        if (this.masterGateOpening.life <= 0) this.masterGateOpening = null;
      }
      if (this.finalSuccess) {
        this.finalSuccess.life -= dt;
        if (this.finalSuccess.life <= 0) this.finalSuccess = null;
      }
      if (this.hintTile) {
        this.hintTile.life -= dt;
        if (this.hintTile.life <= 0) this.hintTile = null;
      }
      if (this.exitOpenAnim) {
        this.exitOpenAnim.life -= dt;
        if (this.exitOpenAnim.life <= 0) this.exitOpenAnim = null;
      }
      for (let i = this.tileSelections.length - 1; i >= 0; i -= 1) {
        this.tileSelections[i].life -= dt;
        if (this.tileSelections[i].life <= 0) {
          this.tileSelections.splice(i, 1);
        }
      }
      for (let i = this.dangerWarnings.length - 1; i >= 0; i -= 1) {
        this.dangerWarnings[i].life -= dt;
        if (this.dangerWarnings[i].life <= 0) {
          this.dangerWarnings.splice(i, 1);
        }
      }
      for (let i = this.newlyValidHighlights.length - 1; i >= 0; i -= 1) {
        this.newlyValidHighlights[i].life -= dt;
        if (this.newlyValidHighlights[i].life <= 0) {
          this.newlyValidHighlights.splice(i, 1);
        }
      }
      for (let i = this.invalidFlashes.length - 1; i >= 0; i -= 1) {
        this.invalidFlashes[i].life -= dt;
        if (this.invalidFlashes[i].life <= 0) this.invalidFlashes.splice(i, 1);
      }

      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
        const ft = this.floatingTexts[i];
        ft.y -= 34 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    _evaluateCellMove(r, c, ctxInfo) {
      const { wallSet, hazardState, ruleState, numberMap, goalUnlocked, level, nextTurn, playerR, playerC } = ctxInfo;
      const key = r + "," + c;
      if (wallSet.has(key)) return { valid: false, reason: "wall" };
      if (
        playerR !== undefined &&
        playerC !== undefined &&
        NumberPath.Hazards.canLeaveRestrictedZone &&
        !NumberPath.Hazards.canLeaveRestrictedZone(hazardState, playerR, playerC, r - playerR, c - playerC).ok
      ) {
        return { valid: false, reason: "restricted_zone" };
      }
      if (NumberPath.Hazards.isTileBlocked(hazardState, r, c, nextTurn || 0).blocked) {
        return { valid: false, reason: "blocked" };
      }
      const numTile = numberMap.get(key);
      if (numTile && !NumberPath.Rules.canStepOnNumber(ruleState, numTile).ok) {
        return { valid: false, reason: "rule" };
      }
      const specialTile = NumberPath.Rules.getSpecialTileAt(level, r, c);
      if (
        specialTile &&
        NumberPath.Rules.canActivateSpecialTile &&
        !NumberPath.Rules.canActivateSpecialTile(ruleState, specialTile).ok
      ) {
        return { valid: false, reason: "checkpoint_order" };
      }
      if (level.goal.r === r && level.goal.c === c && !goalUnlocked) {
        return { valid: false, reason: "locked_exit" };
      }
      return { valid: true };
    }

    render(state) {
      const { level, player, ruleState, hazardState, masterGateState, timeSec, status } = state;
      const ctx = this.ctx;
      const metrics = this.computeMetrics(level);
      const { cellSize } = metrics;
      const tileRadius = Math.max(8, Math.floor(cellSize * 0.18));
      const Hazards = NumberPath.Hazards;
      const Rules = NumberPath.Rules;

      ctx.clearRect(0, 0, this.logicalSize, this.logicalSize);

      ctx.save();
      if (this.shakeTimer > 0) {
        const intensity = (this.shakeTimer / 0.28) * 7;
        const sx = Math.sin(this.shakeTimer * 75) * intensity;
        const sy = Math.cos(this.shakeTimer * 60) * (intensity * 0.45);
        ctx.translate(sx, sy);
      }

      // Subtle arena backdrop
      const bgGrad = ctx.createRadialGradient(
        this.logicalSize * 0.5,
        this.logicalSize * 0.5,
        24,
        this.logicalSize * 0.5,
        this.logicalSize * 0.5,
        this.logicalSize * 0.72
      );
      bgGrad.addColorStop(0, "#14203c");
      bgGrad.addColorStop(1, "#090e1c");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, this.logicalSize, this.logicalSize);

      const wallSet = new Set(level.walls.map((w) => w[0] + "," + w[1]));
      const numberMap = new Map();
      level.numbers.forEach((n) => numberMap.set(n.r + "," + n.c, n));
      const trailSet = new Set(player.trail.map((p) => p.r + "," + p.c));
      const sentinelPosSet = new Set(
        hazardState.sentinels.map((s) => s.path[s.index][0] + "," + s.path[s.index][1])
      );

      const goalUnlocked = Rules.isGoalUnlocked(ruleState);
      const ctxInfo = {
        wallSet,
        hazardState,
        ruleState,
        numberMap,
        goalUnlocked,
        level,
        nextTurn: player.moves + 1,
        playerR: player.r,
        playerC: player.c
      };

      // Render every rounded-square tile
      for (let r = 0; r < level.rows; r += 1) {
        for (let c = 0; c < level.cols; c += 1) {
          const key = r + "," + c;
          const pos = metrics.cellTopLeft(r, c);
          const center = metrics.cellCenter(r, c);

          const isWall = wallSet.has(key);
          const redTile = Hazards.getRedTileAt(hazardState, r, c);
          const dangerZone = Hazards.getDangerZoneAt(hazardState, r, c);
          const tempBlock = Hazards.getTempBlockedAt(hazardState, r, c);
          const safeTile = Hazards.getSafeTileAt(hazardState, r, c);
          const specialTile = Rules.getSpecialTileAt(level, r, c);
          const crumble = Hazards.getCrumbleAt(hazardState, r, c);
          const spike = Hazards.getSpikeAt(hazardState, r, c);
          const gate = Hazards.getGateAt(hazardState, r, c);
          const sw = Hazards.getSwitchAt(hazardState, r, c);
          const restrictedZone = Hazards.getRestrictedZoneAt
            ? Hazards.getRestrictedZoneAt(hazardState, r, c)
            : null;
          const isStart = level.start.r === r && level.start.c === c;
          const isExit = level.goal.r === r && level.goal.c === c;
          const numTile = numberMap.get(key);

          const isSelected = player.r === r && player.c === c;
          const isVisited = trailSet.has(key);
          const isAdjacent = Math.abs(r - player.r) + Math.abs(c - player.c) === 1;
          const isHovered = this.hoverCell && this.hoverCell.r === r && this.hoverCell.c === c;
          const stepCheck = isAdjacent ? this._evaluateCellMove(r, c, ctxInfo) : { valid: false };
          const isValidNeighbor = isAdjacent && stepCheck.valid && status === "playing";
          const isInvalidNeighbor = isAdjacent && !stepCheck.valid && status === "playing";

          // ------------------------------------------------------------------
          // 1. Base Tile by Type & State (Colorful 2D Rounded-Square Tiles)
          // ------------------------------------------------------------------
          ctx.save();

          if (isWall) {
            // Solid Wall (Blocked / Invalid Obstacle)
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#1e293b",
              bottom: "#0f172a",
              lip: "#060a14",
              border: isHovered && isInvalidNeighbor ? "rgba(251, 113, 133, 0.7)" : "rgba(71, 85, 105, 0.45)",
              borderWidth: 1.5
            });
            // Subtle stone cross-hatch
            const pad = cellSize * 0.25;
            ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(pos.x + pad, pos.y + pad);
            ctx.lineTo(pos.x + cellSize - pad, pos.y + cellSize - pad - 3);
            ctx.moveTo(pos.x + cellSize - pad, pos.y + pad);
            ctx.lineTo(pos.x + pad, pos.y + cellSize - pad - 3);
            ctx.stroke();
          } else if (crumble && crumble.broken) {
            // Collapsed Void (Invalid Tile)
            drawRoundedRect(ctx, pos.x + 2, pos.y + 2, cellSize - 4, cellSize - 4, tileRadius);
            ctx.fillStyle = "rgba(3, 6, 14, 0.92)";
            ctx.fill();
            ctx.strokeStyle = isHovered && isInvalidNeighbor
              ? "rgba(251, 113, 133, 0.75)"
              : "rgba(100, 116, 139, 0.22)";
            ctx.setLineDash([5, 4]);
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.setLineDash([]);
          } else if (isExit) {
            // EXIT Tile (Unlocked vs Master Gate Sealed vs Locked)
            const gateSealed = masterGateState && !masterGateState.unlocked;
            if (gateSealed) {
              drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
                top: "#6d28d9",
                bottom: "#3b0764",
                lip: "#1e0538",
                border: "#fde047",
                borderWidth: 2.4
              });
            } else if (goalUnlocked) {
              drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
                top: "#34d399",
                bottom: "#059669",
                lip: "#065f46",
                border: "#a7f3d0",
