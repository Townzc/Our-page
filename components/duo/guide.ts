import { allHearts, arrived, count, gear, locked, ready, shielded, type World } from "./game";
import { stages } from "./routes";

export const digits = (n: number) => String(n).padStart(2,"0");
export const timer = (seconds: number) => digits(Math.floor(seconds/60)) + ":" + digits(Math.floor(seconds%60));

export function objective(w: World) {
  const { section: s, items, players, lights }=w;
  if (ready(w)) {
    if (players.every(p=>arrived(w,p))) return "两个人都到了，站稳一下！";
    if (players.some(p=>arrived(w,p))) return "等另一半也站在信封下";
    return "爱心集齐！去右边的信封下碰头 →";
  }
  if (lights !== locked) {
    if (w.charge > 0) return "站稳，等踏板变绿！";
    if (s.rule==="keys") {
      if (items & gear.blue) return "蓝钥匙到手，2P 去拿粉钥匙";
      if (items & gear.pink) return "粉钥匙到手，1P 去拿蓝钥匙";
      return "1P 拿蓝钥匙，2P 拿粉钥匙";
    }
    if (s.rule==="launch") return "两个人一起站上双心弹跳台";
    if (s.rule==="pair") return "两块金色踏板，各站一个人";
    if (s.rule==="relay") return lights ? "踩住别松，搭档去踩右边的踏板" : "一人踩左侧踏板，另一人过桥";
  }
  const behind=s.tiles.find(tile=>tile.heart && !(tile.heart & w.hearts) && players.every(p=>p.x>tile.x+35));
  if (behind) return "← 身后还有爱心，回头找找";
  if (w.level===0 && !w.leg && !w.hearts) return "跳到最高点再按一次跳，收集爱心";
  if (s.rule==="launch" && players.some(p=>p.x<s.barrier)) return "弹到最高处再跳一次，飞上高台";
  if (s.rule!=="path" && players.some(p=>p.x<s.barrier)) return "机关已开启，过桥收集爱心 →";
  if (w.items & gear.wing) return "现在能三段跳！去高处找爱心";
  if (s.storms.length) return "躲开雨云，收集路上的爱心";
  return "找齐三颗爱心，一起去信封下";
}
export function detail(w: World) {
  const s=w.section;
  if (ready(w)) {
    return "右边发光的信封是终点。两个人都落在金色横线上，停留半秒就能过关。";
  }
  if (w.lights !== locked) return s.tip;
  const missing = s.tiles.filter(t=>t.heart && !(t.heart & w.hearts));
  const first = missing[0];
  if (!first) return s.tip;
  const where = first.y<145 ? "高处" : first.y>195 ? "低处" : "中层";
  const what = first.kind==="buoy"?"移动的小船":first.kind==="lift"?"升降台":first.kind==="pulse"?"闪光台":"平台";
  const number = count(allHearts(s) & ~w.hearts);
  const hint = "还差"+number+"颗心。沿下方路线找粉色爱心，最左边那颗在"+where+"的"+what+"上。";
  if (s.rule==="path" && number===3) return s.tip;
  if (w.players.every(p=>p.x>first.x+35)) {
    return hint + " 如果跳不回去，按 R 可以重试本站。";
  }
  return hint;
}
export function equipment(w:World) {
  const pieces=[];
  if (w.items & gear.wing)pieces.push("三段跳");
  if (w.items & gear.magnet)pieces.push("磁铁");
  if (w.items & gear.shield) {
    const left=w.players.map(p=>shielded(w,p));
    if(left[0] || left[1])pieces.push(left[0] && left[1]?"双人护盾":left[0]?"1P 盾":"2P 盾");
  }
  return pieces.join(" · ");
}

const storageKey="our-atlas-duo-journey-v2";
export const emptyBook = () => ({
  last: 0,
  chapters: stages.map(()=>({ checkpoint:0, stamps:0, best:0, times:[0,0,0], carry:[0,0,0] })),
});
export type Book = ReturnType<typeof emptyBook>;
export function readBook(): Book {
  const book=emptyBook();
  try {
    const data=JSON.parse(localStorage.getItem(storageKey)||"null");
    if(!data) return book;
    if(Number.isInteger(data.last)&&stages[data.last]) book.last=data.last;
    const positive=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)&&v>0?v:0;
    book.chapters.forEach((chapter,i)=>{
      const old=data.chapters?.[i];
      if (!old) return;
      chapter.checkpoint=Math.min(2,Math.floor(positive(old.checkpoint)));
      chapter.best=positive(old.best);
      chapter.stamps=old.stamps&7;
      for(let leg=1;leg<=chapter.checkpoint;leg++){
        chapter.times[leg]=positive(old.times?.[leg]);
        chapter.carry[leg]=(old.carry?.[leg]||0)&((1<<leg)-1);
      }
    });
  }catch { /* An unavailable store never blocks play. */ }
  return book;
}

// Save only after both have reached a checkpoint. One chapter can be replayed
// for a missed keepsake without clearing the stamps from other trips.
export function record(book:Book,w:World,won:boolean): Book {
  const updated={ last:w.level,chapters:book.chapters.slice() };
  const old=updated.chapters[w.level];
  const ch={...old, times:[...old.times],carry:[...old.carry]};
  ch.checkpoint=Math.max(w.leg,old.checkpoint);
  ch.stamps|=w.stamps;
  if(won) {
    const seconds=w.elapsed+w.time;
    ch.best=Math.min(ch.best||Infinity,seconds);
    updated.last=(w.level+1)%stages.length;
  } else {
    ch.times[w.leg]=w.elapsed;
    ch.carry[w.leg]=w.stamps;
  }
  updated.chapters[w.level]=ch;
  try{ localStorage.setItem(storageKey,JSON.stringify(updated)) }catch { /* keep this session */ }
  return updated;
}
