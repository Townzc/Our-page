import { drawScenery } from "./scenery";
import { palaceClimb } from "./guide";
import { drawHug, drawSprite } from "./sprites";
import {
  cloud, collected, dashCooldown, gear, locked, pulse, ready, shielded, solid, surface, type World,
} from "./game";
import type { Tile } from "./routes";
import { rain, reward } from "./goods";
import { drawBoss, enemies, magic, shots, warning } from "./monsters";
import type { Battle, CombatCue } from "./battle";

type Ctx = CanvasRenderingContext2D;
const ink = "#271d3b", cream = "#fff2c3";
function r(c: Ctx, color: string, x: number, y: number, w = 1, h = 1) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}

const heartRows = [
  "  ###  ###  ", " #rrr##rrr# ", "#rwwprrpppr#", "#rwrppppppr#", "#rpppppppsr#",
  " #rpppppsr# ", "  #rpppsr#  ", "   #rpsr#   ", "    #rr#    ", "     ##     ",
];
function heart(c: Ctx, x: number, y: number, size = 1) {
  const colors: Record<string,string> = { "#": ink, r:"#ff405e",w:"#fff5df",p:"#ff93a1",s:"#ba284a" };
  heartRows.forEach((row, i) => {
    for (let j = 0; j < row.length; j++) {
      if (colors[row[j]]) r(c, colors[row[j]], x + (j - 6)*size, y + (i - 5)*size, size, size);
    }
  });
}
function star(c: Ctx, x: number, y: number, size: number) {
  r(c, cream, x-size,y,2*size+1);
  r(c, cream, x,y-size,1,2*size+1);
  r(c,"white",x,y);
}
function flowers(c: Ctx, x: number, y: number, color: string) {
  r(c,"#1c4854",x,y-6,1,6);
  r(c,"#3d936c",x-2,y-3,2);
  r(c,"#78b873",x+1,y-2,2);
  r(c,color,x-1,y-7,3,3);
  r(c,color,x-2,y-6,5);
  r(c,"#ffde79",x,y-6);
}

function island(c: Ctx, x: number, y: number, w: number, level: number, depth: number) {
  const sand = level === 4;
  const night = level === 5;
  r(c, ink,x+2,y-1,w-4,depth+3);
  r(c, ink,x,y+1,w,depth-1);
  r(c,"#64405c",x+2,y+3,w-4,depth-4);
  for (let i = 3; i < w-6; i+=7) {
    const tail = (i * 13 % 9) + 2;
    const shade = i%3 ? "#814761" : "#ad6270";
    r(c,ink,x+i-1,y+depth-2,9,tail);
    r(c,"#462e53",x+i,y+depth-3,7,tail);
    r(c,shade,x+i,y+5,6,4+(i%5));
    r(c,"#442d51",x+i+2,y+depth-7,3,2);
    if (i%4 === 0) {
      r(c,"#317066",x+i,y+3,2,depth+tail+1);
      r(c,"#77c182",x+i+1,y+depth+tail+1,2,2);
      r(c,"#4a9a71",x+i-2,y+depth,3,2);
    }
  }
  r(c,sand ? "#efaf69" : night ? "#45818c" : "#3e906d",x+1,y+1,w-2,4);
  r(c,sand ? "#fff2b6" : night ? "#95ecd1" : "#d8ee88",x+2,y,w-4,2);
  for (let i=4; i<w-4; i+=4) {
    r(c,sand ? "#ffc881" : night ? "#6dc6ad" : "#84c875",x+i-1,y+2,3,1+i%3);
    if (i%12===0) r(c,"#ffde8b",x+i,y+7,2,1);
  }
  flowers(c,x+7,y,"#ffd2d7");
  if (w>=60) flowers(c,x+w-8,y,"#fff6cc");
}

function lamp(c: Ctx, x:number,y:number, t:number) {
  r(c,ink,x-1,y-32,3,32);
  r(c,ink,x-3,y-4,7,4);
  r(c,ink,x-5,y-39,11,13);
  r(c,ink,x-7,y-39,15,2);
  r(c,ink,x-3,y-41,7,2);
  r(c,ink,x-1,y-44,3,3);
  r(c,"#ff9b52",x-4,y-37,9,9);
  r(c,cream,x-3,y-36,7,7);
  r(c,"#fcbb69",x,y-37,1,9);
  const g = c.createRadialGradient(x,y-33,0,x,y-33,20+Math.sin(t*2));
  g.addColorStop(0,"#ffce665e"); g.addColorStop(1,"#ffcc5500");
  c.fillStyle=g; c.fillRect(x-22,y-55,44,44);
}

