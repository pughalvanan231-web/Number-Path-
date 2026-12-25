/* ==========================================================================
   controls.js — Keyboard, Mouse Click, Mobile Touch Swipe & D-Pad Controls
   ========================================================================== */
(function (global) {
  "use strict";

  const NumberPath = (global.NumberPath = global.NumberPath || {});

  class InputController {
    constructor({ canvas, board, onMove, onUndo, onRestart, onPause, onHint, onToggleMute, onEscape, onConfirm, getPlayerPos }) {
      this.canvas = canvas;
      this.board = board;
      this.onMove = onMove;
      this.onUndo = onUndo;
      this.onRestart = onRestart;
      this.onPause = onPause;
      this.onHint = onHint;
      this.onToggleMute = onToggleMute;
      this.onEscape = onEscape;
      this.onConfirm = onConfirm;
      this.getPlayerPos = getPlayerPos;

      this.touchStart = null;
      this.lastTouchAt = 0;
      this._bindEvents();
    }

    _tryStepToClientPoint(clientX, clientY) {
      const cell = this.board.pixelToCell(clientX, clientY);
      if (!cell) return;
      const playerPos = this.getPlayerPos();
      const dr = cell.r - playerPos.r;
      const dc = cell.c - playerPos.c;
      if (Math.abs(dr) + Math.abs(dc) === 1) {
        this.onMove(dr, dc);
      }
    }

    _bindEvents() {
      // Keyboard Controls (WASD / Arrow Keys + Shortcuts)
      global.addEventListener("keydown", (e) => {
        if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
          return;
        }

        const key = e.key.toLowerCase();
        if (key === "arrowup" || key === "w") {
          e.preventDefault();
          this.onMove(-1, 0);
        } else if (key === "arrowdown" || key === "s") {
          e.preventDefault();
          this.onMove(1, 0);
        } else if (key === "arrowleft" || key === "a") {
          e.preventDefault();
          this.onMove(0, -1);
        } else if (key === "arrowright" || key === "d") {
          e.preventDefault();
          this.onMove(0, 1);
        } else if (key === "z" || key === "backspace") {
          e.preventDefault();
          this.onUndo();
        } else if (key === "r") {
          e.preventDefault();
          this.onRestart();
        } else if (key === "p") {
          if (this.onPause) {
            e.preventDefault();
            this.onPause();
          }
        } else if (key === "h") {
          if (this.onHint) {
            e.preventDefault();
            this.onHint();
          }
        } else if (key === "m") {
          e.preventDefault();
          this.onToggleMute();
        } else if (key === " " || key === "enter") {
          if (this.onConfirm) {
            e.preventDefault();
            this.onConfirm();
          }
        } else if (key === "escape") {
          this.onEscape();
        }
      });

      // Mouse Hover Highlight
      this.canvas.addEventListener("mousemove", (e) => {
        const cell = this.board.pixelToCell(e.clientX, e.clientY);
        this.board.setHoverCell(cell);
      });

      this.canvas.addEventListener("mouseleave", () => {
        this.board.setHoverCell(null);
      });

      // Mouse Click Adjacent Tile
      this.canvas.addEventListener("click", (e) => {
        if (Date.now() - this.lastTouchAt < 450) return;
        this._tryStepToClientPoint(e.clientX, e.clientY);
      });

      // Mobile Touch Swipe & Tap-to-Move on Canvas
      this.canvas.addEventListener(
        "touchstart",
        (e) => {
          if (e.touches.length !== 1) return;
          const t = e.touches[0];
          this.touchStart = { x: t.clientX, y: t.clientY };
          const cell = this.board.pixelToCell(t.clientX, t.clientY);
          this.board.setHoverCell(cell);
        },
        { passive: true }
      );

      this.canvas.addEventListener(
        "touchmove",
        (e) => {
          if (this.touchStart) {
            e.preventDefault();
          }
        },
        { passive: false }
      );

      this.canvas.addEventListener(
        "touchend",
        (e) => {
          this.board.setHoverCell(null);
          if (!this.touchStart || e.changedTouches.length === 0) return;

          this.lastTouchAt = Date.now();
          const t = e.changedTouches[0];
          const dx = t.clientX - this.touchStart.x;
          const dy = t.clientY - this.touchStart.y;
          this.touchStart = null;

          const swipeThreshold = 20;
          if (Math.abs(dx) >= swipeThreshold || Math.abs(dy) >= swipeThreshold) {
            if (Math.abs(dx) > Math.abs(dy)) {
              this.onMove(0, dx > 0 ? 1 : -1);
            } else {
              this.onMove(dy > 0 ? 1 : -1, 0);
            }
            return;
          }

          // Tap on adjacent tile
          this._tryStepToClientPoint(t.clientX, t.clientY);
        },
        { passive: true }
      );

      this.canvas.addEventListener("touchcancel", () => {
        this.touchStart = null;
        this.board.setHoverCell(null);
      });

      // On-Screen D-Pad Buttons (instant touchstart + desktop click)
      const dpadMap = [
        ["dpad-up", -1, 0],
        ["dpad-down", 1, 0],
        ["dpad-left", 0, -1],
        ["dpad-right", 0, 1]
      ];
      dpadMap.forEach(([id, dr, dc]) => {
        const el = document.getElementById(id);
        if (!el) return;

        el.addEventListener(
          "touchstart",
          (e) => {
            e.preventDefault();
            this.lastTouchAt = Date.now();
            this.onMove(dr, dc);
          },
          { passive: false }
        );

        el.addEventListener("click", () => {
          if (Date.now() - this.lastTouchAt < 450) return;
          this.onMove(dr, dc);
        });
      });
    }
  }

  NumberPath.Controls = InputController;
})(window);
