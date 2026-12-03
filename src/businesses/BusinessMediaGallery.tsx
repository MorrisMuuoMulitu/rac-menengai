import { useEffect, useState } from "react";
import { Image as ImageIcon, Play } from "lucide-react";
import type { BusinessMediaItem } from "../../shared/member-businesses";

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
  const active = media[activeIndex] ?? media[0];

  useEffect(() => {
    if (activeIndex >= media.length) setActiveIndex(0);
  }, [activeIndex, media.length]);

  if (!active) return null;
  const label =
    active.alt?.trim() ||
    `${businessName} ${
      active.kind === "video" ? "video" : "photo"
    } ${activeIndex + 1}`;

  return (
    <div
      className={`business-media-gallery business-media-gallery--${variant}`}
    >
      <div className="business-media-stage">
        {active.kind === "image" ? (
          <img
            src={active.url}
            alt={label}
            loading={activeIndex === 0 ? "eager" : "lazy"}
          />
        ) : (
          <video controls playsInline preload="metadata" aria-label={label}>
            <source src={active.url} type={active.contentType} />
            <a href={active.url} target="_blank" rel="noopener noreferrer">
              Open this video
            </a>
          </video>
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
                <img src={item.url} alt="" loading="lazy" />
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
    </div>
  );
}
