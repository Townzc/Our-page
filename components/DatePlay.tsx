"use client";
import { useState, useEffect } from "react";
import { Check, Heart, Plus, Utensils, NotebookPen } from "lucide-react";
import Dialog from "./Dialog";
import FoodWheel from "./FoodWheel";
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
  const [wish, setWish] = useState(""),
    [member, setMember] = useState("");
  const [pin, setPin] = useState(false),
    [city, setCity] = useState(""),
    [lat, setLat] = useState(""),
    [lng, setLng] = useState("");
  const isWishes = panel === "wishes" || panel.startsWith("wish:");
  useEffect(() => {
    fetch("/api/session")
      .then((r) => r.json())
      .then((s) => setMember(s.member))
      .catch(() => {});
  }, []);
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
        <FoodWheel
          onClose={() => setPanel("")}
          canSaveWish={wishes.ready && !wishes.pending}
          wishError={wishes.error}
          onSaveWish={async (text) => {
            if (await add(text)) setPanel("wishes");
          }}
        />
      )}
    </>
  );
}
