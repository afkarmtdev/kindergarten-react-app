TRIGGER when: user mentions classes, class batches, academic year, current year, age level, class teacher, ClassesPage, ClassModal, GraduateClassModal, Start new year, year rollover, promote students, ClassRolloverPage, class history, enrolment history, routes/classes.ts, the classrooms or student_enrolments tables, or rollover_academic_year.

# classes — Class batches, academic years and enrolment history

A `classrooms` row is one **batch**: a class for one academic year. Rose (2026) and Rose (2027) are two rows. Read before touching `routes/classes.ts`, the class form, the year rollover, or anything that changes `students.class_id` or `students.status`.

---

## Files

| Layer    | File                                                                 | Role                                                                                     |
| -------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| DB       | `supabase/migrations/20261213140000_class_batches_enrolments.sql`    | `level`, `teacher_id`, `current_academic_year`, `student_enrolments`, trigger, rollover  |
| Backend  | `backend/src/routes/classes.ts`                                      | CRUD, `/count`, `/years`, `/teachers`, `/copy-year`, `/rollover`, `/:id/graduate`        |
| Backend  | `backend/src/lib/classBatches.ts`                                    | `rolloverPlanError`, `resolveYears` (pure, tested)                                       |
| Backend  | `backend/src/routes/students.ts`                                     | `GET /:id/enrolments`                                                                    |
| Frontend | `frontend/src/pages/classes/`                                        | `ClassesPage` (DataTable), `useClassColumns`, `classStatus`, row actions, phone row      |
| Frontend | `frontend/src/pages/class-form/ClassFormPage.tsx`                    | Entry page for `/admin/classes/new` and `/admin/classes/:id/edit`                        |
| Backend  | `backend/src/lib/enrolments.ts`                                      | `batchOn`, `batchLabel`, `loadEnrolmentSpans`: the batch a student was in on a given day |
| Frontend | `frontend/src/components/admin/GraduateClassModal.tsx`               | "Close class": close one batch mid-year (graduate some, move the rest to one class)      |
| Frontend | `frontend/src/pages/class-rollover/`                                 | `/admin/classes/new-year`: `ClassRolloverPage`, `rollover.ts` (pure, tested), components |
| Frontend | `frontend/src/pages/student-profile/components/ClassHistoryCard.tsx` | Batch history on the student profile                                                     |
| Frontend | `frontend/src/store/classesStore.ts`                                 | page, search, `statusFilter`, `yearFilter` (null = follow the current year)              |
| API      | `classesApi`, `studentsApi.getEnrolments` in `lib/api.ts`            |                                                                                          |

---

## Data flow

