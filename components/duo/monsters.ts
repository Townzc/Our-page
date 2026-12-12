import { brush, type Context } from "./brush";
import { leaders, rays, tellTime, type Battle, type Boss } from "./battle";

const ink="#291933", white="#fffbe1", gold="#ffce61", peach="#fc7678";
export const magic=["#76efff","#ff92bf"];
const sides=[-1,1];
type Pen=ReturnType<typeof brush>;
const round=Math.round;
const tau=2*Math.PI;

// Draw in two-pixel cells. The silhouette and moving accessories differ by city.
function face({rect:r,oval:o,line:l}:Pen,y:number,gap:number,b:Boss,t:number) {
  const win=!b.hp;
  for(const d of sides){
    const x=d*gap;
    r(peach,x-2+2*d,y+3,4,1);
    if(win || (t+1)%3.8<.12){
      r(ink,x-1,y,3);
      if(win){r(ink,x,y-1);r(ink,x-1,y+1);r(ink,x+1,y+1)}
    } else {
      o(ink,x,y,2,3);
      r(b.warning?"#ff8045":"#79518c",x-1,y+1,3,1);
      r(white,x-1,y-2,2,2);
      r(white,x+1,y+1);
      if(b.phase===2||b.warning)l(ink,x-2*d,y-2,x+2*d,y-4);
    }
  }
  if(b.warning){o(ink,0,y+3,2,2);r(peach,-1,y+4,3)}
  else {r(ink,-1,y+3,3);r(ink,-2,y+2);r(ink,2,y+2)}
}

function hotpot(p:Pen,b:Boss,t:number) {
  const {oval:o,rect:r,poly:q,line:l}=p;
  for(const d of sides) {
    o(ink,15*d,0,5,4);o("#e48b45",15*d,0,4,3);o(ink,15*d,0,2,1);
    o(ink,d*9,12,3,2);o(gold,d*9,12,2,1);
    for(let k=0;k<3;k++) {
      const a=(t*1.25+k/3+(d+1)*.11)%1;
      o("#fff6dd9e",d*6+Math.sin(t*5+a*4)*2,-7-13*a,round(2-a),2);
    }
  }
  o(ink,0,1,16,12);o("#9f314a",0,1,15,11);o("#f25b48",-1,0,14,10);
  o("#ff8651",-3,-1,11,7);r(white,-13,0,1,3);
  o(ink,0,-5,17,6);o(gold,0,-5,16,5);o("#ae2745",0,-6,14,4);
  o("#ff533a",0,-6,13,3);r("#ffab43",-11,-6,20,2);
  for(let i=0;i<3;i++){
    const x=-8+i*8, y=-8+round(Math.cos(t*5+i*2));
    o(ink,x,y,3,3);o(i===1?"#f5aa65":white,x,y,2,2);
    r(i?"#cf7136":"#fc9d65",x-1,y,3);r("#fffbe5",x-1,y-1,2);
    r("#7eac3d",x+3,y+1,2,2);
  }
  // A chilli pokes out of the broth.
  q(ink,[[4,-7],[8,-12],[11,-15],[12,-11],[10,-7]]);
  l("#ff403f",6,-8,11,-13);l(peach,8,-8,10,-11);
  r("#74dc60",5,-9,3,2);r("#bcff7d",4,-10,2,2);
  r("#ffe997",-8,-2,16);
  face(p,4,6,b,t);
}

function owl(p:Pen,b:Boss,t:number) {
  const {oval:o,rect:r,poly:q}=p;
  const lift=round(Math.sin(t*8)*5);
  for(const d of sides) {
    q(ink,[[8*d,-5],[15*d,-5],[21*d,-8+lift],[19*d,4+lift],[12*d,10],[8*d,5]]);
    q("#7353ad",[[11*d,-4],[15*d,-3],[20*d,-5+lift],[17*d,4+lift],[12*d,7]]);
    for(let i=0;i<3;i++)r("#c3a6fa",(14+i*2)*d,3-i+lift,1,3);
    o(ink,6*d,13,4,2);o(gold,6*d,13,3,1);
    const x=8*d;
    r(ink,x-3,-14,7,12);r("#5864ae",x-2,-13,5,9);
    for(const h of [-14,-10]){r(ink,x-4,h-1,9,3);r(gold,x-3,h,7);r(white,x-1,h-2,3,2)}
    r(ink,x,-19,1,5);r(gold,x,-18,1,3);
  }
  o(ink,0,1,14,13);o("#5f4c9e",0,1,13,12);o("#9075d3",-1,0,12,11);
  o("#ebac89",0,6,8,6);o(white,0,6,7,5);
  for(const d of sides){
    o(ink,d*6,-1,7,7);o("#ebb568",d*6,-1,6,6);o("#fff2bf",d*6,-1,5,5);
    r("#b47875",d*4-1,8,3,1);
  }
  face(p,-1,6,b,t);
  q(ink,[[-3,1],[3,1],[0,6]]);q(gold,[[-2,1],[2,1],[0,5]]);
  r(white,0,1);
}

