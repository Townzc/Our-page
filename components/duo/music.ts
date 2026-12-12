// A pair of original, related chiptunes. Each row is one bar, in eighth notes.
// The walking theme answers the three pickup notes. The same little figure
// moves to the relative minor for a duel and gains a second voice at half HP.
type Bar = [root:number, third:number, fifth:number, seventh:number, ...melody:number[]];
const road:Bar[]=[
  [41,57,60,64, 0,69,72,76, 0,74,72,69],
  [43,59,62,69, 67,0,71,74, 0,79,0,74],
  [40,55,59,62, 76,74,71,0, 67,0,64,67],
  [45,60,64,67, 69,0,72,0, 0,0,67,69],
  [38,53,57,60, 65,0,69,72, 74,0,72,69],
  [43,59,62,65, 67,71,74,79, 0,0,77,74],
  [36,52,55,59, 76,0,74,72, 67,0,64,0],
  [40,56,59,62, 68,71,0,64, 0,0,0,0],
];
const chase:Bar[]=[
  [45,60,64,67, 69,0,76,72, 0,69,72,76],
  [41,57,60,64, 77,0,76,72, 69,0,64,65],
  [38,53,57,60, 69,74,0,72, 0,69,65,69],
  [40,56,59,62, 71,0,68,0, 64,68,71,74],
  [45,60,64,67, 76,0,72,69, 0,72,76,81],
  [43,59,62,65, 79,0,77,74, 71,74,0,67],
  [41,57,60,64, 69,72,0,76, 77,76,72,69],
  [40,56,59,62, 68,0,71,0, 74,0,76,0],
];

function note(bus:GainNode,time:number,midi:number,len:number,gain:number,wave:OscillatorType,fall=0) {
  const ctx=bus.context;
  const osc=ctx.createOscillator(), env=ctx.createGain();
  const hz=440*2**((midi-69)/12);
  osc.type=wave;
  osc.frequency.setValueAtTime(hz,time);
  if(fall)osc.frequency.exponentialRampToValueAtTime(hz*2**(-fall/12),time+len*.72);
  env.gain.setValueAtTime(0,time);
  env.gain.linearRampToValueAtTime(gain,time+.009);
  env.gain.exponentialRampToValueAtTime(gain*.36,time+.45*len);
  env.gain.exponentialRampToValueAtTime(.00001,time+len);
  osc.connect(env).connect(bus);
  osc.start(time);osc.stop(time+len);
  osc.onended=()=>{osc.disconnect();env.disconnect()};
}

export function playBeat(bus:GainNode,t:number,step:number,level:number,intensity:number) {
  const battle=intensity>0;
  const beat=30/(battle?intensity===2?146:130:101+level*2);
  const shift=[0,2,0,5,-2,0][level];
  const row=(battle?chase:road)[Math.floor(step/8)%8];
  const i=step%8;
  const melody=row[4+i];
  const long=i===7 || !row[5+i];
  if(melody){
    const n=melody+shift;
    note(bus,t,n,beat*(long?2:1.12),.040,"triangle");
    note(bus,t,n+12,beat*.72,.0095,"sine");
    note(bus,t+beat*1.5,n,beat*1.26,.008,"sine");
    if(intensity===2 && i%2===0)note(bus,t,n-12,beat*.87,.011,"square");
  }
  if(i%4===0 || (battle && (i===3 || i===6))) {
    const n=row[0]+shift+(i===3?12:i===6?7:0);
    note(bus,t,n,beat*(i===0?2.72:2),.058,"sine");
    note(bus,t,n+12,beat*1.2,.014,"triangle");
  }
  if(i%2===1 || !battle){
    const tone=row[[1,2,3,2,1,3,2,3][i]]+shift;
    note(bus,t,tone,beat*1.56,.023,"sine");
  }
  if(battle) {
    if(i%4===0 || (i===3 && intensity===2))note(bus,t,50,.145,.088,"sine",24);
    if(i%4===2){
      note(bus,t,66,.108,.038,"triangle",14);
      note(bus,t+.006,89,.038,.008,"square",19);
    }
  }
  return beat;
}

export class Soundtrack {
  private output?:GainNode;
  private gain?:GainNode;
  private next=0;
  private step=0;
  private level=-1;
  private battle=false;

  update(output:GainNode|undefined,level:number,intensity:number) {
    if (!output || output.context.state!=="running") { this.stop();return }
    const ctx=output.context, now=ctx.currentTime;
    if (this.output!==output || this.level!==level || this.battle!==(intensity>0)) {
      this.stop();
      this.output=output; this.level=level; this.battle=intensity>0;
      this.gain=ctx.createGain();
      this.gain.gain.setValueAtTime(0,now);
      this.gain.gain.linearRampToValueAtTime(.85,now+.8);
      this.gain.connect(output);
      this.next=now+.08;this.step=0;
    }
    // Never try to catch up hundreds of beats after a suspended tab.
    if(this.next<now)this.next=now+.02;
    while(this.next<now+.19) this.next+=playBeat(this.gain!,this.next,this.step++,level,intensity);
  }

  stop() {
    const old=this.gain;
    if(!old)return;
    const now=old.context.currentTime;
    old.gain.cancelScheduledValues(now);
    old.gain.setTargetAtTime(0,now,.025);
    setTimeout(()=>old.disconnect(),275);
    this.output=this.gain=undefined;
  }
}
