TRIGGER when: user mentions the landing page, LandingPage, the public website, hero, Register Now, registration QR, RegisterSection, MobileCTABar, landing sections or bands, waves between sections, the mascot cursor (.cursor-mascot), Settings > Website, landing_content, useLandingContent, useLandingSection, or routes/schoolInfo.ts PUT /landing.

# landing — Landing Page Module

How the public marketing page is assembled, where its school-written content comes from, and what to touch when a section is added. Read before changing `LandingPage.tsx`, any `pages/landing/components/*`, a Settings > Website panel, or the `landing_content` schema. Landing visual rules (washes, depth stack, doodles, dark mode) are under Visual rules below; shared tokens are in `CLAUDE.md` under Design System; mascot rules are in `/build-a-bear`.

---

## Files

| Layer    | File                                                         | Role                                                                                     |
| -------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| Shared   | `packages/types/index.ts`                                    | `LandingContent` and one interface per section (`LandingHero` ... `LandingRegistration`) |
| Backend  | `backend/src/lib/landingContent.ts`                          | Zod schema per section, `landingContentPatchSchema`, `sanitiseLandingPatch`, merge       |
| Backend  | `backend/src/routes/schoolInfo.ts`                           | `PUT /api/school-info/landing` patches one or more sections                              |
| Backend  | `backend/src/index.ts`                                       | `GET /api/public/school-info` (explicit columns, includes `landing_content`)             |
| Frontend | `frontend/src/lib/landingContent.ts`                         | `DEFAULT_LANDING_CONTENT`, `mergeLandingContent()` (fills partial or malformed values)   |
| Frontend | `frontend/src/hooks/useLandingContent.ts`                    | Resolves content for the current language; one `{ show, ... }` object per section        |
| Frontend | `frontend/src/hooks/useLandingSection.ts`                    | Settings: edit state + save for ONE section                                              |
| Frontend | `frontend/src/pages/landing/LandingPage.tsx`                 | Navbar, hero, inline bands, and the wave fill chain                                      |
| Frontend | `frontend/src/pages/landing/components/`                     | Component bands (`AboutSection`, `TeamSection`, `RegisterSection`, `InquiryForm`, ...)   |
| Frontend | `frontend/src/pages/landing/components/MobileCTABar.tsx`     | Phone bottom bar, below `lg`, shown after 600px of scroll                                |
| Frontend | `frontend/src/pages/landing/components/LocationSection.tsx`  | Find Us (`#location`): one airmail postcard, map as the picture, address side            |
| Frontend | `frontend/src/pages/landing/components/PostcardStamp.tsx`    | The postcard's stamp (Little seed) and live postmark: date + open now / opens next       |
| Frontend | `frontend/src/pages/landing/components/PromiseSpeech.tsx`    | Little seed says the promise over the scallop above Find Us; one-time pop-up             |
| Frontend | `frontend/src/lib/openStatus.ts`                             | `getOpenStatus()` in `SCHOOL_TIME_ZONE` (Asia/Kuala_Lumpur), `shortWeekday()`; tested    |
| Frontend | `frontend/src/lib/locationContent.ts`                        | `safeMapEmbedUrl()`, `hasLocationContent()`, shared by Find Us and the wave chain        |
| Frontend | `frontend/src/pages/settings/components/Website*Section.tsx` | One Settings > Website panel per section, inside `WebsiteSectionCard`                    |
| Frontend | `frontend/src/pages/settings/SettingsPage.tsx`               | `NAV_SECTIONS` + `renderContent()` register each panel                                   |
| Frontend | `frontend/src/lib/uploadSchoolMedia.ts`                      | `SchoolMediaFolder` union; uploads to `school-media/<folder>/` as JPEG                   |

Anchors: `#about` (Our Story, or the hero when Our Story is hidden), `#programs`, `#notices`, `#gallery`, `#register`, `#contact`, `#careers`, `#location`.

---

## Data flow