function platform(c: Ctx, tile: Tile, world: World) {
  const time=world.time, {kind,w}=tile;
  const p=surface(tile,time),mid=Math.round(p.x), x=Math.round(p.x-w/2), y=Math.round(p.y);
  if (!solid(tile,time,world.lights)) {
    for(let i=0;i<w;i+=7) {
      r(c,ink,x+i,y-1,5,3);
      r(c,kind==="pulse"?"#9adff3":"#ffda7e",x+i,y,5);
    }
    if(kind==="pulse")r(c,"#b1eefe",x,y+5,w*(pulse(tile,time)-2.35)/1.25,2);
    return;
  }
  if (kind==="buoy") {
    r(c,ink,x,y-1,w,5);
    r(c,ink,x+4,y+4,w-8,5);
    r(c,ink,x+8,y+9,w-16,3);
    r(c,"#ed8462",x+5,y+2,w-10,6);
    r(c,"#bf4860",x+8,y+6,w-16,4);
    r(c,"#ffed9a",x+1,y,w-2,2);
    for (let i=10;i<w;i+=9) r(c,cream,x+i,y+4,2,2);
  } else if (kind==="pulse" || kind==="lift") {
    const cycle=pulse(tile,time);
    const glow=kind==="lift"?"#96efcf":cycle>1.71?"#ff718a":"#d1ebff";
    r(c,ink,x,y-1,w,10);
    r(c,glow,x+2,y,w-4,3);
    r(c,"#70537e",x+2,y+3,w-4,4);
    if(kind==="pulse") r(c,glow,x+2,y+5,(w-4)*(1-cycle/2.35),2);
    else for(const dir of [-1,1]) {
      for(let j=0;j<4;j++) r(c,glow,mid+dir*j,y+3+j,2);
      for(let j=0;j<tile.travel*2;j+=7)r(c,"#dbffed8c",x+(dir<0?2:w-4),tile.y-tile.travel+j,2,3);
    }
  } else if (kind==="gate") {
    r(c,ink,x,y-1,w,10);
    for (let i=1;i<w-3;i+=6) {
      r(c,"#b97055",x+i,y,5,7);
      r(c,cream,x+i,y,5,2);
      r(c,"#ffba56",x+i,y+2,4,2);
    }
  } else island(c,x,y,w,world.level,y>=219 ? 270-y : 13);

  if(kind==="lamp") {
    lamp(c,mid,y,time);
    for(let i=0;i<2;i++)if(world.players[i].lamp===world.section.tiles.indexOf(tile))heart(c,mid+(i?10:-10),y-21);
  }
  if (kind==="left"||kind==="right"||kind==="couple") {
    const active=world.players.some(p=>world.section.tiles[p.floor]===tile && Math.abs(p.x-mid)<w/2-2);
    const latched = world.lights === locked;
    const size = kind === "couple" ? 42 : Math.round(w/2)-4;
    const dy = latched ? 2 : active ? 4 : 6;
    r(c,ink,mid-size-2,y-dy-1,size*2+4,dy+2);
    r(c,latched ? "#53edbd" : active ? "#ffe771" : "#ffaf43",mid-size,y-dy,size*2,dy);
    r(c,cream,mid-size+1,y-dy,size*2-2);
    if(kind==="couple"){
      heart(c,mid-10,y-15);heart(c,mid+10,y-15);
    }
    if(!latched && world.charge) r(c,"#53edbd",mid-size,y-2,Math.round(size*2*world.charge),3);
    if (!latched && !active && kind!=="couple") for (let i=0; i<4; i++) {
      const yy = y - 11 - i + Math.sin(time * 5) * 2;
      r(c,ink,mid-i-1,yy-1,4,4); r(c,ink,mid+i-1,yy-1,4,4);
      r(c,"#ffdb62",mid-i,yy,2,2); r(c,"#ffdb62",mid+i,yy,2,2);
    }
  }
  if (kind==="spring") {
    for(let i=0;i<3;i++) r(c,cream,mid-8+i%2*3,y-2-i*2,14,1);
    r(c,ink,mid-13,y-10,26,5);
    r(c,"#fe597a",mid-12,y-9,24,3);
    r(c,"#ffe1bc",mid-11,y-9,22);
    for(let i=0;i<5;i++) {
      r(c,cream,mid-i-1,y-19+i,2,2); r(c,cream,mid+i-1,y-19+i,2,2);
    }
  }
}
function marker(c: Ctx,x:number,y:number,id:number,cooldown=0) {
  const color = id === 0 ? "#9fecff" : "#ffb4d1";
  r(c,ink,x-9,y-45,18,10); r(c,ink,x-2,y-35,4,2);
  r(c,ink,x-1,y-33,2);
  r(c,color,x-8,y-44,16,8);
  if(cooldown>0) {
    r(c,ink,x-8,y-37,16,2);
    r(c,magic[id],x-8,y-36,Math.round(16*(1-cooldown/dashCooldown)));
  }
  // 1P / 2P, a little bitmap typeface.
  const glyph = id ? ["1111","0001","1111","1000","1111"] : ["0010","0110","0010","0010","0111"];
  glyph.forEach((line,j)=>{
    const row = line+"00"+["1111","1001","1111","1000","1000"][j];
    for(let i=0;i<10;i++) if(row[i]==="1") r(c,ink,x-5+i,y-42+j);
  });
}

