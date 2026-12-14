class SoundEffects {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Soft low thump on snap */
  public playSnap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.09);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Realistic referee pea-whistle with rapid trill modulation (quarter start/end, timeout, kickoff) */
  public playWhistle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const carrier = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const masterGain = ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(2720, now);
    carrier.frequency.linearRampToValueAtTime(2840, now + 0.05);
    carrier.frequency.setValueAtTime(2780, now + 0.24);

    // Classic referee pea trill (~38 Hz frequency modulation)
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(38, now);
    lfoGain.gain.setValueAtTime(95, now);

    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);

    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(0.055, now + 0.025);
    masterGain.gain.setValueAtTime(0.05, now + 0.22);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    carrier.connect(masterGain);
    masterGain.connect(ctx.destination);

    carrier.start(now);
    lfo.start(now);
    carrier.stop(now + 0.35);
    lfo.stop(now + 0.35);
  }

  /** Broadcast two-tone bell chime for 2-Minute Warning */
  public playTwoMinuteChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const chimes = [
      { freq: 880, overtone: 1760, delay: 0, dur: 0.38 },
      { freq: 1174.66, overtone: 2349.32, delay: 0.17, dur: 0.52 },
    ];

    chimes.forEach(({ freq, overtone, delay, dur }) => {
      const start = now + delay;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      const gain2 = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, start);
      gain1.gain.setValueAtTime(0.001, start);
      gain1.gain.linearRampToValueAtTime(0.075, start + 0.015);
      gain1.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(overtone, start);
      gain2.gain.setValueAtTime(0.001, start);
      gain2.gain.linearRampToValueAtTime(0.025, start + 0.01);
      gain2.gain.exponentialRampToValueAtTime(0.001, start + dur * 0.65);

      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);

      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + dur + 0.02);
      osc2.stop(start + dur + 0.02);
    });
  }

  /** Distinct low warning buzzer for Penalty (FLAG) */
  public playFlagBuzzer(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const pulses = [0, 0.16];
    pulses.forEach((offset) => {
      const start = now + offset;
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const gain = ctx.createGain();

      oscA.type = 'sawtooth';
      oscB.type = 'square';
      oscA.frequency.setValueAtTime(185, start);
      oscB.frequency.setValueAtTime(192, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.048, start + 0.012);
      gain.gain.setValueAtTime(0.042, start + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);

      oscA.connect(gain);
      oscB.connect(gain);
      gain.connect(ctx.destination);

      oscA.start(start);
      oscB.start(start);
      oscA.stop(start + 0.15);
      oscB.stop(start + 0.15);
    });
  }

  /** Uplifting triumphant fanfare for Touchdown & Field Goal */
  public playScoreFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // C5 - E5 - G5 - C6 triumphant brassy arpeggio + final chord sustain
    const notes = [
      { freq: 523.25, delay: 0, dur: 0.22 },
      { freq: 659.25, delay: 0.085, dur: 0.22 },
      { freq: 783.99, delay: 0.17, dur: 0.24 },
      { freq: 1046.5, delay: 0.26, dur: 0.48 },
      { freq: 783.99, delay: 0.26, dur: 0.45 },
      { freq: 659.25, delay: 0.26, dur: 0.45 },
    ];
    notes.forEach(({ freq, delay, dur }) => {
      const start = now + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.055, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  }

  /** Dramatic turnover / sack impact sting */
  public playFlagOrTurnover(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.24);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }
}

export const sfx = new SoundEffects();
