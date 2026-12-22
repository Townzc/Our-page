"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Crown, Flag, Gamepad2, Keyboard,
  Images, Lightbulb, LockKeyhole, Maximize, Minimize, Music2, Pause, Play, RotateCcw, Timer,
  Trophy, Volume2, VolumeX, Wifi, X,
} from "lucide-react";
import type { Member } from "../../lib/local";
import { Match, type Phase } from "./match";
import { count, gear, type Side, type Sound } from "./game";
import { stages } from "./routes";
import { battleHint, battleTip, detail, digits, emptyBook, equipment, objective, palaceClimb, readBook, record, timer } from "./guide";
import { Chimes, cueFor } from "./sound";
import { Soundtrack } from "./music";
import { combatFX, paint, type Spark } from "./paint";
import { combatCues, leaders, type CombatCue, type Mode } from "./battle";
import { BossHud, BossPortrait, Combo, Life, Recap, Stars, readFight } from "./BattleHud";
import { readRush, readTrials, saveRush, saveTrial, seconds, type Trials } from "./trials";
import { restMessage, RushBest, RushLine } from "./Rush";
import { Postcards } from "./Postcards";
import { token } from "./goods";
import "./duo.css";

const controls = [
  ["KeyA", "KeyD", "KeyW", "KeyS","KeyG"], ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown","Period"],
];
const actions = ["left","right","jump","down","dash"] as const;
const attacks=["KeyF","Slash","KeyL","Numpad0"];
const muteKey = "atlas-duo-muted";
const scoreKey = "atlas-duo-score-off";
type View = {
  phase: Phase; level: number; leg: number; hearts: number; online: boolean; stamps: number;
  guidance: string; tip: string; tools: string; time: string; notice: string;
  fight:ReturnType<typeof readFight>;
};
const initial: View = {
  phase:"menu", level:0, leg:0, hearts:0, online:false, stamps:0,
  guidance:"",tip:"",tools:"",time:"00:00",notice:"",
  fight:{mode:"route",lives:[4,4],foes:0,hp:0,phase:1,shell:[0,0],bond:0,danger:false,
    dash:[100,100],shields:[false,false],badges:0,sync:0,hits:0,duets:0,parries:0,saves:0},
};

function Guide({ id, online }: { id: Side; online: boolean }) {
  const keys = id ? ["←", "→", "↑"] : ["A", "D", "W"];
  return (
    <div className={"duo-guide duo-p" + id}>
      <b>{id+1}P{online ? " · 你" : ""}</b>
      <kbd>{keys[0]}</kbd><kbd>{keys[1]}</kbd>移动<kbd>{keys[2]}</kbd>跳跃
      <kbd>{id?"/":"F"}</kbd>长按攻击
      <kbd>{id?".":"G"}</kbd>冲刺
    </div>
  );
}
function Charm({level}:{level:number}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const ctx=canvas.current?.getContext("2d");
    if(!ctx)return;
    ctx.clearRect(0,0,18,16);
    token(ctx,level,9,8);
  },[level]);
  return <canvas ref={canvas} width="18" height="16" className="duo-charm" aria-hidden="true"/>;
}

