// Coordinates describe landing centres. The opening and last ledges must
// accommodate both players. Every section has a separate, optional keepsake.
export type Pickup = "heart" | "stamp" | "wing" | "shield" | "magnet" | "blue" | "pink";
export type Mechanism = "path" | "keys" | "pair" | "relay" | "launch";
type Kind = "stone" | "gate" | "left" | "right" | "spring" | "couple" | "buoy" | "lift" | "pulse" | "lamp";
type Ledge = [x: number, y: number, w: number, kind?: Kind, prize?: Pickup, travel?: number, phase?: number];
export type Storm = [x: number, y: number, horizontal: number, vertical: number, speed: number];
export type Tile = {
  x: number; y: number; w: number; kind: Kind; prize?: Pickup;
  travel: number; phase: number; heart: number;
};
export type Scene = "river" | "train" | "quay" | "tower" | "twins" | "palace" |
  "wukang" | "garden" | "bund" | "square" | "kl" | "petronas" |
  "lagoon" | "beach" | "fireflies" | "tree" | "cable" | "fireworks";

function section(scene: Scene, name: string, rule: Mechanism, tip: string, rows: Ledge[], storms: Storm[] = []) {
  let count = 0;
  const tiles: Tile[] = rows.map(([x,y,w,kind = "stone",prize,travel = 0,phase = 0]) =>
    ({x,y,w,kind,prize,travel,phase,heart:prize === "heart" ? 1 << count++ : 0}));
  const goal = tiles.at(-1)!;
  const gate = tiles.find(t => t.kind === "gate");
  return {
    scene, name, rule, tip, tiles, storms, goal, heartCount: count,
    width: goal.x + goal.w / 2, barrier: gate ? gate.x - gate.w / 2 - 9 : Infinity,
  };
}
export type Section = ReturnType<typeof section>;

