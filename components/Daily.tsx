"use client";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  ChevronRight,
  Heart,
  Feather,
  Cake,
  CalendarHeart,
  Settings2,
} from "lucide-react";
import type { Journal } from "@/lib/journal";
import Dialog from "./Dialog";
import { useShared } from "./useShared";
import "./daily.css";

type Settings = { birthday: string; meeting: string; zone: string };
const initial: Settings = { birthday: "", meeting: "", zone: "Asia/Shanghai" };
const notes = [
  ["我把地图放大了一点，发现最喜欢的地方都有你。", "中文", ""],
  [
    "Where shall we get lost together next?",
    "EN",
    "下一次，我们一起去哪里迷路？",
  ],
  [
    "Tecum, etiam dies ordinarii mihi cari sunt.",
    "LA",
    "和你在一起，连平常的日子我也珍惜。",
  ],
  ["想和你把下次见面，过成舍不得翻页的一天。", "中文", ""],
  [
    "I like the view best when you are in it.",
    "EN",
    "风景里有你的时候，我最喜欢。",
  ],
  ["Ubi tu es, ibi gaudeo.", "LA", "你在哪里，我就在哪里欢喜。"],
  ["今天也想坐在你旁边，分你碗里的一口。", "中文", ""],
  [
    "Keep me a seat by the window.",
    "EN",
    "给我留个靠窗的位置，我们一起看沿途。",
  ],
  ["下次拍照，我还想站在你身边。", "中文", ""],
];
function dailyNote(day: number, pool: string[][]) {
  const cycle = Math.floor(day / pool.length);
  let seed = (cycle * 2654435761) >>> 0;
  const deck = pool.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck[((day % deck.length) + deck.length) % deck.length];
}
function dateInZone(instant: Date, zone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: zone,
  }).formatToParts(instant);
  const part = (k: string) => parts.find((p) => p.type === k)?.value;
  return [part("year"), part("month"), part("day")].join("-");
}
function remaining(today: string, event: string, annual = false) {
  let target = annual ? today.slice(0, 4) + "-" + event : event;
  if (annual && target < today)
    target = Number(today.slice(0, 4)) + 1 + "-" + event;
  return Math.round(
    (Date.parse(target + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) /
      86400000,
  );
}
export function LifeCards({
  journal,
  onGift,
  onTheme,
  onToday,
  onWishes,
  onLetters,
}: {
  journal: Journal;
  onGift: () => void;
  onTheme: (v: string) => void;
  onToday?: (day: string) => void;
  onWishes: () => void;
  onLetters: () => void;
}) {
  const phrases = useShared<
    { text: string; translation: string; lang: string; created: string }[]
  >("quotes", []);
  const [compose, setCompose] = useState(false),
    [phrase, setPhrase] = useState(""),
    [gloss, setGloss] = useState(""),
    [lang, setLang] = useState("中文");
  const data = useShared<Settings>("settings", initial);
  const [time, setTime] = useState<Date | null>(null),
    [editing, setEditing] = useState(false),
    [translated, setTranslated] = useState(false);
  const [draft, setDraft] = useState(initial);
  const [session, setSession] = useState<{
    member: string;
    local: boolean;
  } | null>(null);
  const [accountError, setAccountError] = useState("");
  useEffect(() => {
    setTime(new Date());
    const timer = setInterval(() => setTime(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    fetch("/api/session")
      .then((r) => r.json())
      .then(setSession)
      .catch(() => {});
  }, []);
  const today = time ? dateInZone(time, data.value.zone) : "";
  useEffect(() => {
    if (today) onToday?.(today);
  }, [today, onToday]);
  const day = today.slice(5),
    code =
      day && day === journal.birthday
        ? "birthday"
        : day && day === journal.anniversary
          ? "anniversary"
          : "";
  useEffect(() => {
    onTheme(code);
  }, [code, onTheme]);
  const pool = [
    ...notes,
    ...phrases.value
      .filter((q) => q.created < today)
      .map((q) => [q.text, q.lang, q.translation]),
  ];
  const note =
    today && phrases.ready
      ? dailyNote(Math.floor(Date.parse(today + "T00:00:00Z") / 86400000), pool)
      : null;
  const events = [
    ...(journal.birthday
      ? [
          {
            name: session?.member === "b" ? "我的生日" : "她的生日",
            date: journal.birthday,
            yearly: true,
            icon: Cake,
          },
        ]
      : []),
    ...(journal.anniversary
      ? [
          {
            name: "我们的纪念日",
            date: journal.anniversary,
            yearly: true,
            icon: Heart,
          },
        ]
      : []),
    ...(data.value.birthday
      ? [
          {
            name: session?.member === "b" ? "对方的生日" : "我的生日",
            date: data.value.birthday,
            yearly: true,
            icon: Cake,
          },
        ]
      : []),
    ...(data.value.meeting
      ? [
          {
            name: "下次见面",
            date: data.value.meeting,
            yearly: false,
            icon: CalendarHeart,
          },
        ]
      : []),
  ];
  if (today)
    events.sort(
      (a, b) =>
        remaining(today, a.date, a.yearly) - remaining(today, b.date, b.yearly),
    );
  return (
    <>
      <section className="quote-paper" aria-label="每日情话">
        <div className="quote-top">
          <span className="kicker">
            <Heart size={15} strokeWidth={1.5} aria-hidden="true" />
            每日情话
          </span>
          <button
            className="postage"
            aria-label="写一句我们的情话"
            title="写一句我们的情话"
            onClick={() => setCompose(true)}
          >
            <Feather size={16} strokeWidth={1.45} aria-hidden="true" /> 写一句
          </button>
        </div>
        <p className={note?.[1] === "中文" || (translated && note?.[2]) ? "cn-quote" : ""}>
          {note ? (translated && note[2] ? note[2] : note[0]) : "…"}
        </p>
        <div className="quote-foot">
          <time dateTime={today || undefined}>{today ? today.replaceAll("-", " . ") : "　"}</time>
          {note?.[2] && (
            <button aria-pressed={translated} onClick={() => setTranslated(!translated)}>
              {translated ? "查看原文" : "中文释义"} <ChevronRight size={12} />
            </button>
          )}
        </div>
      </section>
      {compose && (
        <Dialog title="写一句我们的情话" onClose={() => setCompose(false)}>
          <form
            className="paper-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!phrase.trim()) return;
              if (
                await phrases.save([
                  ...phrases.value,
                  {
                    text: phrase.trim(),
                    lang,
                    translation: lang === "中文" ? "" : gloss.trim(),
                    created: today,
                  },
                ])
              ) {
                setCompose(false);
                setPhrase("");
                setGloss("");
              }
            }}
          >
            <label>
              语言
              <select value={lang} onChange={(e) => setLang(e.target.value)}>
                <option>中文</option>
                <option>English</option>
                <option>Latina</option>
                <option>其他语言</option>
              </select>
            </label>
            <label>
              原文
              <textarea
                required
                value={phrase}
                maxLength={180}
                onChange={(e) => setPhrase(e.target.value)}
              />
            </label>
            {lang !== "中文" && (
              <label>
                中文释义
                <input
                  value={gloss}
                  maxLength={180}
                  onChange={(e) => setGloss(e.target.value)}
                />
              </label>
            )}
            <small>从明天起，这句话也会出现在你们的每日抽选里。</small>
            {phrases.error && <p role="alert">{phrases.error}</p>}
            <button
              className="ink-button"
              disabled={!phrases.ready || phrases.pending || !today}
            >
              加入句库
            </button>
          </form>
        </Dialog>
      )}
      <section className="date-card" aria-label="值得期待的日子">
        <div className="minor-heading">
          <h3>
            <CalendarDays size={18} strokeWidth={1.5} aria-hidden="true" /> 值得期待的日子
          </h3>
          <button
            aria-label="编辑日期和身份设置"
            className="date-settings-link"
            onClick={() => {
              setDraft(data.value);
              setEditing(true);
            }}
          >
            <Settings2 size={14} aria-hidden="true" /> 日期设置
          </button>
        </div>
        {events
          .filter((e) => e.yearly || !today || e.date >= today)
          .map((e) => (
            <div className="date-row" key={e.name}>
              <span>
                <e.icon size={16} strokeWidth={1.5} aria-hidden="true" />
                {e.name}
                <small>
                  {(e.yearly ? e.date : e.date.slice(5)).replace("-", " / ")}
                </small>
              </span>
              <strong>
                {today ? remaining(today, e.date, e.yearly) : "·"}{" "}
                <small>天</small>
              </strong>
            </div>
          ))}
        {!data.value.meeting && (
          <button
            className="text-action"
            onClick={() => {
              setDraft(data.value);
              setEditing(true);
            }}
          >
            约定下一次见面 <ChevronRight size={14} />
          </button>
        )}
      </section>
      {code && (
        <button
          className="special-note"
          onClick={code === "birthday" ? onLetters : onWishes}
        >
          {code === "birthday" ? "拆开生日信" : "写下我们的下一站"}{" "}
          <ChevronRight size={16} />
        </button>
      )}
      {editing && (
        <Dialog title="我们的日期" onClose={() => setEditing(false)}>
          <form
            className="paper-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await data.save(draft)) setEditing(false);
            }}
          >
            <label>
              {session?.member === "b" ? "对方的生日" : "我的生日"}（月 / 日）
              <input
                value={draft.birthday}
                placeholder="MM-DD"
                pattern="(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])"
                maxLength={5}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value.length === 5) {
                    const d = new Date("2024-" + value + "T00:00:00Z");
                    e.target.setCustomValidity(
                      !Number.isFinite(d.valueOf()) ||
                        d.toISOString().slice(5, 10) !== value
                        ? "请输入有效的月日"
                        : "",
                    );
                  } else e.target.setCustomValidity("");
                  setDraft({ ...draft, birthday: value });
                }}
              />
            </label>
            <label>
              下次见面
              <input
                type="date"
                value={draft.meeting}
                onChange={(e) =>
                  setDraft({ ...draft, meeting: e.target.value })
                }
              />
            </label>
            <label>
              共同日历时区
              <select
                value={draft.zone}
                onChange={(e) => setDraft({ ...draft, zone: e.target.value })}
              >
                {[
                  "Asia/Shanghai",
                  "Asia/Tokyo",
                  "America/Los_Angeles",
                  "America/New_York",
                  "Europe/London",
                  "UTC",
                ].map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </label>
            {data.error && <p role="alert">{data.error}</p>}
            <button
              className="ink-button"
              disabled={!data.ready || data.pending}
            >
              保存日期
            </button>
          </form>
          {session?.member && (
            <button
              className="text-action"
              onClick={() => {
                setEditing(false);
                onGift();
              }}
            >
              {session.member === "a" ? "预览生日礼物" : "打开生日蛋糕"} <ChevronRight size={14} />
            </button>
          )}
          {session && (
            <div className="account-bar">
              {session.local
                ? "本机预览 · 身份 " + session.member.toUpperCase()
                : "已登录"}
              <button
                type="button"
                onClick={async () => {
                  try {
                    const r = await fetch(
                      "/api/session",
                      session.local
                        ? {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              member: session.member === "a" ? "b" : "a",
                            }),
                          }
                        : { method: "DELETE" },
                    );
                    if (!r.ok) throw Error();
                    location.reload();
                  } catch {
                    setAccountError("切换失败，请重试。");
                  }
                }}
              >
                {session.local ? "切换预览身份" : "退出登录"}
              </button>
              {accountError}
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}
