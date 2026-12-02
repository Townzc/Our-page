"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Snapshot<T> = { value: T; revision: number };
export function useShared<T>(key: string, initial: T) {
  const fallback = useRef(initial);
  const [snapshot, setSnapshot] = useState<Snapshot<T>>({
    value: initial,
    revision: 0,
  });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const saving = useRef(false);
  const current = useRef(snapshot);
  const apply = useCallback((record: Snapshot<T>) => {
    const next = {
      value: record.value ?? fallback.current,
      revision: record.revision,
    };
    current.current = next;
    setSnapshot(next);
  }, []);
  useEffect(() => {
    let alive = true;
    async function refresh() {
      try {
        const r = await fetch("/api/state?key=" + encodeURIComponent(key), {
          cache: "no-store",
        });
        if (!r.ok) throw Error();
        const record = await r.json();
        if (
          alive &&
          !saving.current &&
          record.revision >= current.current.revision
        ) {
          apply(record);
          setReady(true);
        }
      } catch {
        if (alive) setError("暂时读不到手记，请刷新重试。");
      }
    }
    void refresh();
    const changed = (e: Event) => {
      if ((e as CustomEvent<string>).detail === key) void refresh();
    };
    window.addEventListener("our-page-state-updated", changed);
    window.addEventListener("focus", refresh);
    return () => {
      alive = false;
      window.removeEventListener("our-page-state-updated", changed);
      window.removeEventListener("focus", refresh);
    };
  }, [key, apply]);
  async function save(value: T) {
    if (!ready || saving.current) return false;
    saving.current = true;
    setPending(true);
    setError("");
    try {
      const r = await fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key,
          value,
          // The proposed value was derived from this render’s version. A refresh during an
          // async edit must conflict rather than attach an old value to a newer revision.
          revision: snapshot.revision,
        }),
      });
      const record = await r.json();
      if (r.status === 409) {
        apply(record);
        setError("另一位刚刚更新了内容，请核对后再保存。");
        return false;
      }
      if (!r.ok) throw Error();
      apply(record);
      window.dispatchEvent(
        new CustomEvent("our-page-state-updated", { detail: key }),
      );
      return true;
    } catch {
      setError("保存失败，你可以再试一次。");
      return false;
    } finally {
      saving.current = false;
      setPending(false);
    }
  }
  return { value: snapshot.value, ready, pending, error, save };
}
