import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  BriefcaseBusiness,
  Camera,
  CheckCircle2,
  Images,
  Loader2,
  Play,
  ShieldAlert,
  Trash2,
  Upload,
} from "lucide-react";
import {
  BUSINESS_CATEGORIES,
  BUSINESS_LISTING_LIMITS,
  validateBusinessListing,
  type BusinessFieldErrors,
  type BusinessListing,
  type BusinessListingInput,
  type BusinessMediaItem,
  type BusinessStatus,
} from "../../shared/member-businesses";
import { useAccount } from "../academy/account";
import { AccountChip } from "../academy/AccountChip";
import { PageMeta } from "../components/ui";
import {
  BusinessError,
  loadMyBusinesses,
  saveBusinessListing,
  uploadBusinessMedia,
} from "../lib/businesses";
import "../academy.css";

const EMPTY_FORM: BusinessListingInput = {
  businessName: "",
  category: BUSINESS_CATEGORIES[0],
  tagline: "",
  description: "",
  services: "",
  location: "",
  website: "",
  email: "",
  phone: "",
  whatsapp: "",
  contactConsent: false,
  media: [],
};

const STATUS_LABEL: Record<BusinessStatus, string> = {
  pending: "In review",
  published: "Published",
  changes_requested: "Changes requested",
  rejected: "Rejected",
};

function listingInput(listing: BusinessListing): BusinessListingInput {
  return {
    businessName: listing.businessName,
    category: listing.category,
    tagline: listing.tagline,
    description: listing.description,
    services: listing.services,
    location: listing.location,
    website: listing.website ?? "",
    email: listing.email ?? "",
    phone: listing.phone ?? "",
    whatsapp: listing.whatsapp ?? "",
    contactConsent: true,
    media: listing.media,
  };
}