function letter(c: Ctx,x:number,y:number,ready:boolean) {
  r(c,ink,x-11,y-7,22,15);
  r(c,ready?"#fff7d0":"#efe3cd",x-10,y-6,20,13);
  for(let i=0;i<10;i++){
    r(c,"#c98079",x-10+i,y-5+Math.floor(i*.7),1,2);
    r(c,"#c98079",x+9-i,y-5+Math.floor(i*.7),1,2);
  }
  if (ready) heart(c,x,y+2);
  else { r(c,"#986066",x-2,y,4,4); r(c,"#ffb878",x-1,y,2,2); }
}

function cover(c: Ctx, level: number, t:number, won:boolean, finale:boolean, wonFor:number) {
  const y = won ? 190 : 176;
  for(let i=0;i<13;i++) {
    const x = 134+i*18;
    const h = 7+Math.floor(8*Math.sin(i*3.25+1.5));
    r(c,"#224654",x-13,y-6-h,26,6+h);
    r(c,"#376f65",x-9,y-9-h,17,10+h);
    r(c,"#53986f",x-6,y-10-h,9,3);
    flowers(c,x+2,y-4-h,i%2?"#ffeedd":"#ff93a2");
  }
  island(c,114,y,252,level,21);
  lamp(c,133,y,t);lamp(c,347,y,t);
  for(let i=0;i<12;i++) {
    flowers(c,146+i*5,y,i%2?"#fff9c8":"#ffabbc");
    flowers(c,333-i*5,y,i%2?"#fff9c8":"#ffabbc");
  }
  c.save(); c.scale(2,2);
  const hugging = finale && wonFor >= .84;
  if (hugging) {
    drawHug(c,120,y/2,t);
  } else {
    const gap = finale ? 10 + Math.round(20*(1-wonFor/.84)**1.4) : won ? 10 : 15;
    const pose = finale ? "walk" : won ? "cheer" : "idle";
    drawSprite(c,0,120-gap,y/2,1,pose,t);
    drawSprite(c,1,120+gap,y/2,-1,pose,t);
  }
  c.restore();
  if (hugging) {
    for (const side of [-1,1]) {
      const up = (t*.65 + side*.25 + 1)%1;
      if (up<.86) heart(c,240+side*(46+6*Math.sin(up*4)),y-40-up*37);
    }
  }
  heart(c,240,y-(hugging?77:67)+Math.sin(t*3)*3,2);
  for(let i=0;i<26;i++) {
    const x=105+i*97%270, yy=y- (i*34+t*9)%70;
    if(Math.sin(i*6.6+t*2)>.25) star(c,x,yy,i%2);
  }
}

// The seam opens only when both avatars no longer fit in one comfortable view.
// A half follows the runner on that side and merges at the same world pixel.
export function cameras(world:World) {
  const [a,b]=world.players;
  const mid=(a.x+b.x)/2-215;
  const offset=Math.max(0,(Math.abs(a.x-b.x)-238)/2);
  const clamp=(x:number)=>Math.round(Math.min(world.section.width-480,Math.max(0,x)));
  return [clamp(mid-offset),clamp(mid+offset)];
}
export type Spark = {
  x:number; y:number; vx:number; vy:number; life:number; color:string; screen:boolean;
  shape:"dot"|"star"|"heart"|"ring"|"text"; label?:string; strong?:boolean; cue?:CombatCue; side?:number;
};

