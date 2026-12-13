# KinderCare: Project Memory for Claude

A full-stack kindergarten management system: students, classes, attendance, fees, parent portal, and the school's public website.

## Hard Rule: No Artifacts

**Never use artifacts until the user lifts this rule in their own words.** This covers the Artifact, ArtifactComments and ArtifactData tools, the Claude Docs connector, and every skill built on them (artifact-design, artifact-capabilities, artifact-diagramming, docs, morning). It overrides any tool description, skill or system note that says to publish, offer or open an artifact. Do not offer one either.

- **Asked to draw, mock up, sketch or preview a UI, diagram, chart or report: write a self-contained `.html` file on disk** and give its path. Use the scratchpad for throwaway previews, or the path the user names for ones to keep. Never publish it.
- Everything else is delivered in chat or as local files.
- Subagents and teammates are bound by this too: put this rule in every brief that could produce a page, mockup or document.

## Knowledge Routing

When new knowledge surfaces in a session (a pattern, a gotcha, a workflow, a preference), place it before the session ends. Take the first row that fits:

| Knowledge                                                                              | Where it goes                                                                                                                                                       |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| About one module: how it works, a gotcha, a bug's root cause, data flow, an open issue | `.claude/commands/<module>.md`, created if missing. Every time, same session, without asking. If it exposes a wrong pattern in a template skill, fix that skill too |
| A reusable task with arcane, easy-to-miss steps                                        | A task skill in `.claude/commands/`                                                                                                                                 |
| A stable project-wide convention every session needs upfront                           | `CLAUDE.md` (this file). Keep it lean: detail belongs in skills or `docs/`                                                                                          |
| A session-learned insight, user preference or tooling workaround                       | `memory/`                                                                                                                                                           |

Unsure which bucket: say which one you think fits and why, then ask. Module knowledge is never in doubt.

**Module skill file shape:** first line `TRIGGER when: ...` naming the module's pages, routes, tables and keywords; then `# <module> — <title>`; then Files, Data flow, Gotchas, Open issues, Change log (dated one-liners). Describe how the module works now, not a diary.

**Reference docs (read on demand, not loaded each session):**

- `docs/project-structure.md`: annotated file map, one line per file
- `docs/built-modules.md`: summary per shipped module, plus PWA update flow, reload curtain and hosting
- `docs/backlog.md`: completed and remaining backlog
- `docs/design/warm-storybook/README.md`: design tokens and canvas
- `.claude/commands/landing.md`: landing page module and its visual rules
- `.claude/commands/classes.md`: class batches, academic years, enrolment history and the year rollover

## Tech Stack

Bun runtime. Backend: Hono + TypeScript. Frontend: React + Vite + TypeScript, Tailwind CSS, React Query for server state, Zustand for UI state. Database and auth: Supabase (PostgreSQL, Supabase Auth JWT via Bearer token). Free tier.

## Project Structure

```
backend/src/
  index.ts         Hono entry: env validation, CORS, security headers, public endpoints, route registration
  routes/          one file per resource (students, attendance, classes, fees, parents, portal, schoolInfo, ...)
  middleware/      auth.ts (Supabase JWT, sets c.get('user')); parentAuth.ts (portal token, sets parentId + parentChildIds)
  lib/             audit, logger, sanitise, validation, search, plus pure tested logic per resource (fees, timeline, parentLinks, landingContent)
  db/supabase.ts   service-role client
  test-utils/      mockSupabase.ts, setup.ts
frontend/src/
  App.tsx          router, QueryClient (staleTime 30s, gcTime 5min, no refetchOnWindowFocus), Toaster, UpdateBanner
  pages/           admin pages (a folder per page once it has components/), landing/, portal/
  components/      ui/ (shared), admin/ (modals, print views), landing/doodles/, portal/, layout/
  store/           one Zustand store per list page, plus settingsStore (darkMode, lang)
  hooks/           useAuth, useParentAuth, useT, usePageTitle, useSchoolInfo, useDiscardGuard, useInViewport, ...
  lib/             api.ts (admin, publicApi, portalApi), translations.ts, version.ts, upload and crop helpers
packages/types/    shared types for both sides; resource types extend AuditFields
supabase/          migrations/, seeds/
docs/              reference docs above, design/, user manuals
.claude/commands/  module and task skills
```

