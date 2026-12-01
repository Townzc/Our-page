"use client";
import { useEffect, useRef, useState } from "react";
import { Dices, NotebookPen, RotateCw, Shuffle, Utensils } from "lucide-react";
import { menus } from "@/lib/dishes";
import Dialog from "./Dialog";
import { useShared } from "./useShared";
import "./food-wheel.css";

const all = "全部菜品";
const personal = "自定义菜单";
const palette = [
  "#36645f",
  "#9c5949",
  "#cba46d",
  "#446573",
  "#b48165",
  "#72656e",
];
const activities = [
  "去散步",
  "一起拍一张照",
  "去看夜景",
  "找一家书店",
  "吃一份甜品",
  "去公园坐一会儿",
];

function candidates(menu: string[]) {
  const shuffled = menu.slice();
  const slots = Math.min(palette.length, menu.length);
  for (let i = 0; i < slots; i++) {
    const j = i + Math.floor(Math.random() * (shuffled.length - i));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, slots);
}

type WheelProps = {
  canSaveWish: boolean;
  wishError: string;
  onSaveWish: (text: string) => Promise<void>;
};

function Dial({
  menu,
  onBusy,
  canSaveWish,
  wishError,
  onSaveWish,
}: WheelProps & { menu: string[]; onBusy: (busy: boolean) => void }) {
  const [slots, setSlots] = useState(() => candidates(menu));
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<number | null>(null);
  const [activity, setActivity] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      onBusy(false);
    },
    [onBusy],
  );

  function replace() {
    setWinner(null);
    setActivity("");
    setSlots(candidates(menu));
  }
  function spin(fromWholeMenu: boolean) {
    if (timer.current) return;
    const options = fromWholeMenu ? candidates(menu) : slots;
    if (!options.length) return;
    if (fromWholeMenu) setSlots(options);
    const index = Math.floor(Math.random() * options.length);
    const target = (360 - ((index + 0.5) * 360) / options.length) % 360;
    setWinner(null);
    setActivity("");
    setSpinning(true);
    onBusy(true);
    setRotation(rotation + 1440 + ((target - (rotation % 360) + 360) % 360));
    const delay = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : 1480;
    timer.current = setTimeout(() => {
      timer.current = null;
      setWinner(index);
      setSpinning(false);
      onBusy(false);
    }, delay);
  }
  const choice = winner === null ? "" : slots[winner];
  const background =
    "conic-gradient(" +
    slots
      .map(
        (_, i) =>
          palette[i] +
          " " +
          (i * 100) / slots.length +
          "% " +
          ((i + 1) * 100) / slots.length +
          "%",
      )
      .join(",") +
    ")";
  return (
    <>
      <div className="dinner-round">
        <div className="wheel-wrap" aria-hidden="true">
          <span className="wheel-pointer" />
          <div
            className="wheel-disc"
            style={{ transform: "rotate(" + rotation + "deg)", background }}
          >
            {slots.map((item, i) => {
              const angle = ((i + 0.5) * 360) / slots.length;
              return (
                <span
                  key={item}
                  style={{
                    transform: `rotate(${angle}deg) translateY(-58px) rotate(${-angle - (rotation % 360)}deg)`,
                  }}
                >
                  {item}
                </span>
              );
            })}
          </div>
          <span className="wheel-hub">
            <Utensils size={18} />
          </span>
        </div>
        <div className="dinner-options">
          <div className="dinner-options-head">
            <h3>这一轮候选</h3>
            {menu.length > slots.length && (
              <button
                type="button"
                className="text-action"
                disabled={spinning}
                onClick={replace}
              >
                <RotateCw size={13} /> 换一组
              </button>
            )}
          </div>
          <ol aria-label="本轮转盘候选">
            {slots.map((item, i) => (
              <li key={item} className={winner === i ? "picked" : undefined}>
                <b style={{ background: palette[i] }}>{i + 1}</b>
                {item}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="dinner-actions">
        <p role="status" className="dinner-result">
          {spinning
            ? "转盘正在选菜…"
            : choice
              ? "今天就吃「" + choice + "」"
              : "从这一轮菜里选一道。"}
        </p>
        <button
          type="button"
          className="ink-button"
          disabled={spinning}
          onClick={() => spin(false)}
        >
          <Shuffle size={15} /> 转一转
        </button>
        {menu.length > slots.length && (
          <button
            type="button"
            className="outline-button"
            disabled={spinning}
            onClick={() => spin(true)}
          >
            <Dices size={15} /> 从全部 {menu.length} 道里抽
          </button>
        )}
        {choice && (
          <>
            <button
              type="button"
              className="text-action"
              onClick={() =>
                setActivity(
                  activities[Math.floor(Math.random() * activities.length)],
                )
              }
            >
              {activity
                ? "吃完" + activity + " · 重抽"
                : "吃完做什么？也抽一个"}
            </button>
            <button
              type="button"
              className="outline-button"
              disabled={!canSaveWish}
              onClick={() =>
                onSaveWish(
                  "一起去吃" + choice + (activity ? "，然后" + activity : ""),
                )
              }
            >
              加入约会愿望
            </button>
          </>
        )}
        {wishError && <p role="alert">{wishError}</p>}
      </div>
    </>
  );
}

export default function FoodWheel({
  onClose,
  ...wish
}: WheelProps & { onClose: () => void }) {
  const custom = useShared<string[]>("food", []);
  const [filter, setFilter] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [browse, setBrowse] = useState(false);
  const groups = custom.value.length
    ? { ...menus, [personal]: custom.value }
    : menus;
  const selected =
    filter && (filter === all || groups[filter])
      ? filter
      : custom.value.length
        ? personal
        : all;
  const menu =
    selected === all
      ? Array.from(new Set(Object.values(groups).flat()))
      : groups[selected];
  const items = Array.from(
    new Set(
      draft
        .split(/[,，、\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );
  const valid = items.length <= 60 && items.every((s) => s.length <= 32);
  return (
    <Dialog title="今天吃什么？" onClose={onClose}>
      <div className="dinner-filter">
        <label>
          口味
          <select
            aria-label="筛选口味"
            value={selected}
            disabled={busy}
            onChange={(e) => setFilter(e.target.value)}
          >
            {[all, ...Object.keys(groups)].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <button
          className="text-action"
          onClick={() => setBrowse(!browse)}
          aria-expanded={browse}
        >
          {browse ? "收起菜名" : "浏览 " + menu.length + " 道菜"}
        </button>
      </div>
      {browse && (
        <ul className="dinner-catalog" aria-label="当前菜品清单">
          {menu.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      <Dial
        key={selected + JSON.stringify(menu)}
        menu={menu}
        onBusy={setBusy}
        {...wish}
      />
      <button
        type="button"
        className="text-action dinner-edit"
        onClick={() => {
          setEditing(!editing);
          setDraft(custom.value.join("、"));
        }}
        disabled={busy || !custom.ready || custom.pending}
      >
        <NotebookPen size={14} />
        {editing ? "收起编辑" : "编辑自定义菜单"}
      </button>
      {editing && (
        <form
          className="paper-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (valid && (await custom.save(items))) {
              setEditing(false);
              setFilter(items.length ? personal : all);
            }
          }}
        >
          <label>
            喜欢的菜或常去的小店
            <textarea
              aria-label="自定义菜名"
              value={draft}
              placeholder="每行一道，也可以用顿号分开"
              maxLength={2500}
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <small>
            {valid
              ? "最多 60 项，每项 32 字。清空后恢复内置菜单。"
              : "菜名超过 32 字或数量超过 60 项，请调整。"}
          </small>
          <button
            className="ink-button"
            disabled={busy || !valid || custom.pending}
          >
            保存菜单
          </button>
        </form>
      )}
      {custom.error && <p role="alert">{custom.error}</p>}
    </Dialog>
  );
}
