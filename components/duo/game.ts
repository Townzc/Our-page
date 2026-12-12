export type Side = 0 | 1;
export type Input = { left: boolean; right: boolean; jump: boolean };
export type Tile = {
  x: number; y: number; w: number;
  move?: number; bridge?: boolean; switch?: number; spring?: boolean;
};
type Point = [platform: number, offset: number];
type Stage = {
  title: string; hint: string; caption: string;
  tiles: Tile[]; spawns: [Point, Point]; hearts: Point[]; goal: number;
};

export const stages: Stage[] = [
  {
    title: "重庆 · 江风初遇", hint: "收集爱心，一起到信封下碰头", caption: "山城这么大，偏偏就遇见了你。",
    tiles: [
      { x: 0, y: 222, w: 90 }, { x: 113, y: 187, w: 62 },
      { x: 200, y: 153, w: 80 },
      { x: 305, y: 187, w: 62 }, { x: 390, y: 222, w: 90 },
    ],
    spawns: [[0, 40], [4, 50]], hearts: [[1, 31], [2, 40], [3, 31]], goal: 2,
  },
  {
    title: "上海 · 两岸来信", hint: "一人踩住左上开关，另一人过桥点亮右侧开关",
    caption: "在上海看了那么多画，还是最喜欢江边那张合照。",
    tiles: [
      { x: 0, y: 231, w: 96 }, { x: 108, y: 195, w: 76 },
      { x: 40, y: 155, w: 53 }, { x: 105, y: 113, w: 62, switch: 1 },
      { x: 204, y: 200, w: 97, bridge: true },
      { x: 320, y: 179, w: 54, switch: 2 }, { x: 393, y: 143, w: 87 },
    ],
    spawns: [[0, 25], [0, 63]], hearts: [[2, 26], [4, 48], [6, 44]], goal: 6,
  },
  {
    title: "亚庇 · 落日航线", hint: "搭上小船，踩弹簧跳到高处汇合",
    caption: "和你在海边等日落的时候，真想让太阳再慢一点。",
    tiles: [
      { x: 0, y: 219, w: 71 }, { x: 109, y: 197, w: 50, move: 26 },
      { x: 192, y: 181, w: 96, spring: true },
      { x: 321, y: 197, w: 50, move: -26 }, { x: 409, y: 219, w: 71 },
      { x: 196, y: 88, w: 88 },
    ],
    spawns: [[0, 30], [4, 41]], hearts: [[1, 25], [3, 25], [5, 44]], goal: 5,
  },
  {
    title: "重庆 · 万家灯火", hint: "分头点亮两端开关，再回到最高处相见",
    caption: "下次见面，让我好好抱抱你。",
    tiles: [
      { x: 190, y: 245, w: 100 },
      { x: 108, y: 210, w: 54, move: 10 }, { x: 0, y: 172, w: 72 },
      { x: 92, y: 134, w: 67 }, { x: 0, y: 96, w: 63, switch: 1 },
      { x: 318, y: 210, w: 54, move: -10 }, { x: 408, y: 172, w: 72 },
      { x: 321, y: 134, w: 67 }, { x: 417, y: 96, w: 63, switch: 2 },
      { x: 199, y: 96, w: 82, bridge: true },
    ],
    spawns: [[0, 31], [0, 69]], hearts: [[2, 36], [4, 31], [6, 36], [8, 32], [9, 41]], goal: 9,
  },
];

export type Player = {
  x: number; y: number; vx: number; vy: number; face: -1 | 1; floor: number;
  grace: number; buffer: number; respawn: number; jumpHeld: boolean;
};

export function position(tile: Tile, time: number) {
  return tile.x + (tile.move || 0) * Math.sin(time * 1.85);
}
export function point(stage: Stage, [index, offset]: Point, time: number) {
  const tile = stage.tiles[index];
  return { x: position(tile, time) + offset, y: tile.y };
}
export function spawn(level: number, id: Side): Player {
  const stage = stages[level], location = stage.spawns[id];
  const { x, y } = point(stage, location, 0);
  return { x, y, face: x < 240 ? 1 : -1, floor: location[0],
    vx: 0, vy: 0, grace: 0, buffer: 0, respawn: 0, jumpHeld: false };
}
export function newWorld(level: number) {
  return {
    level, players: [spawn(level, 0), spawn(level, 1)], time: 0,
    hearts: 0, lights: 0, together: 0,
  };
}
export type World = ReturnType<typeof newWorld>;
export type Sound = "jump" | "spring" | "heart" | "water" | "light" | "win" | "start";
export type Effect = (sound: Sound, x: number, y: number) => void;
export const blankInput = (): Input => ({ left: false, right: false, jump: false });
export const allHearts = (world: Pick<World, "level">) => (1 << stages[world.level].hearts.length) - 1;
export const bridgeOpen = (world: World) => world.level === 1 ? world.lights !== 0 : world.lights === 3;
export const arrived = (world: World, player: Player) => {
  const { tiles, goal } = stages[world.level];
  const tile = tiles[goal];
  return player.floor === goal && Math.abs(player.x - (tile.x + tile.w / 2)) <= 31;
};

