"use client";
import { useEffect, useRef, useState } from "react";
import { AudioLines, Mic, Square, X } from "lucide-react";
import { audioMime, voiceByteLimit } from "../lib/voice";

export function setVoicePlaying(active: boolean) {
  window.dispatchEvent(new CustomEvent("atlas-voice", { detail: active }));
}

export function VoicePlayer({ voice }: { voice: string }) {
  const playing = useRef(false);
  function playback(active: boolean) {
    if (playing.current !== active) {
      playing.current = active;
      setVoicePlaying(active);
    }
  }
  useEffect(
    () => () => {
      if (playing.current) {
        playing.current = false;
        setVoicePlaying(false);
      }
    },
    [voice],
  );
  return (
    <audio
      controls
      preload="metadata"
      src={voice}
      aria-label="随信语音"
      onPlaying={() => playback(true)}
      onPause={() => playback(false)}
      onEnded={() => playback(false)}
      onError={() => playback(false)}
    />
  );
}

export function VoiceComposer({
  voice,
  busy,
  onBusy,
  onVoice,
  onError,
}: {
  voice: string | null;
  busy: boolean;
  onBusy: (value: boolean) => void;
  onVoice: (value: string | null) => void;
  onError: (value: string) => void;
}) {
  const recorder = useRef<MediaRecorder | null>(null);
  const alive = useRef(true);
  const interval = useRef<number | undefined>(undefined);
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      window.clearInterval(interval.current);
      const active = recorder.current;
      if (active) {
        if (active.state !== "inactive") active.stop();
        active.stream.getTracks().forEach((track) => track.stop());
        setVoicePlaying(false);
      }
    };
  }, []);
  async function attach(blob: Blob, type: string) {
    const mime = audioMime(type);
    if (!mime || !blob.size || blob.size > voiceByteLimit)
      throw Error("请选择 2 MB 以内的 MP3、M4A、WAV、Ogg 或 WebM 音频。");
    const voice = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(Error("无法读取这段语音。"));
      reader.readAsDataURL(blob.slice(0, blob.size, mime));
    });
    if (alive.current) onVoice(voice);
  }
  async function pick(file?: File) {
    if (!file) return;
    onBusy(true);
    onError("");
    try {
      await attach(file, file.type);
    } catch (e) {
      if (alive.current)
        onError(e instanceof Error ? e.message : "音频读取失败。");
    } finally {
      if (alive.current) onBusy(false);
    }
  }
  async function record() {
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      onError("这个浏览器暂不支持录音，可以选择现有的音频文件。");
      return;
    }
    const type = [
      "audio/webm;codecs=opus",
      "audio/mp4",
      "audio/ogg;codecs=opus",
    ].find((t) => MediaRecorder.isTypeSupported(t));
    if (!type) {
      onError("当前浏览器的录音格式暂不支持，可以选择音频文件。");
      return;
    }
    onBusy(true);
    onError("");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const active = new MediaRecorder(stream, {
        mimeType: type,
        audioBitsPerSecond: 64000,
      });
      recorder.current = active;
      const chunks: Blob[] = [];
      let size = 0;
      active.ondataavailable = (e) => {
        chunks.push(e.data);
        size += e.data.size;
        if (size > voiceByteLimit && active.state === "recording")
          active.stop();
      };
      active.onerror = () => {
        if (active.state !== "inactive") active.stop();
      };
      active.onstop = async () => {
        window.clearInterval(interval.current);
        stream?.getTracks().forEach((track) => track.stop());
        recorder.current = null;
        setVoicePlaying(false);
        if (!alive.current) return;
        setSeconds(null);
        try {
          await attach(new Blob(chunks), active.mimeType);
        } catch (e) {
          if (alive.current)
            onError(e instanceof Error ? e.message : "录音保存失败。");
        } finally {
          if (alive.current) onBusy(false);
        }
      };
      active.start(500);
      setSeconds(0);
      setVoicePlaying(true);
      const started = Date.now();
      interval.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - started) / 1000);
        setSeconds(elapsed);
        if (elapsed >= 90 && active.state === "recording") active.stop();
      }, 250);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      if (alive.current) {
        onError("未能开始录音，请检查麦克风权限，或选择音频文件。");
        onBusy(false);
      }
    }
  }
  return (
    <div className="letter-voice">
      {voice ? (
        <>
          <VoicePlayer voice={voice} />
          <button
            className="letter-quiet"
            type="button"
            disabled={busy}
            onClick={() => onVoice(null)}
            aria-label="移除语音"
          >
            <X size={15} />
            移除
          </button>
        </>
      ) : seconds !== null ? (
        <button
          type="button"
          className="letter-ghost"
          onClick={() => {
            if (recorder.current?.state === "recording")
              recorder.current.stop();
          }}
        >
          <Square size={13} /> 结束录音 · {seconds}s / 90s
        </button>
      ) : (
        <>
          <button
            className="letter-ghost"
            type="button"
            disabled={busy}
            onClick={() => void record()}
          >
            <Mic size={15} /> 录一段话
          </button>
          <label className="letter-upload">
            <AudioLines size={15} /> 选音频 <small>≤ 2 MB</small>
            <input
              type="file"
              disabled={busy}
              accept="audio/mpeg,audio/mp4,audio/webm,audio/ogg,audio/wav,.m4a,.mp3,.wav,.ogg,.webm"
              onChange={(e) => void pick(e.target.files?.[0])}
            />
          </label>
        </>
      )}
    </div>
  );
}
