// Each cell is a single game pixel. Faces, clothes and limbs move independently.
type Pose = "idle" | "walk" | "rise" | "fall" | "cheer";

const colors: Record<string, string> = {
  "#": "#241b31", b: "#352736", c: "#513844", d: "#875753", e: "#c58064",
  s: "#ffd2b6", a: "#ed947e", h: "#ffead0", r: "#ff827c", m: "#a04756",
  p: "#ed6889", f: "#ffacc3", t: "#ffdfac", w: "#fffaf4", v: "#bccce4",
  n: "#3a3757", i: "#626287", l: "#60485b",
};

type Tile = (ctx: CanvasRenderingContext2D, x: number, y: number, lean?: number) => void;

function pixels(rows: string[]): Tile {
  const runs: [string, number, number, number][] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      let end = x + 1;
      while (row[end] === row[x]) end++;
      if (colors[row[x]]) runs.push([colors[row[x]], x, y, end - x]);
      x = end;
    }
  });
  return (ctx, x, y, lean = 0) => {
    for (const [color, left, top, width] of runs) {
      ctx.fillStyle = color;
      ctx.fillRect(x + left + Math.round(lean * top / 6), y + top, width, 1);
    }
  };
}

const heads = [
  pixels([
    "........########......",
    ".....###ccccbbcc##....",
    "....#ccddccbbccccc##..",
    "...#cddcccbcbccddcc#..",
    "..#cdcceccbbcbcccdcc#.",
    ".#ccccccbbccbbccbccbc#",
    ".#cccbccbbbaa#bccbbcb#",
    "#bccbbccbaasssa#bcbcb#",
    "#bbcbccbaasssssa#b#bb#",
    ".#bbcbbaasssshhssbs#b#",
    ".#cbb#basscbssssbcs#b#",
    ".#bb#abasssssssssss#b#",
    ".#bbsaassssssssssss#a#",
    "..#bsassssssssssssss#.",
    "...#aaarrsssssssssrr#.",
    "....##asssssmssmsss#..",
    "......#asssssmmssss#..",
    ".......#aassssssss#...",
    "........##aasmss##....",
    "..........######......",
  ]),
  pixels([
    ".........######.......",
    ".......##dccccc##.....",
    ".....##dcccccccdc#....",
    "....#ddcccccbbccdc#...",
    "...#deccbccbaabccc#...",
    "...#dccbccbaasa#bcc#..",
    "..#dccbccbaasssa#bc#..",
    "..#ccbcbbaasssssa#bc#.",
    ".#ccbcbasssssssss#bb#.",
    ".#cbcbasssssssssss#b#.",
    ".#cbb#assssssssssssb#.",
    ".#cbs#assssssssssssb#.",
    ".#cbsaassssssssssssb#.",
    ".#cbbaassssssssssssb#.",
    ".#cbcbarrsssssssssrr#.",
    ".#cbbb#arrssmssmsrrb#.",
    "#ccbbb#asssssmmsss#b#.",
    "#cbb#bb##assssss##bb#.",
    "#cb#bbbbb#######bbb#..",
  ]),
];

const eyes = pixels(["##.....##", "w#.....w#", "##.....##", "bb.....bb"]);
const squint = pixels(["##.......##", "..##...##..", "##.......##"]);
const pout = pixels(["rrr.......rrr", ".f..smmms..f.", "....smfms...."]);
const pupils = pixels(["##.....##", "w#.....w#", "##.....##"]);
const blink = pixels(["##.....##"]);
const smile = pixels([".#.......#.", "#.#.....#.#"]);
const glasses = pixels([
  "..###.....###..",
  ".#w..#...#w..#.",
  "l.....l.l.....l",
  "#.....###.....#",
  "#.....#.#.....#",
  ".#...#...#...#.",
  "..###.....###..",
]);
const bow = pixels([".#...#.", "#p#.#p#", "#wf#fw#", "#pfptp#", ".##.##."]);
const locks = pixels([
  ".#cbccb#......#bbcb#",
  ".#cbccb#......#bbcb#",
  ".#cbcb#........#bcb#",
  "#ccbbc#........#bcb#",
  "#cbcb#.........#bcb#",
  "#bcb#..........#bcb#",
  "#bb#............#bb#",
  ".##..............##.",
]);

