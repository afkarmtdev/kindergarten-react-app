TRIGGER when: user mentions students, Add Student, Enrol a child, EnrolPage, /admin/students/enrol, POST /students/enrol, StudentModal, StudentsPage, StudentCard, student profile, student timeline, bulk import of students, routes/students.ts, the students table, or parent details entered on a student form.

# students — Students Module

How students are created, edited, listed and linked to parents, and how the profile timeline pages. Read before touching `routes/students.ts`, `StudentModal`, the students table, the timeline, or anything that writes parent details from a student form.

---

## Files

| Layer    | File                                                  | Role                                                                                                                  |
| -------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Backend  | `backend/src/routes/students.ts`                      | CRUD, paginated list, `/count`, `/bulk`, `/:id/timeline`                                                              |
| Backend  | `backend/src/lib/parentLinks.ts`                      | `activeParent()`, `hasLiveStudent()` for nested `parent_students` selects                                             |
| Backend  | `backend/src/lib/timeline.ts`                         | Timeline cursor parse + merge-and-page (`pageTimeline`)                                                               |
| Backend  | `backend/src/routes/students.test.ts`                 | Route tests (mockSupabase; spy pattern for asserting writes)                                                          |
| Backend  | `backend/src/lib/enrol.ts`                            | Enrol a child: `enrolDenied()` grant check, `feeRowsFromPlans()` (tests in `enrol.test.ts`)                           |
| Backend  | `backend/src/routes/students.enrol.test.ts`           | Enrol a child route tests                                                                                             |
| Frontend | `frontend/src/pages/enrol/EnrolPage.tsx`              | Enrol a child, step by step (`/admin/students/enrol`, `?inquiry=<id>`)                                                |
| Frontend | `frontend/src/pages/enrol/enrolForm.ts`               | Steps, per-step checks, enquiry prefill, default fees, request body (tests next to it)                                |
| Frontend | `frontend/src/pages/enrol/components/`                | Step rail, one component per step, done screen, already-enrolled screen                                               |
| Frontend | `frontend/src/pages/students/StudentsPage.tsx`        | `DataTable` list: status tabs, search, class/gender filters, sort, bulk                                               |
| Frontend | `frontend/src/pages/students/useStudentColumns.tsx`   | Column definitions (cells, sort keys, CSV values)                                                                     |
| Frontend | `frontend/src/pages/students/components/`             | `StudentMobileRow` (phone layout), `StudentRowActions` (view/edit/delete)                                             |
| Frontend | `frontend/src/pages/students/studentStatus.ts`        | Status chip tone + label, shared by table and entry page                                                              |
| Frontend | `frontend/src/pages/student-form/StudentFormPage.tsx` | Entry page for `/admin/students/new` and `/admin/students/:id/edit`                                                   |
| Frontend | `frontend/src/components/admin/BulkImportModal.tsx`   | CSV import, client-side row validation, calls `studentsApi.bulkImport`                                                |
| Frontend | `frontend/src/pages/student-profile/`                 | Profile page; `PortalAccessCard` uses **parentsApi**, not studentsApi                                                 |
| Frontend | `frontend/src/store/studentsStore.ts`                 | page, search, filters, sort + order (modal fields are unused leftovers)                                               |
| API      | `studentsApi` in `frontend/src/lib/api.ts`            | getAll, getCount, getById, create, update, delete, bulkDelete, bulkStatus, bulkImport, getTimeline, enrol, findParent |

Routes: `GET /count`, `GET /` (`?sort=&order=`), `GET /:id/timeline`, `GET /:id/enrolments`, `GET /:id`, `GET /enrol/parent`, `POST /enrol`, `POST /bulk` (CSV import), `POST /bulk-delete`, `POST /bulk-status`, `POST /`, `PUT /:id`, `DELETE /:id` (soft delete).

Shared table and entry shells: see `/admin-table`.

---

## Data flow

**The student form takes one adult.** More guardians are added from the Parents entry page (see `/parents`).

**Parent details do not live on the student row.** The form still sends `parent_name`, `parent_email`, `parent_phone`, and the route splits them off.

**Which parent a student shows.** Every read selects `PARENT_JOIN` = `parent_students(created_at, deleted_at, parents(id, full_name, email, phone, deleted_at))`, and `flattenStudent()` picks one with `activeParent()`: the **earliest** live link whose parent is not deleted. Earliest-first keeps the list, the profile, the form and the fee documents on the same parent when a student has several. Result: `student.parent = { full_name, email, phone } | null`, plus `class_name = "<name> (<academic_year>)"`.