**Current year.** `school_info.current_academic_year`. `GET /classes/years` returns `{ current, years }` through `resolveYears`: the saved year, else the newest year with an active batch, else the calendar year. The Classes page follows `current` until a year is picked; picking the current year sets status to active, any other year lists every status (a past year's batches are all closed).

**Teacher.** `teacher_id` points at `staff_accounts.user_id`; `teacher_name` is what every screen and document prints. When a login is picked the API copies its `full_name` into `teacher_name` (`withTeacherName`). A teacher with no login is a typed `teacher_name` with `teacher_id` null. `GET /classes/teachers` lists logins that have a name and a live role.

**Age level.** `level` is 4, 5, 6 or null. Only used to suggest where a batch moves in a new year.

**Enrolment history.** `student_enrolments` has one row per stay in a batch. The API never writes it: the `students_sync_enrolment` trigger does, on insert and on any change to `class_id`, `status` or `deleted_at`. A student is "placed" when active, not deleted, with a class. Leaving that state closes the open row; entering it, or changing class while in it, opens one. Outcome on close: `graduated` (status graduated), `withdrawn` (inactive, deleted or class cleared), `promoted` (new batch is in a later year), `transferred` (same or earlier year). So the form, CSV import, bulk status, graduate and rollover all record history without calling anything.

**Start new year** (`/admin/classes/new-year`, needs classes edit; step 1 needs create):

1. `POST /classes/copy-year { to_year, classes[] }` creates next year's batches in one insert. It refuses a name that already exists in that year (409 with `names`). The page lists this year's batches that have no namesake next year; it can be run months early so early intake has a batch to join.
2. `POST /classes/rollover { to_year, plans[] }`. Each plan is `{ class_id, to, exceptions? }`; `to` is `graduate` or a new-year batch id; an exception sends one student to `graduate`, `leave` (status inactive) or another new-year batch. The route checks the plan shape (`rolloverPlanError`) and calls the `rollover_academic_year` database function, which validates every class, moves or graduates the students, closes the listed batches (status `graduated`) and sets `current_academic_year`, all in one transaction.
3. The page suggests destinations with `suggestDestinations`: level 6 graduates, level N goes to a new-year batch of level N + 1 (several batches of one level are spread in name order), no level means the admin chooses.

**Class on a dated document.** `withBatchOnDate` in `routes/fees.ts` replaces `students.class_name` with `batchLabel(batchOn(spans, day))`, where day is the fee's `due_date` (else the day it was created). `batchOn` picks the latest stay that had started by that day; a day before any history gets the first stay; a student with no history keeps the current class. A statement uses 31 December of its year (today for the running year). The class sheet and the monthly report group the same way: `feeInBatch` decides whether a fee belongs to a batch, `inBatchDuring` whether a student was in it during the month (a stay that ended on the first day of the month does not count).

## **Delete.** Only open batches can be deleted (row action, bulk, entry page). A closed batch is history. `POST /classes/bulk-delete` needs the delete grant.

## Gotchas

- **Never write `student_enrolments` from the API.** Change the student and the trigger records it. A second writer would break the one-open-row unique index (`student_enrolments_one_open`) and fail the student save.
- **Class status `graduated` means "closed for the year"**, not that its students left the school. Students promoted out of it stay active.
- **Two years are active at once** between step 1 and step 2: this year's batches and next year's empty ones. Class pickers that list every active class show both, labelled with the year.
- `rollover_academic_year` raises `rollover: ...` when a class was closed, removed or is in the wrong year; the route turns that into 409 and nothing is changed. Any other error is a generic 500.
- The rollover is `SECURITY INVOKER` and granted to `service_role` only. Do not make it `SECURITY DEFINER`: RLS (no policies) is what stops a browser login calling it through PostgREST.
- `teacher_name` is NOT NULL in the database. A class create or copy with neither a login nor a typed name is refused with 400.
- A login with no `full_name` is left out of the teacher picker; name it on the Permissions page.
- Both `/classes/years` and `/classes/teachers` must stay registered before `/:id` in the route file.
- `mockSupabase` returns one response per table, so route tests cannot give `/years` or `/copy-year` different results for two queries on the same table. Logic that needs that is tested in `lib/classBatches.test.ts`, and the SQL was tested with pglite (see `/new-migration` Step 6).
- Rollover exceptions are capped at 200 per class and the page loads 100 students per class.

---

## Open issues

- A teacher's login is linked to a batch but grants no narrower access: a teacher still sees every class (left as is by the user's call, 2026-12-13).
- The class sheet picker lists open batches only, so a closed batch's sheet (last year's Rose) cannot be opened from the page.
- The Fees list class filter still means the current class (it resolves to the students placed in that class today).

---

## Change log

- 2026-12-13: Phone list gets a row menu (Edit, Close class and Delete for open classes; Edit only for closed ones); the phone row stays a link to the entry page, without the chevron.
- 2026-12-13: The fee class sheet and the monthly collection report group by the batch on the fee's due date (`feeInBatch`, `inBatchDuring`; spans now carry `class_id` and `ended_on`). The annual report has no class grouping, so it needed no change.
- 2026-12-13: Classes converted to the data table and entry page (sort, CSV export, bulk delete of open classes); popup form removed. "Graduate class" relabelled "Close class" (mid-year only). Fee records, receipts, statements and the fee CSV name the batch on the fee's date (`lib/enrolments.ts`). Current year editable in Settings. Student form lists this year's and later batches, grouped by year.
- 2026-12-13: Batches made real: age level, teacher linked to a staff login, current academic year, enrolment history by trigger, Start new year screen with an atomic rollover.
