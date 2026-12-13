TRIGGER when: user mentions the attendance page, the register, marking attendance, AttendancePage, useAttendanceColumns, attendanceMeta, StatusMarker, AttendancePrintView, attendanceStore, attendanceApi, useAttendanceRealtime, routes/attendance.ts, lib/attendance.ts, the attendance table, or `/admin/attendance`.

# attendance — The register

An `attendance` row is one child's mark for one day: present, absent, late or excused, with an optional note, unique per child and date. Staff mark it on the register (`/admin/attendance`). The dashboard cards, the student profile (history and heatmap), the timeline and the parent portal read it. Read before touching the register, its store or `routes/attendance.ts`.

---

## Files

| Layer    | File                                                       | Role                                                                                                             |
| -------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Backend  | `backend/src/routes/attendance.ts`                         | `GET /sheet` (the register), `GET /date/:date`, `GET /student/:id`, `POST /`, `POST /bulk`, `/stats/*`           |
| Backend  | `backend/src/lib/attendance.ts`                            | `withNotes()`: fills a note left out of a save from the live row (tested)                                        |
| Frontend | `frontend/src/pages/attendance/AttendancePage.tsx`         | DataTable register: day stepper, class filter, status tabs, Mark the rest present, save bar, Print               |
| Frontend | `frontend/src/pages/attendance/attendanceMeta.ts`          | `SheetRow`, `STATUSES` (icon, label, wash), `shownStatus()`, `shownNote()`, `sheetState()`, `toMarks()` (tested) |
| Frontend | `frontend/src/pages/attendance/useAttendanceColumns.tsx`   | Columns; the status and note cells are controls                                                                  |
| Frontend | `frontend/src/pages/attendance/components/`                | `StatusMarker`, `AttendanceMobileRow`, `AttendanceRowActions`, `AttendancePrintView`                             |
| Frontend | `frontend/src/components/ui/data-table/SheetNoteInput.tsx` | Shared one-line note box for day sheets (also Daily reports)                                                     |
| Frontend | `frontend/src/store/attendanceStore.ts`                    | Day, class, status tab, search, sort, page, and the unsaved marks by child                                       |
| Frontend | `frontend/src/hooks/useAttendanceRealtime.ts`              | Supabase Realtime on the day; invalidates `['attendance', date]`                                                 |

---

## Data flow

**Register.** `GET /attendance/sheet?date&class_id&status&search&sort&order&page&limit` returns one page of **active** children (by name), each paired with their mark for the day or null. `status` is a saved status, or `unmarked` for children with no mark; the server reads that day's marked ids first. Page size up to 100, default 50.

**Marking.** Tapping a status puts `{ status }` in `pendingChanges` (keyed by student id); the row turns peach with an Unsaved chip. The note box opens once the row has a status, and typing puts `{ status, notes }`. A new status keeps a note already typed. Marks survive paging, search, tabs and sort; a new day or class drops them, so the page asks first. Closing the tab with marks asks the browser to confirm. There is no unmark: a mark can only change to another status.

**Saving.** Save (header or the bar under the rows) turns the pending marks into `toMarks()` and sends them in chunks of 100 to `POST /attendance/bulk`, an array of `{ student_id, date, status, notes? }`. A note nobody touched is left out, and the server fills it from the live row (`withNotes()`), so a status change never wipes a note; `''` clears it. `recorded_by` is the signed-in staff member's email (the client no longer sends it), and the upsert sets `deleted_at` back to null. Saved marks leave `pendingChanges` and every query whose key starts with `attendance` refetches (register, dashboard, history, heatmap).

**Mark the rest present.** Reads every `unmarked` child for the current class and search across all pages, skips children with an unsaved mark, and adds `present` for the rest as pending marks. Nothing saves until Save.

**Bulk.** On ticked rows: Mark as adds that status to each as a pending mark. No delete: attendance has no soft delete in the app.

**Print and export.** Print loads every row for the current filters (class, tab, search) and opens `AttendancePrintView` with the saved marks, filled or blank. Export writes the saved values through the table's CSV (class and recorded-by columns included even when hidden).

**Date.** The register opens on today's **local** date and the stepper will not go past today.

---

## Gotchas

- An upsert writes every column it is given and a batch with mixed keys nulls the missing ones. Never upsert marks directly: go through `saveMarks()` in the route, which fills the notes first.
- `recorded_by` is `text not null`; the route falls back to `'staff'` when the session has no email.
- The status tabs filter on **saved** marks. A pending mark does not move its row to another tab until it is saved.
- The Realtime hook invalidates `['attendance', date]`, so the register's key must start with `['attendance', selectedDate, ...]`.
- Read-only roles see the same register with every control disabled and a View only badge in place of Save and Mark the rest present.
- `GET /date/:date` (dashboard) and `GET /student/:id` (profile) now reject a malformed date or id with 400; `/student/:id` caps `limit` at 100.

---

## Open issues

- Leaving the page inside the app (a sidebar link) with unsaved marks does not ask; only closing the tab does (no data router, so no `useBlocker`).
- Teachers see every class, not only their own (out of scope for now).

---

## Change log

- 2026-12-13: Converted to the shared DataTable as a register: server status tabs with Not marked, search, day stepper on the local date, one bulk save, Mark the rest present across pages, bulk Mark as, phone cards with status tiles, CSV export and Print over the filtered day. `POST /bulk` is validated (1 to 100 marks, each child once a day, notes up to 500), keeps a note left out, and stamps `recorded_by` from the session. New `GET /attendance/sheet`; date and UUID checks on the other routes. `AttendanceRow` and `constants.ts` removed; statuses restyled on the washes.
