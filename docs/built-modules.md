# Built Modules

Moved out of CLAUDE.md. One summary per shipped module. Modules with a skill file in `.claude/commands/` keep their detail there.

## Permissions

Roles (Superadmin, Teacher, Staff, plus custom) with View/Create/Edit/Delete per module, enforced by the API (deny by default) and mirrored in the UI. Superadmin-only Permissions page lists logins, assigns roles and invites staff by a copyable sign-in link; the superadmin-only Roles page (`/admin/roles`) lists the roles and opens the grant grid. Detail: `.claude/commands/permissions.md`.

- Backend: `middleware/permission.ts`, `lib/accessRules.ts`, `routes/permissions.ts`, `routes/access.ts`
- Frontend: `pages/permissions/`, `pages/roles/`, `pages/role-form/`, `pages/staff-form/`, `pages/SetPasswordPage.tsx`, `hooks/useAccess.ts`
- DB: `roles`, `role_permissions`, `staff_accounts` (see Database Schema)

## Document Numbering

Admins configure receipt number format via a segment builder UI (`pages/settings/components/DocumentNumberingSection.tsx`). Segment types: `constant` (free text prefix/suffix), `year` (4-char auto), `month` (2-char auto), `serial` (zero-padded, reset_by: no_reset/monthly/yearly). Live preview updates as segments change.

- Backend: `backend/src/routes/documentNumbering.ts` — `GET/PUT /api/document-numbering/:type` + exported `generateNextNumber(type: string): Promise<string>` (handles auto-reset + atomic serial increment)
- Frontend: `pages/settings/components/DocumentNumberingSection.tsx`
- DB: `document_numbering` (see Database Schema)

## Fee Collection

Front-office fee collection — records payments, generates receipts, tracks balances. Not a full accounting system.

- Backend: `backend/src/routes/fees.ts` — CRUD for `fee_plans` + `fee_records`; `PUT /payment` (records payment + assigns receipt via `generateNextNumber`); `POST /generate` (bulk from plan); `GET /export` (CSV); `GET /summary` (dashboard card); `GET /statement/:studentId` (annual printable)
- Frontend: `pages/fees/FeesPage.tsx` (shared DataTable, 20/page) + `pages/fee-form/FeeFormPage.tsx` (add/edit entry page) + `pages/fee-plans/FeePlansPage.tsx` (shared DataTable) + `pages/fee-plan-form/FeePlanFormPage.tsx` + `FeeStatementPage.tsx` (printable)
- Modals: `GenerateFeesModal` (3-step: plan → target → confirm), `RecordPaymentModal` (balance + amount input), `ReceiptView` (window.print())
- Dashboard: Fee summary card on DashboardPage via `GET /api/fees/summary?month=YYYY-MM` (total owed/paid/outstanding, overdue count)
- DB: `fee_plans` + `fee_records` (see Database Schema); status derived in backend: waived→paid→partial→unpaid

## Testimonials

Admin-managed parent testimonials shown on the landing page carousel.

- Backend: `backend/src/routes/testimonials.ts`: list with sort and visibility filter, CRUD, `/bulk-delete`, `/bulk-visibility`
- Public endpoint: registered as `GET /api/public/testimonials` in `index.ts` before `authMiddleware` (shown only, display order then newest)
- Frontend: `pages/testimonials/TestimonialsPage.tsx` (shared DataTable, Shown/Hidden tabs, inline and bulk show/hide) + `pages/testimonial-form/TestimonialFormPage.tsx` (add/edit entry page, optional round photo to the `testimonial-avatars` bucket). Detail in `/testimonials`
- Landing page: `LandingPage.tsx` fetches `['testimonials-public']` via `testimonialsApi.getPublic()`; section hidden entirely when DB returns 0 visible testimonials
- DB: `testimonials` table — `parent_name`, `parent_role?`, `quote`, `avatar_url?`, `display_order`, `is_visible`; anon RLS on `is_visible = true`

## Art Wall

Photos of student artwork, pinned on the website cork board. Full implementation details in `/art-wall` skill.

