import type { Battle } from "./battle";

type Trial = { best:number; duet:boolean; perfect:boolean };
export type Trials = Record<number,Trial>;
export const trialKey="our-atlas-duo-trials-v1";
export const medals=(t?:Trial)=> t ? 1+Number(t.duet)+Number(t.perfect) : 0;
export const seconds=(t:number)=>t.toFixed(2)+" 秒";

// Trial runs are saved independently so they never unlock a journey chapter,
// overwrite a checkpoint or award souvenirs. Old records survive a new trip.
export function readTrials():Trials {
  const out:Trials={};
  try {
    const data=JSON.parse(localStorage.getItem(trialKey)||"null");
    for(const [index,entry] of Object.entries(data || {})) {
      const value=entry as Trial;
      if(!Number.isSafeInteger(+index) || +index<0 || !Number.isFinite(value?.best) || value.best<=0) continue;
      out[+index]={best:value.best,duet:value.duet===true,perfect:value.perfect===true};
    }
  } catch { /* Private browsing may not offer storage. */ }
  return out;
}

export function saveTrial(trials:Trials,level:number,f:Battle,elapsed:number):Trials {
  if (f.mode!=="practice" || !f.boss || f.boss.hp || !Number.isFinite(elapsed) || elapsed<=0) return trials;
  const old=trials[level];
  const next={...trials,[level]:{
    best:Math.min(old?.best??Infinity,elapsed),
    duet:!!old?.duet || f.stats.duets>=5,
    perfect:!!old?.perfect || f.stats.hits===0,
  }};
  try {localStorage.setItem(trialKey,JSON.stringify(next))} catch { /* Continue in memory. */ }
  return next;
}

const rushKey="our-atlas-duo-rush-v1";
export type RushRecord = { streak:number; best:number };
// Only the record survives a break. Launching a run always starts at boss 1.
export function readRush(total:number):RushRecord {
  try {
    const entry=JSON.parse(localStorage.getItem(rushKey)||"null");
    if(Number.isInteger(entry?.streak) && entry.streak>=0 && entry.streak<=total) {
      const best=entry.streak===total && Number.isFinite(entry.best) && entry.best>0 ? entry.best : 0;
      return {streak:entry.streak,best};
    }
  } catch { /* Storage may be blocked. */ }
  return {streak:0,best:0};
}
export function saveRush(old:RushRecord,f:Battle,won:number,total:number,time:number):RushRecord {
  if(f.mode!=="rush" || f.boss?.hp!==0 || won<1 || won>total || !Number.isFinite(time) || time<=0)return old;
  const best=won===total ? Math.min(old.best || Infinity,time) : old.best;
  if(won<=old.streak && best===old.best)return old;
  const record={streak:Math.max(old.streak,won),best};
  try { localStorage.setItem(rushKey,JSON.stringify(record)) } catch { /* Continue in memory. */ }
  return record;
}