const tops = [
  pixels([
    "##aasaa##", "#w#aaa#w#", "#ww###ww#", "#wwwwwvw#",
    "#vwwwwnw#", "#vwwwnww#", "#vwwwwww#", "#vvvvwww#", "#########",
  ]),
  pixels([
    "##aasaa##", "#n#aaa#n#", "#n#fff#n#", "#in#f#ni#",
    "#nn#p#nn#", "#nn#f#nn#", "#ni#f#in#", "#n#fff#n#",
    "#pffpffp#", "#########",
  ]),
];
const arms = [
  pixels([".##.", "#as#", "#ss#", "#sh#", "#ss#", "#as#", ".##."]),
  pixels([".##.", "#in#", "#nn#", "#nn#", "#ff#", "#ss#", ".##."]),
];
const legs = [
  pixels(["####", "#nn#", "#nn#", "#in#", "#ww##", "#wvvw#", ".####"]),
  pixels(["####", "#aa#", "#ss#", "#ww#", "#ff##", "#fwvw#", ".####"]),
];

const raised = [
  pixels([".##.", "#as#", "#sh#", "#ss#", "#as#", "#sa#", ".##."]),
  pixels([".##.", "#sh#", "#ss#", "#ff#", "#in#", "#in#", ".##."]),
];

// All battle poses pivot around the same feet, including while carrying a partner.
type Motion = "wind" | "cast" | "recover" | "dash" | "hurt" | "down" | "help";
const reach = [
  pixels([".......##.", "......#hs#", "..#####ss#", ".#shhhss#", "#asssaa#.", ".######.."]),
  pixels([".......##.", "......#hs#", "..####fss#", ".#iinnfp#", "#innnnf#.", ".######.."]),
];
const kneel = [
  pixels([".#########", "#inn##nnnv#", "#nnn#in#www#", "####.######"]),
  pixels([".#########", "#ass##assv#", "#sff#ss#wpw#", "####.######"]),
];

