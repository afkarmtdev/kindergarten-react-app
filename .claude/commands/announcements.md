TRIGGER when: user mentions announcements, notices, news for parents, pinned posts, AnnouncementsPage, AnnouncementFormPage, announcement banners, the announcement-banners bucket, routes/announcements.ts, announcementsApi, announcementsStore, the announcements table, or `/admin/announcements`.

# announcements — Announcements list and entry page

An `announcements` row is one post for families: a title, a message, a category, an optional 16:9 banner, a pin and an optional end date. Staff manage them here; families read the live ones on the landing page (Notices) and in the parent portal. Read before touching the Announcements list, its entry page, `routes/announcements.ts` or the public and portal reads of the table.

---

## Files

| Layer    | File                                                            | Role                                                                                                  |
| -------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Backend  | `backend/src/routes/announcements.ts`                           | List, one, create, update (also the pin toggle), delete, `/bulk-delete`, `/bulk-pin`                  |
| Backend  | `backend/src/index.ts` (`/api/public/announcements`)            | Landing page read: live ones, pinned first, 10 at most                                                |
| Backend  | `backend/src/routes/portal.ts` (`/announcements`)               | Portal read: live ones, explicit columns, 20 at most                                                  |
| Frontend | `frontend/src/pages/announcements/`                             | `AnnouncementsPage` (DataTable), `useAnnouncementColumns`, `announcementMeta.ts`, row parts           |
| Frontend | `frontend/src/pages/announcement-form/AnnouncementFormPage.tsx` | Entry page for `/admin/announcements/new` and `/admin/announcements/:id/edit`                         |
| Frontend | `frontend/src/components/ui/entry/ImageUploadField.tsx`         | Shared crop-first image field; the form passes `shape="banner"` and the `announcement-banners` bucket |
| Frontend | `frontend/src/lib/storageFiles.ts`                              | `removeStorageFile(bucket, url)` for the replaced or discarded banner                                 |
| Frontend | `frontend/src/store/announcementsStore.ts`                      | page, search, category, state (live/expired), sort, order                                             |

---

## Data flow

**List.** `GET /announcements?search&category&state&sort&order&page&limit` (limit up to 100 for export and select all). Search matches title and message. `state=live` keeps posts with no end date or one not yet passed; `state=expired` the rest. Sortable: `title`, `category`, `is_pinned`, `expires_at`, `created_at`. Default order is the one families see: pinned first, newest next; sorting by `is_pinned` keeps newest first inside each group (the route adds `created_at desc` before the `id` tie-break).

**Live or expired** is decided with "today" as the UTC date, in the admin filter, the public endpoint and the portal alike, and in `announcementToday()` on the page, so a row's Expired chip always agrees with what families see. An end date is inclusive: the post is live on that day.

**Pin.** The Pinned column is a toggle (`PUT /:id` with only `is_pinned`); the bulk bar has Pin or unpin (`POST /bulk-pin`, edit permission); on phones Pin/Unpin is in the row menu.

**Entry page.** Three sections: message (title up to 200, message up to 5000), category and timing (category, pinned, end date with a clear button), banner. Saving sends `image_url: null` and `expires_at: null` to clear them; the API accepts null for both. "Save and add another" only on `/new`.

**Banner files.** Uploads go to the public `announcement-banners` bucket (storage policies: upload needs announcements create or edit; delete needs edit or delete). An upload replaced or removed before saving is deleted at once; the banner the post was saved with is deleted only after a save that replaces or removes it; Discard deletes an unsaved upload. Soft deleting a post keeps its banner.

---

## Gotchas

- `expires_at` is a `date` column; the API takes `YYYY-MM-DD` only.
- Before 2026-12-13 the form sent `undefined` to clear a banner or an end date, which the partial update dropped: clearing never saved. It is `null` now; keep it that way.
- `isAnnouncementExpired` is the only expiry helper. The old `constants.ts` (`isExpired`, local midnight) is gone.
- The landing page has its own category colour maps (`NOTICE_CATEGORY_*` in `pages/landing/constants.ts`); the admin chips use `ANNOUNCEMENT_CATEGORY` tones in the same hues.
- Saves invalidate `['announcements-public']` (landing). The portal key (`['portal-announcements', parentId]`) lives in another login and refreshes on its own.

---

## Open issues

- `/api/public/announcements` selects `*` and returns `error.message`: it sends `created_by`, `modified_by` and `deleted_by` user IDs to anonymous visitors, against the public endpoint rule. Needs explicit columns like the portal read.
- "Today" is the UTC date everywhere, so a post ending on 20 December stays up until 8 am on 21 December in Malaysia. Moving all three reads to the Malaysia date would fix it (the frontend already has `useMalaysiaDay`).
- A banner uploaded on `/new` and left by closing the tab (not Back or Cancel) stays in storage.

---

## Change log

- 2026-12-13: Banner field and its storage helper moved to the shared `ImageUploadField` and `lib/storageFiles.ts` (built for Testimonials); behaviour unchanged.
- 2026-12-13: Converted to the data table and entry page: sort, Live and Expired tabs, category filter, inline and bulk pin, CSV export (message and banner link as export-only columns), bulk delete, limit up to 100. Popup form and card grid removed. Clearing a banner or an end date now saves; the old banner file is deleted only after a save, not on upload. UUID check on every id route.
