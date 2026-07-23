export type SoundName = "ui" | "attack" | "hit" | "hurt" | "dash" | "coin" | "level" | "crystal" | "door" | "death" | "victory" | "talk" | "swap" | "portal" | "wind" | "boom" | "discard" | "slash" | "chest" | "correct" | "wrong" | "merchant" | "skill" | "refresh";

export type TrackName = "menu" | "intro" | "tutorial" | "d0" | "d1" | "d2" | "d3" | "d4" | "boss" | "victory" | "gameover" | "credits";

interface Track { scale: number[]; tempo: number; lead: OscillatorType; bass: OscillatorType; swing: number; }

// Hand-tuned 8-step melodic cells per area. Bright pentatonic-leaning loops
// for safe spaces, tense minor for danger, a driving ostinato for bosses.
const TRACKS: Record<TrackName, Track> = {
  menu:     { scale: [392, 440, 523.25, 659.25, 587.33, 523.25, 440, 523.25], tempo: 250, lead: "triangle", bass: "sine", swing: 0.06 },
  intro:    { scale: [261.63, 311.13, 392, 466.16, 392, 311.13, 293.66, 349.23], tempo: 300, lead: "sine", bass: "triangle", swing: 0.12 },
  tutorial: { scale: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 659.25], tempo: 230, lead: "triangle", bass: "sine", swing: 0.1 },
  d0:       { scale: [329.63, 392, 440, 523.25, 587.33, 523.25, 440, 392], tempo: 232, lead: "square", bass: "triangle", swing: 0.08 },
  d1:       { scale: [293.66, 349.23, 392, 440, 392, 329.63, 293.66, 261.63], tempo: 246, lead: "square", bass: "triangle", swing: 0.04 },
  d2:       { scale: [277.18, 329.63, 369.99, 440, 493.88, 440, 369.99, 329.63], tempo: 214, lead: "sawtooth", bass: "triangle", swing: 0.14 },
  d3:       { scale: [246.94, 293.66, 329.63, 392, 440, 392, 329.66, 293.66], tempo: 220, lead: "triangle", bass: "square", swing: 0.18 },
  d4:       { scale: [196, 233.08, 261.63, 311.13, 349.23, 311.13, 261.63, 233.08], tempo: 200, lead: "sawtooth", bass: "square", swing: 0.05 },
  boss:     { scale: [174.61, 207.65, 233.08, 277.18, 311.13, 277.18, 233.08, 207.65], tempo: 168, lead: "square", bass: "sawtooth", swing: 0.0 },
  victory:  { scale: [523.25, 659.25, 783.99, 1046.5, 880, 783.99, 659.25, 783.99], tempo: 200, lead: "square", bass: "triangle", swing: 0.1 },
  gameover: { scale: [220, 196, 174.61, 164.81, 146.83, 130.81, 146.83, 164.81], tempo: 320, lead: "sine", bass: "triangle", swing: 0.2 },
  credits:  { scale: [440, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25], tempo: 268, lead: "triangle", bass: "sine", swing: 0.12 },
};

export const TRACK_INDEX: Record<TrackName, number> = Object.keys(TRACKS).reduce((acc, k, i) => { (acc as Record<string, number>)[k] = i; return acc; }, {} as Record<TrackName, number>);
export const TRACK_NAMES = Object.keys(TRACKS) as TrackName[];

/** Small synthesizer with a 2-voice lead+bass sequencer and a noise percussion hit. */
export class PixelAudio {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private soundGain: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private musicVolume = 0.45;
  private soundVolume = 0.7;
  private lastNote = 0;

  private ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.musicGain = this.ctx.createGain();
      this.soundGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume * 0.14;
      this.soundGain.gain.value = this.soundVolume * 0.2;
      this.musicGain.connect(this.ctx.destination);
      this.soundGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  setVolumes(music: number, sound: number) {
    this.musicVolume = music; this.soundVolume = sound;
    if (this.musicGain) this.musicGain.gain.value = music * 0.14;
    if (this.soundGain) this.soundGain.gain.value = sound * 0.2;
  }

  /** Backwards-compatible numeric entry; prefer startTrack. */
  startMusic(theme = 0) { this.startTrack(TRACK_NAMES[clampIdx(theme, TRACK_NAMES.length)] ?? "d0"); }

  startTrack(name: TrackName) {
    const ctx = this.ensure();
    if (this.timer !== null) window.clearInterval(this.timer);
    this.step = 0; this.lastNote = ctx.currentTime;
    const t = TRACKS[name];
    const tick = () => {
      if (!this.ctx || !this.musicGain || this.musicVolume <= 0) return;
      const now = this.ctx.currentTime;
      // tiny glide so track swaps don't click
      if (now - this.lastNote > 0.5) this.lastNote = now;
      const note = t.scale[this.step % t.scale.length];
      const swingOff = (this.step % 2 === 1 ? t.swing : 0) * (t.tempo / 1000);
      this.voice(note, t.tempo / 1000 * 0.9, t.lead, this.musicGain, 0.32, swingOff);
      this.voice(note / 2, t.tempo / 1000 * 0.9, t.bass, this.musicGain, 0.22, swingOff);
      if (this.step % 4 === 2) this.voice(note * 2, 0.08, "triangle", this.musicGain, 0.12, swingOff);
      if (this.step % 2 === 1) this.noise(0.03, this.musicGain, 0.05 + (name === "boss" ? 0.04 : 0));
      if (name === "boss" && this.step % 8 === 7) this.noise(0.08, this.musicGain, 0.12);
      this.step += 1;
    };
    tick();
    this.timer = window.setInterval(tick, t.tempo);
  }

