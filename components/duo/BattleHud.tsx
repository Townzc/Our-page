import { useEffect, useRef } from "react";
import { Crown, HeartPulse, Shield, Sparkles, Star, Zap } from "lucide-react";
import { leaders, maxLife, newBattle, type Battle } from "./battle";
import { count, dashCooldown, newWorld, shielded, type World } from "./game";
import { stages } from "./routes";
import { drawBoss } from "./monsters";
import { medals, type Trials } from "./trials";

// Keep React independent of the simulation. HP, shield pips and warnings
// change discretely, unlike the canvas positions and particle effects.
export function readFight(f:Battle,w:World) {
  const b=f.boss;
  return {
    mode:f.mode, lives:f.fighters.map(a=>a.hp), foes:f.foes.filter(e=>e.hp>0).length,
    hp:b?.hp??0, phase:b?.phase??1, shell:b?.shell.slice()??[0,0], bond:f.bond,
    danger:!!(b?.warning || b?.active),
    sync:Math.ceil(f.syncCooldown), ...f.stats,
    dash:w.players.map(p=>Math.max(0,100-Math.ceil(20*p.dashReady/dashCooldown)*5)),
    shields:w.players.map(p=>shielded(w,p)), badges:count(w.badges),
  };
}
type Status=ReturnType<typeof readFight>;

export function Life({id,fight}:{id:0|1;fight:Status}) {
  const life=fight.lives[id], dash=fight.dash[id];
  return <span className={"duo-life duo-p"+id} aria-label={(id+1)+"P 生命 "+life+"/"+maxLife}>
    <b>{id+1}P</b>
    {fight.shields[id] && <Shield className="duo-shield" aria-label="护盾" size={14}/>}
    {life?Array.from({length:maxLife},(_,i)=><i key={i} className={i<life?"full":""}/>):<><HeartPulse size={15}/>待救援</>}
    {!!life && <em className={dash===100?"ready":""} style={{"--dash":dash+"%"} as React.CSSProperties}
      title={dash===100?"冲刺就绪":"冲刺恢复中"}/>}
  </span>;
}

export function Combo({fight}:{fight:Status}) {
  const down=fight.lives.indexOf(0);
  return <>
  <span className="duo-combo">
    {down>=0?<><HeartPulse size={16}/>靠近 {down+1}P 停留片刻救援</>:<>
      <Sparkles size={15}/>双人合击
      {[0,1,2,3,4].map(i=><i key={i} className={i<fight.bond?"full":""}/>)}
    </>}
  </span>
  {down<0 && <span className={"duo-sync"+(fight.sync?" cooling":"")} title="两人在 0.4 秒内一起冲刺，清除星弹并合力攻击">
    <Zap size={14}/>{fight.sync?"同心闪 "+fight.sync+"s":"一起冲刺 · 同心闪"}
  </span>}</>;
}

export function BossPortrait({level}:{level:number}) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const ctx=ref.current?.getContext("2d");
    if(!ctx)return;
    const f=newBattle(newWorld(stages[level],2,0,0,true),"practice");
    ctx.clearRect(0,0,96,96);
    ctx.save();ctx.translate(48-378,48-119);drawBoss(ctx,level,f.boss!,0,true,true);ctx.restore();
  },[level]);
  return <canvas width={96} height={96} ref={ref} aria-hidden="true"/>;
}

export function Stars({trial}:{trial?:Trials[number]}) {
  const count=medals(trial);
  return <span className="duo-stars" aria-label={count+" 颗星"} title="击败首领 · 单场五次合击 · 双人无伤">
    {[0,1,2].map(i=><Star key={i} size={12} className={i<count?"earned":""}/>)}
  </span>;
}

export function Recap({fight:f}:{fight:Status}) {
  return <div className="duo-recap">
    <span>{f.mode==="rush"?"本场合击":"合击"} <b>{f.duets}</b></span><span>抵消星弹 <b>{f.parries}</b></span>
    <span>救援 <b>{f.saves}</b></span><span>{f.hits?<>受击 <b>{f.hits}</b></>:<b>双人无伤！</b>}</span>
  </div>;
}

export function BossHud({fight:f,level,hint}:{fight:Status;level:number;hint:string}) {
  const boss=leaders[level], width=(100*f.hp/boss.health).toFixed(1)+"%";
  return <div className={"duo-boss"+(f.danger?" danger":"")} aria-label="首领状态">
    <div className="duo-boss-bar">
      <Crown/><strong>{boss.name}</strong>
      <span className="duo-phase">{f.phase===1?"Ⅰ":"Ⅱ"}</span>
      <div role="meter" aria-label="首领生命" aria-valuenow={f.hp} aria-valuemin={0} aria-valuemax={boss.health}>
        <i style={{width}}/><b style={{width,backgroundColor:boss.color}}/>
      </div>
      <span>{f.hp} / {boss.health}</span>
      {!!(f.shell[0]+f.shell[1]) && <div className="duo-armor">
        {f.shell.map((value,id)=><span key={id} className={"duo-p"+id+(value?"":" clear")}
          aria-label={(id+1)+"P 护盾剩余 "+value}><Shield/>{value}</span>)}
      </div>}
    </div>
    <div className="duo-attack" aria-live="polite">{hint}</div>
  </div>;
}
