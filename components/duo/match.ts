import {
  blankInput, headBump, headHeight, headRadius, newWorld, respawn, setLights, shielded, step, syncLoot,
  type Effect, type Player, type Side,
} from "./game";
import {
  betweenPackets, fightStep, lostDuel, maxLife, newBattle, validBattle, wonDuel,
  type Battle, type Impact, type Mode,
} from "./battle";
import { stages } from "./routes";
import { joinRoom } from "./room";

type State = "play" | "paused" | "won" | "lost";
export type Phase = "menu" | "connecting" | "waiting" | "failed" | State;
type Action = "restart" | "next" | "pause" | "resume";
type Snapshot = {
  leg: number; stamps: number; badges: number; items: number; elapsed: number; charge: number; together: number;
  lamp: number; shieldUsed: boolean; respawn: number; jumps: number; trail: number;
  immune: number; dash: number; dashReady: number; dashes: number;
  serial: number; sent: number; echo?: number; recall: number; guestShieldUsed?: boolean;
  onHead?: number | null;
  side: Side; session: string; round: string; level: number; state: State;
  mode: Mode; fire: boolean; taps: number; fight?: Battle;
  x: number; y: number; vx: number; vy: number; face: 1 | -1; floor: number;
  hearts: number; lights: number; time: number; command?: Action; request?: string; ack?: string; leaving?: boolean;
  peer?: string;
};

// Projectile motion on 2P is visual only. Keep full precision for collision
// checks on 1P and avoid sending five long floating-point strings per shot.
function snapshotFight(fight: Battle): Battle {
  if (!fight.shots.length) return fight;
  const tenth = (n:number) => Math.round(n*10)/10;
  return { ...fight, shots:fight.shots.map(s=>({
    ...s, x:tenth(s.x), y:tenth(s.y), vx:tenth(s.vx), vy:tenth(s.vy), life:Math.round(s.life*100)/100,
  })) };
}

function isSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== "object") return false;
  const p = value as Snapshot;
  const stage = stages[p.level];
  if (!Number.isInteger(p.level) || !Number.isInteger(p.leg) || !stage?.sections[p.leg] ||
      !["route","boss","practice","rush"].includes(p.mode) || (p.mode!=="route" && p.leg!==2) ||
      ![p.serial,p.taps,p.dashes,p.recall,p.badges].every(n => Number.isSafeInteger(n) && n>=0) ||
      !Number.isFinite(p.sent) || (p.echo!==undefined && !Number.isFinite(p.echo)) ||
      p.badges>7 || typeof p.fire!=="boolean" || (p.side===0 && typeof p.guestShieldUsed!=="boolean") ||
      (p.side===0 && !validBattle(p.fight,p.mode,p.level))) return false;
  const section = p.mode==="route" ? stage.sections[p.leg] : stage.arena;
  return (p.side === 0 || p.side === 1) && typeof p.session === "string" && p.session.length > 0 && p.session.length < 80 &&
    typeof p.round === "string" && p.round.length < 80 && (p.side===1 || !!p.round) &&
    (!p.command || (typeof p.request === "string" && p.request.length <= 80 &&
      ["restart","next","pause","resume"].includes(p.command))) &&
    [p.x, p.y, p.vx, p.vy, p.time, p.elapsed, p.trail, p.charge, p.together].every(Number.isFinite) &&
    [p.respawn, p.immune, p.dash, p.dashReady].every(n => Number.isFinite(n) && n >= 0 && n <= 3) &&
    p.x >= 0 && p.x <= section.width && p.y >= 0 && p.y < 300 && p.time >= 0 && p.elapsed >= 0 &&
    p.charge >= 0 && p.charge <= 1 && p.together >= 0 && p.together <= 1 &&
    Number.isInteger(p.jumps) && p.jumps >= 0 && p.jumps <= 3 &&
    (p.lamp === 0 || (Number.isInteger(p.lamp) && section.tiles[p.lamp]?.kind === "lamp")) &&
    typeof p.shieldUsed === "boolean" &&
    (p.onHead == null || (p.floor === -1 && Number.isFinite(p.onHead) && Math.abs(p.onHead) <= headRadius)) &&
    Number.isInteger(p.floor) && p.floor >= -1 && p.floor < section.tiles.length &&
    (p.face === 1 || p.face === -1) &&
    [p.hearts,p.stamps,p.items].every(Number.isInteger) && [0,1,3].includes(p.lights) &&
    ["play", "won", "paused", "lost"].includes(p.state);
}

