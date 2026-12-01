"use client";
import { useEffect, useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { checkSession } from "./SessionRenewal";
import "./letters.css";

export default function AccessGate() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    checkSession()
      .then((s) => {
        if (!active) return;
        if (s.member) {
          window.location.reload();
          return;
        }
        setConfigured(Boolean(s.configured));
      })
      .catch(() => {
        if (active) setError("暂时无法连接，请刷新重试。");
      });
    return () => {
      active = false;
    };
  }, []);
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      if (!res.ok) throw Error((await res.json()).error);
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "登录失败，请再试一次。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="atlas-gate">
      <div className="gate-inner">
        <KeyRound size={27} strokeWidth={1.3} aria-hidden="true" />
        <p className="letter-kicker">OUR ATLAS</p>
        <h1>两个人的地图</h1>
        {configured === false ? (
          <p>我们的私人空间还在布置中。</p>
        ) : (
          <form onSubmit={login}>
            <label>
              邮箱
              <input
                type="email"
                name="email"
                autoComplete="username"
                required
                maxLength={320}
              />
            </label>
            <label>
              密码
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                required
                maxLength={512}
              />
            </label>
            <button
              className="letter-button"
              disabled={busy || configured === null}
            >
              {busy ? "正在登录…" : "进入我们的空间"}
            </button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </main>
  );
}
