"use client";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { checkSession } from "./SessionRenewal";
import Mark from "./AtlasMark";
import "./access-gate.css";

export default function AccessGate() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [showPassword, setShowPassword] = useState(false);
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
  const EyeIcon = showPassword ? EyeOff : Eye;
  return (
    <main className="river-gate">
      <div className="wordmark"><Mark /><span>Our Atlas</span></div>
      <div className="river-login">
        <h1>两个人的地图</h1>
        <p>和你走过的路，想一遍遍重温。</p>
        {configured === false ? (
          <p>我们的私人空间还在布置中。</p>
        ) : (
          <form onSubmit={login}>
            <div className="river-field">
              <Mail aria-hidden="true" size={19} strokeWidth={1.45} />
              <input
                type="email"
                name="email"
                aria-label="邮箱"
                placeholder="邮箱"
                autoComplete="username"
                required
                maxLength={320}
              />
            </div>
            <div className="river-field">
              <LockKeyhole aria-hidden="true" size={19} strokeWidth={1.45} />
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                aria-label="密码"
                placeholder="密码"
                autoComplete="current-password"
                required
                maxLength={512}
              />
              <button
                type="button"
                aria-label={showPassword ? "隐藏密码" : "显示密码"}
                onClick={() => setShowPassword((show) => !show)}
              >
                <EyeIcon size={18} strokeWidth={1.5} />
              </button>
            </div>
            <button className="river-enter" disabled={busy || configured === null}>
              {busy ? "正在登录…" : "翻开我们的故事"}
              <ArrowRight size={18} strokeWidth={1.6} />
            </button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </main>
  );
}
