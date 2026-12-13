TRIGGER when: user mentions Art Wall, artwork, pin board, cork board, student artwork, ArtWallPage, ArtWallFormPage, ArtworkCard, ArtworkLightbox, StudentArtwork, pushpin, tilt, the artwork-photos bucket, routes/artWall.ts, artWallApi, artWallStore, the art_wall table, or `/admin/art-wall`.

# art-wall — Art wall list, entry page and cork board

An `art_wall` row is one photo of a child's artwork: the photo (required, cropped square), an optional caption, an optional artist (a student), an optional date it was made, a display order, a shown/hidden switch and an optional tilt. Staff manage them in a data table at `/admin/art-wall`; the website pins the shown ones on a cork board ("Our Little Artists"), and each student's profile shows their own. Read before touching any of those, `routes/artWall.ts` or the public read.

---

## Files

| Layer    | File                                                                   | Role                                                                                                                                                                                                                           |
| -------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Backend  | `backend/src/routes/artWall.ts`                                        | List, `/by-student/:studentId`, one, create, update (also the show/hide toggle), delete, `/bulk-delete`, `/bulk-visibility`                                                                                                    |
| Backend  | `backend/src/index.ts` (`/api/public/art-wall`)                        | Landing read: shown ones, display order then newest, paged (8 by default, 24 at most)                                                                                                                                          |
| Frontend | `frontend/src/pages/art-wall/ArtWallPage.tsx`, `useArtWallColumns.tsx` | DataTable: square thumbnail opens the lightbox, artist links to the profile                                                                                                                                                    |
| Frontend | `frontend/src/pages/art-wall/components/`                              | Table and phone parts (`ArtworkThumb`, `ArtworkCaptionCell`, `ArtistCell`, `ArtworkMobileRow`, `ArtworkRowActions`) and the cork board parts shared with the website (`ArtworkCard`, `ArtworkCardSkeleton`, `ArtworkLightbox`) |
| Frontend | `frontend/src/pages/art-wall/constants.ts`                             | `getRotation()`, `getPushpinColor()`, `PUSHPIN_COLORS`, `CORK_STYLE`, `CORK_STYLE_DARK`                                                                                                                                        |
| Frontend | `frontend/src/pages/art-wall-form/ArtWallFormPage.tsx`                 | Entry page for `/admin/art-wall/new` (optionally `?student=<id>`) and `/:id/edit`                                                                                                                                              |
| Frontend | `frontend/src/pages/art-wall-form/components/ArtworkWallPreview.tsx`   | Cork patch with the real `ArtworkCard`, so the tilt is seen before saving                                                                                                                                                      |
| Frontend | `frontend/src/pages/student-profile/components/StudentArtwork.tsx`     | Profile panel: the child's artwork on a mini cork board, plus Add artwork                                                                                                                                                      |
| Frontend | `frontend/src/store/artWallStore.ts`                                   | page, search, visibility (shown/hidden), sort, order                                                                                                                                                                           |

---

## Data flow

**List.** `GET /art-wall?search&visibility&sort&order&page&limit` (limit up to 100). Search matches caption and artist through `orIlike`. Sortable: `caption`, `student_name`, `artwork_date`, `display_order`, `is_visible`, `created_at`. Default order is the website's: display order ascending, newest next. Tilt and the photo link are export-only columns.

**Artist.** The API never takes `student_name` from the client. A write with `student_id` looks the student up (live only) and copies `full_name` into `student_name`; an unknown student is a 400 `Student not found`; `student_id: null` clears both; leaving `student_id` out keeps both. The entry page sends `student_id` on an edit only when the artist was changed there, so a row whose student record has gone keeps its copied name. The table shows the name as a profile link while `student_id` is set, grey when only the copied name is left.

**Preview.** The square thumbnail is a button that opens `ArtworkLightbox` (caption, artist, date; arrows step through the current page). The caption beside it is a separate link to the entry page.

**Entry page.** Three sections: artwork (photo, required, square crop, no Remove), about it (caption up to 500, artist through `StudentSearchPicker`, drawn-on date up to today), on the wall (Shown/Hidden, display order 0 to 9999, tilt Auto or Set by hand from -15 to 15, and the cork preview). Opened from a student profile (`?student=<id>` with `state.from`) the artist is filled in and Save returns to the profile; "Save and add another" keeps that artist.

**Photo files.** Public `artwork-photos` bucket (upload needs art_wall create or edit; delete needs edit or delete). Replaced before saving: deleted at once. The saved photo is deleted only after a save that replaces it; Discard deletes an unsaved upload. Soft deleting a row keeps its photo.

**Cork board (website and profile).** `ArtworkCard` with `design="polaroid"`: white frame, square photo, handwriting caption, artist and date, a pushpin coloured from the id (`getPushpinColor`), tilt `tilt_angle ?? getRotation(id)` (the hash gives -3 to 3 degrees), washi tape on artwork added in the last 7 days, dimmed when hidden. Cork texture is `CORK_STYLE` or `CORK_STYLE_DARK` inline. The landing band is hidden when nothing is shown and loads 8 at a time.

**Cache keys.** `['art-wall', filters]` (list), `['art-wall-item', id]` (entry page), `['art-wall-student', studentId, page]` (profile), `['art-wall-public']` (website). Saves, toggles and deletes invalidate all four families.

---

## Gotchas

- `tilt_angle` null means Auto, not 0: Auto cards on the website each lean their own way. A new artwork's preview uses a placeholder id, so its Auto tilt can differ once saved; Set by hand is exact.
- `ArtworkCard` still takes `onEdit` and `onDelete` from the old admin cork board; nothing passes them now (the website and profile pass `onView` only).
- `artwork_date` is a `date`; the API takes `YYYY-MM-DD` only. The student timeline falls back to the upload day when it is empty (see `docs/built-modules.md`).
- Before 2026-12-13 the popup picked the artist from the first 100 students only, deleted the old photo as soon as a new one was uploaded, and could not clear a caption or date. All fixed; keep `null` and the delete-after-save order.

---

## Open issues

- `/api/public/art-wall` selects `*` and returns `error.message`: it sends `created_by`, `modified_by` and `deleted_by` user IDs (and `student_id`) to anonymous visitors, against the public endpoint rule. Same fix as the other public reads.
- A photo uploaded on `/new` and left by closing the tab (not Back or Cancel) stays in storage.

---

## Change log

- 2026-12-13: Admin cork board replaced by the data table and entry page: square thumbnail that opens the lightbox, artist column linking to the profile, sort, Shown and Hidden tabs, inline and bulk show/hide, CSV export, bulk delete. Entry page with a searchable artist picker and a live cork preview of the tilt. Add artwork on the student profile. API copies the artist's name itself, checks UUIDs (also on `/by-student`), validates date, order and tilt. Old photo deleted only after a save.
