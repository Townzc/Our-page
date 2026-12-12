import { drawScenery } from "./scenery";
import { drawSprite } from "./sprites";
import { allHearts, bridgeOpen, point, position, stages, type Tile, type World } from "./game";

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
  const sand = level === 2;
  const night = level === 3;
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

function platform(c: Ctx, tile: Tile, world: World, time: number) {
  const {y, w} = tile, x = Math.round(position(tile, world.time));
  if (tile.bridge && !bridgeOpen(world)) {
    for (let i=0; i<w; i+=8) r(c,"#fff8cab5",x+i,y,4,2);
    return;
  }
  if (tile.move) {
    r(c,ink,x,y-1,w,5);
    r(c,ink,x+4,y+4,w-8,5);
    r(c,ink,x+8,y+9,w-16,3);
    r(c,"#ed8462",x+5,y+2,w-10,6);
    r(c,"#bf4860",x+8,y+6,w-16,4);
    r(c,"#ffed9a",x+1,y,w-2,2);
    for (let i=10;i<w;i+=9) r(c,cream,x+i,y+4,2,2);
  } else if (tile.bridge) {
    r(c,ink,x,y-1,w,10);
    for (let i=1;i<w-3;i+=6) {
      r(c,"#b97055",x+i,y,5,7);
      r(c,cream,x+i,y,5,2);
      r(c,"#ffba56",x+i,y+2,4,2);
    }
  } else island(c,x,y,w,world.level,y>=219 ? 270-y : 13);

  const mid = Math.round(x+w/2);
  if (tile.switch) {
    const on = !!(world.lights & tile.switch);
    const dy = on ? 2 : 6;
    r(c,ink,mid-14,y-dy-1,28,dy+2);
    r(c,on?"#53edbd":"#ffaf43",mid-12,y-dy,24,dy);
    r(c,cream,mid-11,y-dy,22);
    if (!on) for (let i=0; i<4; i++) {
      const yy = y - 11 - i + Math.sin(time * 5) * 2;
      r(c,ink,mid-i-1,yy-1,4,4); r(c,ink,mid+i-1,yy-1,4,4);
      r(c,"#ffdb62",mid-i,yy,2,2); r(c,"#ffdb62",mid+i,yy,2,2);
    }
  }
  if (tile.spring) {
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

function cover(c: Ctx, level: number, t:number, won:boolean) {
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
  const gap = won?10:15;
  drawSprite(c,0,120-gap,y/2,1,won?"cheer":"idle",t);
  drawSprite(c,1,120+gap,y/2,-1,won?"cheer":"idle",t);
  c.restore();
  heart(c,240,y-67+Math.sin(t*3)*3,2);
  for(let i=0;i<26;i++) {
    const x=105+i*97%270, yy=y- (i*34+t*9)%70;
    if(Math.sin(i*6.6+t*2)>.25) star(c,x,yy,i%2);
  }
}

export function paint(c: Ctx, world: World, t:number, postcard:boolean, won:boolean) {
  const stage = stages[world.level];
  c.imageSmoothingEnabled = false;
  drawScenery(c,world.level,t);
  if (postcard) { cover(c,world.level,t,won); return; }
  for (const tile of stage.tiles) platform(c,tile,world,t);
  const goal = stage.tiles[stage.goal], center = Math.round(goal.x+goal.w/2);
  const ready = world.hearts === allHearts(world);
  if (!goal.bridge || bridgeOpen(world)) {
    letter(c,center,goal.y-56+Math.sin(t*3)*2,ready);
    if (ready) {
      r(c,"#ffeba55c", center-30,goal.y-1,60,2);
      for(let i=0; i<8; i++) star(c,center-26+i*7,goal.y-((i*17+t*22)%46),i%2);
    }
  }
  stage.hearts.forEach((loc,i)=>{
    if (world.hearts & (1<<i) || (stage.tiles[loc[0]].bridge && !bridgeOpen(world))) return;
    const {x,y}=point(stage,loc,world.time);
    const bob = y-24+Math.sin(t*3+i)*2;
    heart(c,x,bob);
    star(c,x+8,bob-4,Math.sin(t*5+i)>0?1:0);
  });
  const [a,b]=world.players;
  const close = Math.abs(a.x-b.x)<20 && Math.abs(a.y-b.y)<22;
  world.players.forEach((p,id)=>{
    if (p.respawn>0) return;
    const x=Math.round(p.x)+(close ? (id?8:-8) : 0),y=Math.round(p.y);
    if (p.floor>=0) r(c,"#301e4f88",x-7,y,14,2);
    const pose = p.floor === -1 ? (p.vy>0?"fall":"rise") : Math.abs(p.vx)>10?"walk":"idle";
    drawSprite(c,id===0?0:1,x,y,p.face,pose,t);
    if(y>48 && !(p.floor===stage.goal && Math.abs(p.x-center)<15)) marker(c,x,y,id);
  });
}
