type RoomState = "online" | "connecting" | "failed";
const protocol = "v4";

// Supabase Realtime protocol v1 (JSON). The game sends fresh snapshots, so
// nothing is queued or replayed while disconnected or when the socket is busy.
export function joinRoom(
  receive: (value: unknown) => void,
  status: (state: RoomState) => void,
) {
  let closed = false;
  let failures = 0;
  let retry: number | undefined;
  let send: ((packet: object) => void) | undefined;
  let dispose: (() => void) | undefined;

  function reconnect() {
    dispose?.();
    dispose = send = undefined;
    if (closed) return;
    failures++;
    status(failures < 4 ? "connecting" : "failed");
    if (!closed) retry = window.setTimeout(connect, Math.min(15000, 1000 * 2 ** (failures - 1)));
  }

  async function connect() {
    if (closed) return;
    const request = new AbortController();
    const deadline = window.setTimeout(() => request.abort(), 12000);
    dispose = () => request.abort();
    try {
      const response = await fetch("/api/duo", { cache: "no-store", signal: request.signal });
      if (closed) return;
      if (response.status === 401 || response.status === 403) {
        status("failed");
        return;
      }
      if (!response.ok) throw Error();
      const config = await response.json();
      if (closed) return;
      if (config.local) {
        const channel = new BroadcastChannel("our-atlas-duo-" + protocol);
        dispose = () => channel.close();
        channel.onmessage = (event) => { if (!closed) receive(event.data); };
        send = packet => channel.postMessage(packet);
        status("online");
      } else {
        subscribe(config.url, config.topic+"-" + protocol);
      }
    } catch {
      if (!closed) reconnect();
    } finally {
      window.clearTimeout(deadline);
    }
  }

  function subscribe(url: string, topic: string) {
    const socket = new WebSocket(url);
    const timeout = window.setTimeout(reconnect, 12000);
    let heartbeat: number | undefined;
    let pending: string | undefined;
    let sequence = 0;
    dispose = () => {
      window.clearTimeout(timeout);
      window.clearInterval(heartbeat);
      socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
      socket.close();
    };
    socket.onclose = socket.onerror = reconnect;
    function push(event: string, payload: object, destination = topic) {
      const ref = String(++sequence);
      socket.send(JSON.stringify({ topic: destination, event, payload, ref }));
      return ref;
    }
    socket.onopen = () => {
      push("phx_join", {
        config: { broadcast: { self: false, ack: false }, presence: { enabled: false }, private: false },
      });
    };
    socket.onmessage = ({ data }) => {
      if (typeof data !== "string" || data.length > 16384) return;
      let message;
      try { message = JSON.parse(data); } catch { return; }
      if (message?.topic === "phoenix" && message.event === "phx_reply" && message.ref === pending) {
        pending = undefined;
        return;
      }
      if (message?.topic !== topic) return;
      const { event, payload, ref } = message;
      if (event === "phx_error" || event === "phx_close" || (event === "system" && payload?.status === "error")) {
        reconnect();
      } else if (event === "phx_reply" && ref === "1" && !send) {
        if (payload?.status !== "ok") return reconnect();
        window.clearTimeout(timeout);
        failures = 0;
        heartbeat = window.setInterval(() => {
          if (pending || socket.readyState !== WebSocket.OPEN) return reconnect();
          pending = push("heartbeat", {}, "phoenix");
        }, 15000);
        send = packet => {
          if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < 8192) {
            push("broadcast", { type: "broadcast", event: "game", payload: packet });
          }
        };
        status("online");
      } else if (event === "broadcast" && payload?.event === "game" && send) {
        receive(payload.payload);
      }
    };
  }

  status("connecting");
  void connect();
  return {
    send(packet: object) { send?.(packet); },
    close() {
      closed = true;
      window.clearTimeout(retry);
      dispose?.();
      dispose = send = undefined;
    },
  };
}
