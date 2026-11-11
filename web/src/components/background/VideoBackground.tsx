"use client";

import { useEffect, useRef, useState } from "react";

interface VideoBackgroundProps {
  src: string;
  poster?: string;
  overlayOpacity?: number;
  overlayColor?: string;
  className?: string;
}

function safePlay(video: HTMLVideoElement | null) {
  if (!video) return;
  try {
    const p = video.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {});
    }
  } catch {
    // Ignore autoplay restrictions or mock environments
  }
}

export function VideoBackground({
  src,
  poster,
  overlayOpacity = 0.55,
  overlayColor = "rgb(248 250 252)",
  className = "",
}: VideoBackgroundProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;

    safePlay(video);

    const handleEnded = () => {
      video.currentTime = 0;
      safePlay(video);
    };

    const handlePause = () => {
      if (!document.hidden) {
        safePlay(video);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        video.pause();
      } else {
        safePlay(video);
      }
    };

    video.addEventListener("ended", handleEnded);
    video.addEventListener("pause", handlePause);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("pause", handlePause);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [src]);

  return (
    <div className={`pointer-events-none absolute inset-0 h-full w-full overflow-hidden ${className}`} aria-hidden="true">
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        className="absolute inset-0 h-full w-full min-h-full min-w-full object-cover"
        style={{
          zIndex: 0,
          width: "100%",
          height: "100%",
          minWidth: "100%",
          minHeight: "100%",
          objectFit: "cover",
          objectPosition: "center",
        }}
      />

      {/* Light overlay for text readability */}
      <div
        className="absolute inset-0 h-full w-full"
        style={{
          backgroundColor: overlayColor,
          opacity: overlayOpacity,
          zIndex: 1,
        }}
      />
    </div>
  );
}
