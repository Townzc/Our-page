import type { Pickup, Section, Stage, Storm, Tile } from "./routes";
import type { CombatCue } from "./battle";

export type Side = 0 | 1;
export type Input = { left: boolean; right: boolean; jump: boolean; down: boolean; dash?:boolean };
export const blankInput = (): Input => ({ left: false, right: false, jump: false, down: false });
export type Sound = Pickup | "jump" | "double" | "triple" | "spring" | "land" |
  "water" | "bubble" | "storm" | "lamp" | "switch" | "unlock" | "start" | "checkpoint" | "win" |
  "ouch1" | "ouch2" | "dash" | CombatCue;
export type Effect = (sound: Sound, x: number, y: number, value?: number) => void;

export const gear = { blue: 1, pink: 2, wing: 4, magnet: 8, shield: 16 };
export const count = (bits: number) => bits.toString(2).replaceAll("0", "").length;
export const closed = 0, pressed = 1, locked = 3;
export const headHeight = 32, headRadius = 10;
export const dashCooldown=1.55;

// All times are in seconds. Physics and painting use the same moving geometry.
export function surface(t: Tile, time: number) {
  const offset = t.travel * Math.sin(time * 1.65 + t.phase);
  return { x: t.x + (t.kind === "buoy" ? offset : 0), y: t.y + (t.kind === "lift" ? offset : 0) };
}
export function cloud([x,y,dx,dy,speed]: Storm, time: number) {
  return { x: x + dx * Math.cos(time * speed), y: y + dy * Math.sin(time * speed) };
}
export const pulse = (tile: Tile, time: number) => (time + tile.phase) % 3.6;
export function solid(tile: Tile, time: number, lights: number) {
  if (tile.kind === "pulse") return pulse(tile, time) < 2.35;
  return tile.kind !== "gate" || lights !== closed;
}

function spawn(section: Section, side: Side, at = 0) {
  const tile = section.tiles[at];
  return {
    x: tile.x + (side ? 1 : -1) * (at ? 11 : 20), y: tile.y, vx: 0, vy: 0, face: 1 as 1|-1,
    floor: at, grace: 0, buffer: 0, jumps: 0, jumpHeld: false, downHeld: false, drop: -1,
    // Horizontal offset on the other player's head. Zero is a centred landing.
    onHead: null as number | null, groundedFor: 0, ouch: 0,
    lamp: at, safe: at, respawn: 0, immune: 0, shieldUsed: false, trail: 0,
    dash:0, dashReady:0, dashHeld:false, dashBuffer:0,
  };
}
export type Player = ReturnType<typeof spawn>;

export function newWorld(stage: Stage, leg = 0, stamps = 0, elapsed = 0, arena = false, badges=0) {
  const section = arena ? stage.arena : stage.sections[leg];
  const players = [spawn(section, 0), spawn(section, 1)];
  if (arena) { players[0].x=55; players[1].x=107 }
  return {
    level: stage.id, leg, section, arena, players, time: 0, elapsed,
    hearts: 0, lights: section.rule === "path" ? locked : closed, stamps, badges,
    items:arena && count(badges)>=2 ? gear.shield : 0,
    charge: 0, together: 0,
  };
}
export type World = ReturnType<typeof newWorld>;
export const allHearts = (section: Section) => (1 << section.heartCount) - 1;
export const ready = (w: World) => w.lights === locked && w.hearts === allHearts(w.section);
function support(w: World, p: Player) {
  if (p.onHead === null) return p.floor;
  return w.players[p === w.players[0] ? 1 : 0].floor;
}
export const arrived = (w: World, p: Player) =>
  support(w,p) === w.section.tiles.length - 1 && Math.abs(p.x - w.section.goal.x) <= 41;
