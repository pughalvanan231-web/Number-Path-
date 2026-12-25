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