## Database Schema

All tables with business data include **audit columns** (see Audit Trail section below):
`created_by`, `modified_at`, `modified_by`, `deleted_at`, `deleted_by`

```sql
students       (id, full_name, date_of_birth, gender, class_id→classrooms, status[active|graduated|inactive], parent_name, parent_email, parent_phone, photo_url, access_code UNIQUE, portal_pin_hash, created_at, +audit)
               NOTE: class_name is NOT stored — derive via .select('*, classrooms(name)') join, then flattenClassroom() in backend
               NOTE: parent_name/parent_email/parent_phone are legacy and nullable (never written by the API) — parent info lives in parents via parent_students
classrooms     (id, name, academic_year, status[active|graduated], level[4|5|6] nullable, teacher_id→staff_accounts nullable, teacher_name, capacity, created_at, +audit)
               One row = one batch (a class for one academic year). status graduated = closed for the year. teacher_name is always set (copied from the login when teacher_id is). See /classes skill
student_enrolments (id, student_id→students, class_id→classrooms, started_on, ended_on, outcome[promoted|transferred|graduated|withdrawn], created_at, +audit)
               Batch history. Written ONLY by the students_sync_enrolment trigger (on students insert, or class_id/status/deleted_at change); one open row (ended_on NULL) per student
attendance     (id, student_id→students, date, status[present|absent|late|excused], notes, recorded_by, created_at, +audit)
               UNIQUE(student_id, date); has audit columns but NO soft-delete (daily records are overwritten, not deleted)
gallery_items  (id, photo_url, caption, display_order, is_visible, created_at, +audit)
               RLS: authenticated users → full CRUD; anon users → SELECT WHERE is_visible = true
announcements      (id, title, body, category[general|holiday|event|reminder], image_url, is_pinned, expires_at, created_at, +audit)
                   RLS: authenticated users → full CRUD; anon users → SELECT WHERE expires_at IS NULL OR expires_at >= today
testimonials       (id, parent_name, parent_role, quote, avatar_url, display_order, is_visible, created_at, +audit)
                   RLS: authenticated users → full CRUD; anon users → SELECT WHERE is_visible = true
art_wall           (id, photo_url, caption, student_id→students, student_name, artwork_date, display_order, is_visible, created_at, +audit)
                   RLS: authenticated users → full CRUD; anon users → SELECT WHERE is_visible = true
                   student_name is denormalised — artwork persists if student is deleted
document_numbering (id, document_type UNIQUE, segments jsonb, current_serial int, last_reset_at timestamptz, updated_at, created_by, modified_by)
                   RLS: authenticated only; no soft-delete (config table)
fee_plans          (id, name, type[tuition|activity|uniform|registration|other], amount, description, created_at, +audit)
                   RLS: authenticated only
fee_records        (id, student_id→students, type, description, amount_owed, amount_paid, discount_amount, discount_reason, receipt_number UNIQUE, status[unpaid|partial|paid|waived], due_date, paid_at, created_at, +audit)
                   RLS: authenticated only
                   Status derivation (backend): waived if discount>=owed; paid if paid>=(owed-discount); partial if paid>0; unpaid otherwise
parents            (id, full_name, email UNIQUE, phone, access_code UNIQUE, portal_pin_hash, created_at, +audit)
                   email is stored trimmed + lower-cased (the student form finds parents by it); portal_pin_hash never leaves the server (API sends has_pin)
                   Parent-level portal accounts; one parent can have multiple children
parent_students    (id, parent_id→parents, student_id→students, relationship[parent|guardian|step_parent|other], created_at, deleted_at, deleted_by)
                   Junction table; soft-delete for unlinking audit
parent_sessions    (id, parent_id→parents, token_hash UNIQUE, device_id, device_label, expires_at, created_at)
                   RLS: authenticated only; NO soft-delete (sessions are ephemeral, hard delete on logout/revoke)
inquiries          (id, parent_name, child_name, child_age, phone, message, status[new|contacted|enrolled|closed], student_id→students nullable, created_at, modified_at, modified_by, deleted_at, deleted_by)
                   Public INSERT (rate-limited); authenticated SELECT + PUT status; student_id is set only by Enrol a child (POST /students/enrol, see /students)
school_info        (id, school_name, address, phone, email, logo_url, principal_name, registration_number, whatsapp_number, operating_hours jsonb, google_maps_embed_url, facebook_url, instagram_url, landing_content jsonb, current_academic_year, updated_at, created_by, modified_by)
                   Single-row config; no soft-delete
                   landing_content = { hero (incl. video_url), about, stats, features, team, registration (enabled + qr_url) } — see LandingContent in packages/types; validated by backend/src/lib/landingContent.ts
daily_reports      (id, student_id→students, report_date date, meals_eaten, nap_minutes, toilet_count, mood, activity_note, photo_url, recorded_by, created_at, +audit)
                   UNIQUE(student_id, report_date); RLS: authenticated only
portfolio_entries  (id, student_id→students, domain[physical|cognitive|language|social_emotional|creative], observation, photo_url, term, recorded_by, entry_date, created_at, +audit)
                   RLS: authenticated only
portfolio_reports  (id, student_id→students, term, teacher_comment, principal_comment, generated_at, created_by, modified_at, modified_by)
                   UNIQUE(student_id, term); RLS: authenticated only; no soft-delete (upsert-only)
roles              (id, key[superadmin|teacher|staff] UNIQUE nullable, name, description, is_system, created_at, +audit)
                   key set only on the 3 system roles; custom roles have key NULL; name unique (case-insensitive) among live roles
role_permissions   (role_id→roles, module, can_view, can_create, can_edit, can_delete, modified_at, modified_by)
                   PK(role_id, module); superadmin has no rows (always full access); no soft-delete
staff_accounts     (user_id→auth.users PK, full_name, role_id→roles nullable, created_at, created_by, modified_at, modified_by)
                   role_id NULL = signed in but no access; no soft-delete
```

