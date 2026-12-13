# Project Structure (annotated file map)

Moved out of CLAUDE.md. A detailed map of what each file does; it can lag the code, so trust the code when they disagree.

```
kindergarten-app/
├── backend/
│   └── src/
│       ├── index.ts           # Hono app entry, CORS, middleware registration, public endpoints
│       ├── routes/
│       │   ├── auth.ts        # POST /api/auth/login (rate-limited), /logout, GET /me
│       │   ├── students.ts    # CRUD + paginated GET (?page, limit, search, class_id, gender, status); POST /bulk; GET /:id/timeline (cursor-paginated); portal access lives on parents.ts
│       │   ├── attendance.ts  # GET /sheet (the register), by date, by student, POST one, validated bulk POST (keeps notes), stats summary, trend
│       │   ├── classes.ts     # CRUD + paginated GET (?page, limit, search)
│       │   ├── gallery.ts           # List (?search, visibility shown|hidden, sort, order; limit up to 100), CRUD, /bulk-delete, /bulk-visibility; display order first, newest next
│       │   ├── announcements.ts     # List (?search, category, state live|expired, sort, order; limit up to 100), CRUD, /bulk-delete, /bulk-pin; pinned first, newest next
│       │   ├── documentNumbering.ts # GET/PUT /api/document-numbering/:type; exports generateNextNumber()
│       │   ├── fees.ts              # CRUD for fee_plans + fee_records; /payment, /generate, /export, /summary; report endpoints (class-sheet, monthly-report, annual-report)
│       │   ├── testimonials.ts      # List (?search, visibility shown|hidden, sort, order; limit up to 100), CRUD, /bulk-delete, /bulk-visibility; display order first, newest next
│       │   ├── artWall.ts           # List (?search, visibility, sort, order; limit up to 100), /by-student/:studentId, CRUD (copies the artist name), /bulk-delete, /bulk-visibility; public endpoint in index.ts
│       │   ├── parents.ts           # CRUD + paginated GET (?search, portal, sort, order), POST /bulk-delete, link/unlink students, access code, PIN, portal access management
│       │   ├── inquiries.ts         # Public POST (rate-limited 5/IP/10min) — enrollment enquiries
│       │   ├── inquiriesAdmin.ts    # Admin list (sort, filters), one, create, update, delete, PUT /:id/status, POST /bulk-status and /bulk-delete
│       │   ├── careers.ts           # Public: published postings (GET /postings) and the application POST
│       │   ├── careersAdmin.ts      # Postings: list (sort, status, type), one, CRUD, /postings/bulk-status, /postings/bulk-delete. Applications: list (sort, status, posting), one, PUT /:id, /:id/status, delete, /applications/bulk-status, /applications/bulk-delete
│       │   ├── parentAuth.ts        # POST /api/portal/login (public), /logout — access code + PIN auth, issues JWT
│       │   ├── portal.ts            # GET /api/portal/me|attendance|fees|announcements|daily-reports|portfolio — parent-auth protected
│       │   ├── dailyReports.ts      # Day sheet GET (?date, class_id, filled, search, sort), POST /bulk-upsert, POST /bulk-delete, PUT/:studentId/:date, DELETE/:id; saves merge with lib/dailyReports.ts
│       │   ├── portfolioEntries.ts  # CRUD + GET /:studentId/report/:term (entries + report row)
│       │   ├── portfolioReports.ts  # PUT /:studentId/:term — upsert teacher/principal comments
│       │   └── schoolInfo.ts        # GET/PUT /api/school-info — school branding, contact, hours; PUT /landing patches landing_content (schema in lib/landingContent.ts)
│       ├── middleware/
│       │   ├── auth.ts        # Validates Supabase JWT, sets c.set('user', user)
│       │   └── parentAuth.ts  # Validates portal Bearer token via parent_sessions table, sets c.set('parentId') + c.set('parentChildIds')
│       ├── lib/
│       │   ├── audit.ts       # Audit trail helpers: auditCreate, auditUpdate, auditDelete, auditUpsert, getActor
│       │   ├── logger.ts      # pino instance (pino-pretty in dev, JSON in prod)
│       │   ├── sanitise.ts    # stripHtml(str) + sanitiseStrings(obj) — applied before all inserts
│       │   ├── landingContent.ts # Zod schema + sanitiser + merge for school_info.landing_content — tested independently
│       │   ├── fees.ts        # Pure functions: deriveStatus(), monthRange() — tested independently
│       │   ├── parentLinks.ts # activeParent() (earliest live link, skips unlinked/deleted parents) + hasLiveStudent() for nested parent_students selects — tested
│       │   ├── timeline.ts    # Student timeline cursor ("date|n") parse + merge-and-page — tested
│       │   ├── enrol.ts       # Enrol a child: enrolDenied() grant check, feeRowsFromPlans(), tested
│       │   └── search.ts      # orIlike(columns, search): quoted PostgREST `or` filter for list search — tested
│       ├── db/
│       │   └── supabase.ts    # Supabase service-role client
│       └── types/
│           └── index.ts       # Student, AttendanceRecord, ClassRoom, AdminUser, GalleryItem, Announcement
│
├── docs/
│   └── design/
│       └── mascot-archive/    # Archived sticker bear: bear/ holds its favicon.svg, favicon.ico and PWA PNGs as shipped; README.md lists what is archived where and the steps to bring the bear back
│
├── frontend/
│   └── src/
│       ├── App.tsx            # Router, QueryClient config (staleTime 30s, gcTime 5min, no refetchOnWindowFocus)
│       ├── pages/
│       │   ├── landing/
│       │   │   ├── LandingPage.tsx  # Public marketing page — order: hero, our story, programmes, testimonials, notices, team, numbers, gallery+lightbox, art wall, register (#register, only when the school has a registration QR up), enquiry form (#contact), careers (mint band), location (Find Us postcard; Little seed's promise speech rides at the foot of the band above it), footer
│       │   │   ├── constants.ts     # FEATURES, GALLERY_PLACEHOLDERS, NOTICE_CATEGORY_COLORS/GRADIENTS, KEYFRAMES
│       │   │   └── components/
│       │   │       ├── Wave.tsx            # SVG scallop divider painted in the NEXT section colour; WaveGrain lays paper grain over the bumps so texture runs through the join
│       │   │       ├── StatCounter.tsx     # One phrase of the numbers sentence: giant count-up numeral (starts on first view), crayon swipe under it, two-line label on its baseline; no card; below md a full-width row hugging the left or (`flip`) right edge with its doodle on the free side
│       │   │       ├── FeatureCard.tsx     # Programme card: wash tile, white icon tile, corner doodle per feature key, tap to open the detail line; laid out by LandingPage in centred rows
│       │   │       ├── WhatsAppButton.tsx  # Fixed bottom-left WhatsApp link (when configured)
│       │   │       ├── LocationSection.tsx # Find Us (#location): airmail postcard, Google map as the picture, address side with hours, contacts, directions + call
│       │   │       ├── PostcardStamp.tsx   # Postcard stamp (Little seed) + live postmark: date and open now / opens next, in school time
│       │   │       ├── PromiseSpeech.tsx   # Little seed peeks over the scallop and says the promise; pops up once on first view
│       │   │       ├── LandingFooter.tsx   # Contact grid + hours + social links + copyright
│       │   │       ├── InquiryForm.tsx     # Public enrollment enquiry form (rate-limited); with `afterRegister` it reads as the book-a-tour and questions path
│       │   │       ├── RegisterSection.tsx # "Scan to register" band (#register): the school's enrolment QR on a taped card; target of every Register Now button
│       │   │       ├── MobileCTABar.tsx    # Phone bottom bar (below lg, after 600px of scroll): Book a Tour + Schedule a Visit, or Register Now + Book a Tour when a QR is up
│       │   │       ├── AboutSection.tsx    # "Our Story" — up to 3 chapters (opened, how we teach, principal) along a dotted path + photos (school-written)
│       │   │       ├── StoryChapter.tsx    # One stop on the Our Story path: icon tile, label, title, body; photo on the opposite side, alternating by index
│       │   │       ├── TeamSection.tsx     # "Meet the team" — member cards with photo/name/role (school-written)
│       │   │       ├── LandingArtCard.tsx  # Art wall grid preview card
│       │   │       ├── TestimonialCarousel.tsx # Auto-advancing carousel; prev/next peek cards + arrow buttons + progress dots
│       │   │       ├── SectionBackdrop.tsx # Layered section background (first child of every landing section): grain → wash pattern → children (glows, watermark, ghost doodles)
│       │   │       ├── PaperGrain.tsx      # Tiled SVG noise at ~6%; black speckles in light, white in dark (.lp-grain)
│       │   │       ├── WashPattern.tsx     # Faint currentColor pattern: dots|polka|lines|grid|gingham|stars|hearts (.lp-pat-*); fades out near section edges (.lp-pat-fade)
│       │   │       ├── SpotlightGlow.tsx   # Radial-gradient blob in a brand bright behind a heading/card cluster (no filter blur); closest-side ellipse, height capped to the section; title glows use top-0 + height={TITLE_GLOW_HEIGHT} (340px ellipse centred on the title); keep glows inside the section so they never clip flat; optional darkColor swaps the bright in dark mode (.lp-glow CSS vars)
│       │   │       ├── OutlineWatermark.tsx # Giant outlined Titan One (`font-bubble`) bubble-letter text ("ABC", "123") at ~5%; `ghost` makes it the section's far layer (FloatingDoodle ghost parallax) in place of an oversized shape, as the numbers section does
│       │   │       ├── CrayonWord.tsx      # Heading helper: highlighter swipe or underline behind the last word, draws in on first view
│       │   │       ├── CrayonStroke.tsx    # The crayon stroke SVG itself (highlight|underline); CrayonWord and StatCounter each position it with className
│       │   │       ├── HeroMedia.tsx       # Hero right column (lg+): school video (muted loop, sound toggle, gallery photo as poster) or first gallery photo, in the blob clip; <video> not mounted below lg, plays only in viewport, reduced motion = still frame
│       │   │       └── GalleryBlinds.tsx   # Gallery on phones (below md): up to 6 photos edge to edge as a stack of blinds, one open at 4:3 and the rest letterbox slivers, joined by scallop masks; tap a sliver to open it, tap the open photo for the lightbox
│       │   ├── dashboard/
│       │   │   ├── DashboardPage.tsx    # Stats + today attendance + monthly summary + today's birthdays + charts
│       │   │   └── components/
│       │   │       ├── StatCard.tsx              # Icon + label + value + optional sub-label card
│       │   │       ├── AttendanceTrendChart.tsx  # Monthly line chart (recharts)
│       │   │       └── FeeCollectionChart.tsx    # Monthly bar chart (recharts)
│       │   ├── students/
│       │   │   ├── StudentsPage.tsx     # Grid, 12/page, search+filter, add/edit modal wired
│       │   │   └── components/
│       │   │       └── StudentCard.tsx  # Student photo, name, class, birthday badge, edit/delete actions
│       │   ├── enrol/
│       │   │   ├── EnrolPage.tsx        # /admin/students/enrol (?inquiry=<id>): Enrol a child, step by step on EntryPage; done and already-enrolled screens
│       │   │   ├── enrolForm.ts         # Steps, stepErrors(), firstIncomplete(), fromInquiry(), defaultFeePicks(), toEnrolRequest(), tested
│       │   │   └── components/          # EnrolStepRail, ChildStep, ParentStep, ClassStep, FeesStep, ReviewStep, EnrolDone, EnrolAlready
│       │   ├── attendance/
│       │   │   ├── AttendancePage.tsx   # DataTable register: day stepper, class filter, status tabs, Mark the rest present, one bulk save, bulk Mark as, Print
│       │   │   ├── attendanceMeta.ts    # SheetRow, STATUSES, shownStatus(), shownNote(), sheetState(), toMarks()
│       │   │   ├── useAttendanceColumns.tsx
│       │   │   └── components/
│       │   │       ├── StatusMarker.tsx        # Present / Absent / Late / Excused buttons (row or phone tiles)
│       │   │       ├── AttendanceMobileRow.tsx # Phone card: name, state, status tiles, note
│       │   │       ├── AttendanceRowActions.tsx # Undo; phone menu adds Open profile
│       │   │       └── AttendancePrintView.tsx # Print-friendly attendance sheet (filled or blank)
│       │   ├── announcements/
│       │   │   ├── AnnouncementsPage.tsx      # DataTable: Live/Expired tabs, category filter, inline and bulk pin, export, bulk delete
│       │   │   ├── useAnnouncementColumns.tsx # Columns; sort keys match the backend whitelist
│       │   │   ├── announcementMeta.ts        # Categories (label, wash), announcementToday(), isAnnouncementExpired()
│       │   │   └── components/                # AnnouncementThumb, TitleCell, CategoryPill, PinToggle, MobileRow, RowActions
│       │   ├── announcement-form/
│       │   │   └── AnnouncementFormPage.tsx   # /admin/announcements/new and /:id/edit; banner via the shared ImageUploadField
│       │   ├── student-profile/
│       │   │   ├── StudentProfilePage.tsx # /admin/students/:id — orchestrator
│       │   │   ├── constants.ts           # STATUS_CONFIG, Status type
│       │   │   └── components/
│       │   │       ├── StudentInfoCard.tsx        # Photo, name, class, parent contact, quick stats
│       │   │       ├── AttendanceHistoryTable.tsx # Paginated history with status badges
│       │   │       ├── AttendanceHeatmap.tsx      # Calendar heatmap visualization
│       │   │       ├── StudentArtwork.tsx         # Mini cork board on student profile + Add artwork (/admin/art-wall/new?student=)
│       │   │       ├── PortalAccessCard.tsx       # Parent access code/PIN management
│       │   │       └── StudentTimeline.tsx        # Paginated activity timeline (cursor-based, 6 data sources)
│       │   ├── art-wall/
│       │   │   ├── ArtWallPage.tsx     # DataTable: square thumbnail opens the lightbox, artist links to the profile, Shown/Hidden tabs, inline and bulk show/hide, export, bulk delete
│       │   │   ├── useArtWallColumns.tsx # Columns; sort keys match the backend whitelist
│       │   │   ├── constants.ts        # getRotation(), getPushpinColor(), PUSHPIN_COLORS, CORK_STYLE(_DARK)
│       │   │   └── components/         # Table parts (ArtworkThumb, ArtworkCaptionCell, ArtistCell, ArtworkMobileRow, ArtworkRowActions) + cork board parts shared with the website (ArtworkCard, ArtworkCardSkeleton, ArtworkLightbox)
│       │   ├── art-wall-form/          # ArtWallFormPage (/admin/art-wall/new, /:id/edit) + components/ArtworkWallPreview (tilt preview)
│       │   ├── fees/
│       │   │   ├── FeesPage.tsx    # Fee records DataTable: status tabs, month and class filters, month totals, payment/receipt/invoice modals
│       │   │   ├── constants.ts    # STATUS_STYLES, TYPE_STYLES, typeLabel(), formatRM()
│       │   │   └── components/
│       │   │       ├── FeeRowActions.tsx       # Pay and Edit icons plus a RowMenu of documents and Delete; FeeMobileRow, FeeProofDialog, FeeReportsMenu sit beside it
│       │   │       └── ClassCollectionSheet.tsx # Printable class fee collection sheet
│       │   ├── settings/
│       │   │   ├── SettingsPage.tsx   # /admin/settings — mini-nav orchestrator (NAV_SECTIONS config)
│       │   │   └── components/
│       │   │       ├── DocumentNumberingSection.tsx  # Segment builder + preview + save
│       │   │       ├── SchoolInfoSection.tsx         # Logo upload, school name, address, phone, email
│       │   │       ├── AppearanceSection.tsx         # Dark mode toggle + EN/BM language picker
│       │   │       ├── WebsiteHeroSection.tsx        # Website > Hero Copy — bilingual tagline/headline/subtitle + live preview + optional hero video
│       │   │       ├── HeroVideoUpload.tsx           # Hero video tile: MP4/WebM up to HERO_VIDEO_MAX_MB, uploads as-is (no crop) to school-media/hero/, looping preview
│       │   │       ├── WebsiteStorySection.tsx       # Website > Our Story — toggle, founded year, story, approach, principal message/photo, 3 photos
│       │   │       ├── WebsiteStatsSection.tsx       # Website > Numbers — live/manual/hidden mode + values
│       │   │       ├── WebsiteProgrammesSection.tsx  # Website > Programmes — pick + order the 6 built-in feature cards
│       │   │       ├── WebsiteTeamSection.tsx        # Website > Team — member list with photo/name/bilingual role
│       │   │       ├── WebsiteRegistrationSection.tsx # Website > Registration QR — toggle + QR image upload (school-media/registration/)
│       │   │       ├── WebsiteSectionCard.tsx        # Shared card chrome for Website panels (heading, loading, save bar, "save General first" notice)
│       │   │       ├── BilingualField.tsx            # One label, EN + BM inputs (text or textarea)
│       │   │       ├── ToggleSwitch.tsx              # Pill switch row with label
│       │   │       └── PhotoUploadTile.tsx           # Dashed upload tile → school-media bucket via lib/uploadSchoolMedia.ts
│       │   ├── testimonials/
│       │   │   ├── TestimonialsPage.tsx       # DataTable: Shown/Hidden tabs, inline and bulk show/hide, export, bulk delete
│       │   │   ├── useTestimonialColumns.tsx  # Columns; sort keys match the backend whitelist
│       │   │   └── components/                # TestimonialMobileRow, TestimonialRowActions
│       │   ├── testimonial-form/TestimonialFormPage.tsx # /admin/testimonials/new and /:id/edit
│       │   ├── careers/
│       │   │   ├── CareersPage.tsx          # Job postings DataTable: status tabs, type filter, inline and bulk status, export, bulk delete
│       │   │   ├── postingMeta.ts           # Status and type labels and tones, formatPay()
│       │   │   ├── useCareersColumns.tsx    # Columns; sort keys match the backend whitelist
│       │   │   └── components/              # PostingMobileRow, PostingRowActions
│       │   ├── careers-form/JobPostingFormPage.tsx # /admin/careers/new and /:id/edit
│       │   ├── job-applications/
│       │   │   ├── JobApplicationsPage.tsx    # /admin/careers/applications DataTable: status tabs, posting filter (?posting_id=), inline and bulk status, export, bulk delete
│       │   │   ├── applicationStatus.ts       # Status labels and tones
│       │   │   ├── useResumeLinks.ts          # Signs a page of resume paths in one storage call
│       │   │   ├── useApplicationColumns.tsx  # Columns; sort keys match the backend whitelist
│       │   │   └── components/                # ApplicationMobileRow, ApplicationRowActions
│       │   ├── job-application-form/JobApplicationFormPage.tsx # /admin/careers/applications/:id/edit (no /new)
│       │   ├── LoginPage.tsx          # Admin login form (dark mode aware)
│       │   ├── ClassesPage.tsx        # Grid, 9/page, capacity bar, add/edit modal wired
│       │   ├── gallery/
│       │   │   ├── GalleryPage.tsx        # DataTable: 4:3 thumbnail opens the lightbox, Shown/Hidden tabs, inline and bulk show/hide, export, bulk delete
│       │   │   ├── useGalleryColumns.tsx  # Columns; sort keys match the backend whitelist
│       │   │   └── components/            # GalleryThumb, GalleryCaptionCell, GalleryMobileRow, GalleryRowActions
│       │   ├── gallery-form/GalleryFormPage.tsx # /admin/gallery/new and /:id/edit
│       │   ├── fee-plans/FeePlansPage.tsx  # Fee plans DataTable (sort, type filter, export, bulk delete, "Use plan"); entry page in fee-plan-form/
│       │   ├── FeeStatementPage.tsx   # /admin/fees/statement/:studentId — annual printable statement + ledger toggle
│       │   ├── AnnualReportPage.tsx   # /admin/fees/annual-report — school-wide annual financial summary
│       │   ├── inquiries/InquiriesPage.tsx # Enquiries DataTable (inline and bulk status, export, bulk delete); entry page in inquiry-form/
│       │   ├── daily-reports/
│       │   │   ├── DailyReportsPage.tsx # DataTable day sheet: day stepper, class filter, Filled tabs, cells are controls, one bulk save, bulk Set mood / Set meals / Clear
│       │   │   ├── reportMeta.ts        # SheetRow, moods, meals, shownValue(), sheetState()
│       │   │   ├── useDailyReportColumns.tsx
│       │   │   └── components/         # MoodPicker, MealsSelect, SheetNumberInput, DailyReportMobileRow, DailyReportRowActions
│       │   ├── portfolio/
│       │   │   ├── PortfolioReportPage.tsx # /admin/students/:id/portfolio/:term — editable report card; auto-saves on blur
│       │   │   └── PortfolioReportPDF.tsx  # @react-pdf/renderer Document; downloaded via PDFDownloadLink (no print dialog)
│       │   └── portal/              # Parent-facing pages (separate auth, no sidebar)
│       │       ├── PortalLoginPage.tsx
│       │       ├── PortalLayout.tsx
│       │       ├── PortalDashboardPage.tsx
│       │       ├── PortalAttendancePage.tsx
│       │       ├── PortalFeesPage.tsx
│       │       ├── PortalAnnouncementsPage.tsx
│       │       ├── PortalDailyReportPage.tsx
│       │       └── PortalPortfolioPage.tsx
│       ├── store/
│       │   ├── studentsStore.ts      # page, search, classFilter, genderFilter, modal state
│       │   ├── classesStore.ts       # page, search, modal state
│       │   ├── attendanceStore.ts    # selectedDate, classFilter, statusFilter, search, sort, page, pendingChanges (Map of status and note)
│       │   ├── galleryStore.ts       # page, search, visibilityFilter, sort, order
│       │   ├── announcementsStore.ts # page, search, categoryFilter, stateFilter, sort, order
│       │   ├── feesStore.ts          # page, search, statusFilter, monthFilter, classFilter, sort, order
│       │   ├── feePlansStore.ts      # page, search
│       │   ├── testimonialsStore.ts  # page, search, visibilityFilter, sort, order
│       │   ├── dailyReportsStore.ts  # local day, class, filled tab, search, sort, page, pendingChanges by child
│       │   ├── artWallStore.ts       # page, search, visibilityFilter, sort, order
│       │   ├── inquiriesStore.ts     # page, search, statusFilter, dateFrom, dateTo, sort, order
│       │   └── settingsStore.ts      # darkMode (bool), lang ('en'|'ms'), persisted to localStorage
│       ├── components/
│       │   ├── ui/
│       │   │   ├── Mascot.tsx         # THE mascot switch point — re-exports the active drawing as Mascot, MASCOT_BOW_DEFAULT|BLUE|PINK and MascotEyeState|Mood|Gaze|Cap|Flag; every consumer imports from here, never from StickerParrot/StickerBear; one edit switches mascots
│       │   │   ├── StickerParrot.tsx  # ACTIVE mascot — "Little seed" sticker parrot SVG (same drawing as the .cursor-mascot cursor): blue head, white two-lobed face mask, orange hooked beak, sprout on the crown (hidden under the nightcap), bow of two leaves; same props as the bear: size, eyeState, mood smile|grin (beak opens), bowColor (knot contrasts), tilt, outline, lashes, gaze, cap nightcap, flag malaysia (darker wing with a round tip gripping the pole)
│       │   │   ├── StickerBear.tsx    # ARCHIVED mascot — sticker teddy SVG (same drawing as the archived .cursor-bear cursor), unchanged so it can come back via Mascot.tsx; see docs/design/mascot-archive/README.md
│       │   │   ├── Skeletons.tsx      # StudentCardSkeleton, ClassCardSkeleton, TableRowSkeleton, StatCardSkeleton, CuteLoader (rotating fun messages), EmptyState
│       │   │   ├── Pagination.tsx     # Smart pagination with ellipsis, dark mode aware
│       │   │   ├── SearchBar.tsx      # Debounced 350ms, dark mode aware
│       │   │   ├── ErrorBoundary.tsx  # Class component; wraps each admin page in App.tsx; shows "Try again" card
│       │   │   ├── data-table/        # Shared DataTable and its parts (tabs, filters, bulk bar, RowMenu, SelectMenu (every table dropdown), StatusSelect, VisibilityToggle, DayStepper and SheetNoteInput for day sheets); see /admin-table
│       │   │   ├── entry/             # Shared entry page parts (EntryPage, FormSection, FormField, SegmentedControl, RecordCard, ImageUploadField); see /admin-table
│       │   │   ├── ImageCropDialog.tsx # Crop step (react-easy-crop) shown between picking a photo and uploading; shape = square|round|landscape|banner
│       │   │   ├── UpdateBanner.tsx   # New-build strip (useVersionCheck); on the landing page and in the admin app the Reload tap also drops ReloadCurtain and leaves the sessionStorage hand-off flag
│       │   │   ├── ReloadCurtain.tsx  # Sky-wash curtain with flipped scallop hem + blinking Mascot; phase enter (old build, holds while the SW installs) | exit (new build, grin then lift)
│       │   │   └── ReloadCurtainHandoff.tsx # Mounted once in App.tsx; consumes the hand-off flag on first render and plays the exit curtain over the fresh build's first paint
│       │   ├── admin/
│       │   │   ├── StudentModal.tsx       # Add/Edit student form — full validation, dark mode, i18n
│       │   │   ├── ClassModal.tsx         # Add/Edit classroom form — full validation, dark mode, i18n
│       │   │   ├── GenerateFeesModal.tsx  # 3-step: pick plan → pick target (class/all) → confirm bulk generate
│       │   │   ├── RecordPaymentModal.tsx # Record payment — shows balance, amount input, assigns receipt number
│       │   │   ├── ReceiptView.tsx        # Printable receipt — window.print() + @media print CSS
│       │   │   ├── FeeInvoice.tsx         # Printable invoice + overdue notice variant
│       │   │   ├── EnrollmentLetterView.tsx    # Printable enrollment confirmation letter
│       │   │   ├── MonthlyCollectionReport.tsx # Printable monthly fee collection summary
│       │   │   ├── PortfolioEntryModal.tsx      # Add/Edit portfolio entry — domain, observation, photo, term, date
│       │   │   ├── GeneratePortalAccessModal.tsx # Generate access code + set PIN for parent portal; copy-to-clipboard
│       │   │   ├── AdminBearIcon.tsx      # Thin wrapper: Mascot with a blue bow (sits on the orange tile); eyeState?: 'open'|'half'|'closed'
│       │   │   ├── AdminBearSpeechBubble.tsx  # Admin-only bubble; variant: 'sleeping'|'waking'|'hidden'; sleeping animates z/z/Z
│       │   │   └── AdminBearLogo.tsx      # Idle doze easter egg — wraps AdminBearIcon + AdminBearSpeechBubble with 4-state machine
│       │   ├── landing/
│       │   │   └── doodles/            # Hand-drawn SVG line-art (stroke 2, fill none) — Doodle<Shape>/<Animal> with size + color props
│       │   │       ├── FloatingDoodle.tsx  # Absolute + animated wrapper: position (Tailwind classes), animation float|alt|slow|spin|none, delay, opacity, mdUp, shrinkFrom, flip, ghost (far depth layer: 0.07 opacity, static, 2 to 3x size), parallax none|near|far (scroll-driven view() drift, md+, motion-safe); adds .doodle-live while in view so a child's own CSS animation (train wheels/smoke) can gate on it
│       │   │       ├── Doodle{Star,Cloud,Sun,Flower,Spiral,Heart,HeartSparkle,Sparkle,Moon,Apple,PaperPlane,MusicNote,Puzzle,Circle,Triangle}.tsx  # Shapes, ~100–240px on the landing page; always outlined, never filled
│       │   │       └── Doodle{Dino,Monkey,Elephant,Whale,Giraffe,Bunny,Cat,Owl,Turtle,Fish,Bee,Penguin,Fox,Ladybird,Duck,Train}.tsx  # Animals + toy train, ~300–480px, shrunk below md; side-view ones face left — pass `flip` to FloatingDoodle when placed at a left edge
│       │   ├── portal/
│       │   │   ├── PortalBearFamily.tsx      # Portal login hero — papa (blue bow) + grinning little one + mama (pink bow, lashes), three Mascots
│       │   │   ├── PortalBearCub.tsx         # Small upright Mascot for portal header menu + footer
│       │   │   └── PortalProtectedRoute.tsx  # Redirects to /portal/login if no parent token
│       │   └── layout/
│       │       ├── AdminLayout.tsx     # Sidebar nav + mobile hamburger drawer + settings panel + Outlet; uses AdminBearLogo (desktop) + AdminBearIcon (mobile)
│       │       └── ProtectedRoute.tsx  # Redirects to /admin/login if no user
│       ├── hooks/
│       │   ├── useAuth.tsx       # AuthContext: user, loading, login(), logout()
│       │   ├── useParentAuth.tsx # ParentAuthContext: parent, children, selectedChild, token, login(), logout(), selectChild()
│       │   ├── useT.ts           # Translation hook: const t = useT(); t('key', { vars })
│       │   ├── usePageTitle.ts   # Sets document.title — usePageTitle('Dashboard') → "Dashboard — KinderCare"
│       │   ├── useSchoolInfo.ts  # Fetches school_info; useSchoolInfo({ public: true }) for unauthenticated contexts; exposes merged landingContent
│       │   ├── useLandingContent.ts # Resolves landing_content for the current lang with fallbacks → hero strings, about, stats tiles, feature cards, team, registration QR
│       │   ├── useLandingSection.ts # Settings: local edit state + save for ONE landing_content section (hero|about|stats|features|team|registration)
│       │   ├── useDiscardGuard.ts # Unsaved changes guard for modals
│       │   ├── useFloatingPanel.ts # Open state + placement for menus and selects rendered on the body (closes on outside press, Escape, scroll, resize)
│       │   ├── useInViewport.ts  # Shared IntersectionObserver → true while an element is near the viewport; gates decorative infinite animations
│       │   ├── useMediaQuery.ts  # useSyncExternalStore over matchMedia → true while a CSS media query matches
│       │   ├── useMalaysiaDay.ts # isMalaysiaDay(now) + useMalaysiaDay() — true 16 to 22 Sep local time (Malaysia Day week), plus a one-off 2026 extension through 6 Oct, re-checked each minute; localStorage kc-preview-malaysia-day=1 forces it; hands every Mascot its flag
│       │   └── useAttendanceRealtime.ts # Supabase realtime subscription for live attendance updates
│       ├── lib/
│       │   ├── api.ts             # Axios instance + all admin APIs; portalApi (separate instance with portal_token interceptor) + portalAuthApi + portalDataApi
│       │   ├── supabaseClient.ts  # Supabase browser client (anon key) — used for Storage uploads only
│       │   ├── translations.ts    # Full EN/MS translation map (~160 keys)
│       │   ├── placePanel.ts      # Where a floating panel goes beside its button: below or flipped up, height capped, kept on screen, tested
│       │   ├── utils.ts           # isBirthdayToday(dob) — timezone-safe month+day comparison
│       │   ├── landingContent.ts  # DEFAULT_LANDING_CONTENT, mergeLandingContent(), pickText(), resolveStats(), FEATURE_META — tested
│       │   ├── openStatus.ts      # getOpenStatus() on the school clock (Asia/Kuala_Lumpur), hasAnyHours(), shortWeekday() — tested
│       │   ├── locationContent.ts # safeMapEmbedUrl(), hasLocationContent() for Find Us and the wave chain — tested
│       │   ├── uploadSchoolMedia.ts # SCHOOL_MEDIA_BUCKET; uploads principal/about/team photos and the registration QR to it under a folder prefix; uploadHeroVideo() puts the hero clip under hero/
│       │   ├── heroVideo.ts       # checkHeroVideo() (MP4/WebM, HERO_VIDEO_MAX_MB = 20) + heroVideoExtension() — tested
│       │   ├── storageFiles.ts    # storagePath(bucket, url), removeStorageFile(bucket, url) for the public photo buckets — tested
│       │   ├── cropImage.ts       # CROP_SHAPES (aspect per display shape), cropImageFile() canvas crop → JPEG — tested
│       │   ├── reloadCurtain.ts   # isCurtainPath() (landing + /admin/*), markCurtainHandoff(), hasCurtainHandoff() (pure, StrictMode-safe), clearCurtainHandoff() + curtain timings — tested
│       │   └── version.ts         # APP_VERSION + APP_NAME (brand name single source of truth)
│       └── types/
│           └── index.ts       # Student, AttendanceRecord, ClassRoom, GalleryItem, Announcement, FeeRecord, FeePlan, DailyReport, PortfolioEntry, PortfolioReport, ArtWallItem, Parent, Inquiry, AuditFields, SchoolInfo + finance report types
│
├── packages/
│   └── types/
│       └── index.ts           # Shared types used by both backend and frontend; all resource types extend AuditFields
│
├── supabase/
│   ├── migrations/
│   │   ├── 001_initial_schema.sql        # Base schema: tables, RLS policies
│   │   ├── 002_parents.sql               # Parent-level accounts migration
│   │   ├── 003_audit_trail.sql           # Audit trail: created_by, modified_by, deleted_at etc.
│   │   ├── 004_student_status.sql        # Student status field
│   │   ├── 005_classroom_status.sql      # Classroom status field
│   │   └── 006_inquiry_status.sql        # Inquiry status field
│   └── seeds/
│       ├── students.sql                  # Sample student data
│       ├── art_wall.sql                  # Sample art wall data
│       ├── art_wall_2.sql               # Additional art wall data
│       └── landing_content.sql           # Fills school_info.landing_content (hero, story, stats, features, team) — run after school_info.sql
```