// Each client simulates its own jumps immediately. The first member coordinates
// round changes and the finish so both screens always open the same postcard.
export class Match {
  world = newWorld(stages[0]);
  fight = newBattle(this.world);
  inputs = [blankInput(), blankInput()];
  online = false;
  private state: State = "play";
  private firing = [false,false];
  private tapped = [false,false];
  private taps = 0;
  private remoteTaps = 0;
  private dashes = 0;
  private remoteDashes = 0;
  private remoteDashed = false;
  private recall = 0;
  private serial = 0;
  private latest?: { session: string; serial: number };
  private menu = true;
  private peer = "";
  private session = "";
  private round = "";
  private contact = 0;
  private echo?: number;
  private delay = 0;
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

  release() {
    this.inputs = [blankInput(), blankInput()];
    this.firing.fill(false);
    this.tapped.fill(false);
    this.remoteDashed=false;
  }

  fire(side:Side,down:boolean) {
    if (down && this.phase!=="play" || this.firing[side]===down) return;
    this.firing[side]=down;
    if(down){ this.tapped[side]=true; this.taps++ }
    if(this.online && this.side===1)this.send();
  }

  private impact({id,kind,x,y,value}:Impact) {
    if (value===0 || value===1) {
      const p=this.world.players[value];
      if (kind==="deflect") p.shieldUsed=true;
      if (kind==="down" && !this.world.arena && (!this.online || this.side===0)) {
        respawn(this.world,value);
        if (value===1) this.recall=id;
      }
      if (kind==="stomp" && (!this.online || this.side===value)) {
        p.trail=.18;
        if (p.jumpHeld && p.floor<0 && p.onHead===null) {
          p.vy=-210;
          p.jumps=1;
        }
      }
    }
    this.effect(kind,x,y,value);
  }