export function MemberBusinessesView({
  listings,
  busy,
  error,
  onSave,
  onUploadMedia,
}: {
  listings: BusinessListing[];
  busy: boolean;
  error: string;
  onSave: (
    id: string | null,
    input: BusinessListingInput,
  ) => Promise<boolean> | boolean;
  onUploadMedia?: (
    file: File,
    onProgress: (percentage: number) => void,
  ) => Promise<BusinessMediaItem>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<BusinessListingInput>(EMPTY_FORM);
  const [fields, setFields] = useState<BusinessFieldErrors>({});
  const [localError, setLocalError] = useState("");
  const [success, setSuccess] = useState("");
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const libraryInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  function update<K extends keyof BusinessListingInput>(
    field: K,
    value: BusinessListingInput[K],
  ) {
    setForm((current) => ({ ...current, [field]: value }));
    setFields((current) => ({ ...current, [field]: undefined }));
  }

  function edit(listing: BusinessListing) {
    setEditingId(listing.id);
    setForm(listingInput(listing));
    setFields({});
    setLocalError("");
    setSuccess("");
  }

  function reset() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFields({});
    setLocalError("");
    setSuccess("");
    setUploadProgress(null);
  }

  async function addMedia(fileList: FileList | null) {
    const files = Array.from(fileList ?? []);
    if (!files.length) return;
    if (!onUploadMedia) {
      setLocalError("Media uploads are unavailable in this preview.");
      return;
    }
    const current = form.media ?? [];
    const available = BUSINESS_LISTING_LIMITS.mediaItems - current.length;
    if (available <= 0) {
      setLocalError(
        `A listing can hold up to ${BUSINESS_LISTING_LIMITS.mediaItems} photos and videos.`,
      );
      return;
    }
    const selected = files.slice(0, available);
    if (files.length > available)
      setLocalError(
        `Only ${available} more ${
          available === 1 ? "item fits" : "items fit"
        } in this listing.`,
      );
    else setLocalError("");

    setUploadProgress(0);
    const uploaded: BusinessMediaItem[] = [];
    try {
      for (const file of selected) {
        const item = await onUploadMedia(file, setUploadProgress);
        uploaded.push(item);
      }
      setForm((value) => ({
        ...value,
        media: [...(value.media ?? []), ...uploaded],
      }));
      setFields((value) => ({ ...value, media: undefined }));
    } catch (cause) {
      setLocalError(
        cause instanceof Error
          ? cause.message
          : "One of those files did not upload.",
      );
    } finally {
      setUploadProgress(null);
      if (libraryInput.current) libraryInput.current.value = "";
      if (cameraInput.current) cameraInput.current.value = "";
      if (videoInput.current) videoInput.current.value = "";
    }
  }

  function removeMedia(pathname: string) {
    setForm((value) => ({
      ...value,
      media: (value.media ?? []).filter((item) => item.pathname !== pathname),
    }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const nextFields = validateBusinessListing(form);
    setFields(nextFields);
    if (Object.keys(nextFields).length) {
      setLocalError("Check the highlighted listing details.");
      return;
    }
    setLocalError("");
    try {
      const wasEditing = Boolean(editingId);
      const saved = await onSave(editingId, form);
      if (saved) {
        reset();
        setSuccess(
          wasEditing
            ? "Changes submitted for review. Your listing stays private until an admin approves it. We’ll email you with the decision."
            : "Listing submitted. It is now with the club for review. We’ll email you when it is approved or if changes are needed.",
        );
      }
    } catch {
      setLocalError(
        "Your business listing did not save. Your details are still here.",
      );
    }
  }

  return (
    <div className="member-businesses-layout">
      <section aria-labelledby="my-businesses-title">
        <div className="member-businesses-heading">
          <div>
            <p className="academy-eyebrow">Business directory</p>
            <h2 id="my-businesses-title">Your business listings</h2>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={reset}
          >
            New listing
          </button>
        </div>
        <p className="academy-lede">
          Up to three listings are allowed. Every new listing and every edit
          appears publicly only after a club admin approves it.
        </p>
        {listings.length === 0 ? (
          <p className="academy-notice info">
            You have not submitted a business listing yet.
          </p>
        ) : (
          <ul className="member-business-list">
            {listings.map((listing) => (
              <li key={listing.id}>
                <div>
                  <span
                    className={`business-status business-status--${listing.status}`}
                  >
                    {STATUS_LABEL[listing.status]}
                  </span>
                  <h3>{listing.businessName}</h3>
                  <p>{listing.tagline}</p>
                  {listing.media.length ? (
                    <p className="business-media-summary">
                      <Images size={14} aria-hidden="true" />
                      {
                        listing.media.filter((item) => item.kind === "image")
                          .length
                      }{" "}
                      photos ·{" "}
                      {
                        listing.media.filter((item) => item.kind === "video")
                          .length
                      }{" "}
                      videos
                    </p>
                  ) : null}
                  {listing.reviewNote ? (
                    <p className="business-review-note">
                      <strong>Admin note:</strong> {listing.reviewNote}
                    </p>
                  ) : null}
                </div>
                <button
                  className="btn btn-secondary btn-sm"
                  type="button"
                  onClick={() => edit(listing)}
                >
                  Edit
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        className="business-listing-form-wrap"
        aria-labelledby="business-form-title"
      >
        <h2 id="business-form-title">
          {editingId ? "Edit business listing" : "Add a business listing"}
        </h2>
        {editingId ? (
          <p className="academy-notice info">
            This edit returns to admin review. The listing will be removed from
            public view until it is approved again.
          </p>
        ) : null}
        {error || localError ? (
          <p className="academy-notice error" role="alert">
            <ShieldAlert size={17} aria-hidden="true" /> {error || localError}
          </p>
        ) : null}
        <form className="business-listing-form" onSubmit={submit} noValidate>
          <label>
            Business name
            <input
              value={form.businessName}
              maxLength={BUSINESS_LISTING_LIMITS.businessName}
              onChange={(event) => update("businessName", event.target.value)}
              aria-invalid={Boolean(fields.businessName)}
            />
            {fields.businessName ? <span>{fields.businessName}</span> : null}
          </label>
          <label>
            Category
            <select
              value={form.category}
              onChange={(event) => update("category", event.target.value)}
            >
              {BUSINESS_CATEGORIES.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>
          <label className="business-form-wide">
            Short tagline
            <input
              value={form.tagline}
              maxLength={BUSINESS_LISTING_LIMITS.tagline}
              onChange={(event) => update("tagline", event.target.value)}
              aria-invalid={Boolean(fields.tagline)}
            />
            {fields.tagline ? <span>{fields.tagline}</span> : null}
          </label>
          <label className="business-form-wide">
            What the business does
            <textarea
              rows={5}
              value={form.description}
              maxLength={BUSINESS_LISTING_LIMITS.description}
              onChange={(event) => update("description", event.target.value)}
              aria-invalid={Boolean(fields.description)}
            />
            {fields.description ? <span>{fields.description}</span> : null}
          </label>
          <label className="business-form-wide">
            Services offered
            <textarea
              rows={3}
              value={form.services}
              maxLength={BUSINESS_LISTING_LIMITS.services}
              onChange={(event) => update("services", event.target.value)}
              aria-invalid={Boolean(fields.services)}
            />
            {fields.services ? <span>{fields.services}</span> : null}
          </label>
          <div className="business-media-field business-form-wide">
            <div className="business-media-field-head">
              <div>
                <h3>Photos and videos</h3>
                <p>
                  Show the work, space or team behind the business. The first
                  item leads your public card. Up to{" "}
                  {BUSINESS_LISTING_LIMITS.mediaItems} items.
                </p>
              </div>
              <span>
                {form.media?.length ?? 0}/{BUSINESS_LISTING_LIMITS.mediaItems}
              </span>
            </div>
            <div className="business-media-actions">
              <button
                className="btn btn-secondary btn-sm"
                type="button"
                disabled={uploadProgress !== null}
                onClick={() => libraryInput.current?.click()}
              >
                <Upload size={16} aria-hidden="true" /> Add photos or videos
              </button>
              <button
                className="btn btn-secondary btn-sm"
                type="button"
                disabled={uploadProgress !== null}
                onClick={() => cameraInput.current?.click()}
              >
                <Camera size={16} aria-hidden="true" /> Take a photo
              </button>
              <button
                className="btn btn-secondary btn-sm"
                type="button"
                disabled={uploadProgress !== null}
                onClick={() => videoInput.current?.click()}
              >
                <Play size={16} aria-hidden="true" /> Record a video
              </button>
            </div>
            <input
              ref={libraryInput}
              className="sr-only"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime"
              multiple
              aria-label="Choose photos or videos from device"
              onChange={(event) => void addMedia(event.target.files)}
            />
            <input
              ref={cameraInput}
              className="sr-only"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              capture="environment"
              aria-label="Capture a photo with camera"
              onChange={(event) => void addMedia(event.target.files)}
            />
            <input
              ref={videoInput}
              className="sr-only"
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              capture="environment"
              aria-label="Record a video with camera"
              onChange={(event) => void addMedia(event.target.files)}
            />
            {uploadProgress !== null ? (
              <div className="business-media-uploading" role="status">
                <span>
                  <Loader2
                    className="academy-spin"
                    size={16}
                    aria-hidden="true"
                  />{" "}
                  Uploading media… {Math.round(uploadProgress)}%
                </span>
                <progress max="100" value={uploadProgress}>
                  {Math.round(uploadProgress)}%
                </progress>
              </div>
            ) : null}
            {form.media?.length ? (
              <ul className="business-media-edit-list">
                {form.media.map((item, index) => (
                  <li key={item.pathname}>
                    <div className="business-media-edit-preview">
                      {item.kind === "image" ? (
                        <img
                          src={item.url}
                          alt={item.alt || `Business photo ${index + 1}`}
                          loading="lazy"
                        />
                      ) : (
                        <video
                          src={item.url}
                          controls
                          playsInline
                          preload="metadata"
                          aria-label={item.alt || `Business video ${index + 1}`}
                        />
                      )}
                    </div>
                    <div>
                      <strong>
                        {index === 0
                          ? "Lead media"
                          : item.kind === "image"
                            ? "Photo"
                            : "Video"}
                      </strong>
                      <span>
                        {item.kind === "image" ? "Image" : "Video"} uploaded
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${item.kind} ${index + 1}`}
                      onClick={() => removeMedia(item.pathname)}
                    >
                      <Trash2 size={15} aria-hidden="true" /> Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="business-media-empty">
                A listing can be published without media, but photos or a short
                video make it easier for people to understand the business.
              </p>
            )}
            {fields.media ? <p role="alert">{fields.media}</p> : null}
          </div>
          <label>
            Location or service area
            <input
              value={form.location}
              maxLength={BUSINESS_LISTING_LIMITS.location}
              onChange={(event) => update("location", event.target.value)}
              aria-invalid={Boolean(fields.location)}
            />
            {fields.location ? <span>{fields.location}</span> : null}
          </label>
          <label>
            Website
            <input
              type="url"
              placeholder="https://"
              value={form.website}
              maxLength={BUSINESS_LISTING_LIMITS.contact}
              onChange={(event) => update("website", event.target.value)}
              aria-invalid={Boolean(fields.website)}
            />
            {fields.website ? <span>{fields.website}</span> : null}
          </label>
          <label>
            Public business email
            <input
              type="email"
              value={form.email}
              maxLength={BUSINESS_LISTING_LIMITS.contact}
              onChange={(event) => update("email", event.target.value)}
              aria-invalid={Boolean(fields.email)}
            />
            {fields.email ? <span>{fields.email}</span> : null}
          </label>
          <label>
            Business phone
            <input
              type="tel"
              value={form.phone}
              onChange={(event) => update("phone", event.target.value)}
              aria-invalid={Boolean(fields.phone)}
            />
            {fields.phone ? <span>{fields.phone}</span> : null}
          </label>
          <label>
            WhatsApp number
            <input
              type="tel"
              value={form.whatsapp}
              onChange={(event) => update("whatsapp", event.target.value)}
              aria-invalid={Boolean(fields.whatsapp)}
            />
            {fields.whatsapp ? <span>{fields.whatsapp}</span> : null}
          </label>
          <label className="business-consent business-form-wide">
            <input
              type="checkbox"
              checked={form.contactConsent}
              onChange={(event) =>
                update("contactConsent", event.target.checked)
              }
            />
            <span>
              The club may publish these business contact details in the member
              directory.
            </span>
          </label>
          {fields.contact ? <p role="alert">{fields.contact}</p> : null}
          {fields.contactConsent ? (
            <p role="alert">{fields.contactConsent}</p>
          ) : null}
          {success ? (
            <p
              className="academy-notice good business-submit-success business-form-wide"
              role="status"
              aria-live="polite"
            >
              <CheckCircle2 size={17} aria-hidden="true" /> {success}
            </p>
          ) : null}
          <div className="business-form-actions business-form-wide">
            <button
              className="btn btn-primary btn-md"
              type="submit"
              disabled={busy || uploadProgress !== null}
            >
              {busy ? (
                <Loader2
                  className="academy-spin"
                  size={16}
                  aria-hidden="true"
                />
              ) : null}
              {editingId ? "Save and send for review" : "Submit for review"}
            </button>
            {editingId ? (
              <button
                className="btn btn-secondary btn-md"
                type="button"
                onClick={reset}
              >
                Cancel edit
              </button>
            ) : null}
          </div>
        </form>
      </section>
    </div>
  );
}

export default function MemberBusinessesPage() {
  const account = useAccount();
  const [listings, setListings] = useState<BusinessListing[]>([]);
  const [status, setStatus] = useState<
    "loading" | "ready" | "signed-out" | "error"
  >("loading");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await loadMyBusinesses(await account.token());
      setListings(result.listings);
      setStatus("ready");
    } catch (cause) {
      setError(
        cause instanceof BusinessError
          ? cause.message
          : "We could not load your business listings.",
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

  async function save(id: string | null, input: BusinessListingInput) {
    setBusy(true);
    setError("");
    try {
      await saveBusinessListing(await account.token(), id, input);
      await load();
      return true;
    } catch (cause) {
      setError(
        cause instanceof BusinessError
          ? cause.message
          : "Your business listing did not save.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function uploadMedia(
    file: File,
    onProgress: (percentage: number) => void,
  ) {
    if (!account.id)
      throw new BusinessError("Sign in again to upload media.", 401);
    return uploadBusinessMedia(
      await account.token(),
      account.id,
      file,
      onProgress,
    );
  }

  return (
    <>
      <PageMeta
        title="My business listings"
        description="Manage business listings for the Rotaract Club of Menengai business directory."
        robots="noindex"
      />
      <section className="section academy-queue">
        <div className="container">
          <Link className="academy-back" to="/businesses">
            <ArrowLeft size={15} aria-hidden="true" /> Back to the business
            directory
          </Link>
          <h1 className="academy-h1">
            <BriefcaseBusiness size={26} aria-hidden="true" /> Business listings
          </h1>
          <AccountChip tone="light" />
          {status === "loading" ? (
            <p className="academy-saving" role="status">
              <Loader2 className="academy-spin" size={16} aria-hidden="true" />{" "}
              Loading your listings…
            </p>
          ) : null}
          {status === "signed-out" ? (
            <div className="academy-notice info">
              <ShieldAlert size={18} aria-hidden="true" />
              <span>
                Sign in to create or manage a business listing.{" "}
                <Link to="/businesses/sign-in">Sign in</Link>
              </span>
            </div>
          ) : null}
          {status === "error" ? (
            <p className="academy-notice error" role="alert">
              <ShieldAlert size={18} aria-hidden="true" /> {error}
            </p>
          ) : null}
          {status === "ready" ? (
            <MemberBusinessesView
              listings={listings}
              busy={busy}
              error={error}
              onSave={save}
              onUploadMedia={uploadMedia}
            />
          ) : null}
        </div>
      </section>
    </>
  );
}