**Content.** Everything the school writes for the page lives in one jsonb column, `school_info.landing_content = { hero, about, stats, features, team, registration }`. The landing page reads it through `useSchoolInfo({ public: true })` (query key `['school-info', 'public']`, stale after 24 hours) and `useLandingContent()`, which picks the language, applies fallbacks and works out each section's `show`. Other bands fetch their own public lists (`gallery-public`, `announcements-public`, `testimonials-public`, `careers-public`, `art-wall-public`).

**Saving.** Each Settings > Website panel calls `useLandingSection('<key>')` and saves only its slice with `PUT /api/school-info/landing`. The backend validates with `landingContentPatchSchema`, strips HTML from free text in `sanitiseLandingPatch`, and shallow-merges section by section. No `school_info` row yet returns 409 ("save General first").

**Which bands show.** Our Story, programmes, team and numbers follow `content.<section>.show`. Testimonials, artists and careers hide when their list is empty. Register shows only when `registration.enabled` is on AND a QR image is uploaded.

**Wave fill chain.** Each band's closing wave is painted in the NEXT visible band's colour. `LandingPage.tsx` works the order out once, near the top, as `after*Fill` constants. Order: hero, story, programmes, testimonials, notices, team, numbers, gallery, artists, register, enquiry, careers, Find Us, footer. The hero has no wave; `afterHeroFade` does that join. `FIND_US_FILL` is sky when Find Us shows and the footer colour when the school has no contact details at all (`hasLocationContent`); it feeds careers, or the enquiry form when there are no openings.

**Programme cards.** The school picks and orders one to six built-in cards (Settings > Website > Programmes), so the band must look right for every count. `LandingPage.tsx` lays them out as centred flex rows, not a grid: three to a row from `lg`, two from `md`, one on phones, so a short last row sits in the middle. Four cards go two by two in a `max-w-4xl` block (`featuresTwoUp`). `FeatureCard` is a wash tile with a white icon tile, a corner doodle chosen by feature key (`DOODLE` map: apple, puzzle, music note, heart, sun, star), and a tap-to-open detail line. The first card carries the Popular sticker and the fourth the Loved one, both on the top-left corner.

**Numbers band.** One to four numbers (students, staff, classes, rating; `resolveStats` drops any that are 0), set as a sentence of giant type straight on the wash, not as cards. Each `StatCounter` is one phrase: a Fredoka numeral that counts up on first view, a `CrayonStroke` swipe under it, and the label in lowercase beside it, one word per line, on the numeral's baseline (`.lp-last-baseline`). From `lg` a small doodle sits above the label. Colours and doodles per number are `STAT_COLORS` and `STAT_DOODLES` in `LandingPage.tsx`. Below `md` each phrase is its own full-width row with the numeral sized off the viewport (`min(26vw, 7rem)`), and the rows zig-zag: even ones hug the left edge, odd ones (`flip`) the right, with that number's doodle on the free side. From `md` the row wrapper is `display: contents` and the phrases are a centred `flex-wrap` line.

**Gallery, three layouts.** One list (`gallery-public`) and one lightbox (inline in `LandingPage.tsx`, `lightboxIndex` indexes the full list), laid out by width:

- below `md`: `GalleryBlinds`, the photos edge to edge as a stack of blinds. The first `MAX_SLATS` (6) photos are slats; one is open at 4:3 (the gallery crop shape, so it shows whole) and the rest are 4rem letterbox slivers with a number and caption. Tapping a sliver opens it and closes the open one, so the stack never changes height; tapping the open photo opens the lightbox. Photos past the sixth are reached through the "+N more photos" pill, which opens the lightbox on the first hidden one.
- `md` to `lg`: the horizontal snap strip with arrow buttons. Phones also get it while the gallery is empty, for the placeholder tiles.
- `lg` and up: the masonry columns.

The slats are joined the way landing bands are: each slat carries a CSS mask with scallop bumps along its top edge and a negative top margin of the same height (`SEAM`), so its bumps rise into the photo above. The last slat also has the bumps cut out of its bottom edge, so the section's real backdrop shows through rather than a painted white shape.