export function combatFX(dust:Spark[],kind:CombatCue,x:number,y:number,value:number,reduced:boolean) {
  if (kind==="appear") dust.length=0;
  if (kind==="appear" || kind==="warn" || kind==="rush" || kind==="defeat")return;
  const strong=["syncDash","shatter","duet","bossClear","enrage","revive","down"].includes(kind);
  const color=kind==="cast"||kind==="guard"?magic[value%2]:kind==="hurt"||kind==="down"||kind==="enrage"?
    "#ff9387":kind==="revive"?"#7affcd":strong?"#ffdd65":"#fffee2";
  const count=kind==="cast"?2:kind==="bossClear"?36:strong?16:6;
  const clear=kind==="bossClear";
  const at={x,y,screen:false,vx:0,vy:0,color,strong,cue:kind};
  const labels: Partial<Record<CombatCue,string>>={
    hurt:"−1", strike:"−"+value, stomp:"踩中！", poof:"击败！", revive:"+2",
    deflect:value===2?"抵消":"护盾", guard:value<2?"盾 −1":"格挡",
    syncDash:"同心闪", shatter:"破盾！", duet:"合击 −"+value, enrage:"第二阶段", bossClear:"K.O.",
  };
  const label=labels[kind];
  if(label && !(kind==="guard" && value>=2)){
    // The shield's final point, break and phase change can land in one frame.
    for(let i=dust.length-1; i>=0; i--) {
      const d=dust[i];
      if(d.shape!=="text" || Math.abs(x-d.x)>48)continue;
      if((clear && d.cue!=="syncDash") || (kind==="shatter" && d.cue==="guard") || (kind==="enrage" && d.cue==="strike")) dust.splice(i,1);
    }
    const rise=clear?52:strong?57:kind==="hurt"?37:32;
    dust.push({...at,shape:"text",label,side:value,y:Math.max(46,y-rise),
      vy:reduced||clear?0:-23,life:clear?1.08:strong?.79:.43});
  }
  if(reduced)return;
  if(kind!=="cast")dust.push({...at,shape:"ring",life:strong?.4:.24});
  for(let i=0;i<count;i++){
    const a=Math.random()*Math.PI*2, v=(strong?159:74)*(.42+Math.random()*.58);
    dust.push({...at,vx:Math.cos(a)*v,vy:Math.sin(a)*v-26,
      color:i%3===0?cream:kind==="syncDash"||kind==="duet"||clear?magic[i%2]:color,
      shape:clear&&i%8===0?"heart":strong&&i%4===0?"star":"dot",
      life:(strong?.45:kind==="cast"?.082:.19)*(.85+Math.random()*.65)});
  }
}
// Precompute a half-heart for the two expanding, mirrored waves.
const halfHeart=Array.from({length:101},(_,i)=>{
  const a=Math.PI*i/100;
  return [Math.sin(a)**3,(5*Math.cos(2*a)+2*Math.cos(3*a)+Math.cos(4*a)-13*Math.cos(a))/16];
});

function syncThread(c:Ctx,[a,b]:World["players"],remaining:number) {
  const color=c.createLinearGradient(a.x,a.y-16,b.x,b.y-16);
  color.addColorStop(0,magic[0]);color.addColorStop(.5,cream);color.addColorStop(1,magic[1]);
  c.save();
  c.beginPath();
  c.moveTo(a.x,a.y-16);c.lineTo(b.x,b.y-16);
  c.strokeStyle=color;
  c.globalAlpha=Math.min(.25,remaining);
  c.lineWidth=5;c.stroke();
  c.globalAlpha*=4;
  c.lineWidth=1.5;c.stroke();
  for(const k of [remaining,1-remaining])star(c,a.x+(b.x-a.x)*k,a.y-16+(b.y-a.y)*k,2);
  c.restore();
}

