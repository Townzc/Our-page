import { brush, type Context } from "./brush";
import type { Scene } from "./routes";

const { sin, cos, round } = Math;
type Random = () => number;
const lamp = "#ffdf93", amber = "#ffad62", ivory = "#fff3d2";
const ink = "#2e2850", blue = "#3f4774", lavender = "#9d93b0";

function skyline(c: Context, rand: Random, palette: string[], dense = false) {
  const {rect} = brush(c);
  for (let n=0;n<3;n++) {
    for (let x=-5;x<480;) {
      const w = 8 + round(rand()*16);
      const h = (dense ? 58 : 25) + rand()*50 - n*12 - 18*sin(x/145);
      const y = round(194-h);
      rect(palette[n],x,y,w,h);
      rect(palette[n+1],x,y,.28*w,h);
      if (rand()>.65) rect(palette[n],x+.38*w,y-6,3,6);
      if (n>0) for (let a=2;a<h;a+=4) {
        for(let b=2;b<w-1;b+=4) if(rand()>.61) rect(rand()>.25?"#ffe69a80":"#ff919482",x+b,y+a,2);
      }
      x+=w-1;
    }
  }
}

function trees(c: Context, rand: Random, x: number, y: number, w: number, h: number, green=false) {
  const {rect, oval} = brush(c);
  const colors = green ? ["#256071","#438379","#78ac79","#b2cd7d"] : ["#2a2c52","#39436a","#5a6085","#997399"];
  for(let i=0;i<w;i+=4){
    const top = y-2-rand()*h;
    rect(colors[0],x+i,top,5,y-top);
    for(let j=3;j>=0;j--) oval(colors[j],x+i+rand()*5,top+5-j*2,7,5);
  }
}

function clock(c: Context, x: number, y: number, size: number) {
  const {oval,line,rect} = brush(c);
  oval(ink,x,y,size+2);
  oval(lamp,x,y,size+1);
  oval(ivory,x,y,size);
  for (let i=0;i<12;i++) rect(ink,x+cos(i*Math.PI/6)*(size-1),y+sin(i*Math.PI/6)*(size-1));
  line(ink,x,y,x+size*.4,y-size*.5);
  line(ink,x,y,x-size*.6,y-size*.4);
}

function riverside(c: Context, rand: Random, scene: Scene) {
  const {rect,line,poly} = brush(c);
  const day = scene === "train";
  const shadow = day ? "#316377" : "#594670", wall = day ? "#69948e" : "#977897";
  for (let j=0;j<2;j++) {
    for(let x=0;x<480;x++){
      const h = 70-34*j+cos(x/70+j)*20+sin(x/25)*7+rand()*2;
      rect(day?["#88b6a2","#729f97"][j]:["#c78395","#a66d8b"][j],x,194-h,1,h);
    }
  }
  skyline(c,rand,day?["#a8c6a6","#88b4a7","#689395","#48768a"]:["#bc8699","#976f91","#69608b","#534679"],true);
  if (day) {
    // Recessed rail station through the apartment facade.
    for(const [x,t,w] of [[316,52,58],[257,31,73],[194,44,71],[119,69,62]]) {
      rect("#f6d7a6",x,t,w,184-t);
      rect(shadow,x+w-13,t,14,185-t);
      rect("#b98a82",x-1,t-2,w+3,4);
      rect("#ffe1ac",x+7,t-7,w-25,6);
      for(let j=t+5;j<165;j+=9){
        rect("#c18f79",x,j+6,w-13);
        for(let u=x+3;u<=x+w-19;u+=8) {
          rect(rand()>.26?"#6e7b80":"#b79076",u,j,5,6);
          rect("#9bb3b1",u,j,2,4); rect("#f9d4a0",u-1,j+5,7);
        }
        if(j<108)rect("#53828a",x+w-10,j,7,5);
      }
    }
    rect(shadow,35,133,408,8); rect("#bdab9b",35,133,406,3);
    for(let i=36;i<473;i+=68){ rect(shadow,i,141,11,52);rect("#b89b91",i,141,4,44) }
    rect(ink,184,107,161,27); rect("#41516b",189,110,150,22);
    rect("#ffcca5",181,101,164,6); rect(shadow,181,107,164,4);
    trees(c,rand,-5,193,490,40,true);
    return;
  }
  if (scene === "quay") {
    // Glass towers and the long sky conservatory at Chaotianmen.
    for(const [x,y,w] of [[95,98,31],[126,71,29],[335,96,29],[366,119,24],
      [162,47,36],[207,60,35],[249,60,35],[291,47,36]]) {
      poly("#494070",[[x,y],[x+w,y-5],[x+w+7,186],[x-5,186]]);
      for(let j=y;j<185;j+=3) {
        const t=(j-y)/(185-y);
        rect("#89799b",x-4*t,j,w+8*t,2);
        rect("#73618e",x-4*t,j,w*.3,2);
        rect("#ffbf9b",x-4*t,j,2,2);
        if(rand()>.62) rect(lamp,x+w*.4,j,w*.4);
      }
      line(amber,x,y-1,x+w,y-6);
    }
    rect(ink,146,84,195,19);
    rect("#e99f92",146,85,195,12);
    for(let x=149;x<340;x+=6) {
      rect("#846287",x,86,5,10);
      rect(lamp,x,86,5,2);
    }
    line(ivory,147,85,339,85);
    rect(ink,81,178,328,14);
    for(let i=0;i<18;i++) {
      const x=87+i*18;
      poly("#b07c94",[[x,179],[x+11,157],[x+17,179]]);
      line(lamp,x,179,x+11,157);
    }
  } else {
    for (let x=-2;x<465;x++) {
      const y=round(120-72*sin((x+15)/490*Math.PI));
      rect(shadow,x,y,1,5);
      rect(amber,x,y);
      if(x%10===0)rect(wall,x,y+4,1,135-y);
    }
    rect(shadow,0,137,480,7);
    rect(lamp,0,137,480,1);
    for(const x of [26,422]) { rect(shadow,x,143,22,50); rect(wall,x,143,7,50); }
    for(let x=-10;x<500;x++) {
      const y=round(27+x*.2-((240-x)/63)**2);
      rect(ink,x,y);rect(ink,x,y+3);
    }
  }
  trees(c,rand,0,194,480,13);
}

