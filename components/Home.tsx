"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Globe2,
  Heart,
  Mail,
  Plane,
} from "lucide-react";
import dynamic from "next/dynamic";
import type { AtlasCatalog, AtlasEntry } from "@/lib/atlas-catalog";
import type { Journal } from "@/lib/journal";
import AtlasMap from "./AtlasMap";
import DatePlay from "./DatePlay";
import { LifeCards } from "./Daily";
import Gift from "./Gift";
import MemoryShelf from "./MemoryShelf";
import Music from "./Music";
import "./overview.css";
const Album = dynamic(() => import("./Album"));
const Trips = dynamic(() => import("./Trips"));
const Letters = dynamic(() => import("./Letters"));
type Tab = "atlas" | "today" | "trips" | "letters";
type OpenAlbum = {
  trip?: AtlasEntry["tripAlbum"];
  photo?: string;
  group?: string;
};
const tabs = [
  { key: "atlas", name: "足迹", icon: Globe2 },
  { key: "today", name: "日常", icon: Heart },
  { key: "trips", name: "旅行", icon: Plane },
  { key: "letters", name: "信箱", icon: Mail },
] as const;
const currentTab = (): Tab =>
  tabs.find((t) => "#" + t.key === window.location.hash)?.key ?? "atlas";

function Mark() {
  return (
    <svg className="brand-star" viewBox="0 0 46 46" aria-hidden="true">
      <g fill="none" stroke="currentColor">
        <circle cx="23" cy="23" r="15.5" strokeWidth=".8" />
        <path d="M9 9l28 28M37 9 9 37" strokeWidth=".65" />
      </g>
      <path
        d="m23 1 3.6 18.4L45 23l-18.4 3.6L23 45l-3.6-18.4L1 23l18.4-3.6z"
        fill="currentColor"
      />
      <path
        d="m23 9 1.3 12.7L36 23l-13 1-1 12-1-13-12-1 13-1z"
        fill="#22313d"
      />
      <circle cx="23" cy="23" r="2" fill="currentColor" />
    </svg>
  );
}

