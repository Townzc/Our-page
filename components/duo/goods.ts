import type { Pickup } from "./routes";

const ink = "#251937";
const colors: Record<string,string> = {
  "#":ink, a:"#ffc951", y:"#fff0ac", o:"#d67e43", i:"#76e7ff", g:"#98dd7a", b:"#4494df",
  w:"#fffcef", c:"#2a669c", r:"#f3597c", p:"#ffb4c4", l:"#e0d5fb", v:"#7b6397", n:"#4b3855",
};
const charms = [
  ["...#########...", ".##wiwwwwiww##.", "#wibbbbbbbbiww#", "#ibwwbiwbiwbbb#", "#cibbbbbbbbbiw#", ".#ciiiwwwiiib#.", ".#bbcciibbbcb#.", "..#bbwbwbwbb#..", "...#cbcbbbc#...", "....#wwiib#....", "....#######...."],
  ["..####.####....",".#rr###wii#....","###############","#wllw#####wyyw#","#olv#wwibb#lll#","#nn#wiiccbb#nn#","#nn#ibn##cb#nn#","#nn#ic##ncb#nn#","#nn#bcccccb#nn#","#nnv#bbbbb#vnn#","#vvvv#####vvvv#","###############"],
  [".....#####.....","....#wpppp#....","...#wwpwwpp#...","...#wprwrrp#...","...#wprprrp#...","...#wppprrp#...","...#pwpprrr#...","...#pwppprr#...","...#ppprrrr#...","....###a###....","......#a#......","......#o#......",".......#......."],
  ["........###....",".......#og#....","...##..#o#.##..","..#ag##aa##gg#.",".##gygygygyga#.","#agyygyygyyga##",".#gyygyygggagg#","#gagyyggyaagag#",".#ggaggygagggo#","#gagggaaaggag#.",".##aggaaggag##.","...##gagag##...",".....#####....."],
  [".....#####.....","...##yywaa##...","..#pwppwpaap#..",".#wprppwpprop#.","#wprwppwppwrpo#","#prpwrpwpowpro#","#wppryrwoyrryo#",".#rppwyrwwppo#.","..#opprwrppo#..","...#oraaaoo#...","....#ypppo#....","....#######...."],
  ["......###......",".....#aya#.....","....#raarr#....","...#ryyrrpr#...","...#yyyaaar#...","...#yyaaaoo#...","..#wyyaaaooo#..","..#yyaaaaooo#..",".#wyaaaaaaooo#.","#wwyyyyyyyyyaa#","######ooo######","......###......"],
];
const items = {
  wing:["............###",".........###wi#",".......##wwiwi#",".....##wwiiii#.","....#wwiwwww##.","...#wiwwiii##..","..#wiwwww##....","..#iwwii##.....",".#iwii##.......",".#wi##.........","#i##...........","##............."],
  magnet:["####....####","#ww#....#ww#","#ii#....#ii#","#rr#....#rr#","#rp#....#rp#","#rp#....#rr#","#rp#....#rr#","#rrr####rrr#",".#rprrrrrr#.","..#rrrrrr#..","...######..."],
  shield:[".....###.....","..###iwi###..","##wwwiiiibb##","#wiiiwwiiibb#","#wiwwwwwwibb#","#wiiiwwiiibb#",".#iiiwwiibb#.",".#biiwwiibb#.","..#biiiiib#..","...#bbibb#...","....#bbb#....",".....###....."],
  key:["..####.........",".#iwwi#........","#iw##wi#######.","#wi##wiiwiiiii#","#ii##iibbbibib#",".#iiii####i#i#.","..####...#b#b#.","..........#.#.."],
};

type Ctx = CanvasRenderingContext2D;
function bitmap(c:Ctx, rows:string[], x:number, y:number, pink=false){
  const left=Math.round(x-rows[0].length/2),top=Math.round(y-rows.length/2);
  rows.forEach((row,j)=>{
    for(let i=0;i<row.length;i++){
      const cell=row[i];
      if(cell===".") continue;
      c.fillStyle=colors[pink && cell==="i"?"p":pink && cell==="b"?"r":cell];
      c.fillRect(left+i,top+j,1,1);
    }
  });
}
export function token(c:Ctx, level:number, x:number, y:number){
  bitmap(c,charms[level],x,y);
}
export function reward(c:Ctx, prize: Exclude<Pickup,"heart">, level:number,x:number,y:number) {
  const halo=c.createRadialGradient(x,y,1,x,y,15);
  halo.addColorStop(0,"#fff7bd");halo.addColorStop(1,"#fff7bd00");
  c.fillStyle=halo;c.fillRect(x-15,y-15,30,30);
  if(prize==="stamp")token(c,level,x,y);
  else if(prize==="pink"||prize==="blue")bitmap(c,items.key,x,y,prize==="pink");
  else bitmap(c,items[prize],x,y);
}
export function rain(c:Ctx,x:number,y:number,t:number) {
  const rows=[".....####.........","...##vvvl##.......","..#vlwwlvvv###....",".#vlllvvvvlllv#...",".#lvvvvvvvvvvv##..","##vvvvvvvvvvvvvv#.","#vvvv#vvvvvv#vvvv#","#nvvv#vvvvvv#vvvn#",".#nnvvv####vvvnn#.","..##############.."];
  bitmap(c,rows,x,y);
  for(let i=0;i<4;i++){
    c.fillStyle=i%2?"#89dfff":"#e5f7ff";
    c.fillRect(x-7+i*4,y+6+Math.floor((t*31+3*i)%6),2,3);
  }
}
