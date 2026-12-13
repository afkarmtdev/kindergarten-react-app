TRIGGER when: user mentions the Fees page, Fee plans, FeePlansPage, FeePlanFormPage, feePlansApi, the fee_plans table, `/admin/fee-plans`, FeesPage, FeeFormPage, fee records, recording a payment, receipts from the fee list, generate fees, fee status, discount, waived, payment proof, routes/fees.ts (fee records), feesApi, feesStore, the fee_records table, or `/admin/fees`.

# fees — Fee records, fee plans and their entry pages

One `fee_records` row is one charge to one student. Read before touching the Fees list, the fee entry page or the record endpoints in `routes/fees.ts`. Printable documents (invoice, receipt, statement, class sheet, monthly and annual reports): `/finance-docs`. Fee plans are covered at the end of Data flow.

---

## Files

| Layer    | File                                          | Role                                                                                                                  |
| -------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Backend  | `backend/src/routes/fees.ts`                  | `feePlans` app and the default `fees` app: list, CRUD, `/bulk-delete`, `/generate`, payment, reports                  |
| Backend  | `backend/src/lib/fees.ts`                     | `deriveStatus`, `monthRange` (pure, tested)                                                                           |
| Backend  | `backend/src/lib/enrolments.ts`               | The class a student was in on the fee's day (`withBatchOnDate` in the route)                                          |
| Frontend | `frontend/src/pages/fees/FeesPage.tsx`        | DataTable, status tabs, month and class filters, month totals, every fee modal                                        |
| Frontend | `frontend/src/pages/fees/useFeeColumns.tsx`   | Columns; takes `onViewProof` for the paperclip in the status cell                                                     |
| Frontend | `frontend/src/pages/fees/feeStatus.ts`        | Status and type labels and tones, `feeBalance`, `isFeeDue`, `isFeeOverdue` (tested)                                   |
| Frontend | `frontend/src/pages/fees/components/`         | `FeeRowActions` (table and menu variants), `FeeMobileRow`, `FeeProofDialog`, `FeeReportsMenu`, `ClassCollectionSheet` |
| Frontend | `frontend/src/pages/fee-form/FeeFormPage.tsx` | Entry page for `/admin/fees/new` and `/admin/fees/:id/edit`                                                           |
| Frontend | `frontend/src/components/admin/`              | `GenerateFeesModal`, `RecordPaymentModal`, `ReceiptView`, `FeeInvoice`, `EnrollmentLetterView`                        |
| Frontend | `frontend/src/store/feesStore.ts`             | page, search, status, month (`''` = every month), class, sort, order                                                  |

---

## Data flow

**List.** `GET /fees?search&status&month&class_id&sort&order`. Default order: due date then created, newest first. Sortable: `due_date`, `type`, `description`, `amount_owed`, `amount_paid`, `discount_amount`, `status`, `receipt_number`, `created_at`. Search and class resolve to student ids first, so student and class are not sortable. `month` filters on `due_date`; a record with no due date only shows under "All months". Each row's `students.class_name` is the class on the fee's day, not today's.

**Status is derived, never set.** `deriveStatus(owed, paid, discount)`: waived if discount >= owed, paid if paid >= owed - discount, partial if paid > 0, else unpaid. Create, edit and payment all recompute it, so there is no bulk status action.

**Entry page.** Student (search picker on new; fixed on edit), details (description, type, due date), amount (owed, discount, reason). "Save and add another" keeps everything but the student. Payments are not taken here: Record payment stays a dialog on the list because it issues a receipt number and can attach a proof.

**Row actions.** Pay and Edit are icons; documents, payment proof, statement and Delete are in a `RowMenu`. On phones everything is in the menu. Which documents show depends on the record: receipt once a receipt number exists, invoice while money is due, overdue notice when due and past the due date, enrolment letter for a paid registration fee.

**Delete.** Only an unpaid record can go: `DELETE /:id` answers 400 otherwise, `POST /bulk-delete` skips the rest (`.eq('status', 'unpaid')`), and the table does not let other rows be ticked when the role can delete.

**Month totals** under the rows come from `GET /fees/summary?month` and cover everything due that month, whatever the status, class or search filter says.

---

**Fee plans** (`/admin/fee-plans`, permission module `fees`). A `fee_plans` row is a ready-made fee: name, type, amount, description. `GET /fee-plans?search&type&sort&order` (sortable: `name`, `type`, `amount`, `created_at`; newest first by default), `GET /fee-plans/:id` for the edit page, `POST /fee-plans/bulk-delete`. Files: `pages/fee-plans/` (`FeePlansPage`, `useFeePlanColumns`, `FeePlanRowActions`, `FeePlanMobileRow`), `pages/fee-plan-form/FeePlanFormPage.tsx`, `store/feePlansStore.ts`. "Use plan" on a row opens `GenerateFeesModal` with the plan filled in. Deleting a plan does not touch fee records raised from it: generate copies the type, amount and name.

---

## Gotchas

- **Generate fees is still a dialog.** It is a three-step bulk action, not an add/edit form.
- Export is the table's own CSV (current filters, class on the fee's day). `GET /fees/export` still exists on the API but the page no longer calls it.
- Fee plans has no sidebar entry: it is reached from the Reports menu on this page.
- `amount_*` come back from Postgres as strings in some responses; wrap in `Number()` before maths (`feeBalance` does).
- The fee `:id` routes do not validate the UUID yet (a bad id is a 404 from the lookup, not a 400).
- A rows-cannot-be-ticked table has no "Select all N" (see `/admin-table`); bulk delete works a page at a time.

---

## Open issues

- The Fees list class filter still means the current class (see `/classes`, Open issues).
- No bulk "record payment".

---

## Change log

- 2026-12-13: Class sheet and monthly report group by the batch on the fee's due date (see `/classes`).
- 2026-12-13: Fee plans converted from a card grid to the data table and an entry page: sort, type filter, CSV export, bulk delete, `GET /fee-plans/:id`. Popup form removed.
- 2026-12-13: Converted to the data table and entry page: sort, status tabs, CSV export from the table, bulk delete of unpaid records, month totals, row menu on desktop and phones. Popup form removed; header buttons folded into a Reports menu.
