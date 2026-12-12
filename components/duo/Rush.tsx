import { Check, Trophy } from "lucide-react";
import { leaders, maxLife } from "./battle";
import { BossPortrait } from "./BattleHud";
import { seconds, type RushRecord } from "./trials";

export function RushLine({cleared}:{cleared:number}) {
  return <ol className="duo-rush-line" aria-label="连战顺序">
    {leaders.map(({name},i)=><li key={name} className={i<cleared?"beat":""} title={name}>
      <BossPortrait level={i}/>
      {i<cleared ? <Check size={14} aria-label="已击败"/> : <b>{i+1}</b>}
    </li>)}
  </ol>;
}

export function RushBest({record}:{record:RushRecord}) {
  if(!record.streak) return null;
  return <span className="duo-best"><Trophy size={15}/>
    {record.best?"最快 "+seconds(record.best):"最佳 "+record.streak+" 连胜"}
  </span>;
}

export function restMessage(level:number,lives:number[]) {
  if(level===leaders.length-1)return "六位首领全部击败，金色纪念卡已收藏";
  const [a,b]=lives.map(n=>Math.min(maxLife,n+1));
  return "下一战 · "+leaders[level+1].name+"　补给后 1P "+a+" 心 / 2P "+b+" 心";
}
