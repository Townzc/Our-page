// node --experimental-strip-types --test scripts/duo-battle-test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { blankInput, newWorld, step } from "../components/duo/game.ts";
import { stages } from "../components/duo/routes.ts";
import {
  betweenPackets, fightStep, leaders, lostDuel, maxLife, newBattle, rays,
  shieldUp, tellTime, validBattle, wonDuel,
} from "../components/duo/battle.ts";

const dt = 1/120;
const noop = () => {};
const idle = [false, false];
const firing = [true, true];
function start(stage = stages[0], mode = "boss") {
  const w = newWorld(stage, 2, 7, 0, true);
  const f = newBattle(w, mode);
  return {w, f, b:f.boss};
}
const bolt = (side,x,y,wave=false) => ({side,x,y,vx:0,vy:0,life:1,wave});
const tick = (w,f,n=1) => {
  for (let i=0;i<n;i++) fightStep(f,w,idle,dt);
};

test("撞上巡逻怪只受伤一次，落在蝙蝠头上可安全踩掉它", () => {
  const w = newWorld(stages[0]);
  const f = newBattle(w);
  const [p,q] = w.players;
  const [puff,bat] = f.foes;
  Object.assign(p,{x:puff.x,y:puff.y+14});
  tick(w,f);
  Object.assign(q,{x:bat.x,y:bat.y-8,floor:-1,vy:80});
  tick(w,f,2);
  assert.equal(f.fighters[0].hp,maxLife-1);
  assert.equal(f.fighters[1].hp,maxLife);
  assert.equal(f.stats.hits,1);
  assert.equal(bat.hp,0);
  assert.equal(f.events.at(-1).kind,"stomp");
  assert.ok(validBattle(f,"route",0));
});

test("近似射程内优先瞄准远程怪，击中两次即可清除", () => {
  const w=newWorld(stages[5],1);
  const f=newBattle(w);
  const shooter=f.foes[1];
  assert.equal(shooter.kind,"wisp");
  Object.assign(w.players[0],{x:819,y:165,face:-1});
  fightStep(f,w,[true,false],dt);
  assert.ok(f.shots[0].vx<0);
  tick(w,f,60);
  assert.equal(shooter.hp,1);
  fightStep(f,w,[true,false],dt);
  tick(w,f,60);
  assert.equal(shooter.hp,0);
  assert.equal(f.events.at(-1).kind,"poof");
});

test("护盾挡一次伤害，爱心可以格挡星弹，不能抵消火浪", () => {
  const {w,f} = start();
  const [p] = w.players;
  const hero = f.fighters[0];
  hero.shield=true;
  f.shots.push(bolt(2,p.x,p.y-15));
  tick(w,f);
  assert.equal(hero.hp,maxLife);
  assert.equal(hero.shield,false);
  assert.equal(f.stats.parries,0);
  f.shots.push(bolt(0,200,90),bolt(2,200,90),bolt(1,165,222),bolt(2,165,222,true));
  tick(w,f);
  assert.equal(f.stats.parries,1);
  assert.deepEqual(f.shots.map(s=>s.side),[1,2]);
  assert.ok(f.shots[1].wave);
});

test("两人分别破盾，连续交替命中五次打出合击", () => {
  const {w,f,b} = start();
  const hit = side => {
    f.shots.push(bolt(side,b.x,b.y));
    tick(w,f);
  };
  const initial=b.hp;
  for (const id of [0,0,0,0]) hit(id);
  assert.deepEqual(b.shell,[0,2]);
  assert.equal(b.hp,initial);
  hit(1); hit(1);
  assert.ok(!shieldUp(b));
  for (const id of [0,1,0,1,0,1]) hit(id);
  assert.equal(b.hp,initial-10);
  assert.equal(f.stats.duets,1);
  assert.equal(f.bond,0);
});

test("离开队友后救援进度归零，完成救援后恢复两颗心和短暂无敌", () => {
  const {w,f} = start();
  const [p,q]=w.players;
  const [hero]=f.fighters;
  hero.hp=1;
  f.shots.push(bolt(2,p.x,p.y-15));
  tick(w,f);
  assert.equal(hero.hp,0);
  assert.equal(f.stats.hits,1);
  assert.ok(!lostDuel(f));
  q.x=p.x+24;
  tick(w,f,65);
  q.x=p.x+44;
  tick(w,f);
  assert.equal(hero.rescue,0);
  q.x=p.x+24;
  tick(w,f,86);
  assert.equal(hero.hp,0);
  tick(w,f);
  assert.equal(hero.hp,2);
  assert.equal(f.stats.saves,1);
  assert.ok(hero.grace>1.9);
});

test("两次冲刺相差不超过 400 毫秒触发同心闪，冷却 6 秒", () => {
  for (const lag of [48,49]) {
    const {w,f,b}=start();
    f.shots.push(bolt(2,210,80,true),bolt(1,142,80));
    for(let i=0;i<=lag;i++){
      step(w,[{...blankInput(),dash:i===0},{...blankInput(),dash:i===lag}],dt,noop);
      tick(w,f);
    }
    if(lag>48) {
      assert.equal(f.syncCooldown,0);
      assert.deepEqual(b.shell,[2,2]);
      continue;
    }
    assert.equal(f.syncCooldown,6);
    assert.deepEqual(b.shell,[1,1]);
    assert.ok(f.fighters.every(h=>h.grace>=.85));
    assert.deepEqual(f.shots.map(s=>s.side),[1]);
    tick(w,f,4);
    assert.equal(f.events.filter(e=>e.kind==="syncDash").length,1);
    assert.deepEqual(b.shell,[1,1]);
    const guest=structuredClone(f);
    betweenPackets(guest,.5);
    assert.equal(guest.syncCooldown,f.syncCooldown-.5);
    assert.deepEqual(guest.stats,f.stats);
  }
});

