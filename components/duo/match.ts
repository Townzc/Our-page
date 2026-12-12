import {
  blankInput, headBump, headHeight, headRadius, newWorld, setLights, step, syncLoot, type Effect, type Player, type Side,
} from "./game";
import { stages } from "./routes";
import { joinRoom } from "./room";

export type Phase = "menu" | "connecting" | "waiting" | "failed" | "play" | "paused" | "won";
type Action = "restart" | "next" | "pause" | "resume";
type Snapshot = {
  leg: number; stamps: number; items: number; elapsed: number; charge: number; together: number;
  lamp: number; shieldUsed: boolean; respawn: number; jumps: number; trail: number;
  onHead?: number | null;
  side: Side; session: string; round: string; level: number; state: "play" | "paused" | "won";
  x: number; y: number; vx: number; vy: number; face: 1 | -1; floor: number;
  hearts: number; lights: number; time: number; command?: Action; request?: string; ack?: string; leaving?: boolean;
  peer?: string;
};
function isSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== "object") return false;
  const p = value as Snapshot;
  const section = stages[p.level]?.sections?.[p.leg];
  if (!section || !Number.isInteger(p.leg) || !Number.isInteger(p.level)) return false;
  return (p.side === 0 || p.side === 1) && typeof p.session === "string" && p.session.length > 0 && p.session.length < 80 &&
    typeof p.round === "string" && p.round.length < 80 &&
    (!p.command || (typeof p.request === "string" && p.request.length <= 80 &&
      ["restart","next","pause","resume"].includes(p.command))) &&
    [p.x, p.y, p.vx, p.vy, p.time, p.elapsed, p.trail, p.respawn, p.charge, p.together].every(Number.isFinite) &&
    p.x >= 0 && p.x <= section.width && p.y >= 0 && p.y < 300 && p.time >= 0 && p.elapsed >= 0 &&
    p.charge >= 0 && p.charge <= 1 && p.together >= 0 && p.together <= 1 &&
    Number.isInteger(p.jumps) && p.jumps >= 0 && p.jumps <= 3 &&
    (p.lamp === 0 || (Number.isInteger(p.lamp) && section.tiles[p.lamp]?.kind === "lamp")) &&
    typeof p.shieldUsed === "boolean" &&
    (p.onHead == null || (p.floor === -1 && Number.isFinite(p.onHead) && Math.abs(p.onHead) <= headRadius)) &&
    Number.isInteger(p.floor) && p.floor >= -1 && p.floor < section.tiles.length &&
    (p.face === 1 || p.face === -1) &&
    [p.hearts,p.stamps,p.items].every(Number.isInteger) && [0,1,3].includes(p.lights) &&
    ["play", "won", "paused"].includes(p.state);
}

// Each client simulates its own jumps immediately. The first member coordinates
// round changes and the finish so both screens always open the same postcard.
export class Match {
  world = newWorld(stages[0]);
  inputs = [blankInput(), blankInput()];
  online = false;
  private state: "play" | "won" | "paused" = "play";
  private menu = true;
  private peer = "";
  private session = "";
  private round = "";
  private contact = 0;
  private lastSent = 0;
  private network: "online" | "connecting" | "failed" = "connecting";
  private room?: ReturnType<typeof joinRoom>;
  private pose?: Pick<Player, "x" | "y">;
  private pending?: { command: Action; request: string };
  private ack?: string;

  constructor(readonly side: Side, readonly effect: Effect) {}

  get phase(): Phase {
    if (this.menu) return "menu";
    if (this.online) {
      if (this.network !== "online") return this.network;
      if (!this.peer || !this.round) return "waiting";
    }
    return this.state;
  }

  release() { this.inputs = [blankInput(), blankInput()]; }

  private detach() {
    this.peer = "";
    this.pose = this.pending = this.ack = undefined;
    this.release();
  }

  // Interpolation is visual only. A landing must be tested at the reported
  // position, never at the old horizontal coordinate with a newly received floor.
  frame() {
    if (!this.pose) return this.world;
    const players = this.world.players.slice();
    players[1-this.side] = { ...players[1-this.side], ...this.pose };
    // Interpolate a carried pair as a unit, never nudge the two hitboxes.
    for (const id of [0,1]) {
      const rider = players[id], base = players[1-id];
      if (rider.onHead !== null && base.floor >= 0 && !base.respawn) {
        players[id] = { ...rider, x: base.x + rider.onHead, y: base.y - headHeight };
      }
    }
    return { ...this.world, players };
  }

  choose(level: number, leg = 0, stamps = 0, elapsed = 0) {
    this.release();
    this.world = newWorld(stages[level], leg, stamps, elapsed);
    this.state = "play";
    this.pose = this.pending = undefined;
    if (this.online && this.side === 0) this.round = crypto.randomUUID();
  }

  start(online: boolean) {
    this.leave();
    this.online = online;
    this.menu = false;
    this.choose(this.world.level, this.world.leg, this.world.stamps, this.world.elapsed);
    this.effect("start", 240, 170);
    if (!online) return;
    this.session = crypto.randomUUID();
    this.network = "connecting";
    this.room = joinRoom(value => this.receive(value), state => {
      this.network = state;
      if (state !== "online") this.detach();
      else this.send();
    });
  }

  leave() {
    this.send(true);
    this.room?.close();
    this.room = undefined;
    this.online = false;
    this.menu = true;
    this.round = "";
    this.detach();
  }