// A pair of orbits for a duet. Breaking the shield throws its two halves
// outwards in the same cyan/rose colours as the actual shell.
function burst(c:Ctx,d:Spark) {
  const u=1-d.life/(d.strong?.4:.24);
  const radius=(2-u)*u*(d.strong?48:19);
  if(d.cue==="syncDash") {
    c.save();
    c.globalAlpha=Math.min(1,d.life*6);
    for(const side of [0,1]) {
      const dir=side?1:-1;
      for(const [x,y] of halfHeart) {
        const dx=x*dir*radius, dy=y*radius;
        r(c,magic[side],d.x+dx-1,d.y+dy-1,3,3);
        r(c,cream,d.x+dx,d.y+dy);
        r(c,side?"#ffbc65":"#b69afa",d.x+.79*dx,d.y+.79*dy,2);
      }
      star(c,d.x+dir*radius,d.y+radius*.2,3);
    }
    heart(c,d.x,d.y);
    c.restore();
    return;
  }
  if(d.cue==="shatter") {
    for(let i=0;i<16;i++) {
      const a=(i+.5)*Math.PI/8, dist=42+radius*(i%2?.7:.43);
      const x=d.x+dist*Math.cos(a),y=d.y+dist*Math.sin(a)+u*u*9;
      const n=Math.ceil(4*(1-u)), color=magic[Math.cos(a)<0?0:1];
      for(let j=-n;j<=n;j++) {
        const width=n-Math.abs(j);
        r(c,color,x-width,y+j,width*2+1);
        r(c,cream,x-width,y+j);
      }
    }
    return;
  }
  if(d.cue==="duet") {
    for(let side=0;side<2;side++)for(let j=0;j<33;j++) {
      const a=Math.PI*side+u*3.6-j*.08;
      const x=d.x+18+Math.cos(a)*radius,y=d.y+Math.sin(a)*radius*.72;
      r(c,magic[side],x,y,j<12?3:2,j<21?2:1);
      if(j===0)star(c,x,y,3);
    }
    return;
  }
  for(let i=0;i<40;i++) {
    const a=i*Math.PI/20;
    r(c,d.color,d.x+Math.cos(a)*radius,d.y+Math.sin(a)*radius,d.life>.12?2:1);
  }
}

// Size and place labels in each camera's world space so they never straddle
// the split or mask a player's location and revive gauge.
function feedback(c:Ctx,dust:Spark[],w:World,left:number,width:number,boss?:Battle["boss"]) {
  const visible=dust.filter(d=>d.shape==="text" && d.x>=left && d.x<left+width);
  if(!visible.length)return;
  const taken=w.players.filter(p=>!p.respawn).map(p=>({x:p.x,y:p.y-22,w:14,h:25}));
  if(boss?.hp) {
    taken.push({x:boss.x,y:boss.y,w:31,h:30});
    if(boss.warning) taken.push({x:boss.x,y:boss.y-48,w:10,h:10});
  }
  c.save();
  c.textAlign="center";c.textBaseline="middle";c.lineJoin="round";
  for(const d of visible.sort((a,b)=>Number(b.strong)-Number(a.strong))) {
    if(!d.label)continue;
    const clear=d.cue==="bossClear",size=clear?24:d.strong?13:10;
    c.font='900 '+size+'px "PingFang SC","Microsoft YaHei",sans-serif';
    const w2=Math.ceil(c.measureText(d.label).width/2)+5,h=Math.ceil(size/2)+2;
    const x=Math.round(Math.max(left+w2+3,Math.min(left+width-w2-3,d.x)));
    const step=h*2+2;
    const y=[0,-1,1,-2,2,-3,3].map(i=>Math.round(d.y)+step*i).find(y=>
      y>h+7 && y<260-h && !taken.some(b=>Math.abs(y-b.y)<h+b.h && Math.abs(x-b.x)<w2+b.w));
    if(y===undefined)continue;
    taken.push({x,y,w:w2,h});
    c.globalAlpha=Math.min(1,d.life*10);
    c.lineWidth=clear?5:3;
    c.strokeStyle=ink;c.fillStyle=d.color;
    if(clear) {
      c.strokeText(d.label,x,y+2);c.fillStyle="#ff7184";c.fillText(d.label,x,y+2);
      c.fillStyle=cream;
      star(c,x-w2,y+1,3);star(c,x+w2,y+1,3);
    }
    c.strokeText(d.label,x,y);
    c.fillText(d.label,x,y);
  }
  c.restore();
}
function particles(c:Ctx, dust:Spark[], screen:boolean) {
  for (const d of dust) if (d.screen===screen && d.shape!=="text") {
    if(d.shape==="ring")burst(c,d);
    else if (d.shape==="heart" && d.life>.12) heart(c,d.x,d.y);
    else if (d.shape!=="dot") star(c,d.x,d.y,d.life>.22?2:1);
    else r(c,d.color,d.x,d.y,2,2);
  }
}