  private detach() {
    this.peer = "";
    // A socket can disappear before its last command or acknowledgement
    // reaches the peer. Keep both IDs for this round until the next handshake.
    this.pose = undefined;
    this.echo = undefined;
    this.delay = 0;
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

  choose(level: number, leg = 0, stamps = 0, elapsed = 0, mode:Mode="route", badges = 0) {
    this.release();
    this.taps=this.remoteTaps=this.dashes=this.remoteDashes=this.recall=0;
    const story = mode==="route" || mode==="boss";
    this.world = newWorld(stages[level], leg, story ? stamps : 0, elapsed, mode!=="route", story ? badges : 0);
    this.fight = newBattle(this.world,mode);
    this.state = "play";
    this.pose = this.pending = undefined;
    if (this.online && this.side === 0) this.round = crypto.randomUUID();
  }

  start(online: boolean) {
    if (online && this.online && this.network==="failed") {
      // Manual retry replaces the transport only, preserving the current run.
      this.room?.close();
    } else {
      this.leave();
      this.online = online;
      this.menu = false;
      const { level,leg,stamps,elapsed,badges } = this.world;
      if (this.fight.mode==="rush") this.choose(0,2,0,0,"rush");
      else this.choose(level,leg,stamps,elapsed,this.fight.mode,badges);
      this.effect(this.world.arena ? "appear" : "start", 240, 170);
      if (!online) return;
      this.session = crypto.randomUUID();
    }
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
    this.pending = this.ack = undefined;
    this.latest = undefined;
    this.detach();
  }

  act(command: Action) {
    if (this.menu || (this.online && !this.peer)) return;
    if (command==="restart" && this.fight.mode==="rush" && this.state!=="lost") return;
    if (command==="next" && this.state!=="won") return;
    if (this.online && this.side === 1) {
      this.pending = { command, request: crypto.randomUUID() };
      this.send();
      return;
    }
    if (command === "pause" && this.state === "play") this.state = "paused";
    else if (command === "resume" && this.state === "paused") this.state = "play";
    else if (command === "restart" && this.fight.mode==="rush") this.choose(0,2,0,0,"rush");
    else if (command === "restart") {
      const { level, leg, stamps, elapsed, badges, arena } = this.world;
      const kept = arena ? 7 : (1 << leg) - 1;
      this.choose(level,leg,stamps & kept,elapsed,this.fight.mode,badges & kept);
    }
    else if (command === "next") {
      const next=(this.world.level+1)%stages.length;
      if (this.fight.mode==="rush") {
        // Only the host settles the previous fight. Replayed snapshots carry
        // the resulting HP and elapsed time, never a second heal.
        const {world,fight}=this;
        this.choose(next,2,0,next ? world.elapsed+world.time : 0,"rush");
        if (next) this.fight.fighters.forEach((hero,id)=>{
          hero.hp=Math.min(maxLife,fight.fighters[id].hp+1);
        });
      } else if (this.fight.mode==="practice") this.choose(next,2,0,0,"practice");
      else this.choose(next);
    } else return;
    this.release();
    this.send();
  }

  private send(leaving?: boolean) {
    if (!this.room || this.network !== "online") return;
    const { time, level, leg, hearts, lights, players, stamps, badges, items, charge, elapsed, together } = this.world;
    const { x, y, vx, vy, face, floor, onHead, lamp, shieldUsed, respawn, jumps, trail, immune, dash, dashReady } = players[this.side];
    const sent=performance.now();
    const packet: Snapshot = {
      side: this.side, session: this.session, round: this.round, level, state: this.state,
      sent, echo:this.echo===undefined ? undefined : this.echo+(sent-this.contact),
      serial: ++this.serial, recall: this.recall, guestShieldUsed: this.side===0 ? players[1].shieldUsed : undefined,
      immune, dash, dashReady, dashes: this.dashes, badges,
      mode:this.fight.mode, fire:this.firing[this.side], taps:this.taps,
      fight:this.side===0 ? snapshotFight(this.fight) : undefined,
      leg, stamps, items, charge, elapsed, together, onHead, lamp, shieldUsed, respawn, jumps, trail,
      x, y, vx: Math.round(vx), vy: Math.round(vy), face, floor,
      time, hearts, lights, ...this.pending, ack: this.ack, peer: this.peer, leaving,
    };
    this.room.send(packet);
    this.lastSent = sent;
  }

  private receive(p: unknown) {
    if (!isSnapshot(p) || p.side === this.side || !this.online) return;
    // Pair each tab with only one opposite member, even on duplicate logins.
    if (this.peer && p.session !== this.peer) return;
    if (p.peer && p.peer !== this.session) return;
    // Keep ordering across rounds and reconnects. A late snapshot must not
    // rewind a fight, resurrect a button press or reopen the previous stage.
    const known = this.latest?.session===p.session ? this.latest : undefined;
    if (known && p.serial <= known.serial) return;
    this.latest = { session:p.session, serial:p.serial };
    if (p.leaving) {
      if (p.session === this.peer) this.detach();
      return;
    }
    const joined = this.peer !== p.session;
    this.peer = p.session;
    this.contact = performance.now();
    // Echoing local elapsed time removes the wait until the next snapshot.
    // Half the remaining round trip estimates transit without clock sync.
    this.echo=p.sent;
    if (p.echo!==undefined) this.delay=Math.max(0,Math.min(.5,(this.contact-p.echo)/2000));
    const transit=p.state==="play" ? this.delay : 0;
    if (this.side === 1) {
      if (this.pending && p.ack === this.pending.request) this.pending = undefined;
      if (p.round !== this.round) {
        const advanced = !joined && this.round && p.level===this.world.level && p.mode==="route" && p.leg===this.world.leg+1;
        const entersArena = !joined && this.round && p.mode==="boss" && !this.world.arena;
        this.choose(p.level, p.leg, p.stamps, p.elapsed, p.mode, p.badges);
        this.round = p.round;
        if (advanced) this.effect("checkpoint", 240, 110);
        if (entersArena) this.effect("appear", 240, 100);
      }
      if (p.state !== this.state) {
        this.release();
        if (!joined && p.state === "won") this.effect("win", 240, 100);
        if (!joined && p.state === "lost") this.effect("defeat", 240, 100);
        this.state = p.state;
      }
      this.world.charge = p.charge;
      this.world.together = p.together;
      this.world.badges = p.badges;
      this.world.elapsed = p.elapsed;
      if (p.mode==="rush") this.world.time = p.time + transit;
      else if (Math.abs(this.world.time - p.time) > .28 || p.state !== "play") this.world.time = p.time;
    } else if (p.round !== this.round) {
      this.send();
      return;
    } else if (p.command && this.ack !== p.request) {
      // Echo the command ID on subsequent snapshots until the guest sees it.
      this.ack = p.request;
      this.act(p.command);
      if (p.round !== this.round) return;
    }
    if (p.level !== this.world.level || p.leg !== this.world.leg || p.mode!==this.fight.mode) return;
    // A checkpoint reset is durable game state. The short event history can
    // expire while disconnected. Ignore pre-reset poses until 2P echoes it.
    if (this.side===0 && p.recall!==this.recall) return;
    if (this.side===1) {
      if (p.guestShieldUsed) this.world.players[1].shieldUsed=true;
      if (p.recall!==this.recall) {
        this.recall=p.recall;
        respawn(this.world,1);
        this.send();
      }
    }
    const actor = this.world.players[p.side];
    // Restore a session silently. Only changes during play should ring.
    const feedback = !joined && this.state === "play" ? this.effect : undefined;
    if (feedback && p.dashes > this.remoteDashes) {
      this.remoteDashed=true;
      feedback("dash", p.x, p.y-16, p.side);
    }
    this.remoteDashes=p.dashes;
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
      jumps: p.jumps, onHead: p.onHead ?? null, shieldUsed: actor.shieldUsed || p.shieldUsed, respawn: p.respawn, trail: p.trail,
      immune: p.immune, dash: p.dash, dashReady: Math.max(0,p.dashReady-transit),
    });
    syncLoot(this.world, p, feedback);
    // Only the host resolves gates. Ring the keys before their shared chord.
    if (this.side === 1 && p.fight) {
      setLights(this.world, p.lights, feedback);
      const heard = this.fight.seq;
      this.fight=p.fight;
      this.fight.syncCooldown=Math.max(0,this.fight.syncCooldown-transit);
      if (!joined) for (const e of this.fight.events) if (e.id>heard) this.impact(e);
    } else if (this.side===0) {
      const playing = this.state==="play" && p.state==="play";
      this.firing[1]=playing && p.fire;
      if (playing && (!joined || !known) && p.taps>this.remoteTaps) this.tapped[1]=true;
      this.remoteTaps=p.taps;
    }
    if (joined) this.send();
  }

  update(dt: number) {
    if (this.online) {
      const now = performance.now();
      // A dropped key-up must not become several seconds of auto-fire.
      if (this.side===0 && now - this.contact > 350) this.firing[1]=false;
      if (this.peer && now - this.contact > 3800) {
        this.detach();
      }
      const me = this.world.players[this.side];
      const moving = me.floor === -1 || Math.abs(me.vx) > 0;
      const interval = this.phase !== "play" ? 500 : this.world.arena || this.fight.shots.length || me.dash || me.immune ? 65 : moving ? 75 : 180;
      if (now - this.lastSent >= interval) this.send();
      if (this.pose) {
        const remote = this.world.players[1 - this.side];
        const weight = 1 - Math.exp(-dt * 28);
        this.pose.x += (remote.x - this.pose.x) * weight;
        this.pose.y += (remote.y - this.pose.y) * weight;
      }
    }
    if (this.phase !== "play") return;
    if (this.online) {
      // Let short protection windows expire even if the next pose is lost.
      const other = this.world.players[1-this.side];
      if (!other.respawn) other.immune = Math.max(0,other.immune-dt);
      other.dash = Math.max(0,other.dash-dt);
      other.dashReady = Math.max(0,other.dashReady-dt);
    }
    const { lights, hearts, items, stamps: beforeStamps, badges: beforeBadges } = this.world;
    const {onHead,dash} = this.world.players[this.side];
    const {fight,world}=this;
    const inputs=world.arena ? this.inputs.map((input,i)=>fight.fighters[i].hp ? input : blankInput()) : this.inputs;
    const finished = step(world, inputs, dt, this.effect, this.online ? this.side : undefined);
    const dashed = !dash && world.players[this.side].dash>0;
    if (dashed) this.dashes++;
    if (this.online && this.side===1) {
      betweenPackets(fight,dt);
    } else {
      const before=fight.seq;
      for (const id of [0,1]) fight.fighters[id].shield=shielded(world,world.players[id]);
      // Compare the dash start times, not the moments the packets arrived.
      // One fixed step covers the offset between sampling and advancing 1P.
      const [a,b]=world.players;
      const syncWindow = this.online ? (dashed || this.remoteDashed) && a.dashReady>0 && b.dashReady>0 &&
        Math.abs(a.dashReady-b.dashReady)<=.4+dt+1e-6 : undefined;
      fightStep(fight,world,this.firing.map((down,i)=>down||this.tapped[i]),dt,syncWindow);
      this.remoteDashed=false;
      if (fight.foes.length && fight.foes.every(e=>!e.hp)) world.badges |= 1 << world.leg;
      this.tapped.fill(false);
      if (before!==fight.seq) {
        for (const e of fight.events) if(e.id>before)this.impact(e);
        if (this.online && performance.now()-this.lastSent>35)this.send();
      }
    }
    if ((!this.online || this.side === 0) && (finished || wonDuel(fight) || lostDuel(fight))) {
      const { level, leg, stamps, elapsed, time, badges } = this.world;
      if (world.arena) {
        this.state = lostDuel(fight) ? "lost" : "won";
        this.release();
        this.effect(this.state==="won" ? "win" : "defeat", 240, 100);
      } else if (leg + 1 < stages[level].sections.length) {
        this.choose(level, leg+1, stamps, elapsed+time, "route", badges);
        this.effect("checkpoint", 240, 110);
      } else {
        this.choose(level,leg,stamps,elapsed+time,"boss",badges);
        this.effect("appear", 240, 100);
      }
      this.send();
    } else if (this.online && (dashed || beforeBadges!==world.badges || lights !== this.world.lights || hearts !== this.world.hearts ||
          items !== this.world.items || beforeStamps !== this.world.stamps || onHead !== this.world.players[this.side].onHead)) {
      // Let the partner use a new bridge or an extra jump immediately, even
      // when the player holding a plate is otherwise standing still.
      this.send();
    }
  }
}
