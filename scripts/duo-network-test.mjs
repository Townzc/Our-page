// node --test scripts/duo-network-test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compileFunction } from "node:vm";
import test from "node:test";
import ts from "typescript";

// Run the real TS modules, including room.ts. Each browser gets its own module
// instances. Only the clock, room configuration and transport are simulated.
const compiled = new Map();
function browser(env={}) {
  const modules = new Map();
  function load(name) {
    if (modules.has(name)) return modules.get(name);
    if (!compiled.has(name)) {
      const file = new URL("../components/duo/" + name + ".ts", import.meta.url);
      const {outputText} = ts.transpileModule(readFileSync(file, "utf8"), {
        compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
      });
      compiled.set(name, compileFunction(outputText, ["exports", "require", "window", "performance", "WebSocket", "fetch"], {filename:file.pathname}));
    }
    const exports = {};
    modules.set(name, exports);
    compiled.get(name)(exports, load, env.window, env.performance, env.WebSocket, env.fetch);
    return exports;
  }
  return load("./match").Match;
}

async function pair(t, level=0, leg=2, mode="practice", badges=0) {
  const sockets = [], queue = [], effects = [[],[]];
  let frame=0;
  const net = { drop:()=>false, delay:1, last:[], maxBytes:0 };
  const clients = [0,1].map(side=>{
    class Socket {
      static OPEN=1;
      readyState=1;
      bufferedAmount=0;
      constructor() {
        sockets[side]=this;
        queueMicrotask(()=>this.onopen());
      }
      close() { this.readyState=3; }
      send(data) {
        const {topic,event,ref,payload}=JSON.parse(data);
        if (event==="phx_join" || event==="heartbeat") {
          queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({topic,ref,event:"phx_reply",payload:{status:"ok"}})}));
          return;
        }
        assert.equal(event,"broadcast");
        net.maxBytes=Math.max(net.maxBytes,Buffer.byteLength(data));
        const p=payload.payload;
        assert.equal(p.side,side);
        net.last[side]=data;
        if (!net.drop(p)) queue.push({side,data,at:frame+net.delay});
      }
    }
    const Match=browser({
      window:globalThis, performance:{now:()=>frame*1000/120}, WebSocket:Socket,
      fetch:async()=>net.denied ? {status:401} :
        {ok:true,json:async()=>({url:"ws://offline.invalid",topic:"realtime:duo-"+"x".repeat(64)})},
    });
    return new Match(side,(kind,x,y,value)=>effects[side].push({kind,value}));
  });
  const [host,guest]=clients;
  t.after(()=>clients.forEach(m=>m.leave()));
  function tick(n=1) {
    for(let i=0;i<n;i++) {
      frame++;
      for(const packet of queue.splice(0)) {
        if (packet.at>frame) queue.push(packet);
        else sockets[1-packet.side].onmessage?.({data:packet.data});
      }
      for(const m of clients) m.update(1/120);
    }
  }
  const replay=(side,data)=>queue.push({side,data});
  const count=(side,kind,value)=>effects[side].filter(e=>e.kind===kind && (value===undefined || e.value===value)).length;
  host.choose(level,leg,0,0,mode,badges);
  clients.forEach(m=>m.start(true));
  await new Promise(resolve=>setImmediate(resolve));
  tick(4);
  assert.deepEqual(clients.map(m=>m.phase),["play","play"]);
  if (host.fight.boss && mode!=="rush") host.fight.boss.wait=60; // isolate the incoming pattern under test
  return {host,guest,clients,net,tick,replay,count,sockets};
}

