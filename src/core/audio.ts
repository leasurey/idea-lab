/**
 * Tiny synthesized sound layer built on the Web Audio API.
 * No audio files are downloaded; everything is generated locally and kept quiet.
 */

type SfxKind = 'tap' | 'select' | 'success' | 'error' | 'phase' | 'clue' | 'start' | 'toggle' | 'warp';

class AudioBus {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientNodes: AudioNode[] = [];
  private ambientScene: string | null = null;
  private enabled = true;
  private unlocked = false;

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(enabled ? 0.9 : 0, now, 0.05);
  }

  /** Must be called from a user gesture at least once. */
  unlock() {
    if (!this.enabled) {
      this.unlocked = true;
      return;
    }
    if (!this.ctx) {
      try {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.enabled ? 0.9 : 0;
        this.master.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
        return;
      }
    }
    this.unlocked = true;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.ambientScene) this.startAmbientNow(this.ambientScene);
  }

  private tone(freq: number, duration: number, type: OscillatorType, gain: number, delay = 0, endFreq?: number) {
    if (!this.ctx || !this.master || !this.enabled) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  sfx(kind: SfxKind) {
    if (!this.enabled) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    switch (kind) {
      case 'tap':
        this.tone(520, 0.055, 'sine', 0.035, 0, 430);
        break;
      case 'select':
        this.tone(660, 0.06, 'sine', 0.04);
        break;
      case 'toggle':
        this.tone(440, 0.05, 'triangle', 0.035, 0, 560);
        break;
      case 'success':
        this.tone(523.25, 0.16, 'sine', 0.055);
        this.tone(659.25, 0.18, 'sine', 0.055, 0.09);
        this.tone(783.99, 0.26, 'sine', 0.05, 0.18);
        break;
      case 'clue':
        this.tone(587.33, 0.32, 'sine', 0.055);
        this.tone(880, 0.36, 'sine', 0.04, 0.12);
        break;
      case 'error':
        this.tone(196, 0.16, 'triangle', 0.055, 0, 155);
        this.tone(147, 0.2, 'sine', 0.045, 0.1, 120);
        break;
      case 'phase':
        this.tone(330, 0.2, 'sine', 0.055, 0, 660);
        this.tone(495, 0.22, 'sine', 0.03, 0.06, 990);
        break;
      case 'start':
        this.tone(392, 0.12, 'sine', 0.045);
        this.tone(523.25, 0.16, 'sine', 0.045, 0.08);
        break;
      case 'warp':
        this.tone(150, 0.3, 'sine', 0.03, 0, 620);
        this.tone(900, 0.16, 'triangle', 0.016, 0.05, 1300);
        break;
    }
  }

  setAmbient(scene: 'lobby' | 'reality' | 'calm' | null) {
    this.ambientScene = scene;
    if (!this.ctx || !this.unlocked) return;
    if (scene) this.startAmbientNow(scene);
    else this.stopAmbientNow();
  }

  private stopAmbientNow() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.ambientGain) {
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
    const nodes = this.ambientNodes;
    this.ambientNodes = [];
    window.setTimeout(() => {
      nodes.forEach((n) => {
        try {
          (n as OscillatorNode).stop?.();
          n.disconnect();
        } catch {
          /* ignore */
        }
      });
    }, 700);
  }

  private startAmbientNow(scene: string) {
    if (!this.ctx || !this.master || !this.enabled) return;
    this.stopAmbientNow();
    const ctx = this.ctx;
    const bus = ctx.createGain();
    bus.gain.value = 0.0001;
    bus.connect(this.master);
    this.ambientGain = bus;
    const freqs = scene === 'reality' ? [55, 82.5, 110.3] : scene === 'lobby' ? [55, 65.5] : [65.4];
    const nodes: AudioNode[] = [];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.055 : 0.022;
      // slow breathing LFO
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07 + i * 0.037 + (scene === 'reality' ? 0.03 : 0);
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = i === 0 ? 0.018 : 0.01;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      osc.connect(g);
      g.connect(bus);
      osc.start();
      lfo.start();
      nodes.push(osc, lfo, g, lfoGain);
    });
    this.ambientNodes = nodes;
    const now = ctx.currentTime;
    bus.gain.setTargetAtTime(scene === 'reality' ? 0.55 : 0.38, now, 1.2);
  }
}

export const audioBus = new AudioBus();

export function sfx(kind: SfxKind) {
  audioBus.sfx(kind);
}