**Promise speech.** The old pink promise strip is gone (it vanished in dark mode: band, wave and the enquiry band above were all `wash-blush`). The promise is now said by Little seed: `PromiseSpeech` renders through the `footer` prop of the last band before Find Us (`CareersSection`, else `InquiryForm`), right before that band's wave. The bird hangs below the block and the wave, later in the DOM, paints over its lower part, so it peeks over the scallop; the bubble reads `promiseLine` with the `[bracketed]` words highlighted. The first time the block is 60% in view (`useFadeIn`, once per page load) the bird pops up grinning and tilts its head, the bubble opens from its tail at 0.7s and the three highlights swipe in from 1.25s; after 1.7s the bird settles to a smile and looks at the bubble (`gaze`). In dark mode it wears the nightcap like every other live mascot. Keyframes are the "Promise speech" block in `index.css`.

**Find Us postcard.** `LocationSection` is one airmail postcard (`.lp-airmail` stripes, tape on top, tilted -0.8deg from `md`). The Google embed is the picture on the left (below the address side on phones); the address side has the `PostcardStamp`, the address on ruled lines (`.lp-ruled`, links to a Maps search), hours and contacts, then Get directions (Maps directions URL) and Call us. Without a map the card is the address side only, `max-w-xl`. The postmark reads today's date and, from `operating_hours`, "Open now / Till 6:00 PM" or "Closed now / Opens Mon 7:30 AM", worked out on the school's clock (`SCHOOL_TIME_ZONE`), not the visitor's, and re-read every minute. With no hours it shows the school name and the date only.

**Registration QR.** The school uploads the QR code that opens its own enrolment form (Settings > Website > Registration QR: toggle + `PhotoUploadTile`, folder `registration`). It goes through the usual square crop and JPEG re-encode, which a QR survives. `RegisterSection` (`#register`, sky band, between the last white band and the enquiry form) shows it on a taped card. While it shows:

- hero buttons become **Register Now** (`#register`) + **Book a Tour** (`#contact`); otherwise Book a Tour + Our Programs
- the phone bar becomes **Register Now** + **Book a Tour**; otherwise Book a Tour + Schedule a Visit (mailto)
- the enquiry form right below (`InquiryForm`, prop `afterRegister`) swaps its heading from "Interested in enrolling?" to "Book a tour or ask a question" (`inquiryTourTitle` / `inquiryTourSubtitle`), so the two bands do not both pitch enrolment and the Book a Tour buttons land on a heading that says so

The app never reads the code: it is an image, and the link inside it is not stored anywhere. The QR opens the school's own form outside this app, so registrations made through it never reach the Inquiries page; only the enquiry form (`POST /api/inquiries`) does.

---

## Visual rules

Landing-only rules of the Warm Storybook design system (the shared tokens, fonts, cards and buttons are in `CLAUDE.md` under Design System).

