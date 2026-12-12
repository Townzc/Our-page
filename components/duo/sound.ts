import type { Sound } from "./game";

// Delay, frequency, duration, peak gain, optional pitch slide and waveform.
type Note = [number, number, number, number, number?, OscillatorType?];
const cues: Record<Sound, Note[]> = {
  start: [[0, 392, .17, .043], [.075, 523, .22, .043], [.15, 784, .35, .035]],
  jump: [[0, 290, .15, .045, 615], [.04, 587, .09, .009, 987, "square"]],
  spring: [[0, 185, .19, .047, 880], [.085, 440, .2, .018, 1319]],
  heart: [[0, 659, .18, .041], [.062, 988, .32, .034], [.085, 1976, .15, .01, 1976, "sine"]],
  water: [[0, 365, .17, .052, 97], [.067, 215, .13, .032, 460, "sine"], [.15, 383, .12, .026, 740, "sine"]],
  light: [[0, 262, .065, .021, 330, "square"], [.045, 523, .18, .04], [.06, 784, .16, .02]],
  win: [
    [0, 196, .62, .035], [0, 392, .3, .043], [.11, 494, .29, .04],
    [.22, 587, .29, .039], [.33, 880, .3, .03], [.46, 784, .31, .04],
    [.64, 262, .92, .033], [.66, 392, .81, .022], [.69, 659, .82, .035],
    [.76, 988, .75, .022], [.89, 1319, .62, .016, 1319, "sine"],
  ],
};

export class Chimes {
  private audio?: AudioContext;

  unlock() {
    try {
      const ctx = this.audio ??= new AudioContext();
      if (ctx.state !== "running") void ctx.resume().catch(() => {});
    } catch { /* The game is still playable without audio. */ }
  }

  play(sound: Sound) {
    const ctx = this.audio;
    if (!ctx || ctx.state === "closed") return;
    const now = ctx.currentTime;
    for (const [delay, hz, length, peak, target = hz, wave = "triangle"] of cues[sound]) {
      const tone = ctx.createOscillator();
      const envelope = ctx.createGain();
      const t = now + delay;
      tone.type = wave;
      tone.frequency.setValueAtTime(hz, t);
      tone.frequency.exponentialRampToValueAtTime(target, t + length * .62);
      const gain = envelope.gain;
      gain.setValueAtTime(0, t);
      gain.linearRampToValueAtTime(peak, t + .006);
      gain.linearRampToValueAtTime(peak * .5, t + length * .34);
      gain.exponentialRampToValueAtTime(.00001, t + length);
      tone.connect(envelope).connect(ctx.destination);
      tone.onended = () => { tone.disconnect(); envelope.disconnect(); };
      tone.start(t);
      tone.stop(t + length);
    }
  }

  close() {
    void this.audio?.close().catch(() => {});
    this.audio = undefined;
  }
}
