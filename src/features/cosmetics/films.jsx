"use client";
import Image from "next/image";
import { useState } from "react";
import { Play, ArrowUpRight } from "lucide-react";
import { SwipeShelf } from "@/components/public/swipe-shelf";
import ids from "./videos.json";
export function Films() {
  const [playing, setPlaying] = useState(null);
  return (
    <section className="film-strip">
      <div className="business-frame">
        <h2>Yellow Girl on TikTok</h2>
        <SwipeShelf count={ids.length} label="TikTok videos">
          {ids.map((id, i) => (
            <article className="film-card" key={id}>
              <div>
                {playing === id ? (
                  <iframe
                    title={"TikTok video " + (i + 1)}
                    allow="autoplay; fullscreen"
                    src={"https://www.tiktok.com/player/v1/" + id + "?autoplay=1&loop=1&rel=0"}
                  />
                ) : (
                  <button
                    type="button"
                    aria-label={"Play video " + (i + 1)}
                    onClick={() => setPlaying(id)}
                  >
                    <Image
                      src={"/films/" + id + ".webp"}
                      width={400}
                      height={600}
                      alt=""
                      unoptimized
                    />
                    <Play size={24} fill="currentColor" />
                  </button>
                )}
              </div>
              {playing === id && (
                <button type="button" onClick={() => setPlaying(null)}>
                  Close video
                </button>
              )}
              <a
                target="_blank"
                rel="noopener noreferrer"
                href={"https://www.tiktok.com/@user7541065268308/video/" + id}
              >
                Open TikTok <ArrowUpRight size={15} />
              </a>
            </article>
          ))}
        </SwipeShelf>
      </div>
    </section>
  );
}
