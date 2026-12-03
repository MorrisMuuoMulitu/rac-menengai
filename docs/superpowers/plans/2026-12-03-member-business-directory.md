# Member Business Directory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a moderated, member-owned business directory with public discovery, member self-service and admin approval.

**Architecture:** A new `/api/businesses` function sits beside the academy API and uses the existing Clerk actor resolver and Postgres database. Shared validation defines the listing contract, a repository owns SQL, and separate member, admin and public pages consume typed client helpers.

**Tech Stack:** React 18, React Router 7, TypeScript, Clerk, Postgres/`pg`, Vitest, Vite, existing CSS system.

**Spec:** `docs/superpowers/specs/2026-12-03-member-business-directory-design.md`

## Global Constraints

- Work only on branch `codex/member-business-directory`.
- Every create and edit enters `pending` status.
- Only `published` listings appear publicly.
- Admin review routes require the existing verified reviewer allowlist.
- One signed-in user may hold at most three listings.
- The account email is never published automatically.
- No file uploads or arbitrary remote images in the first release.
- Public responses exclude user IDs, owner identity and review notes.
- All visible copy uses the existing club voice and avoids em dashes.

## Review Focus

- An unrelated signed-in user attempts to edit another user's listing; expect not found or forbidden and no data change.
- A member edits a published listing; expect it to leave the public directory until reapproved.
- A visitor opens the directory while signed out; expect published listings only and no private fields.
- An admin requests changes without a note; expect validation failure.
- A fourth listing is submitted; expect refusal with a limit message.

---

### Task 1: Shared business contract and validation

**Files:**

- Create: `shared/member-businesses.ts`
- Create: `shared/member-businesses.test.ts`

**Interfaces:**

- Produces: `BUSINESS_CATEGORIES`
- Produces: `BusinessStatus = "pending" | "published" | "changes_requested" | "rejected"`
- Produces: `BusinessListingInput`
- Produces: `PublicBusinessListing`
- Produces: `BusinessListing`
- Produces: `validateBusinessListing(input): BusinessFieldErrors`
- Produces: `normaliseBusinessInput(input): BusinessListingInput`

- [ ] **Step 1: Write failing validation tests**

```ts
it("requires at least one valid public contact", () => {
  expect(
    validateBusinessListing({
      ...valid,
      website: "",
      email: "",
      phone: "",
      whatsapp: "",
    }),
  ).toMatchObject({ contact: expect.any(String) });
});

it("rejects non-web website protocols and normalises WhatsApp digits", () => {
  expect(
    validateBusinessListing({ ...valid, website: "javascript:alert(1)" })
      .website,
  ).toBeTruthy();
  expect(
    normaliseBusinessInput({ ...valid, whatsapp: "+254 705 329 860" }).whatsapp,
  ).toBe("254705329860");
});
```

- [ ] **Step 2: Run `npx vitest run shared/member-businesses.test.ts` and confirm failure**

- [ ] **Step 3: Implement the category allowlist, types, length limits, contact requirement, URL protocol check and normalisation**

Exact limits: name 2–120, tagline 10–140, description 40–1500, services 20–800, location 2–120, website/email up to 300, phone/WhatsApp 7–40.

- [ ] **Step 4: Add tests for every boundary and run the test file; expect PASS**

- [ ] **Step 5: Commit**

```bash
git add shared/member-businesses.ts shared/member-businesses.test.ts
git commit -m "feat: add business listing validation"
```

### Task 2: Postgres repository and approval model

**Files:**

- Create: `server/business-db.ts`
- Create: `server/business-db.test.ts`

**Interfaces:**

- Consumes: types and normalisation from `shared/member-businesses.ts`
- Produces: `BusinessRepository`
- Produces: `createPostgresBusinessRepository(connectionString): BusinessRepository`

The repository exposes:

