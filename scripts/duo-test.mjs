// node --experimental-strip-types --test scripts/duo-test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import {
  allHearts, arrived, blankInput, count, gear, headHeight, locked, newWorld, ready, setLights, shielded,
  solid, step, surface, syncLoot,
} from "../components/duo/game.ts";
import { cueFor } from "../components/duo/sound.ts";
import { stages } from "../components/duo/routes.ts";

const tick = 1/120;
const idle = () => [blankInput(), blankInput()];
const noop = () => {};

// Reproducible two-keyboard runs, including each optional detour. Each move
// stores [duration in ticks, target for 1P, target for 2P (default same as 1P)].
// A number aims for that platform with ordinary jumps, null waits for a partner.
// [platform, delay, ...jumpTicks] can time a ferry, a hazard or a spring.
const routes = {
  river: [[171,1],[148,2],[160,3],[148,4],[171,5],[171,6],[167,7],[208,8]],
  train: [[164,1],[196,2,3],[156,4],[193,5],[156,6],[164,7],[160,8],[235,9]],
  quay: [[166,1],[226,2,3],[169,4],[196,5],[154,6],[131,7],[153,8],[151,9],[206,10]],
  tower: [[158,1],[201,2],[160,null,3],[166,null,4],[188,null,5],[160,3,null],[166,4,null],[155,5,null],[155,6],[143,7],[162,8],[211,9]],
  twins: [[150,1],[173,2],[236,3],[116,[4,15,36,84]],[141,5],[161,6],[163,7],[149,8],[231,9]],
  palace: [[158,1],[162,2,[3,0,0]],[231,4],[209,5],[197,6],[206,8],[209,9],[215,10],[260,11]],
  wukang: [[161,1],[189,2],[203,[3,0,69,118]],[180,null,4],[190,[5,0,0,85,134],5],[180,6],[142,7],[162,8],[189,[9,0,0,85,134],[9,0,11,82,131]],[239,10]],
  garden: [[167,1],[190,2],[153,null,3],[172,null,4],[198,null,5],[153,3,null],[172,4,null],[165,5,null],[155,6],[219,[7,30,41,126,175]],[140,8],[191,[9,0,0,71,120]],[219,10]],
  bund: [[164,1],[201,2,3],[151,4],[185,5],[141,6],[150,7],[149,8],[153,9],[161,10],[217,11]],
  square: [[171,1],[158,2],[213,[3,0,0,85,134]],[228,4],[113,[5,15,36,84]],[144,6],[157,7],[193,[8,0,0,71,120]],[170,9],[210,10]],
  kl: [[154,1],[205,2],[275,3,4],[258,[5,30,41,123,172],5],[205,6],[193,7],[229,8],[211,9],[267,10]],
  petronas: [[143,1],[162,2],[197,3],[180,null,[4,0,0,71,120]],[165,null,5],[189,null,6],[151,4,null],[165,5,null],[156,6,null],[196,7],[143,8],[164,9],[162,10],[214,11]],
  lagoon: [[169,1],[223,2,[3,0,0,85,134]],[217,[4,0,0,85,134],4],[182,5],[167,6],[191,7],[137,8],[150,9],[143,[10,0,0,38,87]],[213,[11,45,45]]],
  beach: [[152,1],[167,2],[229,3],[115,[4,15,36,84]],[144,5],[171,6],[203,7],[191,[8,0,0,71,120]],[172,9],[194,10],[223,11]],
  fireflies: [[166,[1,0,11,59,108]],[281,[2,30,41,136,185]],[270,3,4],[244,5],[201,6],[244,7],[219,8],[213,9],[247,[10,0,0,85,134]],[261,11]],
  tree: [[152,1],[300,[2,0,0,38,87],[3,90,101,186,235]],[189,[4,0,0,58,107],4],[194,[5,15,26,84,133],[5,15,26,74,123]],[157,6],[146,7],[166,8],[174,9],[127,10],[300,[11,45,66,161,210]],[228,12]],
  cable: [[167,1],[130,[2,0,0]],[190,[3,0,11,59,108]],[161,null,4],[172,null,[5,0,0,71,120]],[179,null,6],[161,4,null],[154,5,null],[146,6,null],[197,[7,15,15,47,96]],[235,[8,60,81,152,201]],[174,9],[194,[10,30,51,109,158]],[137,11],[195,12]],
  fireworks: [[172,1],[170,[2,0,69,118]],[144,3],[159,4],[203,5],[121,[6,30,41,89]],[235,7],[264,[8,30,51,122,171]],[224,9],[210,10],[201,11],[240,[12,0,0,71,120]],[262,13]],
};
function steer(world, player, target, time) {
  const input = blankInput();
  if (target === null) return input;
  const [id, delay, ...jumps] = Array.isArray(target) ? target : [target, 0, 0, 48, 97];
  if (time < delay) return input;
  const dx = surface(world.section.tiles[id], world.time).x - player.x;
  const tolerance = player.floor === id ? 3 : 5;
  input.left = dx < -tolerance;
  input.right = dx > tolerance;
  input.jump = jumps.includes(time);
  return input;
}

