// Pixel postcards. Paint the many small architectural details only once per city.
import { brush, random, type Context } from "./brush";
import { landmark, animatePlace } from "./landmarks";
import type { Scene } from "./routes";
const width = 480, height = 270;
const { round, sin, cos, PI } = Math;
const postcards = new Map<Scene, HTMLCanvasElement>();

// Four palettes from the original postcards, plus jade, afternoon and indigo.
const skies = [
  ["#706ba5", "#c78db3", "#ffacab", "#ffd092", "#ffbd83", "#f49886"],
  ["#535c9e", "#8c83be", "#c48ec0", "#fbaec0", "#ffd1a8", "#fc9496"],
  ["#408fb5", "#69bbd2", "#92d5db", "#ffdeae", "#ffae82", "#ff987a"],
  ["#191943", "#292657", "#434077", "#81548c", "#c96891", "#f09a90"],
  ["#418297", "#67afae", "#a7d5be", "#ffe2ae", "#f8bc83"],
  ["#668ace", "#b6c9ee", "#ffdbbc", "#ffaf85", "#d77879"],
  ["#151c46", "#233b73", "#365d93", "#4e939b", "#7c97ab"],
];
const clouds = [
  ["#bb77a0", "#ed89a0", "#ffaaa3", "#ffd092"],
  ["#886392", "#bd78ac", "#fa98b4", "#ffc9bc"],
  ["#86b6d1", "#c9d6e5", "#ffeecc", "#fff9d9"],
  ["#3e3467", "#64427e", "#955289", "#d47799"],
  ["#85bdae", "#a8d7c3", "#ffe9bd", "#fff8ce"],
  ["#b69bc7", "#e7bcce", "#ffddc1", "#fff4d9"],
  ["#222954", "#314675", "#3b6186", "#7392ae"],
];

function sky(c: Context, stage: number, rand: () => number) {
  const { rect, oval, wash } = brush(c);
  const [shadow, mid, edge, rim] = clouds[stage];
  const evening = [0,2,4,5].includes(stage);
  const sx = [274, 191, 223, 333, 119, 369, 133][stage], sy = [84, 70, 111, 40, 77, 66, 46][stage];
  const radius = [19, 13, 24, 11, 15, 18, 13][stage];
  wash(0, 190, skies[stage]);
  for (let r = 110; r > radius; r -= 4) {
    oval(evening ? "#fffaa008" : "#ffdbeb04", sx, sy, r);
  }
  for (let i = 0; i < 90; i++) {
    const x = rand() * width;
    const y = rand() * 100;
    if (!evening && y < 55 && Math.abs(x - sx) > 18) rect("#fff4db99", x, y);
  }
  if (evening) {
    oval("#fff6c6", sx, sy, radius);
    oval("#ffffdc", sx, sy - 1, radius - 1);
  } else {
    for (let y = -radius; y <= radius; y++) {
      const w = round(Math.sqrt(radius ** 2 - y ** 2));
      const cut = round(Math.sqrt(Math.max(0, radius ** 2 - (y + 4) ** 2)));
      rect("#fff4cb", sx - w, sy + y, cut ? Math.min(w * 2 + 1, w + 6 - cut) : w * 2 + 1);
    }
  }

  // Irregular scalloped masses, with broken sunlit edges and long wisps.
  function cloud(x: number, bottom: number, w: number, h: number) {
    const clumps: number[][] = [];
    for (let i = 0; i < 18; i++) {
      const t = rand();
      const ry = 1 + round(h * (1 - Math.abs(t - .5) * 2) * (.2 + rand() * .45));
      clumps.push([x + t * w, bottom - ry, round(ry * 1.3 + rand() * 10), ry]);
    }
    for (const [x, y, rx, ry] of clumps) oval(rim, x, y, rx, ry);
    for (const [x, y, rx, ry] of clumps) oval(edge, x, y - 2, rx, ry);
    for (const [cx, y, rx, ry] of clumps) {
      if (ry > 1) oval(mid, cx - 2, y - 2, rx, ry - 1);
    }
    for (const [cx, y, rx, ry] of clumps) {
      if (ry > 4) {
        oval(shadow + "8c", cx - 4, y + 1, rx - 4, ry - 3);
        rect(mid, cx - rx, y + 1, rx + 6, 2);
        rect(edge, cx - rx - 6, y + 3, rx + 4);
      }
    }
    for (let i = 0; i < 14; i++) {
      rect(i % 3 === 0 ? rim : edge, x - 20 + rand() * (w + 19), bottom + rand() * 6 - 2, 2 + rand() * 21);
    }
  }
  cloud(-68, 49, 174, 39);
  cloud(357, 47, 175, 38);
  cloud(94, 37, 67, 8);
  cloud(282, 27, 45, 6);
  c.globalAlpha = .64;
  cloud(-33, 86, 201, 16);
  cloud(325, 81, 195, 18);
  c.globalAlpha = 1;
  for (let i = 0; i < 54; i++) {
    const y = sy - 3 + rand() * 35;
    rect((i % 3 ? rim : edge) + "a8", rand() * width, y, rand() * 38 + 4, i % 7 ? 1 : 2);
  }
}