test("花果园白宫 · 联机共享羽毛和钥匙，桥头落脚点与高台同步",async t=>{
  const {clients,net,tick,count}=await pair(t,1,2,"route");
  net.delay=10;
  clients.forEach((m,i)=>m.fire(i,true));
  // Drive each client independently, with the room relaying the actual pickups.
  function move(ticks,a,b=a) {
    for(let n=0;n<ticks;n++){
      clients.forEach((m,i)=>{
        const [target,...jumps]=i ? b : a;
        const {players,section}=m.world;
        const dx=section.tiles[target].x-players[i].x;
        const input=m.inputs[i];
        input.left=dx < -4;
        input.right=dx > 4;
        input.jump=jumps.includes(n);
      });
      tick();
    }
  }
  move(165,[1,0,48]);
  move(196,[2,0,48,97],[3,0]);
  move(231,[4,0,48,97]);
  move(209,[5,0,48,97]);
  move(145,[7]);
  for(const {world:w} of clients){
    assert.equal(w.lights,3);
    assert.equal(w.hearts,3);
    assert.ok(w.players.every(p=>p.lamp===7 && p.floor===7));
  }
  move(235,[6,0,24,48],[6,12,48,84]);
  clients.forEach(({world:w},i)=>{
    assert.ok(w.players.every(p=>p.floor===6 || p.onHead!==null));
    assert.equal(w.hearts,7);
    assert.equal(count(i,"heart"),3);
    assert.equal(count(i,"wing"),1);
    assert.equal(count(i,"water"),0);
  });
});

// Seed one incoming projectile and let fightStep resolve collision and damage.
function hit(host,id) {
  const p=host.world.players[id];
  host.fight.shots.push({side:2,x:p.x,y:p.y-15,vx:0,vy:0,life:.2,wave:false});
}

test("短按、掉包、乱序和重复帧只产生一次攻击",async t=>{
  const {host,guest,net,tick,count,replay}=await pair(t);
  let lost=0;
  net.drop=p=>p.side===1 && ++lost<=2;
  host.fire(0,true); host.fire(0,false);
  guest.fire(1,true);
  const down=net.last[1], oldFight=net.last[0];
  guest.fire(1,false);
  tick(30);
  replay(1,down); replay(0,oldFight); replay(0,net.last[0]);
  tick(55);
  for(const screen of [0,1]) for(const id of [0,1]) assert.equal(count(screen,"cast",id),1);
  assert.deepEqual(guest.fight.shots.map(s=>s.side),[0,1]);
  guest.fire(1,true);
  tick(3);
  net.drop=p=>p.side===1;
  guest.fire(1,false);
  tick(64);
  assert.equal(count(0,"cast",1),2,"lost key-up cannot leave auto-fire on");
});

test("闪避同步无敌和冷却，重复快照不重播音效",async t=>{
  const {host,clients,net,replay,tick,count}=await pair(t);
  host.fight.syncCooldown=4; // isolate dash protection from the stronger team skill
  for (const m of clients) m.inputs[m.side].dash=true;
  tick(3);
  for(const m of clients) {
    const other=m.world.players[1-m.side];
    assert.ok(other.immune>0 && other.dash>0 && other.dashReady>1);
    replay(m.side,net.last[m.side]);
    hit(host,m.side);
    m.inputs[m.side].dash=false;
  }
  tick(40);
  for(const m of clients) {
    assert.deepEqual(m.fight.fighters.map(f=>f.hp),[4,4]);
    assert.equal(count(m.side,"dash"),2);
    m.inputs[m.side].dash=true;
    hit(host,m.side);
  }
  tick(15);
  for(const m of clients) {
    assert.deepEqual(m.fight.fighters.map(f=>f.hp),[3,3]);
    assert.equal(count(m.side,"hurt"),2);
    assert.equal(count(m.side,"dash"),2);
  }
});

test("2P 请求暂停时丢失命令和确认，断线重连后仍保持暂停",async t=>{
  const {host,guest,clients,net,tick}=await pair(t);
  let command=0,ack=0;
  net.drop=p=>p.command==="pause" ? ++command<=2 : p.state==="paused" && ++ack===1;
  guest.act("pause");
  tick(100);
  for (const m of clients) assert.equal(m.phase,"paused");
  const time=host.world.time;
  net.drop=()=>true;
  tick(540);
  for (const m of clients) assert.equal(m.phase,"waiting");
  net.drop=()=>false;
  tick(80);
  for (const m of clients) {
    assert.equal(m.phase,"paused");
    assert.equal(m.world.time,time);
  }
  guest.act("resume");
  tick(12);
  for (const m of clients) assert.equal(m.phase,"play");
});

