// node --experimental-strip-types --test scripts/duo-records-test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { newWorld } from "../components/duo/game.ts";
import { newBattle } from "../components/duo/battle.ts";
import { stages } from "../components/duo/routes.ts";
import { medals, saveTrial, saveRush, readTrials, readRush } from "../components/duo/trials.ts";

const total=stages.length;
function fakeStore(t) {
  const storage=new Map();
  const desc=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
    getItem(k){ return storage.get(k)??null },
    setItem(k,v){ storage.set(k,v) },
  }});
  t.after(()=>{
    if(desc)Object.defineProperty(globalThis,"localStorage",desc);
    else delete globalThis.localStorage;
  });
  return storage;
}
const encounter=mode=>newBattle(newWorld(stages[2],2,0,0,true),mode);

test("试炼按场记录最快时间，合击和无伤星星可分两次得到",t=>{
  const data=fakeStore(t),b=encounter("practice");
  const empty=readTrials();
  assert.equal(saveTrial(empty,2,b,20),empty);
  b.boss.hp=0;
  b.stats.hits=1;b.stats.duets=5;
  const first=saveTrial(empty,2,b,20);
  assert.equal(medals(first[2]),2);
  b.stats.hits=0;b.stats.duets=4;
  const next=saveTrial(first,2,b,25);
  assert.equal(medals(next[2]),3);
  assert.deepEqual(readTrials()[2],{best:20,duet:true,perfect:true});
  assert.equal(data.size,1);
  assert.deepEqual(readRush(total),{streak:0,best:0});
});

test("只有连战第六场的胜利可获得金卡，重开和较慢的通关不清除纪录",t=>{
  fakeStore(t);
  const b=encounter("rush"), initial=readRush(total);
  assert.equal(saveRush(initial,b,total,total,114),initial);
  b.boss.hp=0;
  assert.equal(saveTrial(null,2,b,20),null);
  const some=saveRush(initial,b,4,total,77);
  assert.deepEqual(readRush(total),{streak:4,best:0});
  const all=saveRush(some,b,total,total,114);
  assert.deepEqual(all,{streak:total,best:114});
  assert.equal(saveRush(all,b,1,total,16),all);
  assert.equal(saveRush(all,b,total,total,127),all);
  assert.equal(saveRush(all,b,total,total,NaN),all);
  saveRush(all,b,total,total,105);
  assert.deepEqual(readRush(total),{streak:total,best:105});
  assert.deepEqual(readTrials(),{});
});

test("存档破损或浏览器禁止存储时依旧能在本次游戏收集奖励",t=>{
  const data=fakeStore(t);
  const b=encounter("rush");
  b.boss.hp=0;
  saveRush(readRush(total),b,total,total,121);
  for(const k of data.keys())data.set(k,"{");
  const empty=readRush(total);
  assert.deepEqual(empty,{streak:0,best:0});
  Object.defineProperty(globalThis,"localStorage",{configurable:true,get(){throw Error("blocked")}});
  assert.deepEqual(saveRush(empty,b,total,total,119),{streak:total,best:119});
  assert.deepEqual(readTrials(),{});
  b.mode="practice";
  assert.equal(medals(saveTrial({},2,b,22)[2]),2);
});