function oriental(c: Context, rand: Random, scene: Scene) {
  const {rect,line,oval,poly} = brush(c);
  const garden = scene === "garden", dark = garden ? "#59304c" : "#29435b";
  const red = garden?"#a44449":"#a75b4d";
  if (!garden) {
    for (let x=0;x<480;x++) {
      const y=102+sin(x*.016)*26+sin(x*.046)*6+rand()*2;
      rect("#8dbfa6",x,y,1,194-y);
    }
  }
  skyline(c,rand,garden?["#d08b8d","#b47986","#855879","#68496a"]:["#a0b7af","#779ca4","#5b8194","#436b7c"]);
  trees(c,rand,0,190,480,32,!garden);
  function pagoda(cx:number,base:number,layers:number,span:number) {
    for(let i=0;i<layers;i++){
      const level=base-i*32, w=span-i*5;
      rect(dark,cx-w,level-33,w*2,33);
      for(let x=cx-w+3;x<cx+w-4;x+=7) {
        rect(red,x,level-27,5,24);rect(lamp,x+1,level-22,3,14);
        rect(dark,x,level-16,5,1);rect(amber,x+3,level-22,1,14);
      }
      rect("#ba5a4b",cx-w-3,level-7,w*2+6,6);
      rect(lamp,cx-w-4,level-8,w*2+8,1);
      rect(dark,cx-w-6,level-2,w*2+12,2);
      for(let x=cx-w-2;x<=cx+w+2;x+=7) rect(dark,x,level-8,2,6);
      const y=level-27;
      const peak=i===layers-1?27:14;
      poly(dark,[[cx-w-18,y-9],[cx-w-6,y-5],[cx-17,y-13],[cx,y-peak],
        [cx+17,y-13],[cx+w+6,y-5],[cx+w+18,y-9],[cx+w+6,y+1],[cx-w-6,y+1]]);
      for(const side of [-1,1]) {
        line("#d59760",cx,y-peak,cx+side*17,y-13);
        line("#dda462",cx+side*17,y-13,cx+side*(w+6),y-5);
        line(lamp,cx+side*(w+6),y-5,cx+side*(w+18),y-9);
        const xx=cx+side*(w+8);
        rect(ink,xx,y,1,12);oval("#e54f44",xx,y+6,3,4);rect(amber,xx-1,y+4,1,4);
      }
      rect("#df874e",cx-w-8,y-1,w*2+16);
      if(i===layers-1){rect(dark,cx-1,y-peak-9,3,10);oval(lamp,cx,y-peak-6,2)}
    }
  }
  if(garden) {
    pagoda(77,184,2,47);pagoda(308,158,2,68);pagoda(426,176,2,41);
    for(let i=0;i<5;i++){
      const x=65+i*68,y=169+(i%2)*11;
      rect(dark,x,y,72,5);rect(lamp,x,y-9,72,2);
      for(let k=0;k<72;k+=8)rect(red,x+k,y-8,2,23);
    }
    trees(c,rand,0,194,42,60);trees(c,rand,418,194,65,47);
  } else {
    rect("#b99a81",0,172,480,23);
    for (let i=0;i<7;i++) {
      const x=i*69+28;
      oval("#f0d2a7",x,195,27,21);oval("#436c76",x,195,24,18);
    }
    rect(dark,0,169,480,4);
    rect(ivory,0,161,480);
    for(let x=2;x<480;x+=10)rect("#e5c297",x,160,3,9);
    pagoda(228,168,3,48);pagoda(406,168,1,25);
    rect("#eee0b2",175,168,106,27);
    rect("#c39e7d",185,170,86,25);
    for(let x=179;x<275;x+=9) rect(dark,x,169,2,26);
  }
}