// One-way platforms. Feet sweep through the floor even on a slow frame.
function move(world: World, id: Side, input: Input, dt: number, effect: Effect) {
  const player = world.players[id], stage = stages[world.level];
  if (player.respawn > 0) {
    player.respawn -= dt;
    if (player.respawn <= 0) Object.assign(player, spawn(world.level, id));
    return;
  }
  const direction = Number(input.right) - Number(input.left);
  const speed = direction * 132;
  if (direction) player.face = direction > 0 ? 1 : -1;
  const accel = dt * (player.floor >= 0 ? 1550 : 1050);
  player.vx += Math.max(-accel, Math.min(accel, speed - player.vx));
  if (player.floor >= 0) {
    const tile = stage.tiles[player.floor];
    player.x += position(tile, world.time) - position(tile, world.time - dt);
    player.grace = .096;
  } else player.grace -= dt;
  player.buffer = input.jump && !player.jumpHeld ? .125 : player.buffer - dt;
  player.jumpHeld = input.jump;
  if (player.grace > 0 && player.buffer > 0) {
    player.vy = -285;
    player.grace = player.buffer = 0;
    effect("jump", player.x, player.y);
  }
  player.x = Math.min(470, Math.max(10, player.x + player.vx * dt));
  const before = player.y;
  player.vy += 660 * dt;
  player.y += player.vy * dt;
  player.floor = -1;
  for (let i = 0; i < stage.tiles.length; i++) {
    const tile = stage.tiles[i];
    if ((tile.bridge && !bridgeOpen(world)) || before > tile.y || player.y < tile.y) continue;
    const x = position(tile, world.time);
    if (player.x < x - 5 || player.x > x + tile.w + 5) continue;
    player.y = tile.y;
    player.floor = i;
    player.vy = 0;
    if (tile.spring && Math.abs(player.x - x - tile.w / 2) < 13) {
      player.vy = -392;
      player.floor = -1;
      player.grace = player.buffer = 0;
      effect("spring", player.x, player.y);
    }
  }
  if (player.y > 283) {
    player.respawn = .42;
    effect("water", player.x, 259);
    return;
  }
  stage.hearts.forEach((location, index) => {
    if (world.hearts & (1 << index)) return;
    if (stage.tiles[location[0]].bridge && !bridgeOpen(world)) return;
    const { x, y } = point(stage, location, world.time);
    if (Math.abs(x - player.x) < 16 && Math.abs(y - 10 - player.y) < 22) {
      world.hearts |= 1 << index;
      effect("heart", x, y - 25);
    }
  });
}

export function plate(world: World, player: Player) {
  const tile = stages[world.level].tiles[player.floor];
  if (tile?.switch && Math.abs(player.x - tile.x - tile.w / 2) <= 17) return tile.switch;
  return 0;
}

// In network play each device owns only its runner. The other pose is relayed.
export function step(world: World, inputs: Input[], dt: number, effect: Effect, mine?: Side) {
  world.time += dt;
  if (mine !== 1) move(world, 0, inputs[0], dt, effect);
  if (mine !== 0) move(world, 1, inputs[1], dt, effect);
  const before = world.lights;
  const lit = plate(world, world.players[0]) | plate(world, world.players[1]);
  // In Shanghai the first switch has to stay pressed until the other one locks the bridge.
  world.lights = world.level === 1 ? (before & 2 || lit & 2 ? 3 : lit) : before | lit;
  if (world.lights & ~before) {
    const tile = stages[world.level].tiles.find(t => (t.switch || 0) & world.lights & ~before);
    if (tile) effect("light", tile.x + tile.w / 2, tile.y);
  }
  const together = world.hearts === allHearts(world) && world.players.every(p => arrived(world, p));
  world.together = together ? world.together + dt : 0;
  return world.together >= .38;
}