  act(command: Action) {
    if (this.menu || (this.online && !this.peer)) return;
    if (this.online && this.side === 1) {
      this.pending = { command, request: crypto.randomUUID() };
      this.send();
      return;
    }
    if (command === "pause" && this.state === "play") this.state = "paused";
    else if (command === "resume" && this.state === "paused") this.state = "play";
    else if (command === "restart") {
      const { level, leg, stamps, elapsed } = this.world;
      this.choose(level, leg, stamps & ((1 << leg) - 1), elapsed);
    }
    else if (command === "next" && this.state === "won") {
      this.choose((this.world.level + 1) % stages.length);
    } else return;
    this.release();
    this.send();
  }

  private send(leaving?: boolean) {
    if (!this.room || this.network !== "online") return;
    const { time, level, leg, hearts, lights, players, stamps, items, charge, elapsed, together } = this.world;
    const { x, y, vx, vy, face, floor, onHead, lamp, shieldUsed, respawn, jumps, trail } = players[this.side];
    const packet: Snapshot = {
      side: this.side, session: this.session, round: this.round, level, state: this.state,
      leg, stamps, items, charge, elapsed, together, onHead, lamp, shieldUsed, respawn, jumps, trail,
      x, y, vx: Math.round(vx), vy: Math.round(vy), face, floor,
      time, hearts, lights, ...this.pending, ack: this.ack, peer: this.peer, leaving,
    };
    this.room.send(packet);
    this.lastSent = performance.now();
  }

  private receive(p: unknown) {
    if (!isSnapshot(p) || p.side === this.side || !this.online) return;
    // Pair each tab with only one opposite member, even on duplicate logins.
    if (this.peer && p.session !== this.peer) return;
    if (p.peer && p.peer !== this.session) return;
    if (p.leaving) {
      if (p.session === this.peer) this.detach();
      return;
    }
    const joined = this.peer !== p.session;
    this.peer = p.session;
    this.contact = performance.now();
    if (this.side === 1) {
      if (this.pending && p.ack === this.pending.request) this.pending = undefined;
      if (p.round !== this.round) {
        const advanced = !joined && this.round && p.level === this.world.level && p.leg === this.world.leg + 1;
        this.choose(p.level, p.leg, p.stamps, p.elapsed);
        this.round = p.round;
        if (advanced) this.effect("checkpoint", 240, 110);
      }
      if (p.state !== this.state) {
        this.release();
        if (!joined && p.state === "won") this.effect("win", 240, 100);
        this.state = p.state;
      }
      this.world.charge = p.charge;
      this.world.together = p.together;
      if (Math.abs(this.world.time - p.time) > .28 || p.state !== "play") this.world.time = p.time;
    } else if (p.round !== this.round) {
      this.send();
      return;
    } else if (p.command && this.ack !== p.request) {
      // Echo the command ID on subsequent snapshots until the guest sees it.
      this.ack = p.request;
      this.act(p.command);
      if (p.round !== this.round) return;
    }
    if (p.level !== this.world.level || p.leg !== this.world.leg) return;
    const actor = this.world.players[p.side];
    // Restore a session silently. Only changes during play should ring.
    const feedback = !joined && this.state === "play" ? this.effect : undefined;
    if (feedback && p.onHead != null && actor.onHead === null) headBump(this.world, this.side, feedback);
    if (p.lamp && p.lamp !== actor.lamp) {
      const lamp = this.world.section.tiles[p.lamp];
      feedback?.("lamp", lamp.x, lamp.y - 20);
    }
    if (!this.pose || Math.hypot(actor.x - p.x, actor.y - p.y) > 55) {
      this.pose = { x: p.x, y: p.y };
    }
    Object.assign(actor, {
      x: p.x, y: p.y, vx: p.vx, vy: p.vy, face: p.face, floor: p.floor, lamp: p.lamp,
      jumps: p.jumps, onHead: p.onHead ?? null, shieldUsed: p.shieldUsed, respawn: p.respawn, trail: p.trail,
    });
    syncLoot(this.world, p, feedback);
    // Only the host resolves gates. Ring the keys before their shared chord.
    if (this.side === 1) setLights(this.world, p.lights, feedback);
    if (joined) this.send();
  }

  update(dt: number) {
    if (this.online) {
      const now = performance.now();
      if (this.peer && now - this.contact > 3800) {
        this.detach();
      }
      const me = this.world.players[this.side];
      const moving = me.floor === -1 || Math.abs(me.vx) > 0;
      const interval = this.phase !== "play" ? 500 : moving ? 75 : 180;
      if (now - this.lastSent >= interval) this.send();
      if (this.pose) {
        const remote = this.world.players[1 - this.side];
        const weight = 1 - Math.exp(-dt * 28);
        this.pose.x += (remote.x - this.pose.x) * weight;
        this.pose.y += (remote.y - this.pose.y) * weight;
      }
    }
    if (this.phase !== "play") return;
    const { lights, hearts, items, stamps: beforeStamps } = this.world;
    const onHead = this.world.players[this.side].onHead;
    const finished = step(this.world, this.inputs, dt, this.effect, this.online ? this.side : undefined);
    if (finished && (!this.online || this.side === 0)) {
      const { level, leg, stamps, elapsed, time } = this.world;
      if (leg + 1 < stages[level].sections.length) {
        this.choose(level, leg+1, stamps, elapsed+time);
        this.effect("checkpoint", 240, 110);
      } else {
        this.state = "won";
        this.release();
        this.effect("win", 240, 100);
      }
      this.send();
    } else if (this.online && (lights !== this.world.lights || hearts !== this.world.hearts ||
          items !== this.world.items || beforeStamps !== this.world.stamps || onHead !== this.world.players[this.side].onHead)) {
      // Let the partner use a new bridge or an extra jump immediately, even
      // when the player holding a plate is otherwise standing still.
      this.send();
    }
  }
}