function mountains(c: Context, rand: () => number, color: string, base: number, amp: number) {
  const { rect } = brush(c);
  const phase = rand() * 4;
  let k = 0;
  for (let x = 0; x < width; x++) {
    k = k * .95 + (rand() - .5) * 2.2;
    const top = base + k + amp * (.6 * sin(x / 64 + phase) + .2 * sin(x / 24) + .13 * cos(x / 8 + phase));
    rect(color, x, top, 1, 196 - top);
  }
}

function city(c: Context, stage: number, rand: () => number) {
  const { rect, line, oval, poly } = brush(c);
  const night = stage === 3;
  const shanghai = stage === 1;
  const tones = night
    ? ["#9c5985", "#6e4b7c", "#523f72", "#383363", "#2c2854", "#181d40", "#69518a"]
    : ["#e69997", "#c18194", "#a97691", "#85648a", "#594f77", "#3b385e", "#a2738b"];
  const [mist, distant, far, middle, near, dark, wall] = tones;
  const light = night ? "#ffbc70" : "#ffb679";
  const cool = night ? "#79afde" : "#a493b2";
  const mountainside = (x: number) => shanghai ? 1 : 1 - .55 * Math.exp(-((x - 248) ** 2) / 5400);
  if (!shanghai) {
    mountains(c, rand, mist, 113, 22);
    mountains(c, rand, distant, 129, 25);
  }

  function block(x: number, y: number, w: number, face: string, shade: string, detailed: boolean) {
    rect(face, x, y, w, 187 - y);
    const side = Math.ceil(w / 3);
    const shadow = x < 252 ? x : x + w - side;
    rect(shade, shadow, y, side, 187 - y);
    if (rand() < .55) {
      rect(face, x + w / 4, y - 3, w / 2, 3);
      rect(shade, x + w / 2, y - 6, 1, 3);
    }
    if (!detailed) return;
    rect(wall, x, y, w);
    const glint = rand() > .6 ? cool : light;
    const step = rand() > .4 ? 3 : 4;
    for (let v = y + 3; v < 185; v += step) {
      if (rand() < .16) rect("#ffffff18", x, v, w);
      for (let u = x + 1; u < x + w - 1; u += 3) {
        if (rand() < (night ? .42 : .22)) rect(glint + (rand() > .6 ? "dc" : "72"), u, v, 2);
      }
    }
  }

  for (let layer = 0; layer < 3; layer++) {
    for (let x = -3; x < width;) {
      const w = round(5 + rand() * 9 + layer * 2);
      const h = round((45 - layer * 4 + rand() * 41) * mountainside(x));
      block(x, 187 - h + layer * 7, w, tones[layer + 1], tones[layer + 2], layer > 0);
      x += w + round(rand() * 3) - 2;
    }
  }

  if (shanghai) {
    // Lujiazui skyline, from the pearl's tripod to the twisting roofline.
    for (const x of [271, 286, 301]) {
      for (let i = 0; i < 4; i++) line(near, x + i, 174, 286 + i, 132);
    }
    for (let i = 0; i < 3; i++) {
      rect(near, 282 + i * 5, 81, 3, 64);
      rect(wall, 282 + i * 5, 81, 1, 64);
    }
    rect(dark, 286, 53, 4, 28);
    rect(near, 287, 32, 2, 24);
    rect("#ffd4ae", 287, 31, 2, 2);
    for (const [y, r] of [[55, 4], [81, 9], [110, 5], [120, 5], [137, 14]]) {
      oval(near, 288, y + 1, r);
      oval("#b95f89", 288, y, r - 1);
      oval("#ee8397", 286, y - 2, Math.max(1, r - 4));
      rect("#ffd399", 288 - r, y, r * 2 + 1);
      rect("#ef9c9e", 288 - r, y + 3, r * 2);
      rect("#fbe4ab", 285, y - 4, 2);
    }
    block(348, 74, 22, middle, near, true);
    rect(near, 348, 73, 22, 18);
    poly("#f4adb1", [[350, 76], [367, 76], [364, 86], [353, 86]]);
    rect("#fed6c4", 348, 73, 22);
    for (let i = 0; i < 9; i++) {
      rect(near, 314 + i, 159 - i * 10, 20 - i * 2, 16);
      rect("#df95ab", 314 + i, 159 - i * 10, 17 - i * 2);
    }
    rect(dark, 323, 69, 2, 15);
    for (let y = 83; y < 164; y += 3) {
      const w = 1 + Math.floor((y - 83) / 11);
      rect(wall, 323 - w, y, w * 2 + 1);
      rect(light, 323 - w, y, 2);
    }
    for (let y = 45; y < 166; y++) {
      const t = (y - 45) / 120;
      const x = round(391 - t * 10 - sin(t * 6) * 2);
      const w = round(15 + 16 * t);
      rect(near, x, y, w);
      rect(middle, x, y, 5 + 6 * sin(t * PI));
      if (y % 3 === 0) rect("#bd8cac", x, y, w);
      rect("#ffd8a7", x + 3 + 12 * sin(t * PI), y);
    }
    oval(middle, 398, 45, 7, 2);
  } else {
    for (const [x, h] of [[43, 84], [72, 102], [111, 96], [316, 107], [345, 80], [366, 72], [387, 83], [409, 91], [449, 96]]) {
      const w = 14 + round(rand() * 5);
      block(x, h, w, middle, near, true);
      rect("#f9ba9f", x + 1, h + 1, 1, 24);
      rect("#ffd089", x + 2, h + 3, w - 4);
    }
    rect(near, 341, 94, 90, 8);
    rect(wall, 341, 95, 90, 4);
    rect("#efb393", 341, 94, 90);
    for (let x = 343; x < 430; x += 5) rect(near, x, 95, 1, 5);
  }
  for (let x = -2; x < width; x += 14) {
    block(x, 175 - round(rand() * 14), 14, near, dark, true);
  }
  rect(dark, 0, 185, 480, 6);
  for (let x = 0; x < width; x += 3) {
    rect(rand() < .8 ? light : cool, x, 185, rand() * 2 + 1);
  }

  if (shanghai) {
    for (const [x, y, w] of [[0, 140, 44], [46, 136, 48], [94, 152, 65]]) {
      rect(near, x, y, w, 190 - y);
      rect(dark, x - 2, y - 3, w + 4, 4);
      rect(light, x - 1, y - 3, w + 2);
      for (let i = x + 1; i < x + w - 4; i += 6) {
        rect(dark, i, y + 3, 5, 43);
        for (let j = y + 6; j < 186; j += 7) rect(light, i, j, 2, 3);
      }
    }
    rect(near, 62, 105, 16, 31);
    rect(dark, 61, 105, 18, 15);
    poly(dark, [[59, 105], [70, 89], [80, 105]]);
    oval("#ffdca5", 69, 112, 5);
    rect(near, 69, 109, 1, 4);
    rect(near, 69, 112, 3);
    oval(near, 23, 132, 16, 13);
    rect(dark, 21, 113, 5, 11);
    rect(light, 8, 128, 30);
    return;
  }

  // The cable disappears into a station on the far bank.
  block(175, 102, 22, middle, near, true);
  rect(near, 173, 95, 26, 10);
  rect(dark, 172, 94, 28, 2);
  rect(wall, 172, 94, 28);
  for (let x = 175; x < 197; x += 5) rect(light, x, 98, 3, 4);

  const steel = night ? "#70375c" : "#9b5168", rail = "#ffae71";
  const arch = (x: number) => 94 + 51 * (1 - ((x - 257) / 108) ** 2);
  for (let x = 0; x < width; x++) {
    const y = x < 149 ? 94 + (149 - x) * .49 : x > 365 ? 94 + (x - 365) * .49 : arch(x);
    rect(steel, x, y, 1, 3);
    rect(rail, x, y);
    if (x % 6 === 0) rect(steel, x, y + 2, 1, 157 - y);
    if (x % 12 === 0) rect("#ffc187", x, y + 3, 1, 156 - y);
  }
  for (const x of [149, 365]) {
    rect(near, x - 9, 160, 18, 32);
    rect(dark, x - 5, 160, 10, 32);
    for (const u of [x - 6, x + 2]) {
      rect(steel, u, 89, 5, 69);
      rect(rail, u, 90, 1, 68);
      rect("#ffe4a2", u, 88, 3, 2);
    }
    for (const y of [96, 110, 125]) rect(steel, x - 6, y, 13, 4);
  }
  rect(steel, 0, 157, 480, 6);
  rect(rail, 0, 157, 480, 1);
  rect(near, 0, 163, 480, 2);
  for (let x = 0; x < 480; x += 7) {
    line(near, x, 159, x + 3, 162);
    line(near, x + 3, 162, x + 6, 159);
    rect("#ffda8b", x, 155, 2);
  }

  // Stepped riverside houses, lit verandas and upturned eaves.
  function house(x: number, y: number, w: number) {
    rect(dark, x + 3, y, w - 6, 194 - y);
    for (let v = y; v < 186; v += 12) {
      rect("#884455", x + 4, v + 1, w - 8, 9);
      for (let u = x + 5; u < x + w - 8; u += 4) {
        rect(rand() > .2 ? light : "#ae5b5c", u, v + 2, 3, 5);
        rect(dark, u, v + 3, 3);
      }
      rect("#d87c55", x + 2, v + 8, w - 4);
      rect("#fdb65e", x + 1, v + 10, w - 2);
    }
    poly(dark, [[x - 2, y - 4], [x + 5, y - 3], [x + w / 2, y - 10],
      [x + w - 5, y - 3], [x + w + 2, y - 4], [x + w, y + 1], [x, y + 1]]);
    line(rail, x + 4, y - 3, x + w / 2, y - 10);
    line(rail, x + w / 2, y - 10, x + w - 5, y - 3);
    rect("#ffc575", x + 1, y, w - 2);
    for (const u of [x + 3, x + w - 5]) rect("#fc7351", u, y + 2, 2, 3);
  }
  house(-12, 104, 52);
  house(34, 130, 42);
  house(70, 153, 46);
  house(101, 169, 36);
  house(9, 141, 43);
  house(46, 164, 40);
  house(-24, 155, 48);
  rect(dark, 0, 191, 136, 4);
  rect(light, 0, 191, 136);
}