- Backend: `backend/src/routes/artWall.ts`: list with sort and visibility filter, `/by-student/:studentId`, CRUD (the API copies the artist name from the student), `/bulk-delete`, `/bulk-visibility`; public endpoint in `index.ts`
- Frontend: `pages/art-wall/ArtWallPage.tsx` (shared DataTable) + `pages/art-wall-form/ArtWallFormPage.tsx` (entry page with artist picker and a cork preview of the tilt) + `ArtworkCard` (polaroid with pushpin, shared with the website)
- Student profile: `StudentArtwork.tsx`: mini cork board on `/admin/students/:id`, with Add artwork
- Landing page: "Our Little Artists" section with masonry layout
- DB: `art_wall` table — `student_name` denormalised (artwork persists if student deleted)
- Storage: `artwork-photos` bucket (public)

## Parent Portal

Parent-facing portal with separate auth. Parents log in with Access Code + 6-digit PIN; one parent account can link to multiple children.

- Auth: `parentAuth.ts` (login/logout) + `parentAuth.ts` middleware (validates JWT, sets `parentId` + `parentChildIds`)
- Data routes: `portal.ts` — read-only access to attendance, fees, announcements, daily reports, portfolio; filtered by parent's linked children
- Parent management: `parents.ts` — CRUD + link/unlink students, access code generation, PIN setting
- Frontend: `/portal/*` routes with `PortalLayout` (child switcher, tab nav), `PortalProtectedRoute`
- Portal tabs: Dashboard, Attendance, Fees, Announcements, Daily Reports, Portfolio
- Admin UI: `GeneratePortalAccessModal` on student profile

## Inquiries

Public enrollment enquiry form on the landing page + admin ticket system.

- Backend: `inquiries.ts` (public POST, rate-limited 5/IP/10min) + `inquiriesAdmin.ts` (authenticated list with sort and status/date filters, create, update, delete, bulk status and bulk delete, PUT /:id/status)
- Frontend: `InquiryForm.tsx` (landing page) + `pages/inquiries/InquiriesPage.tsx` (shared DataTable, status tabs, date range, inline and bulk status, export, bulk delete) + `pages/inquiry-form/InquiryFormPage.tsx` (add/edit)
- Status flow: `new` → `contacted` → `enrolled` / `closed`
- WhatsApp deep link on each row for quick parent follow-up
- DB: `inquiries` table has `status TEXT DEFAULT 'new'` with CHECK constraint; `student_id` links the student it became
- Enrol this child (row action and entry page) opens Enrol a child prefilled; once enrolled the row links to the student

## Enrol a child

Step-by-step intake at `/admin/students/enrol`: child, parent (found by email and reused), class (open batches this year and next, seats, age fit), first fees (from fee plans), review. One `POST /api/students/enrol` saves the student, links the parent, raises the fees and marks the enquiry enrolled; fees need fees create and the enquiry needs enquiries edit. A step that fails after the student is saved is reported on the done screen. Detail: `/students`.

## Careers

Job postings listed on the website's careers band, and the applications sent through it. Full details in the `/careers` skill.

- Backend: `careers.ts` (public: published postings, application POST) + `careersAdmin.ts` (postings and applications: lists with sort and filters, one, edit, bulk status and bulk delete)
- Frontend: `pages/careers/CareersPage.tsx` (shared DataTable, status tabs, type filter, inline and bulk status, export, bulk delete) + `pages/careers-form/JobPostingFormPage.tsx` (entry page with a pay mode: Hidden, Fixed or Range) + `pages/job-applications/JobApplicationsPage.tsx` (shared DataTable, posting filter, resume links) + `pages/job-application-form/JobApplicationFormPage.tsx` (edit only)
- Resumes: private `resumes` bucket, signed links for a page of rows in one call
- Only `published` postings reach the website, in display order then newest first
- DB: `job_postings`, `job_applications` (migration `20260319200000_careers.sql`)

## Attendance

One mark a child a day (present, absent, late, excused, optional note).

Full details in the `/attendance` skill.

- Backend: `attendance.ts` — the register (`GET /sheet`: active children with their mark, status tabs incl. not marked, search), validated bulk save that keeps a note left out and stamps `recorded_by` from the session, by-date and by-student reads, stats RPCs; pure logic in `lib/attendance.ts`
- Frontend: `pages/attendance/AttendancePage.tsx` — shared DataTable register, day stepper on the local date, one Save for every pending mark, Mark the rest present across pages, bulk Mark as, phone cards, CSV export and Print; Realtime refetches when another teacher saves

## Daily Reports

Per-student daily activity tracking (meals, nap, toilet, mood, notes).

Full details in the `/daily-reports` skill.