for (const stage of stages) {
  for (const [leg, section] of stage.sections.entries()) {
    test(stage.city + " · " + section.name + " 双人全收集", () => {
      assert.equal(section.heartCount, 3);
      assert.equal(section.tiles.filter(t=>t.prize==="stamp").length, 1);
      const w = newWorld(stage, leg);
      const effects = [];
      let cleared = false;
      for (const [duration, a, b=a] of routes[section.scene]) {
        for (let t=0; t<duration && !cleared; t++) {
          const inputs = [a,b].map((target,i)=>steer(w,w.players[i],target,t));
          cleared = step(w,inputs,tick,s=>effects.push(cueFor(s,count(w.hearts),false)));
        }
      }
      assert.ok(!effects.some(s=>["water","storm","bubble"].includes(s)), "No respawns");
      assert.deepEqual(effects.filter(s=>s.startsWith("heart")), ["heart","heart2","heart3"]);
      assert.equal(effects.filter(s=>s==="stamp").length,1);
      assert.equal(effects.filter(s=>s==="unlock").length,section.rule==="path"?0:1);
      for (const item of Object.keys(gear)) {
        assert.equal(effects.filter(s=>s===item).length,Number(!!(w.items & gear[item])));
      }
      assert.equal(w.stamps, 1<<leg);
      assert.equal(w.hearts, allHearts(section));
      assert.equal(w.lights, locked);
      assert.ok(w.players.every(p=>arrived(w,p)));
      assert.ok(cleared);
    });
  }
}

test("按住不连跳，空中只能再跳一次，捡到羽毛后可以三段跳", () => {
  for(const wing of [false, true]) {
    const w = newWorld(stages[0]);
    if(wing) w.items = gear.wing;
    const keys = idle(), effects = [];
    for(let t=0; t<103; t++){
      keys[0].jump = t!==37 && t!==76;
      step(w,keys,tick,s=>effects.push(s));
    }
    assert.equal(effects.filter(s=>s==="jump").length,1);
    assert.equal(effects.filter(s=>s==="double").length,1);
    assert.equal(effects.filter(s=>s==="triple").length,Number(wing));
  }
});

