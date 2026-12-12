import { newBattle } from "./battle";
import { brush, random, type Context } from "./brush";
import { newWorld } from "./game";
import { token } from "./goods";
import { drawBoss } from "./monsters";
import { stages } from "./routes";
import { drawScenery } from "./scenery";
import { drawHug, drawSprite } from "./sprites";

const paper="#fff5da", gold="#bc8754", ink="#372841", rose="#ad4c59";
const cards = [
  { city:"CHONGQING", scene:0, x:225, time:5.2, bloom:"#ff938f" },
  { city:"GUIYANG", scene:2, x:147, time:1.8, bloom:"#b9baff" },
  { city:"SHANGHAI", scene:2, x:171, time:6.3, bloom:"#fda7cf" },
  { city:"KUALA LUMPUR", scene:2, x:315, time:3.8, bloom:"#a9ecbf" },
  { city:"KOTA KINABALU", scene:1, x:295, time:4.8, bloom:"#ffc074" },
  { city:"CHONGQING", scene:2, x:240, time:1.04, bloom:"#ff939c" },
];

export function heart(c:Context,x:number,y:number,n:number) {
  const {rect:r}=brush(c);
  ["011101110","122212221","132222221","122222221","012222210","001222100","000121000","000010000"].forEach((row,j)=>{
    for(let i=0;i<9;i++)if(row[i]!=="0")r(["",ink,"#ff5271",paper][+row[i]],x+(i-4)*n,y+(j-4)*n,n,n);
  });
}

// A string of small lanterns, wildflowers by the river and sand on the beach.
function foreground(c:Context,level:number) {
  const {rect:r,oval:o,line:l}=brush(c), rand=random(572+level);
  const beach=level===4;
  if(beach) {
    for(let i=0;i<480;i++){
      const y=207+4*Math.sin(i*.025)+2*Math.sin(i*.092);
      r("#fff3c3",i,y-2,1,42);
      r("#d79e85",i,y,1,42);
      r("#ffc796",i,y+2,1,42);
    }
    for(let i=0;i<380;i++)r(i%2?"#ffeabd":"#dc9272",rand()*480,216+rand()*25,2);
    // Two little hearts traced into the sand, catching the last of the sunlight.
    for(const x of [133,149])for(const d of [-1,1])for(let i=0;i<24;i++) {
      const a=i*Math.PI/23;
      const dx=x+d*10*Math.sin(a)**3, dy=224-4*Math.cos(a)+2*Math.cos(2*a);
      r("#fff1c8",dx,dy+2,2);r("#b96666",dx,dy,2,2);
    }
  } else {
    r(ink,0,217,480,24);
    for(let i=0;i<16;i++) {
      r("#96616b",0,219+i*2,480);
      r("#654460",0,220+i*2,480);
      l("#36233e",i*36-27,218,i*40-60,241);
    }
    for(let x=0;x<480;x++){
      const y=190-6*Math.cos(x*Math.PI/60);
      r("#251f38",x,y,1,2);
      if(x%12===6){
        o("#ffae7880",x,y+3,4);
        o("#ffbc68",x,y+3,2);o("#fff6cc",x,y+2,1);
      }
    }
    for(let x=0;x<=480;x+=120) {
      r(ink,x-3,180,7,38);r("#ae6563",x-2,183,2,34);
      r(ink,x-5,178,11,6);r("#db946d",x-4,179,9,2);
      o(ink,x,173,7);o("#ffbc68",x,173,6);o("#fff6c7",x,172,5);
      const glow=c.createRadialGradient(x,173,3,x,173,23);
      glow.addColorStop(0,"#ffde82b0");glow.addColorStop(1,"#ffa06100");
      c.fillStyle=glow;c.fillRect(x-24,149,48,48);
    }
  }
  for(const d of [-1,1]) for(let i=0;i<58;i++){
    const x=240+d*(240-rand()*83),y=244-(Math.abs(x-240)-157)*rand()*.38;
    const color=i%3===0?cards[level].bloom:i%3===1?paper:"#ffcf74";
    o(i%3?"#26465a":"#386065",x,y+6,7,9);
    l("#679c77",x,y,x-5*d,y+10);
    if(i<21)continue;
    r(color,x-3,y-1,7,3);r(color,x-1,y-3,3,7);
    r("#da6a51",x-1,y-1,3,3);r("#fff696",x,y);
  }
}