test("救援、双双倒地、2P 重试和旧局消息隔离",async t=>{
  const {host,guest,clients,net,tick,count,replay}=await pair(t);
  host.fight.fighters[0].hp=1;
  hit(host,0);
  tick(12);
  assert.equal(guest.fight.fighters[0].hp,0);
  guest.inputs[1].left=true;
  tick(19);
  guest.inputs[1].left=false;
  tick(110);
  for (const m of clients) {
    assert.equal(m.fight.fighters[0].hp,2);
    assert.equal(count(m.side,"revive",0),1);
    Object.assign(host.fight.fighters[m.side],{hp:1,grace:0});
    hit(host,m.side);
  }
  tick(16);
  for (const m of clients) assert.equal(m.phase,"lost");
  const loss=net.last[0];
  guest.act("restart");
  tick(6);
  replay(0,loss);
  tick(6);
  for (const m of clients) {
    assert.equal(m.phase,"play");
    assert.equal(m.fight.mode,"practice");
    assert.deepEqual(m.fight.fighters.map(f=>f.hp),[4,4]);
    assert.equal(count(m.side,"defeat"),1);
  }
});

test("2P 路线倒地后断线，重连回灯点且无敌时间正常结束",async t=>{
  const {host,guest,clients,net,tick}=await pair(t,0,0,"route");
  const p=guest.world.players[1],tiles=guest.world.section.tiles;
  const lamp=tiles.findIndex(t=>t.kind==="lamp");
  Object.assign(p,{x:tiles[3].x,y:tiles[3].y,lamp,floor:3});
  host.fight.foes[0].hp=0;
  tick(26);
  net.drop=()=>true;
  host.fight.fighters[1].hp=1;
  hit(host,1);
  tick(520);
  assert.equal(host.phase,"waiting");
  net.drop=()=>false;
  tick(80);
  for(const m of clients) {
    assert.equal(m.phase,"play");
    assert.equal(m.world.players[1].floor,lamp);
    assert.ok(m.world.players[1].immune>0);
  }
  tick(300);
  assert.equal(host.world.players[1].immune,0);
  hit(host,1);
  tick(30);
  for(const m of clients) assert.equal(m.fight.fighters[1].hp,3);
});

function clearFoes(host) {
  // Hit the last surviving critter using a 2P projectile.
  const [last,...others]=host.fight.foes;
  for(const e of others) e.hp=0;
  last.hp=1;
  host.fight.shots.push({side:1,x:last.x,y:last.y,vx:0,vy:0,life:.2,wave:false});
}

function meetAtExit(clients) {
  for(const {side,world:w} of clients) {
    w.hearts=(1<<w.section.heartCount)-1;
    w.lights=3;
    const {x,y}=w.section.goal;
    Object.assign(w.players[side],{x:x+(side?15:-15),y,floor:w.section.tiles.length-1});
  }
}

