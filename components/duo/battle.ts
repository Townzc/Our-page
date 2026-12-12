import type { Side, World } from "./game";
import type { Scene } from "./routes";

export type Mode = "route" | "boss" | "practice" | "rush";
export const combatCues = [
  "cast", "strike", "stomp", "poof", "deflect", "guard", "shatter", "duet", "hurt", "down", "revive",
  "appear", "warn", "rush", "enrage", "bossClear", "defeat", "syncDash",
] as const;
export type CombatCue = typeof combatCues[number];
export type Impact = { id: number; kind: CombatCue; x: number; y: number; value: number };
export const attacks = {
  wave: "火浪从右来，跳上高台",
  rain: "快离开红色光柱",
  fan: "爱心波能抵消星弹",
  swoop: "等它冲出来再跳，小心回程",
  clock: "等红线快蓄满，跳离时针",
  seeds: "站进果雨的空隙",
  tide: "涨潮啦，跳上高台",
  nova: "穿过星环，开火挡星弹",
};
export type Attack = keyof typeof attacks;
type Leader = { name: string; health: number; script: Attack[]; color: string };
export const leaders: Leader[] = [
  { name:"沸腾锅锅", health:76, script:["wave","rain","fan","rain"], color:"#ff985c" },
  { name:"双塔夜枭", health:86, script:["swoop","fan","swoop","rain"], color:"#ac9bff" },
  { name:"发条钟兔", health:94, script:["clock","rain","swoop","clock","fan"], color:"#ffce68" },
  { name:"榴莲大王", health:99, script:["seeds","rain","wave","seeds","swoop"], color:"#bef274" },
  { name:"萤海水母", health:109, script:["tide","fan","rain","tide","nova"], color:"#7bf4f9" },
  { name:"花火星龙", health:124, script:["nova","swoop","rain","wave","seeds","clock","tide"], color:"#ff93ba" },
];

// Patrol centres are placed clear of the lamps, keys and pressure plates.
type Nest = [kind: "puff" | "bat" | "wisp", x: number, y: number, travel: number];
const nests: Record<Scene, Nest[]> = {
  river: [["puff",286,214,18],["bat",758,143,24]],
  train: [["bat",218,120,24],["puff",413,143,19]],
  quay: [["bat",221,138,26],["puff",933,105,14]],
  tower: [["bat",217,126,30],["wisp",771,167,21]],
  twins: [["bat",233,126,23],["puff",892,130,16]],
  palace: [["bat",222,106,25],["wisp",606,166,19],["bat",1011,128,33]],
  wukang: [["bat",247,157,36],["wisp",741,170,17]],
  garden: [["bat",259,130,24],["wisp",816,107,22]],
  bund: [["bat",230,142,21],["wisp",621,123,32],["puff",1123,117,13]],
  square: [["bat",242,187,35],["wisp",715,134,24],["bat",988,104,23]],
  kl: [["bat",243,164,29],["bat",713,179,38],["wisp",1134,153,27]],
  petronas: [["wisp",256,91,22],["bat",741,124,32],["bat",1220,186,23]],
  lagoon: [["bat",347,164,31],["wisp",620,125,27],["bat",986,138,20]],
  beach: [["bat",232,178,22],["wisp",599,143,28],["bat",951,137,30]],
  fireflies: [["bat",301,180,27],["wisp",611,134,38],["wisp",1109,108,29]],
  tree: [["bat",319,145,24],["wisp",721,153,32],["bat",956,150,21],["puff",1215,83,12]],
  cable: [["bat",242,127,32],["wisp",638,184,33],["bat",899,128,20],["wisp",1196,112,29]],
  fireworks: [["wisp",225,164,34],["bat",463,129,20],["bat",875,144,29],["wisp",1217,141,27]],
};
type Critter = { kind:Nest[0]; x:number; y:number; hp:number; flash:number; wait:number };
type Bolt = { side: Side | 2; x:number; y:number; vx:number; vy:number; life:number; wave:boolean };
type Runner = { hp:number; grace:number; rescue:number; cooldown:number; recoil:number; shield:boolean };
export type Boss = {
  x:number; y:number; hp:number; trail:number; shell:number[]; phase:number; flash:number;
  index:number; attack:Attack; wait:number; warning:number; active:number; marks:number[]; clear:number;
};
export type Battle = {
  mode:Mode; fighters:Runner[]; foes:Critter[]; shots:Bolt[]; boss:Boss|null;
  bond:number; lastSide:number; link:number; syncCooldown:number; events:Impact[]; seq:number;
  stats:{hits:number; duets:number; saves:number; parries:number};
};
export const maxLife = 4;
export const tellTime = (b:Boss) => (b.phase===1 ? 1.08 : .86) + (b.attack==="tide" ? .32 : 0);
// Keep the preview rays and actual projectile paths in lockstep.
export function rays(b:Boss) {
  const fan=b.attack==="fan";
  const n=fan ? (b.phase===1?5:7) : (b.phase===1?12:18);
  return Array.from({length:n},(_,i)=>b.marks[0]+(fan?(i-(n-1)/2)*.24:i*2*Math.PI/n));
}
export const shieldUp = (b:Boss) => b.shell[0]+b.shell[1]>0;
export const wonDuel = (fight:Battle) => !!fight.boss && fight.boss.clear>=1.1;
export const lostDuel = (fight:Battle) => !!fight.boss && fight.fighters.every(p=>!p.hp);

