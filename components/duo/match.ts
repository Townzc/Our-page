import { blankInput, newWorld, stages, step, type Effect, type Player, type Side } from "./game";
import { joinRoom } from "./room";

export type Phase = "menu" | "connecting" | "waiting" | "failed" | "play" | "paused" | "won";
type Action = "restart" | "next" | "pause" | "resume";
type Snapshot = {
  side: Side; session: string; round: string; level: number; state: "play" | "paused" | "won";
  x: number; y: number; vx: number; vy: number; face: 1 | -1; floor: number;
  hearts: number; lights: number; time: number; command?: Action; request?: string; ack?: string; leaving?: boolean;
  peer?: string;
};
function isSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== "object") return false;
  const p = value as Snapshot;
  return (p.side === 0 || p.side === 1) && typeof p.session === "string" && p.session.length > 0 && p.session.length < 80 &&
    typeof p.round === "string" && p.round.length < 80 &&
    (!p.command || (typeof p.request === "string" && p.request.length <= 80 &&
      ["restart","next","pause","resume"].includes(p.command))) &&
    Number.isInteger(p.level) && !!stages[p.level] &&
    [p.x, p.y, p.vx, p.vy, p.time].every(Number.isFinite) &&
    p.x >= 0 && p.x <= 480 && p.y >= -100 && p.y < 350 && p.time >= 0 &&
    Number.isInteger(p.floor) && p.floor >= -1 && p.floor < stages[p.level].tiles.length &&
    (p.face === 1 || p.face === -1) &&
    Number.isInteger(p.hearts) && Number.isInteger(p.lights) &&
    ["play", "won", "paused"].includes(p.state);
}

// Each client simulates its own jumps immediately. The first member coordinates
// round changes and the finish so both screens always open the same postcard.
export class Match {
  world = newWorld(0);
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
    return { ...this.world, players };
  }

  choose(level: number) {
    this.release();
    this.world = newWorld(level);
    this.state = "play";
    this.pose = this.pending = undefined;
    if (this.online && this.side === 0) this.round = crypto.randomUUID();
  }

  start(online: boolean) {
    this.leave();
    this.online = online;
    this.menu = false;
    this.choose(this.world.level);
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
    else if (command === "restart") this.choose(this.world.level);
    else if (command === "next" && this.state === "won") {
      this.choose((this.world.level + 1) % stages.length);
    } else return;
    this.release();
    this.send();
  }

  private send(leaving?: boolean) {
    if (!this.room || this.network !== "online") return;
    const { time, level, hearts, lights, players } = this.world;
    const { x, y, vx, vy, face, floor } = players[this.side];
    const packet: Snapshot = {
      side: this.side, session: this.session, round: this.round, level, state: this.state,
      x: Math.round(x), y: Math.round(y), vx: Math.round(vx), vy: Math.round(vy), face, floor,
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
        this.choose(p.level);
        this.round = p.round;
      }
      if (p.state !== this.state) {
        this.release();
        if (p.state === "won") this.effect("win", 240, 100);
        this.state = p.state;
      }
      if (Math.abs(this.world.time - p.time) > .35) this.world.time = p.time;
    } else if (p.round !== this.round) {
      this.send();
      return;
    } else if (p.command && this.ack !== p.request) {
      // Echo the command ID on subsequent snapshots until the guest sees it.
      this.ack = p.request;
      this.act(p.command);
      if (p.round !== this.round) return;
    }
    if (p.level !== this.world.level) return;
    const actor = this.world.players[p.side];
    if (!this.pose || Math.hypot(actor.x - p.x, actor.y - p.y) > 55) {
      this.pose = { x: p.x, y: p.y };
    }
    Object.assign(actor, { x: p.x, y: p.y, vx: p.vx, vy: p.vy, face: p.face, floor: p.floor });
    if (p.hearts & ~this.world.hearts) this.effect("heart", p.x, p.y - 20);
    this.world.hearts |= p.hearts & ((1 << stages[p.level].hearts.length) - 1);
    // Only permanently lit switches propagate. Momentary pressure follows the pose.
    this.world.lights |= p.lights & (p.level === 1 ? 2 : 3);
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
    if (step(this.world, this.inputs, dt, this.effect, this.online ? this.side : undefined)
        && (!this.online || this.side === 0)) {
      this.state = "won";
      this.release();
      this.effect("win", 240, 100);
      this.send();
    }
  }
}