const chapters = [
  {
    city: "重庆", title: "江风初遇", souvenir: "陶艺小碗",
    caption: "山城这么大，偏偏就遇见了你。",
    sections: [
      section("river", "洪崖洞", "path", "从第一颗心跳向蓝色小碗，再落到右下方的草台。往后留心来回漂的小船。", [
        [52,228,104], [155,192,68,"stone","heart"], [237,106,45,"stone","stamp"],
        [286,222,63], [414,136,66,"stone","heart"], [524,192,74,"lamp"],
        [664,157,60,"buoy","heart",20], [805,112,60], [935,176,108],
      ]),
      section("train", "李子坝", "keys", "1P 上蓝色高台，2P 走粉色下层。拿齐两把钥匙，前方的桥才会打开。", [
        [53,228,106], [168,174,61,"stone","heart"], [267,89,52,"stone","blue"],
        [317,222,56,"stone","pink"], [413,151,62], [539,188,76,"gate","heart"],
        [647,116,43,"stone","stamp"], [693,220,62,"lamp"], [814,167,53,"lift","heart",25],
        [969,135,114],
      ]),
      section("quay", "朝天门", "pair", "在上下两块金色踏板各站一人，等它们一起变绿。双跳时留一点距离给第二跳。", [
        [54,218,108], [181,170,62,"stone","heart"], [289,205,66,"left"],
        [338,96,62,"right"], [465,165,90,"gate","heart"], [585,212,70,"lamp"],
        [671,136,58,"buoy","shield",24], [762,76,38,"stone","stamp"],
        [815,193,55,"stone","heart"], [933,113,47], [1060,169,106],
      ]),
    ],
  },
  {
    city: "贵阳", title: "双塔留影", souvenir: "小相机",
    caption: "那晚在白宫前，你往天上一指，我就跟着笑了。",
    sections: [
      section("tower", "甲秀楼", "relay", "一人留在左边的金色踏板，搭桥给对方。另一人沿桥踩住右边踏板，等两边变绿再走。", [
        [54,232,108], [164,164,62,"stone","heart"], [274,120,67,"left"],
        [364,194,62,"gate","magnet"], [494,146,60,"gate","heart"],
        [583,99,66,"right"], [662,218,80,"lamp"], [724,125,44,"stone","stamp"],
        [822,186,54,"buoy","heart",28], [979,110,108],
      ]),
      section("twins", "花果园双塔", "launch", "一起站进双心踏板蓄力。变绿后会自动弹起，快到顶点时再跳一次，越过高塔。", [
        [52,227,104], [184,144,54,"stone","heart"], [272,186,62,"lift",undefined,24],
        [398,239,106,"couple"], [491,94,68,"gate","heart"], [619,174,72,"lamp"],
        [716,113,45,"stone","stamp"], [741,222,50,"buoy","heart",27],
        [892,138,56], [1033,194,108],
      ]),
      section("palace", "花果园白宫", "keys", "先拿蓝羽毛，两人都能三段跳。1P 去升降台拿蓝钥匙，2P 在下方拿粉钥匙。过桥后在路灯下原地起跳。", [
        [54,215,108], [181,147,59,"stone","wing"], [318,112,54,"lift","blue",25],
        [310,222,55,"stone","pink"], [427,162,67,"stone","heart"],
        // The bridge meets the lamp deck. A missed triple jump lands back at the takeoff point.
        [552,222,80,"gate","heart"], [664,102,80,"stone","heart"],
        [664,222,144,"lamp"], [796,134,62,"lamp"], [854,218,43,"stone","stamp"],
        [946,114,54,"buoy",undefined,22], [1112,156,110],
      ], [[758,156,0,62,1.5]]),
    ],
  },
  {
    city: "上海", title: "两岸来信", souvenir: "粉色雪糕",
    caption: "从武康路走到江边，最喜欢的还是那张红彤彤的合照。",
    sections: [
      section("wukang", "武康大楼", "pair", "一个人在低处等，另一个人从条纹弹簧弹上高台。白色闪光台快消失时边缘会变红。", [
        [54,222,108], [184,161,58,"stone","heart"], [294,234,64,"spring"],
        [345,92,62,"right"], [423,195,62,"left"], [563,140,64,"gate","heart"],
        [681,212,68,"lamp"], [778,117,48,"pulse","stamp",0,1.2],
        [821,207,53,"buoy","shield",31], [948,143,57,"stone","heart"],
        [1084,201,108],
      ], [[908,152,28,47,1.9]]),
      section("garden", "豫园九曲桥", "relay", "左边的人踩稳第一块踏板。搭档沿两块木桥过河，跃上右侧踏板。桥固定后小心向下飘的雨云。", [
        [54,227,108], [178,180,53,"buoy","heart",33], [316,110,56,"left"],
        [425,186,59,"gate","magnet"], [559,153,55,"gate","heart"], [671,102,59,"right"],
        [740,210,74,"lamp"], [865,140,46,"pulse","heart"], [953,86,44,"stone","stamp"],
        [991,210,52,"lift",undefined,26], [1136,144,112],
      ], [[521,104,21,58,1.7],[935,148,54,18,1.9]]),
      section("bund", "外滩与陆家嘴", "keys", "1P 先去下方拿蓝钥匙，2P 从摇晃的船上跳到高处。过桥后在升降台上找下一颗心。", [
        [51,216,102], [186,162,53,"buoy","shield",38],
        [265,227,49,"stone","blue"], [301,92,45,"stone","pink"],
        [429,146,60,"stone","heart"], [554,194,76,"gate","heart"],
        [698,139,48,"lift","heart",45], [839,196,66,"lamp"],
        [923,111,46,"pulse","stamp",0,2], [989,186,47,"buoy",undefined,38],
        [1123,125,50], [1270,180,106],
      ], [[391,143,0,64,1.85],[796,135,35,64,1.8],[1081,160,0,53,2.1]]),
    ],
  },
  {
    city: "吉隆坡", title: "云端双星", souvenir: "小榴莲",
    caption: "第一次一起出国，记住了双子塔，还有夜市里那颗榴莲。",
    sections: [
      section("square", "独立广场", "launch", "搭乘升降台，等它升高再跳。双心台会把你们一起弹向钟楼，先往上飞，再向右跳。", [
        [54,222,108], [177,155,51,"lift","heart",38], [306,114,53,"stone","shield"],
        [423,196,60,"pulse","heart"], [547,239,105,"couple"], [641,92,60,"gate","heart"],
        [777,185,70,"lamp"], [890,115,40,"stone","stamp"],
        [942,221,50,"buoy",undefined,34], [1082,162,53,"lift",undefined,27], [1210,102,106],
      ], [[391,130,27,63,1.65],[1019,147,35,52,2.1]]),
      section("kl", "吉隆坡塔", "pair", "先捡羽毛。分头站上塔顶和塔底的踏板，靠三段跳登塔。粉边闪光台熄灭后要等它再亮起来。", [
        [54,226,108], [192,151,55,"stone","wing"], [304,230,50,"buoy","heart",26],
        [412,86,58,"left"], [477,209,56,"right"], [622,150,63,"gate","heart"],
        [780,230,76,"lamp"], [879,82,41,"pulse","stamp",0,1],
        [945,159,48,"lift","heart",50], [1081,108,45,"pulse",undefined,0,2.1],
        [1244,166,107],
      ], [[573,99,20,65,1.7],[989,124,45,63,1.5]]),
      section("petronas", "双子塔", "relay", "左塔留一人撑桥，搭档过两段空中走廊。右塔开关变绿后，跳到吊灯旁，等小船靠过来。", [
        [53,224,106], [189,131,54,"stone","heart"], [295,193,49,"lift","magnet",28],
        [434,115,60,"left"], [559,173,56,"gate","heart"],
        [673,121,52,"gate"], [811,177,57,"right"], [922,224,74,"lamp"],
        [991,131,43,"stone","stamp"], [1065,181,43,"buoy","heart",44],
        [1196,124,53,"pulse",undefined,0,1.2], [1347,172,108],
      ], [[361,149,15,46,2.15],[613,120,51,46,1.95],[1135,148,20,53,1.85]]),
    ],
  },
  {
    city: "亚庇", title: "落日航线", souvenir: "海螺",
    caption: "和你在海边等日落的时候，真想让太阳再慢一点。",
    sections: [
      section("lagoon", "水上清真寺", "keys", "这里的小船会来回漂。1P 拿上层的蓝钥匙，2P 去右下的船。遇到远跳，等开始下落再用第二跳。", [
        [55,224,110], [188,182,48,"buoy","heart",42], [335,107,48,"lift","blue",26],
        [426,218,50,"buoy","pink",-44], [547,143,56,"stone","shield"],
        [677,201,70,"gate","heart"], [817,138,47,"lift","heart",44],
        [948,193,68,"lamp"], [1038,92,40,"stone","stamp"],
        [1100,205,44,"buoy",undefined,41], [1248,131,46,"pulse"], [1407,176,106],
      ], [[261,154,14,73,1.7],[738,146,41,42,2.2],[1181,173,21,60,2.2]]),
      section("beach", "丹绒亚路海滩", "launch", "两个人在椰树下的双心台碰头。弹起来后补一次跳。后半段的两只船在相向移动，等它们靠拢再跳。", [
        [56,210,112], [183,131,51,"pulse","heart"], [299,191,49,"buoy","shield",41],
        [438,239,108,"couple"], [545,93,63,"gate","heart"], [657,184,69,"lamp"],
        [777,123,45,"lift","stamp",39], [814,228,51,"buoy","heart",44],
        [998,193,52,"buoy",undefined,-48], [1147,132,48,"lift",undefined,33],
        [1287,192,42,"pulse",undefined,0,1.8], [1427,143,110],
      ], [[724,141,16,69,1.85],[1092,145,38,52,1.96],[1340,119,35,55,2.2]]),
      section("fireflies", "萤火红树林", "pair", "在萤火虫旁找羽毛。分头踩亮两块踏板，飞上树冠。最后等小船向右靠近，再跳上闪光台。", [
        [54,229,108], [194,155,49,"buoy","wing",43],
        [357,87,43,"pulse","heart"], [425,216,58,"left"], [545,108,60,"right"],
        [693,202,67,"gate","heart"], [808,92,46,"stone","stamp"],
        [870,229,75,"lamp"], [1024,142,46,"lift","heart",48],
        [1167,215,47,"buoy",undefined,43], [1331,124,46,"pulse",undefined,0,.8],
        [1493,180,108],
      ], [[289,119,11,74,2],[758,138,46,60,2.35],[1092,123,14,68,1.8],[1413,162,29,53,2.13]]),
    ],
  },
  {
    city: "重庆", title: "万家灯火", souvenir: "金色铃铛",
    caption: "下次见面，让我好好抱抱你。",
    sections: [
      section("tree", "时代天街", "keys", "先去找护盾。蓝钥匙在下层船上，粉钥匙在上层闪光台。沿途的铃铛可以等云飘开再拿。", [
        [52,215,104], [179,136,47,"stone","shield"], [305,204,49,"buoy","blue",38],
        [384,103,52,"pulse","pink"], [523,166,52,"lift","heart",37],
        [645,109,59,"gate","heart"], [775,205,73,"lamp"], [882,116,42,"pulse","stamp",0,1.7],
        [915,228,47,"buoy","heart",-40], [1079,163,45,"lift",undefined,39],
        [1215,91,47,"stone"], [1347,173,45,"pulse",undefined,0,2.3], [1502,137,108],
      ], [[243,119,15,65,2.35],[584,131,21,62,1.75],[1005,124,50,67,1.97],[1294,133,20,64,2.27]]),
      section("cable", "长江索道", "relay", "一人守住左站，搭档连续过两座桥，踩亮右站。登上缆车后，等它升到高处再跳最后一段。", [
        [55,233,110], [187,147,49,"lift","heart",45], [324,215,46,"buoy","magnet",38],
        [449,126,60,"left"], [580,184,51,"gate","heart"], [704,108,49,"gate"],
        [843,167,60,"right"], [974,228,73,"lamp"], [1079,129,41,"pulse","stamp",0,2.4],
        [1137,225,45,"buoy","heart",39], [1286,148,48,"lift",undefined,54],
        [1414,98,44,"pulse"], [1572,155,108],
      ], [[272,118,36,53,2.2],[643,111,18,59,1.9],[910,143,27,62,1.86],[1355,125,46,58,2.25]]),
      section("fireworks", "千厮门大桥", "launch", "先踩弹簧上高台。到江心后一起跳上双心台，弹到桥顶再拿羽毛。越过最后两朵雨云，去信封下见面。", [
        [55,223,110], [176,233,59,"spring"], [278,90,52,"stone","heart"],
        [419,183,46,"buoy","shield",42], [555,118,44,"pulse","heart"],
        [696,238,108,"couple"], [800,86,65,"gate","wing"], [952,224,75,"lamp"],
        [1080,81,42,"pulse","stamp",0,2.3], [1131,196,45,"buoy","heart",45],
        [1280,114,45,"lift",undefined,37], [1428,209,44,"pulse",undefined,0,1.8],
        [1581,119,46,"buoy",undefined,36], [1759,171,116],
      ], [[354,138,41,65,2.23],[605,147,16,61,1.92],[1006,137,37,68,2.14],
          [1356,135,45,64,1.85],[1509,142,20,65,2.31]]),
    ],
  },
];
export const stages = chapters.map((chapter, id) => ({
  ...chapter, id,
  arena: {
    ...section(chapter.sections[2].scene, "首领战", "path", "", [
      [240,235,480], [94,180,87], [219,127,76], [336,185,84],
    ]),
    width:480,
  },
}));
export type Stage = typeof stages[number];
