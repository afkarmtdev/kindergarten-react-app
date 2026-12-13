TRIGGER when: user mentions enquiries, inquiries, InquiriesPage, InquiryFormPage, the landing enquiry form's admin side, inquiry status, routes/inquiriesAdmin.ts, inquiriesApi, inquiriesStore, the inquiries table, or `/admin/inquiries`.

# inquiries — Enquiries list and entry page

An `inquiries` row is one family asking about a place. Most arrive through the public landing form (`routes/inquiries.ts`, rate limited); staff can also type one in. Read before touching the Enquiries list, its entry page or `routes/inquiriesAdmin.ts`. The landing form itself: `/landing`.

---

## Files

| Layer    | File                                                     | Role                                                                                         |
| -------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Backend  | `backend/src/routes/inquiries.ts`                        | Public `POST /api/public/inquiries` only                                                     |
| Backend  | `backend/src/routes/inquiriesAdmin.ts`                   | List, one, create, update, delete, `/:id/status`, `/bulk-status`, `/bulk-delete`             |
| Frontend | `frontend/src/pages/inquiries/`                          | `InquiriesPage` (DataTable), `useInquiryColumns`, `inquiryStatus.ts`, row actions, phone row |
| Frontend | `frontend/src/pages/inquiry-form/InquiryFormPage.tsx`    | Entry page for `/admin/inquiries/new` and `/admin/inquiries/:id/edit`                        |
| Frontend | `frontend/src/components/ui/data-table/StatusSelect.tsx` | The status chip that is also a native select (shared)                                        |
| Frontend | `frontend/src/store/inquiriesStore.ts`                   | page, search, status, date range, sort, order                                                |

---

## Data flow

**List.** `GET /inquiries?search&status&from&to&sort&order`, newest first. Sortable: `parent_name`, `child_name`, `child_age`, `phone`, `status`, `created_at`. Search covers parent, child and phone through `orIlike`. `from` and `to` are days on `created_at`.

**Status** is `new`, `contacted`, `enrolled`, `closed`. It changes in three places: the chip in the row (`PUT /:id/status`), the bulk bar (`POST /bulk-status`, chunks of 100) and the entry page. A single-row change and a bulk change share one mutation on the page.

**Entry page.** Parent contact, child (age 2 to 7, the range the public form offers), message and status. On edit the side panel has Call and WhatsApp buttons. `whatsappLink()` reads a number starting with 0 as Malaysian (prefixes 6).

**Delete** is a soft delete, alone or in bulk. There was no delete before the conversion.

---

## Gotchas

- `inquiries` has **no `created_by` column** (it was built for the public form). A record typed in by staff stores them in `modified_by`.
- The phone row is **not a link**: the status select sits inside it. Edit, Call and WhatsApp are in its row menu.
- The page size cap is 100 (it was 50), because export and "Select all N" fetch 100 rows a page.
- A status of `enrolled` is only a label. Nothing creates a student from an enquiry yet.

---

## Open issues

- "Convert to student" (the Enrol a child flow) is not built; it is waiting on a design decision from the user.

---

## Change log

- 2026-12-13: Converted to the data table: sort, CSV export, inline and bulk status, bulk delete. New entry page to add an enquiry taken by phone and to correct one; new single delete. Search now goes through `orIlike` (a comma in the search text broke the request before). Path ids validated.
