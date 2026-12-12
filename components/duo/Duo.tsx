"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Flag, Gamepad2, Keyboard,
  Lightbulb, LockKeyhole, Maximize, Minimize, Pause, Play, RotateCcw, Timer,
  Volume2, VolumeX, Wifi, X,
} from "lucide-react";
import type { Member } from "../../lib/local";
import { Match, type Phase } from "./match";
import { count, gear, type Side, type Sound } from "./game";
import { stages } from "./routes";
import { detail, digits, emptyBook, equipment, objective, readBook, record, timer } from "./guide";
import { Chimes, cueFor } from "./sound";
import { paint, type Spark } from "./paint";
import { token } from "./goods";
import "./duo.css";

const controls = [
  ["KeyA", "KeyD", "KeyW", "KeyS"], ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"],
];
const actions = ["left","right","jump","down"] as const;
const muteKey = "atlas-duo-muted";
type View = {
  phase: Phase; level: number; leg: number; hearts: number; online: boolean; stamps: number;
  guidance: string; tip: string; tools: string; time: string; notice: string;
};
const initial: View = {
  phase:"menu", level:0, leg:0, hearts:0, online:false, stamps:0,
  guidance:"",tip:"",tools:"",time:"00:00",notice:"",
};

function Guide({ id, online }: { id: Side; online: boolean }) {
  const keys = id ? ["←", "→", "↑"] : ["A", "D", "W"];
  return (
    <div className={"duo-guide duo-p" + id}>
      <b>{id+1}P{online ? " · 你" : ""}</b>
      <kbd>{keys[0]}</kbd><kbd>{keys[1]}</kbd>移动<kbd>{keys[2]}</kbd>跳跃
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
  const [view, setView] = useState(initial);
  const [book, setBook] = useState(emptyBook);
  const [full,setFull] = useState(false);
  const [fullscreenEnabled,setFullscreenEnabled]=useState(false);
  const side = member === "a" ? 0 : 1;
  const { level, leg, phase, online } = view;
  const stage = stages[level], section=stage.sections[leg], progress=book.chapters[level];
  const playing = phase==="play", paused=phase==="paused";
  const menu=phase==="menu", won=phase==="won", last=level===stages.length-1;
  const completed = book.chapters.filter(ch=>ch.best).length;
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

  useEffect(()=>{
    const box=dialog.current!, screen=canvas.current!;
    const ctx=screen.getContext("2d")!;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const chimes=new Chimes();
    sound.current=chimes;
    try { mute.current = localStorage.getItem(muteKey) === "true"; } catch { /* Optional. */ }
    setMuted(mute.current);
    const dust:Spark[]=[];
    let note="", expiry=0;
    function say(message:string, seconds=1.85) {
      note=message;
      expiry=performance.now()+seconds*1000;
    }
    function pop(kind: Sound, x:number, y:number) {
      if (!mute.current) {
        const { hearts, section } = match.world;
        chimes.play(cueFor(kind, count(hearts), section.scene === "fireworks"));
      }
      if (kind==="checkpoint" || kind==="win" || kind==="start") dust.length=0;
      if (kind==="checkpoint") {
        const {level,leg}=match.world;
        say(stages[level].sections[leg-1].name + "通关！前往" + stages[level].sections[leg].name, 2);
      }
      if (kind==="bubble")say("护盾接住你啦！");
      if (kind==="storm")say("碰到雨云了，等它飘开再过");
      if (kind==="water")say("别急，已收集的爱心还在");
      if (reduced || kind==="land") return;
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
    const ch=journal.chapters[journal.last], resume=ch.best?0:ch.checkpoint;
    match.choose(journal.last,resume,ch.carry[resume],ch.times[resume]);
    setFullscreenEnabled(!!document.fullscreenEnabled);
    box.showModal();
    screen.focus({preventScroll:true});
    let frame=0, then=performance.now(), elapsed=0, carry=0, previous="";
    let oldWorld=match.world, oldPhase=match.phase, lamps=0, items=0, stamps=0, wonAt=0;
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
      if(justWon)wonAt=elapsed;
      if (!mute.current) {
        if (phase==="paused" && oldPhase==="play") {
          chimes.silence(); chimes.play("pause");
        } else if (phase==="play") {
          if (oldPhase==="waiting" || oldPhase==="connecting") chimes.play("meet");
          else if (oldPhase==="won" || (changed && oldPhase!=="menu" && oldWorld.section===section)) {
            chimes.silence(); chimes.play("start");
          } else if (oldPhase==="paused") chimes.play("resume");
        }
      }
      if(changed){
        lamps=items=0;
        stamps=w.stamps;
        if(!leg||oldWorld.leg+1!==leg||oldWorld.level!==level||!running)note="";
        if(oldWorld.section===section)dust.length=0;
      }
      if(justWon || (running && leg>0 && (changed||oldPhase==="waiting"||oldPhase==="connecting"))) {
        journal=record(journal,w,justWon);
        setBook(journal);
      }
      const lit=players.filter(p=>p.lamp).length;
      if(running){
        if(lit>lamps) {
          const who=lit===2?"两人都":players[0].lamp?"1P ":"2P ";
          say(who+"点亮了路灯 · 失误后从这里出发");
        }
        if(w.stamps!==stamps)say("收到了「"+stages[level].souvenir+"」！");
        const added=w.items & ~items;
        if(added & gear.magnet)say("磁铁到手 · 这站自动吸取附近的心");
        if(added & gear.shield)say("泡泡护盾 · 每人能抵挡一次失误");
        if(added & gear.wing)say("羽毛到手 · 这一站都能三段跳");
        if(!changed && w.lights===3 && oldLights!==3 && section.rule!=="path") {
          say(section.rule==="launch"?"双心台启动 · 腾空后再跳！":"机关开启 · 可以一起走了");
        }
      }
      lamps=lit;items=w.items;stamps=w.stamps;
      oldWorld=w;oldPhase=phase;oldLights=w.lights;
      const time=timer(w.elapsed+w.time);
      const guidance=running?objective(w):"", tools=running?equipment(w):"";
      const notice=phase==="play"&&now<expiry?note:"";
      const signature=[phase,level,leg,hearts,online,stamps,guidance,tools,time,notice].join("/");
      if(signature!==previous){
        previous=signature;
        setView({phase,level,leg,hearts,online,stamps,guidance,tip:running?detail(w):"",tools,time,notice});
      }
      if(phase!=="paused")elapsed+=dt;
      const shown=match.frame();
      if(track.current) {
        shown.players.forEach((p,i)=>track.current!.style.setProperty("--p"+i,(p.x/section.width*100).toFixed(1)+"%"));
      }
      if(phase!=="paused"){
        for(let i=dust.length-1;i>=0;i--){
          const d=dust[i];d.life-=dt;
          if(d.life<=0){dust.splice(i,1);continue}
          d.x+=d.vx*dt;d.y+=d.vy*dt;d.vy+=132*dt;
        }
      }
      paint(ctx,shown,reduced&&!running?0:elapsed,!running,phase==="won",dust,reduced?Infinity:elapsed-wonAt);
      frame=requestAnimationFrame(loop);
    };
    let oldLights=match.world.lights;
    frame=requestAnimationFrame(loop);
    const key=(e:KeyboardEvent)=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      const down=e.type==="keydown",id=controls.findIndex(row=>row.includes(e.code));
      if(id>=0 && match.phase==="play"){
        e.preventDefault();
        if(e.repeat)return;
        const runner=match.online?side:id;
        const action=actions[controls[id].indexOf(e.code)];
        match.inputs[runner][action]=down;
        if(down){
          unlock();
          if(action==="jump")match.world.players[runner].buffer=.12;
        }
      }
      if(!down||e.repeat)return;
      if(e.code==="KeyP"||e.code==="KeyH"||(e.code==="Space"&&e.target===screen)){
        e.preventDefault();
        match.act(match.phase==="paused"?"resume":"pause");
      }
      if(e.code==="KeyR"&&(match.phase==="play"||match.phase==="paused"))match.act("restart");
      if(e.code==="Enter"&&!(e.target instanceof HTMLButtonElement)) {
        if(match.phase==="menu")begin(false);
        else if(match.phase==="won")match.act("next");
      }
    };
    const release=()=>{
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
      match.leave();chimes.close();box.close();game.current=null;sound.current=null;
    };
  },[side]);

  function select(i:number, station?:number) {
    if (menu && !mute.current) {
      unlock();
      sound.current?.play("select");
    }
    const ch=book.chapters[i];
    const index=station??(ch.best?0:ch.checkpoint);
    game.current?.choose(i,index,ch.carry[index],ch.times[index]);
  }
  function exit(){
    if(menu)onClose();
    else {
      sound.current?.silence();
      game.current?.leave();
      select(level,won?0:leg);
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
            {menu && <button aria-label="上一章" onClick={() => change(-1)}><ChevronLeft size={18}/></button>}
            <span>{digits(level+1)} <i>/ {digits(stages.length)}</i></span>
            {stage.city} · {menu || won ? stage.title : section.name}
            {!menu && !won && <small>第 {leg+1} 站</small>}
            {menu && <button aria-label="下一章" onClick={() => change(1)}><ChevronRight size={18}/></button>}
          </div>
          <div className="duo-tools">
            {(playing || paused) && <>
              <button className="duo-hint" title="过关提示 (H)" onClick={pause}>
                <Lightbulb size={16}/>{paused ? "收起提示" : "过关提示"}<kbd>H</kbd>
              </button>
              <button title="重试本站 (R)" aria-label="重试本站" onClick={() => game.current?.act("restart")}><RotateCcw size={17}/></button>
              <button title="暂停或继续 (P)" aria-label={paused ? "继续" : "暂停"}
                onClick={pause}>{paused ? <Play size={18}/> : <Pause size={18}/>}</button>
            </>}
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
            <div className="duo-title"><div>OUR ATLAS</div><h1>奔向你</h1></div>
            <div className="duo-main-actions">
              <button className="duo-btn" onClick={() => begin(false)}><Keyboard/>同屏双人</button>
              <button className="duo-btn rose" onClick={() => begin(true)}><Wifi/>异地联机</button>
            </div>
          </>}
          {playing && (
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
            <p className="duo-rules">可以踩着对方的头借力跳。按 S 或 ↓ 下来或穿过平台。<br/>
              {stage.souvenir}可以顺路收集。集齐三颗心，两人站到信封下。</p>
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
          {won && <>
            <div className="duo-message" aria-live="polite">
              <h2>{last ? "终于抱到你啦！" : "第 " + digits(level+1) + " 章通关！"}</h2>
              <p>{stage.caption}</p>
            </div>
            <div className="duo-main-actions">
              <button className="duo-btn rose" onClick={exit}>返回选关</button>
              <button className="duo-btn" onClick={() => game.current?.act("next")}>
                {last ? "再玩一轮" : "下一章"}<ArrowRight/>
              </button>
            </div>
          </>}
        </div>
        {menu && <nav className="duo-stages" aria-label="选择章节">
          {stages.map((s,i) => <button key={s.title} aria-pressed={i===level} onClick={() => select(i)}>
            <span>{book.chapters[i].best ? "♥" : digits(i+1)}</span>
            <b>{s.city}</b><small>{s.title}</small>
          </button>)}
        </nav>}
        {(menu || won) && <div className="duo-itinerary">
          {menu ? <nav aria-label="选择出发站">
            {stage.sections.map((s,i) => {
              const closed=i>progress.checkpoint;
              const collected=!!(progress.stamps & (1<<i));
              return <button key={s.scene} onClick={()=>select(level,i)} disabled={closed} aria-pressed={leg===i}
                title={closed ? "通过上一站后解锁" : "从这里出发 · "+(collected?"已收集":"可收集")+stage.souvenir}>
                {closed ? <LockKeyhole size={13}/> : collected ? <Charm level={level}/> :
                  (progress.best || i<progress.checkpoint) ? <Check size={14}/> : <Flag size={13}/>}
                {s.name}
              </button>;
            })}
          </nav> : <span className="duo-finish"><Check size={16}/>本章通关 · {view.time}</span>}
          <span className="duo-stamps" title="每站一件，集齐三件纪念物">
            <Charm level={level}/>{stage.souvenir} {count(menu ? progress.stamps : view.stamps)}/3
          </span>
          {!!progress.best && <span className="duo-best"><Timer size={15}/>最佳 {timer(progress.best)}</span>}
        </div>}
        {(playing || paused) && <div className="duo-progress">
          <span className="duo-stamps" title={stage.souvenir+" · 每站一件"}>
            <Charm level={level}/>{count(view.stamps)}/3
          </span>
          <div className="duo-track" ref={track} aria-label="两人的位置与剩余爱心">
            {section.tiles.filter(t=>t.heart).map(t => <i key={t.heart} style={{left:t.x/section.width*100+"%"}}
              className={t.heart & view.hearts ? "lit" : ""}>♥</i>)}
            <b/><b/><Flag size={15}/>
          </div>
          <span className="duo-time"><Timer size={15}/>{view.time}</span>
        </div>}
        {won ? <div className="duo-summary">
          <div>{stages.map((s,i)=><span key={s.title} className={book.chapters[i].best?"earned":""}
            title={s.city+" · "+s.souvenir+" "+count(book.chapters[i].stamps)+"/3"}><Charm level={i}/></span>)}</div>
          <span>{completed===stages.length?"全程通关":completed+" / "+stages.length+" 章通关"}　{keepsakes===totalStops?"纪念物全部集齐！":"纪念物 "+keepsakes+" / "+totalStops}</span>
        </div> : <div className="duo-help">
          {online ? <><Guide id={side} online/><span><Wifi size={15}/> {waiting ? "1P 选关，双方自动会合" : "已联机 · 两组按键任选"}</span></> :
          <><Guide id={0} online={false}/><Guide id={1} online={false}/></>}
        </div>}
        {!won && <p className="duo-note"><Gamepad2 size={15}/>{menu ?
          "空中再按一次跳，完成二段跳 · 每站收集三颗心，在信封下会合" :
          "空中再按一次跳 · S / ↓ 下落　 H 提示　 P 暂停　 R 重试本站"}</p>}
      </div></div>
    </dialog>
  );
}
