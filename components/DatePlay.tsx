"use client";
import { useState, useEffect, useRef } from "react";
import {
  Check,
  Heart,
  Plus,
  Shuffle,
  Utensils,
  NotebookPen,
} from "lucide-react";
import Dialog from "./Dialog";
import { useShared } from "./useShared";

type Wish = {
  id: string;
  text: string;
  done: boolean;
  hearts: string[];
  city?: string;
  lat?: number;
  lng?: number;
};
export default function DatePlay({
  panel,
  setPanel,
  onPlan,
}: {
  panel: string;
  setPanel: (v: string) => void;
  onPlan: (name: string) => void;
}) {
  const wishes = useShared<Wish[]>("wishes", []);
  const food = useShared<string[]>("food", [
    "火锅",
    "日料",
    "小吃",
    "面馆",
    "烧烤",
    "粤菜",
  ]);
  const [choice, setChoice] = useState(""),
    [wish, setWish] = useState(""),
    [menu, setMenu] = useState(""),
    [edit, setEdit] = useState(false),
    [member, setMember] = useState("");
  const [pin, setPin] = useState(false),
    [city, setCity] = useState(""),
    [lat, setLat] = useState(""),
    [lng, setLng] = useState("");
  const [activity, setActivity] = useState("");
  const isWishes = panel === "wishes" || panel.startsWith("wish:");
  const activities = [
    "去散步",
    "一起拍一张照",
    "去看夜景",
    "找一家书店",
    "吃一份甜品",
    "去公园坐一会儿",
  ];
  const [rotation, setRotation] = useState(0),
    [spinning, setSpinning] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    fetch("/api/session")
      .then((r) => r.json())
      .then((s) => setMember(s.member))
      .catch(() => {});
    return () => {
      if (timeout.current) clearTimeout(timeout.current);
    };
  }, []);
  const menuItems = [
    ...new Set(
      menu
        .split(/[,，、\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
  const validMenu =
    menuItems.length >= 2 &&
    menuItems.length <= 12 &&
    menuItems.every((s) => s.length <= 12);
  const palette = [
    "#d8b686",
    "#718386",
    "#ae8171",
    "#ecd5ad",
    "#495e65",
    "#bb936f",
    "#8a7972",
    "#d9bf99",
  ];
  async function add(
    text: string,
    place?: { city: string; lat: number; lng: number },
  ) {
    const value = text.trim();
    if (!value) return false;
    return wishes.save([
      ...wishes.value,
      {
        id: crypto.randomUUID(),
        text: value,
        done: false,
        hearts: member ? [member] : [],
        ...place,
      },
    ]);
  }
  function spin() {
    if (spinning || !food.value.length) return;
    const n = food.value.length,
      i = Math.floor(Math.random() * n);
    const target = (360 - ((i + 0.5) * 360) / n) % 360;
    setRotation(rotation + 1440 + ((target - (rotation % 360) + 360) % 360));
    setSpinning(true);
    setChoice("");
    setActivity("");
    timeout.current = setTimeout(() => {
      setChoice(food.value[i]);
      setSpinning(false);
    }, 1500);
  }
  return (
    <>
      <div className="play-links">
        <button onClick={() => setPanel("wishes")}>
          <NotebookPen />
          <span>
            一起做的事
            <small>
              {wishes.value.filter((w) => !w.done).length} 个待实现的愿望
            </small>
          </span>
          <span className="trailing">↗</span>
        </button>
        <button onClick={() => setPanel("wheel")}>
          <Utensils />
          <span>
            约会吃什么<small>转一转，让晚餐自己决定</small>
          </span>
          <span className="trailing">↗</span>
        </button>
      </div>
      {isWishes && (
        <Dialog title="一起做的事" onClose={() => setPanel("")}>
          <form
            className="wish-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const location = pin
                ? { city: city.trim(), lat: Number(lat), lng: Number(lng) }
                : undefined;
              if (pin && !location?.city) return;
              if (await add(wish, location)) {
                setWish("");
                setPin(false);
                setCity("");
                setLat("");
                setLng("");
              }
            }}
          >
            <div className="inline-form">
              <input
                aria-label="新愿望"
                value={wish}
                onChange={(e) => setWish(e.target.value)}
                maxLength={120}
                required
                placeholder="下一次，想和你……"
              />
              <button
                className="ink-button"
                disabled={!wishes.ready || wishes.pending}
              >
                <Plus size={17} />
                记下
              </button>
            </div>
            <button
              className="text-action"
              type="button"
              onClick={() => setPin(!pin)}
            >
              {pin ? "收起地点" : "在地图上标记想去的地方"}
            </button>
            {pin && (
              <div className="paper-form pin-form">
                <label>
                  城市
                  <input
                    value={city}
                    maxLength={40}
                    required
                    onChange={(e) => setCity(e.target.value)}
                  />
                </label>
                <label>
                  纬度
                  <input
                    type="number"
                    step="any"
                    min="-90"
                    max="90"
                    required
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                  />
                </label>
                <label>
                  经度
                  <input
                    type="number"
                    step="any"
                    min="-180"
                    max="180"
                    required
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                  />
                </label>
              </div>
            )}
          </form>
          {!wishes.value.length && (
            <p className="empty-note">把你想和对方做的第一件事写在这里。</p>
          )}
          <ul className="wish-list">
            {[...wishes.value]
              .sort(
                (a, b) =>
                  Number(a.done) - Number(b.done) ||
                  b.hearts.length - a.hearts.length,
              )
              .map((v) => (
                <li
                  className={panel === "wish:" + v.id ? "selected-wish" : ""}
                  key={v.id}
                >
                  <button
                    className={"wish-check " + (v.done ? "checked" : "")}
                    aria-label={v.done ? "恢复为待实现" : "标记为已实现"}
                    disabled={wishes.pending}
                    onClick={() =>
                      wishes.save(
                        wishes.value.map((w) =>
                          w.id === v.id ? { ...w, done: !w.done } : w,
                        ),
                      )
                    }
                  >
                    {v.done && <Check size={15} />}
                  </button>
                  <span className={v.done ? "strike" : ""}>
                    {v.text}
                    {v.city && <small className="wish-city">{v.city}</small>}
                  </span>
                  <button
                    className="heart-btn"
                    aria-label="我也想"
                    aria-pressed={v.hearts.includes(member)}
                    disabled={!member || wishes.pending}
                    onClick={() =>
                      wishes.save(
                        wishes.value.map((w) =>
                          w.id === v.id
                            ? {
                                ...w,
                                hearts: w.hearts.includes(member)
                                  ? w.hearts.filter((h) => h !== member)
                                  : [...w.hearts, member],
                              }
                            : w,
                        ),
                      )
                    }
                  >
                    <Heart size={15} />
                    {v.hearts.length}
                  </button>
                  {!v.done && (
                    <button
                      className="plan-wish"
                      onClick={() => onPlan(v.text)}
                    >
                      计划
                    </button>
                  )}
                </li>
              ))}
          </ul>
          {wishes.error && <p role="alert">{wishes.error}</p>}
        </Dialog>
      )}
      {panel === "wheel" && (
        <Dialog title="今天吃什么？" onClose={() => setPanel("")}>
          <div className="wheel-wrap">
            <span className="wheel-pointer" />
            <div
              className="wheel-disc"
              style={{
                transform: "rotate(" + rotation + "deg)",
                background:
                  "conic-gradient(" +
                  food.value
                    .map(
                      (_, i) =>
                        palette[i % palette.length] +
                        " " +
                        (i * 100) / food.value.length +
                        "% " +
                        ((i + 1) * 100) / food.value.length +
                        "%",
                    )
                    .join(",") +
                  ")",
              }}
            >
              {food.value.map((item, i) => (
                <span
                  key={item}
                  style={{
                    transform:
                      "rotate(" +
                      ((i + 0.5) * 360) / food.value.length +
                      "deg) translateY(-79px) rotate(90deg)",
                  }}
                >
                  {item}
                </span>
              ))}
            </div>
            <span className="wheel-hub">
              <Utensils size={19} />
            </span>
          </div>
          <div className="wheel-actions">
            <p aria-live="polite">
              {spinning
                ? "让它转一会儿…"
                : choice
                  ? "今天就吃「" + choice + "」"
                  : "指针会替我们选一家。"}
            </p>
            <button
              className="ink-button"
              disabled={spinning || !food.ready || food.pending}
              onClick={spin}
            >
              <Shuffle size={15} /> 转一转
            </button>
            {choice && (
              <button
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
            )}
            {choice && (
              <button
                className="outline-button"
                disabled={!wishes.ready || wishes.pending}
                onClick={async () => {
                  if (
                    await add(
                      "一起去吃" +
                        choice +
                        (activity ? "，然后" + activity : ""),
                    )
                  )
                    setPanel("wishes");
                }}
              >
                加入约会愿望
              </button>
            )}
            <button
              className="text-action"
              disabled={spinning}
              onClick={() => {
                setEdit(!edit);
                setMenu(food.value.join("、"));
              }}
            >
              编辑备选餐厅
            </button>
          </div>
          {edit && (
            <form
              className="paper-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (validMenu && (await food.save(menuItems))) {
                  setEdit(false);
                  setChoice("");
                }
              }}
            >
              <label>
                输入 2–12 项，每项最多 12 字，用顿号分开
                <textarea
                  required
                  value={menu}
                  onChange={(e) => {
                    e.target.setCustomValidity("");
                    setMenu(e.target.value);
                  }}
                />
              </label>
              <button
                className="ink-button"
                disabled={spinning || food.pending || !validMenu}
              >
                保存菜单
              </button>
            </form>
          )}
          {(food.error || wishes.error) && (
            <p role="alert">{food.error || wishes.error}</p>
          )}
        </Dialog>
      )}
    </>
  );
}