function shore(c: Context, rand: () => number) {
  const { poly, rect } = brush(c);
  mountains(c, rand, "#e39596", 155, 14);
  poly("#bf8490", [[247, 175], [276, 151], [311, 143], [333, 132], [351, 123],
    [355, 117], [359, 119], [362, 111], [365, 114], [369, 112], [384, 125],
    [388, 123], [396, 133], [416, 137], [431, 142], [454, 133], [480, 121], [480, 181]]);
  mountains(c, rand, "#9a7c95", 164, 13);
  for (let x = 0; x < width; x++) {
    const h = round(40 * (Math.max(0, Math.abs(x - 242) - 90) / 145) ** 2 + rand() * 3);
    rect("#546585", x, 171 - h, 1, h + 2);
  }
}

function palm(c: Context, rand: () => number, flip: boolean) {
  const { poly, line, rect } = brush(c);
  c.save();
  if (flip) { c.translate(480, 25); c.scale(-1, 1); }
  const leaf = "#234359", mid = "#295967";
  const x = flip ? 33 : 49, y = 73;
  poly("#303752", [[-6, 270], [1, 173], [23, 110], [x, y], [x + 4, y + 1],
    [29, 113], [12, 174], [11, 270]]);
  for (const [dx, dy, bend] of [[-62, -17, 14], [53, -39, 12], [89, -2, 16],
    [65, 32, 19], [-59, 43, 27], [-29, -58, 8], [10, 59, 17]]) {
    for (let j = 1; j <= 57; j++) {
      const t = j / 57;
      const cx = x + t * dx;
      const cy = y + t * dy - bend * 4 * t * (1 - t);
      const blade = sin(t * PI) * (7 + rand() * 12);
      line(leaf, cx, cy, cx + Math.sign(dx) * 2, cy + 1);
      line(j % 3 ? leaf : mid, cx, cy, cx + blade * Math.sign(dx) * .6, cy + blade);
      rect(leaf, cx, cy - 1, 2, 2);
    }
  }
  const foot = flip ? 245 : 270;
  poly("#24354b", [[0, foot - 36], [21, foot - 19], [44, foot - 15],
    [54, foot - 4], [100, foot], [0, foot]]);
  for (let j = 0; j < 48; j++) {
    const u = round(rand() * 74), v = foot - round((75 - u) * .24);
    const dx = round(rand() * 26 - 6), dy = round(rand() * 16 + 3);
    poly(j % 3 ? leaf : mid, [[u, v + 6], [u + dx / 2 - 3, v - dy / 2],
      [u + dx, v - dy], [u + dx / 2 + 4, v - dy / 2 + 2], [u + 1, v + 6]]);
  }
  c.restore();
}

