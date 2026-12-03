import { ArrowUpRight, HeartHandshake } from "lucide-react";
import { Link } from "react-router-dom";
import type { PublicEvent } from "../content";

type Variant = "home" | "events" | "event";

export function TrfGivingFeature({
  event,
  variant,
}: {
  event: PublicEvent;
  variant: Variant;
}) {
  const giving = event.giving;
  if (!giving) return null;
  const headingId = `trf-giving-${variant}`;

  return (
    <section
      className={`trf-giving trf-giving--${variant}`}
      aria-labelledby={headingId}
    >
      <div className="container trf-giving-grid">
        <div className="trf-giving-copy">
          <p className="trf-giving-eyebrow">
            <HeartHandshake size={17} aria-hidden="true" />
            {giving.eyebrow}
          </p>
          <h2 id={headingId}>{giving.title}</h2>
          <p className="trf-giving-lead">{giving.description}</p>
          <dl className="trf-giving-facts">
            <div>
              <dt>Gift</dt>
              <dd>{giving.amount}</dd>
            </div>
            <div>
              <dt>Recognition</dt>
              <dd>{giving.recognition}</dd>
            </div>
          </dl>
          <div className="trf-giving-actions">
            <a
              className="btn btn-primary btn-md"
              href={giving.donateUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Donate via My Rotary <ArrowUpRight size={17} aria-hidden="true" />
            </a>
            {variant !== "event" ? (
              <Link
                className="trf-giving-story-link"
                to={`/events/${event.slug}`}
              >
                Read the Foundation Dinner story
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>
        <figure className="trf-giving-poster">
          <a
            href={giving.poster.src}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${giving.donor}'s ${giving.eyebrow} poster`}
          >
            <img
              src={giving.poster.thumb}
              srcSet={giving.poster.srcSet}
              sizes="(max-width: 760px) 88vw, 360px"
              alt={giving.poster.alt}
              width={giving.poster.width}
              height={giving.poster.height}
              loading="lazy"
              decoding="async"
            />
          </a>
          <figcaption>
            <span>{giving.donor}</span>
            {giving.recognition} · {giving.amount} to The Rotary Foundation
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