```ts
listPublished(clubId: string): Promise<PublicBusinessListing[]>
listMine(clubId: string, userId: string): Promise<BusinessListing[]>
listForReview(clubId: string): Promise<AdminBusinessListing[]>
create(clubId: string, userId: string, input: BusinessListingInput): Promise<BusinessListing>
update(clubId: string, userId: string, id: string, input: BusinessListingInput): Promise<BusinessListing | null>
review(clubId: string, id: string, status: "published" | "changes_requested" | "rejected", note: string, reviewerEmail: string): Promise<BusinessListing | null>
```

- [ ] **Step 1: Write failing mapper tests**

```ts
it("never includes owner_id or review_note in a public row", () => {
  const row = toPublicBusinessListing({
    owner_id: "user_1",
    review_note: "private",
  });
  expect(row).not.toHaveProperty("ownerId");
  expect(row).not.toHaveProperty("reviewNote");
});
```

- [ ] **Step 2: Run the mapper test and confirm failure**

- [ ] **Step 3: Add idempotent `club_business_listing` schema, indexes and row mappers**

Schema stores `id uuid`, `club_id`, `user_id`, business fields, `status`, `review_note`, `reviewed_by`, timestamps and a check constraint for allowed statuses.

- [ ] **Step 4: Implement owner-scoped update, public-only listing and admin review queries**

Create and update always write `status = 'pending'`, clear `published_at`, and preserve the owner constraint in SQL.

- [ ] **Step 5: Add tests for published-only public results, edit-resets-to-pending and review status mapping**

- [ ] **Step 6: Run `npx vitest run server/business-db.test.ts`; expect PASS**

- [ ] **Step 7: Commit**

```bash
git add server/business-db.ts server/business-db.test.ts
git commit -m "feat: add moderated business repository"
```

### Task 3: Business API and authorisation

**Files:**

- Create: `server/businesses.ts`
- Create: `server/businesses.test.ts`
- Create: `api/businesses.ts`
- Modify: `vercel.json`

**Interfaces:**

- Consumes: `createActorResolver`, `BusinessRepository`, shared validation
- Produces: `createBusinessHandler(env, dependencies)`
- Produces: `/api/businesses`

GET modes return `{ signedIn, reviewer, listings }`. Save returns `{ listing }`. Review returns `{ listing }`.

- [ ] **Step 1: Write failing handler tests for the Review Focus cases**

```ts
it("keeps a submitted listing out of the public response until approval", async () => {
  await post(owner, { action: "save", ...valid });
  expect((await get()).listings).toHaveLength(0);
  expect((await getMine(owner)).listings[0].status).toBe("pending");
});

it("refuses a fourth listing", async () => {
  await seedThree(owner);
  expect((await post(owner, { action: "save", ...valid })).status).toBe(422);
});
```

- [ ] **Step 2: Run the test file and confirm failure**

- [ ] **Step 3: Implement GET public/mine/review modes and POST save/review actions**

Require sign-in for mine/save, require reviewer for review mode/action, require notes for `changes_requested` and `rejected`, and never trust a caller-provided `user_id`.

- [ ] **Step 4: Add `api/businesses.ts` using the established DATABASE_URL and Clerk setup, and route `/api/businesses` in `vercel.json`**

- [ ] **Step 5: Run handler tests and typecheck; expect PASS**

- [ ] **Step 6: Commit**

```bash
git add server/businesses.ts server/businesses.test.ts api/businesses.ts vercel.json
git commit -m "feat: add moderated business API"
```

### Task 4: Member listing dashboard

**Files:**

- Create: `src/lib/businesses.ts`
- Create: `src/pages/MemberBusinesses.tsx`
- Create: `src/pages/MemberBusinesses.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/businesses/BusinessPortalLayout.tsx`
- Modify: `vercel.json`

**Interfaces:**

- Consumes: `/api/businesses` contract
- Produces: public client helpers `loadPublicBusinesses`, `loadMyBusinesses`, `saveBusinessListing`

The page shows status badges, admin notes, a create/edit form and a clear “Edited listings return to review” warning.

- [ ] **Step 1: Write failing UI tests**

```tsx
it("warns that saving an edited listing returns it to admin review", async () => {
  renderMemberBusinesses({ listings: [publishedListing] });
  await user.click(screen.getByRole("button", { name: "Edit" }));
  expect(screen.getByText(/returns to admin review/i)).toBeVisible();
});
```