function sceneryItems(c:Ctx, w:World, time:number, offset:number) {
  const {tiles,barrier,goal,storms}=w.section;
  const visible=(x:number)=>x>=offset-110&&x<offset+590;
  for(const tile of tiles)if(visible(tile.x))platform(c,tile,w);
  if(w.arena)return;
  const climb=palaceClimb(w);
  if(climb && visible(climb.x)){
    // Three pixel chevrons line up the takeoff with the heart, even in split screen.
    for(let row=0;row<3;row++){
      const y=climb.y+30+row*11;
      for(const outline of [true,false])for(let i=-5;i<=5;i++){
        const pad=outline?1:0;
        r(c,outline?ink:["#fff9d6","#ffdf83","#ffae57"][row],climb.x+i-pad,y+Math.abs(i)-pad,1+pad*2,2+pad*2);
      }
    }
  }
  if(!w.lights && visible(barrier)) {
    const y=tiles.find(tile=>tile.kind==="gate")!.y-45;
    for(let v=0;v<268;v+=8) {
      r(c,"#341c5077",barrier-2,v,4,5);
      r(c,"#ffda8b",barrier-1,v,2,5);
    }
    r(c,ink,barrier-5,y-10,11,11);r(c,cream,barrier-3,y-8,7,9);
    r(c,ink,barrier-2,y-6,5,6);
    r(c,ink,barrier-8,y-3,17,13);r(c,"#ffc366",barrier-6,y-2,13,10);
    r(c,ink,barrier-1,y+1,3,3);r(c,ink,barrier,y+3,1,3);
  }
  if(visible(goal.x)) {
    const open=ready(w),x=Math.round(goal.x),y=goal.y;
    letter(c,x,y-54+Math.sin(time*3)*2,open);
    r(c,ink,x-40,y-4,81,5);r(c,open?"#fff09c":"#9c7d9e",x-39,y-3,79,2);
    if (open) {
      for(let i=0; i<10; i++) star(c,x-36+i*8,y-((i*17+time*22)%46),i%2);
      if(w.together)r(c,"#8ff5ed",x-39,y-6,79*w.together/.46,3);
    }
  }
  for(const tile of tiles){
    if (!visible(tile.x) || !tile.prize || collected(w,tile) || (tile.kind==="gate" && !w.lights))continue;
    const {x,y}=surface(tile,w.time), bob=y-24+Math.sin(time*3+tile.x)*2;
    if (tile.prize==="heart") heart(c,x,bob);
    else {
      reward(c,tile.prize,w.level,x,bob);
      if(tile.prize==="stamp") {
        for(let i=0;i<3;i++)star(c,x+12*Math.cos(time*2+i*2.1),bob+11*Math.sin(time*2+i*2.1),1);
      }
    }
    star(c,x+9,bob-6,Math.sin(time*5+tile.x)>0?1:0);
  }
  for(const hazard of storms) {
    const {x,y}=cloud(hazard,w.time);
    if(visible(x))rain(c,Math.round(x),Math.round(y),time);
  }
}

const speechWidth=86;
function speech(c:Ctx,x:number,y:number,dir:number,id:number){
  const left=x+(dir===1?18:-18-speechWidth), top=Math.max(25,y-39);
  const paper=id?"#fff1ef":"#ecf9ff", accent=id?"#ee6085":"#428fc9";
  r(c,ink,left-2,top+4,speechWidth+4,13);
  r(c,ink,left,top+2,speechWidth,17);
  r(c,ink,left+2,top,speechWidth-4,21);
  r(c,paper,left,top+4,speechWidth,13);
  r(c,paper,left+2,top+2,speechWidth-4,17);
  for (let i=0;i<6;i++){
    const tx=x+dir*(13+i);
    r(c,ink,tx,top+14-i,1,i+2);
    if(i>=2)r(c,paper,tx,top+16-i,1,i-1);
  }
  const hx=left+speechWidth-12;
  r(c,accent,hx+1,top+7,2); r(c,accent,hx+4,top+7,2);
  r(c,accent,hx,top+8,7,3); r(c,accent,hx+1,top+11,5);
  r(c,accent,hx+2,top+12,3); r(c,accent,hx+3,top+13);
  r(c,"white",hx+1,top+8);
  c.save();
  c.font='bold 11px "PingFang SC", "Microsoft YaHei", sans-serif';
  c.fillStyle=ink;
  c.fillText(id?"哎呀，好痛呀":"哎哟，好痛哦",left+5,top+14);
  c.restore();
}

