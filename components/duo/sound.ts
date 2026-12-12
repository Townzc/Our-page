import type { Sound } from "./game";

export type Cue = Sound | "heart2" | "heart3" | "finale" | "select" | "pause" | "resume" | "meet";
type Voice = "ouch1" | "ouch2";

export function cueFor(kind: Sound, hearts: number, finale: boolean): Cue {
  if (kind === "heart") return hearts >= 3 ? "heart3" : hearts === 2 ? "heart2" : "heart";
  if (kind === "win" && finale) return "finale";
  return kind;
}

// MIDI pitches let the keys, the three hearts and the ending resolve into
// one little C-major theme. Frequent moves use much shorter, softer voices.
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
type Tone = (at: number, note: number, duration: number, gain: number, end?: number) => void;
type Instruments = {
  chip: Tone; bell: Tone; round: Tone;
  air: (at: number, duration: number, gain: number) => void;
};

function score(cue: Cue, { chip, bell, round, air }: Instruments) {
  const run = (play: Tone, notes: number[], beat: number, len: number, gain: number, start = 0) => {
    notes.forEach((note,i) => play(start + i * beat, note, len, gain));
  };
  switch (cue) {
    case "select": round(0, 72, .09, .084, 79); break;
    case "pause": run(chip, [76, 67], .07, .14, .079); break;
    case "resume": run(chip, [67, 76], .065, .14, .079); break;
    case "start":
      run(chip, [60, 67, 72], .082, .24, .116);
      bell(.25, 79, .46, .125);
      break;
    case "meet":
      bell(0, 72, .38, .11); bell(.08, 76, .4, .115); bell(.16, 79, .5, .1);
      break;
    case "jump":
      chip(0, 57, .135, .072, 74);
      break;
    case "double":
      round(0, 68, .15, .073, 84); air(0, .115, .026);
      chip(.045, 74, .12, .028, 88);
      break;
    case "triple":
      air(0, .17, .036); round(0, 73, .18, .075, 90);
      bell(.068, 88, .235, .064);
      break;
    case "spring":
      chip(0, 48, .215, .1, 83); round(.075, 72, .22, .064, 89);
      break;
    case "land":
      round(0, 52, .088, .068, 39); air(0, .057, .037);
      break;
    case "ouch1": case "ouch2":
      // A soft comic bonk, followed by the voice of the player underneath.
      round(0, 66, .084, .17, 43); chip(.014, 85, .085, .052, 64);
      break;
    case "heart": case "heart2": case "heart3": {
      const note = cue === "heart" ? 72 : cue === "heart2" ? 76 : 79;
      bell(0, note, .25, .145); bell(.088, note + 5, .43, .146);
      if (cue === "heart3") {
        round(.088, 60, .55, .107);
        bell(.18, 88, .44, .079); bell(.265, 91, .44, .055);
      }
      break;
    }
    case "blue": case "pink": {
      const note = cue === "blue" ? 67 : 76;
      air(0, .056, .08); chip(.008, note, .12, .132); bell(.07, note + 12, .32, .123);
      break;
    }
    case "wing":
      air(0, .23, .065); air(.12, .2, .051);
      run(round, [70, 74, 78], .061, .179, .108);
      bell(.18, 86, .43, .12);
      break;
    case "magnet":
      chip(0, 81, .111, .098, 56); chip(.095, 56, .17, .126, 84);
      bell(.215, 84, .3, .106);
      break;
    case "shield":
      round(0, 47, .195, .15, 72); round(.092, 60, .21, .115, 79);
      bell(.185, 79, .488, .096);
      break;
    case "bubble":
      round(0, 78, .108, .146, 46); air(.012, .112, .061);
      round(.094, 60, .105, .108, 81); round(.15, 67, .106, .097, 91);
      break;
    case "stamp":
      chip(0, 50, .11, .096, 38); air(0, .08, .078);
      run(bell, [69, 76, 81, 88], .084, .45, .119, .062);
      break;
    case "lamp":
      bell(0, 67, .295, .089); bell(.078, 79, .405, .091);
      break;
    case "switch":
      chip(0, 51, .096, .122, 43); air(.042, .07, .067);
      round(.066, 67, .164, .096);
      break;
    case "unlock":
      air(0, .068, .079); round(.035, 48, .338, .097);
      run(chip, [60, 64, 67], .043, .33, .094, .12);
      bell(.248, 84, .53, .115);
      break;
    case "water":
      air(0, .205, .119); round(0, 64, .207, .104, 39);
      round(.079, 51, .112, .096, 72); round(.168, 59, .137, .093, 76);
      break;
    case "storm":
      air(0, .25, .118); chip(0, 59, .15, .114, 49);
      chip(.116, 55, .285, .118, 36);
      break;
    case "checkpoint":
      round(0, 55, .42, .126); run(chip, [67, 72, 76], .09, .28, .113);
      bell(.3, 79, .485, .132); bell(.404, 84, .644, .109);
      break;
    case "dash":
      air(0, .15, .196); chip(0, 49, .16, .107, 79); round(.07, 73, .133, .069, 86);
      break;
    case "syncDash":
      round(0, 50, .31, .135, 40); chip(.03, 55, .21, .104, 76);
      run(bell, [67, 76, 79, 84, 88], .056, .29, .089, .04);
      break;
    case "cast":
      round(0, 69, .108, .064, 82); air(0, .046, .068);
      break;
    case "strike":
      air(0, .067, .19); chip(0, 59, .106, .12, 40); round(.01, 81, .077, .082, 66);
      break;
    case "stomp":
      round(0, 57, .142, .16, 36); chip(.048, 60, .21, .125, 84);
      break;
    case "poof":
      air(0, .14, .175); round(0, 58, .2, .13, 39);
      run(chip, [74, 79, 86], .043, .135, .097, .04);
      break;
    case "deflect":
      air(0, .074, .115); bell(0, 86, .2, .115); chip(.025, 78, .13, .082, 92);
      break;
    case "guard":
      round(0, 56, .13, .11, 47); bell(.01, 75, .16, .089); bell(.016, 82, .11, .045);
      break;
    case "shatter":
      air(0, .21, .237); round(0, 58, .315, .179, 35);
      run(bell, [91, 88, 84, 79, 74], .032, .33, .108);
      break;
    case "duet":
      round(0, 69, .235, .2, 33); air(0, .13, .205);
      run(chip, [60, 67, 72], .042, .22, .11); bell(.12, 84, .31, .116);
      break;
    case "hurt":
      air(0, .124, .17); chip(0, 65, .164, .153, 43); chip(.083, 51, .142, .094, 37);
      break;
    case "down":
      air(0, .14, .17); run(chip, [67, 63, 58, 51], .094, .2, .125);
      break;
    case "revive":
      round(0, 55, .31, .145); run(bell, [60, 64, 67, 72, 79], .065, .32, .132);
      break;
    case "appear":
      run(round, [42, 42, 45], .154, .34, .162);
      run(chip, [54, 61, 69, 73], .148, .34, .109); bell(.51, 81, .51, .114);
      break;
    case "warn":
      chip(0, 78, .133, .106, 81); chip(.164, 78, .133, .104, 81);
      break;
    case "rush":
      air(0, .21, .205); chip(0, 66, .245, .105, 37); round(.07, 53, .2, .125, 33);
      break;
    case "enrage":
      run(chip, [50, 53, 57, 60], .092, .25, .124);
      air(.23, .217, .172); round(.28, 56, .35, .171, 37);
      break;
    case "bossClear":
      air(0, .21, .24); round(0, 67, .39, .215, 33);
      run(bell, [60, 64, 67, 72, 76, 79, 84], .082, .42, .121, .09);
      break;
    case "defeat":
      round(0, 48, .65, .135); run(bell, [72, 67, 64, 60], .136, .45, .11, .22);
      break;
    case "win": case "finale": {
      const final = cue === "finale";
      round(0, 48, .53, .135); round(.42, 43, .52, .132);
      run(chip, [60, 64, 67, 72], .105, .31, .115);
      run(bell, [79, 83, 86], .105, .34, .122, .42);
      // The final pair meet at 840 ms. Two voices resolve together here.
      round(.84, 48, final ? 1.28 : .87, .141);
      run(chip, [60, 64, 67], .022, final ? 1.09 : .7, .087, .84);
      bell(.84, 84, .852, .127); bell(.945, 88, .655, .075);
      if (final) {
        run(bell, [91, 88, 84, 81, 79], .105, .56, .088, 1.05);
        round(1.68, 53, .64, .128); run(chip, [69, 72, 76], .105, .42, .096, 1.68);
        round(2.10, 48, 1.28, .118); run(bell, [72, 76, 79, 84, 91], .075, .98, .095, 2.10);
      }
      break;
    }
  }
}

