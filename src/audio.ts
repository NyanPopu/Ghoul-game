// ─── Звук: лёгкие синтезированные сигналы интерфейса ───────────────────────
type Kind = 'click' | 'year' | 'event' | 'death' | 'coin' | 'page';

class Sound {
  private ctx: AudioContext | null = null;
  enabled = true;

  constructor() {
    try {
      this.enabled = localStorage.getItem('bl_sound') !== 'off';
    } catch {
      this.enabled = true;
    }
  }

  private ensure(): AudioContext | null {
    try {
      if (!this.ctx) {
        const AC = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      const ctx = this.ctx;
      if (!ctx) return null;
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch {
      return null;
    }
  }

  unlock(): void {
    this.ensure();
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.035, delay = 0): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  play(kind: Kind): void {
    if (!this.enabled) return;
    try {
      switch (kind) {
        case 'click':
          this.tone(520, 0.06, 'triangle', 0.02);
          break;
        case 'page':
          this.tone(300, 0.09, 'sine', 0.025);
          break;
        case 'year':
          this.tone(220, 0.22, 'sine', 0.03);
          this.tone(330, 0.3, 'sine', 0.02, 0.05);
          break;
        case 'event':
          this.tone(660, 0.14, 'triangle', 0.03);
          this.tone(880, 0.2, 'sine', 0.02, 0.08);
          break;
        case 'coin':
          this.tone(880, 0.07, 'square', 0.015);
          this.tone(1320, 0.1, 'square', 0.012, 0.05);
          break;
        case 'death':
          this.tone(196, 0.7, 'sine', 0.04);
          this.tone(147, 0.9, 'sine', 0.03, 0.15);
          break;
      }
    } catch {
      /* звук не критичен */
    }
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem('bl_sound', this.enabled ? 'on' : 'off');
    } catch {
      /* ignore */
    }
    return this.enabled;
  }
}

export const sound = new Sound();
