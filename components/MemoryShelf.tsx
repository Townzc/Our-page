"use client";
import { useState } from "react";
import { ArrowUpRight, BookOpen, Camera, Images, MapPin } from "lucide-react";
import type { AtlasEntry } from "@/lib/atlas-catalog";
import { photoUrl } from "@/lib/photo-url";
type Props = {
  albums: AtlasEntry[];
  onOpen: (album: AtlasEntry, photoId?: string) => void;
  onFirstAlbum: () => void;
  region?: string;
  partial?: boolean;
};
export default function MemoryShelf({
  albums,
  onOpen,
  onFirstAlbum,
  region,
  partial,
}: Props) {
  const [view, setView] = useState<"albums" | "photos">("albums");
  const [filter, setFilter] = useState("all");
  const visible = albums.filter((a) => filter === "all" || a.id === filter);
  return (
    <section
      className="memory-shelf"
      id="travel-memories"
      aria-labelledby="memory-title"
    >
      <div className="shelf-heading">
        <h2 id="memory-title">旅行手记</h2>
        <div className="view-switch" aria-label="浏览手记">
          <button
            aria-pressed={view === "albums"}
            onClick={() => setView("albums")}
          >
            <BookOpen size={15} />
            相册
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
      {partial && <p role="status">部分相册暂时无法读取。</p>}
      {albums.length === 0 ? (
        <button className="outline-button" onClick={onFirstAlbum}>
          添加第一张旅行照片
        </button>
      ) : view === "albums" ? (
        <div className="memory-covers">
          {albums.map((a) => (
            <button
              className="memory-cover"
              key={a.id}
              onClick={() => onOpen(a)}
              aria-label={"翻开" + a.title + "相册"}
            >
              <div className="memory-frame">
                {a.cover && (
                  <img
                    src={photoUrl(a.cover, false, a.tripAlbum)}
                    alt=""
                    loading="lazy"
                  />
                )}
                <span className="frame-count">
                  <Camera size={13} />
                  {a.photos.length} 张
                </span>
              </div>
              <div className="cover-caption">
                <div>
                  <span className="cover-places">
                    <MapPin size={12} />
                    {(a.id === "primary" && region) ||
                      a.places.join(" · ") ||
                      "旅行相册"}
                  </span>
                  <h3>{a.title}</h3>
                </div>
                <span className="open-cover">
                  <ArrowUpRight size={20} />
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="wall-filter" aria-label="按旅行筛选照片">
            {[{ id: "all", title: "全部" }, ...albums].map((a) => (
              <button
                key={a.id}
                aria-pressed={filter === a.id}
                onClick={() => setFilter(a.id)}
              >
                {a.title}
              </button>
            ))}
          </div>
          <div className="photo-wall">
            {visible.flatMap((a) =>
              a.photos.map((p) => (
                <button
                  key={a.id + "/" + p.id}
                  aria-label={"查看" + p.title}
                  onClick={() => onOpen(a, p.id)}
                >
                  <img
                    src={photoUrl(p.id, true, a.tripAlbum)}
                    alt={p.title}
                    loading="lazy"
                  />
                  <span>{p.title}</span>
                </button>
              )),
            )}
          </div>
          {!visible.some((a) => a.photos.length > 0) && (
            <p>这本相册还没有照片。</p>
          )}
        </>
      )}
    </section>
  );
}