  stopMusic() { if (this.timer !== null) window.clearInterval(this.timer); this.timer = null; }

  sfx(name: SoundName) {
    this.ensure();
    const output = this.soundGain;
    if (!output || this.soundVolume <= 0) return;
    if (name === "attack") this.sweep(220, 110, 0.07, "square", output, 0.45);
    if (name === "slash") { this.sweep(720, 240, 0.09, "sawtooth", output, 0.22); this.noise(0.05, output, 0.18); }
    if (name === "chest") { this.tone(523, 0.08, "square", output, 0.25); window.setTimeout(() => this.tone(784, 0.12, "square", output, 0.25), 80); window.setTimeout(() => this.tone(1046, 0.16, "triangle", output, 0.25), 180); }
    if (name === "correct") [659, 784, 1046].forEach((f, i) => window.setTimeout(() => this.tone(f, 0.12, "square", output, 0.25), i * 70));
    if (name === "wrong") this.sweep(330, 120, 0.25, "sawtooth", output, 0.25);
    if (name === "merchant") { this.tone(440, 0.05, "triangle", output, 0.2); window.setTimeout(() => this.tone(550, 0.06, "triangle", output, 0.2), 60); }
    if (name === "skill") { this.sweep(300, 900, 0.12, "square", output, 0.3); this.noise(0.04, output, 0.2); }
    if (name === "refresh") { this.sweep(900, 300, 0.14, "triangle", output, 0.25); }
    if (name === "hit") { this.noise(0.055, output, 0.55); this.tone(85, 0.06, "square", output, 0.5); }
    if (name === "hurt") this.sweep(180, 70, 0.16, "sawtooth", output, 0.35);
    if (name === "dash") this.sweep(160, 520, 0.1, "triangle", output, 0.35);
    if (name === "coin") { this.tone(650, 0.05, "square", output, 0.3); window.setTimeout(() => this.tone(880, 0.06, "square", output, 0.25), 45); }
    if (name === "ui") this.tone(420, 0.045, "square", output, 0.22);
    if (name === "level") [523, 659, 784].forEach((f, i) => window.setTimeout(() => this.tone(f, 0.12, "square", output, 0.27), i * 80));
    if (name === "crystal") [523, 659, 784, 1046].forEach((f, i) => window.setTimeout(() => this.tone(f, 0.18, "triangle", output, 0.35), i * 95));
    if (name === "door") this.sweep(90, 260, 0.22, "square", output, 0.23);
    if (name === "death") this.sweep(240, 45, 0.65, "sawtooth", output, 0.28);
    if (name === "victory") [392, 523, 659, 784, 1046].forEach((f, i) => window.setTimeout(() => this.tone(f, 0.22, "square", output, 0.28), i * 110));
    if (name === "talk") this.tone(520 + Math.random() * 90, 0.03, "square", output, 0.14);
    if (name === "swap") { this.tone(330, 0.04, "triangle", output, 0.22); window.setTimeout(() => this.tone(660, 0.05, "triangle", output, 0.2), 35); }
    if (name === "portal") [392, 523, 659, 880].forEach((f, i) => window.setTimeout(() => this.tone(f, 0.16, "triangle", output, 0.28), i * 70));
    if (name === "discard") this.sweep(420, 220, 0.12, "square", output, 0.22);
    if (name === "wind") this.noise(0.5, output, 0.14);
    if (name === "boom") { this.noise(0.22, output, 0.4); this.tone(70, 0.22, "sawtooth", output, 0.35); }
  }

  private voice(frequency: number, duration: number, type: OscillatorType, output: GainNode, volume: number, delay = 0) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    const now = this.ctx.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(frequency, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    o.connect(g).connect(output); o.start(now); o.stop(now + duration + 0.02);
  }

  private tone(frequency: number, duration: number, type: OscillatorType, output: GainNode, volume: number) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain(); const now = this.ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(frequency, now);
    g.gain.setValueAtTime(volume, now); g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    o.connect(g).connect(output); o.start(now); o.stop(now + duration);
  }

  private sweep(from: number, to: number, duration: number, type: OscillatorType, output: GainNode, volume: number) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain(); const now = this.ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(from, now); o.frequency.exponentialRampToValueAtTime(to, now + duration);
    g.gain.setValueAtTime(volume, now); g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    o.connect(g).connect(output); o.start(now); o.stop(now + duration);
  }

  private noise(duration: number, output: GainNode, volume: number) {
    if (!this.ctx) return;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const ch = buffer.getChannelData(0); for (let i = 0; i < length; i += 1) ch[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource(); const g = this.ctx.createGain(); const now = this.ctx.currentTime;
    src.buffer = buffer; g.gain.setValueAtTime(volume, now); g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(g).connect(output); src.start();
  }
}

function clampIdx(i: number, len: number) { return Math.max(0, Math.min(len - 1, i)); }
