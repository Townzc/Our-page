"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Check,
  Heart,
  MapPin,
  NotebookPen,
  Plus,
  Utensils,
} from "lucide-react";
import type { CityResult, CitySearchResponse } from "../lib/city-search-types";
import { hasWishLocation, wishPlace, type Wish, type WishPlace } from "../lib/wish";
import CitySearch from "./CitySearch";
import Dialog from "./Dialog";
import FoodWheel from "./FoodWheel";
import { useShared } from "./useShared";
import "./wishes.css";

function WishCityForm({
  initialCity = "",
  disabled,
  onSave,
  onCancel,
}: {
  initialCity?: string;
  disabled: boolean;
  onSave: (place: CityResult) => Promise<void>;
  onCancel?: () => void;
}) {
  const [query, setQuery] = useState(initialCity);
  const [selected, setSelected] = useState<CityResult>();
  const [resolving, setResolving] = useState(false);
  const [message, setMessage] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (message && !resolving) form.current?.querySelector("input")?.focus();
  }, [message, resolving]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (disabled || !query.trim() || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setResolving(true);
    setMessage("");
    try {
      let place = selected;
      if (!place) {
        const response = await fetch(
          "/api/cities?q=" + encodeURIComponent(query.trim()),
          {
            signal: controller.signal,
          },
        );
        if (!response.ok) throw Error();
        const { suggested, cities } =
          (await response.json()) as CitySearchResponse;
        if (!suggested) {
          setMessage(
            cities.length
              ? "请从搜索结果中选择具体城市。"
              : "没有找到这座城市，试试其他名称。",
          );
          return;
        }
        place = suggested;
      }
      if (!controller.signal.aborted) await onSave(place);
    } catch {
      if (!controller.signal.aborted)
        setMessage("城市搜索暂时不可用，请重试。");
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setResolving(false);
      }
    }
  }

  return (
    <form className="wish-city-form" ref={form} onSubmit={submit}>
      <div className="wish-city-fields">
        <CitySearch
          value={query}
          onChange={(value) => {
            setQuery(value);
            setSelected(undefined);
            setMessage("");
          }}
          onSelect={(place) => {
            setQuery(place.city);
            setSelected(place);
            setMessage("");
          }}
          label="城市名称"
          placeholder="搜索城市名"
          disabled={disabled || resolving}
        />
        <button
          type="submit"
          className="ink-button"
          disabled={disabled || resolving || !query.trim()}
        >
          <MapPin size={16} /> {resolving ? "保存中" : "记下"}
        </button>
      </div>
      {message && (
        <p className="wish-form-feedback" role="status">
          {message}
        </p>
      )}
      {onCancel && (
        <button type="button" className="text-action" onClick={onCancel}>
          取消补选
        </button>
      )}
    </form>
  );
}