export function newBattle(w:World, mode:Mode="route"):Battle {
  const arena = mode!=="route";
  const hp=leaders[w.level].health;
  return {
    mode, seq:0, events:[], shots:[], bond:0, lastSide:-1, link:0, syncCooldown:0,
    stats:{hits:0,duets:0,saves:0,parries:0},
    fighters:[0,1].map(()=>({ hp:maxLife, grace:0, rescue:0, cooldown:0, recoil:0, shield:false })),
    foes:arena?[]:nests[w.section.scene].map(([kind,x,y])=>({
      kind, x, y, hp:kind==="puff"?1:2, flash:0, wait:1.2,
    })),
    boss:arena?{
      x:383, y:139, hp, trail:hp, shell:[2,2], phase:1, flash:0,
      index:0, attack:leaders[w.level].script[0], wait:1.7, warning:0, active:0, marks:[], clear:0,
    }:null,
  };
}

// One authority resolves damage. The short history lets the other computer
// play exactly the impacts it missed between snapshots, without replay on join.
function impact(f:Battle,kind:CombatCue,x:number,y:number,value=0) {
  if(kind==="hurt" || kind==="down")f.stats.hits++;
  if(kind==="duet")f.stats.duets++;
  if(kind==="revive")f.stats.saves++;
  if(kind==="deflect" && value===2)f.stats.parries++;
  f.events.push({id:++f.seq,kind,x:Math.round(x),y:Math.round(y),value});
  if(f.events.length>12)f.events.shift();
}
const both = [0,1] as const;
const approach = (n:number,dt:number) => Math.max(0,n-dt);

function damage(f:Battle,w:World,id:Side) {
  const hp=f.fighters[id], p=w.players[id];
  if(!hp.hp || hp.grace>0 || p.respawn || p.immune) return;
  hp.grace=1.24;
  if (hp.shield) {
    hp.shield=false;
    impact(f,"deflect",p.x,p.y-14,id);
    return;
  }
  hp.hp--;
  impact(f,hp.hp?"hurt":"down",p.x,p.y-17,id);
  if (!hp.hp && !f.boss) {
    // Route failures return only that runner to the last lamp.
    hp.hp=maxLife;
    hp.grace=2;
  }
}

function shoot(f:Battle,side:Bolt["side"],x:number,y:number,angle:number,speed:number,wave=false) {
  const vx=Math.cos(angle)*speed, vy=Math.sin(angle)*speed;
  f.shots.push({side,x,y,vx,vy,life:side===2?5:f.boss?1.8:.87,wave});
}

function cast(f:Battle,w:World,id:Side) {
  const p=w.players[id], hero=f.fighters[id];
  if (hero.cooldown>0 || !hero.hp || p.respawn>0) return;
  hero.cooldown=.395;
  hero.recoil=.148;
  const y=p.y-16;
  // Prioritize enemies ahead. In the arena both can face the leader while dodging.
  let target:{x:number;y:number}|null=f.boss, best=248;
  for (const e of f.foes) {
    if (!e.hp) continue;
    const dx=e.x-p.x, distance=Math.hypot(dx,e.y-y)+(dx*p.face<0?96:0);
    if(distance>=248)continue;
    // At similar range, intercept a shooter before the grounded puff.
    const cost=distance-(e.kind==="wisp"?38:e.kind==="bat"?14:0);
    if (cost<best) {target=e;best=cost}
  }
  const angle=target?Math.atan2(target.y-y,target.x-p.x):p.face>0?0:Math.PI;
  const x=p.x+Math.cos(angle)*10;
  shoot(f,id,x,y,angle,332);
  impact(f,"cast",x,y,id);
}

