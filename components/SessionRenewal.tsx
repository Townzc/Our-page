"use client";
import { useEffect } from "react";

export async function checkSession() {
  async function check() {
    const status = await fetch("/api/session", { cache: "no-store" });
    if (!status.ok) throw Error("暂时无法连接登录服务。");
    const session = await status.json();
    if (
      session.canRenew &&
      (!session.member || session.expiresAt <= Date.now() + 90000)
    ) {
      const renewed = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh: true }),
        cache: "no-store",
      });
      if (renewed.ok) return { ...session, ...(await renewed.json()) };
      if (renewed.status !== 401) throw Error("登录服务暂时不可用。");
    }
    return session;
  }
  return navigator.locks
    ? navigator.locks.request("our-atlas-session-renewal", check)
    : check();
}

export default function SessionRenewal() {
  useEffect(() => {
    let active = true;
    let pending = false;
    let timer: number;
    async function tick() {
      if (pending || !active || document.visibilityState === "hidden") return;
      pending = true;
      let next = 30000;
      try {
        const session = await checkSession();
        if (active && session.member && session.expiresAt > Date.now() + 90000)
          next = session.expiresAt - Date.now() - 60000;
        // Expiry can be reached while someone is composing. Keep their form mounted.
      } catch {
        /* Retry on the next focus or timer. */
      } finally {
        pending = false;
        if (active) {
          window.clearTimeout(timer);
          timer = window.setTimeout(tick, next);
        }
      }
    }
    void tick();
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return null;
}