export const shielded = (w: World, p: Player) => !!(w.items & gear.shield) && !p.shieldUsed;
type Loot = Pick<World, "hearts" | "items" | "stamps" | "leg">;
export const collected = (w: Loot, tile: Tile) => {
  const prize = tile.prize;
  if (!prize) return false;
  if (prize === "heart") return !!(w.hearts & tile.heart);
  if (prize === "stamp") return !!(w.stamps & (1 << w.leg));
  return !!(w.items & gear[prize]);
};

function award(w: World, tile: Tile, item: Pickup, effect?: Effect) {
  if (item === "heart") w.hearts |= tile.heart;
  else if (item === "stamp") w.stamps |= 1 << w.leg;
  else w.items |= gear[item];
  const { x, y } = surface(tile, w.time);
  effect?.(item, x, y - 23);
}

// A packet can contain several pickups. Apply each once, at its own ledge,
// so both screens play the correct notes even when a magnet reaches two hearts.
export function syncLoot(w: World, from: Loot, effect?: Effect) {
  const added = (from.items & ~w.items) | (from.hearts & ~w.hearts) | (from.stamps & ~w.stamps);
  if (from.leg !== w.leg || !added) return;
  for (const tile of w.section.tiles) {
    if (tile.prize && collected(from, tile) && !collected(w, tile)) award(w, tile, tile.prize, effect);
  }
}

function pickup(w: World, p: Player, side: Side, tile: Tile, item: Pickup, effect: Effect) {
  if (collected(w, tile) || (item === "blue" && side !== 0) || (item === "pink" && side !== 1)) return;
  if (tile.kind === "gate" && !w.lights) return;
  const { x,y } = surface(tile, w.time);
  const distance = Math.hypot(p.x - x, p.y - y + 8);
  if (distance <= (item === "heart" && (w.items & gear.magnet) ? 66 : 19)) award(w, tile, item, effect);
}

function miss(w: World, p: Player, side: Side, effect: Effect, storm: boolean) {
  const bubble = shielded(w,p);
  effect(bubble ? "bubble" : storm ? "storm" : "water", p.x, Math.min(259, p.y - 12));
  respawn(w,side,bubble);
}

export function respawn(w:World,side:Side,bubble=false) {
  const p=w.players[side];
  const { lamp, safe, shieldUsed, jumpHeld, downHeld } = p;
  Object.assign(p, spawn(w.section, side, bubble ? safe : lamp), {
    lamp, shieldUsed: shieldUsed || bubble, jumpHeld, downHeld,
    respawn: bubble ? .18 : .39, immune: 1.65,
  });
}

export function headBump(w: World, below: Side, effect: Effect) {
  const p = w.players[below];
  p.ouch = .98;
  effect(below === 0 ? "ouch1" : "ouch2", p.x, p.y - headHeight);
}