**`upsertParentLink(studentId, name, email, phone, { linkCreatedAt?, emaillessParentId? })`**: finds the parent by trimmed, lower-cased email (unique), updates name and phone, or creates one; then upserts `parent_students` on `(parent_id, student_id)` with `deleted_at: null` so an unlinked pair is re-activated. A **deleted** parent found by email is restored with `access_code` + `portal_pin_hash` cleared, so portal access has to be issued again. If nobody has the email and `emaillessParentId` is given, the email is filled in on that parent (guarded by `is email null`) instead of creating a new one. Returns `{ parentId }`.

**`POST /`**: inserts the student, then links the parent. The insert was read back before the link existed, so the response's `parent` is filled from the form.

**`PUT /:id` with all three parent fields**: runs **before** the student update so the read-back is already current.

1. Reads the student's links (`.is('deleted_at', null)`; 404 if missing), and the parent the form showed (`activeParent`).
2. Same email (any case) as that parent: only name/phone are updated.
3. The shown parent has **no email** (allowed on the Parents page) and nobody else has the entered one: the email is filled in on that parent; no new record, no unlink.
4. Different email: a different person. The new parent is linked with the **shown link's `created_at`** (so it keeps the earliest slot and the form shows it next time), and the shown parent is unlinked from **this student only** (`auditDelete`). The old parent keeps their record, other children and portal access.

**Bulk import** (`POST /bulk`, body `{ students: Row[] }`): validates each row (failures carry the CSV row number, `i + 2`), resolves `class_name` to an **active, non-deleted** classroom id, strips `class_name` and the parent fields, inserts all students in one call, then runs `upsertParentLink` per inserted row. Returns `{ imported, failed: [{ row, reason }] }`.

**List search** uses `.ilike('full_name', ...)`; multi-column searches elsewhere use `orIlike()` from `lib/search.ts`.

**Birthday filter** (`?birthday_today=true`) bypasses the table query and calls the `dashboard_birthdays_today` + `dashboard_birthday_count` RPCs instead.

**Class history.** Any change to a student's `class_id`, `status` or `deleted_at` is recorded in `student_enrolments` by a database trigger, never by this route (see `/classes`). `GET /:id/enrolments` reads it for `ClassHistoryCard` on the profile.

**Portal access** (access code, PIN, revoke) is per parent: `routes/parents.ts` + `parentsApi`. The student profile finds the parent with `parentsApi.getByStudent(id)` (returns `has_pin`, never the hash) and opens `GeneratePortalAccessModal` with that `parentId`.

### Enrol a child (`/admin/students/enrol`)

The guided way to take a new family in; New student stays for a quick add. On the Students header, Enrol a child is the primary button. It also starts from an enquiry: the Enrol row action on the Enquiries list, or Enrol this child on the enquiry entry page, open `?inquiry=<id>`.

- **Steps**: Child, Parent, Class, First fees, Review. Fees is left out for a role without fees create. Nothing is saved before Enrol on Review. Next checks only the current step (`stepErrors`); Enrol re-checks every step (`firstIncomplete`) and jumps to the first incomplete one.
- **From an enquiry**: child name, parent name and phone are prefilled once (`fromInquiry`); the enquiry age shows as a hint under the birth date. Only a role with enquiries edit uses the param (the server refuses the enquiry otherwise). An enquiry with `student_id` shows `EnrolAlready` instead of the steps.
- **Parent step**: the email is looked up on blur (`GET /enrol/parent?email=`, returns the live parent and their linked children). A match fills name and phone from the record; what is sent overwrites the record, as `upsertParentLink` always does.
- **Class step**: open batches of the current year and later, grouped by year, with seats taken over capacity. A full class warns, never blocks. "Fits the age" when the class level equals the age the child reaches in that year (`ageDuringYear`).
- **Fees step**: registration and tuition are ticked when the school has exactly one plan of that type (`defaultFeePicks`); due date today, editable per fee. Untick all to skip.
- **`POST /enrol`** (needs students create): checks first, so a refusal writes nothing: fees need fees create and an enquiry needs enquiries edit (`enrolDenied`, 403), the class must exist and be open (400), the enquiry must exist (404) and not have a student yet (409), every fee plan must exist (400). Then it inserts the student, links the parent with the chosen relationship, raises the fees as unpaid `fee_records`, and sets the enquiry to `enrolled` with `student_id`. Once the student is saved it is kept: a later step that fails is listed in `problems` and the done screen says what to finish by hand.
- **Done screen** (`EnrolDone`): fees raised, then Open profile, Take payment (sets the Fees search to the child), Parent portal access (the parent entry page), Back to enquiries, Enrol another child. The enrolment letter is not offered here: it needs a paid registration fee.

### Timeline (`GET /:id/timeline?limit&before`)

Seven sources (attendance, portfolio entries, art wall, paid fees, report cards, daily reports, incidents) are fetched in parallel, turned into `{ type, date, title, subtitle }` events, and paged by `pageTimeline()`.