function critters(f:Battle,w:World,dt:number) {
  const layout=nests[w.section.scene];
  f.foes.forEach((e,i)=>{
    if(!e.hp)return;
    const [,x,y,r]=layout[i];
    const t=w.time*(1.65+w.level*.085)+i*2.7;
    e.x=x+r*Math.sin(t);
    e.y=y+(e.kind==="puff"?-11*Math.max(0,Math.sin(2.1*t))**2:Math.sin(1.4*t)*16);
    e.flash=approach(e.flash,dt);
    let closest=-1, distance=186;
    for(const id of both) {
      const p=w.players[id];
      if (p.respawn || !e.hp) continue;
      const dx=Math.abs(p.x-e.x), dy=p.y-e.y;
      if (p.floor===-1 && p.onHead===null && p.vy>32 && dx<14 && dy>=-12 && dy<=4) {
        e.hp=0;
        impact(f,"stomp",e.x,e.y,id);
        break;
      }
      if (dx<14 && Math.abs(dy-14)<18) damage(f,w,id);
      const d=Math.hypot(dx,dy-16);
      if(d<distance){closest=id;distance=d}
    }
    if(!e.hp || e.kind!=="wisp" || closest<0) return;
    e.wait=approach(e.wait,dt);
    if(e.wait===0) {
      const target=w.players[closest];
      shoot(f,2,e.x,e.y,Math.atan2(target.y-15-e.y,target.x-e.x),90);
      e.wait=2.65;
    }
  });
}

function bossHit(f:Battle,b:Boss,w:World,id:Side,link=true) {
  if (!b.hp) return;
  if (shieldUp(b)) {
    const broken=b.shell[id]===0;
    if(!broken)b.shell[id]--;
    impact(f,"guard",b.x-24,b.y,id+(broken?2:0));
    if (!shieldUp(b)) {
      b.flash=.27;
      impact(f,"shatter",b.x,b.y);
    }
    return;
  }
  if(link) {
    if (f.lastSide!==id && f.link>0) f.bond++;
    f.link=.78; f.lastSide=id;
  }
  const duet=link && f.bond===5;
  const power=duet?5:1;
  if(duet)f.bond=0;
  b.flash=duet?.24:.115;
  b.hp=Math.max(0,b.hp-power);
  impact(f,duet?"duet":"strike",b.x-18,b.y,power);
  if (!b.hp || (b.phase===1 && b.hp<=leaders[w.level].health/2)) {
    f.shots.length=0;
    b.active=b.warning=0;
    b.marks=[];
    b.wait=.9;
    if(!b.hp) {
      impact(f,"bossClear",b.x,b.y);
    } else {
      b.phase=2;
      // Always reprise this leader's signature, even if the duo burst
      // through the first phase during a different attack's wind-up.
      b.index=0;
      const shell=w.level<3?2:3;
      b.shell=[shell,shell];
      impact(f,"enrage",b.x,b.y);
    }
  }
}

// Type-check against the movement clock without a runtime import cycle.
const dashDuration:typeof import("./game").dashCooldown=1.55;
function syncDash(f:Battle,b:Boss,w:World,dt:number,inWindow:boolean) {
  f.syncCooldown=approach(f.syncCooldown,dt);
  if(f.syncCooldown || !b.hp || !inWindow || f.fighters.some(p=>!p.hp))return;
  const [a,c]=w.players;
  f.syncCooldown=6;
  f.shots=f.shots.filter(s=>s.side!==2);
  impact(f,"syncDash",(a.x+c.x)/2,(a.y+c.y)/2-16);
  const armored=shieldUp(b), phase=b.phase;
  for(const id of both) {
    f.fighters[id].grace=Math.max(.85+dt,f.fighters[id].grace);
    // A single flash cannot spill through a shell break or phase boundary.
    if(b.phase===phase && (!armored || b.shell[id]>0))bossHit(f,b,w,id,false);
  }
}

function telegraph(b:Boss,w:World) {
  const loop=leaders[w.level].script;
  // Reverse the rest of the score so even fast clears see new patterns.
  const i=b.index++%loop.length;
  b.attack=loop[b.phase===1 ? i : (loop.length-i)%loop.length];
  b.warning=tellTime(b);
  const [a,c]=w.players;
  const target=w.players[b.index%2];
  switch (b.attack) {
    case "rain":
      b.marks=[a.x,c.x];
      if(b.phase===2)b.marks.push(target.x+(target.x>240?-86:86));
      break;
    case "swoop": b.marks=[Math.min(210,Math.max(90,target.y-17))]; break;
    case "clock":
      // In phase two the hands lock onto both occupied heights.
      b.marks=b.phase===2 && Math.abs(a.y-c.y)>=50
        ? [a.y-16,c.y-16] : target.y>191?[119,216]:[74,164];
      break;
    case "wave": b.marks=[222]; break;
    case "tide": b.marks=[b.phase===1?194:188]; break;
    case "seeds": {
      const spacing=b.phase===1?85:68;
      b.marks=Array.from({length:8},(_,n)=>target.x%spacing+n*spacing).filter(x=>x<490);
      break;
    }
    case "fan": case "nova": b.marks=[Math.atan2(target.y-16-b.y,target.x-b.x)]; break;
  }
}

