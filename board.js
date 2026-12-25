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
                borderWidth: 2.2
              });
            } else {
              drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
                top: "#334155",
                bottom: "#1e293b",
                lip: "#0f172a",
                border: "rgba(251, 191, 36, 0.55)",
                borderWidth: 1.8
              });
            }
          } else if (redTile) {
            // Static Dangerous Red Tile
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#e11d48",
              bottom: "#9f1239",
              lip: "#4c0519",
              border: "#fda4af",
              borderWidth: 2.2
            });
          } else if (dangerZone && Hazards.isDangerZoneArmed(dangerZone, player.moves)) {
            // Armed Temporary Danger Zone (Red)
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#be123c",
              bottom: "#881337",
              lip: "#4c0519",
              border: "#fda4af",
              borderWidth: 2.2
            });
          } else if (dangerZone && Hazards.isDangerZoneWarning(dangerZone, player.moves)) {
            // Warning Phase Temporary Danger Zone (Amber Warning)
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#92400e",
              bottom: "#78350f",
              lip: "#451a03",
              border: "#fbbf24",
              borderWidth: 2.2
            });
          } else if (tempBlock && Hazards.isTempBlocked(tempBlock, player.moves)) {
            // Temporarily Blocked Tile
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#475569",
              bottom: "#334155",
              lip: "#1e293b",
              border: "#fbbf24",
              borderWidth: 2
            });
          } else if (tempBlock && Hazards.isTempBlockedWarning(tempBlock, player.moves)) {
            // Temp Blocked Warning Phase
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#713f12",
              bottom: "#422006",
              lip: "#1c1917",
              border: "#fde047",
              borderWidth: 2
            });
          } else if (specialTile) {
            const stUsed = Rules.isSpecialTileUsed(ruleState, r, c);
            if (stUsed) {
              drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
                top: "#065f46",
                bottom: "#064e3b",
                lip: "#022c22",
                border: "#6ee7b7",
                borderWidth: 1.8
              });
            } else {
              const palByType = {
                addition: { top: "#0ea5e9", bottom: "#0284c7", lip: "#075985", border: "#bae6fd", borderWidth: 2.2 },
                subtraction: { top: "#f97316", bottom: "#c2410c", lip: "#7c2d12", border: "#fed7aa", borderWidth: 2.2 },
                multiplication: { top: "#9333ea", bottom: "#6b21a8", lip: "#3b0764", border: "#e9d5ff", borderWidth: 2.2 },
                checkpoint: { top: "#14b8a6", bottom: "#0f766e", lip: "#134e4a", border: "#99f6e4", borderWidth: 2.2 },
                bonus: { top: "#fbbf24", bottom: "#d97706", lip: "#92400e", border: "#fef08a", borderWidth: 2.2 }
              };
              drawBevelTile(
                ctx,
                pos.x,
                pos.y,
                cellSize,
                tileRadius,
                palByType[specialTile.type] || palByType.addition
              );
            }
          } else if (numTile) {
            const collected = Rules.isCollected(ruleState, r, c);
            const discoveredInvalid = Rules.isDiscoveredInvalid(ruleState, r, c);

            if (collected) {
              // COMPLETED / Selected Path Number Tile
              drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
                top: "#10b981",
                bottom: "#047857",
                lip: "#064e3b",
                border: "#a7f3d0",
                borderWidth: 2
              });
            } else if (discoveredInvalid) {
              // INVALID Number Tile (tested and failed rule)
              drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
                top: "#7f1d1d",
                bottom: "#450a0a",
                lip: "#2a0505",
                border: "#fb7185",
                borderWidth: 1.8
              });
            } else if (crumble) {
              // Number on Crumble Glass Special Tile
              drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
                top: "#0284c7",
                bottom: "#0369a1",
                lip: "#0c4a6e",
                border: "#bae6fd",
                borderWidth: 1.8
              });
            } else {
              // Standard Unvisited Number Tile (does not spoil rule answer!)
              drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
                top: "#4f46e5",
                bottom: "#3730a3",
                lip: "#1e1b4b",
                border: "#a5b4fc",
                borderWidth: 1.8
              });
            }
          } else if (spike && Hazards.isSpikeArmed(spike, player.moves)) {
            // Armed HAZARD Tile
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#be123c",
              bottom: "#881337",
              lip: "#4c0519",
              border: "#fda4af",
              borderWidth: 2
            });
          } else if (sw) {
            // SPECIAL Switch Tile (Golden Amber)
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#f59e0b",
              bottom: "#b45309",
              lip: "#78350f",
              border: "#fde68a",
              borderWidth: 1.8
            });
          } else if (gate && !gate.open) {
            // SPECIAL Locked Laser Gate Tile
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#7c2d12",
              bottom: "#451a03",
              lip: "#270e02",
              border: "#fbbf24",
              borderWidth: 2
            });
          } else if (crumble) {
            // SPECIAL Crumble Glass Tile
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#29466e",
              bottom: "#1b304d",
              lip: "#0f1c30",
              border: "#7dd3fc",
              borderWidth: 1.6
            });
          } else if (safeTile) {
            // Dedicated Safe Tile
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#0f766e",
              bottom: "#115e59",
              lip: "#064e3b",
              border: "#5eead4",
              borderWidth: 1.8
            });
          } else if (isStart) {
            // START Tile
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#1d4ed8",
              bottom: "#1e3a8a",
              lip: "#172554",
              border: "#93c5fd",
              borderWidth: 1.8
            });
          } else if (isVisited) {
            // Completed / Visited Empty Tile
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#1e3254",
              bottom: "#15243d",
              lip: "#0c1526",
              border: "rgba(52, 211, 153, 0.35)",
              borderWidth: 1.4
            });
          } else {
            // Empty Standard Floor Tile
            drawBevelTile(ctx, pos.x, pos.y, cellSize, tileRadius, {
              top: "#1c2845",
              bottom: "#141d35",
              lip: "#0c1222",
              border: "rgba(148, 163, 184, 0.22)",
              borderWidth: 1.3
            });
          }

          ctx.restore();

          // ------------------------------------------------------------------
          // 2. Tile Symbols, Labels & Special Mechanics
          // ------------------------------------------------------------------
          if (isWall || (crumble && crumble.broken)) {
            if (isHovered && isInvalidNeighbor) {
              this._drawInvalidOverlay(ctx, pos, cellSize, tileRadius, center);
            }
            continue;
          }

          // Static Dangerous Red Tile Emblem
          if (redTile) {
            ctx.save();
            ctx.fillStyle = "#ffe4e6";
            ctx.font = "900 " + Math.floor(cellSize * 0.36) + "px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("☠", center.x, center.y - 1);
            ctx.restore();
          }

          // Temporary Danger Zone Indicators (Armed / Warning / Countdown)
          if (dangerZone) {
            const dzArmed = Hazards.isDangerZoneArmed(dangerZone, player.moves);
            const dzWarn = Hazards.isDangerZoneWarning(dangerZone, player.moves);
            const dzUntil = Hazards.turnsUntilDangerZoneArmed(dangerZone, player.moves);
            ctx.save();
            if (dzArmed) {
              ctx.strokeStyle = "rgba(254, 205, 211, 0.7)";
              ctx.lineWidth = 2;
              drawRoundedRect(ctx, pos.x + 5, pos.y + 5, cellSize - 10, cellSize - 14, Math.max(4, tileRadius - 3));
              ctx.stroke();

              ctx.fillStyle = "#ffe4e6";
              ctx.font = "900 " + Math.max(10, Math.floor(cellSize * 0.19)) + "px sans-serif";
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
              ctx.fillText("⚠", pos.x + 6, pos.y + 4);
            } else if (dzWarn) {
              const wPulse = 0.6 + 0.4 * Math.sin(timeSec * 10);
              ctx.globalAlpha = wPulse;
              ctx.fillStyle = "#fde047";
              ctx.font = "900 " + Math.max(10, Math.floor(cellSize * 0.22)) + "px sans-serif";
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
              ctx.fillText("⚠", pos.x + 6, pos.y + 4);
              ctx.textAlign = "right";
              ctx.textBaseline = "bottom";
              ctx.fillText("1", pos.x + cellSize - 6, pos.y + cellSize - 7);
            } else {
              ctx.fillStyle = "rgba(251, 191, 36, 0.72)";
              ctx.font = "800 " + Math.max(10, Math.floor(cellSize * 0.17)) + "px sans-serif";
              ctx.textAlign = "right";
              ctx.textBaseline = "bottom";
              ctx.fillText(String(dzUntil), pos.x + cellSize - 6, pos.y + cellSize - 7);
            }
            ctx.restore();
          }

          // Temporary Blocked Tile Label
          if (tempBlock) {
            const tbBlocked = Hazards.isTempBlocked(tempBlock, player.moves);
            const tbWarn = Hazards.isTempBlockedWarning(tempBlock, player.moves);
            ctx.save();
            if (tbBlocked) {
              ctx.fillStyle = "#fde68a";
              ctx.font = "900 " + Math.max(10, Math.floor(cellSize * 0.22)) + "px sans-serif";
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
              ctx.fillText("⛔", pos.x + 5, pos.y + 4);
            } else if (tbWarn) {
              ctx.fillStyle = "#fde047";
              ctx.font = "900 " + Math.max(10, Math.floor(cellSize * 0.2)) + "px sans-serif";
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
              ctx.fillText("⏳", pos.x + 5, pos.y + 4);
            }
            ctx.restore();
          }

          // Unique Visual Design for Each of the 5 Special Tiles
          if (specialTile) {
            const stUsed = Rules.isSpecialTileUsed(ruleState, r, c);
            const stType = specialTile.type || "addition";
            const stAllowed = Rules.canActivateSpecialTile
              ? Rules.canActivateSpecialTile(ruleState, specialTile).ok
              : true;
            ctx.save();

            if (!stUsed) {
              if (stType === "addition") {
                // Circular cyan medallion
                ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
                ctx.beginPath();
                ctx.arc(center.x, center.y - 4, cellSize * 0.25, 0, Math.PI * 2);
                ctx.fill();
              } else if (stType === "subtraction") {
                // Diamond coral emblem frame
                const d = cellSize * 0.27;
                ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
                ctx.beginPath();
                ctx.moveTo(center.x, center.y - 4 - d);
                ctx.lineTo(center.x + d, center.y - 4);
                ctx.lineTo(center.x, center.y - 4 + d);
                ctx.lineTo(center.x - d, center.y - 4);
                ctx.closePath();
                ctx.fill();
              } else if (stType === "multiplication") {
                // Pulsing violet ring
                ctx.strokeStyle = "rgba(253, 224, 71, 0.65)";
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.arc(center.x, center.y - 4, cellSize * 0.25, 0, Math.PI * 2);
                ctx.stroke();
              } else if (stType === "checkpoint") {
                // Beacon ring
                const bPulse = 0.22 + Math.sin(timeSec * 5) * 0.04;
                ctx.strokeStyle = "rgba(204, 251, 241, 0.7)";
                ctx.lineWidth = 2;
                ctx.setLineDash([4, 3]);
                ctx.beginPath();
                ctx.arc(center.x, center.y - 4, cellSize * bPulse, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
              } else if (stType === "bonus") {
                // Sparkling golden shimmer
                const gAlpha = 0.4 + 0.4 * Math.sin(timeSec * 6);
                ctx.strokeStyle = "rgba(255, 255, 255, " + gAlpha.toFixed(2) + ")";
                ctx.lineWidth = 2;
                drawRoundedRect(ctx, pos.x + 5, pos.y + 4, cellSize - 10, cellSize - 14, Math.max(5, tileRadius - 3));
                ctx.stroke();
              }
            }

            ctx.fillStyle = stUsed
              ? "#a7f3d0"
              : !stAllowed
              ? "#fde68a"
              : stType === "bonus"
              ? "#1e1b4b"
              : "#ffffff";
            ctx.font = "900 " + Math.floor(cellSize * 0.34) + "px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            const mainSymbol =
              stType === "checkpoint" && specialTile.order !== undefined && !stUsed
                ? "⚑" + specialTile.order
                : specialTile.symbol || "★";
            ctx.fillText(mainSymbol, center.x, center.y - 5);

            ctx.font = "800 " + Math.max(9, Math.floor(cellSize * 0.14)) + "px sans-serif";
            const subLabel = stUsed
              ? "DONE"
              : !stAllowed && specialTile.order !== undefined
              ? "WAIT ⚑" + ((ruleState.checkpointOrder || 0) + 1)
              : specialTile.label || stType.toUpperCase();
            ctx.fillText(
              subLabel,
              center.x,
              pos.y + cellSize - Math.max(10, cellSize * 0.16)
            );
            ctx.restore();
          }

          // Restricted Movement Zone (One-Way Directional Exit Overlay)
          if (restrictedZone) {
            ctx.save();
            ctx.strokeStyle = "rgba(251, 191, 36, 0.78)";
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 4]);
            drawRoundedRect(
              ctx,
              pos.x + 3,
              pos.y + 3,
              cellSize - 6,
              cellSize - 10,
              Math.max(5, tileRadius - 2)
            );
            ctx.stroke();
            ctx.setLineDash([]);

            const pillW = Math.max(28, Math.floor(cellSize * 0.56));
            const pillH = Math.max(14, Math.floor(cellSize * 0.22));
            const pillX = pos.x + cellSize - pillW - 4;
            const pillY = pos.y + 4;
            ctx.fillStyle = "rgba(217, 119, 6, 0.94)";
            drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 6);
            ctx.fill();
            ctx.strokeStyle = "#fef08a";
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.fillStyle = "#fffbeb";
            ctx.font = "900 " + Math.max(9, Math.floor(cellSize * 0.15)) + "px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(
              "ONLY " + restrictedZone.symbol,
              pillX + pillW / 2,
              pillY + pillH / 2 + 0.5
            );
            ctx.restore();
          }

          // Safe Tile Shield Emblem
          if (safeTile) {
            ctx.save();
            ctx.fillStyle = "#ccfbf1";
            ctx.font = "800 " + Math.max(10, Math.floor(cellSize * 0.2)) + "px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("SAFE", center.x, center.y - 2);
            ctx.restore();
          }

          // Crumble glass cracks
          if (crumble && !crumble.broken) {
            ctx.save();
            ctx.strokeStyle = "rgba(224, 242, 254, 0.6)";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(pos.x + cellSize * 0.2, pos.y + cellSize * 0.2);
            ctx.lineTo(center.x - 2, center.y + 2);
            ctx.lineTo(pos.x + cellSize * 0.78, pos.y + cellSize * 0.32);
            ctx.moveTo(center.x - 2, center.y + 2);
            ctx.lineTo(pos.x + cellSize * 0.34, pos.y + cellSize * 0.76);
            ctx.stroke();
            ctx.restore();
          }

          // Pulse Spikes
          if (spike) {
            const armed = Hazards.isSpikeArmed(spike, player.moves);
            const until = Hazards.turnsUntilSpikeArmed(spike, player.moves);
            ctx.save();
            if (armed) {
              const sOff = cellSize * 0.19;
              const sRad = cellSize * 0.1;
              ctx.fillStyle = "#ffe4e6";
              [
                [-sOff, -sOff],
                [sOff, -sOff],
                [-sOff, sOff],
                [sOff, sOff]
              ].forEach(([dx, dy]) => {
                ctx.beginPath();
                ctx.moveTo(center.x + dx, center.y + dy - sRad);
                ctx.lineTo(center.x + dx - sRad * 0.85, center.y + dy + sRad * 0.8);
                ctx.lineTo(center.x + dx + sRad * 0.85, center.y + dy + sRad * 0.8);
                ctx.closePath();
                ctx.fill();
              });
            } else {
              // Retracted warning dots + countdown pip
              ctx.fillStyle = "rgba(251, 113, 133, 0.55)";
              const sOff = cellSize * 0.18;
              [
                [-sOff, -sOff],
                [sOff, -sOff],
                [-sOff, sOff],
                [sOff, sOff]
              ].forEach(([dx, dy]) => {
                ctx.beginPath();
                ctx.arc(center.x + dx, center.y + dy, 3.2, 0, Math.PI * 2);
                ctx.fill();
              });

              ctx.fillStyle = "#fde047";
              ctx.font = "800 " + Math.max(10, Math.floor(cellSize * 0.19)) + "px sans-serif";
              ctx.textAlign = "right";
              ctx.textBaseline = "bottom";
              ctx.fillText(String(until), pos.x + cellSize - 6, pos.y + cellSize - 7);
            }
            ctx.restore();
          }

          // Laser Gates
          if (gate) {
            ctx.save();
            if (!gate.open) {
              ctx.strokeStyle = "#fde047";
              ctx.lineWidth = 3;
              [-0.18, 0, 0.18].forEach((offset) => {
                ctx.beginPath();
                ctx.moveTo(pos.x + 8, center.y + cellSize * offset - 2);
                ctx.lineTo(pos.x + cellSize - 8, center.y + cellSize * offset - 2);
                ctx.stroke();
              });
            } else {
              ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
              ctx.setLineDash([4, 4]);
              ctx.lineWidth = 1.6;
              drawRoundedRect(ctx, pos.x + 6, pos.y + 6, cellSize - 12, cellSize - 16, 6);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            ctx.restore();
          }

          // Pressure Switch
          if (sw) {
            ctx.save();
            ctx.fillStyle = "#fffbeb";
            ctx.font = "800 " + Math.floor(cellSize * 0.36) + "px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("⚡", center.x, center.y - 1);
            ctx.restore();
          }

          // START Tile Label
          if (isStart) {
            ctx.save();
            ctx.fillStyle = "#dbeafe";
            ctx.font = "800 " + Math.max(10, Math.floor(cellSize * 0.19)) + "px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("START", center.x, center.y - 2);
            ctx.restore();
          }

          // EXIT Tile Label
          if (isExit) {
            const gateSealed = masterGateState && !masterGateState.unlocked;
            ctx.save();
            if (gateSealed) {
              const gPulse = 1 + Math.sin(timeSec * 5) * 0.05;
              ctx.translate(center.x, center.y - 4);
              ctx.scale(gPulse, gPulse);
              ctx.fillStyle = "#fef08a";
              ctx.font = "900 " + Math.max(9, Math.floor(cellSize * 0.2)) + "px sans-serif";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText("👑 GATE", 0, -2);
              ctx.restore();

              // Draw 3 seal progress crystals on the locked Master Gate tile
              ctx.save();
              const stages = masterGateState.stages || [];
              const spacing = Math.max(8, cellSize * 0.22);
              stages.forEach((st, idx) => {
                const sx = center.x + (idx - 1) * spacing;
                const sy = pos.y + cellSize - Math.max(11, cellSize * 0.19);
                ctx.beginPath();
                ctx.arc(sx, sy, Math.max(3, cellSize * 0.065), 0, Math.PI * 2);
                ctx.fillStyle = st.solved ? "#34d399" : "#f59e0b";
                ctx.fill();
                ctx.strokeStyle = "#fffbeb";
                ctx.lineWidth = 1.1;
                ctx.stroke();
              });
              ctx.restore();
            } else {
              const pulse = goalUnlocked ? 1 + Math.sin(timeSec * 4.5) * 0.06 : 1;
              ctx.translate(center.x, center.y - 2);
              ctx.scale(pulse, pulse);
              if (goalUnlocked) {
                ctx.fillStyle = "#ecfdf5";
                ctx.font = "900 " + Math.max(12, Math.floor(cellSize * 0.25)) + "px sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("EXIT", 0, 0);
              } else {
                ctx.fillStyle = "#cbd5e1";
                ctx.font = "800 " + Math.max(10, Math.floor(cellSize * 0.2)) + "px sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("🔒 EXIT", 0, 0);
              }
              ctx.restore();
            }
          }

          // Number Tile Numeral & Completed/Invalid Badge
          if (numTile) {
            const collected = Rules.isCollected(ruleState, r, c);
            const discoveredInvalid = Rules.isDiscoveredInvalid(ruleState, r, c);
            const label = Rules.formatTileValue(ruleState.mode, numTile.value);

            ctx.save();
            ctx.fillStyle = collected
              ? "#ecfdf5"
              : discoveredInvalid
              ? "#fecdd3"
              : "#ffffff";
            ctx.font = "900 " + Math.floor(cellSize * 0.42) + "px 'Segoe UI', system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(label, center.x, center.y - 1);

            if (collected) {
              ctx.fillStyle = "#d1fae5";
              ctx.font = "900 " + Math.max(10, Math.floor(cellSize * 0.2)) + "px sans-serif";
              ctx.textAlign = "right";
              ctx.textBaseline = "top";
              ctx.fillText("✓", pos.x + cellSize - 6, pos.y + 4);
            } else if (discoveredInvalid) {
              ctx.fillStyle = "#fb7185";
              ctx.font = "900 " + Math.max(10, Math.floor(cellSize * 0.19)) + "px sans-serif";
              ctx.textAlign = "right";
              ctx.textBaseline = "top";
              ctx.fillText("✕", pos.x + cellSize - 6, pos.y + 4);
            }
            ctx.restore();
          }

          // ------------------------------------------------------------------
          // 3. Visual State Overlays: Selected Path / Hover / Invalid
          // ------------------------------------------------------------------
          const isReachableNeighbor =
            isAdjacent &&
            !isWall &&
            !(crumble && crumble.broken) &&
            !(gate && !gate.open) &&
            !(tempBlock && Hazards.isTempBlocked(tempBlock, player.moves + 1)) &&
            !(numTile && Rules.isDiscoveredInvalid(ruleState, r, c)) &&
            status === "playing";

          if (isReachableNeighbor) {
            const dangerNext = Hazards.isTileDangerousOnTurn(
              hazardState,
              { r: player.r, c: player.c },
              { r, c },
              player.moves + 1
            );
            const ruleOk = !numTile || Rules.canStepOnNumber(ruleState, numTile).ok;

            ctx.save();
            drawRoundedRect(ctx, pos.x + 1, pos.y + 1, cellSize - 2, cellSize - 6, tileRadius);
            if (level.safePathHighlight && dangerNext.dangerous) {
              // Warning border on dangerous adjacent tile
              ctx.strokeStyle = isHovered ? "#fb7185" : "rgba(251, 113, 133, 0.85)";
              ctx.lineWidth = isHovered ? 2.8 : 2.1;
              ctx.setLineDash([5, 3]);
              ctx.stroke();
              ctx.setLineDash([]);
            } else if (level.safePathHighlight && ruleOk && !dangerNext.dangerous) {
              // Safe-Path Highlighting
              ctx.strokeStyle = isHovered ? "#6ee7b7" : "rgba(52, 211, 153, 0.88)";
              ctx.lineWidth = isHovered ? 3 : 2.3;
              ctx.stroke();
            } else {
              ctx.strokeStyle = isHovered ? "#67e8f9" : "rgba(56, 189, 248, 0.55)";
              ctx.lineWidth = isHovered ? 2.8 : 1.6;
              ctx.stroke();
            }

            if (!numTile && !isExit && !sw && !isStart && !safeTile && !redTile && !sentinelPosSet.has(key)) {
              ctx.fillStyle = isHovered ? "#67e8f9" : "rgba(103, 232, 249, 0.45)";
              ctx.beginPath();
              ctx.arc(center.x, center.y - 2, isHovered ? 5 : 3.2, 0, Math.PI * 2);
              ctx.fill();
            }

            if (isHovered) {
              drawCornerReticle(
                ctx,
                pos.x + 3,
                pos.y + 3,
                cellSize - 6,
                dangerNext.dangerous ? "#fb7185" : "#f8fafc",
                2.2
              );
            }
            ctx.restore();
          } else if (isHovered && isInvalidNeighbor) {
            this._drawInvalidOverlay(ctx, pos, cellSize, tileRadius, center);
          }

          // Tutorial Mode: softly highlight all uncollected tiles valid for current rule
          if (
            level.isTutorial &&
            status === "playing" &&
            numTile &&
            !Rules.isCollected(ruleState, r, c) &&
            Rules.canStepOnNumber(ruleState, numTile).ok
          ) {
            const tutPulse = 0.5 + 0.35 * Math.sin(timeSec * 4.5);
            ctx.save();
            ctx.globalAlpha = tutPulse;
            drawRoundedRect(ctx, pos.x + 2, pos.y + 2, cellSize - 4, cellSize - 8, tileRadius - 1);
            ctx.strokeStyle = "#38bdf8";
            ctx.lineWidth = 2.4;
            ctx.stroke();
            ctx.restore();
          }

          // Active Selected Tile (Player's current tile)
          if (isSelected) {
            ctx.save();
            drawRoundedRect(ctx, pos.x - 1, pos.y - 1, cellSize + 2, cellSize - 2, tileRadius + 1);
            ctx.strokeStyle = "#f8fafc";
            ctx.lineWidth = 2.6;
            ctx.stroke();
            drawCornerReticle(ctx, pos.x + 2, pos.y + 2, cellSize - 4, "#38bdf8", 2.4);
            ctx.restore();
          }
        }
      }

      // Draw Patrol Sentinels (Hazard Tiles) with smooth motion interpolation
      hazardState.sentinels.forEach((sent, idx) => {
        const curPos = sent.path[sent.index];
        const nextStep = Hazards.getNextSentinelStep(sent);
        if (!this.sentinelVisuals[idx]) {
          this.sentinelVisuals[idx] = { r: curPos[0], c: curPos[1] };
        }
        const sv = this.sentinelVisuals[idx];
        sv.r += (curPos[0] - sv.r) * 0.28;
        sv.c += (curPos[1] - sv.c) * 0.28;
        const curCenter = metrics.cellCenter(sv.r, sv.c);
        const nextCenter = metrics.cellCenter(nextStep.pos[0], nextStep.pos[1]);

        ctx.save();
        ctx.strokeStyle = "rgba(249, 115, 22, 0.25)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        sent.path.forEach((p, idx) => {
          const pc = metrics.cellCenter(p[0], p[1]);
          if (idx === 0) ctx.moveTo(pc.x, pc.y);
          else ctx.lineTo(pc.x, pc.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);

        const dx = nextCenter.x - curCenter.x;
        const dy = nextCenter.y - curCenter.y;
        const dist = Math.hypot(dx, dy) || 1;
        const arrowX = curCenter.x + (dx / dist) * cellSize * 0.38;
        const arrowY = curCenter.y + (dy / dist) * cellSize * 0.38;
        ctx.fillStyle = "#fb923c";
        ctx.beginPath();
        ctx.arc(arrowX, arrowY, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Warning indicator on sentinel's next destination tile
        const nextTopLeft = metrics.cellTopLeft(nextStep.pos[0], nextStep.pos[1]);
        const warnPulse = 0.45 + 0.35 * Math.sin(timeSec * 8);
        ctx.save();
        ctx.globalAlpha = warnPulse;
        drawRoundedRect(
          ctx,
          nextTopLeft.x + 3,
          nextTopLeft.y + 3,
          cellSize - 6,
          cellSize - 10,
          Math.max(5, tileRadius - 2)
        );
        ctx.strokeStyle = "#fb923c";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        const sR = cellSize * 0.27;
        ctx.translate(curCenter.x, curCenter.y - 1);
        ctx.rotate(timeSec * 1.4);
        ctx.fillStyle = "#f97316";
        ctx.strokeStyle = "#ffedd5";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -sR);
        ctx.lineTo(sR, 0);
        ctx.lineTo(0, sR);
        ctx.lineTo(-sR, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#090e1a";
        ctx.beginPath();
        ctx.arc(0, 0, sR * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Render Newly Valid Tile Highlights (during checkpoint rule shift)
      this.newlyValidHighlights.forEach((hl) => {
        const ratio = Math.max(0, hl.life / hl.maxLife);
        const pulse = 0.55 + 0.45 * Math.sin(timeSec * 10);
        const pos = metrics.cellTopLeft(hl.r, hl.c);
        ctx.save();
        ctx.globalAlpha = Math.min(1, ratio * 1.4) * pulse;
        drawRoundedRect(ctx, pos.x - 2, pos.y - 2, cellSize + 4, cellSize - 2, tileRadius + 2);
        ctx.fillStyle = "rgba(251, 191, 36, 0.16)";
        ctx.fill();
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      });

      // Render Hint Beacon Highlight
      if (this.hintTile) {
        const hPos = metrics.cellTopLeft(this.hintTile.r, this.hintTile.c);
        const hPulse = 0.6 + 0.4 * Math.sin(timeSec * 8);
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.hintTile.life * 2) * hPulse;
        drawRoundedRect(ctx, hPos.x - 3, hPos.y - 3, cellSize + 6, cellSize, tileRadius + 3);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 3.5;
        ctx.stroke();

        ctx.fillStyle = "#fde047";
        ctx.font = "900 " + Math.max(12, Math.floor(cellSize * 0.25)) + "px sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "top";
        ctx.fillText("💡", hPos.x + cellSize - 4, hPos.y + 4);
        ctx.restore();
      }

      // Render Tile Selection Pulse Rings
      this.tileSelections.forEach((sel) => {
        const progress = 1 - sel.life / sel.maxLife;
        const sCenter = metrics.cellCenter(sel.r, sel.c);
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - progress) * 0.85);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(sCenter.x, sCenter.y, cellSize * (0.28 + progress * 0.34), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // Render EXIT Opening Shockwave
      if (this.exitOpenAnim) {
        const progress = 1 - this.exitOpenAnim.life / this.exitOpenAnim.maxLife;
        const eCenter = metrics.cellCenter(this.exitOpenAnim.r, this.exitOpenAnim.c);
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - progress) * 0.9);
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(eCenter.x, eCenter.y, cellSize * (0.4 + progress * 1.1), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Render Expanding Rule-Change Shockwave
      if (this.ruleWave) {
        const progress = 1 - this.ruleWave.life / this.ruleWave.maxLife;
        const wCenter = metrics.cellCenter(this.ruleWave.r, this.ruleWave.c);
        const radius = progress * this.logicalSize * 0.85;
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - progress) * 0.75);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(wCenter.x, wCenter.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(wCenter.x, wCenter.y, radius * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Render Success Celebration Wave
      if (this.successWave) {
        const progress = 1 - this.successWave.life / this.successWave.maxLife;
        const sCenter = metrics.cellCenter(this.successWave.r, this.successWave.c);
        const radius = progress * this.logicalSize * 0.95;
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - progress) * 0.88);
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(sCenter.x, sCenter.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sCenter.x, sCenter.y, radius * 0.65, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Render Number Master Gate Opening Doors + Light Beam Animation
      if (this.masterGateOpening) {
        const progress = 1 - this.masterGateOpening.life / this.masterGateOpening.maxLife;
        const gPos = metrics.cellTopLeft(this.masterGateOpening.r, this.masterGateOpening.c);
        const gCenter = metrics.cellCenter(this.masterGateOpening.r, this.masterGateOpening.c);
        const eased = 1 - Math.pow(1 - progress, 3);
        const halfW = cellSize * 0.48;
        const slideOffset = eased * halfW * 1.15;
        const doorW = Math.max(2, halfW * (1 - eased * 0.85));

        ctx.save();
        // Vertical golden light shaft from unlocked gate
        const beamGrad = ctx.createRadialGradient(
          gCenter.x,
          gCenter.y,
          4,
          gCenter.x,
          gCenter.y,
          cellSize * (0.7 + eased * 1.3)
        );
        beamGrad.addColorStop(0, "rgba(254, 240, 138, 0.85)");
        beamGrad.addColorStop(0.5, "rgba(52, 211, 153, 0.4)");
        beamGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.arc(gCenter.x, gCenter.y, cellSize * (0.7 + eased * 1.3), 0, Math.PI * 2);
        ctx.fill();

        // Sliding left & right golden armored gate doors
        ctx.fillStyle = "rgba(109, 40, 217, 0.92)";
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, gPos.x + 2 - slideOffset, gPos.y + 4, doorW, cellSize - 10, 5);
        ctx.fill();
        ctx.stroke();

        drawRoundedRect(
          ctx,
          gPos.x + cellSize - 2 - doorW + slideOffset,
          gPos.y + 4,
          doorW,
          cellSize - 10,
          5
        );
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Render Final Victory Multi-Ring Radiance
      if (this.finalSuccess) {
        const progress = 1 - this.finalSuccess.life / this.finalSuccess.maxLife;
        const fCenter = metrics.cellCenter(this.finalSuccess.r, this.finalSuccess.c);
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - progress) * 0.8);
        [0.45, 0.78, 1.12].forEach((mult, idx) => {
          ctx.strokeStyle = ["#fde047", "#34d399", "#38bdf8"][idx];
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(fCenter.x, fCenter.y, progress * this.logicalSize * mult, 0, Math.PI * 2);
          ctx.stroke();
        });
        ctx.restore();
      }

      // Render Tutorial Arrow Guiding Beginner to Next Valid Tile
      if (level.isTutorial && status === "playing") {
        const tutTarget = this._getTutorialNextTarget(level, player, ctxInfo);
        if (tutTarget) {
          this._drawTutorialArrow(ctx, metrics, player, tutTarget, timeSec);
        }
      }

      // Render Hazard Warning Alert Animation (life penalty feedback)
      this.dangerWarnings.forEach((warn) => {
        const progress = 1 - warn.life / warn.maxLife;
        const wCenter = metrics.cellCenter(warn.r, warn.c);
        const wPos = metrics.cellTopLeft(warn.r, warn.c);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - progress);
        drawRoundedRect(ctx, wPos.x - 2, wPos.y - 2, cellSize + 4, cellSize, tileRadius + 2);
        ctx.fillStyle = "rgba(225, 29, 72, 0.42)";
        ctx.fill();
        ctx.strokeStyle = "#fb7185";
        ctx.lineWidth = 3.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(wCenter.x, wCenter.y, (0.35 + progress * 0.75) * cellSize, 0, Math.PI * 2);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      });

      // Render Invalid Flash Feedback
      this.invalidFlashes.forEach((flash) => {
        const alpha = Math.max(0, flash.life / flash.maxLife);
        const fPos = metrics.cellTopLeft(flash.r, flash.c);
        const fCenter = metrics.cellCenter(flash.r, flash.c);
        ctx.save();
        ctx.globalAlpha = alpha;
        drawRoundedRect(ctx, fPos.x, fPos.y, cellSize, cellSize - 4, tileRadius);
        ctx.fillStyle = "rgba(251, 113, 133, 0.35)";
        ctx.fill();
        ctx.strokeStyle = "#fb7185";
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = "#ffe4e6";
        ctx.font = "900 " + Math.floor(cellSize * 0.38) + "px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✕", fCenter.x, fCenter.y - 1);
        ctx.restore();
      });

      // Render Player Trail & Runner
      player.render(ctx, metrics, timeSec, status);

      // Render Particles
      this.particles.forEach((p) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Render Floating Texts
      this.floatingTexts.forEach((ft) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.fillStyle = ft.color;
        ctx.font = "800 15px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });

      ctx.restore();
    }

    _drawInvalidOverlay(ctx, pos, cellSize, tileRadius, center) {
      ctx.save();
      drawRoundedRect(ctx, pos.x + 1, pos.y + 1, cellSize - 2, cellSize - 5, tileRadius);
      ctx.fillStyle = "rgba(251, 113, 133, 0.22)";
      ctx.fill();
      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#fecdd3";
      ctx.font = "900 " + Math.floor(cellSize * 0.3) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✕", center.x, center.y - 1);
      ctx.restore();
    }

    _getTutorialNextTarget(level, player, ctxInfo) {
      const path = level.tutorialPath || [];
      for (let i = 0; i < path.length - 1; i += 1) {
        if (path[i][0] === player.r && path[i][1] === player.c) {
          const nr = path[i + 1][0];
          const nc = path[i + 1][1];
          if (this._evaluateCellMove(nr, nc, ctxInfo).valid) {
            return { r: nr, c: nc };
          }
        }
      }

      // Fallback: pick adjacent valid uncollected tile closest to EXIT
      const dirs = [[-1, 0], [0, 1], [1, 0], [0, -1]];
      let best = null;
      let bestDist = Infinity;
      dirs.forEach(([dr, dc]) => {
        const nr = player.r + dr;
        const nc = player.c + dc;
        if (nr < 0 || nr >= level.rows || nc < 0 || nc >= level.cols) return;
        if (!this._evaluateCellMove(nr, nc, ctxInfo).valid) return;
        const isExit = nr === level.goal.r && nc === level.goal.c;
        const collected = NumberPath.Rules.isCollected(ctxInfo.ruleState, nr, nc);
        if (collected && !isExit) return;
        const dist = Math.abs(nr - level.goal.r) + Math.abs(nc - level.goal.c);
        if (dist < bestDist) {
          bestDist = dist;
          best = { r: nr, c: nc };
        }
      });
      return best;
    }

    _drawTutorialArrow(ctx, metrics, player, target, timeSec) {
      const from = metrics.cellCenter(player.r, player.c);
      const to = metrics.cellCenter(target.r, target.c);
      const tPos = metrics.cellTopLeft(target.r, target.c);
      const { cellSize } = metrics;
      const tileRadius = Math.max(8, Math.floor(cellSize * 0.18));

      // Gentle golden pulse around recommended next tile
      const pulse = 0.55 + 0.45 * Math.sin(timeSec * 6);
      ctx.save();
      ctx.globalAlpha = pulse;
      drawRoundedRect(ctx, tPos.x - 2, tPos.y - 2, cellSize + 4, cellSize - 2, tileRadius + 2);
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      // Animated bouncing arrow pointing toward target
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const angle = Math.atan2(dy, dx);
      const bob = Math.sin(timeSec * 7) * (cellSize * 0.06);
      const midX = (from.x + to.x) / 2 + Math.cos(angle) * bob;
      const midY = (from.y + to.y) / 2 + Math.sin(angle) * bob;

      ctx.save();
      ctx.translate(midX, midY);
      ctx.rotate(angle);

      const size = Math.max(9, cellSize * 0.16);
      ctx.fillStyle = "#fde047";
      ctx.strokeStyle = "#090e1a";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(size, 0);
      ctx.lineTo(-size * 0.65, -size * 0.72);
      ctx.lineTo(-size * 0.35, 0);
      ctx.lineTo(-size * 0.65, size * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  NumberPath.Board = Board;
})(window);
