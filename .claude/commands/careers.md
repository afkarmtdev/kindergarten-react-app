TRIGGER when: user mentions careers, job postings, vacancies, hiring, job applications, applicants, resumes, CareersPage, JobPostingFormPage, JobApplicationsPage, JobApplicationFormPage, postingMeta, applicationStatus, useResumeLinks, routes/careersAdmin.ts, routes/careers.ts, careersApi, careersStore, jobApplicationsStore, the job_postings or job_applications tables, the resumes bucket, the website careers band, or `/admin/careers`.

# careers — Job postings and applications

A `job_postings` row is one vacancy. The website's careers band (`pages/landing/components/CareersSection.tsx`) lists the published ones and takes applications for them. A `job_applications` row is one person applying for a posting through that band. Read before touching either list, their entry pages or `routes/careersAdmin.ts`.

---

## Files

| Layer    | File                                                                           | Role                                                                                                                                                                                              |
| -------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | `backend/src/routes/careersAdmin.ts`                                           | Postings: list, one, CRUD, `/postings/bulk-status`, `/postings/bulk-delete`. Applications: list, one, `PUT /:id`, `/:id/status`, delete, `/applications/bulk-status`, `/applications/bulk-delete` |
| Backend  | `backend/src/routes/careers.ts`                                                | Public: `GET /api/public/careers/postings` (published only) and the application POST (3 per IP per 10 min)                                                                                        |
| Frontend | `frontend/src/pages/careers/CareersPage.tsx`                                   | Postings DataTable: status tabs, type filter, inline and bulk status, export, bulk delete                                                                                                         |
| Frontend | `frontend/src/pages/careers/postingMeta.ts`                                    | Posting status and type labels and tones, `formatPay()`                                                                                                                                           |
| Frontend | `frontend/src/pages/careers/useCareersColumns.tsx`, `components/`              | Columns, `PostingMobileRow`, `PostingRowActions` (Applications, Edit, Delete)                                                                                                                     |
| Frontend | `frontend/src/pages/careers-form/JobPostingFormPage.tsx`                       | Entry page for `/admin/careers/new` and `/admin/careers/:id/edit`                                                                                                                                 |
| Frontend | `frontend/src/pages/job-applications/JobApplicationsPage.tsx`                  | Applications DataTable: status tabs, posting filter, inline and bulk status, export, bulk delete                                                                                                  |
| Frontend | `frontend/src/pages/job-applications/applicationStatus.ts`                     | Application status labels and tones                                                                                                                                                               |
| Frontend | `frontend/src/pages/job-applications/useResumeLinks.ts`                        | Signed resume links for a page of rows, in one storage call                                                                                                                                       |
| Frontend | `frontend/src/pages/job-applications/useApplicationColumns.tsx`, `components/` | Columns, `ApplicationMobileRow`, `ApplicationRowActions`                                                                                                                                          |
| Frontend | `frontend/src/pages/job-application-form/JobApplicationFormPage.tsx`           | Entry page for `/admin/careers/applications/:id/edit` (no `/new`)                                                                                                                                 |
| Frontend | `frontend/src/store/careersStore.ts`, `jobApplicationsStore.ts`                | page, search, filters, sort, order                                                                                                                                                                |

---

## Data flow

**Postings list.** `GET /careers/postings?search&status&type&sort&order`. The default order is the website's: `display_order` ascending, then newest first. Sortable: `title`, `type`, `department`, `status`, `display_order`, `salary_min`, `created_at`; a sort on order, status or type breaks ties newest first. Search covers title and department through `orIlike`. Page size up to 100.

**Posting status** is `draft`, `published` or `closed`; only `published` reaches the website. It changes in three places: the select in the row (`PUT /postings/:id` with only `status`), the bulk bar (`POST /postings/bulk-status`, chunks of 100) and the entry page.

**Pay** is `salary_min` and `salary_max` (NUMERIC, ringgit). The entry page offers three modes: Hidden (both null), Fixed (one amount, stored as min = max, the shape the website reads) and Range (max must be at least min, checked on both sides). The website prints pay only when `salary_min` is set.

**Posting entry page.** Sections: the job (title, type, department), what it involves (description, requirements; the website keeps line breaks), pay, and on the website (status, display order 0 to 9999). On edit the side panel shows status and saved pay, a View applications link and Delete.

**Applications list.** `GET /careers/applications?search&status&posting_id&sort&order`, newest first. Sortable: `applicant_name`, `email`, `status`, `created_at` (the posting column is a join and cannot be sorted). Search covers name, email and phone through `orIlike`. Each row carries `posting_title`, flattened from the `job_postings(title)` join. A posting's Applications action opens `/admin/careers/applications?posting_id=<id>`; the page moves the id into the store and drops it from the address.

**Application status** is `new`, `reviewed`, `interviewed`, `hired`, `rejected`. Same three places as postings: the select in the row (`PUT /applications/:id` with only `status`), the bulk bar and the entry page. The applicant is never told.

**Resumes** sit in the private `resumes` bucket as paths. `useResumeLinks` signs every path on the page with one `createSignedUrls` call (one hour, refreshed after 30 minutes); a value that is already a full URL is used as is. CSV export writes yes or no, never a link that expires.

**Application entry page.** Edit only: applicant (name, email, phone), application (posting, cover message) and progress (status). `PUT /applications/:id` checks that a new `posting_id` is a live posting and never takes `resume_url`. The side panel has Open resume, Email, Call, WhatsApp and Delete.

**Cache keys.** Postings `['job-postings', ...]`, one posting `['job-posting', id]`, the posting filter and form select `['job-postings-list']`, the website `['careers-public']`; every posting save, status change and delete invalidates all four. Applications `['job-applications', ...]`, one `['job-application', id]`, links `['resume-links', paths]`.

---

## Gotchas

- Department, requirements and the cover message are cleared with `null` (an empty string is turned into `null` by the forms). The old posting modal sent `undefined`, so an edit could never clear them.
- Both phone rows are **not links**: a status select sits inside them. Edit, Delete and the contact actions are in the row menu.
- Deleting a posting is a soft delete. Its applications stay, and still show the posting's title through the join; the edit page lists that posting in its select so a save does not move the application.
- There is no `/admin/careers/applications/new`: staff cannot upload to the `resumes` bucket (anon upload only), and applications come through the website.
- `whatsappLink()` is imported from `pages/inquiries/inquiryStatus.ts`.
- Toasts are English. These keys are no longer used by the admin side: `postingCreated`, `postingUpdated`, `postingRemoved`, `addPosting`, `editPosting`, `applicationDetails`, `applicationStatusUpdated`, `applicationRemoved`, `searchApplications`, `allPostings`.

---

## Open issues

- No count of applications per posting in the postings list. It needs an embedded count in PostgREST (`job_applications(count)` with a soft-delete filter) that has not been tried against the real database.
- The public application POST does not check that the posting is published: a request with the id of a draft or closed posting is accepted.

---

## Change log

- 2026-12-13: Applications converted (a hand-built table with a details popup before): sort, posting filter, CSV export, inline and bulk status, bulk delete, an edit page in place of the popup, and resume links signed in one call per page. New `PUT /applications/:id`; search now goes through `orIlike` (the search text was put into `.or()` raw before). The unused `components/admin/ApplicationDetailModal.tsx` was deleted.
- 2026-12-13: Postings converted to the data table (a card grid with a modal before): sort, type filter, CSV export, inline and bulk status, bulk delete. New entry page with a pay mode (Hidden, Fixed, Range) and a range check on both sides; new `GET /postings/:id`. Search now covers department too through `orIlike`. Department, requirements and pay can be cleared on edit.