- [ ] **Step 2: Run the UI test and confirm failure**

- [ ] **Step 3: Implement typed client helpers and the signed-in member page**

- [ ] **Step 4: Add `/businesses/manage` to the standalone business route shell**

- [ ] **Step 5: Run UI tests and typecheck; expect PASS**

- [ ] **Step 6: Commit**

```bash
git add src/lib/businesses.ts src/pages/MemberBusinesses.tsx src/pages/MemberBusinesses.test.tsx src/App.tsx src/businesses/BusinessPortalLayout.tsx vercel.json
git commit -m "feat: add member business dashboard"
```

### Task 5: Admin approval queue

**Files:**

- Create: `src/pages/BusinessReview.tsx`
- Create: `src/pages/BusinessReview.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/businesses/BusinessPortalLayout.tsx`
- Modify: `vercel.json`

**Interfaces:**

- Consumes: `loadBusinessReviewQueue`, `reviewBusinessListing`
- Produces: `/businesses/review`

- [ ] **Step 1: Write failing tests for approve, request changes and reject**

```tsx
it("requires an explanation before requesting changes", async () => {
  renderReviewQueue();
  await user.click(screen.getByRole("button", { name: "Request changes" }));
  expect(screen.getByRole("alert")).toHaveTextContent(/explain/i);
});
```

- [ ] **Step 2: Run the test and confirm failure**

- [ ] **Step 3: Implement reviewer-only queue, status controls and notes**

- [ ] **Step 4: Add a Club desk link and route rewrites**

- [ ] **Step 5: Run UI tests and typecheck; expect PASS**

- [ ] **Step 6: Commit**

```bash
git add src/pages/BusinessReview.tsx src/pages/BusinessReview.test.tsx src/App.tsx src/businesses/BusinessPortalLayout.tsx vercel.json
git commit -m "feat: add business approval queue"
```

### Task 6: Public directory and discovery

**Files:**

- Create: `src/pages/Businesses.tsx`
- Create: `src/pages/Businesses.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/components/layout.tsx`
- Modify: `src/pages/Home.tsx`
- Modify: `vercel.json`

**Interfaces:**

- Consumes: `loadPublicBusinesses`
- Produces: `/businesses`

- [ ] **Step 1: Write failing tests that only published cards render and category search works**

```tsx
it("keeps the directory empty when no listing is published", async () => {
  renderBusinesses({ listings: [] });
  expect(
    await screen.findByText(/no approved businesses yet/i),
  ).toBeVisible();
});
```

- [ ] **Step 2: Run the test and confirm failure**

- [ ] **Step 3: Implement public directory with category filter, text search and direct contact actions**

Use a typographic monogram and fixed category visuals. Do not render member identity or private account data.

- [ ] **Step 4: Add navigation, footer and a restrained homepage directory callout**

- [ ] **Step 5: Run UI tests and typecheck; expect PASS**

- [ ] **Step 6: Commit**

```bash
git add src/pages/Businesses.tsx src/pages/Businesses.test.tsx src/App.tsx src/components/layout.tsx src/pages/Home.tsx vercel.json
git commit -m "feat: add public member business directory"
```

### Task 7: Full verification and branch handoff

**Files:**

- Modify: `docs/media-attributions/README.md` only if new media is introduced
- Modify: `docs/superpowers/specs/2026-12-03-member-business-directory-design.md` if implementation decisions changed

- [ ] **Step 1: Run `npm test && npm run build && node scripts/verify-build.mjs`**
- [ ] **Step 2: Start the app locally and test signed-out, member and admin flows at desktop and 390px width**
- [ ] **Step 3: Confirm direct contact links, filtering, edit-to-pending and approval-to-public behavior in a browser**
- [ ] **Step 4: Run `graphify update .`**
- [ ] **Step 5: Review `git diff main...HEAD` and confirm no unrelated files are included**
- [ ] **Step 6: Commit any final fixes and leave the branch unmerged**

```bash
git add -A
git commit -m "test: verify member business directory"
```
