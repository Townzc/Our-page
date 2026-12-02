"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { CityResult, CitySearchResponse } from "@/lib/city-search-types";
import "./CitySearch.css";

type Props = {
  value: string;
  onChange: (text: string) => void;
  onSelect: (place: CityResult) => void;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
};

export default function CitySearch({
  value,
  onChange,
  onSelect,
  label = "城市",
  placeholder = "搜索城市名称",
  disabled = false,
}: Props) {
  const id = useId();
  const container = useRef<HTMLDivElement>(null);
  const outsidePress = useRef(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [composing, setComposing] = useState(false);
  const [retry, setRetry] = useState(0);
  const [response, setResponse] = useState<{
    query: string;
    cities: CityResult[];
    failed?: boolean;
  } | null>(null);
  const query = value.trim();
  const show = open && !disabled && !composing && query.length > 0;
  const results = response?.query === query ? response : null;
  const cities = results?.cities || [];

  // The results occupy space in the form. Keep them in place through a tap so
  // controls below the list cannot move out from under the pointer mid-click.
  useEffect(() => {
    if (!open) return;
    const isOutside = (target: EventTarget | null) =>
      target instanceof Node && !container.current?.contains(target);
    const pointerDown = (event: PointerEvent) => { outsidePress.current = isOutside(event.target); };
    const click = (event: MouseEvent) => {
      if (outsidePress.current && isOutside(event.target)) setOpen(false);
      outsidePress.current = false;
    };
    const reset = () => { outsidePress.current = false; };
    document.addEventListener("pointerdown", pointerDown, true);
    document.addEventListener("click", click);
    document.addEventListener("keydown", reset, true);
    document.addEventListener("pointercancel", reset, true);
    return () => {
      reset();
      document.removeEventListener("pointerdown", pointerDown, true);
      document.removeEventListener("click", click);
      document.removeEventListener("keydown", reset, true);
      document.removeEventListener("pointercancel", reset, true);
    };
  }, [open]);

  useEffect(() => {
    if (!show) return;
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      try {
        const res = await fetch("/api/cities?q=" + encodeURIComponent(query), {
          signal: controller.signal,
        });
        if (!res.ok) throw Error();
        const data: CitySearchResponse = await res.json();
        if (!controller.signal.aborted) setResponse({ query, cities: data.cities });
      } catch {
        if (!controller.signal.aborted)
          setResponse({ query, cities: [], failed: true });
      }
    }, 170);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [show, query, retry]);

  function select(place: CityResult) {
    setOpen(false);
    setActive(-1);
    onSelect(place);
  }

  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || composing) return;
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const last = cities.length - 1;
      const next = event.key === "ArrowDown" ? (active < last ? active + 1 : 0)
        : (active > 0 ? active - 1 : last);
      setActive(next);
      document.getElementById(id + "-option-" + next)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && show && cities[active]) {
      event.preventDefault();
      select(cities[active]);
    }
  }

  return (
    <div ref={container} className="city-search" onBlur={(event) => {
      if (!outsidePress.current && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <label htmlFor={id + "-input"}>{label}</label>
      <input id={id + "-input"} role="combobox" aria-autocomplete="list"
        aria-expanded={show} aria-controls={show ? id + "-list" : undefined}
        aria-activedescendant={show && cities[active] ? id + "-option-" + active : undefined}
        placeholder={placeholder} value={value} maxLength={100}
        autoComplete="off" disabled={disabled}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
        onKeyDown={keyDown}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={() => setComposing(false)}
        onChange={(event) => {
          setActive(-1);
          setOpen(true);
          onChange(event.target.value);
        }}
      />
      {show && (
        <div className="city-search-panel">
          <ul id={id + "-list"} role="listbox" aria-label="匹配的城市">
            {cities.map((place, index) => (
              <li key={place.id} id={id + "-option-" + index} role="option"
                aria-selected={index === active}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => select(place)}>
                <strong>{place.city}</strong>
                <small>{[...new Set([place.country, place.region].filter(Boolean))].join(" · ")}</small>
              </li>
            ))}
          </ul>
          {cities.length > 0 && (
            <small className="city-search-source">
              地名数据 <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a>
              {" · "}<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
            </small>
          )}
          {!cities.length && (
            <div role="status" className="city-search-status">
              {!results ? "正在查找城市…" : results.failed ? (
                <button type="button" onMouseDown={(event) => event.preventDefault()}
                  onClick={() => { setResponse(null); setRetry(retry + 1); }}>重新查找城市</button>
              ) : "没有找到匹配的城市，试试其他名称。"}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
