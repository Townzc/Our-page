// A piano arrangement in C major, in triple meter with a dotted pickup.
const melody: ReadonlyArray<readonly [pitch: number, beats: number]> = [
  [67, .75], [67, .25], [69, 1], [67, 1], [72, 1], [71, 2],
  [67, .75], [67, .25], [69, 1], [67, 1], [74, 1], [72, 2],
  [67, .75], [67, .25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 1],
  [77, .75], [77, .25], [76, 1], [72, 1], [74, 1], [72, 3],
];
const bars = [
  [48, 55, 64], [43, 55, 59], [43, 53, 59], [48, 55, 64],
  [48, 55, 64], [41, 57, 65], [43, 55, 59], [48, 55, 64],
];
const secondsPerBeat = .54;
const leadIn = .05;
const release = .16;
const melodyBeats = melody.reduce((total, [, beats]) => total + beats, 0);
export const birthdayShowSeconds = leadIn + melodyBeats * secondsPerBeat + release + .2;

export function playBirthdaySong(audio: AudioContext): () => void {
  const master = audio.createGain();
  const now = audio.currentTime;
  const start = now + leadIn;
  master.gain.setValueAtTime(0, now);
  master.gain.linearRampToValueAtTime(.09, start + .17);
  master.gain.linearRampToValueAtTime(.4, now + 3.2);
  master.connect(audio.destination);

  const piano = audio.createPeriodicWave(
    new Float32Array(6),
    new Float32Array([0, 1, .29, .13, .04, .02]),
  );
  const voices = new Set<OscillatorNode>();

  function note(pitch: number, beat: number, beats: number, velocity: number) {
    const at = start + beat * secondsPerBeat;
    const held = beats * secondsPerBeat;
    const ends = at + held + release;
    const hammer = audio.createOscillator();
    const envelope = audio.createGain();
    hammer.setPeriodicWave(piano);
    hammer.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.exponentialRampToValueAtTime(velocity, at + .012);
    envelope.gain.exponentialRampToValueAtTime(velocity * .5, at + held * .4);
    envelope.gain.exponentialRampToValueAtTime(velocity * .26, at + held);
    envelope.gain.exponentialRampToValueAtTime(.0001, ends);
    hammer.connect(envelope);
    envelope.connect(master);
    voices.add(hammer);
    hammer.onended = () => {
      hammer.disconnect();
      envelope.disconnect();
      voices.delete(hammer);
      if (!voices.size) master.disconnect();
    };
    hammer.start(at);
    hammer.stop(ends);
  }

  let beat = 0;
  for (const [pitch, beats] of melody) {
    note(pitch, beat, beats * .94, .42);
    beat += beats;
  }
  bars.forEach(([bass, lower, upper], index) => {
    const downbeat = 1 + index * 3;
    note(bass, downbeat, 1.8, .13);
    note(lower, downbeat + 1, 1.45, .07);
    note(upper, downbeat + 1.04, 1.45, .06);
  });

  return () => {
    master.disconnect();
    for (const voice of voices) voice.stop();
    voices.clear();
  };
}
