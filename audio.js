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
        this.ctx.resume().catch(() => { });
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
      this._playTone({ freq: baseFreq, endFreq: baseFreq * 1.25, type: "sine", duration: 0.14, volume: 0.14 });
      this._playTone({ freq: baseFreq * 1.5, type: "triangle", duration: 0.11, volume: 0.07, delay: 0.04 });
    }

    playInvalid() {
      this._playTone({ freq: 150, endFreq: 110, type: "sawtooth", duration: 0.11, volume: 0.08 });
    }

    playSwitch() {
      this._playTone({ freq: 520, endFreq: 780, type: "square", duration: 0.09, volume: 0.07 });
    }

    playCrumble() {
      this._playTone({ freq: 190, endFreq: 75, type: "triangle", duration: 0.12, volume: 0.1 });
    }

    playUndo() {
      this._playTone({ freq: 340, endFreq: 220, type: "sine", duration: 0.08, volume: 0.09 });
    }

    playHazardWarning() {
      this._playTone({ freq: 580, endFreq: 440, type: "triangle", duration: 0.09, volume: 0.1 });
      this._playTone({ freq: 520, endFreq: 390, type: "triangle", duration: 0.09, volume: 0.09, delay: 0.095 });
    }

    playHazardHit() {
      this._playTone({ freq: 240, endFreq: 95, type: "sawtooth", duration: 0.24, volume: 0.15 });
      this._playTone({ freq: 170, endFreq: 70, type: "square", duration: 0.25, volume: 0.08, delay: 0.06 });
    }

    playGameOver() {
      const notes = [392.0, 349.23, 293.66, 220.0];
      notes.forEach((freq, i) => {
        this._playTone({
          freq,
          type: "sawtooth",
          duration: i === notes.length - 1 ? 0.42 : 0.16,
          volume: 0.11,
          delay: i * 0.11
        });
      });
    }

    playRuleShift() {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, i) => {
        this._playTone({
          freq,
          type: "sine",
          duration: 0.14,
          volume: 0.12,
          delay: i * 0.06
        });
      });
    }

    playWin() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        this._playTone({
          freq,
          type: "triangle",
          duration: i === notes.length - 1 ? 0.34 : 0.14,
          volume: 0.14,
          delay: i * 0.085
        });
      });
    }

    playMasterGateSeal(stageNumber = 1) {
      const base = 440 + stageNumber * 110;
      this._playTone({ freq: base, endFreq: base * 1.5, type: "sine", duration: 0.18, volume: 0.14 });
      this._playTone({ freq: base * 1.5, type: "triangle", duration: 0.18, volume: 0.1, delay: 0.08 });
    }

    playMasterGateOpen() {
      const chord = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51];
      chord.forEach((freq, i) => {
        this._playTone({
          freq,
          type: i % 2 === 0 ? "triangle" : "sine",
          duration: i === chord.length - 1 ? 0.52 : 0.22,
          volume: 0.15,
          delay: i * 0.075
        });
      });
    }
  }

  NumberPath.Audio = SoundEngine;
})(window);