function guiyang(c:Context,rand:Random,palace:boolean) {
  const {rect,oval,poly,line} = brush(c);
  skyline(c,rand,["#645983","#534676","#363760","#24274c"]);
  if(!palace) {
    for(const x of [109,293]){
      poly("#262749",[[x,175],[x,43],[x+54,25],[x+96,47],[x+96,175]]);
      for(let i=0;i<37;i++) {
        const y=25+i*4, t=Math.sin(i/4);
        const color=i>14&&i<29?"#ff688a":i<10?"#ffedcd":"#aadcf9";
        line(color,x,y+18,x+54,y); line("#a894ca",x+54,y,x+96,y+22);
        line("#f5afad",x+18+t*10,y+13,x+43+t*10,y+4);
      }
      rect(blue,x-13,172,123,17);
      rect(lamp,x-13,172,123,2);
      for(let n=0;n<120;n+=6)rect(amber,x-12+n,175,3,7);
    }
  } else {
    function wing(x:number,y:number,w:number,h:number,roof:boolean){
      rect("#b2b9d7",x,y,w,h);
      rect("#8e8cb0",x+w-8,y,8,h);
      for(let v=y+3;v<y+h-9;v+=13){
        rect(ivory,x,v-2,w);
        for(let u=x+3;u<x+w-4;u+=6){
          oval("#484e7b",u+1,v+3,1,2);rect("#4c5371",u,v+4,3,6);
          rect(rand()>.5?"#f8ce97":"#91cced",u,v+5,1,4);
          rect("#fef0c6",u-1,v+2,1,8);
        }
      }
      if(roof) {
        poly(ink,[[x-3,y],[x+6,y-17],[x+w-7,y-17],[x+w+3,y]]);
        rect(lamp,x+5,y-18,w-11,2);
        for(let i=x+7;i<x+w-4;i+=12) {
          oval(ivory,i,y-7,3,3);rect("#d5cce2",i-3,y-7,7,7);
          rect(blue,i-1,y-8,3,6);rect(lamp,i,y-21,1,4);
        }
      }
      rect(ivory,x-2,y-1,w+4,2);
    }
    wing(78,113,324,74,false);
    wing(104,91,272,47,false);
    for(const pos of [111,318])wing(pos,82,50,69,true);
    wing(178,68,124,71,true);
    wing(216,54,48,41,true);
    wing(228,37,24,30,false);
    rect(ivory,230,32,20,4);rect(lamp,239,22,2,12);
    wing(185,105,110,75,false);
    wing(45,135,74,53,true);wing(361,135,74,53,true);
    for(const pos of [147,291])wing(pos,113,42,63,true);
    rect(ink,222,140,36,39);oval(ink,240,141,17,15);
    for(let q=0;q<7;q++) rect(q%2?"#ceb5b6":"#fff0bd",220-q*2,169+q*3,40+q*4,3);
  }
  trees(c,rand,0,194,480,9);
  trees(c,rand,0,194,56,53);trees(c,rand,424,194,56,53);
}

