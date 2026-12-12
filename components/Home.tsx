"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Cake,
  ChevronDown,
  Shuffle,
  Globe2,
  Heart,
  Mail,
  MapPinPlus,
  Plane,
} from "lucide-react";
import dynamic from "next/dynamic";
import type { AtlasCatalog, AtlasEntry } from "@/lib/atlas-catalog";
import type { Journal } from "@/lib/journal";
import type { WishPlace } from "@/lib/wish";
import type { Member } from "@/lib/local";
import Mark from "./AtlasMark";
import TwoClocks from "./TwoClocks";
import AtlasMap from "./AtlasMap";
import DuoEntry from "./duo/Entry";
import DatePlay from "./DatePlay";
import { CityDateShelf, CityDateDialog } from "./CityDates";
import { LifeCards } from "./Daily";
import Gift from "./Gift";
import MemoryShelf from "./MemoryShelf";
import Music from "./Music";
import "./overview.css";
const Duo = dynamic(() => import("./duo/Duo"));
const Album = dynamic(() => import("./Album"));
const Trips = dynamic(() => import("./Trips"));
const Letters = dynamic(() => import("./Letters"));
type Tab = "atlas" | "today" | "trips" | "letters";
type OpenAlbum = {
  trip?: AtlasEntry["tripAlbum"];
  photo?: string;
  group?: string;
  dateCity?: string;
};
const tabs = [
  { key: "atlas", name: "足迹", icon: Globe2 },
  { key: "today", name: "日常", icon: Heart },
  { key: "trips", name: "旅行", icon: Plane },
  { key: "letters", name: "信箱", icon: Mail },
] as const;
type Section = { kind: "dates" | "trip" | "wish" | "plan"; id: string };
function readLocation() {
  const [name, kind, rawId = ""] = window.location.hash.slice(1).split("/");
  const tab: Tab =
    name === "wheel"
      ? "today"
      : (tabs.find((t) => t.key === name)?.key ?? "atlas");
  let section: Section | undefined;
  if (kind === "dates" || kind === "trip" || kind === "wish" || kind === "plan") {
    try {
      section = { kind, id: decodeURIComponent(rawId) };
    } catch {}
  }
  let panel = "";
  if (name === "wheel") panel = "wheel";
  else if (tab === "today" && kind === "duo") panel = "duo";
  else if (tab === "today" && kind === "cake") panel = "gift";
  else if (tab === "atlas" && kind === "wishes") panel = "wishes";
  return { tab, section, panel };
}