function unleash(f:Battle,b:Boss,w:World) {
  const speed=98+w.level*6+(b.phase===2?18:0);
  switch (b.attack) {
    case "wave":
      shoot(f,2,b.x,222,Math.PI,speed*1.43,true);
      if(b.phase===2) shoot(f,2,b.x+125,222,Math.PI,speed*1.43,true);
      break;
    case "seeds":
      // The second harvest falls in two staggered groups.
      b.marks.forEach((x,i)=>shoot(f,2,x,25,Math.PI/2,speed*(b.phase===2 && i%2 ? .84 : 1.12)));
      break;
    case "fan": case "nova":
      rays(b).forEach((angle,i)=>{
        const rate=b.attack==="fan"?1:b.phase===2 && i%2?1.08:.79;
        shoot(f,2,b.x,b.y,angle,speed*rate);
      });
      break;
    case "swoop": b.active=1.16; break;
    // One continuous surge must not take two hearts from a late jumper.
    case "tide": b.active=1.04; break;
    case "rain": case "clock": b.active=.33; break;
  }
  b.wait=(b.phase===1?1.38:.98)-w.level*.085;
  impact(f,"rush",b.x,b.y);
}

function lead(f:Battle,b:Boss,w:World,dt:number) {
  const x=375+17*Math.sin(w.time*1.12);
  const y=137+Math.sin(w.time*1.75)*26;
  b.flash=approach(b.flash,dt);
  b.trail=Math.max(b.hp,b.trail-dt*8);
  if (!b.hp) { b.clear+=dt; return }
  for (const id of both) {
    const p=w.players[id];
    if (Math.hypot(p.x-b.x,p.y-16-b.y)<30) damage(f,w,id);
  }
  if (b.warning>0) {
    b.warning=approach(b.warning,dt);
    if(b.attack==="swoop") b.y+=(b.marks[0]-b.y)*dt*9;
    if(!b.warning)unleash(f,b,w);
  } else if (b.active>0) {
    b.active=approach(b.active,dt);
    if (b.attack==="swoop") {
      const turn=b.phase===1?41:22;
      b.x=x-(x-turn)*Math.sin(Math.PI*b.active/1.16)**2;
      b.y=b.marks[0];
    }
    for (const id of both) {
      const p=w.players[id], h=p.y-16;
      if ((b.attack==="rain" && b.marks.some(v=>Math.abs(v-p.x)<20)) ||
          (b.attack==="clock" && b.marks.some(v=>Math.abs(v-h)<22)) ||
          (b.attack==="swoop" && Math.hypot(p.x-b.x,h-b.y)<35) ||
          (b.attack==="tide" && p.y>b.marks[0])) damage(f,w,id);
    }
  } else {
    b.x+=(x-b.x)*dt*10; b.y+=(y-b.y)*dt*10;
    b.wait=approach(b.wait,dt);
    if (!b.wait) {
      telegraph(b,w);
      impact(f,"warn",b.x,b.y);
    }
  }
}

function projectiles(f:Battle,w:World,dt:number) {
  for (const s of f.shots) {
    s.life-=dt;
    if(s.life<=0)continue;
    s.x+=s.vx*dt; s.y+=s.vy*dt;
    if (s.side===2) {
      for(const id of both) {
        const p=w.players[id];
        if (!f.fighters[id].hp || p.respawn) continue;
        if (Math.abs(s.x-p.x)<(s.wave?21:13) && Math.abs(s.y-p.y+15)<(s.wave?23:18)) {
          damage(f,w,id);
          if (!s.wave) {s.life=0;break}
        }
      }
      continue;
    }
    const orb=f.shots.find(q=>q.side===2 && !q.wave && q.life>0 && Math.hypot(s.x-q.x,s.y-q.y)<11);
    if(orb) {
      s.life=orb.life=0;
      impact(f,"deflect",s.x,s.y,2);
      continue;
    }
    if (f.boss) {
      const b=f.boss;
      if (Math.hypot(s.x-b.x,s.y-b.y)<(shieldUp(b)?42:30)) {
        s.life=0;
        bossHit(f,b,w,s.side);
      }
    } else {
      const e=f.foes.find(e=>e.hp && Math.hypot(e.x-s.x,e.y-s.y)<15);
      if (e) {
        s.life=0;
        e.hp--;e.flash=.18;
        impact(f,e.hp?"strike":"poof",e.x,e.y,1);
      }
    }
  }
  f.shots=f.shots.filter(s=>s.life>0 && s.x>=-12 && s.x<w.section.width+(s.wave?135:12) && s.y>-12 && s.y<282);
}

