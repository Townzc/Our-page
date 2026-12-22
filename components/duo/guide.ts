import { allHearts, arrived, count, gear, locked, ready, shielded, type World } from "./game";
import { stages } from "./routes";
import { attacks, shieldUp, type Battle, type Mode } from "./battle";

export function battleHint(f:Battle) {
  const b=f.boss;
  if(!b)return "";
  if(!b.hp)return "首领被打败啦！";
  if(b.warning || b.active)return attacks[b.attack];
  const fallen=f.fighters.findIndex(p=>!p.hp);
  if(fallen>=0)return "靠近 "+(fallen+1)+"P，站稳救援";
  if (shieldUp(b)) {
    if (!b.shell[0]) return "轮到 2P 击破粉色护盾";
    if (!b.shell[1]) return "轮到 1P 击破蓝色护盾";
    return b.phase===1?"长按攻击，一起破盾！":"第二阶段 · 护盾恢复了";
  }
  return "护盾已破，一起打出合击！";
}

const dodge = {
  wave: "跳上高台躲火浪。第二阶段会连着来两道，别急着下来。",
  rain: "竖光柱会瞄准脚下。等红线出现，左右跑出红色区域。",
  fan: "迎着扇形星弹长按攻击，爱心可以抵消星弹。",
  swoop: "先等首领冲出来再跳。它会原路折返，留一次空中跳。",
  clock: "等横向红线快蓄满再跳，避开时针。必要时在空中再跳一次。",
  seeds: "站进果雨的空隙。第二阶段有两批果子，等落完再走。",
  tide: "涨潮前跳上高台，等水退去再下来。小心低处的搭档。",
  nova: "长按攻击抵掉近处的星弹，或一起冲刺清空星环。",
};
export function battleTip(f:Battle) {
  const b=f.boss;
  if(!b)return "";
  return dodge[b.attack]+" 长按攻击自动瞄准。1P 打蓝盾，2P 打粉盾，破盾后交替命中五次触发五倍合击。";
}

export const digits = (n: number) => String(n).padStart(2,"0");
export const timer = (seconds: number) => digits(Math.floor(seconds/60)) + ":" + digits(Math.floor(seconds%60));

const featherHint = {
  title: "先捡起点右边草台上的蓝羽毛",
  text: "用二段跳上第一块草台，走到蓝羽毛下。只要一人捡到，两个人就都能三段跳。接着 1P 拿升降台上的蓝钥匙，2P 拿下方的粉钥匙。",
};
const climbHint = {
  title: "在箭头下原地跳三次，快到顶点再按",
  text: "过桥走到第一盏路灯下，松开左右键。1P 用 W，2P 用 ↑。按一下起跳，松开，快到最高点再按第二下、第三下。没跳上去，落回灯下就能再试。",
};

export function palaceClimb(w: World) {
  if (w.section.scene !== "palace" || w.arena || w.lights !== locked || !(w.items & gear.wing)) return;
  const top = w.section.tiles.findLast(tile => tile.heart);
  if (top && !(w.hearts & top.heart)) return top;
}

function palaceHint(w: World) {
  if (w.section.scene !== "palace" || w.arena) return;
  if (!(w.items & gear.wing)) return featherHint;
  if (palaceClimb(w) && (count(w.hearts) === 2 || w.players.some(p => p.lamp))) return climbHint;
}

export function objective(w: World) {
  const { section: s, items, players, lights }=w;
  if (ready(w)) {
    if (players.every(p=>arrived(w,p))) return "两个人都到了，站稳一下！";
    if (players.some(p=>arrived(w,p))) return "等另一半也站在信封下";
    return "爱心集齐！去右边的信封下碰头 →";
  }
  const palace = palaceHint(w);
  if (palace) return palace.title;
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
    return "右边发光的信封是终点。两人站在金线上停留半秒，叠着也能过关。";
  }
  const palace = palaceHint(w);
  if (palace) return palace.text;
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
  chapters: stages.map(()=>({
    checkpoint:0, stamps:0, best:0, times:[0,0,0], carry:[0,0,0],
    badges:[0,0,0], arena:null as {elapsed:number;stamps:number;badges:number}|null,
  })),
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
      if (chapter.checkpoint===2 && positive(old.arena?.elapsed)) {
        chapter.arena={elapsed:old.arena.elapsed,stamps:old.arena.stamps&7,badges:old.arena.badges&7};
      }
      for(let leg=1;leg<=chapter.checkpoint;leg++){
        chapter.times[leg]=positive(old.times?.[leg]);
        chapter.carry[leg]=(old.carry?.[leg]||0)&((1<<leg)-1);
        chapter.badges[leg]=(old.badges?.[leg]||0)&((1<<leg)-1);
      }
    });
  }catch { /* An unavailable store never blocks play. */ }
  return book;
}

// Save only after both have reached a checkpoint. One chapter can be replayed
// for a missed keepsake without clearing the stamps from other trips.
export function record(book:Book,w:World,won:boolean,mode:Mode): Book {
  if (mode==="practice" || mode==="rush")return book;
  const updated={ last:w.level,chapters:book.chapters.slice() };
  const old=updated.chapters[w.level];
  const ch={...old, times:[...old.times],carry:[...old.carry],badges:[...old.badges]};
  ch.checkpoint=Math.max(w.leg,old.checkpoint);
  ch.stamps|=w.stamps;
  if(won) {
    ch.arena=null;
    const seconds=w.elapsed+w.time;
    ch.best=Math.min(ch.best||Infinity,seconds);
    updated.last=(w.level+1)%stages.length;
  } else if(w.arena) {
    ch.arena={elapsed:w.elapsed,stamps:w.stamps,badges:w.badges};
  } else {
    ch.times[w.leg]=w.elapsed;
    ch.carry[w.leg]=w.stamps;
    ch.badges[w.leg]=w.badges;
  }
  updated.chapters[w.level]=ch;
  try{ localStorage.setItem(storageKey,JSON.stringify(updated)) }catch { /* keep this session */ }
  return updated;
}
