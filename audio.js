/* ==========================================================================
   audio.js — Procedural Web Audio API Sound Synthesizer
   ========================================================================== */
(function (global) {
  "use strict";

  const NumberPath = (global.NumberPath = global.NumberPath || {});
  const STORAGE_KEY = "numberPath_muted";

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = this._loadMuted();
    }

    _loadMuted() {
      try {
        return global.localStorage.getItem(STORAGE_KEY) === "true";
      } catch (_) {
        return false;
      }
    }

    _saveMuted() {
      try {
        global.localStorage.setItem(STORAGE_KEY, String(this.muted));
      } catch (_) {
        // Ignore storage restrictions
      }
    }

    _ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      this._saveMuted();
      return this.muted;
    }

    isMuted() {
      return this.muted;
    }

    _playTone({ freq, endFreq = null, type = "sine", duration = 0.1, volume = 0.14, delay = 0 }) {
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playStep() {
      this._playTone({ freq: 260, endFreq: 190, type: "triangle", duration: 0.055, volume: 0.08 });
    }

    playButtonClick() {
      this._playTone({ freq: 620, endFreq: 480, type: "sine", duration: 0.045, volume: 0.07 });
    }

    playCollect(comboIndex = 0) {
      const semitones = Math.min(comboIndex, 10);
      const baseFreq = 440 * Math.pow(2, semitones / 12);