function wukang(c:Context,rand:Random) {
  const {rect,oval,line,poly}=brush(c);
  skyline(c,rand,["#d8adac","#c59695","#a07081","#785d7d"]);
  // The curved brick prow and the long perspective of the balconies.
  poly("#a85c57",[[112,47],[148,42],[381,102],[381,180],[112,191]]);
  for(let x=108;x<=380;x++){
    const d=Math.max(0,x-188)/192;
    const top=round(46+d*63+Math.max(0,132-x)*.25);
    const bottom=round(191-d*11);
    const col=x<119?"#9d5659":x<143?"#c7715e":x<169?"#de8c67":x<188?"#ab6257":"#91515b";
    rect(col,x,top,1,bottom-top);
    rect("#643952",x,top-6,1,7);rect("#ffd49d",x,top-6);
    rect("#ceb0a0",x,top+4,1,10);
    rect("#c8a199",x,bottom-27,1,29);
    for(let i=0;i<5;i++)rect("#703e4d",x,top+15+i*(bottom-top-38)/5,1,2);
  }
  for(let x=113;x<378;){
    const scale=1-Math.max(0,x-185)/370;
    const top=round(46+Math.max(0,x-188)*63/192+Math.max(0,132-x)*.25);
    const bottom=round(191-Math.max(0,x-188)*11/192);
    const w=round(13*scale);
    for(let j=0;j<5;j++){
      const y=round(top+18+j*(bottom-top-38)/5);
      const h=round((bottom-top-38)/5)-4;
      rect("#4e3c55",x,y,w,h);rect("#bea3a2",x+1,y+1,w-2,h-3);
      rect("#67465a",x+w/2,y,1,h);
      rect("#67465a",x,y+3,w);
      if(rand()>.55) {
        rect("#64394e",x-2,y+h-4,w+5,6);
        for(let a=0;a<w+4;a+=3)rect("#e09a77",x-1+a,y+h-3,1,4);
        rect("#f2b387",x-2,y+h+2,w+6);
      }
    }
    oval("#644658",x+w/2,bottom-15,w/2|0,6);
    rect("#654657",x,bottom-15,w,16);rect(amber,x+1,bottom-15,w-3,10);
    x+=round(24*scale);
  }
  rect("#705773",0,189,480,6);
  line(lamp,85,190,375,181);
  for(const x of [31,75,400,453]) {
    rect(ink,x-3,109,7,83);
    for(let j=0;j<33;j++){
      const xx=x+rand()*78-39, yy=109+rand()*48;
      line(ink,x,167,xx,yy);
      oval(["#566369","#948b61","#a6985d","#aa674b","#d59358"][j%5],xx,yy,round(rand()*11)+6,9);
    }
  }
}

