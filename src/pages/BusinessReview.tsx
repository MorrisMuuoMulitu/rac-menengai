import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Store,
  X,
} from "lucide-react";
import type { AdminBusinessListing } from "../../shared/member-businesses";
import { useAccount } from "../academy/account";
import { AccountChip } from "../academy/AccountChip";
import { PageMeta } from "../components/ui";
import BusinessMediaGallery from "../businesses/BusinessMediaGallery";
import {
  BusinessError,
  loadBusinessReviewQueue,
  reviewBusinessListing,
} from "../lib/businesses";
import "../academy.css";

const STATUS_LABEL: Record<AdminBusinessListing["status"], string> = {
  pending: "In review",
  published: "Published",
  changes_requested: "Changes requested",
  rejected: "Rejected",
};

export function BusinessReviewView({
  listings,
  busyId,
  error,
  onReview,
}: {
  listings: AdminBusinessListing[];
  busyId: string;
  error: string;
  onReview: (
    id: string,
    status: "published" | "changes_requested" | "rejected",
    note: string,
  ) => Promise<void> | void;
}) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [localError, setLocalError] = useState("");

  function review(
    listing: AdminBusinessListing,
    status: "published" | "changes_requested" | "rejected",
  ) {
    const note = (notes[listing.id] ?? "").trim();
    if (status !== "published" && note.length < 10) {
      setLocalError(
        "Explain what needs to change before returning this listing.",
      );
      return;
    }
    setLocalError("");
    void onReview(listing.id, status, note);
  }

  return (
    <div className="business-review-list">
      {error || localError ? (
        <p className="academy-notice error" role="alert">
          <ShieldAlert size={17} aria-hidden="true" /> {error || localError}
        </p>
      ) : null}
      {listings.length === 0 ? (
        <p className="academy-notice info">No business listings to review.</p>
      ) : null}
      {listings.map((listing) => (
        <article className="business-review-card" key={listing.id}>
          <header>
            <div>
              <span
                className={`business-status business-status--${listing.status}`}
              >
                {STATUS_LABEL[listing.status]}
              </span>
              <h2>{listing.businessName}</h2>
              <p>
                {listing.category} · {listing.location}
              </p>
            </div>
            <div className="business-review-owner">
              <strong>{listing.ownerName ?? "Member"}</strong>
              <a href={`mailto:${listing.ownerEmail ?? ""}`}>
                {listing.ownerEmail ?? "No account email"}
              </a>
            </div>
          </header>
          {listing.media.length ? (
            <BusinessMediaGallery
              media={listing.media}
              businessName={listing.businessName}
              variant="review"
            />
          ) : null}
          <p className="business-review-tagline">{listing.tagline}</p>
          <p>{listing.description}</p>
          <dl>
            <div>
              <dt>Services</dt>
              <dd>{listing.services}</dd>
            </div>
            <div>
              <dt>Website</dt>
              <dd>
                {listing.website ? (
                  <a
                    href={listing.website}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {listing.website}
                  </a>
                ) : (
                  "Not supplied"
                )}
              </dd>
            </div>
            <div>
              <dt>Contact</dt>
              <dd>
                {[listing.email, listing.phone, listing.whatsapp]
                  .filter(Boolean)
                  .join(" · ")}
              </dd>
            </div>
          </dl>
          {listing.reviewNote ? (
            <p className="business-review-note">
              <strong>Previous note:</strong> {listing.reviewNote}
            </p>
          ) : null}
          <label className="business-review-note-field">
            Review note
            <textarea
              rows={2}
              value={notes[listing.id] ?? ""}
              onChange={(event) =>
                setNotes((current) => ({
                  ...current,
                  [listing.id]: event.target.value,
                }))
              }
            />
          </label>
          <div className="business-review-actions">
            <button
              className="btn btn-primary btn-sm"
              type="button"
              disabled={busyId === listing.id}
              onClick={() => review(listing, "published")}
            >
              <Check size={16} aria-hidden="true" /> Approve
            </button>
            <button
              className="btn btn-secondary btn-sm"
              type="button"
              disabled={busyId === listing.id}
              onClick={() => review(listing, "changes_requested")}
            >
              Request changes
            </button>
            <button
              className="btn btn-secondary btn-sm"
              type="button"
              disabled={busyId === listing.id}
              onClick={() => review(listing, "rejected")}
            >
              <X size={15} aria-hidden="true" /> Reject
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

export default function BusinessReviewPage() {
  const account = useAccount();
  const [listings, setListings] = useState<AdminBusinessListing[]>([]);
  const [status, setStatus] = useState<
    "loading" | "ready" | "denied" | "signed-out" | "error"
  >("loading");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState<{
    kind: "good" | "info";
    message: string;
  } | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await loadBusinessReviewQueue(await account.token());
      setListings(result.listings);
      setStatus("ready");
    } catch (cause) {
      if (cause instanceof BusinessError && cause.status === 403) {
        setStatus("denied");
        return;
      }
      setError(
        cause instanceof BusinessError
          ? cause.message
          : "We could not load the business review queue.",
      );
      setStatus("error");
    }
  }, [account]);

  useEffect(() => {
    if (!account.ready) return;
    if (!account.signedIn) {
      setStatus("signed-out");
      return;
    }
    void load();
  }, [account.ready, account.signedIn, load]);

  async function review(
    id: string,
    decision: "published" | "changes_requested" | "rejected",
    note: string,
  ) {
    setBusyId(id);
    setError("");
    setNotice(null);
    try {
      const result = await reviewBusinessListing(
        await account.token(),
        id,
        decision,
        note,
      );
      const action =
        decision === "published"
          ? "approved and published"
          : decision === "rejected"
            ? "denied"
            : "returned for changes";
      const emailStatus =
        result.notifications.failed > 0
          ? "The decision saved, but an email notification failed. Check the delivery settings."
          : result.notifications.sent > 0
            ? "Owner and admin notification emails sent."
            : "The decision saved. Email notifications are not configured.";
      setNotice({
        kind: result.notifications.failed > 0 ? "info" : "good",
        message: `${result.listing.businessName} was ${action}. ${emailStatus}`,
      });
      await load();
    } catch (cause) {
      setError(
        cause instanceof BusinessError
          ? cause.message
          : "That review decision did not save.",
      );
    } finally {
      setBusyId("");
    }
  }

  return (
    <>
      <PageMeta
        title="Business listings review"
        description="Review business listings for the Rotaract Club of Menengai directory."
        robots="noindex"
      />
      <section className="section academy-queue">
        <div className="container">
          <Link className="academy-back" to="/membership/academy">
            <ArrowLeft size={15} aria-hidden="true" /> Back to the academy
          </Link>
          <h1 className="academy-h1">
            <Store size={26} aria-hidden="true" /> Business listing review
          </h1>
          <AccountChip tone="light" />
          <p className="academy-lede">
            Only approved listings appear in the public business directory.
            Approve, request changes or reject each submission.
          </p>
          {notice ? (
            <p
              className={`academy-notice ${notice.kind}`}
              role="status"
              aria-live="polite"
            >
              {notice.kind === "good" ? (
                <CheckCircle2 size={17} aria-hidden="true" />
              ) : (
                <ShieldAlert size={17} aria-hidden="true" />
              )}
              {notice.message}
            </p>
          ) : null}
          {status === "loading" ? (
            <p className="academy-saving" role="status">
              <Loader2 className="academy-spin" size={16} aria-hidden="true" />{" "}
              Loading review queue…
            </p>
          ) : null}
          {status === "signed-out" ? (
            <div className="academy-notice info">
              <ShieldAlert size={18} aria-hidden="true" />
              <span>
                Sign in with an approved club email to review listings.{" "}
                <Link to="/membership/sign-in">Sign in</Link>
              </span>
            </div>
          ) : null}
          {status === "denied" ? (
            <div className="academy-notice info">
              <ShieldAlert size={18} aria-hidden="true" />
              <span>
                This page is for club officers. Ask the club to add your
                verified email address to the reviewer list.
              </span>
            </div>
          ) : null}
          {status === "error" ? (
            <p className="academy-notice error" role="alert">
              <ShieldAlert size={18} aria-hidden="true" /> {error}
            </p>
          ) : null}
          {status === "ready" ? (
            <BusinessReviewView
              listings={listings}
              busyId={busyId}
              error={error}
              onReview={review}
            />
          ) : null}
        </div>
      </section>
    </>
  );
}