export default function Home({
  initialCatalog,
  initialSoundtrack,
  journal,
  member,
}: {
  initialCatalog: AtlasCatalog;
  initialSoundtrack: boolean | null;
  journal: Journal;
  member: Member;
}) {
  const [tab, setTab] = useState<Tab>("atlas");
  const [catalog, setCatalog] = useState(initialCatalog);
  const [opened, setOpened] = useState<OpenAlbum>();
  const [section, setSection] = useState<Section>();
  const lastSection = useRef("");
  const cakeFromDaily = useRef(false);
  const [panel, setPanel] = useState("");
  const [today, setToday] = useState("");
  const previousPhoto = useRef<number>(-1);
  const [theme, setTheme] = useState("");
  const [tripDraft, setTripDraft] = useState<{ name: string; destination?: WishPlace }>();
  const [visitedCount, setVisitedCount] = useState<number>();
  const [focusRequest, setFocusRequest] = useState(0);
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
      const { tab, section, panel } = readLocation();
      setTab(tab);
      setSection(section);
      if (!section) lastSection.current = "";
      if (panel !== "gift") cakeFromDaily.current = false;
      setPanel(panel);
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
    setSection(undefined);
    setOpened(undefined);
    setPanel("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function openSection(kind: Section["kind"], id: string) {
    const hash = "#" + tab + "/" + kind + "/" + encodeURIComponent(id);
    lastSection.current = hash;
    window.location.hash = hash;
  }
  function closeSection() {
    if (lastSection.current === window.location.hash) {
      window.history.back();
    } else {
      window.history.replaceState(window.history.state, "", "#" + tab);
      setSection(undefined);
    }
  }
  function openAlbum(target: OpenAlbum) {
    opener.current = document.activeElement as HTMLElement;
    setOpened(target);
  }
  function closeAlbum() {
    setOpened(undefined);
    opener.current?.focus();
  }
  function closeGift() {
    if (window.location.hash === "#today/cake") {
      if (cakeFromDaily.current) {
        window.history.back();
        return;
      }
      window.history.replaceState(window.history.state, "", "#today");
    }
    setPanel("");
  }
  const { albums, dates } = catalog;
  const dateCities = Array.from(
    new Map(
      dates.map((d) => [d.city, { city: d.city, lat: d.lat, lng: d.lng }]),
    ).values(),
  );
  const memories = [...albums, ...dates];
  const cities = new Set(memories.flatMap((a) => a.places));
  const photoCount = memories.reduce((n, a) => n + a.photos.length, 0);
  const firstDay = journal.anniversary && "2020-" + journal.anniversary;
  const together = today && firstDay
    ? 1 + Math.round((Date.parse(today) - Date.parse(firstDay)) / 86400000)
    : 0;
  function shuffleMemory() {
    const photos = memories.flatMap((entry) =>
      entry.photos.map(({ id }) => ({
        trip: entry.tripAlbum,
        dateCity: "city" in entry && typeof entry.city === "string" ? entry.city : undefined,
        photo: id,
      })),
    );
    if (!photos.length) return;
    // Skip the last draw without retrying, even for a two-photo collection.
    const skip = photos.length > 1 && previousPhoto.current >= 0 && previousPhoto.current < photos.length;
    let index = Math.floor(Math.random() * (photos.length - Number(skip)));
    if (skip && index >= previousPhoto.current) index++;
    previousPhoto.current = index;
    openAlbum(photos[index]);
  }
  const tripSection =
    section?.kind === "trip"
      ? albums.find((a) => a.id === section.id)
      : undefined;
  function changePanel(next: string) {
    if (!next && window.location.hash === "#atlas/wishes")
      window.history.replaceState(window.history.state, "", "#atlas");
    if (!next && ["#wheel", "#today/duo"].includes(window.location.hash))
      window.history.replaceState(window.history.state, "", "#today");
    setPanel(next);
  }
  const play = (
    <DatePlay
      panel={panel}
      setPanel={changePanel}
      member={member}
      onShowWishMap={(id) => {
        setFocusRequest(n => n + 1);
        setPanel("");
        setTab("atlas");
        setSection({ kind: "wish", id });
        window.location.hash = "atlas/wish/" + encodeURIComponent(id);
      }}
      onPlan={(name, destination) => {
        setTripDraft({ name, destination });
        navigate("trips");
      }}
    />
  );
  return (
    <div className={tab === "atlas" ? "site-shell with-cover" : "site-shell"}>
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
                  setTripDraft(undefined);
                  navigate(t.key);
                }}
              >
                <t.icon size={16} strokeWidth={1.6} />
                {t.name}
              </a>
            ))}
          </nav>
          <div id="music-control" className="soundtrack-control" />
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        {tab === "atlas" && (
          <>
            <header className="river-cover">
              <div className="overview-page">
                {firstDay && (
                  <div className="first-day">
                    <Heart size={13} strokeWidth={1.65} />
                    <time dateTime={firstDay}>Since {firstDay.replaceAll("-", " . ")}</time>
                  </div>
                )}
                <h1>
                  {firstDay ? (
                    <>和你在一起的<br />第 <em>{together > 0 ? together.toLocaleString("en-US") : "…"}</em> 天</>
                  ) : "我们的足迹"}
                </h1>
                <div className="cover-actions">
                  {theme && (
                    <button className="holiday-link" onClick={() => setPanel(theme === "birthday" ? "gift" : "wishes")}>
                      {theme === "birthday" ? "打开生日礼物" : "纪念日 · 写下下一站"}
                      <ArrowRight size={16} />
                    </button>
                  )}
                  {photoCount > 0 && (
                    <button className="shuffle-photo" onClick={shuffleMemory}>
                      <Shuffle size={16} /> 随手翻一张
                    </button>
                  )}
                  <button className="see-map" onClick={() =>
                    document.getElementById("our-map")?.scrollIntoView({
                      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
                    })
                  }>
                    足迹地图 <ChevronDown size={15} />
                  </button>
                </div>
              </div>
            </header>
            <div className="overview-page">
              <MemoryShelf
                albums={albums}
                partial={catalog.partial}
                onOpen={(a, photo) =>
                  photo
                    ? openAlbum({ trip: a.tripAlbum, photo })
                    : openSection("trip", a.id)
                }
                onFirstAlbum={() => openAlbum({})}
                region={journal.place?.region}
              />
            </div>
            <section id="our-map" className="overview-spread overview-page" aria-labelledby="map-heading">
              <div className="overview-intro">
                <h2 id="map-heading">我们的足迹</h2>
                <p>记下想去的城市，点亮一起走过的地方。</p>
                <dl className="atlas-stats">
                  <div><dt>段旅行</dt><dd>{albums.length}</dd></div>
                  <div><dt>座城市</dt><dd>{visitedCount ?? cities.size}</dd></div>
                  <div><dt>张照片</dt><dd>{photoCount}</dd></div>
                </dl>
                <a className="journal-jump" href="#atlas/wishes">
                  <MapPinPlus size={16} /> 记下想去的城市
                </a>
              </div>
              <AtlasMap
                primary={journal.place}
                focusRequest={focusRequest}
                focusWishId={section?.kind === "wish" ? section.id : undefined}
                onVisitedCount={setVisitedCount}
                onTripPlan={(id) => {
                  setTripDraft(undefined);
                  window.location.hash = "trips/plan/" + encodeURIComponent(id);
                  window.scrollTo({ top: 0, behavior: "instant" });
                }}
                dateCities={dateCities}
                onDateCity={(city) => openSection("dates", city)}
                onAlbum={() => openAlbum({})}
                onTripAlbum={(trip, group) => openAlbum({ trip, group })}
                onWish={(id) => setPanel("wish:" + id)}
              />
            </section>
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
              <TwoClocks />
            </div>
            {tab === "today" && (
              <div className="daily-pair">
                <DuoEntry />
                <a
                  className="daily-cake-entry"
                  href="#today/cake"
                  onClick={() => { cakeFromDaily.current = true; }}
                >
                  <Cake size={29} strokeWidth={1.35} aria-hidden="true" />
                  <span><strong>生日蛋糕</strong><small>吹灭蜡烛，看一场全屏烟花</small></span>
                  <ArrowRight size={19} aria-hidden="true" />
                </a>
              </div>
            )}
            <CityDateShelf
              dates={dates}
              onCity={(city) => openSection("dates", city)}
            />
            <div className="daily-layout">
              <LifeCards
                journal={journal}
                onGift={() => setPanel("gift")}
                onTheme={setTheme}
                onToday={setToday}
                onWishes={() => setPanel("wishes")}
                onLetters={() => navigate("letters")}
              />
            </div>
            {play}
          </section>
        )}
        {tab === "trips" && (
          <div className="module-wrap">
            <Trips
              albums={albums}
              initialName={tripDraft?.name}
              initialDestination={tripDraft?.destination}
              requestedTripId={section?.kind === "plan" || section?.kind === "trip" ? section.id : undefined}
            />
          </div>
        )}
        {tab === "letters" && (
          <div className="module-wrap">
            <Letters />
          </div>
        )}
      </main>
      <Music canImport={member === "a"} initialSoundtrack={initialSoundtrack} gameActive={panel === "duo"} />
      <footer className="site-footer">
        <span>
          <Mark />
          Our Atlas
        </span>
        <button onClick={() => navigate("atlas")}>
          我们的地图 <ArrowUpRight size={13} />
        </button>
      </footer>
      {panel === "duo" && <Duo member={member} onClose={() => changePanel("")} />}
      {panel === "gift" && (
        <Gift
          albums={memories}
          cakeOnly={member !== "a" && theme !== "birthday"}
          onClose={closeGift}
          onLetters={() => navigate("letters")}
        />
      )}
      {section?.kind === "dates" && (
        <CityDateDialog
          city={section.id}
          dates={dates}
          onClose={closeSection}
          onOpen={(entry) => {
            if (section.id !== entry.city) {
              const hash =
                "#" + tab + "/dates/" + encodeURIComponent(entry.city);
              if (lastSection.current === window.location.hash)
                lastSection.current = hash;
              window.history.replaceState(window.history.state, "", hash);
              setSection({ kind: "dates", id: entry.city });
            }
            openAlbum({ trip: entry.tripAlbum, dateCity: entry.city });
          }}
        />
      )}
      {tripSection && (
        <Album tripAlbum={tripSection.tripAlbum} onClose={closeSection} />
      )}
      {opened && (
        <Album
          initialPhotoId={opened.photo}
          initialGroup={opened.group}
          tripAlbum={opened.trip}
          dateCity={opened.dateCity}
          onClose={closeAlbum}
        />
      )}
    </div>
  );
}
