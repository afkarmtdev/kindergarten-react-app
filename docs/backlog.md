# Backlog (prioritised)

Moved out of CLAUDE.md.

## Completed

- [x] Real-time attendance updates — `hooks/useAttendanceRealtime.ts`
- [x] Parent portal — access code + PIN login, JWT sessions, 8 portal tabs (dashboard hub, attendance, fees, announcements, daily reports, portfolio, medical, incidents)
- [x] Parent-level accounts — one parent → multiple children, child switcher bottom sheet
- [x] Art Wall — cork board page, landing page section, student profile integration
- [x] Inquiries — public enrollment form + admin review page with status flow
- [x] Audit trail + soft delete — all business tables have audit columns
- [x] Finance documents — invoice, overdue notice, enrollment letter, collection sheet, monthly/annual reports, payment ledger
- [x] Student status (active/graduated/inactive) — filters, dashboard scoped to active
- [x] Class academic year + graduation — Graduate Class modal, class status filter
- [x] Student activity timeline — cursor-paginated feed from 7 data sources
- [x] Sidebar nav grouping + collapsible sidebar
- [x] Attendance class filter
- [x] Admin Parents page — full CRUD, parent detail modal, link/unlink children
- [x] Medical profiles — blood type, allergies, medications, vaccinations, emergency contacts, doctor info
- [x] Incident reports — admin CRUD + student profile tab + portal read-only view
- [x] Careers module — job postings (draft/published/closed), applications with resume upload, landing page section with detail modal
- [x] Dashboard performance — SQL aggregation via PostgreSQL RPC functions, ~30s → ~500ms at 500K scale
- [x] Attendance heatmap on student profile
- [x] Dashboard charts (recharts) — attendance trend + fee collection
- [x] Print-friendly attendance sheet
- [x] PWA / installable app
- [x] Global search (Cmd+K)

## Quick Wins

- [ ] School calendar — events, holidays, term dates; show on portal; simple CRUD + public endpoint
- [ ] Audit log viewer UI — data already in DB, just needs an admin page to browse/search/filter audit trail
- [ ] Waitlist management — add `waitlisted` to inquiry status flow (new → contacted → waitlisted → enrolled/closed)
- [ ] Graduation certificates — auto-generated PDF with school branding (similar to PortfolioReportPDF pattern)
- [ ] Award/achievement badges — "Star Reader", "Kind Friend" etc, visible on student profile + portal

## Medium Priority

- [ ] Newsletter/Posts module — full-page TipTap WYSIWYG editor (StarterKit), draft/published states, auto-slug from title, cover image + photo gallery strip, public `/posts` listing + `/posts/:slug` reader pages, DOMPurify or `sanitize-html` for HTML sanitization on save; separate from Announcements (short notices stay as-is)
- [ ] Simple Mode (home childcare profile) — a `business_type` field in `school_info` (`'kindergarten' | 'home_childcare'`); `useBusinessType()` hook reads it; toggleable in Settings. Changes: hides Classrooms module (sidebar + route), hides `class_name` on student form (defaults to single auto-created group), removes class filter on Attendance, landing page swaps content via per-mode translation key maps (hero copy, stats labels, feature cards, CTA text), sidebar nav filtered by `item.modes`. Backend unchanged — classrooms just go unused.
- [ ] Role-based access (superadmin vs teacher) — `AdminUser.role` type already defined, needs RBAC middleware + permission checks per route
- [ ] Email notifications to parents for absences (Supabase Edge Functions or Resend)
- [ ] Sentry crash logging — `@sentry/react` on frontend, Sentry Bun SDK on backend
- [ ] Staff management — employee records, roles, leave tracking, clock-in/out
- [ ] Milestone checklists — KSPK 2026 developmental milestones per student per term (extends portfolio)
- [ ] QR code check-in/out — parent scans at drop-off/pickup, logs exact time + who picked up
- [ ] Pickup authorization — registered list of who is allowed to pick up each child, photo ID, one-time guest passes
- [ ] In-app parent-teacher messaging — scoped per child, not a free-for-all
- [ ] Push notifications (PWA) — service worker exists, needs notification API + triggers (attendance, fees, announcements)
- [ ] Meal planning / menu management — weekly menu displayed on portal, ties into daily report meals
- [ ] Digital consent forms — field trip permission, photo usage, medical consent, e-signature
- [ ] Parent-teacher conference booking — time slot picker, auto-confirmed
- [ ] Progress dashboard — visual charts showing growth across KSPK domains over time
- [ ] Auto-absence alerts — if not marked present by 9:30am, parent gets notified
- [ ] Bulk WhatsApp broadcast — templates for fee reminders, event invites (WhatsApp Business API)
- [ ] Event RSVP — parents confirm attendance for school events through portal
- [ ] Online enrollment form — full application (beyond inquiry), document uploads, auto-creates student on approval
- [ ] Referral tracking — "referred by" field on inquiries, track which parents bring new families
- [ ] Full data export/backup — ZIP download of all school data (compliance, peace of mind)

## Growth & Health Tracking

- [ ] Growth chart — height/weight tracking over time with percentile curves
- [ ] Hydration tracker — glasses of water per day (ties into daily report)
- [ ] Diaper change log — for nursery/younger kids (time, type, notes)
- [ ] Sleep pattern analytics — visualize nap trends from daily reports data
- [ ] Allergy alert badges — prominent warning on student cards, attendance, daily reports