test("同心闪不穿透转阶段和护盾，不消耗合击，倒地或日常闯关时不触发", () => {
  const {w,f,b}=start();
  const sync = () => fightStep(f,w,idle,dt,true);
  f.fighters[1].hp=0;
  sync();
  assert.equal(f.syncCooldown,0);
  f.fighters[1].hp=2;
  b.shell=[1,0];
  const hp=b.hp;
  sync();
  assert.equal(b.hp,hp);
  assert.ok(!shieldUp(b));
  f.syncCooldown=0;
  f.bond=4;
  sync();
  assert.equal(b.hp,hp-2);
  assert.equal(f.bond,4);
  f.syncCooldown=0;
  b.hp=hp/2+1;
  sync();
  assert.equal(b.phase,2);
  assert.deepEqual(b.shell,[2,2]);
  assert.equal(b.hp,hp/2);
  const path=newWorld(stages[0]), patrol=newBattle(path);
  fightStep(patrol,path,idle,dt,true);
  assert.equal(patrol.syncCooldown,0);
});

test("拒绝无效战斗统计和越界冷却时间", () => {
  const {f}=start();
  const valid = data => validBattle(data,"boss",0);
  assert.ok(valid(f));
  for(const key of ["hits","parries","duets","saves"]){
    for(const bad of [undefined,-1,.5,1e6+1])assert.ok(!valid({...f,stats:{...f.stats,[key]:bad}}));
  }
  for(const bad of [NaN,-1,6.1])assert.ok(!valid({...f,syncCooldown:bad}));
});

// The six full clears below use only keyboard inputs, holding fire throughout.
// Pick a safe lane from the visible marks and jump on the warning beat.
function dodge(p,b,shots) {
  const input=blankInput();
  if(b.warning>0) {
    if(b.attack==="rain" || b.attack==="seeds") {
      const radius=b.attack==="rain"?25:20;
      const safe=x=>x>12 && x<370 && b.marks.every(m=>Math.abs(x-m)>=radius);
      for(let d=0;d<100;d++) {
        if(safe(p.x+d)){ input.right=d>0; break }
        if(safe(p.x-d)){ input.left=d>0; break }
      }
    }
    if(b.attack==="tide" && b.warning<.75) {
      input.jump=true;
      input.right=p.x<58;
      input.left=p.x>130 && p.x<181;
    }
    if(b.attack==="clock" && b.warning<.29 && b.marks.some(y=>Math.abs(y-p.y+16)<23)) input.jump=true;
  }
  const launch=p.x>148?1.09:1.03;
  if(b.attack==="swoop" && b.active>.1 && b.active<launch && Math.abs(b.marks[0]-p.y+16)<35) input.jump=true;
  if(p.y>194 && shots.some(s=>s.wave && s.x>p.x && s.x<p.x+62))input.jump=true;
  return input;
}

function play(stage, moving) {
  const {w,f,b}=start(stage);
  const cues=[];
  for(let i=0;i<120*55 && !wonDuel(f) && !lostDuel(f);i++) {
    const inputs=w.players.map((p,id)=>moving && f.fighters[id].hp?dodge(p,b,f.shots):blankInput());
    step(w,inputs,dt,noop);
    const before=f.seq;
    fightStep(f,w,firing,dt);
    for(const cue of f.events)if(cue.id>before)cues.push(cue.kind);
    if(i%30===0)assert.ok(validBattle(f,"boss",stage.id));
  }
  return {f,cues};
}

for(const stage of stages){
  const leader=leaders[stage.id];
  test(leader.name+" · 两阶段逐招预警，双人无伤通关",()=>{
    for(const phase of [1,2]){
      for(let i=0;i<leader.script.length;i++) {
        const {w,f,b}=start(stage,"practice");
        Object.assign(b,{phase,index:i,wait:0});
        tick(w,f);
        assert.equal(b.warning,tellTime(b));
        assert.ok(b.warning>=.8 && b.marks.length);
        if(i===0)assert.equal(b.attack,leader.script[0]);
        assert.ok(validBattle(f,"practice",stage.id));
        while(b.warning>0)tick(w,f);
        assert.equal(f.events.at(-1).kind,"rush");
        if(b.attack==="fan" || b.attack==="nova"){
          assert.equal(f.shots.length,rays(b).length);
          f.shots.forEach((s,j)=>assert.ok(Math.cos(rays(b)[j]-Math.atan2(s.vy,s.vx))>1-1e-6));
        }
        if(b.attack==="seeds")assert.deepEqual(f.shots.map(s=>s.x),b.marks);
        if(b.attack==="wave")assert.equal(f.shots.length,phase);
        if(b.attack==="tide")assert.ok(b.active<1.24);
      }
    }
    const {f,cues}=play(stage,true);
    assert.ok(wonDuel(f));
    assert.ok(f.fighters.every(p=>p.hp>0));
    assert.ok(f.stats.duets>=5);
    assert.equal(f.stats.hits,0);
    assert.equal(cues.filter(k=>k==="shatter").length,2);
    assert.equal(cues.filter(k=>k==="enrage").length,1);
    assert.equal(cues.filter(k=>k==="bossClear").length,1);
    assert.equal(cues.filter(k=>k==="syncDash").length,0);
    if(stage.id>0)assert.ok(lostDuel(play(stage,false).f),"Holding attack alone should lose");
  });
}