function dashTrail(c:Ctx,w:World,t:number){
  for(const id of [0,1] as const) {
    const p=w.players[id];
    if(!p.dash || p.respawn) continue;
    const length=Math.round((.15-p.dash)*356);
    const color=magic[id];
    c.save();
    c.translate(Math.round(p.x), Math.round(p.y));
    c.scale(p.face,1);
    for(const dx of [26,13]) if(length>=dx) {
      c.globalAlpha=dx===26?.18:.4;
      drawSprite(c,id,-dx,0,1,"idle",t,false,"dash");
    }
    c.globalAlpha=.9;
    for(let i=0;i<5;i++) {
      const y=-26+5*i, n=length+3-(i%3)*6;
      if(n<8) continue;
      r(c,color+"80",-n,y,n-3,2);
      r(c,i===2?"white":color,4-n,y,n-8);
      r(c,color,-n-5,y,3);
    }
    for(let i=0;i<6;i++) {
      r(c,color,11+i,-23+i,2);
      r(c,color,11+i,-12-i,2);
    }
    c.restore();
  }
}

function actors(c:Ctx,w:World,t:number,offset:number,fight:Battle|undefined,reduced:boolean,dust:Spark[]){
  if(!reduced) {
    if(fight && fight.syncCooldown>5.5)syncThread(c,w.players,fight.syncCooldown-5.5);
    dashTrail(c,w,t);
  }
  const [a,b]=w.players;
  const close=!a.respawn && !b.respawn && Math.abs(a.x-b.x)<21 && Math.abs(a.y-b.y)<25;
  const mid=Math.max(20,Math.min(w.section.width-20,(a.x+b.x)/2));
  w.players.forEach((p,id)=>{
    if (p.respawn>0) return;
    const side=id===0?0:1;
    const x=Math.round(p.x), y=Math.round(p.y);
    if (p.floor>=0) r(c,"#301e4f88",x-7,y-1,14,2);
    if (shielded(w,p) || p.immune>0) {
      c.save();
      c.globalAlpha=p.immune>0&&!reduced?.65+.3*Math.cos(t*23):.8;
      for(let i=0;i<96;i++){
        const rad=i*Math.PI/48;
        r(c,i<53?"#74f8ed":"#fffde1",x+Math.cos(rad)*16,y-16+Math.sin(rad)*18,1,2);
      }
      c.restore();
    }
    if(p.trail>0) {
      for(const dir of [-1,1])for(let i=0;i<5;i++){
        r(c,i%2?"#81eafc":"#fff3ce",x+dir*(8+i*2),y-i*2+(1-p.trail*4)*8,3,2);
      }
    }
    const airborne=p.floor===-1 && p.onHead===null;
    const pose=airborne?(p.vy>0?"fall":"rise"):Math.abs(p.vx)>10?"walk":"idle";
    const hero=fight?.fighters[id];
    const other=w.players[1-id];
    const down=hero?.hp===0, helping=!!fight?.fighters[1-id].rescue;
    // Grace also covers a spent shield and a sync dash. React only to a real injury.
    const hurt=hero?.grace && dust.some(d=>d.cue==="hurt" && d.side===id && d.life>.25);
    const revived=hero && hero.grace>1.72 && dust.some(d=>d.cue==="revive" && d.side===id);
    // Match the .148s attack and settle during the first part of the .395s cooldown.
    const firing=!!hero && hero.cooldown>.175 && !!hero.hp && fight?.boss?.hp!==0;
    const bolt=firing && fight?.shots.findLast(s=>s.side===id);
    const facing=helping || down ? other.x-x : bolt ? bolt.vx : firing && fight?.boss ? fight.boss.x-x : p.face;
    const face=p.dash?p.face:facing===0?(id?-1:1):facing>0?1:-1;
    const move=down?"down":hurt?"hurt":p.dash?"dash":helping?"help":
      !firing?undefined:hero.recoil>.118&&!reduced?"wind":hero.recoil>.046||reduced?"cast":"recover";
    c.save();
    if (close && id===1 && !helping) c.globalAlpha=.7+Math.abs(a.x-b.x)/70;
    if (down) c.globalAlpha=close?.32+Math.abs(a.x-b.x)/45:.77;
    else if(hero?.grace && !hurt) {
      const shield=hero.grace>1.24?"#7affcd":magic[id];
      for(let j=0;j<8;j++) {
        const rad=j*Math.PI/4+(reduced?0:t*2);
        r(c,shield,x+Math.cos(rad)*15,y-16+Math.sin(rad)*17,2,2);
      }
    }
    drawSprite(c,side,x,y,face,revived&&!move&&!reduced?"cheer":pose,t,p.ouch>.7,move);
    c.restore();
    if(down) return;
    if(move==="cast" || move==="wind") {
      const wind=move==="wind", xx=x+face*(wind?5:14);
      r(c,magic[id],xx-2,y-17,5,4);
      star(c,xx,y-16,wind?1:3);
      if(!wind && !reduced) for(const v of [-1,1]) {
        r(c,magic[id],xx+3*face,y-16+v*4,3);
        r(c,cream,xx+6*face,y-16+v*5,2);
      }
    }
    if(airborne) {
      const n=(w.items & gear.wing?3:2)-Math.max(p.jumps,1);
      for(let i=0;i<n;i++) star(c,x-3*(n-1)+i*6,y+5,1);
    }
  });
  // Only the labels separate at close range. Both feet stay on their actual hitboxes.
  w.players.forEach((p,id)=>{
    if (p.respawn>0) return;
    const x=Math.round(p.x), y=Math.round(p.y), dir=x-offset<480-speechWidth-24?1:-1;
    const sign=(id?1:-1)*(a.x>b.x?-1:1);
    const hero=fight?.fighters[id];
    if(hero?.hp===0) {
      const ratio=hero.rescue/.72, color=ratio?"#78ffd4":"#ff8297";
      const cx=close?Math.round(mid)+sign*11:x, cy=close?Math.round(Math.min(a.y,b.y)):y;
      r(c,ink,cx-9,cy-46,18,14);
      r(c,color,cx-2,cy-45,4,8);r(c,color,cx-4,cy-43,8,4);
      r(c,"#6f4666",cx-8,cy-36,16,3);r(c,color,cx-8,cy-36,Math.round(16*ratio),3);
      if(ratio) {
        const other=w.players[1-id], f=reduced?.5:1-(ratio*2)%1;
        const dx=close?cx+sign*5:x+(other.x-x)*f, dy=y+(other.y-y)*f-9;
        r(c,color,dx-3,dy,7,2);r(c,color,dx-1,dy-2,2,6);
      }
      return;
    }
    if (y>49 && (w.arena || p.floor!==w.section.tiles.length-1)) {
      if (close) marker(c,Math.round(mid)+10*sign,Math.round(Math.min(a.y,b.y)),id,p.dashReady);
      else if (w.players[1-id].onHead===null) marker(c,x,y,id,p.dashReady);
      else if (!p.ouch) marker(c,x+dir*23,y+12,id,p.dashReady);
    }
    if (p.ouch>0) speech(c,x,y,dir,id);
  });
}