function move(w: World, side: Side, input: Input, dt: number, effect: Effect, launch: boolean) {
  const p = w.players[side], s = w.section;
  if (p.respawn > 0) {
    p.respawn = Math.max(0, p.respawn - dt);
    p.jumpHeld = input.jump;
    p.dashHeld=!!input.dash;
    p.dashBuffer=0;
    return;
  }
  p.trail = Math.max(0,p.trail-dt);
  p.immune = Math.max(0,p.immune-dt);
  const base = w.players[1-side];
  const head = base.y - headHeight;
  // Two slightly staggered landings from the same jump should finish side by
  // side. An intentional hop onto a partner has a settled support underneath.
  const canStand = base.floor >= 0 && base.groundedFor >= .16 && !base.respawn && head >= 33 &&
    solid(s.tiles[base.floor], w.time, w.lights);
  if (!canStand) p.onHead = null;
  const direction = Number(input.right) - Number(input.left);
  p.dashReady=Math.max(0,p.dashReady-dt);
  p.dash=Math.max(0,p.dash-dt);
  if (direction && !p.dash) p.face = direction > 0 ? 1 : -1;
  if (input.dash && !p.dashHeld) p.dashBuffer=.1;
  p.dashHeld=!!input.dash;
  if (p.dashBuffer>0 && !p.dashReady){
    p.dash=.15;
    p.dashReady=dashCooldown;
    p.immune=Math.max(p.immune,.245);
    p.dashBuffer=0;
    effect("dash",p.x,p.y-16,side);
  }
  p.dashBuffer=Math.max(0,p.dashBuffer-dt);
  const accel = dt * (p.floor >= 0 || p.onHead !== null ? 1550 : 1050);
  p.vx += Math.max(-accel, Math.min(accel, direction * 138 - p.vx));

  const ground = s.tiles[p.floor];
  if (p.onHead !== null || (ground && solid(ground,w.time,w.lights))) {
    if (p.onHead !== null) {
      p.x = base.x + p.onHead;
      p.y = head;
    } else {
      const from = surface(ground, w.time-dt), to = surface(ground, w.time);
      p.x += to.x-from.x;
      p.y = to.y;
    }
    p.grace = .096;
    p.jumps = 0;
    if (input.down && !p.downHeld && (p.onHead !== null || (p.floor > 0 && (w.arena || p.floor !== s.tiles.length-1)))) {
      p.drop = p.floor;
      p.floor = -1;
      p.onHead = null;
      p.y += 2;
      p.vy = 65;
      p.grace = 0;
    }
  } else {
    p.floor = -1;
    p.grace -= dt;
  }
  p.downHeld = input.down;
  if (input.jump && !p.jumpHeld) p.buffer = .12;
  p.jumpHeld = input.jump;
  const spring = launch || (p.floor >= 0 && (ground.kind === "spring" || (ground.kind === "couple" && w.lights === locked))
    && Math.abs(p.x-ground.x) < (ground.kind === "spring" ? 18 : 46));
  const first = p.grace > 0;
  const used = first ? 0 : Math.max(1,p.jumps);
  if (spring || (p.buffer > 0 && used < (w.items & gear.wing ? 3 : 2))) {
    p.jumps = spring ? 1 : used+1;
    p.vy = spring ? -399 : first ? -285 : -274;
    p.grace = p.buffer = 0;
    p.floor = -1;
    p.onHead = null;
    p.trail = spring || !first ? .25 : 0;
    effect(spring ? "spring" : first ? "jump" : p.jumps === 3 ? "triple" : "double", p.x, p.y);
  } else p.buffer = Math.max(0, p.buffer - dt);

  const limit = w.lights === closed && p.x < s.barrier ? s.barrier-10 : s.width-11;
  // Keep a burst on the same ledge / gate / pickup collision path as walking.
  const speed=p.dash ? 356*p.face : p.vx;
  p.x = Math.min(limit, Math.max(11, p.x + speed * dt));
  const before = p.y;
  p.vy += 660 * dt;
  p.y += p.vy * dt;
  if (p.y < 33) { p.y = 33; p.vy = Math.max(0,p.vy); }
  // Sweep relative to each ledge, including descending lifts and thin decks.
  const previousFloor = p.floor;
  p.floor = -1;
  // Heads are one-way ledges. Side contact and upward jumps never displace
  // either player. Holding down lets a runner land on the same patch of ground.
  const onHead = canStand && previousFloor < 0 && !input.down && p.vy > 0 && before <= head && p.y >= head &&
    Math.abs(p.x - base.x) <= headRadius;
  if (p.vy >= 0) {
    for (let i=0;i<s.tiles.length;i++) {
      const tile = s.tiles[i];
      if (i === p.drop || !solid(tile,w.time,w.lights)) continue;
      const {x,y} = surface(tile,w.time);
      if (Math.abs(p.x-x) > tile.w/2+4 || p.y < y) continue;
      if (onHead && y > head) continue;
      if (i !== previousFloor && before > surface(tile,w.time-dt).y + .01) continue;
      p.y = y;
      p.floor = i;
      const landed = previousFloor < 0 && p.vy > 210;
      p.vy = p.jumps = 0;
      p.drop = -1;
      if (tile.kind === "stone" || tile.kind === "lamp") p.safe = i;
      if (tile.kind === "lamp" && p.lamp !== i) {
        p.lamp = i;
        effect("lamp",x,y-20);
      } else if (landed && tile.kind !== "spring") {
        effect("land", p.x, y);
      }
      break;
    }
  }
  if (p.floor < 0 && onHead) {
    if (p.onHead === null) headBump(w, side === 0 ? 1 : 0, effect);
    p.onHead = p.x - base.x;
    p.y = head;
    p.vy = p.jumps = 0;
    p.grace = .096;
  } else p.onHead = null;
  if (p.drop >= 0 && p.y > surface(s.tiles[p.drop],w.time).y + 9) p.drop = -1;
  if (p.y > 282) return miss(w,p,side,effect,false);
  if (!p.immune) for (const hazard of s.storms) {
    const hit = cloud(hazard,w.time);
    if (Math.abs(hit.x-p.x) < 16 && Math.abs(hit.y-p.y+16) < 18) return miss(w,p,side,effect,true);
  }
  for (const tile of s.tiles) if (tile.prize) pickup(w,p,side,tile,tile.prize,effect);
}

