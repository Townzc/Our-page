"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Music2, Pause, Play, X } from "lucide-react";

type Player = { playVideo(): void; pauseVideo(): void; destroy(): void };
type PlayerApi = {
  Player: new (frame: HTMLIFrameElement, options: {
    events: {
      onReady(event: { target: Player }): void;
      onStateChange(event: { data: number; target: Player }): void;
      onError(): void;
      onAutoplayBlocked(): void;
    };
  }) => Player;
};
type PlayerWindow = Window & { YT?: PlayerApi; onYouTubeIframeAPIReady?: () => void };
let apiRequest: Promise<PlayerApi> | undefined;

function loadPlayerApi(): Promise<PlayerApi> {
  const win = window as PlayerWindow;
  if (win.YT?.Player) return Promise.resolve(win.YT);
  if (apiRequest) return apiRequest;
  apiRequest = new Promise<PlayerApi>((resolve, reject) => {
    const script = document.createElement("script");
    const previous = win.onYouTubeIframeAPIReady;
    function ready() {
      previous?.();
      if (win.YT?.Player) {
        cleanup();
        resolve(win.YT);
      }
    }
    function cleanup() {
      window.clearTimeout(timer);
      if (win.onYouTubeIframeAPIReady === ready) win.onYouTubeIframeAPIReady = previous;
      script.onerror = null;
    }
    function fail() {
      cleanup();
      script.remove();
      apiRequest = undefined;
      reject(new Error("YouTube player unavailable"));
    }
    const timer = window.setTimeout(fail, 12000);
    win.onYouTubeIframeAPIReady = ready;
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = fail;
    document.head.append(script);
  });
  return apiRequest;
}

type Status = "loading" | "ready" | "playing" | "paused" | "blocked" | "failed";

export default function DailyTrackPlayer({
  interrupted, onRequestPlay, fallback,
}: { interrupted: boolean; onRequestPlay: () => void; fallback: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const player = useRef<Player | null>(null);
  const opened = useRef(false);
  const failed = useRef(false);
  const stallTimer = useRef<number | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);

  const close = useCallback(() => {
    opened.current = false;
    window.clearTimeout(stallTimer.current);
    player.current?.pauseVideo();
    setOpen(false);
  }, []);

  const showFallback = useCallback(() => {
    failed.current = true;
    window.clearTimeout(stallTimer.current);
    player.current?.pauseVideo();
    setStatus("failed");
  }, []);

  const play = useCallback((ready: Player) => {
    window.clearTimeout(stallTimer.current);
    stallTimer.current = window.setTimeout(() => {
      if (opened.current) showFallback();
    }, 12000);
    ready.playVideo();
  }, [showFallback]);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let active = true;
    let instance: Player | undefined;
    failed.current = false;
    const frame = document.createElement("iframe");
    frame.title = "Helpless · Phillipa Soo · 汉密尔顿百老汇原卡司";
    frame.width = "360";
    frame.height = "203";
    frame.allow = "autoplay *; encrypted-media *; fullscreen *; picture-in-picture *";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    const url = new URL("https://www.youtube-nocookie.com/embed/6frd_dHxPRs");
    url.search = new URLSearchParams({ enablejsapi: "1", playsinline: "1", origin: window.location.origin }).toString();
    frame.src = url.href;
    container.replaceChildren(frame);

    const initTimeout = window.setTimeout(() => { if (active) showFallback(); }, 15000);
    void loadPlayerApi().then(api => {
      if (!active || failed.current) return;
      instance = new api.Player(frame, {
        events: {
          onReady({ target }) {
            if (!active || failed.current) return;
            window.clearTimeout(initTimeout);
            player.current = target;
            setStatus("ready");
            if (opened.current) play(target);
          },
          onStateChange({ data, target }) {
            if (!active || failed.current) return;
            if (data === 1) {
              window.clearTimeout(stallTimer.current);
              if (!opened.current || document.hidden) target.pauseVideo();
              else setStatus("playing");
            } else if (data === 0) {
              close();
              setStatus("ready");
            } else if (data === 2) {
              window.clearTimeout(stallTimer.current);
              setStatus("paused");
            }
          },
          onAutoplayBlocked() {
            if (!active || failed.current || !opened.current) return;
            window.clearTimeout(stallTimer.current);
            setStatus("blocked");
          },
          onError() {
            if (!active) return;
            window.clearTimeout(initTimeout);
            showFallback();
          },
        },
      });
    }).catch(() => { if (active) showFallback(); });

    return () => {
      active = false;
      window.clearTimeout(initTimeout);
      window.clearTimeout(stallTimer.current);
      player.current = null;
      instance?.destroy();
      container.replaceChildren();
    };
  }, [attempt, close, play, showFallback]);

  useEffect(() => { if (interrupted) close(); }, [interrupted, close]);
  useEffect(() => {
    function onVisibility() { if (document.hidden) close(); }
    function onFocus(event: FocusEvent) {
      if (opened.current && event.target instanceof Element && event.target.closest("dialog[open]")) close();
    }
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("focusin", onFocus);
    };
  }, [close]);

  function togglePlayback() {
    if (opened.current) {
      close();
      return;
    }
    onRequestPlay();
    opened.current = true;
    // WebKit needs the visible, already-prepared player and the call within this same tap.
    flushSync(() => setOpen(true));
    if (!failed.current && player.current) play(player.current);
  }

  function closeFromPanel() {
    close();
    toggle.current?.focus({ preventScroll: true });
  }

  return (
    <>
      <button ref={toggle} type="button" className="music-toggle" onClick={togglePlayback}
        aria-expanded={open && !interrupted} aria-controls="daily-soundtrack" disabled={interrupted}
        aria-label={open ? "关闭 Helpless 播放器" : "播放日常配乐 Helpless"}>
        {status === "playing" && open ? <Pause size={15} aria-hidden="true" /> : <Music2 size={15} aria-hidden="true" />}
        <span lang="en">Helpless</span>
      </button>
      <section id="daily-soundtrack" className="daily-soundtrack daily-track-panel" aria-label="日常配乐"
        hidden={!open || interrupted} onKeyDown={event => {
          if (event.key === "Escape") closeFromPanel();
        }}>
        <div className="daily-track-heading">
          <span lang="en">Helpless</span>
          <button type="button" className="daily-track-close" aria-label="停止并关闭配乐" onClick={closeFromPanel}>
            <X size={17} aria-hidden="true" />
          </button>
        </div>
        <div className="daily-track-frame" ref={host} hidden={status === "failed"} />
        {open && !interrupted && (
          <>
            {status === "loading" && <p className="daily-track-status" role="status">正在连接播放器…</p>}
            {status === "blocked" && (
              <div className="daily-track-status">
                <p role="status">浏览器需要你轻点视频里的播放键。</p>
                <button className="daily-track-retry" type="button" onClick={showFallback}>切换播放器</button>
              </div>
            )}
            {status === "failed" && (
              <div className="daily-track-fallback">
                {fallback}
                <button className="daily-track-retry" type="button" onClick={() => {
                  setStatus("loading");
                  setAttempt(current => current + 1);
                }}><Play size={13} aria-hidden="true" /> 重试整曲播放</button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
