import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Globe2,
  Images,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Store,
} from "lucide-react";
import {
  BUSINESS_CATEGORIES,
  type PublicBusinessListing,
} from "../../shared/member-businesses";
import { ButtonLink, PageHero, PageMeta } from "../components/ui";
import { loadPublicBusinesses } from "../lib/businesses";
import BusinessMediaGallery from "../businesses/BusinessMediaGallery";

function monogram(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function serviceItems(value: string): string[] {
  return value
    .split(/[,;·\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function BusinessesView({
  listings,
  loading,
  error,
}: {
  listings: PublicBusinessListing[];
  loading: boolean;
  error: string;
}) {
  const [category, setCategory] = useState("All categories");
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return listings.filter((listing) => {
      if (category !== "All categories" && listing.category !== category)
        return false;
      if (!needle) return true;
      return [
        listing.businessName,
        listing.category,
        listing.tagline,
        listing.description,
        listing.services,
        listing.location,
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [category, listings, query]);

  return (
    <>
      <div className="business-directory-controls">
        <label>
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Search businesses</span>
          <input
            type="search"
            aria-label="Search businesses"
            placeholder="Search a business or service"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label>
          <span className="sr-only">Filter by category</span>
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option>All categories</option>
            {BUSINESS_CATEGORIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      </div>

      {error ? (
        <p className="academy-notice error" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? (
        <p className="business-directory-status" role="status">
          Loading approved businesses…
        </p>
      ) : null}
      {!loading && !error && listings.length === 0 ? (
        <div className="business-directory-empty">
          <Store size={34} aria-hidden="true" />
          <h2>No approved businesses yet.</h2>
          <p>
            Member listings appear here after a club admin has reviewed and
            approved them.
          </p>
          <ButtonLink to="/businesses/manage" variant="secondary">
            List your business
          </ButtonLink>
        </div>
      ) : null}
      {!loading && listings.length > 0 && filtered.length === 0 ? (
        <p className="business-directory-status">
          No approved businesses match this search.
        </p>
      ) : null}
      {!loading && filtered.length > 0 ? (
        <div className="member-directory-grid">
          {filtered.map((listing) => {
            const services = serviceItems(listing.services);
            const compactServices = services.slice(0, 4);
            return (
              <article
                className="member-directory-card"
                key={listing.id}
                data-category={listing.category}
              >
                {listing.media.length ? (
                  <BusinessMediaGallery
                    media={listing.media}
                    businessName={listing.businessName}
                  />
                ) : null}
                <div className="member-directory-card-body">
                  <header>
                    <span
                      className="member-directory-monogram"
                      aria-hidden="true"
                    >
                      {monogram(listing.businessName)}
                    </span>
                    <div>
                      <p>{listing.category}</p>
                      <h2>{listing.businessName}</h2>
                    </div>
                  </header>
                  <p className="member-directory-tagline">{listing.tagline}</p>
                  <p className="member-directory-description">
                    {listing.description}
                  </p>
                  <ul
                    className="member-directory-services"
                    aria-label="Services offered"
                  >
                    {compactServices.map((service) => (
                      <li key={service}>{service}</li>
                    ))}
                    {services.length > compactServices.length ? (
                      <li>+{services.length - compactServices.length} more</li>
                    ) : null}
                  </ul>
                  <div className="member-directory-meta">
                    <span>
                      <MapPin size={14} aria-hidden="true" /> {listing.location}
                    </span>
                    {listing.media.length ? (
                      <span>
                        <Images size={14} aria-hidden="true" />{" "}
                        {listing.media.length}{" "}
                        {listing.media.length === 1 ? "visual" : "visuals"}
                      </span>
                    ) : null}
                  </div>
                  {listing.description.length > 180 ||
                  services.length > compactServices.length ? (
                    <details className="member-directory-more">
                      <summary>Read full listing</summary>
                      <div>
                        <p>{listing.description}</p>
                        {services.length ? (
                          <p>
                            <strong>Services:</strong> {services.join(", ")}
                          </p>
                        ) : null}
                      </div>
                    </details>
                  ) : null}
                  <div className="member-directory-contact">
                    {listing.website ? (
                      <a
                        href={listing.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Visit ${listing.businessName} website`}
                      >
                        <Globe2 size={16} aria-hidden="true" /> Website
                      </a>
                    ) : null}
                    {listing.email ? (
                      <a
                        href={`mailto:${listing.email}`}
                        aria-label={`Email ${listing.businessName}`}
                      >
                        <Mail size={16} aria-hidden="true" /> Email
                      </a>
                    ) : null}
                    {listing.phone ? (
                      <a
                        href={`tel:+${listing.phone.replace(/\D/g, "")}`}
                        aria-label={`Call ${listing.businessName}`}
                      >
                        <Phone size={16} aria-hidden="true" /> Call
                      </a>
                    ) : null}
                    {listing.whatsapp ? (
                      <a
                        href={`https://wa.me/${listing.whatsapp.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Message ${listing.businessName} on WhatsApp`}
                      >
                        <MessageCircle size={16} aria-hidden="true" /> WhatsApp
                      </a>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : null}
    </>
  );
}

export default function BusinessesPage() {
  const [listings, setListings] = useState<PublicBusinessListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    loadPublicBusinesses()
      .then((result) => {
        if (!cancelled) setListings(result.listings);
      })
      .catch(() => {
        if (!cancelled) setError("The business directory could not be loaded.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PageMeta
        title="Businesses"
        description="Discover businesses owned by fellow Rotaractors, connect directly with their teams, and support enterprise within the club community."
      />
      <PageHero
        eyebrow="Business directory"
        title="The marketplace for Rotaractors."
        lead="Discover businesses owned by fellow Rotaractors, connect directly with the people behind them, and support enterprise within our club community."
      >
        <ButtonLink to="/businesses/manage" variant="primary">
          List your business <ArrowUpRight size={18} aria-hidden="true" />
        </ButtonLink>
        <Link className="text-link" to="/contact">
          Ask about the directory
        </Link>
      </PageHero>
      <section className="section member-directory-section">
        <div className="container">
          <BusinessesView listings={listings} loading={loading} error={error} />
        </div>
      </section>
    </>
  );
}
