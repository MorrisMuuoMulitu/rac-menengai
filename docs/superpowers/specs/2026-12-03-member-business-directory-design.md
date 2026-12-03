# Member Business Directory Design

**Status:** Approved direction from the club

**Date:** 3 December 2026

**Branch:** `codex/member-business-directory`

## Intent

Give Rotaract Club of Menengai members a trusted place to list their businesses, explain what they offer and receive direct client enquiries.

The directory distinguishes club-affiliated businesses from an open marketplace. Any signed-in user may prepare a listing, but no listing becomes public until a club admin approves it. Every later edit also returns the listing to review.

## Goals

- Publish a public, searchable member-business directory.
- Let one signed-in user manage up to three business listings.
- Let visitors contact businesses through explicitly supplied website, email, phone or WhatsApp details.
- Require admin approval before initial publication and after every edit.
- Give admins a review queue with approve, request-changes and reject decisions.
- Keep account identity private unless the member explicitly chooses a public contact address.
- Reuse Clerk authentication, Postgres and the existing officer-authorisation model.

## Non-goals

- Payments, commissions or paid placement.
- Ratings, reviews or public testimonials.
- Automatic membership verification.
- File uploads or hosted logo storage in the first release.
- Job adverts, property listings or transactional commerce.

## Anti-goals

- Publishing submitted business copy without review.
- Exposing the member's Clerk or private learner email automatically.
- Allowing arbitrary remote images or scripts in listings.
- Treating every academy account as a verified current member.

## Approaches Considered

### Admin-managed directory

Officers add every listing themselves. This is safest but creates recurring admin work and prevents members from maintaining current details.

### Moderated member-owned directory

Signed-in users create and edit listings; admins approve every public change. This gives members ownership while preserving club standards. Selected.

### Open community marketplace

Anyone can submit or contact businesses immediately. This has the broadest reach but weakens the club-affiliated distinction and creates avoidable spam, impersonation and moderation risk.

## Eligibility and Review

- Clerk sign-in is required to create or edit a listing.
- Admin approval, not sign-in alone, is the publication gate.
- A listing may contain up to three contacts: public email, phone and WhatsApp, plus one website.
- At least one contact method is required.
- New and edited listings enter `pending` status.
- Admins may set `published`, `changes_requested` or `rejected`.
- Only `published` listings appear in the public directory.
- Admin comments are visible to the listing owner but never public.

## Listing Data

Each listing contains:

- Business name
- Category
- Short tagline
- Description of services
- Location or service area
- Optional website
- Optional public business email
- Optional business phone
- Optional WhatsApp number
- Submission and publication timestamps
- Review status, review note and reviewing admin

Fixed categories avoid a long, inconsistent tag cloud:

- Professional services
- Health and wellness
- Technology
- Creative services
- Retail
- Hospitality
- Education
- Home and trades
- Community and social enterprise
- Other

## Public Experience

Route: `/businesses`

The page introduces the directory as an independent club-approved business directory. Visitors can search and filter by category. Cards show the business name, category, tagline, service area, a short description and direct contact actions.

The first release uses a strong typographic monogram and category label instead of user-supplied images. This avoids unsafe remote images and the absence of configured object storage.

The main navigation and footer gain a **Businesses** link.

## Member Experience

Route: `/businesses/manage`

Signed-out visitors use the separate business-directory sign-in. Signed-in users see:

- Their existing listings and current review status
- Admin review notes when changes are requested
- A create-listing form
- An edit action for each listing
- A clear warning that every save sends the listing back to admin review

The page holds at most three listings per user. Business contact details remain editable before and after approval.

## Admin Experience

Route: `/membership/businesses`

The review page uses the academy’s Club desk shell and the same verified reviewer credentials as applications and learners. It shows pending and recently reviewed listings with owner identity, submitted details, timestamps and review controls.

Review actions:

- Approve and publish
- Request changes with a required note
- Reject with a required note

Admins do not edit business content directly in the first release.

## API and Storage

Endpoint: `/api/businesses`

- `GET /api/businesses` returns published listings only.
- `GET /api/businesses?mine=1` returns the signed-in user's listings.
- `GET /api/businesses?review=1` is admin-only and returns the review queue.
- `POST` with `action: "save"` creates or updates one owned listing.
- `POST` with `action: "review"` is admin-only and changes publication status.

Postgres table:

`club_business_listing`

The row is keyed by UUID and scoped by `club_id` and `user_id`. Status transitions and owner restrictions are enforced server-side. Schema creation follows the existing idempotent `CREATE TABLE IF NOT EXISTS` pattern.

## Privacy and Safety

- Server-side URL validation permits only `http` and `https`.
- WhatsApp values are reduced to digits for generated links.
- Contact values are escaped by React when rendered.
- The private account email is not copied into public fields.
- Review notes are excluded from public API responses.
- Input lengths and category allowlists are validated on both API and UI.
- Public responses omit user IDs and private owner identity.

## Verification

- Unit tests cover validation, status transitions, ownership, contact privacy and approval requirements.
- Handler tests cover signed-out, owner, unrelated user, admin and public access.
- UI tests cover listing creation, editing back to pending, admin actions and public filtering.
- Browser checks cover desktop and mobile layouts for the public directory, member dashboard and admin queue.

## Rollout

Business listings remain a separate data entity and the owner portal remains separate. Admin review is deliberately integrated into the academy’s Club desk so one reviewer login manages applications, learners and business approvals. The feature stays on `codex/member-business-directory` until reviewed and is not merged to `main` or deployed to production as part of this branch.