function place(w, side, tile) {
  const p = w.players[side];
  Object.assign(p, surface(tile,w.time), {floor:w.section.tiles.indexOf(tile),vx:0,vy:0});
}
test("钥匙要分头拿，单人不能包办", () => {
  const w = newWorld(stages[0],1);
  const blue=w.section.tiles.find(t=>t.prize==="blue"), pink=w.section.tiles.find(t=>t.prize==="pink");
  place(w,0,pink); place(w,1,blue);
  step(w,idle(),tick,noop);
  assert.equal(w.items,0);
  place(w,0,blue);
  step(w,idle(),tick,noop);
  assert.equal(w.items,gear.blue);
  assert.equal(w.lights,0);
  place(w,1,pink);
  step(w,idle(),tick,noop);
  assert.equal(w.lights,locked);
});
test("双人踏板必须分别站稳，松手清空蓄力，启动后保持开启", () => {
  for (const [stage,leg] of [[0,2],[1,0],[1,1]]) {
    const w=newWorld(stages[stage],leg), s=w.section;
    const first=s.tiles.find(t=>t.kind==="left" || t.kind==="couple");
    const second=s.tiles.find(t=>t.kind==="right" || t.kind==="couple");
    const wait=n=>{for(let i=0;i<n;i++)step(w,idle(),tick,noop)};
    place(w,0,first);wait(65);
    assert.equal(w.lights,s.rule==="relay"?1:0);
    place(w,1,second);wait(22);
    assert.ok(w.charge>0 && w.lights!==locked);
    place(w,0,s.tiles[0]);wait(32);
    assert.equal(w.charge,0);assert.equal(w.lights,0);
    place(w,0,first);wait(50);
    assert.equal(w.lights,locked);
    if (s.rule==="launch") assert.ok(w.players.every(p=>p.vy<0));
    place(w,0,s.tiles[0]);place(w,1,s.tiles[0]);wait(10);
    assert.equal(w.lights,locked);
  }
});
test("信封要等齐两人和三颗心，短暂路过无法触发", () => {
  const w=newWorld(stages[0]);
  const wait=n=>{
    let cleared=false;
    for(let i=0;i<n;i++) cleared=step(w,idle(),tick,noop);
    return cleared;
  };
  place(w,0,w.section.goal); place(w,1,w.section.goal);
  assert.equal(wait(70),false);
  w.hearts=allHearts(w.section);
  assert.ok(ready(w)); assert.equal(wait(24),false);
  place(w,0,w.section.tiles[0]); assert.equal(wait(70),false);
  place(w,0,w.section.goal); assert.equal(wait(30),false);
  assert.equal(wait(32),true);
});
test("护盾各救一次，落水回路灯，保留已收集的爱心和纪念物", () => {
  const w=newWorld(stages[0]);
  const lamp=w.section.tiles.find(t=>t.kind==="lamp");
  place(w,0,lamp);
  step(w,idle(),tick,noop);
  const safe=w.section.tiles.at(-2);
  place(w,0,safe);
  step(w,idle(),tick,noop);
  w.items|=gear.shield; w.hearts=5; w.stamps=1;
  const drop=()=>{
    Object.assign(w.players[0],{floor:-1,y:283,respawn:0});
    step(w,idle(),tick,noop);
  };
  drop();
  assert.equal(w.players[0].floor,w.section.tiles.indexOf(safe));
  assert.ok(!shielded(w,w.players[0]) && shielded(w,w.players[1]));
  drop();
  assert.equal(w.players[0].floor,w.section.tiles.indexOf(lamp));
  assert.equal(w.hearts,5);assert.equal(w.stamps,1);
});
test("闪光台定时消失，小船能带两人移动，按下可穿过",()=>{
  const pulse=stages[2].sections[0].tiles.find(t=>t.kind==="pulse");
  assert.ok(solid(pulse,0,0));assert.ok(!solid(pulse,1.5,0));
  const w = newWorld(stages[0]), tile=w.section.tiles.find(t=>t.kind==="buoy");
  place(w,0,tile);place(w,1,tile);
  for(let i=0;i<90;i++)step(w,idle(),tick,noop);
  assert.ok(w.players.every(p=>Math.abs(p.x-surface(tile,w.time).x)<.001));
  const inputs=idle(); inputs[1].down=true;
  step(w,inputs,tick,noop);
  assert.equal(w.players[1].floor,-1);
  assert.ok(w.players[0].floor>0);
});

test("联机合并同一批爱心和钥匙，每件只响一次，重新加入不补播",()=>{
  const w=newWorld(stages[0],1);
  const notes=[], play=(s,x)=>notes.push([cueFor(s,count(w.hearts),false),x]);
  const packet={leg:1,hearts:5,items:3,stamps:2};
  for (let i=0;i<3;i++) {
    syncLoot(w,packet,play);
    setLights(w,locked,play);
  }
  assert.deepEqual(notes.map(n=>n[0]),["heart","blue","pink","stamp","heart2","unlock"]);
  assert.equal(notes[0][1],w.section.tiles[1].x);
  assert.equal(notes.at(-1)[1],w.section.tiles.find(t=>t.kind==="gate").x);
  syncLoot(w,{...packet,hearts:7},play);
  assert.equal(notes.at(-1)[0],"heart3");
  const restored=newWorld(stages[0],1);
  syncLoot(restored,packet);
  setLights(restored,locked);
  syncLoot(restored,packet,play);
  setLights(restored,locked,play);
  assert.equal(notes.length,7);
  assert.equal(cueFor("win",3,false),"win");
  assert.equal(cueFor("win",3,true),"finale");
});

function runTicks(w,ticks,inputs=idle(),effects=[]) {
  for(let t=0;t<ticks;t++)step(w,inputs,tick,s=>effects.push(s));
  return effects;
}