## Teacher Tools

- [ ] Lesson plan builder — weekly planner tied to KSPK domains, shareable between teachers
- [ ] Class rotation schedule — auto-generate timetables for shared spaces (playground, art room, music room)
- [ ] Substitute teacher quick-access — one-page summary per class (special needs, allergies, routines)
- [ ] Professional development log — training hours, certifications, expiry dates
- [ ] Voice notes for daily reports — teachers record audio instead of typing

## Communication & Community

- [ ] Parent satisfaction surveys — periodic anonymous surveys, results dashboard
- [ ] Suggestion box — anonymous parent submissions, admin review
- [ ] Class-specific updates — photo + text updates per class (like a private story)
- [ ] Lost and found board — photo + description, claimed/unclaimed status
- [ ] Carpool matching — parents in same area opt-in, system suggests matches

## Events & Activities

- [ ] Sports day module — event registration, scoring, leaderboards, printable certificates
- [ ] Concert/performance planner — role assignments, rehearsal schedule, seating chart
- [ ] Field trip planner — itinerary, cost breakdown, permission slip generation, headcount
- [ ] Year-end slideshow generator — auto-compile photos from gallery + art wall + daily reports per student
- [ ] Student of the week/month — spotlight card on portal dashboard + landing page

## Finance Extras

- [ ] Late fee auto-calculation — configurable grace period + daily/weekly penalty rate
- [ ] Payment plan installments — split fee into monthly instalments with auto-reminders
- [ ] Expense tracking — school-side expenditure (supplies, maintenance, utilities) for profit/loss view
- [ ] Scholarship/subsidy tracking — tag students with financial aid, offset against fees
- [ ] Petty cash log — small daily expenses with receipt photo upload

## Operations

- [ ] Visitor management — sign-in/out log with photo, purpose, who they're visiting
- [ ] Maintenance request tracker — teachers submit requests, admin assigns + tracks
- [ ] Supply request system — teachers request materials, admin approves + tracks budget
- [ ] Classroom/facility booking — shared spaces (hall, playground) time-slot calendar
- [ ] Vendor/supplier directory — contact list, order history, payment tracking

## Parent Portal Extras

- [ ] School supply checklist — per-class list, parents tick off what they've prepared
- [ ] Uniform ordering — size selection, quantity, integrated with fee system
- [ ] Homework/activity log — simple task list per child, parents mark complete
- [ ] Reading log — books read tracker with star ratings, builds a "library" per child
- [ ] Learning resources — curated links/PDFs/videos per KSPK domain for home activities

## Marketing & Retention

- [ ] Alumni tracking — graduated students, where they went, birthday greetings
- [ ] Google Reviews widget — pull and display on landing page
- [ ] Social media auto-post — publish announcements/gallery to Facebook/Instagram automatically
- [ ] School newsletter email — Resend/Mailchimp integration, template builder

## Malaysian-Specific

- [ ] JPNJ/JPN reporting — auto-generate enrollment reports for state education department
- [ ] KWAPM subsidy tracking — tag eligible students, track disbursement
- [ ] MyInvois integration — e-invoicing for schools hitting RM1M threshold (mandatory 2025)
- [ ] Hari Raya/CNY/Deepavali calendar templates — pre-built holiday announcements
- [ ] Dual-language report cards — auto-generate in both BM and EN

## AI-Powered (Future)

- [ ] Smart attendance — face recognition at gate camera
- [ ] Photo auto-tagging — detect which students are in a group photo
- [ ] Daily report auto-suggestions — AI drafts based on mood + activity patterns
- [ ] Developmental insight summaries — AI analyzes portfolio entries, flags areas needing attention
- [ ] Smart scheduling — auto-generate optimal class timetables based on constraints

## Big / Future

- [ ] Multi-tenant (SaaS) — add `schools` table + `school_id` FK on every resource table (row-level isolation); tenant resolved from subdomain or path (`schoolA.kindercare.app`); auth scoped per school; storage paths `bucket/{school_id}/...`; RLS rewritten to scope all queries by `school_id`. See Option A (data-driven) approach.
- [ ] Per-school landing page — current LandingPage is already data-driven; add `hero_title`, `hero_subtitle`, `cta_text`, `primary_color` to `school_info`/`school_branding`; scope public API calls by school slug. Phase 2: curated theme variants (`LandingTheme = 'default' | 'minimal' | 'modern'`) — each a different section layout using the same data.
- [ ] Plan-based feature gating — `plan` (`'free'|'basic'|'pro'`) + `plan_expires_at` columns on `schools` table. Backend: `PLAN_LIMITS` config (free: 20 students / 1 class / no exports; basic: unlimited / all core; pro: + custom landing + custom domain). Enforce at creation routes (count + reject), export routes (403), auth middleware (expiry check). Frontend: disabled buttons with upgrade tooltip, usage counter on dashboard ("18/20 students"), expiry banner at 7 days. Payment collection manual at first (bank transfer / ToyyibPay link, admin updates `plan_expires_at`); automate with ToyyibPay/Billplz webhooks at ~30+ schools.