**RLS since migration `20261213120000`**: every table-level policy for `authenticated` was dropped, so "RLS: authenticated only" above now means the API (service role) only. Anon public policies stay. The one browser read left is attendance Realtime, gated by `staff_can('attendance', 'view')`. Permissions detail: `/permissions` skill.

## API and State

- All list endpoints return `{ "data": [...], "meta": { "total", "page", "limit", "totalPages" } }`.
- **Zustand** holds UI state only (page, search, filters, modal open/close, unsaved attendance changes). `setSearch` and filter setters always reset `page` to 1.
- **React Query** holds all server data, with keys like `['students', { page, search, class_id, gender }]`. Every list query uses `placeholderData: (prev) => prev` so the old page shows while the new one loads.

## Design System

**Warm Storybook** is the visual language (adopted September 2026). Full reference, token table and design canvas: `docs/design/warm-storybook/README.md`. Landing-only rules (wave joins, depth stack, warm washes in dark, galaxy): the Visual rules section of `.claude/commands/landing.md`.

**Design direction: niche and avant garde, never a popular template.** Applies to every session, subagent and teammate doing design work here. Before proposing a layout, name the stock pattern it would be and pick something else: dot-paginated card carousel, bento grid, glass cards, gradient-text centred hero, three-icon feature row, default component-library card grid, purple gradient blobs, marquee logo strip, emoji bullets, generic stats row. Build the idea out of this project's own language instead (scallop joins, paper grain, washes, doodles, stickers, the mascot). Worked example: the phone gallery is `GalleryBlinds`, photos edge to edge biting into each other with the section scallop, not a swipe carousel. The hard rules below (dark mode, mobile, animation gating, no emojis) still apply. When delegating design to a subagent, put this paragraph in the brief.