function palaceBridge() {
  const w=newWorld(stages[1],2);
  const bridge=w.section.tiles.find(t=>t.kind==="gate");
  const lamp=w.section.tiles.find(t=>t.kind==="lamp");
  const high=w.section.tiles.findLast(t=>t.heart);
  w.items=gear.wing|gear.blue|gear.pink;
  w.lights=locked;
  w.hearts=w.section.tiles.find(t=>t.heart).heart;
  for(const side of [0,1])place(w,side,bridge);
  runTicks(w,1);
  const keys=idle(), effects=[];
  function walkAndJump(ticks,rightFor,a,b=a) {
    for(let t=0;t<ticks;t++){
      for(const [i,taps] of [a,b].entries()){
        keys[i].right=t<rightFor;
        keys[i].jump=taps.some(at=>t>=at && t<at+5);
      }
      runTicks(w,1,keys,effects);
    }
  }
  return {w,lamp,high,effects,walkAndJump};
}

test("花果园白宫 · 从桥中央向右跳，间隔 0.2 秒也能落上第三颗心的平台",()=>{
  const {w,high,effects,walkAndJump}=palaceBridge();
  walkAndJump(220,106,[0,24,48]);
  assert.ok(w.players.every(p=>w.section.tiles[p.floor]===high));
  assert.ok(ready(w));
  assert.equal(effects.filter(s=>s==="triple").length,2);
  assert.ok(!effects.includes("water"));
});

test("花果园白宫 · 走到灯下，抢跳能原地重试，两人按不同节奏也能上台",()=>{
  for(const gap of [18,24,48,66]){
    const {w,lamp,high,effects,walkAndJump}=palaceBridge();
    walkAndJump(121,97,[]);
    for(const p of w.players){
      assert.equal(w.section.tiles[p.lamp],lamp);
      assert.ok(Math.abs(p.x-high.x)<5);
    }
    walkAndJump(170,0,[0,11,22]);
    assert.ok(w.players.every(p=>w.section.tiles[p.floor]===lamp));
    assert.ok(!ready(w));
    walkAndJump(270,0,[0,gap,2*gap],[29,69,109]);
    assert.ok(w.players.every(p=>w.section.tiles[p.floor]===high || p.onHead!==null));
    assert.ok(ready(w));
    assert.equal(effects.filter(s=>s==="heart").length,1);
    assert.ok(!effects.some(s=>s==="water" || s==="storm"));
  }
});

test("花果园白宫 · 灯台落水后各自从灯下复活，保留羽毛、钥匙和爱心",()=>{
  const {w,lamp,walkAndJump}=palaceBridge();
  walkAndJump(121,97,[]);
  const keys=idle(), hearts=w.hearts;
  keys[0].down=keys[1].down=true;
  runTicks(w,1,keys);
  assert.equal(runTicks(w,110).filter(s=>s==="water").length,2);
  assert.ok(w.players.every(p=>w.section.tiles[p.floor]===lamp && !p.respawn));
  assert.equal(w.items,gear.wing|gear.blue|gear.pink);
  assert.equal(w.hearts,hearts);
  assert.equal(w.lights,locked);
});

test("边缘完全重合、从侧面穿过都不会推走同伴",()=>{
  const w=newWorld(stages[0]), [a,b]=w.players;
  b.x=103;
  const inputs=idle();
  inputs[0].right=true;
  runTicks(w,74,inputs);
  assert.ok(a.x>b.x+4);
  assert.equal(b.x,103);
  assert.equal(b.floor,0);
  assert.equal(b.ouch,0);
  place(w,0,w.section.tiles[0]);
  a.x=b.x;
  const effects=runTicks(w,100);
  assert.deepEqual(effects,[]);
  assert.ok(w.players.every(p=>p.floor===0&&p.x===103&&p.onHead===null));
});

function stack(w,top) {
  const p=w.players[top], base=w.players[1-top];
  p.x=base.x;
  const keys=idle();
  keys[top].jump=true;
  const effects=runTicks(w,1,keys);
  runTicks(w,70,idle(),effects);
  assert.equal(p.onHead,null,"上升及刚开始下降时不判定");
  runTicks(w,36,idle(),effects);
  assert.equal(p.onHead,0);
  assert.equal(base.y-p.y,headHeight);
  assert.ok(base.ouch>0);
  return effects;
}