test("清怪奖励跨站同步，进入首领战后每人有一面护盾，重连不补盾",async t=>{
  const {host,guest,clients,net,tick,count}=await pair(t,0,1,"route");
  clearFoes(host);
  tick(20);
  for (const m of clients) assert.equal(m.world.badges,2);
  guest.act("restart");
  tick(8);
  for (const m of clients) assert.equal(m.world.badges,0);
  clearFoes(host);
  meetAtExit(clients);
  tick(110);
  for (const m of clients) {
    assert.equal(m.world.leg,2);
    assert.equal(m.world.badges,2);
    assert.equal(m.fight.mode,"route");
  }
  clearFoes(host);
  meetAtExit(clients);
  let lost=false;
  net.drop=p=>p.mode==="boss" && !lost && (lost=true);
  tick(112);
  for (const m of clients) {
    assert.equal(m.fight.mode,"boss");
    assert.equal(m.world.badges,6);
    assert.deepEqual(m.fight.fighters.map(f=>f.shield),[true,true]);
  }
  assert.equal(count(1,"appear"),1);
  host.fight.boss.wait=60;
  net.drop=()=>true;
  hit(host,1);
  tick(520);
  net.drop=()=>false;
  tick(86);
  for (const m of clients) {
    assert.equal(m.world.players[1].shieldUsed,true);
    assert.equal(m.fight.fighters[1].hp,4);
    assert.deepEqual(m.fight.fighters.map(f=>f.shield),[true,false]);
  }
  assert.equal(count(1,"deflect"),0,"a reconnect must not replay an old impact");
  hit(host,1);
  tick(15);
  assert.equal(guest.fight.fighters[1].hp,3);
  guest.act("restart");
  tick(15);
  for (const m of clients) {
    assert.equal(m.world.badges,6);
    assert.deepEqual(m.fight.fighters.map(f=>f.shield),[true,true]);
  }
});

test("双端同步破盾、首领胜利及下一章，试炼不继承通关奖励",async t=>{
  const {host,guest,clients,net,tick,count,replay}=await pair(t,0,2,"boss",3);
  for(const m of clients) m.fire(m.side,true);
  tick(220);
  for(const m of clients) {
    m.fire(m.side,false);
    assert.deepEqual(m.fight.boss.shell,[0,0]);
    assert.equal(count(m.side,"shatter"),1);
  }
  const before=net.last[0];
  const boss=host.fight.boss;
  Object.assign(boss,{hp:1,phase:2});
  host.fight.shots.push({side:1,x:boss.x,y:boss.y,vx:0,vy:0,life:.2,wave:false});
  tick(155);
  replay(0,before);
  tick(3);
  for (const m of clients) {
    assert.equal(m.phase,"won");
    assert.equal(count(m.side,"bossClear"),1);
    assert.equal(count(m.side,"win"),1);
  }
  guest.act("next");
  tick(6);
  for (const m of clients) {
    assert.equal(m.world.level,1);
    assert.equal(m.fight.mode,"route");
    assert.equal(m.world.badges,0);
  }
  host.choose(3,2,0,0,"practice",7);
  tick(30);
  for (const m of clients) {
    assert.equal(m.fight.mode,"practice");
    assert.equal(m.world.badges,0);
    assert.equal(m.world.items,0);
  }
});

test("满载弹幕和事件的完整 WebSocket 帧仍能同步",async t=>{
  const {host,guest,tick,net}=await pair(t,5);
  const f=host.fight;
  f.events=Array.from({length:12},()=>({id:++f.seq,kind:"strike",x:380,y:127,value:1}));
  f.shots=Array.from({length:60},(_,i)=>({
    side:2,x:212.5777+i,y:58.8888888,vx:Math.cos(i)*112,vy:Math.sin(i)*112,life:4.9,wave:false,
  }));
  tick(12);
  t.diagnostic("largest frame: "+net.maxBytes+" bytes");
  assert.equal(guest.fight.shots.length,60);
  assert.ok(net.maxBytes<8192);
});

test("2P 暂停请求在 WebSocket 断开后重发，主机不会多次执行",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const {host,guest,net,tick,sockets}=await pair(t);
  sockets[1].bufferedAmount=8192;
  guest.act("pause");
  assert.equal(JSON.parse(net.last[1]).payload.payload.command,undefined);
  sockets[1].onclose();
  assert.equal(guest.phase,"connecting");
  t.mock.timers.tick(1000);
  await new Promise(resolve=>setImmediate(resolve));
  tick(20);
  assert.equal(guest.phase,"paused");
  assert.equal(host.phase,"paused");
  host.act("resume");
  tick(90);
  assert.equal(guest.phase,"play");
});

