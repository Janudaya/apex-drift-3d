(() => {
  'use strict';
  // Web Audio API procedural sound effects + NFS Police Siren & FX
  window.ApexDrift = window.ApexDrift || {};

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.started = false;
      this.engineOsc = null;
      this.engineSubOsc = null;
      this.engineGain = null;
      this.engineFilter = null;
      this.screechGain = null;
      this.nitroGain = null;
      this.sirenOsc = null;
      this.sirenGain = null;
      this.noiseBuffer = null;
      this.shiftDip = 0;
    }

    init() {
      if (this.started) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
        return;
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.started = true;

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.35;
      this.master.connect(this.ctx.destination);

      // Engine dual-oscillator (growl + sub-harmonic)
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 28;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 260;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc.connect(this.engineFilter);
      this.engineSubOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
      this.engineSubOsc.start();

      // Police siren oscillator
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 680;

      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;

      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.master);
      this.sirenOsc.start();

      // Noise buffer for tire screech, nitro whoosh & turbo BOV
      const bufferSize = this.ctx.sampleRate * 1.5;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = noiseBuffer;

      // Tire screech
      const screechSrc = this.ctx.createBufferSource();
      screechSrc.buffer = noiseBuffer;
      screechSrc.loop = true;

      const screechFilter = this.ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1150;
      screechFilter.Q.value = 3.2;

      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;

      screechSrc.connect(screechFilter);
      screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.master);
      screechSrc.start();

      // Nitro whoosh
      const nitroSrc = this.ctx.createBufferSource();
      nitroSrc.buffer = noiseBuffer;
      nitroSrc.loop = true;

      const nitroFilter = this.ctx.createBiquadFilter();
      nitroFilter.type = 'lowpass';
      nitroFilter.frequency.value = 600;

      this.nitroGain = this.ctx.createGain();
      this.nitroGain.gain.value = 0;

      nitroSrc.connect(nitroFilter);
      nitroFilter.connect(this.nitroGain);
      this.nitroGain.connect(this.master);
      nitroSrc.start();
    }

    setMuted(muted) {
      this.muted = muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.35, this.ctx.currentTime, 0.03);
      }
    }

    updateContinuous({ active, speedRatio, rpmRatio = 0.25, enginePitch = 1.0, driftIntensity, nitroActive, sirenIntensity = 0, slowMo = false }) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;

      if (!active) {
        this.engineGain.gain.setTargetAtTime(0, now, 0.08);
        this.screechGain.gain.setTargetAtTime(0, now, 0.05);
        this.nitroGain.gain.setTargetAtTime(0, now, 0.05);
        this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
        return;
      }

      if (this.shiftDip > 0) this.shiftDip = Math.max(0, this.shiftDip - 0.08);

      const pitchScale = (slowMo ? 0.68 : 1.0) * enginePitch;
      const rpm = Math.max(0.16, Math.min(1.12, rpmRatio));
      const freq = (46 + rpm * 138 + (nitroActive ? 22 : 0)) * pitchScale;
      this.engineOsc.frequency.setTargetAtTime(freq, now, 0.035);
      this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.035);
      this.engineFilter.frequency.setTargetAtTime((200 + rpm * 680) * pitchScale, now, 0.04);
      const engineVol = (0.14 + rpm * 0.16) * (1 - this.shiftDip * 0.45);
      this.engineGain.gain.setTargetAtTime(engineVol, now, 0.04);

      const screechVol = Math.min(0.24, driftIntensity * 0.24);
      this.screechGain.gain.setTargetAtTime(screechVol, now, 0.04);

      this.nitroGain.gain.setTargetAtTime(nitroActive ? 0.28 : 0, now, 0.05);

      if (sirenIntensity > 0.02) {
        const wail = 660 + Math.sin(now * 6.5) * 240;
        this.sirenOsc.frequency.setTargetAtTime(wail * pitchScale, now, 0.04);
        this.sirenGain.gain.setTargetAtTime(Math.min(0.16, sirenIntensity * 0.16), now, 0.08);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }

    playTone(freq, duration = 0.12, type = 'sine', vol = 0.28) {
      if (!this.started || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + duration);
    }

    playCountdown(go = false) {
      if (go) this.playTone(880, 0.35, 'triangle', 0.35);
      else this.playTone(440, 0.14, 'triangle', 0.25);
    }

    playLap() {
      this.playTone(587, 0.1, 'triangle', 0.25);
      setTimeout(() => this.playTone(880, 0.22, 'triangle', 0.28), 90);
    }

    playBoostPad() {
      this.playTone(520, 0.09, 'sawtooth', 0.18);
      setTimeout(() => this.playTone(780, 0.16, 'sawtooth', 0.2), 60);
    }

    playNearMiss() {
      this.playTone(740, 0.07, 'sine', 0.22);
      setTimeout(() => this.playTone(1046, 0.12, 'sine', 0.2), 55);
    }

    playCash() {
      this.playTone(987, 0.08, 'triangle', 0.24);
      setTimeout(() => this.playTone(1318, 0.16, 'triangle', 0.26), 70);
    }

    playTakedown() {
      this.playTone(140, 0.14, 'sawtooth', 0.3);
      setTimeout(() => this.playTone(620, 0.18, 'triangle', 0.28), 80);
    }

    playSpeedbreaker(on) {
      this.playTone(on ? 220 : 420, 0.22, 'sine', 0.28);
    }

    playBump(strength = 0.5) {
      this.playTone(95, 0.11, 'square', Math.min(0.3, strength * 0.25));
    }

    playRadioChirp() {
      if (!this.started || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      // Classic police walkie-talkie squelch beep
      this.playTone(1350, 0.045, 'square', 0.12);
      setTimeout(() => this.playTone(980, 0.055, 'square', 0.1), 55);
      if (this.noiseBuffer) {
        const sq = this.ctx.createBufferSource();
        sq.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1800;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        sq.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        sq.start(now);
        sq.stop(now + 0.12);
      }
    }

    playMysteryBox() {
      this.playTone(523, 0.08, 'triangle', 0.24);
      setTimeout(() => this.playTone(659, 0.08, 'triangle', 0.24), 70);
      setTimeout(() => this.playTone(1046, 0.18, 'triangle', 0.28), 140);
    }

    playEMP() {
      if (!this.started || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.42);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.45);
    }

    playBossAlert() {
      this.playTone(220, 0.16, 'sawtooth', 0.28);
      setTimeout(() => this.playTone(185, 0.22, 'sawtooth', 0.3), 160);
      setTimeout(() => this.playTone(330, 0.35, 'sawtooth', 0.32), 340);
    }

    playThunder() {
      if (!this.started || !this.ctx || this.muted || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, now);
      lp.frequency.exponentialRampToValueAtTime(65, now + 1.2);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      src.start(now);
      src.stop(now + 1.35);
    }

    playGearShift(upshift = true) {
      if (!this.started || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      this.shiftDip = upshift ? 1.0 : 0.4;

      // 1. Mechanical sequential gearbox clunk
      const clunk = this.ctx.createOscillator();
      const clunkGain = this.ctx.createGain();
      clunk.type = 'triangle';
      clunk.frequency.setValueAtTime(upshift ? 135 : 175, now);
      clunk.frequency.exponentialRampToValueAtTime(52, now + 0.065);
      clunkGain.gain.setValueAtTime(0.28, now);
      clunkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      clunk.connect(clunkGain);
      clunkGain.connect(this.master);
      clunk.start(now);
      clunk.stop(now + 0.075);

      if (upshift && this.noiseBuffer) {
        // 2. Turbo Blow-Off Valve (BOV) flutter hiss on upshift
        const bov = this.ctx.createBufferSource();
        bov.buffer = this.noiseBuffer;
        const bovFilter = this.ctx.createBiquadFilter();
        bovFilter.type = 'bandpass';
        bovFilter.frequency.setValueAtTime(2800, now);
        bovFilter.frequency.exponentialRampToValueAtTime(1250, now + 0.16);
        bovFilter.Q.value = 2.6;

        const bovGain = this.ctx.createGain();
        bovGain.gain.setValueAtTime(0.001, now);
        bovGain.gain.linearRampToValueAtTime(0.2, now + 0.018);
        bovGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

        bov.connect(bovFilter);
        bovFilter.connect(bovGain);
        bovGain.connect(this.master);
        bov.start(now);
        bov.stop(now + 0.18);

        // 3. Exhaust pop crackle
        const pop = this.ctx.createOscillator();
        const popGain = this.ctx.createGain();
        pop.type = 'sawtooth';
        pop.frequency.setValueAtTime(165, now + 0.02);
        pop.frequency.exponentialRampToValueAtTime(62, now + 0.08);
        popGain.gain.setValueAtTime(0.14, now + 0.02);
        popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        pop.connect(popGain);
        popGain.connect(this.master);
        pop.start(now + 0.02);
        pop.stop(now + 0.09);
      } else if (!upshift) {
        // Downshift rev-match bark
        const blip = this.ctx.createOscillator();
        const blipGain = this.ctx.createGain();
        blip.type = 'sawtooth';
        blip.frequency.setValueAtTime(105, now);
        blip.frequency.exponentialRampToValueAtTime(185, now + 0.07);
        blip.frequency.exponentialRampToValueAtTime(125, now + 0.14);
        blipGain.gain.setValueAtTime(0.16, now);
        blipGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        blip.connect(blipGain);
        blipGain.connect(this.master);
        blip.start(now);
        blip.stop(now + 0.16);
      }
    }
  }

  window.ApexDrift.SoundEngine = SoundEngine;
})();