const tones: Record<Scene, number> = {
  river: 0, train: 4, quay: 1, tower: 4, twins: 3, palace: 6,
  wukang: 5, garden: 0, bund: 1, square: 5, kl: 1, petronas: 6,
  lagoon: 4, beach: 2, fireflies: 6, tree: 3, cable: 0, fireworks: 3,
};
function waterline(scene: Scene) {
  return scene === "bund" ? 190 : scene === "beach" ? 172 : 195;
}
function postcard(scene: Scene) {
  const stage = tones[scene];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d")!;
  const { rect, wash } = brush(c);
  const rand = random(397 + stage + scene.length);
  sky(c, stage, rand);
  if (scene === "beach") shore(c, rand);
  else if (scene === "river" || scene === "fireworks" || scene === "bund") city(c, stage, rand);
  else landmark(c, scene, rand);
  if (scene === "tree" || scene === "wukang" || scene === "square" || scene === "train") {
    const night = scene === "tree";
    wash(195,270,night ? ["#72618a","#322946"] : ["#bd8991","#836b87","#5a5379"]);
    for (let i=0;i<6;i++) {
      const y=196+i*i*2.5;
      rect("#37264666",0,y,480);
      for(let x=-16;x<480;x+=14+i*7) {
        const u=x+(i%2)*9;
        rect("#ffffff17",u,y+1,12+i*7,1);
        rect("#ffdcbc33",u,y,1,4+i*3);
      }
    }
    const {line, oval}=brush(c);
    if (scene==="wukang" || scene==="train") {
      for(let i=-4;i<=4;i++) {
        const x=240+i*88;
        line("#ffe3b191",240+i*38,211,x,223);
        for(let j=0;j<7;j++)rect("#fff2d678",x+j*2,226+j*3,45,2);
      }
      rect("#fdd3a878",0,248,480,2);
    }
    if(night)for(let i=0;i<530;i++){
      const y=rand()*62;
      rect("#ffd49759",240+(rand()-.5)*(188-y),198+y,2+rand()*6);
    }
    for (const x of [37,78,402,443]) {
      rect("#39284b",x-2,144,5,60);
      oval("#ffbd7824",x,145,14);
      oval("#643855",x,145,6);oval("#ffe5a4",x,145,5);
      rect("#39284b",x-5,202,11,4);
    }
    return canvas;
  }
  const start = waterline(scene);
  const palettes = [
    ["#e99287", "#89678c", "#504e79"],
    ["#ee9caa", "#716195", "#423f77"],
    ["#e79589", "#899fad", "#3685a0", "#29557b"],
    ["#74669b", "#48346a", "#182649"],
    ["#8ccbb6", "#458a94", "#234864"],
    ["#f3ba9a", "#aa7997", "#595374"],
    ["#366291", "#243f73", "#121a40"],
  ];
  wash(start, 270, palettes[stage]);
  for (let y = start; y < height; y++) {
    const d = y - start;
    c.globalAlpha = .72 - d / 165;
    const offset = round((rand() - .5) * (5 + d * .47));
    c.drawImage(canvas, 0, start - 1 - round(d * 1.4), width, 1, offset, y, width, 1);
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 1300; i++) {
    const x = rand() * width, y = start + rand() * (height - start);
    rect(i % 2 ? "#ffcb994d" : "#24285950", x, y, 2 + rand() * 12);
  }
  if (stage !== 2) {
    for (let y = start; y < height; y += 2) {
      const alpha = (y - start) / (height - start);
      c.globalAlpha = alpha * .44;
      rect(stage === 3 ? "#091638" : "#262953", 0, y, width, 2);
    }
    c.globalAlpha = 1;
  }
  const sx = [274, 287, 223, 152, 119, 369, 137][stage];
  for (let i = 0; i < 240; i++) {
    const d = rand() * (height - start);
    const x = sx + (rand() - .5) * (15 + d * 1.5) * rand();
    rect(i % 3 ? "#ffb98880" : "#ffe5a6a0", x, start + d, 1 + rand() * 9);
  }
  if (stage === 2) {
    palm(c, rand, false);
    palm(c, rand, true);
  }
  if (scene === "river" || scene === "fireworks") {
    for (let k = 0; k < 2; k++) {
      for (let x = 0; x < 185; x++) rect("#523254", x, cable(x) + k * 2);
    }
  }
  return canvas;
}
function cable(x: number) {
  return 7 + .68 * x - .001 * x * x;
}