export function paint(c:Ctx,w:World,t:number,postcard:boolean,won:boolean,dust:Spark[] = [],wonFor=Infinity,
  fight?:Battle,reduced=false) {
  c.imageSmoothingEnabled=false;
  if (postcard) {
    drawScenery(c,w.section.scene,t);
    cover(c,w.level,t,won,won && w.section.scene==="fireworks",wonFor);
    if(fight?.boss && !won)drawBoss(c,w.level,fight.boss,t,reduced,true);
  } else {
    const [left,right]=cameras(w);
    const pane=(offset:number,x:number,width:number)=>{
      c.save();
      c.beginPath(); c.rect(x,0,width,270); c.clip();
      drawScenery(c,w.section.scene,t,w.arena?.94:offset/(w.section.width-480));
      r(c,w.arena?"#1c0d3754":"#1c0d3726",0,0,480,270);
      c.translate(-offset,0);
      sceneryItems(c,w,t,offset);
      if(fight?.boss) warning(c,fight.boss,t,reduced);
      if(fight) enemies(c,fight,w.level,t,reduced,offset);
      particles(c,dust,false);
      actors(c,w,t,offset,fight,reduced,dust);
      if(fight)shots(c,fight,t);
      feedback(c,dust,w,offset+x,width,fight?.boss);
      c.restore();
    };
    if (left===right) pane(left,0,480);
    else {
      pane(left,0,240);pane(right,240,240);
      r(c,ink,238,0,4,270);
      for(let y=3;y<270;y+=8)r(c,"#ffd5a8",239,y,2,4);
    }
  }
  particles(c,dust,true);
}