function hare(p:Pen,b:Boss,t:number) {
  const {oval:o,rect:r,line:l}=p;
  for(const d of sides) {
    const tilt=round(Math.cos(t*4+d));
    o(ink,d*6,-11,4,9);o("#ffdeb0",d*6,-11,3,8);
    o("#f2847e",d*6+tilt,-12,1,5);
    o(ink,d*8,13,5,3);o(white,d*8,13,4,2);
    o(ink,12*d,5,4,5);o("#d77a40",12*d,5,3,4);o(gold,12*d,4,3,3);
    r(ink,12*d-1,3,3,3);r(white,12*d,4);
  }
  o(ink,0,-2,13,11);o("#e3a580",0,-2,12,10);o(white,-1,-3,11,9);
  face(p,-4,6,b,t);
  o(ink,0,8,9,9);o("#b1493e",0,8,8,8);o(gold,0,8,7,7);
  o("#483258",0,8,6,6);o("#fff5cc",0,8,5,5);
  for(let i=0;i<4;i++)r("#a75253",5*Math.cos(i*tau/4),8+5*Math.sin(i*tau/4));
  l(ink,0,8,round(4*Math.sin(t*3)),8-round(4*Math.cos(t*3)));
  l("#ba3c65",0,8,round(3*Math.sin(t*.5)),8-round(3*Math.cos(t*.5)));
  r("#f99645",0,8);
  r(ink,6,-12,9,4);r("#df4a61",7,-11,7,2);r(gold,10,-12,1,4);
}

function durian(p:Pen,b:Boss,t:number) {
  const {oval:o,rect:r,poly:q}=p;
  for(let i=0;i<15;i++){
    const a=tau*i/15+Math.sin(t*2)*.06;
    const point=(n:number,da=0):[number,number]=>[round(n*Math.cos(a+da)),round(n*Math.sin(a+da))];
    q(ink,[point(11,-.34),point(19),point(11,.34)]);
    q("#8da93b",[point(11,-.25),point(17),point(11,.25)]);
    q("#e1fb79",[point(11,-.18),point(16),point(11)]);
  }
  o(ink,0,1,15,14);o("#689240",0,1,14,13);o("#add648",-1,0,13,12);
  o("#874d35",0,1,11,10);o("#ffae45",0,1,10,9);o("#ffe371",-1,0,9,8);
  o(white,-6,-5,2,1);r("#fff2a2",-8,-4,1,3);
  face(p,0,5,b,t);
  q(ink,[[-7,-9],[-10,-18],[-4,-15],[0,-20],[4,-15],[10,-18],[7,-9]]);
  q(gold,[[-6,-10],[-8,-16],[-3,-13],[0,-18],[3,-13],[8,-16],[6,-10]]);
  r("#fc813d",-6,-11,13);r(white,-5,-12,11);
  o("#bf374e",0,-13,1,2);r(peach,0,-14);
}

function jelly(p:Pen,b:Boss,t:number) {
  const {oval:o,rect:r}=p;
  for(let j=-2;j<=2;j++){
    const sy=10+round(Math.sin(t*3+j)*2)+(2-Math.abs(j))*2;
    for(let i=0;i<sy;i++){
      const x=j*5+2*Math.sin(t*4+j+i*.37), y=3+i;
      r(ink,x-2,y,5,3);r(j%2?"#7695f2":"#58ddd9",x-1,y,3,2);
      r("#eefffd",x-1,y,1,1);
      if(i===sy-1){o(ink,x,y,2,2);o(j%2?peach:gold,x,y,1,1)}
    }
  }
  o(ink,0,-4,15,12);o("#564097",0,-4,14,11);o("#5184da",0,-6,13,9);
  o("#5de4ee",-1,-7,12,7);o("#bffff2",-4,-10,6,3);
  for(let j=-2;j<=2;j++){
    const x=j*6,y=4-Math.abs(j);
    o(ink,x,y,4,4);o("#54c0e7",x,y,3,3);o("#b0faf7",x,y,2,2);
  }
  o("#52c0dc",0,-3,13,7);o("#7cf5ed",-1,-4,12,6);
  o(white,-8,-10,2,1);r(white,-6,-12,3);
  face(p,-3,6,b,t);
  for(const d of sides){o(ink,d*13,-7,2,2);o(gold,d*13,-7,1,1)}
}