function animate(c: Context, scene: Scene, time: number) {
  const stage = tones[scene];
  const { rect, line, poly } = brush(c);
  const y0 = waterline(scene);
  const rand = random(442);
  const ink = "#41344e";
  const pavement = ["tree","wukang","square","train"].includes(scene);
  for (let i = 0; !pavement && i < 95; i++) {
    const x = rand() * 480, y = y0 + rand() * (height - y0);
    const pulse = sin(time * 2 + i * 41);
    if (pulse > .15) rect(pulse > .8 ? "#fff1b898" : "#ffecc754", x + pulse * 2, y, 2 + pulse * 5);
  }
  if (stage !== 2) {
    for (let k = 0; k < 13; k++) {
      const x = rand() * width;
      const y = 5 + rand() * 46;
      const t = sin(time * 2 + k);
      if (t > 0) rect("#fff2ce", x, y);
      if (t > .92) {
        rect("#ffefcd99", x - 1, y, 3);
        rect("#ffefcd99", x, y - 1, 1, 3);
      }
    }
  }
  if (scene === "river" || scene === "fireworks") {
    const x = round(90 + 73 * sin(time * .085 - .56));
    const y = round(cable(x));
    rect(ink, x - 3, y - 1, 7, 4);
    rect(ink, x - 1, y + 1, 2, 7);
    rect(ink, x - 10, y + 7, 21, 12);
    rect("#bd5759", x - 9, y + 8, 19, 10);
    rect("#f78e60", x - 9, y + 15, 19);
    rect(ink, x - 8, y + 19, 17);
    for (let j = -8; j < 10; j += 6) {
      rect("#533954", x + j, y + 9, 5, 5);
      rect("#ffc77b", x + j + 1, y + 9, 4, 4);
    }
  } else if (["bund","beach","quay","lagoon"].includes(scene)) {
    const x = round(150 + sin(time * .08) * 75), y = round(y0 + 15 + sin(time * 1.8));
    rect(ink, x, y - 36, 1, 36);
    poly("#ffeca9", [[x + 2, y - 34], [x + 16, y - 5], [x + 2, y - 5]]);
    poly("#feada0", [[x - 2, y - 29], [x - 14, y - 6], [x - 2, y - 6]]);
    poly(ink, [[x - 18, y - 3], [x + 20, y - 3], [x + 13, y + 2], [x - 12, y + 2]]);
    rect("#fff6c3", x - 10 + sin(time) * 3, y + 2, 33);
  }
  animatePlace(c,scene,time);
  if (stage !== 3 && stage !== 6) {
    for (let j = 0; j < 5; j++) {
      const x = round((time * 5 + 180) % 550 - 30 + j * 10);
      const y = round(45 + Math.abs(j - 2) * 4 + sin(j + time * .5) * 3);
      const flap = round(sin(4 * time + j) * 1.4 - 1);
      line(ink, x - 3, y + flap, x - 1, y - 1);
      line(ink, x + 3, y + flap, x + 1, y - 1);
      rect(ink, x, y);
    }
  } else if (scene === "fireworks") {
    for (let i = 0; i < 3; i++) {
      const t = ((time + i * 1.4 + 3.67) % 4.2) / 2.4;
      if (t >= 1) continue;
      const cx = [179, 383, 95][i], cy = [49, 45, 66][i];
      const color = ["#ffd199", "#fcb2d3", "#80d9ff"][i];
      const n = [48, 37, 26][i];
      c.globalAlpha = 1 - t ** 3;
      for (let j = 0; j < 33; j++) {
        const angle = j * 2.4;
        const length = n * (j % 3 ? 1 : .62);
        const r = length * (1 - (1 - t) ** 3);
        const x = cos(angle), y = sin(angle);
        const px = cx + r * x, py = cy + r * y + t * t * 23;
        line(color, px, py, px - x * (8 - t * 8), py - y * (8 - t * 8) - t * 3);
        rect(color, px - x * (11 - t * 10), py - y * (11 - t * 10) - t * 5);
        if (j % 2) rect("#fff9dd", px, py);
      }
      c.globalAlpha = 1;
    }
  }
}

// Keep the full illustration on the menu. During play, pan a smaller
// window across it so the skyline never repeats at either screen edge.
export function drawScenery(ctx: Context, place: Scene, time: number, progress?: number) {
  let scene = postcards.get(place);
  if (!scene) {
    scene = postcard(place);
    postcards.set(place,scene);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (progress !== undefined) {
    ctx.translate(-round(progress * 48), -8);
    ctx.scale(1.1, 1.1);
  }
  ctx.drawImage(scene, 0, 0);
  animate(ctx,place,time);
  ctx.restore();
}