// The same mixer renders in real time and in an OfflineAudioContext for checks.
export class Mixer {
  private readonly ctx: BaseAudioContext;
  private readonly limiter: DynamicsCompressorNode;
  private readonly noise: AudioBuffer;
  private readonly active = new Set<AudioScheduledSourceNode>();
  private readonly last = new Map<Cue, number>();
  private bus: GainNode;
  get musicBus(){return this.bus}
  private nextHeart = 0;
  private nextVoice = 0;
  readonly voices: Partial<Record<Voice, AudioBuffer>> = {};

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -12;
    this.limiter.ratio.value = 6;
    this.limiter.knee.value = 6;
    this.limiter.attack.value = .003;
    this.limiter.release.value = .14;
    this.limiter.connect(ctx.destination);
    this.bus = ctx.createGain();
    this.bus.connect(this.limiter);
    this.noise = ctx.createBuffer(1, Math.ceil(.26 * ctx.sampleRate), ctx.sampleRate);
    const a = this.noise.getChannelData(0);
    for (let i=1; i<a.length; i++) a[i] = .6 * a[i-1] + .4 * (Math.random()*2 - 1);
  }

  private source(node: AudioScheduledSourceNode, time: number, len: number, peak: number, spoken = false) {
    const envelope = this.ctx.createGain();
    const gain = envelope.gain;
    gain.setValueAtTime(0, time);
    gain.linearRampToValueAtTime(peak, time + .004);
    if (!spoken) gain.linearRampToValueAtTime(peak * .42, time + len * .36);
    else gain.setValueAtTime(peak, time + len - .018);
    gain.exponentialRampToValueAtTime(.00001, time + len);
    node.connect(envelope).connect(this.bus);
    this.active.add(node);
    node.onended = () => {
      this.active.delete(node);
      node.disconnect();
      envelope.disconnect();
    };
    node.start(time);
    node.stop(time + len);
  }

  play(cue: Cue, when = this.ctx.currentTime) {
    // Merge two runners' almost simultaneous footsteps, never two heart notes.
    if (when - (this.last.get(cue) ?? -1) < (cue === "lamp" ? .22 : .059)) return;
    this.last.set(cue, when);
    if (cue === "heart" || cue === "heart2" || cue === "heart3") {
      when = Math.max(when, this.nextHeart);
      this.nextHeart = when + .165;
    }
    const ctx = this.ctx;
    const tone = (wave: OscillatorType): Tone => (at, note, len, peak, end = note) => {
      const src = ctx.createOscillator();
      src.type = wave;
      src.frequency.setValueAtTime(hz(note), when + at);
      if (end !== note) src.frequency.exponentialRampToValueAtTime(hz(end), when + at + len * .72);
      this.source(src, when + at, len, peak);
    };
    const round = tone("sine"), triangle = tone("triangle"), pulse = tone("square");
    score(cue, {
      round,
      chip(at,n,len,gain,end=n) {
        triangle(at,n,len,gain,end);
        pulse(at,n,len*.64,gain*.13,end);
      },
      bell(at,n,len,gain) {
        round(at,n,len,gain);
        triangle(at,n+12,len*.64,gain*.24);
        round(at,n+24.12,len*.29,gain*.11);
      },
      air: (at,len,gain) => {
        const src = ctx.createBufferSource();
        src.buffer = this.noise;
        this.source(src, when + at, len, gain);
      },
    });
    if (cue === "ouch1" || cue === "ouch2") {
      const voice = this.voices[cue];
      if (!voice || when < this.nextVoice) return;
      const src = ctx.createBufferSource();
      src.buffer = voice;
      this.source(src, when + .042, voice.duration, cue === "ouch1" ? .41 : .24, true);
      this.nextVoice = when + voice.duration + .1;
    }
  }

  silence() {
    // A new bus keeps unmuting from reviving any scheduled fanfare.
    const now = this.ctx.currentTime;
    this.bus.gain.setTargetAtTime(0, now, .004);
    for (const src of this.active) src.stop(now + .021);
    this.active.clear();
    this.bus = this.ctx.createGain();
    this.bus.connect(this.limiter);
    this.last.clear();
    this.nextHeart = this.nextVoice = 0;
  }
}

export class Chimes {
  private audio?: AudioContext;
  private mixer?: Mixer;
  get musicBus(){return this.mixer?.musicBus}

  unlock() {
    try {
      if (!this.audio) {
        const ctx = this.audio = new AudioContext({ latencyHint: "interactive" });
        const mixer = this.mixer = new Mixer(ctx);
        // Short local cartoon exclamations, independent of the couple's recordings.
        for (const id of [1, 2] as const) {
          void fetch(`/duo/ouch-${id}.wav`)
            .then(response => response.arrayBuffer())
            .then(bytes => ctx.decodeAudioData(bytes))
            .then(sample => { mixer.voices[`ouch${id}`] = sample; })
            .catch(() => { /* The bonk and speech bubble still play offline. */ });
        }
      }
      if (this.audio.state !== "running") void this.audio.resume().catch(() => {});
    } catch { /* The game is still playable without audio. */ }
  }

  play(cue: Cue) {
    if (!document.hidden && this.audio?.state !== "closed") this.mixer?.play(cue);
  }

  silence() { this.mixer?.silence(); }

  close() {
    void this.audio?.close().catch(() => {});
    this.audio = this.mixer = undefined;
  }
}
