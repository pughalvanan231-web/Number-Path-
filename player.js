/* ==========================================================================
   player.js — Animated 2D Player Character, Smooth Movement & Trail
   ========================================================================== */
(function (global) {
  "use strict";

  const NumberPath = (global.NumberPath = global.NumberPath || {});

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  class Player {
    constructor(startPos) {
      this.r = 0;
      this.c = 0;
      this.vr = 0;
      this.vc = 0;
      this.fromR = 0;
      this.fromC = 0;
      this.moveProgress = 1;
      this.moveDuration = 0.14;
      this.landSquash = 0;
      this.moves = 0;
      this.lastSafePos = { r: 0, c: 0 };
      this.facing = { dr: -1, dc: 0 };
      this.trail = [];
      this.bumpOffset = { dr: 0, dc: 0, timer: 0 };
      if (startPos) {
        this.reset(startPos);
      }
    }

    reset(startPos) {
      this.r = startPos.r;
      this.c = startPos.c;
      this.vr = startPos.r;
      this.vc = startPos.c;
      this.fromR = startPos.r;
      this.fromC = startPos.c;
      this.moveProgress = 1;
      this.landSquash = 0;
      this.moves = 0;
      this.lastSafePos = { r: startPos.r, c: startPos.c };
      this.facing = { dr: -1, dc: 0 };
      this.trail = [{ r: startPos.r, c: startPos.c }];
      this.bumpOffset = { dr: 0, dc: 0, timer: 0 };
    }

    moveTo(r, c) {
      this.facing = {
        dr: Math.sign(r - this.r),
        dc: Math.sign(c - this.c)
      };
      this.fromR = this.vr;
      this.fromC = this.vc;
      this.r = r;
      this.c = c;
      this.moveProgress = 0;
      this.moves += 1;
      this.trail.push({ r, c });
    }

    markSafePos(r, c) {
      this.lastSafePos = { r, c };
    }

    resetToSafePos(pos) {
      const target = pos || this.lastSafePos;
      this.fromR = this.vr;
      this.fromC = this.vc;
      this.r = target.r;
      this.c = target.c;
      this.moveProgress = 0;
      this.bumpOffset = { dr: 0, dc: 0, timer: 0 };
    }

    triggerBump(dr, dc) {
      this.facing = { dr, dc };
      this.bumpOffset = { dr, dc, timer: 0.18 };
    }

    createSnapshot() {
      return {
        r: this.r,
        c: this.c,
        moves: this.moves,
        lastSafePos: { ...this.lastSafePos },
        facing: { ...this.facing },
        trail: this.trail.map((p) => ({ r: p.r, c: p.c }))
      };
    }

    restoreSnapshot(snap) {
      this.fromR = this.vr;
      this.fromC = this.vc;
      this.r = snap.r;
      this.c = snap.c;
      this.moveProgress = 0;
      this.moves = snap.moves;
      this.lastSafePos = snap.lastSafePos ? { ...snap.lastSafePos } : { r: snap.r, c: snap.c };
      this.facing = { ...snap.facing };
      this.trail = snap.trail.map((p) => ({ r: p.r, c: p.c }));
      this.bumpOffset = { dr: 0, dc: 0, timer: 0 };
    }

    update(dt) {
      if (this.moveProgress < 1) {
        this.moveProgress = Math.min(1, this.moveProgress + dt / this.moveDuration);
        const eased = easeOutCubic(this.moveProgress);
        this.vr = this.fromR + (this.r - this.fromR) * eased;
        this.vc = this.fromC + (this.c - this.fromC) * eased;
        if (this.moveProgress >= 1) {
          this.vr = this.r;
          this.vc = this.c;
          this.landSquash = 1;
        }
      } else {
        this.vr = this.r;
        this.vc = this.c;
      }

      if (this.landSquash > 0) {
        this.landSquash = Math.max(0, this.landSquash - dt * 6);
      }

      if (this.bumpOffset.timer > 0) {
        this.bumpOffset.timer = Math.max(0, this.bumpOffset.timer - dt);
      }
    }

    renderTrail(ctx, metrics) {
      if (this.trail.length < 2) return;

      ctx.save();
      ctx.beginPath();
      this.trail.forEach((pt, idx) => {
        const center = metrics.cellCenter(pt.r, pt.c);
        if (idx === 0) ctx.moveTo(center.x, center.y);
        else ctx.lineTo(center.x, center.y);
      });
      const current = metrics.cellCenter(this.vr, this.vc);
      ctx.lineTo(current.x, current.y);

      ctx.strokeStyle = "rgba(52, 211, 153, 0.34)";
      ctx.lineWidth = Math.max(6, metrics.cellSize * 0.16);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();

      ctx.strokeStyle = "rgba(110, 231, 183, 0.85)";
      ctx.lineWidth = Math.max(2.5, metrics.cellSize * 0.06);
      ctx.stroke();

      // Highlighted path nodes
      this.trail.forEach((pt) => {
        const center = metrics.cellCenter(pt.r, pt.c);
        ctx.fillStyle = "rgba(167, 243, 208, 0.72)";
        ctx.beginPath();
        ctx.arc(center.x, center.y, Math.max(3, metrics.cellSize * 0.065), 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    }

    render(ctx, metrics, timeSec, status) {
      this.renderTrail(ctx, metrics);

      const center = metrics.cellCenter(this.vr, this.vc);
      let bumpX = 0;
      let bumpY = 0;
      if (this.bumpOffset.timer > 0) {
        const progress = this.bumpOffset.timer / 0.18;
        const mag = Math.sin(progress * Math.PI) * metrics.cellSize * 0.19;
        bumpX = this.bumpOffset.dc * mag;
        bumpY = this.bumpOffset.dr * mag;
      }

      // Hop arc during tile step & celebratory bounce on victory
      const isStepping = this.moveProgress < 1;
      const stepArc = isStepping ? Math.sin(this.moveProgress * Math.PI) : 0;
      const victoryHop = status === "victory" ? Math.abs(Math.sin(timeSec * 6.5)) * 0.14 : 0;
      const idleBob = !isStepping && status === "playing" ? Math.sin(timeSec * 4.2) * 0.035 : 0;

      const liftY = -(stepArc * 0.18 + victoryHop + idleBob) * metrics.cellSize;

      // Squash & stretch factors
      let scaleX = 1;
      let scaleY = 1;
      if (isStepping) {
        scaleX = 0.94 + stepArc * 0.08;
        scaleY = 1.06 - stepArc * 0.06;
      } else if (this.landSquash > 0) {
        const sq = Math.sin(this.landSquash * Math.PI) * 0.14;
        scaleX = 1 + sq;
        scaleY = 1 - sq;
      }

      const px = center.x + bumpX;
      const py = center.y + bumpY + liftY;
      const radius = metrics.cellSize * 0.28;

      ctx.save();

      // Soft ground shadow (shrinks slightly as character hops)
      const shadowScale = Math.max(0.65, 1 - stepArc * 0.35 - victoryHop * 1.4);
      ctx.fillStyle = "rgba(4, 8, 20, 0.48)";
      ctx.beginPath();
      ctx.ellipse(
        center.x + bumpX,
        center.y + bumpY + radius * 0.95,
        radius * 0.85 * shadowScale,
        radius * 0.3 * shadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Outer neon aura
      const auraColor =
        status === "defeat"
          ? "rgba(251, 113, 133, 0.45)"
          : status === "victory"
          ? "rgba(52, 211, 153, 0.58)"
          : "rgba(56, 189, 248, 0.42)";

      const aura = ctx.createRadialGradient(px, py, radius * 0.2, px, py, radius * 1.9);
      aura.addColorStop(0, auraColor);
      aura.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(px, py, radius * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Apply character squash & stretch around character center
      ctx.translate(px, py);
      ctx.scale(scaleX, scaleY);

      // Cute top antenna / crest
      const antSway = Math.sin(timeSec * 5) * 2.2 - this.facing.dc * 2.5;
      ctx.strokeStyle = status === "defeat" ? "#fda4af" : "#bae6fd";
      ctx.lineWidth = Math.max(2, radius * 0.14);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.88);
      ctx.quadraticCurveTo(antSway * 0.5, -radius * 1.25, antSway, -radius * 1.38);
      ctx.stroke();

      ctx.fillStyle =
        status === "defeat" ? "#fb7185" : status === "victory" ? "#fde047" : "#34d399";
      ctx.beginPath();
      ctx.arc(antSway, -radius * 1.4, Math.max(2.5, radius * 0.18), 0, Math.PI * 2);
      ctx.fill();

      // Character rounded body (cute 2D puzzle buddy)
      const bodyGrad = ctx.createRadialGradient(
        -radius * 0.3,
        -radius * 0.35,
        radius * 0.12,
        0,
        0,
        radius
      );
      if (status === "defeat") {
        bodyGrad.addColorStop(0, "#fecdd3");
        bodyGrad.addColorStop(0.55, "#fb7185");
        bodyGrad.addColorStop(1, "#be123c");
      } else if (status === "victory") {
        bodyGrad.addColorStop(0, "#d1fae5");
        bodyGrad.addColorStop(0.55, "#34d399");
        bodyGrad.addColorStop(1, "#059669");
      } else {
        bodyGrad.addColorStop(0, "#e0f2fe");
        bodyGrad.addColorStop(0.55, "#38bdf8");
        bodyGrad.addColorStop(1, "#0284c7");
      }

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 2.2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.stroke();

      // Soft cheek highlights
      ctx.fillStyle = "rgba(251, 113, 133, 0.36)";
      const lookX = this.facing.dc * radius * 0.2;
      const lookY = this.facing.dr * radius * 0.18;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.arc(lookX + side * radius * 0.42, lookY + radius * 0.2, radius * 0.13, 0, Math.PI * 2);
        ctx.fill();
      });

      // Expressive eyes (look in facing direction, blink periodically, X on defeat)
      const eyeSpread = radius * 0.3;
      const eyeR = Math.max(2.2, radius * 0.15);
      const blinkCycle = timeSec % 3.6;
      const isBlinking = status === "playing" && blinkCycle > 3.46;

      if (status === "defeat") {
        ctx.strokeStyle = "#091020";
        ctx.lineWidth = Math.max(1.8, radius * 0.11);
        [-1, 1].forEach((side) => {
          const ex = lookX + side * eyeSpread;
          const ey = lookY - radius * 0.06;
          const d = eyeR * 0.9;
          ctx.beginPath();
          ctx.moveTo(ex - d, ey - d);
          ctx.lineTo(ex + d, ey + d);
          ctx.moveTo(ex + d, ey - d);
          ctx.lineTo(ex - d, ey + d);
          ctx.stroke();
        });
      } else if (isBlinking) {
        ctx.strokeStyle = "#091020";
        ctx.lineWidth = Math.max(1.8, radius * 0.11);
        [-1, 1].forEach((side) => {
          const ex = lookX + side * eyeSpread;
          const ey = lookY - radius * 0.06;
          ctx.beginPath();
          ctx.moveTo(ex - eyeR, ey);
          ctx.lineTo(ex + eyeR, ey);
          ctx.stroke();
        });
      } else {
        [-1, 1].forEach((side) => {
          const ex = lookX + side * eyeSpread;
          const ey = lookY - radius * 0.06;
          ctx.fillStyle = "#091020";
          ctx.beginPath();
          ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
          ctx.fill();

          // Eye catchlight
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(ex - eyeR * 0.3, ey - eyeR * 0.3, eyeR * 0.35, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      ctx.restore();
    }
  }

  NumberPath.Player = Player;
})(window);
