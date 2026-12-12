import { drawScenery } from "./scenery";
import { drawHug, drawSprite } from "./sprites";
import {
  cloud, collected, gear, locked, pulse, ready, shielded, solid, surface, type World,
} from "./game";
import type { Tile } from "./routes";
import { rain, reward } from "./goods";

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
function marker(c: Ctx,x:number,y:number,id:number) {
  const color = id === 0 ? "#9fecff" : "#ffb4d1";
  r(c,ink,x-9,y-45,18,10); r(c,ink,x-2,y-35,4,2);
  r(c,ink,x-1,y-33,2);
  r(c,color,x-8,y-44,16,8);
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
export type Spark = { x:number; y:number; vx:number; vy:number; life:number; color:string; screen:boolean; shape:"dot"|"star"|"heart" };
function particles(c:Ctx, dust:Spark[], screen:boolean) {
  for (const d of dust) if (d.screen===screen) {
    if (d.shape==="heart" && d.life>.12) heart(c,d.x,d.y);
    else if (d.shape!=="dot") star(c,d.x,d.y,d.life>.22?2:1);
    else r(c,d.color,d.x,d.y,2,2);
  }
}

function sceneryItems(c:Ctx, w:World, time:number, offset:number) {
  const {tiles,barrier,goal,storms}=w.section;
  const visible=(x:number)=>x>=offset-110&&x<offset+590;
  for(const tile of tiles)if(visible(tile.x))platform(c,tile,w);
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

function speech(c:Ctx,x:number,y:number,dir:number){
  const left=x+(dir===1?18:-82), top=Math.max(25,y-38);
  r(c,ink,left-2,top+2,68,15);
  r(c,ink,left,top,64,19);
  r(c,"#fff5d6",left,top+2,64,15);
  for (let i=0;i<6;i++){
    const tx=x+dir*(13+i);
    r(c,ink,tx,top+14-i,1,i+2);
    if(i>=2)r(c,"#fff5d6",tx,top+16-i,1,i-1);
  }
  c.save();
  c.font='bold 11px "PingFang SC", "Microsoft YaHei", sans-serif';
  c.fillStyle=ink;
  c.fillText("嗷，好痛！",left+6,top+13);
  c.restore();
}

function actors(c:Ctx,w:World,t:number,offset:number){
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
      c.globalAlpha=p.immune>0?.65+.3*Math.cos(t*23):.8;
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
    c.save();
    if (close && id===1) c.globalAlpha=.7+Math.abs(a.x-b.x)/70;
    drawSprite(c,side,x,y,p.face,pose,t,p.ouch>.41);
    c.restore();
    if(airborne) {
      const n=(w.items & gear.wing?3:2)-Math.max(p.jumps,1);
      for(let i=0;i<n;i++) star(c,x-3*(n-1)+i*6,y+5,1);
    }
  });
  // Only the labels separate at close range. Both feet stay on their actual hitboxes.
  w.players.forEach((p,id)=>{
    if (p.respawn>0) return;
    const x=Math.round(p.x), y=Math.round(p.y), dir=x-offset<392?1:-1;
    if (y>49 && p.floor!==w.section.tiles.length-1) {
      if (close) marker(c,Math.round(mid)+(id?10:-10),Math.round(Math.min(a.y,b.y)),id);
      else if (w.players[1-id].onHead===null) marker(c,x,y,id);
      else if (!p.ouch) marker(c,x+dir*23,y+12,id);
    }
    if (p.ouch>0) speech(c,x,y,dir);
  });
}

export function paint(c:Ctx,w:World,t:number,postcard:boolean,won:boolean,dust:Spark[] = [],wonFor=Infinity) {
  c.imageSmoothingEnabled=false;
  if (postcard) {
    drawScenery(c,w.section.scene,t);
    cover(c,w.level,t,won,won && w.section.scene==="fireworks",wonFor);
  } else {
    const [left,right]=cameras(w);
    const pane=(offset:number,x:number,width:number)=>{
      c.save();
      c.beginPath(); c.rect(x,0,width,270); c.clip();
      drawScenery(c,w.section.scene,t,offset/(w.section.width-480));
      r(c,"#1c0d3726",0,0,480,270);
      c.translate(-offset,0);
      sceneryItems(c,w,t,offset);
      actors(c,w,t,offset);
      particles(c,dust,false);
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
