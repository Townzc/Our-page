import { newBattle } from "./battle";
import { brush, random, type Context } from "./brush";
import { newWorld } from "./game";
import { drawBoss } from "./monsters";
import { heart } from "./postcard";
import { stages } from "./routes";
import { drawScenery } from "./scenery";
import { drawHug } from "./sprites";

const ink="#211631", brass="#b56839", gold="#ffbc49", light="#ffe294", white="#fff8d7";

function sparkle(c:Context,x:number,y:number,n:number) {
  const {rect:r}=brush(c);
  r(gold,x-n,y,2*n+1);r(gold,x,y-n,1,2*n+1);
  r(white,x-1,y,3);r(white,x,y-1,1,3);
}

function cup(c:Context) {
  const {oval:o,rect:r,poly:q}=brush(c);
  c.save();c.translate(258,49);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    // Gold filigree handles and the two players' ribbons.
    q(ink,[[22,0],[34,3],[36,16],[52,21],[42,24],[45,31],[28,24]]);
    q(d===1?"#fa789e":"#5dcdec",[[24,1],[32,3],[34,17],[48,21],[40,23],[42,28],[29,23]]);
    for(const [col,w] of [[ink,13],[brass,11],[gold,9],[ink,6]] as const)o(col,20,-2,w,w+2);
    r(white,19,-13,5,2);
    c.restore();
  }
  r(ink,-6,7,13,19);r(brass,-4,8,9,16);r(gold,-4,13,6,10);r(white,-3,14,2,7);
  c.save();c.beginPath();c.rect(-21,-17,43,34);c.clip();
  for(const [col,w,h] of [[ink,19,22],[brass,17,20],[gold,14,18]] as const){
    o(col,0,-7,w,h);r(col,-w,-17,2*w+1,11);
  }
  c.restore();
  r(ink,-22,-21,45,9);r(gold,-20,-19,41,5);r(white,-20,-19,34,2);
  r(brass,13,-12,3,10);r(light,-14,-12,6,14);r(white,-14,-11,2,9);
  r(ink,-14,21,29,10);r(brass,-12,23,25,6);r(gold,-11,23,20,4);r(light,-9,23,11,3);
  r(ink,-19,28,39,8);r(gold,-17,30,35,4);r(white,-17,30,22,2);
  for(let i=0;i<5;i++)r(brass,-10+i*5,31,2,3);
  heart(c,-1,-3,2);
  sparkle(c,19,-18,5);sparkle(c,-15,27,4);
  c.restore();
}

// Six little stars flank the title. Each has a matching friend in the portrait.
function star(c:Context,x:number,y:number) {
  const {poly:q}=brush(c);
  c.save();c.translate(x,y);
  q(gold,[[0,-7],[2,-2],[7,-2],[3,2],[4,7],[0,4],[-4,7],[-3,2],[-7,-2],[-2,-2]]);
  q(white,[[0,-7],[0,1],[-7,-2],[-2,-2]]);
  c.restore();
}

function picture(c:Context) {
  const {rect:r,oval:o}=brush(c),rand=random(6302);
  c.save();c.beginPath();c.rect(16,16,484,226);c.clip();
  c.save();c.translate(16,16);c.scale(484/480,1);drawScenery(c,"fireworks",1.16);c.restore();
  r("#21153480",16,16,484,226);
  const glow=c.createRadialGradient(258,129,12,258,129,174);
  glow.addColorStop(0,"#ffb870cd");glow.addColorStop(.6,"#e373746b");glow.addColorStop(1,"#ea526500");
  c.fillStyle=glow;c.fillRect(16,16,484,226);
  for(let i=0;i<124;i++){
    const x=18+rand()*480,y=16+rand()*216;
    if(i%7===0)sparkle(c,x,y,2+i%3);
    else r([light,"#ff87aa","#8ce1ff",white][i%4],x,y,i%3+1,1+i%2);
  }
  for(let i=0;i<88;i++){
    const a=i*Math.PI/44;
    r(light,257+Math.cos(a)*103,163+Math.sin(a)*108,2,2);
  }
  // Their six former opponents now cheer for them together.
  const seats=[[62,132],[132,68],[140,185],[376,185],[384,68],[454,132]];
  seats.forEach(([x,y],level)=>{
    const boss=newBattle(newWorld(stages[level],0,0,0,true),"boss").boss!;
    Object.assign(boss,{x,y,shell:[0,0],hp:0});
    drawBoss(c,level,boss,1.1,true);
  });
  cup(c);
  for(const d of [-1,1]){
    heart(c,258+d*84,107,2);
    sparkle(c,258+d*66,81,4);
  }
  o(ink,258,244,96,23);o(brass,258,241,94,18);o(light,258,238,91,15);
  o("#d57279",258,238,85,13);o("#7e345b",258,231,52,5);
  c.save();c.translate(258,231);c.scale(4,4);drawHug(c,0,0,1.4);c.restore();
  c.restore();
}

export function makeTrophy():HTMLCanvasElement {
  const out=document.createElement("canvas");
  out.width=2064;out.height=1376;
  const c=out.getContext("2d")!;
  c.scale(4,4);c.imageSmoothingEnabled=false;
  const {rect:r,line:l,poly:q}=brush(c);
  r("#201a39",0,0,516,344);
  r(brass,15,15,486,228);
  picture(c);
  c.strokeStyle="#e4af6e";c.lineWidth=.8;c.strokeRect(7,7,502,330);
  for(const d of [-1,1]){
    for(const y of [7,337]){
      const x=258+d*251;
      r(ink,x-4,y-4,9,9);sparkle(c,x,y,5);
    }
    for(let i=0;i<3;i++)star(c,258+(123+20*i)*d,271);
    l(brass,258+d*183,271,258+d*231,271);
    for(let i=0;i<7;i++) {
      const x=258+d*(131+i*13), y=322-i*i*.68;
      if(i<6)l("#cc8956",x,y,x+d*13,322-(i+1)**2*.68);
      q(i%2?"#ca8447":light,[[x,y],[x+d*2,y-7],[x+d*11,y-15],[x+d*9,y-8]]);
      q(i%2?gold:"#ad6241",[[x,y],[x+d*7,y+3],[x+d*15,y+1],[x+d*7,y-1]]);
    }
  }
  const serif='"Songti SC","STSong","Noto Serif CJK SC",serif';
  c.textAlign="center";
  c.fillStyle=light;c.font="bold 22px "+serif;c.fillText("首领连战  ·  六连胜",258,279);
  c.fillStyle=white;c.font='15px "Kaiti SC",STKaiti,'+serif;c.fillText("小宝，往后的每一局，我都选你。",258,306);
  c.fillStyle="#e4af6e";c.font="italic 12px Georgia,serif";c.fillText("Our Atlas",258,327);
  return out;
}