for (const first of [0,1]) for (const gap of [42,48,51,60]) {
  const together=gap<=48;
  test(`往返 450ms，${first+1}P 先冲刺 ${gap/120}s，${together?"同心闪仅触发一次":"不会误触同心闪"}`,async t=>{
    const {host,guest,clients,net,tick,count,replay}=await pair(t);
    net.delay=27;
    tick(120);
    let lostDash=false, lostEffect=false;
    net.drop=p=>{
      if(p.side===1 && p.dashes && !lostDash) return lostDash=true;
      if(p.fight?.syncCooldown && !lostEffect) return lostEffect=true;
      return false;
    };
    host.fight.shots.push({side:2,x:278,y:32,vx:0,vy:0,life:5,wave:false});
    clients[first].inputs[first].dash=true;
    tick(gap);
    clients[first].inputs[first].dash=false;
    clients[1-first].inputs[1-first].dash=true;
    tick(55);
    const oldFrame=net.last[0];
    tick(40);
    clients[1-first].inputs[1-first].dash=false;
    replay(0,oldFrame);
    tick(2);
    for(const m of clients) {
      assert.equal(count(m.side,"syncDash"),Number(together));
      assert.deepEqual(m.fight.boss.shell,together?[1,1]:[2,2]);
      assert.equal(m.fight.shots.length,together?0:1);
      assert.equal(m.fight.syncCooldown>0,together);
    }
    assert.ok(Math.abs(guest.fight.syncCooldown-host.fight.syncCooldown)<.04,
      "cooldowns "+guest.fight.syncCooldown+" vs "+host.fight.syncCooldown);
    if(together) {
      tick(120);
      for(const m of clients) m.inputs[m.side].dash=true;
      tick(90);
      for(const m of clients) assert.equal(count(m.side,"syncDash"),1,"cooldown applied on both screens");
    }
  });
}

// Each runner reacts only to warnings and projectiles on their own screen.
// No edits to HP, cooldowns, bosses or positions in the full six-fight runs.
function evade(m,id) {
  const p=m.world.players[id], b=m.fight.boss;
  const keys={left:false,right:false,jump:false,down:false};
  if(b.warning>0) {
    if(b.attack==="rain" || b.attack==="seeds") {
      const radius=b.attack==="rain"?25:20;
      const safe=x=>x>12 && x<370 && b.marks.every(mark=>Math.abs(x-mark)>=radius);
      for(let d=1;!safe(p.x) && d<100;d++) {
        if(safe(p.x+d)){ keys.right=true; break }
        if(safe(p.x-d)){ keys.left=true; break }
      }
    }
    if(b.attack==="tide" && b.warning<.75) {
      keys.jump=true;
      keys.right=p.x<58;
      keys.left=p.x>130 && p.x<181;
    }
    if(b.attack==="clock" && b.warning<.29 && b.marks.some(y=>Math.abs(y-p.y+16)<23)) keys.jump=true;
  }
  if(b.attack==="swoop" && b.active>.1 && b.active<(p.x>148?1.09:1.03) && Math.abs(b.marks[0]-p.y+16)<35) keys.jump=true;
  if(p.y>194 && m.fight.shots.some(s=>s.wave && s.x>p.x && s.x<p.x+62)) keys.jump=true;
  return keys;
}