function plate(w: World, player: Player) {
  const t = w.section.tiles[support(w,player)];
  if (player.respawn || !t || Math.abs(player.x-t.x) > (t.kind === "couple" ? 45 : t.w/2-2)) return "";
  return t.kind;
}

export function setLights(w: World, lights: number, effect?: Effect) {
  const before = w.lights;
  w.lights = lights;
  if (!effect || lights <= before) return;
  const kind = w.section.rule === "launch" ? "couple" : lights === pressed ? "left" : "gate";
  const source = w.section.tiles.find(t => t.kind === kind);
  if (source) effect(lights === pressed ? "switch" : "unlock", source.x, source.y);
}

// Paired switches are decided from both actual positions on the host. They
// cannot be latched by stepping on two plates in sequence with one runner.
function mechanism(w: World, dt: number, effect: Effect) {
  if (w.lights === locked) return;
  const rule = w.section.rule;
  const positions = w.players.map(p=>plate(w,p));
  const left = positions.includes("left");
  const aligned = rule === "launch" ? positions.every(k => k === "couple") : left && positions.includes("right");
  w.charge = aligned ? Math.min(1,w.charge + dt/.36) : 0;
  const active = rule === "keys" ? (w.items & 3) === 3 : w.charge >= 1;
  setLights(w, active ? locked : rule === "relay" && left ? pressed : closed, effect);
}

export function step(w: World, inputs: Input[], dt: number, effect: Effect, mine?: Side) {
  w.time += dt;
  for (const p of w.players) {
    p.ouch = Math.max(0, p.ouch - dt);
    p.groundedFor = p.floor >= 0 && !p.respawn ? p.groundedFor + dt : 0;
  }
  // Capture a double launch before either runner leaves the pad.
  const launch = w.section.rule === "launch" && w.lights === locked &&
    w.players.some(p=>p.onHead!==null) && w.players.every(p=>plate(w,p)==="couple");
  if (mine !== undefined) move(w,mine,inputs[mine],dt,effect,launch);
  else {
    // Advance the carrier first, including the frame of a landing on a moving boat.
    const [a,b] = w.players;
    const first = a.floor < 0 && b.floor >= 0 ? 1 : 0;
    const second = first === 0 ? 1 : 0;
    move(w,first,inputs[first],dt,effect,launch);
    move(w,second,inputs[second],dt,effect,launch);
  }
  if (mine === 1 || w.arena) return false;
  mechanism(w,dt,effect);
  w.together = ready(w) && w.players.every(p=>arrived(w,p)) ? w.together + dt : 0;
  return w.together >= .46;
}