export default function Duo({ member, onClose }: { member: Member; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const game = useRef<Match | null>(null);
  const sound = useRef<Chimes | null>(null);
  const [muted, setMuted] = useState(false);
  const mute = useRef(false);
  const [quiet,setQuiet]=useState(false);
  const musicOff=useRef(false);
  const [view, setView] = useState(initial);
  const [book, setBook] = useState(emptyBook);
  const [trials,setTrials]=useState<Trials>({});
  const [rushRecord,setRushRecord]=useState({streak:0,best:0});
  const [cards,setCards]=useState(false);
  const [full,setFull] = useState(false);
  const [fullscreenEnabled,setFullscreenEnabled]=useState(false);
  const side = member === "a" ? 0 : 1;
  const { level, leg, phase, online } = view;
  const {fight}=view, {mode}=fight;
  const arena=mode!=="route", practice=mode==="practice", lost=phase==="lost";
  const rush=mode==="rush";
  const stage = stages[level], section=arena?stage.arena:stage.sections[leg], progress=book.chapters[level];
  const boss=leaders[level];
  const playing = phase==="play", paused=phase==="paused";
  const menu=phase==="menu", won=phase==="won", last=level===stages.length-1;
  const completed = book.chapters.filter(ch=>ch.best).length;
  const unlocked=stages.map(s=>s.id).filter(i=>book.chapters[i].best || trials[i]);
  if(rushRecord.best)unlocked.push(stages.length);
  const golden=rush && won && last;
  const keepsakes = book.chapters.reduce((sum,ch)=>sum+count(ch.stamps),0);
  const totalStops = stages.reduce((sum,ch)=>sum+ch.sections.length,0);
  const waiting = phase==="waiting" || phase==="connecting" || phase==="failed";

  function unlock() { if (!mute.current) sound.current?.unlock() }
  function begin(linked:boolean) {
    unlock();
    game.current?.start(linked);
    canvas.current?.focus({preventScroll:true});
  }
  function toggleSound() {
    mute.current=!mute.current;
    setMuted(mute.current);
    try { localStorage.setItem(muteKey, String(mute.current)); } catch { /* Optional. */ }
    if (mute.current) sound.current?.silence();
    else {
      unlock();
      sound.current?.play("heart");
    }
  }
  function toggleMusic() {
    musicOff.current=!musicOff.current;
    setQuiet(musicOff.current);
    try {localStorage.setItem(scoreKey,String(musicOff.current))}catch { /* Optional. */ }
    if(!musicOff.current)unlock();
  }

  useEffect(()=>{
    const box=dialog.current!, screen=canvas.current!;
    const ctx=screen.getContext("2d")!;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const chimes=new Chimes();
    const score=new Soundtrack();
    sound.current=chimes;
    try { mute.current = localStorage.getItem(muteKey) === "true"; } catch { /* Optional. */ }
    setMuted(mute.current);
    try {musicOff.current=localStorage.getItem(scoreKey)==="true"}catch { /* Optional. */ }
    setQuiet(musicOff.current);
    const dust:Spark[]=[];
    let note="", expiry=0;
    function say(message:string, seconds=1.85) {
      note=message;
      expiry=performance.now()+seconds*1000;
    }
    function pop(kind: Sound, x:number, y:number, value=0) {
      if (!mute.current) {
        const { hearts, section } = match.world;
        chimes.play(cueFor(kind, count(hearts), section.scene === "fireworks"));
      }
      if (kind==="checkpoint" || kind==="win" || kind==="start") dust.length=0;
      if (combatCues.includes(kind as CombatCue)) {
        if(kind==="down" && !match.world.arena)say((value+1)+"P 回到存档点 · 已收集的爱心还在");
        combatFX(dust,kind as CombatCue,x,y,value,reduced);
        return;
      }
      if (kind==="checkpoint") {
        const {level,leg}=match.world;
        say(stages[level].sections[leg-1].name + "通关！前往" + stages[level].sections[leg].name, 2);
      }
      if (kind==="bubble")say("护盾接住你啦！");
      if (kind==="storm")say("碰到雨云了，等它飘开再过");
      if (kind==="water")say("别急，已收集的爱心还在");
      if (reduced || kind==="land" || kind==="dash") return;
      const win=kind==="win", fixed=win||kind==="checkpoint"||kind==="start";
      const blue=["blue","water","double","wing","shield","bubble"].includes(kind);
      const pink=kind==="pink" || kind==="heart";
      const colors=blue?["#8dd9ef","#e0f1fc"]:pink?["#ff819f","#fff3e2","#ffb8cc"]:["#ffe389","#ffa1b7","#fffcd0","#aeffe4"];
      const sparkle=win || kind==="checkpoint" || kind==="stamp" || kind==="unlock" || kind==="ouch1" || kind==="ouch2";
      for(let i=0;i<(win?92:kind==="jump"?4:14);i++){
        const heart=kind==="heart" && i===0;
        dust.push({x:win?Math.random()*480:x,y:win?0:y,
          vx:heart?0:(Math.random()-.5)*95,vy:heart?-91:win?Math.random()*55:-Math.random()*56,
          shape:heart?"heart":sparkle&&i%4===0?"star":"dot",
          life:heart?.58:win?1+Math.random()*1.5:.26+Math.random()*.25,color:colors[i%colors.length],screen:fixed});
      }
    }
    const match=new Match(side,pop);
    game.current=match;
    let journal=readBook();
    setBook(journal);
    let records=readTrials();
    setTrials(records);
    let streak=readRush(stages.length);
    setRushRecord(streak);
    const ch=journal.chapters[journal.last], resume=ch.best?0:ch.checkpoint;
    if(ch.arena)match.choose(journal.last,2,ch.arena.stamps,ch.arena.elapsed,"boss",ch.arena.badges);
    else match.choose(journal.last,resume,ch.carry[resume],ch.times[resume],"route",ch.badges[resume]);
    setFullscreenEnabled(!!document.fullscreenEnabled);
    box.showModal();
    screen.focus({preventScroll:true});
    let frame=0, then=performance.now(), elapsed=0, carry=0, previous="";
    const lamps=[0,0];
    let oldWorld=match.world, oldPhase=match.phase, items=0, stamps=0, wonAt=0, badges=0;
    const loop=(now:number)=>{
      const dt=Math.max(0,Math.min((now-then)/1000,.08));
      then=now;
      carry+=dt;
      while(carry>=1/120){ match.update(1/120); carry-=1/120 }
      const {world:w,phase,online}=match;
      const {level,leg,hearts,players,section}=w;
      const running=phase==="play"||phase==="paused";
      const changed=w!==oldWorld;
      const justWon=phase==="won" && (oldPhase!=="won"||changed);
      // The other player can advance the shared game while this album is open.
      if(phase!==oldPhase && phase!=="menu" && phase!=="won")setCards(false);
      const boss=match.fight.boss;
      const playMusic=phase==="play" && !document.hidden && !mute.current && !musicOff.current && boss?.hp!==0;
      score.update(playMusic ? chimes.musicBus : undefined, level, boss?.phase??0);
      if(justWon) {
        wonAt=elapsed;
        if(match.fight.mode==="practice") {
          records=saveTrial(records,level,match.fight,w.time);
          setTrials(records);
        } else if(match.fight.mode==="rush") {
          streak=saveRush(streak,match.fight,level+1,stages.length,w.elapsed+w.time);
          setRushRecord(streak);
        }
      }
      if (!mute.current) {
        if (phase==="paused" && oldPhase==="play") {
          chimes.silence(); chimes.play("pause");
        } else if (phase==="play") {
          if (oldPhase==="waiting" || oldPhase==="connecting") chimes.play("meet");
          else if (oldPhase==="won" || (changed && oldPhase!=="menu" && oldWorld.section===section)) {
            chimes.silence(); chimes.play(w.arena?"appear":"start");
          } else if (oldPhase==="paused") chimes.play("resume");
        }
      }
      if(changed){
        if(phase==="play" && oldPhase==="play")for(const key of held)match.fire(attacker(key),true);
        badges=w.badges;
        lamps.fill(0);
        items=0;
        stamps=w.stamps;
        if(!leg||oldWorld.leg+1!==leg||oldWorld.level!==level||!running)note="";
        if(oldWorld.section===section || phase==="menu" || w.arena)dust.length=0;
      }
      if(justWon || (running && leg>0 && (changed||oldPhase==="waiting"||oldPhase==="connecting"))) {
        journal=record(journal,w,justWon,match.fight.mode);
        setBook(journal);
      }
      if(running){
        if(players.some((p,i)=>p.lamp && p.lamp!==lamps[i])) {
          const who=players[0].lamp===players[1].lamp?"两人都":players[0].lamp!==lamps[0]?"1P ":"2P ";
          const climb=palaceClimb(w);
          if(climb && players.some((p,i)=>p.lamp!==lamps[i] && section.tiles[p.lamp].x===climb.x))
            say("已存档 · 走到箭头下，松开左右键再跳",1.25);
          else say(who+"点亮了路灯 · 失误后从这里出发");
        }
        if(w.stamps!==stamps)say("收到了「"+stages[level].souvenir+"」！");
        if(w.badges!==badges && !w.arena){
          const earned=count(w.badges);
          say(earned===1?"本站小怪全清！再清一站，首领战双人带盾":earned===2?"已清两站！首领战每人一层护盾":"三站小怪全清！带盾挑战首领");
          if(!mute.current)chimes.play(earned===2?"shield":"stamp");
        }
        const added=w.items & ~items;
        if(added & gear.magnet)say("磁铁到手 · 这站自动吸取附近的心");
        if(added & gear.shield)say("泡泡护盾 · 每人能抵挡一次失误");
        if(added & gear.wing)say("羽毛到手 · 这一站都能三段跳");
        if(!changed && w.lights===3 && oldLights!==3 && section.rule!=="path") {
          say(section.rule==="launch"?"双心台启动 · 腾空后再跳！":"机关开启 · 可以一起走了");
        }
      }
      lamps[0]=players[0].lamp;lamps[1]=players[1].lamp;
      items=w.items;stamps=w.stamps;badges=w.badges;
      oldWorld=w;oldPhase=phase;oldLights=w.lights;
      const timed=match.fight.mode==="practice" || match.fight.mode==="rush";
      const time=timed && phase==="won" ? seconds(w.elapsed+w.time) : timer(w.elapsed+w.time);
      const fight=readFight(match.fight,w);
      const guidance=running?(w.arena?battleHint(match.fight):objective(w)):"", tools=running?equipment(w):"";
      const notice=phase==="play"&&now<expiry?note:"";
      const signature=[phase,level,leg,hearts,online,stamps,guidance,tools,time,notice,...Object.values(fight)].join("/");
      if(signature!==previous){
        previous=signature;
        const tip=running?(w.arena?battleTip(match.fight):detail(w)):"";
        setView({phase,level,leg,hearts,online,stamps,guidance,tip,tools,time,notice,fight});
      }
      if(phase!=="paused" && phase!=="lost")elapsed+=dt;
      const shown=match.frame();
      if(track.current) {
        shown.players.forEach((p,i)=>track.current!.style.setProperty("--p"+i,(p.x/section.width*100).toFixed(1)+"%"));
      }
      if(phase!=="paused"){
        for(let i=dust.length-1;i>=0;i--){
          const d=dust[i];d.life-=dt;
          if(d.life<=0){dust.splice(i,1);continue}
          d.x+=d.vx*dt;d.y+=d.vy*dt;
          if(d.shape!=="ring" && d.shape!=="text")d.vy+=132*dt;
        }
      }
      paint(ctx,shown,reduced&&!running?0:elapsed,!running && phase!=="lost",phase==="won",
        dust,reduced?Infinity:elapsed-wonAt,match.fight,reduced);
      frame=requestAnimationFrame(loop);
    };
    let oldLights=match.world.lights;
    frame=requestAnimationFrame(loop);
    const held=new Set<string>();
    const attacker=(code:string)=>match.online?side:code==="KeyF"?0:1;
    const key=(e:KeyboardEvent)=>{
      if(e.altKey||e.ctrlKey||e.metaKey || box.querySelector(".duo-postcards[open]"))return;
      const code=e.code==="KeyK"||e.code==="NumpadDecimal"?"Period":e.code;
      const down=e.type==="keydown",id=controls.findIndex(row=>row.includes(code));
      if(attacks.includes(e.code)){
        if(match.phase==="play"){
          e.preventDefault();
          if(e.repeat)return;
          if(down){unlock();held.add(e.code)}
        }
        if(!down)held.delete(e.code);
        const runner=attacker(e.code);
        match.fire(runner,[...held].some(k=>attacker(k)===runner));
        return;
      }
      if(id>=0 && match.phase==="play"){
        e.preventDefault();
        if(e.repeat)return;
        const runner=match.online?side:id;
        const action=actions[controls[id].indexOf(code)];
        match.inputs[runner][action]=down;
        if(down && match.fight.fighters[runner].hp){
          unlock();
          if(action==="jump")match.world.players[runner].buffer=.12;
          if(action==="dash")match.world.players[runner].dashBuffer=.1;
        }
      }
      if(!down||e.repeat)return;
      if(e.code==="KeyP"||e.code==="KeyH"||(e.code==="Space"&&e.target===screen)){
        e.preventDefault();
        match.act(match.phase==="paused"?"resume":"pause");
      }
      if(e.code==="KeyR" && (match.phase==="lost" ||
          (match.fight.mode!=="rush" && ["play","paused"].includes(match.phase))))match.act("restart");
      if(e.code==="Enter"&&!(e.target instanceof HTMLButtonElement)) {
        if(match.phase==="menu")begin(false);
        else if(match.phase==="won")match.act("next");
        else if(match.phase==="lost")match.act("restart");
      }
    };
    const release=()=>{
      held.clear();
      match.release();
      if(!match.online && match.phase==="play")match.act("pause");
    };
    const screenChange=()=>setFull(document.fullscreenElement===box.firstElementChild);
    const goodbye=()=>match.leave();
    window.addEventListener("keydown",key);
    window.addEventListener("keyup",key);
    window.addEventListener("blur",release);
    window.addEventListener("pagehide",goodbye);
    document.addEventListener("fullscreenchange",screenChange);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown",key);
      window.removeEventListener("keyup",key);
      window.removeEventListener("blur",release);
      window.removeEventListener("pagehide",goodbye);
      document.removeEventListener("fullscreenchange",screenChange);
      match.leave();score.stop();chimes.close();box.close();game.current=null;sound.current=null;
    };
  },[side]);

  function select(i:number, station?:number, target?:Mode) {
    if (menu && !mute.current) {
      unlock();
      sound.current?.play("select");
    }
    const ch=book.chapters[i];
    if(target==="rush"){
      game.current?.choose(0,2,0,0,"rush");
      return;
    }
    if(target==="practice" || (station===undefined && !target && practice)) {
      game.current?.choose(i,2,0,0,"practice");
      return;
    }
    if(ch.arena && (target==="boss" || station===undefined)){
      game.current?.choose(i,2,ch.arena.stamps,ch.arena.elapsed,"boss",ch.arena.badges);
      return;
    }
    const index=station??(ch.best?0:ch.checkpoint);
    game.current?.choose(i,index,ch.carry[index],ch.times[index],"route",ch.badges[index]);
  }
  function exit(){
    if(menu)onClose();
    else {
      sound.current?.silence();
      game.current?.leave();
      select(level,won?0:leg,won && !practice && !rush?"route":mode);
    }
  }
  function pause(){
    game.current?.act(paused?"resume":"pause");
    canvas.current?.focus({preventScroll:true});
  }
  const change=(n:number)=>select((level+n+stages.length)%stages.length);

  return (
    <dialog className="duo-dialog" ref={dialog} aria-label="奔向你 · 双人像素闯关"
      onCancel={e => { e.preventDefault(); if (playing) pause(); else exit(); }}>
      <div className="duo-viewport"><div className="duo-shell">
        <header className="duo-top">
          <button type="button" onClick={exit} className="duo-back">
            <ArrowLeft size={18}/>{menu ? "回到日常" : "选关"}
          </button>
          <div className="duo-level">
            {menu && !rush && <button aria-label="上一章" onClick={() => change(-1)}><ChevronLeft size={18}/></button>}
            <span>{digits(level+1)} <i>/ {digits(stages.length)}</i></span>
            {stage.city} · {rush?"首领连战":arena && !won ? (practice?"首领试炼":"首领战") : menu || won ? stage.title : section.name}
            {!menu && !won && !arena && <small>第 {leg+1} 站</small>}
            {menu && !rush && <button aria-label="下一章" onClick={() => change(1)}><ChevronRight size={18}/></button>}
          </div>
          <div className="duo-tools">
            {menu && unlocked.length>0 && <button className="duo-cards-button" onClick={()=>setCards(true)}
              title="通关明信片" aria-label="通关明信片"><Images size={17}/><span>明信片 {unlocked.length}/{stages.length+1}</span></button>}
            {(playing || paused) && <>
              <button className="duo-hint" title="过关提示 (H)" onClick={pause}>
                <Lightbulb size={16}/>{paused ? "收起提示" : "过关提示"}<kbd>H</kbd>
              </button>
              {!rush && <button title={arena?"重新挑战 (R)":"重试本站 (R)"} aria-label={arena?"重新挑战":"重试本站"} onClick={() => game.current?.act("restart")}><RotateCcw size={17}/></button>}
              <button title="暂停或继续 (P)" aria-label={paused ? "继续" : "暂停"}
                onClick={pause}>{paused ? <Play size={18}/> : <Pause size={18}/>}</button>
            </>}
            <button className="duo-score" title={muted?"请先开启游戏音效":quiet?"开启闯关配乐":"关闭闯关配乐"}
              aria-label={quiet?"开启闯关配乐":"关闭闯关配乐"} disabled={muted} aria-pressed={!quiet && !muted} onClick={toggleMusic}>
              <Music2 size={17}/>
            </button>
            <button title={muted ? "开启游戏音效" : "关闭游戏音效"} aria-label={muted ? "开启游戏音效" : "关闭游戏音效"} onClick={toggleSound}>
              {muted ? <VolumeX size={18}/> : <Volume2 size={18}/>}
            </button>
            {fullscreenEnabled && <button className="duo-max" title="全屏" aria-label={full ? "退出全屏" : "全屏"}
              onClick={() => {
                if (full) void document.exitFullscreen().catch(()=>{});
                else void dialog.current?.firstElementChild?.requestFullscreen?.().catch(()=>{});
              }}>{full ? <Minimize size={17}/> : <Maximize size={17}/>}</button>}
            {!menu && <button title="关闭游戏" aria-label="关闭游戏" onClick={onClose}><X size={19}/></button>}
          </div>
        </header>
        <div className="duo-screen">
          <canvas ref={canvas} width="480" height="270" tabIndex={-1} aria-label="双人闯关画面"/>
          {menu && <>
            <div className={"duo-title"+(arena?" duel":"")}><div>{rush?"BOSS RUSH":arena?"BOSS  ·  "+digits(level+1):"OUR ATLAS"}</div>
              <h1>{rush?"首领连战":arena?boss.name:"奔向你"}</h1>
            </div>
            <div className="duo-main-actions">
              <button className="duo-btn" onClick={() => begin(false)}><Keyboard/>同屏双人</button>
              <button className="duo-btn rose" onClick={() => begin(true)}><Wifi/>异地联机</button>
            </div>
          </>}
          {playing && arena && <BossHud fight={fight} level={level} hint={view.guidance}/>}
          {playing && !arena && (
            <div className="duo-hud" aria-live="polite">
              <span role="img" aria-label={"爱心 " + count(view.hearts) + "/" + section.heartCount}>
                {section.tiles.filter(t => t.heart).map(t => <i key={t.heart} className={view.hearts & t.heart ? "lit" : ""}/>)}
              </span>
              {view.notice || view.guidance}
              {view.tools && <b>{view.tools}</b>}
            </div>
          )}
          {paused && <div className="duo-pause" aria-live="polite">
            <div className="duo-tip-title"><Lightbulb/>过关提示 · {section.name}</div>
            <h2>{view.guidance}</h2>
            <p>{view.tip}</p>
            {arena ? <p className="duo-rules">快被击中时再冲刺。两人相隔 0.4 秒内冲刺，发动同心闪，清除星弹。<br/>
              队友倒下后靠近约一秒即可救起。{rush?"每场后各回一心，双双倒下从头再来。":"两人都倒下，按 R 直接重战。"}</p> :
            <p className="duo-rules">长按 F 和 / 发射爱心，也能从上方踩小怪。两站全清，首领战每人一层盾。<br/>
              踩搭档借力跳，按 S 或 ↓ 下落。每站三颗心，信封下会合。第三站后挑战{boss.name}。</p>}
            <button className="duo-btn" onClick={pause}><Play/>继续闯关</button>
          </div>}
          {waiting && <>
            <div className="duo-message" aria-live="polite">
              <h2>{phase === "failed" ? "暂时连不上" : phase === "connecting" ? "正在连接…" : "等你来碰头"}</h2>
              <p>{phase==="failed" ? "请检查网络和登录状态" : "用另一个账号打开游戏，选择「异地联机」就能相见"}</p>
            </div>
            <div className="duo-main-actions">
              {phase==="failed" && <button className="duo-btn" onClick={() => begin(true)}>重试</button>}
              <button className="duo-btn rose" onClick={exit}>返回选关</button>
            </div>
          </>}
          {lost && <div className="duo-pause" aria-live="polite">
            <div className="duo-tip-title"><Crown/>{boss.name} · 第 {fight.phase} 阶段</div>
            <h2>{fight.hp<boss.health*.25?"差一点点就赢啦！":"再试一次，换个配合！"}</h2>
            <p>{rush?"这次一起打败了 "+level+" 位首领。重新挑战从第一场开始。":
              "首领还剩 "+fight.hp+" 点生命。躲开红色预警，靠近倒下的搭档就能救起来。"}</p>
            <div className="duo-retry">
              <button className="duo-btn rose" onClick={exit}>返回选关</button>
              <button className="duo-btn" onClick={()=>game.current?.act("restart")}><RotateCcw/>{rush?"重新连战":"再战一次"} (R)</button>
            </div>
          </div>}
          {won && <>
            <div className="duo-message" aria-live="polite">
              <h2>{rush ? (last?"我们六连胜啦！":level===0?"首战告捷！":(level+1)+" 连胜！"):
                practice ? "试炼通过！" : last ? "终于抱到你啦！" : "第 " + digits(level+1) + " 章通关！"}</h2>
              <p>{rush?restMessage(level,fight.lives):practice?"一起打败了"+boss.name+"！":stage.caption}</p>
            </div>
            <div className="duo-main-actions">
              <button className="duo-btn rose" onClick={exit}>返回选关</button>
              {!!unlocked.length && (!rush || last) && <button className="duo-btn mint" onClick={()=>setCards(true)}><Images/>{golden?"金色纪念卡":"查看明信片"}</button>}
              <button className="duo-btn" onClick={() => game.current?.act("next")}>
                {rush ? (last?"再战一轮":"下一战") : practice ? "下一位首领" : last ? "再玩一轮" : "下一章"}<ArrowRight/>
              </button>
            </div>
          </>}
        </div>
        {rush && (menu || won) && <RushLine cleared={won?level+1:0}/>}
        {menu && !rush && <nav className="duo-stages" aria-label="选择章节">
          {stages.map((s,i) => <button key={s.title} aria-pressed={i===level} onClick={() => select(i)}>
            {practice?<><BossPortrait level={i}/><b>{leaders[i].name}</b><Stars trial={trials[i]}/></>:<>
              <span>{book.chapters[i].best ? "♥" : digits(i+1)}</span>
              <b>{s.city}</b><small>{s.title}</small>
            </>}
          </button>)}
        </nav>}
        {(menu || won) && <div className="duo-itinerary">
          {menu ? <nav aria-label="选择出发站">
            {!practice && !rush && stage.sections.map((s,i) => {
              const closed=i>progress.checkpoint;
              const collected=!!(progress.stamps & (1<<i));
              return <button key={s.scene} onClick={()=>select(level,i)} disabled={closed} aria-pressed={!arena && leg===i}
                title={closed ? "通过上一站后解锁" : "从这里出发 · "+(collected?"已收集":"可收集")+stage.souvenir}>
                {closed ? <LockKeyhole size={13}/> : collected ? <Charm level={level}/> :
                  (progress.best || i<progress.checkpoint) ? <Check size={14}/> : <Flag size={13}/>}
                {s.name}
              </button>;
            })}
            {!practice && !rush && !!progress.arena && <button aria-pressed={mode==="boss"} onClick={()=>select(level,2,"boss")}>继续首领战</button>}
            <button className="duo-practice" aria-pressed={practice} onClick={()=>practice?select(level,undefined,"route"):select(level,2,"practice")}>
              {practice?<><ArrowLeft size={15}/>回到闯关</>:rush?<><ArrowLeft size={15}/>回到试炼</>:<><Crown size={15}/>首领试炼</>}
            </button>
            {practice && <button className="duo-rush-btn" onClick={()=>select(0,2,"rush")}><Trophy size={15}/>首领连战</button>}
            {practice && <span className="duo-trial-guide">击败首领 · 单场 5 次合击 · 双人无伤</span>}
            {rush && <span className="duo-trial-guide">每场结束各回一心 · 两人都倒下就从头再来</span>}
          </nav> : <span className="duo-finish"><Check size={16}/>{rush?"累计用时":practice?"试炼通过":"本章通关"} · {view.time}</span>}
          {!practice && !rush && <span className="duo-stamps" title="每站一件，集齐三件纪念物">
            <Charm level={level}/>{stage.souvenir} {count(menu ? progress.stamps : view.stamps)}/3
          </span>}
          {!practice && !rush && !!progress.best && <span className="duo-best"><Timer size={15}/>最佳 {timer(progress.best)}</span>}
          {rush && <RushBest record={rushRecord}/>}
          {practice && trials[level] && <span className="duo-best">
            <Stars trial={trials[level]}/>最快 {seconds(trials[level].best)}
          </span>}
        </div>}
        {(playing || paused) && <div className={"duo-progress"+(arena?" combat":"")}>
          <Life id={0} fight={fight}/>
          {arena ? <Combo fight={fight}/> : <>
          <span className="duo-stamps" title={stage.souvenir+" · 每站一件"}>
            <Charm level={level}/>{count(view.stamps)}/3
          </span>
          <div className="duo-track" ref={track} aria-label="两人的位置与剩余爱心">
            {section.tiles.filter(t=>t.heart).map(t => <i key={t.heart} style={{left:t.x/section.width*100+"%"}}
              className={t.heart & view.hearts ? "lit" : ""}>♥</i>)}
            <b/><b/><Flag size={15}/>
          </div>
          <span className="duo-foes" title="清空两站小怪，挑战首领时每人一层护盾">
            {fight.foes?"小怪 × "+fight.foes:"全清 ★ "+fight.badges+"/3"}
          </span></>}
          <Life id={1} fight={fight}/>
          <span className="duo-time"><Timer size={15}/>{view.time}</span>
        </div>}
        {won && <Recap fight={fight}/>}
        {won ? <div className="duo-summary">
          {rush?<span>{golden?"小宝，往后的每一局，我都选你。":"进入下一战继续计时 · 退出选关后从头开始"}</span>:
            practice?<span>每完成一个目标，点亮一颗星　·　击败首领 / 单场 5 次合击 / 双人无伤</span>:<>
          <div>{stages.map((s,i)=><span key={s.title} className={book.chapters[i].best?"earned":""}
            title={s.city+" · "+s.souvenir+" "+count(book.chapters[i].stamps)+"/3"}><Charm level={i}/></span>)}</div>
          <span>{completed===stages.length?"全程通关":completed+" / "+stages.length+" 章通关"}　{keepsakes===totalStops?"纪念物全部集齐！":"纪念物 "+keepsakes+" / "+totalStops}</span>
          </>}
        </div> : <div className="duo-help">
          {online ? <><Guide id={side} online/><span><Wifi size={15}/> {waiting ? "1P 选关，双方自动会合" : "已联机 · 两组按键任选"}</span></> :
          <><Guide id={0} online={false}/><Guide id={1} online={false}/></>}
        </div>}
        {!won && <p className="duo-note"><Gamepad2 size={15}/>{menu ?
          (rush?"一口气击败六位首领，解锁金色纪念卡 · 连战只保存最佳纪录":
            practice?"选好首领，选择同屏或联机开始试炼 · 试炼不影响闯关进度":arena?
            "已保存本章进度 · 选择同屏或联机继续首领战":"二段跳收集爱心 · 长按攻击或踩小怪 · 每章三站后挑战首领") :
          "空中再跳 · S / ↓ 下落 · 2P 也可用 L 攻击、K 冲刺　 H 提示　 P 暂停"+(rush?"":"　 R 重试")}</p>}
        {cards && (menu || won) && unlocked.length>0 && <Postcards levels={unlocked} start={golden?stages.length:level} close={()=>setCards(false)}/>}
      </div></div>
    </dialog>
  );
}