function dragon(p:Pen,b:Boss,t:number) {
  const {oval:o,rect:r,poly:q,line:l}=p;
  const lift=round(Math.cos(t*8)*3);
  for(const d of sides){
    q(ink,[[7*d,10],[14*d,-2],[21*d,-7+lift],[19*d,2+lift],[21*d,6+lift],[16*d,5+lift],[16*d,10+lift]]);
    q("#dc467d",[[8*d,9],[14*d,0],[20*d,-5+lift],[17*d,2+lift],[19*d,4+lift],[15*d,3+lift],[15*d,8+lift]]);
    l(gold,d*11,6,d*18,lift-2);
    o(ink,7*d,13,4,3);o("#db466b",7*d,13,3,2);r(gold,d*7-1,14,3);
  }
  o(ink,0,6,11,10);o("#c93067",0,6,10,9);o("#ffbc68",0,8,6,6);
  for(let i=0;i<3;i++)r("#f37a52",-4+i,9+i*2,9-i*2);
  for(const d of sides){
    q(ink,[[4*d,-9],[8*d,-19],[10*d,-14],[15*d,-17],[13*d,-9],[7*d,-6]]);
    q(gold,[[6*d,-9],[8*d,-16],[10*d,-12],[14*d,-15],[12*d,-10],[7*d,-7]]);
    o(ink,12*d,-5,4,5);o("#ed4771",12*d,-5,3,4);r("#ffb65a",13*d,-6,1,4);
    const a=t*2+d;
    for(let i=0;i<6;i++){
      const angle=a+i*tau/6;
      r(i%2?white:gold,d*14+Math.cos(angle)*4,-16+Math.sin(angle)*4,1,2);
    }
  }
  o(ink,0,-3,14,11);o("#ca345f",0,-3,13,10);o("#ff6982",-1,-4,12,9);
  o("#ff9586",-3,-5,9,6);o("#ffdf98",0,2,10,5);
  face(p,-3,6,b,t);
  q("#faffef",[[-5,1],[-3,1],[-4,4]]);q("#faffef",[[5,1],[3,1],[4,4]]);
  o(ink,0,-11,3,3);o(gold,0,-11,2,2);o("#ff5867",0,-11,1,1);r(white,0,-12);
  for(const d of sides){
    for(let j=0;j<13;j++) r(gold,d*(8+j),2+Math.sin(j*.42+t*4)*2,1,1);
  }
}

const portraits=[hotpot,owl,hare,durian,jelly,dragon];

function glint(p:Pen,x:number,y:number,color:string,n=2) {
  p.rect(color,x-n,y,1+2*n);
  p.rect(color,x,y-n,1,1+2*n);
  p.rect(white,x,y);
}

export function drawBoss(c:Context,level:number,b:Boss,t:number,reduced:boolean,preview=false) {
  c.save();
  c.translate(preview?378:round(b.x),preview?119+round(Math.sin(t*2.5)*4):round(b.y));
  const p=brush(c), {rect:r,oval:o}=p;
  const hue=leaders[level].color, hot=b.phase===2;
  const glow=c.createRadialGradient(0,0,10,0,0,62);
  glow.addColorStop(0,hot?"#ff5555a6":hue+"ac");glow.addColorStop(1,"#fff1b900");
  c.fillStyle=glow;c.fillRect(-62,-62,124,124);
  for(let i=0;i<10;i++){
    const a=i*tau/10+t*.72, radius=37+7*Math.sin(t*3+i)+b.clear*24;
    glint(p,Math.cos(a)*radius,Math.sin(a)*radius,hot?"#ff8b45":hue,1+i%2);
  }
  if(!preview && b.shell.some(Boolean)){
    // Cyan and rose orbit on their respective halves until each player hits.
    b.shell.forEach((n,id)=>{
      if(!n)return;
      const color=magic[id];
      const rad=43+round(1.4*Math.sin(t*3));
      // Outline first, then colour, so neighbouring dots do not erase the arc.
      for(const outline of [true,false])for(let j=0;j<146;j++){
        if((j+Math.floor(t*13))%22>17)continue;
        const a=(j/146-.5)*3.02+Math.PI*(1-id);
        const x=rad*Math.cos(a),y=rad*Math.sin(a);
        if(outline)r(ink,x-1,y-1,4,4);
        else r(color,x,y,2,2);
      }
      for(let j=0;j<n;j++){
        const x=rad*(2*id-1), y=(j-(n-1)/2)*12;
        o(ink,x,y,5,5);o(color,x,y,4,4);glint(p,x,y,white);
      }
    });
  }
  c.save();
  if(b.flash && !reduced)c.translate(round(Math.sin(b.flash*73)*3),-1);
  if(!b.hp) c.globalAlpha=Math.max(.1,1-b.clear*.95);
  c.scale(2,2);
  portraits[level](p,b,t);
  c.restore();
  if(b.flash>.055 && !reduced) {
    o("#fffee540",0,0,29,28);
    glint(p,-16,-14,white,6);
    glint(p,11,14,gold,4);
  }
  if(b.warning>0){
    const y=-48;
    o(ink,0,y,8);o("#ff464f",0,y,7);
    r(white,-1,y-5,3,6);r(white,-1,y+3,3,2);
  }
  c.restore();
}

