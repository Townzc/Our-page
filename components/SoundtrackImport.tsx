"use client";

import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import "./soundtrack-import.css";

const maxFileSize = 32 * 1024 * 1024;

function uploadFile(file: File, url: string, headers: Record<string, string>, signal: AbortSignal, onProgress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round(100 * event.loaded / event.total));
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error("音频上传失败，请重新选择文件。"));
    };
    request.onerror = () => reject(new Error("网络连接中断，请重新选择文件。"));
    request.onabort = () => reject(new DOMException("Upload aborted", "AbortError"));
    const abort = () => request.abort();
    signal.addEventListener("abort", abort, { once: true });
    request.onloadend = () => signal.removeEventListener("abort", abort);
    request.send(file);
  });
}

async function soundtrackAction<T>(body: object, signal: AbortSignal): Promise<T> {
  const response = await fetch("/api/soundtrack", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error || "配乐保存失败，请重试。");
  return result;
}

export default function SoundtrackImport({ onImported }: { onImported: () => void }) {
  const active = useRef<AbortController | null>(null);
  const [stage, setStage] = useState<"idle" | "prepare" | "upload" | "save">("idle");
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => () => active.current?.abort(), []);

  async function importFile(file: File) {
    if (active.current) return;
    const extension = /\.(mp3|m4a)$/i.exec(file.name)?.[1].toLowerCase();
    if (!extension) return setError("请选择 MP3 或 M4A 格式的音频。");
    if (!file.size) return setError("文件是空的，请重新选择。");
    if (file.size > maxFileSize) return setError("音频超过 32 MB，请选择较小的文件。");
    const controller = new AbortController();
    active.current = controller;
    setError("");
    setStage("prepare");
    setPercent(0);
    try {
      const upload = await soundtrackAction<{ id: string; uploadUrl: string; headers: Record<string, string> }>({
        action: "prepare",
        filename: file.name,
        size: file.size,
        type: extension === "mp3" ? "audio/mpeg" : "audio/mp4",
      }, controller.signal);
      setStage("upload");
      await uploadFile(file, upload.uploadUrl, upload.headers, controller.signal, setPercent);
      setStage("save");
      await soundtrackAction({ action: "complete", id: upload.id }, controller.signal);
      onImported();
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof TypeError ? "网络连接失败，请检查网络后重试。"
          : cause instanceof Error ? cause.message : "导入失败，请重试。");
      }
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setStage("idle");
    }
  }

  return (
    <div className="soundtrack-import">
      <p>导入可用的《Helpless》音频后，进入网站轻点页面就能听，顶部按钮可暂停。</p>
      <label className="soundtrack-import-file" aria-busy={stage !== "idle"}>
        <Upload size={15} aria-hidden="true" /> 选择 MP3 或 M4A
        <input type="file" aria-label="选择 MP3 或 M4A" accept=".mp3,.m4a,audio/mpeg,audio/mp4,audio/x-m4a" disabled={stage !== "idle"}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void importFile(file);
          }} />
      </label>
      <small>最大 32 MB</small>
      <span className="soundtrack-import-status" role="status">
        {stage === "prepare" && "正在准备上传…"}
        {stage === "upload" && `正在上传 ${percent}%`}
        {stage === "save" && "正在保存配乐…"}
      </span>
      {error && <p className="soundtrack-import-error" role="alert">{error}</p>}
    </div>
  );
}
