/**
 * Original Web Audio API Architectural Sound Engine
 * Quiet, tactile, warm, minimal — only starts after user gesture.
 */

class ArchitecturalAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem('inkgrid:v2:muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  setMuted(m) {
    this.muted = Boolean(m);
    try {
      localStorage.setItem('inkgrid:v2:muted', this.muted ? '1' : '0');
    } catch {
      // Ignore storage quota
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  ensureContext() {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        this.ctx = new Ctx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  tone(freq, duration = 0.08, type = 'sine', gainPeak = 0.06, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playFill() {
    this.tone(293.66, 0.07, 'triangle', 0.055, 0);
    this.tone(440, 0.05, 'sine', 0.025, 0.008);
  }

  playCross() {
    this.tone(587.33, 0.035, 'sine', 0.028, 0);
  }

  playLineComplete() {
    this.tone(440, 0.18, 'sine', 0.04, 0);
    this.tone(659.25, 0.24, 'sine', 0.035, 0.055);
  }

  playEureka() {
    this.tone(783.99, 0.25, 'sine', 0.045, 0);
    this.tone(1174.66, 0.32, 'sine', 0.03, 0.06);
  }

  playCityRise() {
    this.tone(146.83, 1.5, 'triangle', 0.045, 0);
    this.tone(220.0, 1.4, 'sine', 0.035, 0.12);
    this.tone(293.66, 1.3, 'sine', 0.03, 0.24);
  }

  playUnlock() {
    this.tone(392.0, 0.22, 'sine', 0.045, 0);
    this.tone(493.88, 0.22, 'sine', 0.04, 0.09);
    this.tone(587.33, 0.25, 'sine', 0.04, 0.18);
    this.tone(783.99, 0.45, 'sine', 0.05, 0.27);
  }
}

export const audio = new ArchitecturalAudio();