function critter(p:Pen,e:Battle["foes"][number],t:number) {
  const {rect:r,oval:o,poly:q}=p;
  const beat=round(4*Math.sin(11*t)), pink=e.kind==="puff";
  if(e.kind==="bat")for(const d of sides){
    q(ink,[[4*d,-2],[15*d,-6+beat],[13*d,3+beat],[10*d,1+beat],[7*d,5+beat],[4*d,3]]);
    q("#ae74ec",[[4*d,-1],[14*d,-5+beat],[12*d,1+beat],[10*d,beat],[7*d,3+beat],[4*d,2]]);
    q(ink,[[d,-4],[7*d,-12],[6*d,-3]]);
  }
  if(e.kind==="wisp"){
    o("#f9c37c42",0,0,13);
    q(ink,[[-6,1],[-3,-13],[1,-9],[6,-14],[7,-2]]);
    q("#ffbe56",[[-5,1],[-3,-11],[1,-7],[5,-11],[6,-2]]);
    glint(p,-6,-10+beat,white,1);
  }
  o(ink,0,0,pink?10:8,8);
  o(e.flash?white:pink?"#c03f6e":e.kind==="bat"?"#8355cf":"#dc593d",0,0,pink?9:7,7);
  o(e.flash?white:pink?"#ff8e9e":e.kind==="bat"?"#be98ff":"#ffbe56",-1,-2,pink?8:6,5);
  if(pink) {o(white,-4,-5,2,1);r(white,0,-5,2)}
  if(e.kind==="wisp" && e.wait<.51)o(white,0,0,6,5);
  for (const d of sides) {
    r(ink,d*3-1,-2,3,5);r(white,d*3-1,-2,1,2);
    r(ink,d*3-1,-3,3);r(ink,2*d,-2);
  }
  r(ink,-1,3,3);
  if(!pink && e.hp) {
    r(ink,-6,9,13,4);r("#fb7774",-5,10,5,2);r(e.hp>1?"#fb7774":"#674167",1,10,5,2);
  }
}

export function enemies(c:Context,f:Battle,level:number,t:number,reduced:boolean,offset:number) {
  if (f.boss) drawBoss(c,level,f.boss,t,reduced);
  const p=brush(c);
  for(const e of f.foes) {
    if(!e.hp || e.x<offset-24 || e.x>offset+504)continue;
    c.save();c.translate(round(e.x),round(e.y));critter(p,e,t);c.restore();
  }
}

function fruit({oval:o,rect:r,line:l}:Pen,x:number,y:number) {
  o(ink,x,y,7);o("#e77b34",x,y,6);o("#ffcc52",x,y-1,4);
  r(ink,x-1,y-8,2,3);l("#9bec68",x,y-6,x+5,y-9);
  r("#74bd51",x+2,y-7,4,2);r(white,x-3,y-4,2,2);
}

export function shots(c:Context,f:Battle,t:number) {
  const p=brush(c),{rect:r,oval:o}=p;
  for(const s of f.shots){
    const x=round(s.x),y=round(s.y);
    if(s.wave){
      for(let j=-1;j<=1;j++){
        const h=9+round(Math.sin(t*16+j)*3)+(j===0?6:0);
        o(ink,x+j*8,y,7,h);o("#ff5546",x+j*8,y,6,h-1);o(gold,x+j*8,y+2,4,h-4);
        glint(p,x+j*8,y-h,white,1);
      }
      continue;
    }
    const color=s.side===2?"#ff713d":magic[s.side];
    for(let k=3;k>=1;k--){
      const dx=x-k*s.vx*.016,dy=y-k*s.vy*.016;
      o(color+(k===3?"61":"aa"),dx,dy,4-k);
    }
    if(s.side===2 && f.boss && Math.abs(s.vx)<.001 && s.vy>0){
      fruit(p,x,y);
    } else if(s.side===2){
      o(ink,x,y,7);o("#ff4c53",x,y,6);o("#ffba59",x,y,4);glint(p,x,y,white,4);
    } else {
      r(ink,x-5,y-2,11,4);
      for(const d of sides) {o(ink,x+2*d,y-2,3);o(color,x+2*d,y-2,2)}
      for(let j=0;j<6;j++){
        r(ink,x-5+j,y+j,11-2*j);
        if(j<4) r(color,x-4+j,y+j,9-2*j);
      }
      r(white,x-3,y-3,2,2);r(white,x,y+1);
    }
  }
}