test("互踩只在落下瞬间触发对应角色的喊声，能跟着走、下到同一处、再借力跳",()=>{
  for(const top of [0,1]){
    const w=newWorld(stages[0]), p=w.players[top], base=w.players[1-top];
    base.x=49;
    const effects=stack(w,top);
    runTicks(w,201,idle(),effects);
    assert.deepEqual(effects,["jump",top===0?"ouch2":"ouch1"]);
    assert.equal(base.ouch,0);
    const walk=idle(); walk[1-top].right=true;
    runTicks(w,25,walk);
    assert.ok(base.x>61);
    assert.equal(p.x,base.x);
    const down=idle(); down[top].down=true;
    runTicks(w,65,down);
    assert.equal(p.onHead,null);
    assert.equal(p.floor,base.floor);
    assert.equal(p.y,base.y);
    stack(w,top);
    const jump=idle(); jump[top].jump=true;
    assert.deepEqual(runTicks(w,1,jump),["jump"]);
    assert.equal(p.onHead,null);
    assert.equal(p.jumps,1);
    assert.ok(p.vy<0);
  }
});

test("移动的小船上能稳稳叠站，下方离开平台后解除支撑",()=>{
  for(const top of [0,1]){
    const w=newWorld(stages[0]), boat=w.section.tiles.find(t=>t.kind==="buoy");
    const p=w.players[top], base=w.players[1-top];
    const deck=w.section.tiles.indexOf(boat);
    place(w,0,boat);place(w,1,boat);
    runTicks(w,40);
    Object.assign(p,{floor:-1,y:base.y-headHeight-1,vy:220});
    assert.ok(runTicks(w,2).includes(top===0?"ouch2":"ouch1"));
    const dx=p.x-base.x;
    assert.ok(Math.abs(dx)<1);
    runTicks(w,164);
    assert.ok(Math.abs(p.x-base.x-dx)<1e-9);
    assert.equal(p.y,base.y-headHeight);
    assert.equal(base.floor,deck);
    const fall=idle();fall[1-top].down=true;
    runTicks(w,4,fall);
    assert.equal(p.onHead,null);
    assert.equal(p.floor,-1);
  }
});

test("一起跳和按住下落都不误踩，叠着到达信封也能过关",()=>{
  const w=newWorld(stages[0]);
  w.players[0].x=w.players[1].x;
  const keys=idle();
  keys[0].jump=true;keys[1].jump=true;
  assert.ok(!runTicks(w,180,keys).some(s=>s.startsWith("ouch")));
  keys[1].down=true;keys[1].jump=false;
  runTicks(w,1,keys);
  keys[1].jump=true;
  assert.ok(!runTicks(w,130,keys).some(s=>s.startsWith("ouch")));
  const end=w.section.goal;
  place(w,0,end);place(w,1,end);
  runTicks(w,1);
  stack(w,0);
  w.hearts=allHearts(w.section);
  runTicks(w,58);
  assert.ok(w.together>=.46);
});

test("冲刺按一下只触发一次，冷却后需要松开重按，不能穿过未开的双人门",()=>{
  const w=newWorld(stages[0],2,0,0,true);
  const p=w.players[0], initial=p.x;
  const inputs=idle(), sounds=[];
  const move=n=>{for(let i=0;i<n;i++)step(w,inputs,tick,c=>sounds.push(c))};
  inputs[0].dash=true;
  move(1);
  assert.ok(p.immune>p.dash && p.dash>0);
  move(230);
  assert.equal(p.dashReady,0);
  assert.ok(p.x-initial>=50 && p.x-initial<60);
  assert.equal(sounds.filter(s=>s==="dash").length,1);
  inputs[0].dash=false;move(1);
  inputs[0].dash=true;move(1);
  assert.equal(sounds.filter(s=>s==="dash").length,2);
  const gate=newWorld(stages[0],1);
  gate.players[0].x=gate.section.barrier-28;
  for(let i=0;i<18;i++)step(gate,inputs,tick,noop);
  assert.equal(gate.players[0].x,gate.section.barrier-10);
  assert.equal(gate.lights,0);
});

test("不同关卡清怪徽记凑满两枚才有双人入场盾，两个护盾各自消耗",()=>{
  for(const badges of [0,1,2,4,3,5,6,7]){
    const w=newWorld(stages[0],2,7,10,true,badges);
    const unlocked=count(badges)>=2;
    assert.deepEqual(w.players.map(p=>shielded(w,p)),[unlocked,unlocked]);
    w.players[1].shieldUsed=true;
    assert.deepEqual(w.players.map(p=>shielded(w,p)),[unlocked,false]);
  }
});