for (const online of [false,true]) test((online?"联机":"同屏")+"首领连战六场，仅通过按键完成并开启新一轮",async t=>{
  let host,guest,tick;
  if(online) ({host,guest,tick}=await pair(t,0,2,"rush"));
  else {
    const Match=browser();
    host=guest=new Match(0,()=>{});
    host.choose(0,2,0,0,"rush");
    host.start(false);
    tick=(n=1)=>{ for(let i=0;i<n;i++) host.update(1/120) };
  }
  let elapsed=0, lives=[4,4];
  for(let level=0;level<6;level++) {
    for(const m of [host,guest]) {
      assert.equal(m.fight.mode,"rush");
      assert.equal(m.world.level,level);
      assert.equal(m.world.elapsed,elapsed);
      assert.equal(m.world.items,0);
      assert.equal(m.fight.syncCooldown,0);
      assert.deepEqual(m.fight.stats,{hits:0,duets:0,parries:0,saves:0});
      assert.deepEqual(m.fight.fighters.map(f=>f.hp),lives);
    }
    host.fire(0,true); guest.fire(1,true);
    for(let i=0;i<120*55 && (host.phase==="play" || guest.phase==="play");i++) {
      host.inputs[0]=evade(host,0);
      guest.inputs[1]=evade(guest,1);
      tick();
    }
    assert.equal(host.phase,"won","fight "+(level+1));
    assert.equal(guest.phase,"won");
    assert.equal(guest.world.time,host.world.time);
    assert.deepEqual(guest.fight.fighters,host.fight.fighters);
    assert.deepEqual(guest.fight.stats,host.fight.stats);
    elapsed+=host.world.time;
    lives=host.fight.fighters.map(f=>Math.min(4,f.hp+1));
    guest.act("next");
    tick(5);
  }
  for(const m of [host,guest]) {
    assert.equal(m.world.level,0);
    assert.equal(m.fight.mode,"rush");
    assert.equal(m.world.elapsed,0);
    assert.deepEqual(m.fight.fighters.map(f=>f.hp),[4,4]);
  }
});

test("首领连战换场掉包与重连只结算一次，只有全灭才允许重开",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const {host,guest,clients,tick,net,replay,sockets}=await pair(t,0,2,"rush");
  // Prepare the final exchange with 1P down and 2P wounded.
  const f=host.fight;
  f.fighters[0].hp=1;
  f.fighters[1].hp=2;
  f.syncCooldown=5;
  hit(host,0);
  tick(12);
  Object.assign(f.boss,{shell:[0,0],hp:1,phase:2});
  guest.fire(1,true);
  tick(285);
  assert.equal(host.phase,"won");
  assert.deepEqual(guest.fight.fighters.map(p=>p.hp),[0,2]);
  const elapsed=host.world.time;
  for(const m of clients) m.act("restart");
  tick(6);
  for(const m of clients) assert.equal(m.phase,"won");

  let lost=0;
  net.drop=p=>p.side===0 && p.level===1 && ++lost<=2;
  guest.act("next");
  const request=net.last[1];
  tick(2);
  assert.equal(host.world.level,1);
  assert.equal(guest.world.level,0);
  replay(1,request);
  tick(25);
  const settled=()=>{
    for(const m of clients) {
      assert.equal(m.world.level,1);
      assert.equal(m.world.elapsed,elapsed);
      assert.deepEqual(m.fight.fighters.map(p=>p.hp),[1,3]);
      assert.ok(m.fight.fighters.every(p=>!p.shield && !p.cooldown && !p.rescue));
      assert.equal(m.fight.syncCooldown,0);
      assert.equal(m.fight.shots.length,0);
      assert.equal(m.fight.stats.hits,0);
    }
  };
  settled();
  for(const m of clients) m.act("restart");
  guest.act("pause");
  tick(6);
  for(const m of clients) m.act("restart");
  tick(12);
  settled();
  const pausedTime=host.world.time;

  // Manual retry after room admission temporarily fails must retain the run.
  net.denied=true;
  sockets[0].onclose();
  t.mock.timers.tick(1000);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(host.phase,"failed");
  net.denied=false;
  host.start(true);
  await new Promise(resolve=>setImmediate(resolve));
  tick(86);
  settled();
  for(const m of clients) {
    assert.equal(m.phase,"paused");
    assert.equal(m.world.time,pausedTime);
  }
  guest.act("resume");
  tick(12);
  host.fight.fighters[1].hp=1;
  hit(host,0); hit(host,1);
  tick(15);
  for(const m of clients) assert.equal(m.phase,"lost");
  guest.act("restart");
  tick(12);
  for(const m of clients) {
    assert.equal(m.phase,"play");
    assert.equal(m.fight.mode,"rush");
    assert.equal(m.world.level,0);
    assert.equal(m.world.elapsed,0);
    assert.deepEqual(m.fight.fighters.map(p=>p.hp),[4,4]);
  }
});
