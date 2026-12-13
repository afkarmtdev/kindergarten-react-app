TRIGGER when: user mentions incidents, incident reports, IncidentsPage, IncidentFormPage, StudentIncidents, severity, parent notified, routes/incidents.ts, incidentsApi, incidentsStore, the incidents table, or `/admin/incidents`.

# incidents — Incident reports list and entry page

An `incidents` row is one report about one child: what happened, what staff did, whether the parent was told. Read before touching the Incidents list, its entry page, the incidents card on the student profile or `routes/incidents.ts`. The parent's view is `PortalIncidentsPage` (see `/parent-portal`).

---

## Files

| Layer    | File                                                                 | Role                                                                                         |
| -------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Backend  | `backend/src/routes/incidents.ts`                                    | List, by-student, one, create, update, delete, `/bulk-status`, `/bulk-delete`                |
| Frontend | `frontend/src/pages/incidents/`                                      | `IncidentsPage` (DataTable), `useIncidentColumns`, `incidentMeta.ts`, row actions, phone row |
| Frontend | `frontend/src/pages/incidents/constants.ts`                          | Old colour maps, still used by `PortalIncidentsPage` only                                    |
| Frontend | `frontend/src/pages/incident-form/IncidentFormPage.tsx`              | Entry page for `/admin/incidents/new` and `/admin/incidents/:id/edit`                        |
| Frontend | `frontend/src/pages/student-profile/components/StudentIncidents.tsx` | Last five reports on the profile; its buttons open the entry page                            |
| Frontend | `frontend/src/store/incidentsStore.ts`                               | page, search, type, severity, status, sort, order                                            |

---

## Data flow

**List.** `GET /incidents?search&type&severity&status&student_id&from_date&to_date&sort&order`. Default order: incident date then created, newest first. Sortable: `incident_date`, `incident_time`, `type`, `severity`, `status`, `location`, `created_at`. Search matches the description only. An empty `type`, `severity` or `status` means no filter. The student and class come from a join, so they are not sortable; the class is the student's current one.

**One student.** `/admin/incidents?student_id=<id>` (the "View all incidents" link on a profile) filters the list and shows a chip to clear it; the filter lives in the URL, not the store.

**Status** is `open` or `resolved`: the chip in the row is a `StatusSelect` (`PUT /:id` with only `status`), the bulk bar uses `POST /bulk-status`, and the entry page has it on edit.

**Entry page.** Four sections: student, when and where, what happened, parent and follow-up. `/new?student=<id>` arrives with the student chosen (read with `studentsApi.getById`). The profile passes `state.from`, so Back, Save and Delete return to the profile. "Save and add another" keeps the date, time and location for the next child in the same event. `recorded_by` is the creator's email, set by the API.

---

## Gotchas

- **`parent_notified_at` is never written.** The form only flips `parent_notified`.
- `photo_url` is a typed link, not an upload: there is no incidents bucket.
- `incident_time` comes back as `HH:MM:SS`; the API accepts `HH:MM` only, so the form slices it to five characters before sending.
- The phone row is not a link (the status select sits inside it); Edit and the profile link are in the row menu.
- The profile link in the row needs `students` view; the columns never link to the profile.
- An incidents-only role opening `/new?student=<id>` may be refused the student read; the form then shows the search picker with the id still set, so pick the student again.

---

## Open issues

- Search does not match the student's name.
- No date range filter on the page, though the API has `from_date` and `to_date`.

---

## Change log

- 2026-12-13: Converted to the data table and entry page: sort, status tabs, type and severity filters, inline and bulk status, CSV export with every field, bulk delete. Popup form removed; the profile card opens the entry page. The `?student_id=` link from the profile now filters the list (it was ignored before).
