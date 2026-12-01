"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Globe2,
  House,
  Images,
  Mail,
  Map,
  MapPin,
  Plane,
} from "lucide-react";
import dynamic from "next/dynamic";
import type { Journal } from "@/lib/journal";
import Gift from "./Gift";
import type { AlbumData } from "@/lib/album-storage";
import AtlasMap from "./AtlasMap";
import Music from "./Music";
import { LifeCards } from "./Daily";
import DatePlay from "./DatePlay";
const Album = dynamic(() => import("./Album"));
const Trips = dynamic(() => import("./Trips"));
const Letters = dynamic(() => import("./Letters"));
type Tab = "today" | "atlas" | "trips" | "letters";
const tabs = [
  { key: "today", name: "今天", icon: House },
  { key: "atlas", name: "足迹", icon: Globe2 },
  { key: "trips", name: "旅行", icon: Plane },
  { key: "letters", name: "信箱", icon: Mail },
] as const;
const readTab = (): Tab =>
  tabs.find((t) => "#" + t.key === window.location.hash)?.key || "today";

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
  album: initial,
  journal,
}: {
  album: AlbumData;
  journal: Journal;
}) {
  const [tab, setTab] = useState<Tab>("today"),
    [view, setView] = useState<"map" | "photos">("map"),
    [album, setAlbum] = useState(initial);
  const [showAlbum, setShowAlbum] = useState(false),
    [initialPhoto, setPhoto] = useState<string>(),
    [slide, setSlide] = useState(0);
  const [panel, setPanel] = useState(""),
    [theme, setTheme] = useState(""),
    [wishName, setWishName] = useState("");

  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const update = () => {
      setTab(readTab());
      setShowAlbum(false);
      setPanel("");
    };
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  function navigate(next: Tab) {
    setTab(next);
    setShowAlbum(false);
    setPanel("");
    if (window.location.hash !== "#" + next) window.location.hash = next;
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function openAlbum(id?: string) {
    opener.current = document.activeElement as HTMLElement;
    setPhoto(id);
    setShowAlbum(true);
  }
  const closeAlbum = useCallback(() => {
    setShowAlbum(false);
    opener.current?.focus();
    fetch("/api/album", { cache: "no-store" })
      .then(async (r) => {
        if (r.ok) setAlbum(await r.json());
      })
      .catch(() => {});
  }, []);

  const place = journal.place,
    hasPhotos = album.photos.length > 0;
  const portraits = album.photos.filter(
    (p) => p.group === album.photos[0]?.group && p.width >= p.height,
  );
  const extra = album.photos.find((p) => p.group !== album.photos[0]?.group);
  const slides = [...portraits, ...(extra ? [extra] : [])].slice(0, 4);
  const active = slides[slide % Math.max(slides.length, 1)] ?? album.photos[0];
  const heroTitle =
    theme === "birthday"
      ? "生日快乐"
      : theme === "anniversary"
        ? "又一个纪念日"
        : place?.city || album.title;
  const motto =
    theme === "birthday"
      ? "今天，这份礼物属于你。"
      : theme === "anniversary"
        ? "我们还有很多地方要一起去。"
        : "我们的第一次旅行";
  const heroAction = () => {
    if (theme === "birthday") {
      setPanel("gift");
      return;
    }
    if (theme === "anniversary") {
      setPanel("wishes");
      return;
    }
    openAlbum();
  };
  const gallery = (
    <div className="photo-wall">
      {album.photos.map((p) => (
        <button
          key={p.id}
          onClick={() => openAlbum(p.id)}
          aria-label={"查看" + p.title}
        >
          <img
            src={"/api/media/" + p.id + "?size=thumb"}
            loading="lazy"
            alt={p.title}
          />
          <span>{p.title}</span>
        </button>
      ))}
      {!hasPhotos && (
        <button onClick={() => openAlbum()}>添加第一张照片</button>
      )}
    </div>
  );
  const play = (
    <DatePlay
      panel={panel}
      setPanel={setPanel}
      onPlan={(text) => {
        setWishName(text);
        navigate("trips");
      }}
    />
  );
  const atlas = (
    <section className="atlas-section" id="footprints">
      <div className="section-label">
        <span className="gold-rule" />
        MEMORY ATLAS
      </div>
      <div className="section-title">
        <h2>我们的足迹</h2>
        <div className="view-switch" aria-label="足迹视图">
          <button aria-pressed={view === "map"} onClick={() => setView("map")}>
            <Map size={15} />
            地图
          </button>
          <button
            aria-pressed={view === "photos"}
            onClick={() => setView("photos")}
          >
            <Images size={15} />
            照片墙
          </button>
        </div>
      </div>
      {view === "map" ? (
        <>
          <AtlasMap
            primary={place}
            onWish={(id) => setPanel("wish:" + id)}
            onAlbum={() => openAlbum()}
          />
          {hasPhotos && (
            <button className="atlas-caption" onClick={() => openAlbum()}>
              <img src="/api/media/cover?size=thumb" alt="" />
              <span>
                <strong>{album.title}</strong>
                <small>第一次一起旅行 · {album.photos.length} 张照片</small>
              </span>
              <ArrowUpRight size={19} />
            </button>
          )}
        </>
      ) : (
        gallery
      )}
    </section>
  );
  return (
    <div className="site-shell">
      <a href="#main-content" className="skip-link">
        跳到正文
      </a>
      <header className="mast">
        <div className="mast-inner">
          <a
            href="#today"
            className="wordmark"
            onClick={(e) => {
              e.preventDefault();
              navigate("today");
            }}
          >
            <Mark />
            <span>Our Atlas</span>
          </a>
          <nav aria-label="主导航">
            {tabs.map((t) => (
              <a
                key={t.key}
                className={tab === t.key ? "active" : ""}
                aria-current={tab === t.key ? "page" : undefined}
                href={"#" + t.key}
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
      <main id="main-content">
        {tab === "today" && (
          <header className="hero">
            {active && (
              <img
                key={active.id}
                className="hero-image"
                fetchPriority="high"
                src={"/api/media/" + active.id}
                alt={active.title}
              />
            )}
            <div className="hero-veil" />
            <div className="hero-inner">
              <div className="hero-copy">
                <div className="hero-kicker">
                  <span />{" "}
                  {theme === "birthday"
                    ? "BIRTHDAY LETTER"
                    : theme === "anniversary"
                      ? "OUR ANNIVERSARY"
                      : "TRAVEL JOURNAL"}{" "}
                  <i /> {theme ? "十二月手记" : "旅行手记"}
                </div>
                <h1>
                  {heroTitle}
                  {!theme && place?.latin && <em lang="en">{place.latin}</em>}
                </h1>
                <h2>{motto}</h2>
                <p>
                  {album.description || "打开地图，记录我们一起走过的地方。"}
                </p>
                <button className="hero-cta" onClick={heroAction}>
                  <BookOpen size={17} />
                  {theme === "birthday"
                    ? "打开生日礼物"
                    : theme === "anniversary"
                      ? "写下我们的下一站"
                      : "翻开旅行相册"}
                  <ArrowRight size={16} />
                </button>
              </div>
              <div className="hero-bottom">
                <span className="coords">
                  <MapPin size={14} />
                  {place?.region || "旅行相册"}{" "}
                  {place && (
                    <small>
                      {Math.abs(place.lat).toFixed(2)}°{" "}
                      {place.lat < 0 ? "S" : "N"} &nbsp;{" "}
                      {Math.abs(place.lng).toFixed(2)}°{" "}
                      {place.lng < 0 ? "W" : "E"}
                    </small>
                  )}
                </span>
                {slides.length > 1 && (
                  <div className="slide-controls">
                    <span className="slide-count">
                      {String(slide + 1).padStart(2, "0")} <i>/</i>{" "}
                      <small>{String(slides.length).padStart(2, "0")}</small>
                    </span>
                    <button
                      aria-label="上一张封面"
                      onClick={() =>
                        setSlide((slide + slides.length - 1) % slides.length)
                      }
                    >
                      <ChevronLeft size={17} />
                    </button>
                    <button
                      aria-label="下一张封面"
                      onClick={() => setSlide((slide + 1) % slides.length)}
                    >
                      <ChevronRight size={17} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>
        )}
        {tab === "today" && (
          <div className="home-content">
            <div className="home-left">
              {atlas}
              {play}
            </div>
            <aside className="home-right">
              <LifeCards
                journal={journal}
                onGift={() => setPanel("gift")}
                onTheme={setTheme}
                onWishes={() => setPanel("wishes")}
                onLetters={() => navigate("letters")}
              />
            </aside>
          </div>
        )}
        {tab === "atlas" && (
          <div className="atlas-full">
            {atlas}
            {play}
          </div>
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
        <button
          onClick={() => {
            setView("map");
            navigate("atlas");
          }}
        >
          我们的地图 <ArrowUpRight size={13} />
        </button>
      </footer>
      {panel === "gift" && (
        <Gift
          album={album}
          onClose={() => setPanel("")}
          onLetters={() => navigate("letters")}
        />
      )}
      {showAlbum && (
        <Album initialPhotoId={initialPhoto} onClose={closeAlbum} />
      )}
    </div>
  );
}
