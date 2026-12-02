"use client";
import { useState } from "react";
import { ArrowRight, Mail } from "lucide-react";
import Dialog from "./Dialog";
import BirthdayCake from "./BirthdayCake";
import type { AtlasEntry } from "@/lib/atlas-catalog";
import { photoUrl } from "@/lib/photo-url";
export default function Gift({
  albums,
  cakeOnly,
  onClose,
  onLetters,
}: {
  albums: AtlasEntry[];
  cakeOnly: boolean;
  onClose: () => void;
  onLetters: () => void;
}) {
  const [step, setStep] = useState(-1);
  // Give every journey a turn before adding a second chapter from the same album.
  const groups = albums.map((album) => {
    const cover = album.photos.find((p) => p.id === album.cover);
    const ordered = cover
      ? [cover, ...album.photos.filter((p) => p.id !== cover.id)]
      : album.photos;
    return ordered
      .filter(
        (p, i, list) =>
          list.findIndex((other) => other.group === p.group) === i,
      )
      .map((photo) => ({ album, photo }));
  });
  const frames = [0, 1, 2]
    .flatMap((i) => groups.flatMap((g) => (g[i] ? [g[i]] : [])))
    .slice(0, 3);
  const frame = frames[step];
  return (
    <Dialog title={cakeOnly ? "生日蛋糕" : "给你的生日礼物"} onClose={onClose}>
      {step === -1 || cakeOnly ? (
        <BirthdayCake cakeOnly={cakeOnly} onContinue={cakeOnly ? onClose : () => setStep(0)} />
      ) : frame ? (
        <article className="gift-slide">
          <img
            src={photoUrl(frame.photo.id, false, frame.album.tripAlbum)}
            alt={frame.photo.title}
          />
          <div className="gift-meta">
            {frame.album.title} · {frame.photo.group}
            <span>
              {step + 1} / {frames.length}
            </span>
          </div>
          <h3>{frame.photo.title}</h3>
          <button className="ink-button" onClick={() => setStep(step + 1)}>
            {step === frames.length - 1 ? "翻到最后一页" : "下一张回忆"}{" "}
            <ArrowRight size={16} />
          </button>
        </article>
      ) : (
        <div className="gift-finale">
          <Mail size={36} strokeWidth={1} />
          <h3>亲爱的，生日快乐。</h3>
          <p>还有好多地方，想和你一起去。</p>
          <button className="ink-button" onClick={onLetters}>
            打开私密信箱 <ArrowRight size={15} />
          </button>
        </div>
      )}
    </Dialog>
  );
}
