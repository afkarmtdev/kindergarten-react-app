TRIGGER when: user mentions the Gallery page, gallery photos, website photos, GalleryPage, GalleryFormPage, GalleryThumb, the gallery-photos bucket, routes/gallery.ts, galleryApi, galleryStore, the gallery_items table, or `/admin/gallery`.

# gallery — Gallery list and entry page

A `gallery_items` row is one photo for the website: the photo (required, cropped 4:3), an optional caption, a display order and a shown/hidden switch. Staff manage them here; the landing page reads the shown ones. Read before touching the Gallery list, its entry page, `routes/gallery.ts` or the public read of the table.

---

## Files

| Layer    | File                                                      | Role                                                                                                                   |
| -------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Backend  | `backend/src/routes/gallery.ts`                           | List, one, create, update (also the show/hide toggle), delete, `/bulk-delete`, `/bulk-visibility`                      |
| Backend  | `backend/src/index.ts` (`/api/public/gallery`)            | Landing page read: shown ones, display order                                                                           |
| Frontend | `frontend/src/pages/gallery/`                             | `GalleryPage` (DataTable + lightbox), `useGalleryColumns`, `components/` (thumb, caption cell, phone row, row actions) |
| Frontend | `frontend/src/pages/gallery-form/GalleryFormPage.tsx`     | Entry page for `/admin/gallery/new` and `/admin/gallery/:id/edit`                                                      |
| Frontend | `frontend/src/components/ui/entry/ImageUploadField.tsx`   | Shared crop-first photo field (`shape="landscape"`, `removable={false}`, `invalid`)                                    |
| Frontend | `frontend/src/pages/landing/components/PhotoLightbox.tsx` | Full-size viewer, shared with the landing page                                                                         |
| Frontend | `frontend/src/store/galleryStore.ts`                      | page, search, visibility (shown/hidden), sort, order                                                                   |

---

## Data flow

**Where the website uses the order.** The desktop strip shows every shown photo; phones show the first 6 (`GalleryBlinds`, `MAX_SLATS`); with no school video the first shown photo also fills the hero (`HeroMedia`). The entry page's help text says so.

**List.** `GET /gallery?search&visibility&sort&order&page&limit` (limit up to 100 for export and select all). Search matches the caption (`.ilike`). Sortable: `caption`, `display_order`, `is_visible`, `created_at`. Default order is the website's: display order ascending, newest next; sorting by `display_order` or `is_visible` keeps newest first inside each group.

**Preview.** The thumbnail (`GalleryThumb`, 4:3) is a button that opens `PhotoLightbox`; its arrows step through the rows on the current page. The caption beside it is a separate link to the entry page, so on phones the thumbnail and the caption are two targets, never one inside the other. A photo that no longer loads shows a lavender tile with nothing to open.

**Show or hide.** The Shown column is a `VisibilityToggle` (`PUT /:id` with only `is_visible`); the bulk bar has Show or hide (`POST /bulk-visibility`, edit permission); on phones Show/Hide is in the row menu. Hidden rows are dimmed.

**Entry page.** Three sections: photo (required; no Remove, only Change), caption (up to 300, `null` clears it), on the website (Shown/Hidden, display order 0 to 9999). "Save and add another" only on `/new`.

**Photo files.** Uploads go to the public `gallery-photos` bucket (storage policies: upload needs gallery create or edit; delete needs edit or delete). An upload replaced before saving is deleted at once; the photo the record was saved with is deleted only after a save that replaces it; Discard deletes an unsaved upload. Soft deleting a record keeps its photo.

---

## Gotchas

- Saves, toggles and deletes invalidate `['gallery-public']`. The entry page's own query key is `['gallery-item', id]`, outside the `['gallery']` prefix, so the optimistic list removal never touches it.
- The API refuses `photo_url: null` and anything that is not a URL; a record cannot lose its photo.
- Before 2026-12-13 the popup deleted the old photo as soon as a new one was uploaded, before saving: closing without saving left the record pointing at a deleted file. Keep the delete-after-save order.
- `PhotoLightbox` portals to `document.body`. Rendered in place inside the page root (`space-y-5`), the spacing margin lands on its `fixed inset-0` overlay and leaves an undimmed strip along the top of the screen. Any fixed overlay rendered as a later child of a `space-y-*` parent has the same problem.

---

## Open issues

- `/api/public/gallery` selects `*` and returns `error.message`: it sends `created_by`, `modified_by` and `deleted_by` user IDs to anonymous visitors, against the public endpoint rule. Same fix as the announcements and testimonials public reads.
- The public read orders by `display_order` only; equal numbers come back in no fixed order, while the admin list shows them newest first.
- A photo uploaded on `/new` and left by closing the tab (not Back or Cancel) stays in storage.

---

## Change log

- 2026-12-13: Lightbox portals to body, fixing the undimmed strip along the top of the screen.
- 2026-12-13: Converted to the data table and entry page (a card grid and popup before): 4:3 thumbnail that opens the lightbox, sort, Shown and Hidden tabs, inline and bulk show/hide, CSV export (photo link as an export-only column), bulk delete, limit up to 100. Stricter validation (photo URL, caption 300, order 0 to 9999), UUID check on every id route. The old photo is deleted only after a save. Page moved to `pages/gallery/`.
