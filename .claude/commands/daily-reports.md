TRIGGER when: user mentions the admin daily reports page, the day sheet, DailyReportsPage, useDailyReportColumns, reportMeta, MoodPicker, MealsSelect, DayStepper, dailyReportsStore, dailyReportsApi, routes/dailyReports.ts, lib/dailyReports.ts, the daily_reports table, or `/admin/daily-reports`.

# daily-reports — The day sheet

A `daily_reports` row is one child's day: meals, nap, toilet, mood and a note, unique per child and date. Staff fill them on a day sheet (`/admin/daily-reports`); parents read them in the portal (`/parent-portal` skill covers that side). Read before touching the sheet, its store or `routes/dailyReports.ts`.

---

## Files

| Layer    | File                                                         | Role                                                                                                     |
| -------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Backend  | `backend/src/routes/dailyReports.ts`                         | `GET /` (the sheet), `POST /bulk-upsert`, `POST /bulk-delete`, `PUT /:studentId/:date`, `DELETE /:id`    |
| Backend  | `backend/src/lib/dailyReports.ts`                            | `mergeReport()`: completes a partial save from the live report (tested)                                  |
| Frontend | `frontend/src/pages/daily-reports/DailyReportsPage.tsx`      | DataTable day sheet: day stepper, class filter, Filled tabs, save bar, bulk Set mood / Set meals / Clear |
| Frontend | `frontend/src/pages/daily-reports/reportMeta.ts`             | `SheetRow`, moods, meals, `shownValue()`, `sheetState()` (tested)                                        |
| Frontend | `frontend/src/pages/daily-reports/useDailyReportColumns.tsx` | Columns whose cells are the controls                                                                     |
| Frontend | `frontend/src/pages/daily-reports/components/`               | `MoodPicker`, `MealsSelect`, `SheetNumberInput`, `DailyReportMobileRow`, `DailyReportRowActions`         |
| Frontend | `frontend/src/components/ui/data-table/SheetNoteInput.tsx`   | Shared one-line note box for day sheets (also Attendance)                                                |
| Frontend | `frontend/src/components/ui/data-table/DayStepper.tsx`       | Shared toolbar day picker (previous, date, next, Today)                                                  |
| Frontend | `frontend/src/store/dailyReportsStore.ts`                    | Day, class, tab, search, sort, page, and the unsaved edits by child                                      |

---

## Data flow

**Sheet.** `GET /daily-reports?date&class_id&filled&search&sort&order&page&limit` returns one page of **active** children (by name), each paired with their live report for the day or null. `filled=filled` keeps the children with a report that day, `filled=empty` the rest; the server reads that day's report ids first. Page size up to 100, default 50.

**Editing.** Every cell is a control. A change goes into `pendingChanges` (keyed by student id) and the row turns peach with an Unsaved chip; nothing is sent yet. `shownValue()` shows the edit over the saved value. Edits survive paging, search, tabs and sort; a new day or class drops them, so the page asks first (`DiscardDialog`). Closing the tab with edits asks the browser to confirm.

**Saving.** Save (header or the bar under the rows) sends every pending row in chunks of 100 to `POST /bulk-upsert` `{ date, reports: [{ student_id, ...changed fields }] }`. The server reads the live reports of those children for the day and completes each row with `mergeReport()` (a field left out keeps its value, null clears it), then upserts on `student_id,report_date` with `deleted_at` null. The single `PUT /:studentId/:date` goes through the same path.

**Bulk.** On ticked rows: Set mood and Set meals add a pending edit to each (they save with the rest); Clear report soft-deletes those children's reports for the day (`POST /bulk-delete` `{ date, student_ids }`) after a confirm. Each row also has Undo changes (drop its pending edit) and Clear report.

**Date.** The sheet opens on today's **local** date (`date-fns` `format`), and the stepper will not go past today.

---

## Gotchas

- An upsert writes every column it is given and nulls the rest (supabase-js `defaultToNull`). Never upsert a partial report: go through `saveReports()` in the route, which merges first.
- `UNIQUE(student_id, report_date)` covers soft-deleted rows too. A save on a day whose report was cleared updates that row, so the save sets `deleted_at` and `deleted_by` back to null and starts its fields from nothing.
- Read-only roles see the same sheet with every control disabled and a View only badge in place of Save.
- Graduated and inactive children are not on the sheet (they were before this change).
- The generic sheet strings (`sheetUnsaved`, `sheetSaveCount`, `sheetUndo`, `sheetChild` and the rest) are shared with Attendance: change them for both or add a new key.
- `photo_url` exists and the portal shows it, but nothing uploads one: there is no bucket for daily report photos yet.

---

## Open issues

- Photo upload: needs a bucket (name, public or private, size limit, MIME types) before it can be built.
- Leaving the page inside the app (a sidebar link) with unsaved edits does not ask; only closing the tab does. The router is not a data router, so `useBlocker` is not available.

---

## Change log

- 2026-12-13: `SheetNoteInput` moved to `components/ui/data-table/` (with `maxLength` and `title`) and the generic sheet strings renamed `report*` to `sheet*`, both to share with the Attendance register.
- 2026-12-13: Converted to the shared DataTable as a day sheet: Filled / Not filled tabs, search, day stepper on the local date, one bulk save, bulk Set mood / Set meals / Clear, phone cards, CSV export. Saves now complete partial rows from the live report and revive a cleared one; only active children are listed. Path ids and dates validated. `components/admin/MoodPicker.tsx` moved into the page folder and restyled on the washes.