// The host resolves each hit. A downed partner is never a lost run on their
// own: come close and stay for a moment to bring them back.
export function fightStep(f:Battle,w:World,held:boolean[],dt:number,
  syncWindow=w.players.every(p=>p.dashReady>=dashDuration-.4)) {
  f.link=approach(f.link,dt);
  if(f.boss) {
    syncDash(f,f.boss,w,dt,syncWindow);
    lead(f,f.boss,w,dt);
  }
  else critters(f,w,dt);
  if(f.boss && (!f.boss.hp || lostDuel(f)))return;
  for(const id of both) {
    const hero=f.fighters[id], p=w.players[id], other=w.players[1-id];
    hero.recoil=approach(hero.recoil,dt);
    hero.cooldown=approach(hero.cooldown,dt);
    hero.grace=approach(hero.grace,dt);
    if(!hero.hp) {
      const near=f.fighters[1-id].hp && Math.hypot(other.x-p.x,other.y-p.y)<43;
      hero.rescue=near?hero.rescue+dt:0;
      if(hero.rescue>=.72) {
        hero.hp=2;hero.grace=2;hero.rescue=0;
        impact(f,"revive",p.x,p.y-23,id);
      }
    } else if(held[id])cast(f,w,id);
  }
  projectiles(f,w,dt);
}

// Only extrapolate presentation between authoritative packets. Guests must
// never apply damage, fire a pattern or complete a revive a second time.
export function betweenPackets(f:Battle,dt:number) {
  f.syncCooldown=approach(f.syncCooldown,dt);
  for (const s of f.shots) { s.x+=s.vx*dt; s.y+=s.vy*dt }
  for (const e of f.foes) e.flash=approach(e.flash,dt);
  for (const a of f.fighters) {
    a.recoil=approach(a.recoil,dt);
    a.grace=approach(a.grace,dt);
  }
  if (f.boss) {
    f.boss.flash=approach(f.boss.flash,dt);
    if (!f.boss.hp)f.boss.clear+=dt;
  }
}

export function validBattle(f:Battle|undefined,mode:Mode,level:number): f is Battle {
  const num=(...v:number[])=>v.every(n=>Number.isFinite(n)&&Math.abs(n)<1e8);
  const at=(p:{x:number;y:number})=>p && num(p.x,p.y);
  const life=(n:number,max:number)=>Number.isInteger(n)&&n>=0&&n<=max;
  if(!f || f.mode!==mode || !num(f.bond,f.lastSide,f.link,f.seq,f.syncCooldown) ||
      f.syncCooldown<0 || f.syncCooldown>6 || !f.stats ||
      ![f.stats.hits,f.stats.duets,f.stats.saves,f.stats.parries].every(n=>life(n,1e6)) ||
      !Array.isArray(f.fighters) || f.fighters.length!==2 || !f.fighters.every(p=>p && life(p.hp,maxLife) &&
        num(p.grace,p.cooldown,p.recoil,p.rescue) && typeof p.shield==="boolean") ||
      !Array.isArray(f.shots) || f.shots.length>60 || !f.shots.every(s=>at(s)&&num(s.vx,s.vy,s.life)&&life(s.side,2)) ||
      !Array.isArray(f.events) || f.events.length>12 || !f.events.every(e=>at(e)&&num(e.id,e.value)&&combatCues.includes(e.kind)) ||
      !Array.isArray(f.foes) || f.foes.length>5 || !f.foes.every(e=>at(e)&&life(e.hp,2)&&num(e.flash,e.wait)&&
        ["puff","bat","wisp"].includes(e.kind)))return false;
  const b=f.boss;
  if(mode==="route")return b===null;
  return !!b && !!leaders[level] && at(b) && [1,2].includes(b.phase) && num(b.trail,b.index,b.wait,b.warning,b.active,b.clear) &&
    life(b.hp,leaders[level].health) && typeof b.attack==="string" && Object.hasOwn(attacks,b.attack) &&
    Array.isArray(b.shell) && b.shell.length===2 && b.shell.every(n=>life(n,3)) &&
    Array.isArray(b.marks) && b.marks.length<=8 && num(...b.marks);
}