function malaysia(c:Context,rand:Random,scene:Scene){
  const {rect,oval,line,poly}=brush(c);
  const bright=scene==="square"||scene==="lagoon";
  const night=["#515884","#43517b","#303764","#23284d"];
  if (scene!=="lagoon") skyline(c,rand,bright?["#d7a29a","#b88e98","#936880","#6b546a"]:night,true);
  const dome=(x:number,y:number,r:number,teal=false)=>{
    oval(ink,x,y,r+1,r+1);oval(teal?"#377b99":"#be705a",x,y-1,r,r);
    for(let i=0;i<8;i++)line(teal?"#81c5cc":"#fac17d",x,y-r-1,x+r*cos(i*.5),y);
    rect(ink,x-1,y-r-9,2,9);rect(lamp,x-1,y-r-9,2,2);
    rect(teal?"#fff4ce":"#ffc582",x-r,y,r*2,3);
  };
  if (scene==="square") {
    for(let i=0;i<2;i++){
      const y=133+i*29;
      rect("#b36657",33,y,414,30);
      rect(ivory,31,y,418,3);
      for(let x=38;x<440;x+=15){
        oval("#ffdda8",x+5,y+13,7,8);oval("#684054",x+5,y+14,5,7);
        rect("#563952",x,y+13,11,14);rect(amber,x+1,y+13,8,12);
        rect("#ffe0a8",x-3,y+13,2,14);rect("#825055",x+5,y+13,2,13);
      }
    }
    for (const x of [109,240,371]){
      const center=x===240, h=center?56:98;
      dome(x,h,center?19:16);
      rect("#c28362",x-16,h+2,33,191-h);
      rect(ivory,x-19,h,39,4);
      for (let y=h+5;y<185;y+=27){
        rect("#e9a36e",x-17,y,35,4);
        for(let xx=x-14;xx<x+13;xx+=10){
          rect(ivory,xx,y+5,3,19);
          rect("#65405a",xx+3,y+7,6,14);
        }
      }
      if (center)clock(c,x,h+24,13);
    }
  } else if(scene==="kl"){
    for(let y=98;y<186;y++){
      const w=round(6+7*((y-98)/88)**2);
      rect(blue,211-w,y,2*w);rect(lavender,211-w+1,y,4);rect(lamp,211+w-3,y);
    }
    rect(ink,208,31,6,51);rect(ivory,210,18,2,57);
    for(let i=0;i<4;i++)rect("#ff6575",209,22+8*i,4,4);
    oval(blue,211,78,26,12);oval("#b093b0",211,75,27,11);
    for(let i=0;i<26;i+=4){
      const w=round(28-i*.68);
      rect(ink,211-w,76+i,2*w,4);rect(i%8?lamp:"#f78298",211-w,76+i,2*w,2);
    }
    for(let i=0;i<5;i++)rect(amber,196+i*6,67,3,7);
    rect("#ef9abb",206,45,11,21);
    for (let i=0;i<5;i++)rect(blue,203+i*3,46+i*4,17-i*4,2);
  } else if(scene==="petronas"){
    for (const x of [185,295]){
      rect(ivory,x-1,15,2,49);
      for(let n=0;n<5;n++){
        const w=n*2+1;
        rect("#86add2",x-w,22+n*4,w*2+1,4);
        rect(ivory,x-w,22+n*4,w*2);
      }
      for(let j=0;j<50;j++){
        const y=42+j*3,w=Math.min(37,11+Math.floor(j/6)*4);
        rect("#465585",x-w,y,2*w,3);
        rect("#cce2e4",x-w,y,w*2,1);
        rect("#93bee1",x-w,y,5,3);rect("#ceeaf4",x-w+1,y,2,3);
        rect("#7797bc",x+w-8,y,8,3);
        rect(ivory,x-7,y,12,1);
        if(rand()>.34)rect(lamp,x+rand()*w-4,y+1,4,1);
        if(j%6===0)rect("#fdf1cf",x-w-1,y,w*2+2);
      }
      rect("#b9cfdf",x-12,54,2,118);
      rect("#adcbe5",x+12,54,2,118);
    }
    line(ivory,203,135,238,108);line(ivory,277,135,242,108);
    rect(ink,205,100,70,9);rect("#acc3d4",205,101,70,7);rect(ivory,205,100,70,1);
    for(let x=206;x<275;x+=5)rect(blue,x,102,3,4);
    for(let x=170;x<=295;x+=29){rect(blue,x,166,25,29);rect(lamp,x,165,25,2)}
  } else {
    for(let x=0;x<480;x++){
      const y=155+sin(x/45)*9+rand()*2;
      rect("#679995",x,y,1,194-y);
    }
    trees(c,rand,0,194,480,26,true);
    dome(240,128,42,true); dome(158,151,16,true); dome(322,151,16,true);
    rect("#f8e1bf",98,150,284,43);rect(ivory,175,128,130,64);
    for(let x=103;x<375;x+=15){
      const y=x<176||x>303?157:136;
      rect("#70b1b2",x,y,10,189-y);
      poly(ivory,[[x,y],[x+10,y],[x+10,y+6],[x+5,y+1],[x,y+6]]);
      rect("#38849a",x,y+19,10,27);
      rect("#ffe5bc",x+3,y+21,3,19);
    }
    for(const x of [88,177,303,392]){
      const y=(x===88||x===392)?51:76;
      rect("#c8dcca",x-7,y,14,189-y);
      rect(ivory,x-5,y,7,189-y);dome(x,y,8,true);
      for(let v=y+5;v<166;v+=28){rect("#5e9c9c",x-9,v,18,4);rect(ivory,x-10,v,20,2)}
    }
  }
  trees(c,rand,0,194,480,scene==="lagoon"?1:12,bright);
}