function portrait(c:Context,level:number) {
  const {x,time,scene}=cards[level], place=stages[level].sections[scene].scene;
  const {oval:o,rect:r}=brush(c);
  c.save();
  c.beginPath();c.rect(0,0,480,240);c.clip();
  drawScenery(c,place,time);
  if(level===3) {
    // A paper plane bound for our first overseas stop.
    const {poly:q}=brush(c);
    c.save();c.translate(-22,7);
    for(let i=0;i<104;i+=2)if(i%10<6)r(paper,i,89-.0033*i*i,2);
    q("#ffd7a5",[[99,52],[125,38],[110,60],[109,54]]);
    q(paper,[[99,52],[125,38],[109,54]]);
    q(paper,[[112,55],[125,38],[120,60]]);
    c.restore();
  }
  foreground(c,level);
  const last=level===5, gap=last?0:level===0?39:level===2?38:33;
  for(const side of [-1,1])o("#321e4080",x+gap*side,224,26,4);
  c.save();
  c.translate(x,223);c.scale(3,3);
  if(last) drawHug(c,0,0,1);
  else {
    drawSprite(c,0,-gap/3,0,level===3?-1:1,level===0||level===3?"walk":level===1?"cheer":"idle",.25,false,level===2?"recover":undefined);
    drawSprite(c,1,gap/3,0,-1,level===0||level===3?"walk":level===4?"idle":"cheer",.45);
    if(level===2)token(c,level,-3,-16);
  }
  c.restore();
  heart(c,x,104,3);
  if(last)for(const dir of [-1,1])heart(c,x+dir*59,138,2);
  const rand=random(210+level);
  for(let i=0;i<52;i++){
    const u=rand()*480,v=rand()*166;
    if(Math.abs(u-x)<70 && v>96)continue;
    const n=i%3;
    r(paper,u-n,v,n*2+1);r(paper,u,v-n,1,n*2+1);
  }
  c.restore();
}

function postage(c:Context,level:number) {
  const {rect:r}=brush(c);
  c.save();c.translate(426,51);c.rotate(.095);
  r("#23193870",-31,-36,66,78);
  r(paper,-32,-38,64,76);
  for(const d of [-1,1]){
    for(let i=-28;i<=28;i+=4)r(paper,i-1,d*38-2,3,5);
    for(let i=-34;i<=34;i+=4)r(paper,d*32-2,i-1,5,3);
  }
  r(ink,-29,-35,58,70);r(paper,-28,-34,56,68);r("#44345b",-27,-33,54,54);
  c.save();
  c.beginPath();c.rect(-27,-33,54,54);c.clip();
  c.translate(0,-5);c.scale(.5,.5);
  const boss=newBattle(newWorld(stages[level],0,0,0,true),"boss").boss!;
  Object.assign(boss,{x:0,y:0,shell:[0,0],hp:0});
  drawBoss(c,level,boss,.3,true);
  c.restore();
  c.textAlign="center";c.fillStyle=ink;
  c.font="bold 7px Georgia,serif";c.fillText(cards[level].city,0,30,47);
  c.restore();
  // Postal cancellation with our tiny sealed letter at the centre.
  c.save();c.translate(380,78);c.rotate(-.18);
  c.globalAlpha=.8;
  c.strokeStyle=ink;c.lineWidth=1.6;
  for(const rad of [16,20]) {
    c.beginPath();c.arc(0,0,rad,0,Math.PI*2);c.stroke();
  }
  for(const y of [-5,0,5]){
    c.beginPath();c.moveTo(-20,y);
    c.bezierCurveTo(-32,y+8,-40,y-8,-53,y);c.stroke();
  }
  r(ink,-10,-6,21,13);r(paper,-9,-5,19,11);
  for(let i=0;i<9;i++)for(const d of [-1,1])r(rose,(9-i)*d,-5+i*.7,1,2);
  heart(c,0,1,1);
  c.restore();
}

// Four physical pixels per cell; draw the type at print resolution.
export function makePostcard(level:number):HTMLCanvasElement {
  const stage=stages[level], out=document.createElement("canvas");
  out.width=2064;out.height=1376;
  const c=out.getContext("2d")!;
  c.scale(4,4);c.imageSmoothingEnabled=false;
  const {rect:r,line:l}=brush(c),rand=random(524);
  r(paper,0,0,516,344);
  for(let i=0;i<18000;i++)r(i%2?"#bf855515":"#fffef653",516*rand(),344*rand(),1,1);
  c.strokeStyle=gold;c.lineWidth=.6;c.strokeRect(8,8,500,328);
  r(ink,17,16,482,242);
  c.save();c.translate(18,17);
  portrait(c,level);postage(c,level);
  c.restore();
  const serif='"Songti SC","STSong","Noto Serif CJK SC",serif';
  const title=stage.city+"  ·  "+stage.title;
  c.fillStyle=ink;c.font="bold 19px "+serif;c.fillText(title,23,288);
  c.fillStyle="#714452";c.font='14px "Kaiti SC",STKaiti,'+serif;c.fillText(stage.caption,23,317,321);
  l("#d9b381",356,272,356,321);
  c.save();c.translate(379,296);c.scale(2,2);token(c,level,0,0);c.restore();
  c.textAlign="center";
  c.font="italic 20px Georgia,serif";c.fillStyle=ink;c.fillText("Our Atlas",448,294);
  c.font="bold 9px "+serif;c.fillStyle=rose;c.fillText("奔 向 你   ·   0"+(level+1)+" / 06",448,311);
  return out;
}