- Order: newest day first; same-day events in source order, then each source's DB order with an `id` tie-break. The cursor depends on this order never changing between requests.
- Cursor `next_cursor = "<date>|<n>"`: continue from `<date>`, skipping its first `n` events (already shown). Sources are fetched `lte` the cursor day (timestamp columns: `lt` the next midnight) with `limit + 1 + n` rows. A plain `<date>` (old format) means strictly before it. `before` is validated by `TIMELINE_CURSOR_RE`.
- Art wall is fetched whole: `artwork_date` is optional and falls back to the upload day, which SQL cannot order or filter on. Fine while a student has a handful of artworks.

---

## Gotchas

- **Never write `parent_name` / `parent_email` / `parent_phone` to `students`.** Legacy columns, nullable since migration `20261003130000`. Before it they were `NOT NULL`, so Add Student failed with `null value in column "parent_name" ... violates not-null constraint`. That error means the migration has not been run.
- `students.access_code` and `students.portal_pin_hash` are also legacy and unused; portal login reads `parents`.
- `upsertParentLink` failures are swallowed: the student is still saved (201/200) and can exist with `parent: null`.
- **Any nested `parent_students(...)` select needs `created_at, deleted_at` on the link and `deleted_at` on `parents`, and must go through `activeParent()`.** Nested selects return soft-deleted rows; query filters only work on top-level rows.
- Migration `002_parents.sql` left Steps 5 to 7 commented out ("run later"); leftovers like that cause constraint errors. Check what 002 left undone before assuming the schema matches the code.
- A timeline cursor that ends on a date with `<`/`lt` loses the rest of that day's events. Keep the `date|n` format and the fixed same-day order.
- Untyped supabase-js infers nested selects as arrays even for many-to-one joins (`parents(...)`); go through `Record<string, unknown>` and cast to the real single-object shape.
- Error responses are generic (`Failed to create student`, `Student not found`); the real Postgres message is in the backend log.
- **Sortable columns are whitelisted** in `paginationSchema` (`full_name`, `date_of_birth`, `gender`, `status`, `created_at`). Class and parent come from joined tables, so their headers are not sortable; any other `?sort=` value is a 400.
- `POST /bulk` is the CSV import; bulk delete and bulk status are `/bulk-delete` and `/bulk-status` (max 100 ids each; the page chunks larger selections).
- The entry page fills the form **once per student id** (`loadedFor` ref), so a background refetch of `['student', id]` never wipes what the admin is typing. Profile Edit navigates there with `state.from`, and saving returns to that path.
- **`/enrol` routes sit before `/bulk` and the `/:id` routes**, and their access rules (`GET /students/enrol/parent`, `POST /students/enrol`, both students create) sit before the `/students` prefix rule. The SPA route `students/enrol` is registered before `students/:id` for the same reason.
- The class dropdown lists active classes only; an edited student in a graduated class gets that class added as an extra option so the field is not blank.

---

## Open issues

- `StudentPhotoField` deletes the old photo from storage as soon as a new one is uploaded, before Save. Discarding the form then leaves the student pointing at a deleted file (broken photo). `AnnouncementBannerField` (announcement-form) shows the fix: only delete an unsaved upload at once, and the saved file after a successful save. Found 2026-12-13.

---

## Change log

- 2026-10-03: Add Student failed on the `parent_name` NOT NULL constraint; fixed by migration `20261003130000` (columns kept, now nullable).
- 2026-10-03: Removed unused student-level portal routes and their `studentsApi` methods; portal access is per parent.
- 2026-10-03: All error responses made generic + logged (see `/new-route` Step 4).
- 2026-10-03: Unlinked/deleted parents hidden everywhere (`activeParent`); relinking works; a deleted parent entered again is restored without old portal access; bulk import row numbers fixed.
- 2026-10-03: Changing the parent email on the form replaces the shown parent instead of adding a second one; earliest-link rule; POST/PUT responses show the saved parent; PUT returns 404 for a missing student.
- 2026-10-03: `:id` params validated with `isValidUUID()` (400 `Invalid ID`); tests use UUID path ids (`SID`, `MISSING_ID`). An emailless shown parent gets the entered email instead of being replaced.
- 2026-10-03: Timeline no longer drops events at page boundaries (`date|n` cursor, `lib/timeline.ts`); undated artworks placed on their upload day; incidents and report cards have id tie-breaks.
- 2026-12-13: Class batch history: `GET /:id/enrolments` and `ClassHistoryCard`; rows come from the `students_sync_enrolment` trigger.
- 2026-12-13: Enrol a child: `pages/enrol/`, `GET /enrol/parent`, `POST /enrol`, `lib/enrol.ts`; `upsertParentLink` takes a `relationship`. Students header: Enrol a child is primary, New student secondary.
- 2026-11-15: Pilot of the corporate admin table and entry page: StudentsPage is a `DataTable` (sort, column show/hide, density, CSV export, bulk delete/status); StudentModal and StudentCard removed in favour of `StudentFormPage` routes.