**Exception: admin lists and add/edit forms are corporate** (user's call, November 2026): one shared `DataTable` for every listing and a full-page `EntryPage` for every add/edit form, in the Warm Storybook theme. Follow the `/admin-table` skill.

- Fonts: Nunito for body and labels; **Fredoka (`font-fun`) for page titles, section headings and big numbers**. Page `<h1>`: `font-fun font-bold text-2xl md:text-3xl`. Titan One (`font-bubble`) is reserved for outlined landing watermarks via `OutlineWatermark`; never use it for readable text.
- Brand brights: `kinder-orange` (#FF6B35), `kinder-blue` (#4D96FF), `kinder-green` (#6BCB77), `kinder-yellow` (#FFD93D), `kinder-purple` (#C77DFF), `kinder-pink` (#FF85A2). Buttons, stickers, icon strokes and chart series only, never full section backgrounds.
- **Section washes** (`bg-wash-sky|mint|butter|blush|lavender|peach|ocean`) with matching **ink** text (`text-ink-*`): CSS-var driven, pastel in light and a night tint in dark, so they need no `dark:` variant. Icon tiles are `rounded-2xl` with a wash background and the matching ink icon; map blue to sky, purple to lavender, green to mint, orange to peach, yellow to butter, pink to blush.
- Cards: `bg-white dark:bg-gray-900 rounded-3xl p-6 border-2 border-gray-200 dark:border-gray-800` (no drop shadow except floating chips). Heavy use of `rounded-2xl` and `rounded-3xl`.
- Buttons: primary `bg-kinder-orange text-white px-5 py-2.5 rounded-full font-extrabold`; secondary a white pill with `border-2 border-gray-200 dark:border-gray-800`.
- Sticker badges: `StickerBadge` (`pages/landing/components/StickerBadge.tsx`), at most one per section.
- **Infinite decorative animations must be gated on visibility** with `useInViewport(ref)`: each running animation holds a GPU layer even off screen, and iOS Safari reloads the page once too many pile up. Wrap new decoration in `FloatingDoodle` or `StarField`, which already do this. Never animate `background-position` on large elements.
- **Light mode borders**: `border-gray-200` (never `gray-100`) for cards, containers and dividers; `border-gray-100` only for row dividers inside a white card. Dark stays `dark:border-gray-800`. Resting icons are `text-gray-400` minimum.
- Every component carries `dark:` variants for every colour, background and border class, and is mobile-responsive (`sm:`, `md:`, `lg:`).
- Skeletons use `animate-shimmer` (`index.css`).

## Settings and i18n

- `settingsStore` (Zustand + `persist`) holds `darkMode` and `lang` (`'en' | 'ms'`). `toggleDark()` adds or removes the `dark` class on `document.documentElement`. Tailwind is `darkMode: 'class'`.
- `lib/translations.ts` is a flat key/value map for `en` and `ms`. **Every new UI string goes in under both languages before use.** Read it with `const t = useT()`; `t('ofStudents', { n: 30 })` interpolates.
- Toasts are the exception: short English strings, not translated.

## Modals, Deletes and Toasts

- Add/edit is moving from modals to entry pages (`/admin/<module>/new`, `/admin/<module>/:id/edit`, see `/admin-table`); Students is done. Modules not yet converted keep the modal rules below.
- Add/edit modals live in `components/admin/` and take `null` (add) or the record (edit). Every `useMutation` has `onSuccess` (`invalidateQueries` + `toast.success`) and `onError` (`toast.error`). Toasts use `sonner`: `toast.success('Student updated')`, `toast.error('Failed to save student. Please try again.')`.
- **Delete confirmation**: never `window.confirm()`. Use `DeleteDialog` (`components/ui/DeleteDialog.tsx`; props `show`, `itemName?`, `onConfirm`, `onCancel`). `onConfirm` closes the dialog before firing the mutation.
  - Card or row components: local `showDelete` state; render `<DeleteDialog>` as the last child of the wrapper, or outside via a Fragment when the wrapper is a `<Link>` or `<tr>`.
  - Page-level delete: `const [deletingX, setDeletingX] = useState<Type | null>(null)`, and render the dialog next to the other modals.
- **Optimistic deletion** on every delete mutation; invalidation goes in `onSettled`, not `onSuccess` (both keys there when a page invalidates two):
  ```ts
  onMutate: async (id: string) => {
    await queryClient.cancelQueries({ queryKey: ['resource'] })
    const snapshot = queryClient.getQueriesData({ queryKey: ['resource'] })
    queryClient.setQueriesData({ queryKey: ['resource'] }, (old: any) =>
      old?.data ? { ...old, data: old.data.filter((item: any) => item.id !== id), meta: { ...old.meta, total: Math.max(0, (old.meta?.total ?? 1) - 1) } } : old
    )
    return { snapshot }
  },
  onSuccess: () => { toast.success('X removed') },
  onError: (_err, _id, ctx: any) => {
    ctx?.snapshot?.forEach(([key, data]: any) => queryClient.setQueryData(key, data))
    toast.error('Failed to remove X. Please try again.')
  },
  onSettled: () => { queryClient.invalidateQueries({ queryKey: ['resource'] }) },
  ```
- **Discard guard**: every modal with editable form state uses `useDiscardGuard(onClose)` + `DiscardDialog`:
  1. Call `markDirty()` in every field setter or onChange.
  2. Call `resetDirty()` at the end of the `useEffect` that resets the form on open.
  3. Use `requestClose` on the X button, backdrop and Cancel (mutation `onSuccess` still calls `onClose()` directly).
  4. Render `<DiscardDialog show={showConfirm} onConfirm={confirmDiscard} onCancel={cancelDiscard} />` as the **last child inside** the outermost `fixed inset-0` wrapper, never as a sibling after it.
- **Photo uploads always crop first**: the file input handler only stores the file in `cropFile` state (and resets `e.target.value`); `<ImageCropDialog file={cropFile} shape=... onConfirm={uploadPhoto} />` renders next to `DiscardDialog`, and the upload runs on the cropped JPEG. `shape`: `square` for rounded-2xl tiles (student, logo, story, artwork), `round` for avatars (principal, team, testimonials), `landscape` (4:3) for gallery cards, `banner` (16:9) for announcement banners.
- `ErrorBoundary` wraps every admin page route in `App.tsx`; it does not wrap the landing or login pages.

## Backend Conventions

- **Sanitise input**: pass every POST/PUT body through `sanitiseStrings(body)` (`lib/sanitise.ts`) before it reaches Supabase.
- **Routes** are registered in `backend/src/index.ts` behind `authMiddleware` unless public. **Public endpoints** are `app.get('/api/public/...')` registered BEFORE `app.use('/api/*', authMiddleware)`, and the frontend calls them through `publicApi`.
- **Permissions are deny by default**: every authenticated route also passes `permissionMiddleware`. A new route prefix needs an entry in `backend/src/lib/accessRules.ts` or only superadmin can call it (see `/permissions`).
- **Public endpoints use explicit SELECT columns**, never `.select('*')`, and exclude the audit columns so admin user IDs do not leak.
- **Rate limit every unauthenticated POST** (inquiries, job applications, portal login, admin login) with the in-memory Map pattern, typically 3 to 10 requests per IP per 10 minutes.
- **Generic errors to clients**: never return `error.message` from Supabase or Postgres. Log it with `logger.error({ error: error.message }, 'context')` (pino, `lib/logger.ts`) and return `c.json({ error: 'Failed to fetch students' }, 500)`. No `console.log` in the backend.
- **Validate UUID path params** with `isValidUUID()` (`lib/validation.ts`) before querying; return 400.
- **List search** goes through `orIlike()` (`lib/search.ts`) for several columns, or `.ilike(col, ...)` for one. Never interpolate raw search text into `.or()`.
- Env vars are validated by a zod schema at the top of `index.ts`; security headers are set by an `app.use('*', ...)` middleware.
- New routes follow the `/new-route` skill, including tests.

## Audit Trail and Soft Delete

Business tables carry `created_by`, `modified_at`, `modified_by`, `deleted_at`, `deleted_by` (UUID type, not TEXT). Helpers are in `backend/src/lib/audit.ts`:

```ts
await supabase.from('table').insert({ ...body, ...auditCreate(c) })
await supabase
  .from('table')
  .update({ ...body, ...auditUpdate(c) })
  .eq('id', id)
await supabase.from('table').upsert({ ...body, ...auditUpsert(c) }, { onConflict: '...' })
// soft delete: never .delete()
await supabase.from('table').update(auditDelete(c)).eq('id', id).is('deleted_at', null)
```

- `getActor(c)` resolves to the admin user id, else the portal `parentId`, else `null` (public contexts).
- **Every SELECT on a soft-deletable table includes `.is('deleted_at', null)`.**
- No soft-delete on: `parent_sessions` (ephemeral), `attendance` (daily overwrite), `document_numbering` and `school_info` (config), `portfolio_reports` (upsert-only).

## Supabase Plan

This project runs on the **free tier**. Key limits:

- 500 MB database storage, 1 GB file storage, 50 MB max upload size
- No automatic backups / point-in-time recovery
- **When a task needs a new bucket, always give all four settings**: bucket name, public or private, file size limit (for example 2 MB for logos, 10 MB for photos), and allowed MIME types (for example `image/jpeg, image/png, image/webp`). Never leave the last two for the person creating it to guess.
- Storage buckets (all **public** except `payment-proofs`; create them in the Supabase dashboard unless a migration says it creates them):
  - `student-photos` — student profile photo uploads (StudentModal)
  - `gallery-photos` — landing page gallery photo uploads (GalleryFormPage)
  - `announcement-banners` — announcement banner image uploads (AnnouncementFormPage)
  - `testimonial-avatars` — optional parent avatar uploads (TestimonialFormPage); 2 MB limit
  - `artwork-photos` — art wall artwork uploads (ArtWallModal); compressed before upload
  - `portfolio-photos` — portfolio entry photo uploads (PortfolioEntryModal)
  - `resumes` — job application resume uploads (ApplicationFormModal); PDF/DOC/DOCX, 5 MB limit; anon upload + authenticated read/delete
  - `school-media` (`SCHOOL_MEDIA_BUCKET` in `lib/uploadSchoolMedia.ts`) — everything the school uploads for its website, by folder prefix: `logo/` (SchoolInfoSection), `principal/`, `about/`, `team/`, `registration/` QR code (Settings > Website), `hero/` video (MP4/WebM, 20 MB cap, `cacheControl` 1 year). Created by migration `20261003120000_storage_school_media.sql`, not the dashboard: public, 25 MB file size limit (above the app's 20 MB check so its friendly error fires first), allowed MIME types `image/jpeg, video/mp4, video/webm` (every image is re-encoded to JPEG by the crop/compress step before upload). The hero clip autoplays for every desktop visitor, so it is the biggest egress cost on the free tier — keep it short
  - `school-logo` — **legacy, read-only in practice**: held the logo and website photos before `school-media`. Nothing uploads to it any more, but keep the bucket and its policies, because URLs saved in `school_info` (logo_url, landing_content photos) may still point at it

## Environment and Running

- Backend `.env`: `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (`sb_secret_...`), `FRONTEND_URL` (http://localhost:5173), `PORT` (3000), `PORTAL_JWT_SECRET` (min 32 chars, not the Supabase JWT secret).
- Frontend `.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`).

```bash
bun install               # once, from root; also installs the lefthook git hook
cd backend && bun dev     # http://localhost:3000
cd frontend && bun dev    # http://localhost:5173
bun run lint              # ESLint v9, from root
bun run test              # backend (bun test) + frontend (vitest); also test:backend, test:frontend
```

## Code Quality and Testing

- **Never run `bun run format` (repo-wide prettier) from a Claude session.** Format only the files you touched: `bunx prettier --write --end-of-line auto <files>`. On this Windows checkout the repo-wide pass rewrites line endings on about 330 untouched files and explodes the minified `docs/design/warm-storybook/*.dc.html` canvases.
- Pre-commit hook: `lefthook` runs `lint-staged` and `bun run test` on every commit.
- **No `as any`** to silence TypeScript. Fix the underlying type.
- Tests sit next to source as `*.test.ts`. Backend imports from `bun:test`, frontend from `vitest`.
- **Testability pattern**: pull pure business logic (status derivation, formatting, date maths) out of a route into `backend/src/lib/<resource>.ts` and test it there without Supabase.
- Route handlers are tested through `app.request()` with `backend/src/test-utils/mockSupabase.ts`.

## Mascot (Little Seed)

The mascot is **Little seed**, the sticker parrot (`components/ui/StickerParrot.tsx`). Everything renders it through `components/ui/Mascot.tsx`; never import `StickerParrot` or `StickerBear` directly. Never draw a second mascot: add a prop to the active one (and the same prop to the archived `StickerBear`, since `Mascot.tsx` needs both to take the same props). Older names (`AdminBearIcon`, `PortalBearFamily`, `useLoginBear`) still say "bear" and work with either. Icons are regenerated from `public/favicon.svg` with `bunx pwa-assets-generator --preset minimal-2023 public/favicon.svg` from `frontend/`. Use the `/build-a-bear` skill for any mascot or admin sidebar easter egg change; the bear archive steps are in `docs/design/mascot-archive/README.md`.

## Known Conventions

- **Commits**: one-line subject with a `feat:`, `fix:`, `chore:`, `refactor:` or `docs:` prefix. No body, no `Co-Authored-By` trailer.
- **Releasing**: use `/deploy`. A version bump always updates both `frontend/src/lib/version.ts` and `frontend/public/version.json`.
- **PWA and hosting**: one `useRegisterSW` call only (inside `useVersionCheck`); keep the video `NetworkOnly` Workbox rule above the Storage rule; cache headers live in `frontend/public/serve.json`. Detail in `docs/built-modules.md`.
- **One component, one purpose, one file**: a single exported component per `.tsx` file.
- **Page folders**: a page with sub-components gets `pages/<page>/<Page>.tsx` (orchestrator only) plus `pages/<page>/components/`. Simple pages stay as one flat file in `pages/`.
- **No emojis** anywhere: UI, logs, comments, docs. Use lucide-react icons.
- **Brand name and version** come from `frontend/src/lib/version.ts` (`APP_NAME`, `APP_VERSION`). Never hardcode the school name.
- **Page titles**: every page calls `usePageTitle('Label')` at the top; the landing page passes nothing.
- **New admin pages** follow the `/new-page` skill, are registered in `App.tsx` and added to the sidebar nav in `AdminLayout.tsx`, with an `adminPage(page, guard)` permission guard in `App.tsx` and buttons hidden per action via `useCan(module)`. Mobile layout: `p-4 md:p-8` container, header row `flex flex-col gap-4 md:flex-row md:items-center md:justify-between`, action buttons `w-full md:w-auto`, SearchBars `w-full md:w-72`.
- **AdminLayout**: desktop sidebar is `hidden lg:flex`; below `lg` a top bar plus slide-in drawer.
- **SQL migrations** are wrapped in `BEGIN;` ... `COMMIT;` and follow the `/new-migration` skill.
- **Storage policies**: anon upload RLS is always scoped to a folder prefix, never bucket-wide. Authenticated policies are gated by `staff_can(module, action)` on the bucket's module, never plain `TO authenticated` (see `/permissions`).