- **Warm washes never fill a whole dark landing band**: a section that is butter or peach in light takes `dark:bg-wash-ocean` plus `<SectionBackdrop tint=... darkTint="ocean">`, and its lead-in wave carries `dark:fill-wash-ocean` (Our Story and Numbers do this). Give `SpotlightGlow` a `darkColor` (purple or cyan) whenever its light colour is yellow, since yellow over a night tint turns green or brown.
- **The hero has no scallop wave**: it melts into the next band through the `afterHeroFade` bottom gradient, so the hero-to-story join is seamless in both modes. Every other section join uses a visible scallop.
- Landing page section joins use `<Wave variant="scallop" fillClassName="fill-<next section colour>" />` — the wave is painted in the NEXT section's colour. Prefer `fillClassName` (Tailwind `fill-*` utilities follow the tokens) over literal `fill`. The wrapper carries the `lp-wave` class and a rule in `index.css` (`section:has(.lp-wave) + *`) pulls the next block up 1px so fractional device pixels on phones never show a hairline between wave and band. The scallop variant draws 6 bumps below `md` and 18 from `md` up so phones do not get a row of spikes.
- **Infinite decorative animations must be gated on visibility**: every element that runs an infinite CSS animation (floating doodles, star fields, hero mesh drift, shooting stars) only carries its animation class while `useInViewport(ref)` is true. Each running animation holds its own GPU layer even when scrolled far off screen, and iOS Safari evicts and silently reloads the page once too many pile up. `FloatingDoodle` and `StarField` already do this — wrap new decorative animation in them rather than adding raw `lp-float`/`lp-twinkle` classes. Never animate `background-position` on large elements (full repaint every frame); move a `::before` layer with `transform` instead, as the hero mesh gradient does.
- **Landing section depth stack**: every landing section is `relative lp-clip` (never `overflow-hidden`: `lp-clip` uses `overflow: clip`, which paints the same but does not create a scroll container, so the doodles' `animation-timeline: view()` parallax can reach the document) and starts with `<SectionBackdrop tint=... pattern=...>` holding its glows, watermark and ghost doodles, then `StarField`, then the mid `FloatingDoodle`s, then the `relative` content wrappers, then the `Wave` (whose wrapper is `position: relative` so it paints above the backdrop). Three depths: ghost (`<FloatingDoodle ghost>` — 2 to 3x size, 0.07 opacity, static, parallax `far`), mid (normal doodles, parallax `near`), near (cards). Everything in the backdrop is static tiled CSS; the only motion is the scroll-driven drift, which is compositor-only, md+, motion-safe and still gated on `useInViewport`. Headings use `<CrayonWord text={t('key')} color=... />` for the accent on the last word, one per section, in a bright that contrasts with the wash (never yellow on butter).
- **Dark mode keeps the starry galaxy**: mesh gradient + purple/teal/pink glows + `StarField` behind the landing hero and inside sky-tinted bands; faint stars across the portal; inside the admin welcome banner only.

---

## Gotchas

- **A new `landing_content` section must be added in every one of these, or it silently does nothing:** `packages/types` (interface + `LandingContent`), backend zod schema + `landingContentPatchSchema` + `sanitiseLandingPatch`, frontend `DEFAULT_LANDING_CONTENT` + `mergeLandingContent`, `useLandingContent`, a `Website*Section` panel, `NAV_SECTIONS` + `renderContent` in `SettingsPage`, translations (EN + MS), and tests on both sides. Zod **strips unknown keys**, so a section missing from the patch schema saves as a 200 with a "saved" toast and stores nothing. The same happens if the frontend is deployed ahead of the backend.
- **Adding or hiding a band means fixing the fill of the band before it.** `afterArtFill` feeds two waves (the gallery's own wave when there is no artwork, and the artists wave); miss one and that join shows the wrong colour only for schools in that state.
- **A band that draws its own closing wave must have no bottom padding.** The gallery used `py-20` and left an 80px strip of white between its wave and the next band whenever there was no artwork. It is now `pt-20` plus `pb-20` only when the artists band follows.
- **The hero button row fits two pills.** The text column is about 464px at `lg` and 592px at `xl`; three pills wrap or overflow. Swap labels and targets instead of adding a third.
- **The navbar is already full at `md`** (four links, two toggles, Admin Login). Check 768px before adding a link.
- **`bg-white` is warm (`#FFFAF5`) in light mode and pure white in dark.** An uploaded image with its own white background shows as a paler square on a card. `mix-blend-multiply` on the `<img>` tints it to the card (see `RegisterSection`).
- **The QR tile stays light in dark mode on purpose:** a QR code needs a light quiet zone to scan. Tilting the card is safe; a QR scans at any angle.
- **Anchor targets rely on `pt-24`, not scroll-margin.** The sticky navbar is about 81px tall, so a band without that top padding lands with its heading under the navbar. Whatever sits in the first 81px (the top of a corner doodle) is covered right after a jump.
- **Fade-in wrappers (`useFadeIn`) stay at `opacity-0` until the band scrolls into view.** In a headless screenshot, scroll to the band first or its content looks missing.
- **Never put a hover transform on the element that carries `lp-fade-up`.** The animation runs with fill mode `both` and ends on `transform: translateY(0) scale(1)`, which keeps overriding any transform on that element after it finishes (checked: an inline `translateY(-8px)` on it computes to the identity matrix). The programme cards' `hover:-translate-y-2` was dead for this reason. Put the entrance class on a wrapper and the hover lift on a child, as `FeatureCard` does.
- **Programme cards stay the same height in a row by reserving two lines for the description** (`md:min-h-[3.25rem]`), not by stretching: the row is `items-start` so opening one card does not stretch its neighbours. A description that runs to three lines at `md` or wider would break the row again.
- **Card doodles are sized per doodle, not uniformly.** The doodles are drawn on 32, 48 and 60 unit grids with a 2 unit stroke, so one shared pixel size gives the sun and heart a much heavier line than the puzzle or the note. `DOODLE` in `FeatureCard.tsx` holds a size and offset for each; keep the drawing above 100px from the card top, where the chevron button starts.
- **The mascot cursor's size and hotspot change together.** `.cursor-mascot` in `index.css` is two data-URI SVGs (resting, and grinning over clickables), each with `width`/`height` inside the URI and a hotspot pair after it. The hotspot is in image pixels and must stay on the beak, viewBox point `16 18.75`: hotspot = `(x + 2) * size / 36`, `(y + 3.75) * size / 36`, so 48px gives `24 30`. Resize one without the other and clicks land beside the beak. Change both rules, and leave the archived `.cursor-bear` rules alone. Browsers drop a cursor image above 128px, and swap any cursor above 32px for the plain arrow while it overlaps the window edge.
- **`PromiseSpeech` must sit inside a band, right before that band's `Wave`.** The bird is hidden by paint order alone: the wave wrapper is positioned and comes later in the DOM. Rendered anywhere else, or given a z-index, the whole bird shows on top of the scallop. The band drops its `mt-16` before the wave when it has a footer, because the speech block brings its own spacing.
- **The bird's offsets are tied to the scallop.** `bottom-[-100px] md:bottom-[-96px]` assume the 88px wave SVG with bump tops 55px down; it sits in a trough, so a little of the bow shows between bumps. Change the wave's height or path and the bird either floats free or sinks out of sight.
- **The bubble highlights are a `::before` at `z-index: -1` inside an `isolation: isolate` span.** Without the isolate they slip behind the bubble's white background whenever the bubble has no transform, which is exactly the reduced-motion case.
- **Open or closed is computed in `Asia/Kuala_Lumpur`.** A visitor abroad still sees the school's own state. `schoolClock` uses `hourCycle: 'h23'` so midnight is 0, not 24.
- **Postmark ring text shrinks to fit its arc** (`ringFontSize`): a long school name or BM string gets smaller instead of running past the ring. The postmark sits left of the stamp so it does not cover the school name on it.
- **The dark map is a filter, not a Google style.** `.lp-map-dark` inverts the iframe and turns the hues back; the embed URL has no dark mode of its own.
- **Design direction: niche and avant garde.** The user does not want any band to look like a popular vibe-coded template (card carousel with dots, bento grid, glass cards and the like). Build new layouts out of the page's own language (scallop joins, paper, washes, doodles), as `GalleryBlinds` does.
- **`GalleryBlinds` heights must stay absolute lengths.** The open and closed heights are `calc(min(75vw, 26rem) + SEAM)` and `4rem`; the height transition only interpolates because both resolve to pixels. A percentage or `aspect-ratio` there makes the slats jump instead of glide. The open and closing slat use the same easing, so the overshoot of one cancels the other and the stack's total height never moves.
- **A slat's mask is two or three layers that overlap by 1px** (scallop strip, solid body, and on the last slat the cut strip). Without the overlap a hairline of the photo below shows between the bumps and the body on fractional device pixels.
- **A shape that must match the section's paper is cut with a mask, not painted white.** The gallery band has a polka pattern, grain and a yellow glow in its bottom corner, so a flat white scallop laid over the photo would show as a paler shape against the tinted paper next to it.
- **The numbers line wraps differently per school and per language**, so nothing may sit between the phrases: a separator would strand at a line end. BM labels are longer ("kakitangan bertauliah"), a number can have three digits, and a fourth number (rating) can be on. Decoration rides inside each phrase instead (swipe, doodle).
- **`StatCounter` reserves the numeral's final width**: the real value is rendered at `opacity-0` (screen readers read it) and the counting copy is laid over it, `aria-hidden`. Without this the centred line reflows on every frame of the count-up and can re-wrap halfway.
- **The count-up observer watches the numeral, not the row wrapper.** From `md` the wrapper is `display: contents` and has no box, so an IntersectionObserver on it never fires.
- **On phones the numbers need the full width.** The first phone layout was a centred two-column stack at 72px; it read as a narrow, ragged list in a sea of wash and the user called it ugly (2026-10-05). The zig-zag rows replaced it.
- **The phone doodle hides itself by wrapping, not by a breakpoint.** The row is `flex-wrap` with a fixed `h-[1em]` and `overflow-hidden`; when phrase, gap and doodle do not fit (three digits, long BM label, 320px phones) the doodle wraps onto a second line and is clipped. The row height must stay exactly the phrase height (numeral box `0.8em` plus `pb-[0.2em]` for the swipe), or a sliver of the wrapped doodle shows or the swipe is cut. The row's `px-[0.1em]` is what keeps the swipe's side overhang from being clipped.
- **The numeral swipes are a deliberate exception to "one crayon accent per section"** (user chose the storybook sentence on 2026-10-05). They avoid blue on the first three numbers because the heading's swipe is blue, and avoid orange and yellow because those go brown over the dark ocean tint.
- **A new `school-media` folder needs no migration:** the storage policies are bucket-wide for signed-in users, and the bucket only accepts `image/jpeg` and the two video types, so anything uploaded must go through the crop and compress step.

---

## Open issues

- **A phone visitor cannot scan a code that is on their own screen.** Register Now takes them to the QR, and from there they need a second device, a screenshot, or their browser's long-press on the image. The fix is an optional form link in `landing_content.registration` (entered by the school next to the QR) shown as a button under the code. Not built: on 2026-10-04 the user asked for the QR to be presented only.
- No Register link in the navbar or the footer quick links; the hero button and the phone bar are the only entry points.
- The hours list on the postcard (and the footer) is English in BM too: `formatOperatingHours` hardcodes "Mon – Fri" and "Closed". The postmark already uses `Intl` for Malay day and month names.
- The notice cards in `LandingPage.tsx` still put `hover:-translate-y-0.5` on the same button as `lp-fade-up`, so by the gotcha above that small lift is presumably dead too (not checked in a browser; their hover shadow is unaffected).

---

## Change log

- 2026-10-04: Registration QR: `landing_content.registration`, Settings > Website > Registration QR, `RegisterSection` (`#register`), Register Now in the hero and the phone bar.
- 2026-10-04: Gallery no longer leaves a white strip under its closing wave when there is no artwork.
- 2026-10-04: While the register band shows, the enquiry form reads "Book a tour or ask a question" instead of "Interested in enrolling?" (user approved); unchanged when no QR is up.
- 2026-10-04: Programme cards redesigned: centred rows (no hole with five cards), equal heights, a corner doodle per card, round chevron button, stickers moved to the top-left, hover lift now works.
- 2026-10-04: Mascot cursor enlarged from 40px to 48px (hotspot `20 25` to `24 30`).
- 2026-10-05: Numbers band became a sentence of giant type (count-up numerals with crayon swipes, labels on the baseline) in place of the three white stat cards; `CrayonStroke` split out of `CrayonWord`.
- 2026-10-05: Numbers band on phones became full-width zig-zag rows with the doodle on the free side (was a centred two-column stack).
- 2026-10-05: Gallery on phones became `GalleryBlinds` (photos edge to edge, scallop joins); the strip stays for tablets. Gallery lightbox arrows moved inside the photo below `sm`, where they sat off screen.
- 2026-12-08: Find Us became an airmail postcard with a live postmark (open now, or when it opens next, in school time) and a dark-mode map; the pink promise strip became Little seed saying the promise over the scallop, popping up once on first view.