export function drawSprite(
  ctx: CanvasRenderingContext2D, who: 0 | 1, x: number, y: number,
  facing: -1 | 1, action: Pose, time: number, ouch = false, motion?: Motion,
) {
  const girl = who === 1;
  const down = motion === "down", help = motion === "help", dash = motion === "dash";
  const start = motion === "wind", hit = motion === "cast", follow = motion === "recover";
  const hurt = motion === "hurt";
  const walk = action === "walk" && !motion;
  const cheer = action === "cheer";
  const rise = action === "rise";
  const fall = action === "fall";
  const stride = walk ? Math.round(Math.sin(time * 17) * 3) : 0;
  const breath = Math.sin(time * 3.6 + who * 1.4);
  const bounce = walk ? -Number(Math.abs(stride) > 1) : cheer ? -Number(Math.sin(time * 14) > 0) : 0;
  const bob = down ? 4 : help ? 2 : dash || start ? 1 : hurt ? -1 : bounce;
  const head = bob + (down ? 3 : help || dash || (action === "idle" && !motion && breath < -.4) ? 1 : 0);
  const lean = dash ? 4 : help ? 2 : hit || hurt ? -2 : start || down ? -1 : 0;
  const spread = walk ? 0 : 2;
  const step = walk ? Math.round(stride * 1.5) : rise ? 2 : fall ? 3 : 0;
  const wink = (time + who * 1.2) % 3.6 > 3.47;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y) - 32);
  ctx.scale(facing, 1);
  ctx.translate(-11, 0);
  if (girl) locks(ctx, 1 + lean, head + (fall || down || dash ? 15 : 17), dash ? -5 : walk ? bob - 1 : fall ? -2 : 0);
  if (down || help) kneel[who](ctx, 6, 28);
  else {
    legs[who](ctx, 9 + spread, 25 - (rise && !dash ? 3 : Math.max(0, -stride)), dash ? 3 : step);
    legs[who](ctx, 9 - spread, 25 - (dash || fall ? 2 : Math.max(0, stride)), dash ? -5 : -step);
  }
  if (!cheer && !hit && !help && !follow)
    arms[who](ctx, 15, 19 + bob, dash ? -6 : start ? -4 : fall ? 4 : rise ? 3 : -stride);
  tops[who](ctx, 7 + Math.sign(lean), 17 + bob);
  if (!cheer && (!fall || motion) && !hurt)
    arms[who](ctx, 5 + Math.sign(lean), 19 + bob, dash ? -7 : start ? 4 : hit || rise ? -4 : stride);
  ctx.save();
  ctx.translate(lean,0);
  heads[who](ctx, 0, head - (girl ? 0 : 1));
  if (ouch && !hurt && !down) {
    squint(ctx, 8, head + 10);
    pout(ctx, 7, head + 13);
  } else if (hurt || down) {
    squint(ctx, 8, head + 10);
    ctx.fillStyle = "#a04756";
    ctx.fillRect(12, head + 15, 3, 2);
  } else if (cheer) smile(ctx, 8, head + 10);
  else if (wink && !motion) blink(ctx, 9, head + 12);
  else if (girl) pupils(ctx, 9, head + 10);
  else eyes(ctx, 9, head + 10);
  if (girl) {
    glasses(ctx, 6, head + 8);
    bow(ctx, 1, head + 6);
  }
  ctx.restore();
  if (hit || help || follow) reach[who](ctx, hit ? 14 : 13, help ? 21 : follow ? 18 : 15, help ? -2 : 0);
  if (start) raised[who](ctx, 11, 18, 3);
  if (cheer) raised[who](ctx, 19, 15 + bob, -4);
  if (cheer || hurt || (fall && !motion)) raised[who](ctx, 1, 15 + bob, 4);
  ctx.restore();
}

// The last postcard has one shared silhouette. Her sleeve crosses in front
// of his shirt, his arm rests over her shoulder, and both feet stay planted.
const embrace = pixels([
  "...####.......####.....",
  "..#wasa#.....#nain#....",
  ".#wwwww###..#nfffnn#...",
  ".#vwwwwwww##nnfffnn#...",
  ".#assssssssssssha#n#...",
  "..#aasssssssssaa#nn#...",
  "..#vww#######iiinnn#...",
  "..#ww#asssffinnnnn#....",
  "..#vvvaassffnnnnn#.....",
  "..#vvv######fppff#.....",
  "..########.#######.....",
]);
const pony = pixels([
  "#cbccb#", "#cbccb#", "#ccbcb#", "#bcccb#", "#bbcb#", "#bbb#", "#bb#", "##",
]);

export function drawHug(ctx: CanvasRenderingContext2D, x: number, feet: number, time: number) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(feet)-32);
  const bob = Math.round((Math.sin(time*3.4)+1)/2);
  legs[0](ctx,-10,25,-1);
  legs[0](ctx,-5,25);
  ctx.save();
  ctx.scale(-1,1);
  legs[1](ctx,-9,25,-1);
  legs[1](ctx,-4,25);
  ctx.restore();
  pony(ctx,8,16+bob,-1);
  embrace(ctx,-11,16+bob);
  heads[0](ctx,-20,-2+bob);
  smile(ctx,-12,9+bob);
  ctx.scale(-1,1);
  heads[1](ctx,-19,1+bob);
  smile(ctx,-11,11+bob);
  glasses(ctx,-13,9+bob);
  bow(ctx,-18,7+bob);
  ctx.restore();
}