function night(c:Context,rand:Random,tree:boolean){
  const {rect,line,oval,poly}=brush(c);
  if(!tree){
    for(let j=0;j<3;j++){
      const color=["#384775","#26365a","#132440"][j];
      for(let x=0;x<480;x+=3){
        const y=round(154+j*13+sin(x/44+j)*10-Math.max(0,Math.abs(x-240)-90)*.45);
        rect(color,x,y,3,195-y);
        oval(color,x,y,round(rand()*7+4),round(rand()*14+3));
      }
    }
    for(const x of [15,66,408,469]){
      rect("#172040",x-4,83,9,112);
      for(let i=0;i<47;i++){
        const xx=x+rand()*121-60,yy=38+rand()*83;
        line("#172040",x,159,xx,yy);
        oval(i%3?"#172844":"#193250",xx,yy,13,9);
        rect("#43737a",xx-3,yy-9,6,1);
      }
    }
    return;
  }
  skyline(c,rand,["#705680","#4d416e","#34345e","#282449"],true);
  for (const x of [29,367]) {
    rect(ink,x,29,85,157);
    for (let y=34;y<176;y+=6)for(let u=x+4;u<x+80;u+=6)
      rect(rand()>.8?"#ffd3a1":"#4a466b",u,y,3,2);
  }
  poly("#815969",[[154,189],[240,42],[326,189]]);
  for(let i=0;i<4100;i++){
    const y=40+rand()*148;
    const x=240+(rand()-.5)*(y-38)*1.16;
    rect([lamp,"#eda08b","#fff7de","#f5a3bd","#c07d75"][i%5],x,y);
  }
  for(const y of [65,95,134,171]){
    const span=(y-38)*.6;
    for(let i=-span;i<span;i++){
      rect(lamp,240+i,y+cos(i/span*1.5)*4,1,3);
      rect(ivory,240+i,y+cos(i/span*1.5)*4);
    }
  }
  for(const [x,y,r] of [[240,34,12],[230,108,6],[266,151,7],[207,158,6],[249,82,4]]){
    for(let j=0;j<5;j++)line(lamp,x+r*sin(j*1.257),y-r*cos(j*1.257),x+r*sin((j+2)*1.257),y-r*cos((j+2)*1.257));
    oval(ivory,x,y,round(r*.36));
  }
  trees(c,rand,0,194,480,8);
}

export function landmark(c:Context,scene:Scene,rand:Random) {
  if(scene==="train"||scene==="quay"||scene==="cable")riverside(c,rand,scene);
  if(scene==="tower"||scene==="garden")oriental(c,rand,scene);
  if(scene==="twins"||scene==="palace")guiyang(c,rand,scene==="palace");
  if(scene==="wukang")wukang(c,rand);
  if(["square","kl","petronas","lagoon"].includes(scene))malaysia(c,rand,scene);
  if(scene==="tree"||scene==="fireflies")night(c,rand,scene==="tree");
}

export function animatePlace(c:Context,scene:Scene,t:number) {
  const {rect,oval,line}=brush(c);
  if(scene==="train"){
    const a=round((t*47+207)%800-175);
    c.save();
    c.beginPath();
    c.rect(-48,104,232,32);c.rect(345,104,184,32);c.clip();
    for(let i=0;i<4;i++){
      const x=a-i*46;
      rect(ink,x-1,114,47,20);rect("#ffebc5",x,115,44,17);
      rect("#58b2c0",x,125,44,5);
      for(let j=x+2;j<x+42;j+=7)rect("#487187",j,117,5,7);
    }
    c.restore();
  } else if(scene==="cable"){
    const x=75+(t*21+143)%305,y=round(27+x*.2-((240-x)/63)**2);
    rect(ink,x-4,y,8,4);rect(ink,x-1,y,3,13);
    rect(ink,x-22,y+11,45,25);rect("#d45555",x-20,y+13,41,21);
    for(let j=0;j<5;j++)rect("#9ecbd9",x-18+j*8,y+15,6,10);
    rect(amber,x-20,y+29,41,2);
  } else if (scene==="fireflies" || scene==="tree" || scene==="wukang" || scene==="garden") {
    const glow=scene==="fireflies",snow=scene==="tree";
    const speed=snow?20:glow?0:13;
    for(let i=0;i<62;i++){
      const x=round((i*127+sin(t*.9+i)*15+540)%510)-14;
      const y=round((i*47+speed*t+sin(t*.6+i*2)*13+270)%230);
      if (glow) {
        if (sin(t*2+i)<-.4) continue;
        oval("#dfff6e19",x,y,5);oval("#dcff6744",x,y,2);
        rect("#fffd88",x,y,2,1);
      } else if(snow) rect("#fff8edb3",x,y,i%4?1:2);
      else line(scene==="wukang"?"#ffdb8eaa":"#ffd1e4ba",x,y,x+2,y+sin(t*2+i));
    }
  }
}
