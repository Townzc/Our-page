// node --experimental-strip-types --test scripts/duo-test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import {
  allHearts, arrived, blankInput, gear, locked, newWorld, ready, shielded, solid, step, surface,
} from "../components/duo/game.ts";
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
  palace: [[158,1],[162,2,[3,0,0]],[231,4],[209,5],[197,6],[206,7],[209,8],[215,9],[260,10]],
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
          cleared = step(w,inputs,tick,s=>effects.push(s));
        }
      }
      assert.ok(!effects.some(s=>["water","storm","bubble"].includes(s)), "No respawns");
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
    assert.equal(effects.filter(s=>s==="double").length,wing?2:1);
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
