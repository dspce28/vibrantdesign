"use client";

import { useState } from "react";
import Image from "next/image";
import type { Clip } from "@/data/tours";

/** One walkthrough film shown as a poster; the player loads only after the visitor presses play. */
export default function FilmFacade({ clip }: { clip: Clip }) {
  const [on, setOn] = useState(false);
  const box = clip.vertical ? "mx-auto aspect-[9/16] w-full max-w-sm" : "aspect-video w-full";
  return (
    <div className={`theme-dark relative overflow-hidden rounded-[28px] bg-ink ${box}`}>
      {on ? (
        clip.yt ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${clip.yt}?autoplay=1&rel=0&playsinline=1`}
            title={`Film: ${clip.title}`}
            className="absolute inset-0 h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <video src={clip.file} className="absolute inset-0 h-full w-full" controls autoPlay playsInline />
        )
      ) : (
        <button type="button" onClick={() => setOn(true)} className="group absolute inset-0 text-bone" aria-label={`Play the film: ${clip.title}`}>
          <Image src={`/media/films/${clip.id}.webp`} alt="" fill sizes="(min-width:1024px) 1100px, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
          <span className="absolute inset-0 bg-ink/25" />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full border border-bone/40 bg-ink/45 backdrop-blur-md transition group-hover:scale-110 group-hover:bg-bone group-hover:text-ink">
              <svg viewBox="0 0 24 24" className="ml-1 h-7 w-7" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
