import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Maximize2,
  Play,
  X,
} from "lucide-react";
import type { BusinessMediaItem } from "../../shared/member-businesses";
import { useLockBody } from "../hooks";

export default function BusinessMediaGallery({
  media,
  businessName,
  variant = "directory",
}: {
  media: BusinessMediaItem[];
  businessName: string;
  variant?: "directory" | "review";
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const active = media[activeIndex] ?? media[0];
  useLockBody(expanded);

  useEffect(() => {
    if (activeIndex >= media.length) setActiveIndex(0);
  }, [activeIndex, media.length]);

  useEffect(() => {
    if (!expanded) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();

    const move = (step: number) => {
      setActiveIndex(
        (current) => (current + step + media.length) % media.length,
      );
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
      if (event.key === "ArrowLeft" && media.length > 1) move(-1);
      if (event.key === "ArrowRight" && media.length > 1) move(1);
    };
    document.addEventListener("keydown", keydown);
    return () => {
      document.removeEventListener("keydown", keydown);
      previousFocus.current?.focus();
    };
  }, [expanded, media.length]);

  if (!active) return null;
  const label =
    active.alt?.trim() ||
    `${businessName} ${
      active.kind === "video" ? "video" : "photo"
    } ${activeIndex + 1}`;
  const move = (step: number) =>
    setActiveIndex((current) => (current + step + media.length) % media.length);

  return (
    <div
      className={`business-media-gallery business-media-gallery--${variant}`}
    >
      <div className="business-media-stage">
        {active.kind === "image" ? (
          <button
            type="button"
            className="business-media-open"
            aria-label={`Open ${label} full screen`}
            onClick={() => setExpanded(true)}
          >
            <img
              src={active.url}
              alt={label}
              decoding="async"
              loading={activeIndex === 0 ? "eager" : "lazy"}
            />
            <span>
              <Maximize2 size={15} aria-hidden="true" /> View full size
            </span>
          </button>
        ) : (
          <>
            <video controls playsInline preload="metadata" aria-label={label}>
              <source src={active.url} type={active.contentType} />
              <a href={active.url} target="_blank" rel="noopener noreferrer">
                Open this video
              </a>
            </video>
            <button
              type="button"
              className="business-media-expand"
              aria-label={`Open ${label} full screen`}
              onClick={() => setExpanded(true)}
            >
              <Maximize2 size={17} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      {media.length > 1 ? (
        <div
          className="business-media-rail"
          aria-label={`${businessName} media`}
        >
          {media.map((item, index) => (
            <button
              type="button"
              key={item.pathname}
              aria-label={`Show ${item.kind} ${index + 1} of ${media.length}`}
              aria-pressed={index === activeIndex}
              onClick={() => setActiveIndex(index)}
            >
              {item.kind === "image" ? (
                <img src={item.url} alt="" decoding="async" loading="lazy" />
              ) : (
                <span className="business-media-video-thumb" aria-hidden="true">
                  <Play size={17} />
                </span>
              )}
            </button>
          ))}
        </div>
      ) : null}
      <p className="business-media-count">
        {active.kind === "video" ? (
          <Play size={13} aria-hidden="true" />
        ) : (
          <ImageIcon size={13} aria-hidden="true" />
        )}
        {active.kind === "video" ? "Video" : "Photo"} {activeIndex + 1} of{" "}
        {media.length}
      </p>
      {expanded
        ? createPortal(
            <div
              className="business-media-lightbox"
              role="dialog"
              aria-modal="true"
              aria-label={`${businessName} media viewer`}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setExpanded(false);
              }}
            >
              <div className="business-media-lightbox-bar">
                <p>{label}</p>
                <button
                  ref={closeButton}
                  type="button"
                  aria-label="Close full-screen media"
                  onClick={() => setExpanded(false)}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              <div className="business-media-lightbox-figure">
                {media.length > 1 ? (
                  <button
                    type="button"
                    className="business-media-lightbox-nav is-previous"
                    aria-label="Previous media"
                    onClick={() => move(-1)}
                  >
                    <ChevronLeft size={26} aria-hidden="true" />
                  </button>
                ) : null}
                {active.kind === "image" ? (
                  <img src={active.url} alt={label} decoding="async" />
                ) : (
                  <video controls playsInline aria-label={label}>
                    <source src={active.url} type={active.contentType} />
                    <a
                      href={active.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open this video
                    </a>
                  </video>
                )}
                {media.length > 1 ? (
                  <button
                    type="button"
                    className="business-media-lightbox-nav is-next"
                    aria-label="Next media"
                    onClick={() => move(1)}
                  >
                    <ChevronRight size={26} aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              <p className="business-media-lightbox-count">
                {activeIndex + 1} / {media.length}
              </p>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