// The bands use the same world coordinates as the damaging zones.
export function warning(c:Context,b:Boss,t:number,reduced:boolean) {
  if(!(b.active||b.warning) || !b.marks.length)return;
  const p=brush(c),{rect:r,oval:o,line:l}=p;
  const hit=b.active>0 && b.attack!=="swoop";
  const progress=b.warning ? 1-b.warning/tellTime(b):1;
  const color=hit?"#ffed9d":"#ff8071";
  function band(x:number,y:number,w:number,h:number,vertical=false){
    c.save();
    c.beginPath();c.rect(x,y,w,h);c.clip();
    r(hit?"#fc2d579c":"#86113685",x,y,w,h);
    const shift=reduced?0:round(t*28)%20;
    // The pixel brush paints each dot. Clip before rasterizing so the eight
    // narrow fruit lanes don't cost eight full-screen hatch patterns.
    for(let i=-270;i<w;i+=20){
      const dx=i+shift, start=Math.max(0,-dx), end=Math.min(h-1,w-1-dx);
      if(end>=start)l(hit?"#ff9350":"#ffb78485",x+dx+start,y+start,x+dx+end,y+end);
    }
    if(vertical){
      for(const d of [x,x+w-2])r(color,d,y,2,h);
      r(hit?white:"#ff5246a6",x+w/2-2,y,4,h*progress);
    } else {
      for(const d of [y,y+h-2])r(color,x,d,w,2);
      if(b.attack!=="tide")r(hit?white:"#ff5246a6",x+w*(1-progress),y+h/2-1,w*progress,3);
    }
    c.restore();
  }
  function badge(x:number,y:number){
    o(ink,x,y,7);o("#e52c4c",x,y,6);r(white,x-1,y-4,3,5);r(white,x-1,y+2,3,2);
  }
  function chevron(x:number,y:number,dir:number){
    for(const d of sides)for(let i=0;i<5;i++){
      r(ink,x-dir*i-2,y+d*i-2,5,5);
    }
    for(const d of sides)for(let i=0;i<5;i++)r(gold,x-dir*i-1,y+d*i-1,3,3);
  }
  switch (b.attack){
    case "rain": case "seeds":{
      const radius=b.attack==="rain"?20:13;
      for(const x of new Set(b.marks)){
        band(x-radius,0,radius*2,237,true);
        if(b.attack==="seeds")fruit(p,x,59);
        else badge(x,59);
      }
      break;
    }
    case "clock": for(const y of b.marks){
      band(0,y-22,480,44);
      o(ink,21,y,10);o(gold,21,y,8);o(ink,21,y,7);
      l(white,21,y,21+6*Math.sin(progress*tau),y-6*Math.cos(progress*tau));
      l(white,21,y,25,y);
    } break;
    case "tide": {
      const y=b.marks[0];
      band(0,y,480,236-y);
      for(let x=0;x<480;x+=6)r(hit?white:"#8df8ff",x,y+round(Math.sin(x*.12+(reduced?0:t*5))*2),6,3);
      badge(21,215);break;
    }
    case "wave":
      band(0,201,480,34);badge(21,218);
      for(let x=84;x<480;x+=90){
        chevron(x,218,-1);
        if(b.phase===2)chevron(x+10,218,-1);
      }
      break;
    case "swoop": {
      const y=b.marks[0];
      band(0,y-35,427,70);badge(21,y);
      for(let x=84;x<355;x+=84){
        chevron(x,y-11,-1);chevron(x,y+11,1);
      }
      break;
    }
    case "fan": case "nova":{
      for(const angle of rays(b)){
        const dx=Math.cos(angle),dy=Math.sin(angle);
        for(let i=46;i<150;i+=9) {
          const x=b.x+i*dx,y=b.y+i*dy;
          o(ink,x,y,2);o(i<50+progress*100?gold:color,x,y,1);
        }
      }
      break;
    }
  }
}
