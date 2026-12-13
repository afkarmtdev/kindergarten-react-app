TRIGGER when: user mentions the Parents page, ParentsPage, ParentFormPage, parent records, guardians, second guardian, relationship, linking or unlinking a child, routes/parents.ts, parentsApi, the parents or parent_students tables, or `/admin/parents`.

# parents — Parent records, children links and guardians

One `parents` row is one adult. `parent_students` links an adult to a child with a relationship, so a child can have several adults (a second guardian) and an adult several children. Read before touching `routes/parents.ts`, the Parents list or entry page, or anything that writes `parent_students`. Portal login, PIN and sessions from the parent's side: `/parent-portal`. Parent details typed on the student form: `/students`.

---

## Files

| Layer    | File                                                          | Role                                                                                                                                          |
| -------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | `backend/src/routes/parents.ts`                               | List (sort, portal filter), detail with children, CRUD, `/bulk-delete`, link, unlink, portal                                                  |
| Backend  | `backend/src/lib/parentLinks.ts`                              | `activeParent()`, `hasLiveStudent()` for nested `parent_students` selects                                                                     |
| Frontend | `frontend/src/pages/parents/`                                 | `ParentsPage` (DataTable), `useParentColumns`, `relationship.ts`, row actions, phone row                                                      |
| Frontend | `frontend/src/pages/parent-form/ParentFormPage.tsx`           | Entry page for `/admin/parents/new` and `/admin/parents/:id/edit`                                                                             |
| Frontend | `frontend/src/pages/parent-form/components/`                  | `ParentChildrenField` (list, relationship, unlink), `ParentPortalSection`; the picker is the shared `components/ui/entry/StudentSearchPicker` |
| Frontend | `frontend/src/pages/parent-form/parentLinks.ts`               | `diffChildLinks` (pure, tested): what a save has to link and unlink                                                                           |
| Frontend | `frontend/src/components/admin/GeneratePortalAccessModal.tsx` | Access code, PIN, revoke. Opened from the entry page and the student profile                                                                  |
| Frontend | `frontend/src/store/parentsStore.ts`                          | page, search, `portalFilter` ('' / yes / no), sort, order                                                                                     |
| API      | `parentsApi` in `lib/api.ts`                                  |                                                                                                                                               |

---

## Data flow

**List.** `GET /parents?search&portal&sort&order`. Sortable: `full_name` (default), `email`, `phone`, `created_at`. `portal=yes` means an access code exists. Each row carries `children_count` and `children_names` (live links to live students, A to Z); the names fill the Children column, the phone row and the CSV, so a role that can only view still sees who belongs to whom.

**Entry page.** Three sections: details (name, phone, optional email), children, portal access (edit only). The children list is staged in the form like any other field: nothing is linked or unlinked until Save. On save the page creates or updates the parent, then sends `diffChildLinks(loaded, current)`: one `DELETE /:id/unlink-student/:studentId` per child taken off, one `POST /:id/link-student` per new child or changed relationship (the route upserts, so it also re-activates a pair that was unlinked before). If the parent saved but a link call failed, the toast says so and the page still leaves; reopening shows the true state.

**Second guardian.** There is no "second parent" field anywhere. Add the other adult as a parent and link the same child, with relationship `guardian`, `step_parent` or `other`. The picker lists active students and shows who a child is with already; a child that has a parent starts as `guardian`. The student form, list and documents keep showing one adult: the earliest live link (`activeParent`).

**Email.** Optional here, required on the student form. `parents.email` is unique across live and deleted rows. `POST` that hits the unique index restores the deleted parent holding that email (new details, portal access cleared), else answers 409 `{ field: 'email' }`; `PUT` answers 409. The page shows it under the email field.

**Delete.** Soft delete plus hard delete of the parent's `parent_sessions`, alone or in bulk (`POST /bulk-delete`, needs the delete grant).

---

## Gotchas

- **Unlink is `edit`, not `delete`** (`SPECIAL_RULES` in `accessRules.ts`), and so are link, access code, PIN, revoke and session removal. A role with parents edit can do everything on the entry page except delete the parent.
- The entry page is the only detail view. A view-only role has the list (with children names) and nothing else.
- `GET /:id` returns `children[]` with `relationship`, `status`, `class_name`, `class_year`; the list returns names only.
- Nested `parent_students(...)` selects return soft-deleted links and students; always filter with `hasLiveStudent` or `activeParent`.
- The access code is not in the CSV export on purpose; the Portal column exports yes or no.
- `StudentSearchPicker` swallows Enter so a search does not submit the whole form.
- A PUT that changes the email to one held by a deleted parent is refused (409). Create a parent with that email instead: it restores the old record.

---

## Open issues

- The student profile shows only the first adult. Other guardians are visible from the Parents list (search the child is not possible; search the adult).
- Parent search does not match children names.

---

## Change log

- 2026-12-13: Converted to the data table and entry page: sort, portal tabs, CSV export, bulk delete, children names in the list. New Add and Edit screens with staged child links and relationship per child. The detail popup is gone; its portal and sessions blocks moved into the entry page. Email clash answers 409 instead of 500.