export default function Home({
  initialCatalog,
  journal,
}: {
  initialCatalog: AtlasCatalog;
  journal: Journal;
}) {
  const [tab, setTab] = useState<Tab>("atlas");
  const [catalog, setCatalog] = useState(initialCatalog);
  const [opened, setOpened] = useState<OpenAlbum>();
  const [panel, setPanel] = useState("");
  const [theme, setTheme] = useState("");
  const [wishName, setWishName] = useState("");
  const opener = useRef<HTMLElement | null>(null);
  const catalogRequest = useRef<AbortController | null>(null);
  const refreshCatalog = useCallback(() => {
    catalogRequest.current?.abort();
    const controller = new AbortController();
    catalogRequest.current = controller;
    fetch("/api/atlas", { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        if (r.ok) {
          const next = await r.json();
          if (!controller.signal.aborted) setCatalog(next);
        }
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    const history = () => {
      const wheel = window.location.hash === "#wheel";
      setTab(wheel ? "today" : currentTab());
      setPanel(wheel ? "wheel" : "");
      setOpened(undefined);
    };
    history();
    window.addEventListener("hashchange", history);
    window.addEventListener("our-page-trips-saved", refreshCatalog);
    window.addEventListener("our-atlas-album-updated", refreshCatalog);
    window.addEventListener("focus", refreshCatalog);
    return () => {
      window.removeEventListener("hashchange", history);
      window.removeEventListener("our-page-trips-saved", refreshCatalog);
      window.removeEventListener("our-atlas-album-updated", refreshCatalog);
      window.removeEventListener("focus", refreshCatalog);
      catalogRequest.current?.abort();
    };
  }, [refreshCatalog]);
  function navigate(next: Tab) {
    if (window.location.hash !== "#" + next) window.location.hash = next;
    setTab(next);
    setOpened(undefined);
    setPanel("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function openAlbum(target: OpenAlbum) {
    opener.current = document.activeElement as HTMLElement;
    setOpened(target);
  }
  function closeAlbum() {
    setOpened(undefined);
    opener.current?.focus();
  }
  const { albums } = catalog;
  const cities = new Set(albums.flatMap((a) => a.places));
  const photoCount = albums.reduce((n, a) => n + a.photos.length, 0);
  function changePanel(next: string) {
    if (!next && window.location.hash === "#wheel")
      window.history.replaceState(window.history.state, "", "#today");
    setPanel(next);
  }
  const play = (
    <DatePlay
      panel={panel}
      setPanel={changePanel}
      onPlan={(name) => {
        setWishName(name);
        navigate("trips");
      }}
    />
  );
  return (
    <div className="site-shell">
      <a
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
        className="skip-link"
      >
        跳到正文
      </a>
      <header className="mast">
        <div className="mast-inner">
          <a
            href="#atlas"
            className="wordmark"
            onClick={(e) => {
              e.preventDefault();
              navigate("atlas");
            }}
          >
            <Mark />
            <span>Our Atlas</span>
          </a>
          <nav aria-label="主导航">
            {tabs.map((t) => (
              <a
                key={t.key}
                href={"#" + t.key}
                className={t.key === tab ? "active" : ""}
                aria-current={t.key === tab ? "page" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  setWishName("");
                  navigate(t.key);
                }}
              >
                <t.icon size={16} strokeWidth={1.6} />
                {t.name}
              </a>
            ))}
          </nav>
          <Music />
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        {tab === "atlas" && (
          <>
            <header className="overview-hero">
              <div className="overview-spread">
                <div className="overview-intro">
                  <h1>我们的足迹</h1>
                  <p>点开一座城市，翻看我们在那里留下的照片。</p>
                  <dl className="atlas-stats">
                    <div>
                      <dt>段旅行</dt>
                      <dd>{albums.length}</dd>
                    </div>
                    <div>
                      <dt>座城市</dt>
                      <dd>{cities.size}</dd>
                    </div>
                    <div>
                      <dt>张照片</dt>
                      <dd>{photoCount}</dd>
                    </div>
                  </dl>
                  <button
                    className="journal-jump"
                    onClick={() =>
                      document
                        .getElementById("travel-memories")
                        ?.scrollIntoView({
                          behavior: window.matchMedia(
                            "(prefers-reduced-motion: reduce)",
                          ).matches
                            ? "instant"
                            : "smooth",
                        })
                    }
                  >
                    <BookOpen size={16} /> 翻旅行手记 <ArrowDown size={15} />
                  </button>
                  {theme && (
                    <button
                      className="holiday-link"
                      onClick={() =>
                        setPanel(theme === "birthday" ? "gift" : "wishes")
                      }
                    >
                      {theme === "birthday"
                        ? "打开生日礼物"
                        : "纪念日 · 写下下一站"}{" "}
                      <ArrowRight size={14} />
                    </button>
                  )}
                </div>
                <AtlasMap
                  primary={journal.place}
                  onAlbum={() => openAlbum({})}
                  onTripAlbum={(trip, group) => openAlbum({ trip, group })}
                  onWish={(id) => setPanel("wish:" + id)}
                />
              </div>
            </header>
            <div className="overview-page">
              <MemoryShelf
                albums={albums}
                partial={catalog.partial}
                onOpen={(a, photo) => openAlbum({ trip: a.tripAlbum, photo })}
                onFirstAlbum={() => openAlbum({})}
                region={journal.place?.region}
              />
            </div>
          </>
        )}
        {(tab === "today" || tab === "atlas") && (
          <section
            className={
              "daily-overview overview-page " +
              (tab === "today" ? "daily-alone" : "")
            }
            aria-label="两个人的日常"
          >
            <div className="shelf-heading">
              {tab === "today" ? <h1>两个人的日常</h1> : <h2>两个人的日常</h2>}
            </div>
            <div className="daily-layout">
              <LifeCards
                journal={journal}
                onGift={() => setPanel("gift")}
                onTheme={setTheme}
                onWishes={() => setPanel("wishes")}
                onLetters={() => navigate("letters")}
              />
            </div>
            {tab === "today" && theme === "birthday" && (
              <button className="special-note" onClick={() => setPanel("gift")}>
                打开生日礼物 <ArrowRight size={15} />
              </button>
            )}
            {play}
          </section>
        )}
        {tab === "trips" && (
          <div className="module-wrap">
            <Trips initialName={wishName || undefined} />
          </div>
        )}
        {tab === "letters" && (
          <div className="module-wrap">
            <Letters />
          </div>
        )}
      </main>
      <footer className="site-footer">
        <span>
          <Mark />
          Our Atlas
        </span>
        <button onClick={() => navigate("atlas")}>
          我们的地图 <ArrowUpRight size={13} />
        </button>
      </footer>
      {panel === "gift" && (
        <Gift
          albums={albums}
          onClose={() => setPanel("")}
          onLetters={() => navigate("letters")}
        />
      )}
      {opened && (
        <Album
          initialPhotoId={opened.photo}
          initialGroup={opened.group}
          tripAlbum={opened.trip}
          onClose={closeAlbum}
        />
      )}
    </div>
  );
}
