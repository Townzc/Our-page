"use client";
import { useState } from "react";
import { ArrowRight, Mail } from "lucide-react";
import Dialog from "./Dialog";
import type { AlbumData } from "@/lib/album-storage";
export default function Gift({
  album,
  onClose,
  onLetters,
}: {
  album: AlbumData;
  onClose: () => void;
  onLetters: () => void;
}) {
  const [step, setStep] = useState(0);
  const frames = album.photos
    .filter(
      (p, i, list) => list.findIndex((other) => other.group === p.group) === i,
    )
    .slice(0, 3);
  const photo = frames[step];
  return (
    <Dialog title="给你的生日礼物" onClose={onClose}>
      {photo ? (
        <article className="gift-slide">
          <img src={"/api/media/" + photo.id} alt={photo.title} />
          <div className="gift-meta">
            {album.title} · {photo.group}
            <span>
              {step + 1} / {frames.length}
            </span>
          </div>
          <h3>{photo.title}</h3>
          <button className="ink-button" onClick={() => setStep(step + 1)}>
            {step === frames.length - 1 ? "翻到最后一页" : "下一张回忆"}{" "}
            <ArrowRight size={16} />
          </button>
        </article>
      ) : (
        <div className="gift-finale">
          <Mail size={36} strokeWidth={1} />
          <h3>亲爱的，生日快乐。</h3>
          <p>
            我们把第一次旅行留在这里。
            <br />
            以后的那几页，留给下次一起出发。
          </p>
          <button className="ink-button" onClick={onLetters}>
            打开私密信箱 <ArrowRight size={15} />
          </button>
        </div>
      )}
    </Dialog>
  );
}
