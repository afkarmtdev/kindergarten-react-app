TRIGGER when: user asks to convert an admin list page to the data table, add a column, sorting, bulk actions, CSV export, column show/hide or row density to an admin list, or to turn an add/edit modal into a full entry page; or mentions DataTable, EntryPage, FormSection, FormField, BulkBar, StatusTabs, FilterSelect, tablePrefsStore, sortFields, listOrderings, bulk-delete, bulk-status.

# admin-table — Corporate data table and entry page

Every admin listing uses one `DataTable`, and every add/edit form is a full page built on `EntryPage`. Students is the reference implementation (piloted 2026-11-15). Design: corporate density in the Warm Storybook theme (Fredoka titles, warm grounds, wash status chips, orange primary pill). The "niche and avant garde" rule does not apply to admin tables and entry forms; it still applies to the landing page and portal.

---

## Files

| File                                                                     | Role                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/ui/data-table/DataTable.tsx`                                 | Card frame: tabs slot, toolbar or bulk bar, table (md and up), stacked list (phones), footer. Owns selection, CSV export, bulk delete confirm                                                                                                                                                                                                                       |
| `components/ui/data-table/types.ts`                                      | `Column<T>` (`id`, `header`, `cell(row, { compact })`, `sortKey?`, `align?`, `hideable?`, `defaultHidden?`, `csv?`), `SortState`, `FilterOption`                                                                                                                                                                                                                    |
| `components/ui/data-table/*`                                             | `SortableHeader`, `ColumnsMenu`, `DensityToggle`, `TableFooter`, `BulkBar`, `BulkMenu`, `StatusTabs`, `FilterSelect`, `MobileSortSelect`, `TableCheckbox`, `CheckboxMark`, `TableSkeleton`, `StatusChip`, `AvatarCell`, `ClassLabel`, `VisibilityToggle`                                                                                                            |
| `components/ui/entry/*`                                                  | `EntryPage` (sticky header, sections, side panel, phone save bar, beforeunload; for a step-by-step form: `sections={[]}` hides On this page, `phoneSecondary` puts `secondaryAction` (Back) in place of Cancel on phones, `submitIcon` gives Next a trailing arrow), `FormSection`, `FormField`, `SegmentedControl`, `SectionNav`, `RecordCard`, `ImageUploadField` |
| `components/ui/PageHeader.tsx`                                           | List page title row: group breadcrumb, Fredoka h1, subtitle, actions                                                                                                                                                                                                                                                                                                |
| `components/ui/styles.ts`                                                | Class strings: `primaryButton`, `secondaryButton`, `toolButton`, `rowActionButton`, `rowDeleteButton`, `bulkButton`, `menuPanel`, `eyebrow`, `inputClass()`                                                                                                                                                                                                         |
| `store/tablePrefsStore.ts`                                               | Persisted (`kinder-table-prefs`): global `density`, per-table `hidden` columns and `limits` (rows per page)                                                                                                                                                                                                                                                         |
| `hooks/useOptimisticRemove.ts`                                           | Optimistic delete of 1..n ids across every cached list page (the CLAUDE.md pattern, generalised)                                                                                                                                                                                                                                                                    |
| `lib/fetchAllPages.ts`, `lib/chunk.ts`, `lib/csv.ts`, `lib/pageItems.ts` | Export and "select all N" fetch, 100-id bulk chunks, CSV with BOM, pager numbers                                                                                                                                                                                                                                                                                    |
| `lib/storageFiles.ts`                                                    | `storagePath(bucket, url)`, `removeStorageFile(bucket, url)`: delete a replaced or discarded upload                                                                                                                                                                                                                                                                 |
| `backend/src/lib/listQuery.ts`                                           | `sortFields([...])` zod fields, `listOrderings()` (adds the `id` tie-break), `bulkIdsSchema` (1..100 uuids)                                                                                                                                                                                                                                                         |

---

## Converting a module (in this order)

1. **Backend list sort**: spread `...sortFields(['col', ...])` into the route's query schema (only columns on the table itself), then replace the fixed `.order()` with `for (const [c, o] of listOrderings(sort, order, DEFAULTS)) query = query.order(c, o)`. Keep the route's old ordering as `DEFAULTS`.
2. **Backend bulk**: `POST /bulk-delete` (soft delete with `auditDelete`, `.in('id', ids).is('deleted_at', null).select('id')`, returns `{ updated }`) and, if the module has a status, `POST /bulk-status` (`bulkIdsSchema.extend({ status: z.enum([...]) })`). Body through `sanitiseStrings`. Generic 500 message. Tests: default ordering, whitelisted sort, rejected column, both bulk endpoints, 400 cases, 500. Add `SPECIAL_RULES` in `lib/accessRules.ts` so `/bulk-delete` needs delete and `/bulk-status` needs edit (a plain POST would map to create).
3. **api.ts**: add `sort?`, `order?` to the filters type; `bulkDelete(ids)`, `bulkStatus(ids, status)`.
4. **Store**: add `sort`, `order` (initial = backend default) and `setSort(sort, order)` that resets page to 1. Add a store test.
5. **Columns hook** `pages/<module>/use<Module>Columns.tsx`: one `Column` per field, `hideable: false` on the primary column, `sortKey` only where the backend allows it, `csv` on every column worth exporting (add `defaultHidden` columns for fields that only matter in the export, e.g. email).
6. **Phone row** `components/<Module>MobileRow.tsx` (a `Link` to the record, chip on the right, two muted lines) and **row actions** `components/<Module>RowActions.tsx` (`rowActionButton` links, `rowDeleteButton`).
7. **Page**: `PageHeader` + `DataTable`. Limit from `useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT)`, include `limit` and `sort/order` in the query key, `selectionKey={JSON.stringify(filters)}`, `fetchAll` via `fetchAllPages`, single and bulk delete through one `useOptimisticRemove`, single-row `DeleteDialog` at page level.
8. **Entry page** `pages/<module>-form/<Module>FormPage.tsx` for `/new` and `/:id/edit`: `useDiscardGuard(leave)` (its `isDirty` feeds `EntryPage`), fill the form once per id with a `loadedFor` ref, `FormSection` per group with `FormField` children, `RecordCard` + Delete button in `aside`, `DiscardDialog` and `DeleteDialog` after `EntryPage`. "Save and add another" only on `/new`.
9. **Routes** in `App.tsx` (lazy import, `adminPage(page, guard)` with `action: 'create'` on `/new` and `'edit'` on `/:id/edit`); hide header, row and bulk actions per `useCan(module)`; point every old "open modal" call at the routes (pass `state: { from }` when returning somewhere other than the list), then delete the modal and the card.
10. **Strings** in `translations.ts`, both `en` and `ms`. Reuse `table*` and `entry*` keys.
11. Update the module's skill file and this file's change log.

---

## Fitting a module that is not a plain list

`DataTable` takes optional props so a module never needs its own table:

| Prop                             | Use                                                                                       |
| -------------------------------- | ----------------------------------------------------------------------------------------- |
| `selectable`                     | Force tick boxes on or off (default: on when there is a bulk action or an export)         |
| `isRowSelectable(row)`           | Rows that cannot be ticked or bulk-acted on (a closed class, a paid fee)                  |
| `toolbarActions`                 | Extra toolbar buttons before Columns (month picker, Print, Reorder)                       |
| `showColumnsMenu`, `showDensity` | Hide those tools on a table too small to need them                                        |
| `mobileActions(row)`             | Actions at the right of a phone row, where `rowActions` are not shown. Pass a `RowMenu`   |
| `onRowClick(row)`                | Whole row opens the record; clicks on links, buttons and inputs in the row are left alone |
| `rowClassName(row)`              | Dim or tint a row (hidden item, closed record)                                            |
| `footer`                         | Totals or a note under the rows                                                           |
| `paginated={false}`              | A list that is not paged (one class, one day): no pager                                   |
| `limitOptions`                   | Rows-per-page choices for this table                                                      |

`Column` also takes `headerCell` (custom head content), `align: 'center'`, `wrap` (long text wraps) and `width` (Tailwind width classes). Put a thumbnail, an inline status select or a toggle in `cell`.

**Changing a status in the row: `StatusSelect`** (`data-table/StatusSelect.tsx`): a chip that is a native select, so it works by keyboard and on phones. Render it in the status column's `cell` and in the phone row; fall back to `StatusChip` when the role may not edit. A phone row that holds one cannot be a `Link` (move Edit into `mobileActions`). Chip colours live in `data-table/chipTones.ts`.

**More actions than fit as icons, or any action on phones: `RowMenu`** (`data-table/RowMenu.tsx`, items `{ icon, label, to | onClick, danger }`). Build the items once and render them in both `rowActions` (after one or two icon buttons) and `mobileActions` (everything, Edit included); `FeeRowActions` with its `variant` prop is the pattern. The panel is portalled to the body and fixed to the viewport, and closes on scroll or resize.

**Shown on the website or not: `VisibilityToggle`** (`data-table/VisibilityToggle.tsx`, props `visible`, `name`, `onToggle?`): a mint eye when shown, a grey crossed eye when hidden; without `onToggle` it is read-only. Pair it with a `/bulk-visibility` route (edit permission) and Shown/Hidden tabs; dim hidden rows with `rowClassName`. Testimonials is the pattern; Gallery and Art wall should reuse it.

**A photo on an entry page: `ImageUploadField`** (`entry/ImageUploadField.tsx`, props `bucket`, `shape`, `value`, `savedUrl`, `onChange`, `onUploadingChange`, label and help overrides, `removable` (false when the record cannot exist without its image), `invalid` (red empty frame; wrap the field in a `FormField` for the required star and the message)): crop first (`ImageCropDialog` with the shape), compress, upload, preview (wide shapes above the buttons, square and round beside them). It deletes an unsaved upload as soon as it is replaced or removed and never touches `savedUrl`; the form deletes the saved file with `removeStorageFile` only after a successful save, and an unsaved upload on Discard. Announcements (banner), Testimonials (round), Gallery (landscape, required) and Art wall (square, required) use it.

When a module needs something these do not cover, add a prop to `DataTable`; never fork the table.

---

## Gotchas

- **Joined columns cannot be server-sorted** (class name, parent name): leave `sortKey` off. Sorting the current page client-side would lie across pages.
- **DataTable must not get `overflow-hidden`**: the Columns and Change status menus drop out of it. The toolbar and bulk bar round their own top corners with `first:rounded-t-[22px]` when there are no tabs.
- **Selection is per page** until "Select all N" is pressed; then `getIds()` fetches every matching id (cap 5000 in `fetchAllPages`) and bulk calls go out in chunks of 100. Selection clears when `selectionKey` changes and drops ids that leave the page.
- **Row toggles use functional `setSelected`**: fast successive clicks otherwise lost ticks.
- **Status tab counts**: only the active tab shows a count (`meta.total`). Per-status counts would need an extra query per tab.
- **Leaving an entry page** asks via `DiscardDialog` for Back/Cancel and via `beforeunload` for tab close/reload. Sidebar links are not guarded: the app uses `BrowserRouter`, and `useBlocker` needs a data router.
- **A form field that is a list** (a parent's children, line items): keep it in form state and send the difference on save, so Cancel and the discard guard cover it. `pages/parent-form/parentLinks.ts` is the pattern.
- **A long chip beside the name on the phone row** cuts the name short. Put the chip on the second line (`ParentMobileRow`).
- **Export** writes every column with a `csv` accessor, visible or not, for all rows matching the filters (or only the ticked rows on the page).
- **Seeing it without a backend**: build a harness with the project's Vite CLI and a config in the scratchpad (`root` = frontend, `envDir` = scratchpad so `.env` is not loaded, `define` dummy Supabase vars, `resolve.dedupe` for react/router/query/sonner, IIFE output), mock `api.defaults.adapter`, and screenshot with headless Edge. Force the theme with `classList.toggle('dark', ...)` after `setState`, because the shared browser profile rehydrates the last theme. Take one screenshot per shell command with one reused `--user-data-dir`, and retry when no PNG appears: Edge often exits without writing one when run twice in a command, right after a build, or on a profile's first launch (seen 2026-12-13). The capture resizes the window, which closes a `RowMenu`; to picture an open menu, have the harness swallow `resize` and `scroll` in a capture listener, and trust `elementFromPoint` over the picture. Log the harness in by putting any `access_token` in `localStorage` and answering `/auth/me` and `/access/me` in the adapter, or `useCan` grants nothing and every action button is hidden.

---

## Change log

- 2026-12-13: Enrol a child (`pages/enrol/`) is the first step-by-step form on `EntryPage`: one `FormSection` per step, the step rail in `aside` on wide screens and a progress bar above the step below `xl`, Back as `secondaryAction`. New optional props `phoneSecondary` and `submitIcon`; an empty `sections` hides the On this page list.
- 2026-12-13: Attendance converted (a hand-built table with client-side tabs before) on the Daily reports sheet pattern. Patterns: a page-wide action that turns rows on other pages into pending edits (Mark the rest present reads every `unmarked` row, then adds pending marks), Print in `toolbarActions` over `fetchAll`, and a Realtime hook that needs the query key to start with `[module, date]`. `SheetNoteInput` is now shared in `data-table/`, and day sheets share the `sheet*` strings.
- 2026-12-13: Daily reports converted (a hand-built inline table before). Pattern: a sheet, where the cells are controls, edits stay pending per row (tinted, with an Unsaved chip and Undo) until one Save, bulk menus add pending edits, `footer` holds the save bar, and a new day or class asks before dropping edits. New shared `DayStepper` for one-day sheets.
- 2026-12-13: Job applications converted (a hand-built table with a details popup before). Patterns: a filter handed over in the address (`?posting_id=`) that the page moves into its store, private files shown through links signed in one call per page (`useResumeLinks`), and an edit-only entry page for records that arrive from the website.
- 2026-12-13: Careers (job postings) converted (a card grid with a modal before). Patterns: a row action that opens another module filtered to the row (Applications), a toolbar `FilterSelect` beside the status tabs, and a three-way mode in the entry page (pay: Hidden, Fixed, Range) that decides which fields show.
- 2026-12-13: Art wall converted (an admin cork board before; the board stays on the website and profile). Patterns: a column that links to another module (artist to the student profile) with a grey fallback for a copied name, a live preview of how the record looks on the website inside the entry page, and an artist sent only when changed so a copied name survives its student.
- 2026-12-13: Gallery converted (a card grid before). Pattern: an image as the record, with a thumbnail button that opens `PhotoLightbox` beside a caption link to the entry page (two targets, never nested). `ImageUploadField` gained `removable` and `invalid` for a required image.
- 2026-12-13: Testimonials converted (a card grid before). New shared parts: `VisibilityToggle` (Shown column, with `/bulk-visibility`), `ImageUploadField` (crop-first photo field, moved out of Announcements) and `lib/storageFiles.ts`. Default sort is the website order (display order, then newest).
- 2026-12-13: Announcements converted (a card grid before). Patterns: tabs on a derived state (Live/Expired from the end date), a toggle in a cell (Pinned) with a matching bulk menu (`/bulk-pin`), a 16:9 thumbnail in the primary column with a category tile as fallback, and crop-first image upload on an entry page that deletes the saved file only after a successful save.
- 2026-12-13: Incidents converted. Patterns: an entry page opened from another page with a preset (`/new?student=<id>` plus `state.from` to return there), a filter that lives in the URL (`?student_id=`), and export-only columns (`defaultHidden` with `csv`) for long text fields.
- 2026-12-13: Inquiries converted. New: `StatusSelect` for a status change in the row, with the same mutation serving the bulk menu. A module with no add/edit popup still gets an entry page when its rows have fields worth correcting.
- 2026-12-13: Fee plans converted (a card grid before): the smallest example of list plus entry page, with a row action that opens a dialog (Use plan).
- 2026-12-13: Fees converted. New: `RowMenu` and the `mobileActions` prop (row actions on phones), totals in `footer`, a month input in `filters`, rows that cannot be ticked because money is against them. `StudentSearchPicker` moved to `components/ui/entry` for any form that picks a student. `PageHeader` actions wrap on phones (give the primary button `basis-full md:basis-auto`).
- 2026-12-13: Parents converted: tabs on a derived state (portal access), children names from a nested select, entry page with a staged list of links.
- 2026-12-13: Classes converted (second reference: year filter, rows that cannot be selected, a module action in the row). DataTable gained the customisation props above. User's call: every admin module moves to the data table.
- 2026-11-15: Created with the Students pilot: shared DataTable, entry page shell, backend `listQuery` helpers.
