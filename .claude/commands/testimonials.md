TRIGGER when: user mentions testimonials, parent quotes, reviews from parents, TestimonialsPage, TestimonialFormPage, the testimonial-avatars bucket, routes/testimonials.ts, testimonialsApi, testimonialsStore, the testimonials table, the landing testimonials carousel data, or `/admin/testimonials`.

# testimonials — Testimonials list and entry page

A `testimonials` row is one parent quote for the website: the parent's name, an optional child or class line, the quote, an optional round photo, a display order and a shown/hidden switch. Staff manage them here; the landing page carousel reads the shown ones. Read before touching the Testimonials list, its entry page, `routes/testimonials.ts` or the public read of the table.

---

## Files

| Layer    | File                                                          | Role                                                                                                     |
| -------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Backend  | `backend/src/routes/testimonials.ts`                          | List, one, create, update (also the show/hide toggle), delete, `/bulk-delete`, `/bulk-visibility`        |
| Backend  | `backend/src/index.ts` (`/api/public/testimonials`)           | Landing page read: shown ones, display order then newest                                                 |
| Frontend | `frontend/src/pages/testimonials/`                            | `TestimonialsPage` (DataTable), `useTestimonialColumns`, `TestimonialMobileRow`, `TestimonialRowActions` |
| Frontend | `frontend/src/pages/testimonial-form/TestimonialFormPage.tsx` | Entry page for `/admin/testimonials/new` and `/admin/testimonials/:id/edit`                              |
| Frontend | `frontend/src/components/ui/entry/ImageUploadField.tsx`       | Shared crop-first photo field (round crop here), uploads to `testimonial-avatars`                        |
| Frontend | `frontend/src/components/ui/data-table/VisibilityToggle.tsx`  | Shared eye toggle in the Shown column                                                                    |
| Frontend | `frontend/src/lib/storageFiles.ts`                            | `storagePath(bucket, url)`, `removeStorageFile(bucket, url)`                                             |
| Frontend | `frontend/src/store/testimonialsStore.ts`                     | page, search, visibility (shown/hidden), sort, order                                                     |

---

## Data flow

**List.** `GET /testimonials?search&visibility&sort&order&page&limit` (limit up to 100 for export and select all). Search matches name, child or class, and quote through `orIlike`. `visibility=shown|hidden` filters on `is_visible`. Sortable: `parent_name`, `parent_role`, `display_order`, `is_visible`, `created_at`. Default order is the website's: display order ascending, newest next; sorting by `display_order` or `is_visible` keeps newest first inside each group (the route adds `created_at desc` before the `id` tie-break).

**Show or hide.** The Shown column is a `VisibilityToggle` (`PUT /:id` with only `is_visible`); the bulk bar has Show or hide (`POST /bulk-visibility`, edit permission); on phones Show/Hide is in the row menu. Hidden rows are dimmed in the table and carry a Hidden chip on phones.

**Entry page.** Three sections: who said it (name up to 200, child or class up to 200, round photo), quote (up to 2000), on the website (Shown/Hidden, display order 0 to 9999). Saving sends `parent_role: null` and `avatar_url: null` to clear them. "Save and add another" only on `/new`.

**Photo files.** Uploads go to the public `testimonial-avatars` bucket (storage policies: upload needs testimonials create or edit; delete needs edit or delete). An upload replaced or removed before saving is deleted at once; the photo the quote was saved with is deleted only after a save that replaces or removes it; Discard deletes an unsaved upload. Soft deleting a quote keeps its photo.

---

## Gotchas

- Saves, toggles and deletes invalidate `['testimonials-public']` so the landing carousel refreshes in the same browser.
- The landing section hides itself when no quote is shown; hiding the last one removes the band and moves the wave chain (see `/landing`).
- The router used to have its own `GET /testimonials/public`; nothing called it and it sat behind auth. Removed 2026-12-13. The website reads `/api/public/testimonials` in `index.ts`.
- Before 2026-12-13 the popup sent `undefined` to clear the role or the photo, which the partial update dropped, and it deleted the old photo as soon as a new one was uploaded, before saving. Both fixed; keep `null` and the delete-after-save order.
- Equal display numbers fall back to newest first in both the admin default and the public read.

---

## Open issues

- `/api/public/testimonials` selects `*` and returns `error.message`: it sends `created_by`, `modified_by` and `deleted_by` user IDs to anonymous visitors, against the public endpoint rule. Same fix as `/api/public/announcements`: explicit columns and a generic error.
- A photo uploaded on `/new` and left by closing the tab (not Back or Cancel) stays in storage.

---

## Change log

- 2026-12-13: Converted to the data table and entry page (a card grid and popup before): sort, Shown and Hidden tabs, inline and bulk show/hide, CSV export, bulk delete, limit up to 100. Stricter validation (lengths, photo URL, order 0 to 9999), search through `orIlike`, UUID check on every id route, dead `GET /public` removed. Clearing the role or photo now saves; the old photo is deleted only after a save.
