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
