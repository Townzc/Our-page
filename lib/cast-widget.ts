// SoundCloud Widget API, https://developers.soundcloud.com/docs/api/html5-widget/
// Use the widget's message transport so the remote code only runs in its own
// frame, never in the document containing our private album and letters.
const origin = "https://w.soundcloud.com";
export const recordingLink = "https://soundcloud.com/phillipasoo/helpless";
export const recordingFrame = origin + "/player/?url=https%3A//api.soundcloud.com/tracks/944290978" +
  "&visual=true&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false";

type Events = {
  playing: () => void;
  stopped: () => void;
  unavailable: () => void;
};

export function connectCastWidget(frame: HTMLIFrameElement, events: Events) {
  let ready = false;
  let pending = false;
  let playing = false;
  let interrupted = false;
  const loadTimeout = window.setTimeout(unavailable, 12000);
  let timeout: number | undefined;

  function send(method: string, value: string | null = null) {
    frame.contentWindow?.postMessage(JSON.stringify({ method, value }), origin);
  }

  function reset() {
    window.clearTimeout(timeout);
    pending = playing = false;
  }

  function unavailable() {
    reset();
    send("pause");
    events.unavailable();
  }

  function requestPlay() {
    pending = true;
    if (!ready) return;
    window.clearTimeout(timeout);
    // PLAY may be immediately followed by PAUSE on a blocked stream.
    // Only actual progress counts. Never open a popup on a background attempt.
    timeout = window.setTimeout(unavailable, 8500);
    send("play");
  }

  function receive(event: MessageEvent) {
    if (event.origin !== origin || event.source !== frame.contentWindow || typeof event.data !== "string") return;
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    switch (message?.method) {
      case "ready":
        if (ready) break;
        window.clearTimeout(loadTimeout);
        ready = true;
        for (const name of ["play", "playProgress", "pause", "finish", "error"]) {
          send("addEventListener", name);
        }
        send("getDuration");
        // WebKit rejects a first play from an asynchronous READY callback.
        // The next gesture can start playback directly without a stuck player.
        if (pending) {
          reset();
          events.stopped();
        }
        break;
      case "getDuration":
        // Don't silently substitute a regional preview for the cast recording.
        if (message.value > 0 && message.value < 240000) unavailable();
        break;
      case "play":
        if (interrupted) send("pause");
        else if (!pending && !playing && document.activeElement === frame) pending = true;
        break;
      case "playProgress":
        if (playing || !(message.value?.currentPosition > 0)) break;
        if (interrupted || !pending) { send("pause"); break; }
        window.clearTimeout(timeout);
        pending = false;
        playing = true;
        events.playing();
        break;
      case "finish":
      case "pause":
        if (playing) {
          reset();
          events.stopped();
        }
        break;
      case "error":
        unavailable();
        break;
    }
  }

  window.addEventListener("message", receive);
  return {
    get ready() { return ready; },
    play: requestPlay,
    pause() {
      reset();
      send("pause");
    },
    setInterrupted(value: boolean) {
      interrupted = value;
      if (value) this.pause();
    },
    disconnect() {
      window.clearTimeout(loadTimeout);
      reset();
      window.removeEventListener("message", receive);
    },
  };
}