export default function DatePlay({
  panel,
  setPanel,
  member,
  onPlan,
  onShowWishMap,
}: {
  panel: string;
  setPanel: (v: string) => void;
  member: string;
  onPlan: (name: string, place?: WishPlace) => void;
  onShowWishMap: (id: string) => void;
}) {
  const wishes = useShared<Wish[]>("wishes", []);
  const [wish, setWish] = useState("");
  const [mode, setMode] = useState<"city" | "activity">("city");
  const [attaching, setAttaching] = useState("");
  const [notice, setNotice] = useState("");
  const focusedRow = useRef<HTMLLIElement>(null);
  const isWishes = panel === "wishes" || panel.startsWith("wish:");

  useEffect(() => {
    if (panel.startsWith("wish:") && wishes.ready)
      focusedRow.current?.scrollIntoView({ block: "nearest" });
  }, [panel, wishes.ready]);

  function close() {
    setAttaching("");
    setNotice("");
    setPanel("");
  }

  async function add(text: string) {
    const value = text.trim();
    if (!value) return false;
    return wishes.save([
      ...wishes.value,
      {
        id: crypto.randomUUID(),
        text: value,
        done: false,
        hearts: [member],
      },
    ]);
  }

  async function savePlace(city: CityResult, existing?: Wish) {
    const place = wishPlace(city);
    // Reuse a former plain-text city wish so its date plans and hearts stay attached.
    const prior =
      existing ??
      wishes.value.find((w) =>
        hasWishLocation(w)
          ? w.cityId === city.id || (w.lat === city.lat && w.lng === city.lng)
          : w.text.trim() === city.city,
      );
    const id = prior?.id ?? crypto.randomUUID();
    if (!(prior && hasWishLocation(prior))) {
      const saved = await wishes.save(
        prior
          ? wishes.value.map((w) => (w.id === id ? { ...w, ...place } : w))
          : [
              ...wishes.value,
              { id, text: city.city, done: false, hearts: [member], ...place },
            ],
      );
      if (!saved) return;
    }
    setAttaching("");
    setNotice("");
    onShowWishMap(id);
  }

  async function toggleDone(wish: Wish) {
    if (
      await wishes.save(
        wishes.value.map((w) =>
          w.id === wish.id ? { ...w, done: !w.done } : w,
        ),
      )
    ) {
      if (hasWishLocation(wish)) {
        setNotice("");
        onShowWishMap(wish.id);
      } else {
        setNotice(wish.done ? "已恢复为待实现。" : "愿望已实现。");
      }
    }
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
        <Dialog title="一起做的事" onClose={close}>
          <div className="wish-modes" role="group" aria-label="愿望类型">
            <button
              type="button"
              aria-pressed={mode === "city"}
              onClick={() => {
                setMode("city");
                setAttaching("");
              }}
            >
              <MapPin size={15} /> 想去的城市
            </button>
            <button
              type="button"
              aria-pressed={mode === "activity"}
              onClick={() => {
                setMode("activity");
                setAttaching("");
              }}
            >
              <NotebookPen size={15} /> 想做的事
            </button>
          </div>
          {mode === "city" ? (
            <WishCityForm
              disabled={!wishes.ready || wishes.pending}
              onSave={savePlace}
            />
          ) : (
            <form
              className="inline-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await add(wish)) {
                  setWish("");
                  setNotice("愿望已记下。");
                }
              }}
            >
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
                disabled={!wishes.ready || wishes.pending || !wish.trim()}
              >
                <Plus size={17} />
                记下
              </button>
            </form>
          )}
          {notice && (
            <p className="wish-form-feedback" role="status">
              {notice}
            </p>
          )}
          <ul className="wish-list">
            {[...wishes.value]
              .sort(
                (a, b) =>
                  Number(a.done) - Number(b.done) ||
                  b.hearts.length - a.hearts.length,
              )
              .map((v) => {
                const located = hasWishLocation(v);
                const selected = panel === "wish:" + v.id;
                return (
                  <li
                    className={selected ? "selected-wish" : ""}
                    key={v.id}
                    ref={selected ? focusedRow : undefined}
                  >
                    <div className="wish-row">
                      {located ? (
                        <MapPin
                          className={
                            "wish-place-icon" + (v.done ? " visited" : "")
                          }
                          size={19}
                          aria-hidden="true"
                        />
                      ) : (
                        <button
                          className={"wish-check " + (v.done ? "checked" : "")}
                          aria-label={v.done ? "恢复为待实现" : "标记为已实现"}
                          disabled={wishes.pending}
                          onClick={() => void toggleDone(v)}
                        >
                          {v.done && <Check size={15} />}
                        </button>
                      )}
                      <span className="wish-row-text">
                        <span className={v.done && !located ? "strike" : ""}>
                          {v.text}
                        </span>
                        {located && (
                          <small className="wish-city">
                            {[
                              v.city === v.text ? "" : v.city,
                              v.region === v.city ? "" : v.region,
                              v.country,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                        )}
                      </span>
                      <button
                        className="heart-btn"
                        aria-label="我也想"
                        aria-pressed={v.hearts.includes(member)}
                        disabled={wishes.pending}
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
                    </div>
                    <div className="wish-actions">
                      {located ? (
                        <>
                          <button
                            type="button"
                            className="plan-wish"
                            onClick={() => onShowWishMap(v.id)}
                          >
                            <MapPin size={13} /> 看地图
                          </button>
                          <button
                            type="button"
                            className={
                              "wish-visit" + (v.done ? " visited" : "")
                            }
                            aria-pressed={v.done}
                            disabled={wishes.pending}
                            onClick={() => void toggleDone(v)}
                          >
                            <Check size={13} /> {v.done ? "已去过" : "去过了"}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="plan-wish"
                          onClick={() =>
                            setAttaching(attaching === v.id ? "" : v.id)
                          }
                        >
                          <MapPin size={13} /> 补选城市
                        </button>
                      )}
                      {!v.done && (
                        <button
                          className="plan-wish"
                          onClick={() =>
                            onPlan(v.text, located ? v : undefined)
                          }
                        >
                          计划
                        </button>
                      )}
                    </div>
                    {attaching === v.id && !located && (
                      <WishCityForm
                        key={v.id}
                        initialCity={v.city || v.text}
                        disabled={!wishes.ready || wishes.pending}
                        onSave={(place) => savePlace(place, v)}
                        onCancel={() => setAttaching("")}
                      />
                    )}
                  </li>
                );
              })}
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