- Backend: `dailyReports.ts` — the day sheet (active children with their report, filled tabs, search), bulk upsert that merges with the live report, bulk clear, single PUT and DELETE
- Frontend: `pages/daily-reports/DailyReportsPage.tsx` — shared DataTable whose cells are the controls, day stepper on the local date, one Save for every pending row, bulk Set mood / Set meals / Clear, phone cards

## Portfolio

Student learning portfolio with KSPK domain observations and termly report cards.

- Backend: `portfolioEntries.ts` (CRUD) + `portfolioReports.ts` (upsert comments)
- Frontend: `PortfolioReportPage.tsx` (editable report card, auto-saves on blur) + `PortfolioReportPDF.tsx` (@react-pdf/renderer download)
- Student profile: portfolio tab with domain-grouped entries + "View Report Card" button

## Student Timeline

Unified chronological activity feed on the student profile page. Aggregates events from 6 data sources into one paginated stream.

- Backend: `GET /students/:id/timeline` — parallel `Promise.all` across attendance, portfolio entries, art wall, fee records, portfolio reports, daily reports, incidents. Cursor `before=<date>|<n>` (continue from that day, skipping the n events of it already shown; a plain date still means strictly before). Each query hits the `student_id` index and returns at most `limit + 1 + n` rows, except art wall, which is fetched whole (optional `artwork_date` falls back to the upload day, which SQL cannot order on). Merge and paging live in `lib/timeline.ts`.
- Frontend: `StudentTimeline.tsx` — `useInfiniteQuery` with "Load more" button. Events grouped by month, color-coded cards with left border per type. Attendance streaks collapsed ("Present for 5 days" instead of 5 separate entries). Icon tooltips translated via `useT()`.
- Types: `TimelineEvent { type, date, title, subtitle? }` in `packages/types`
- Event types: `attendance` (green), `portfolio` (purple), `artwork` (pink), `fee_payment` (orange), `report_card` (blue), `daily_report` (yellow)

## Finance Documents

Printable finance documents — invoices, overdue notices, enrollment letters, collection sheets, monthly/annual reports, payment ledger. Full implementation details in `/finance-docs` skill.

## Build updates (PWA), reload curtain and hosting

- **Build updates (PWA)**: `vite-plugin-pwa` runs in `prompt` mode with `clientsClaim: true`. `useVersionCheck` (mounted once via `UpdateBanner` in `App.tsx`, so every page including the landing page gets it) wraps `useRegisterSW` — a waiting service worker OR a `version.json` mismatch shows the banner; the button sends SKIP_WAITING and reloads on `controlling`. Checks run hourly, on `visibilitychange`, and on `pageshow` (iOS Safari restores tabs from bfcache without a navigation). `navigateFallbackAllowlist` limits the precached offline shell to `/admin` and `/portal`; public routes always fetch `index.html` from the network. Supabase Storage is runtime-cached CacheFirst, except `.mp4`/`.webm` which are `NetworkOnly` (video streams with Range requests; a cached full copy breaks Safari playback) — keep that rule above the Storage rule, since Workbox takes the first match. Do not add `registerSW.js` or a second `useRegisterSW` call — each registration adds page-lifetime listeners. **Reload curtain**: on the landing page and every `/admin` route (`isCurtainPath`; the portal is excluded), the Reload tap drops `ReloadCurtain` (phase `enter`, holds indefinitely because the wait is 0.5 to 12 s), writes `kc-curtain` to sessionStorage and defers `applyUpdate()` by `CURTAIN_ENTER_MIN_MS` so the drop is seen even when no worker is waiting and the reload would be instant; `ReloadCurtainHandoff` in `App.tsx` finds the flag on the new build's first render and plays phase `exit` so the hard reload's white flash is covered. To preview the exit half without a deploy, run `sessionStorage.setItem('kc-curtain','1'); location.reload()` in the console on `/` or any admin page.
- **Hosting — Railway + `serve`**: the frontend service runs `npx serve frontend/dist -s` from the repo root (Railway custom start command), so Railpack's Caddy is NOT used. Cache headers live in `frontend/public/serve.json` — Vite copies `public/` into `dist/`, which is where `serve` reads its config. Rules are applied in order and later matches override earlier ones: `**` is `no-cache`, icons/images 1h, `assets/**` immutable. `-s` keeps the SPA fallback to `index.html`.
