# Phase 3 Plan: 3D Sections and Layout Redesign

**Goal:** premium, professional, minimalist: clean and attractive.

**Rule of thumb:** 3D only where it helps people understand *physical space* (freezers, racks, boxes, tubes). Everything that is data-heavy (tables, forms, logs) stays flat and gets *better layouts* instead. A little 3D used well looks premium; 3D everywhere looks like a toy and slows the app down.

**Status:** the recommended set is **built**:
- the storage 3D explorer (A1 #1)
- the landing hero (A1 #2)
- the sample tube (A1 #4)
- the server items S1–S5 (S6 is covered by Express's default ETags)

See [PHASE3_CHECKLIST.md](PHASE3_CHECKLIST.md).

The **layout changes in Part C are built too**:
- all 18 sections, except the full-page sample view
- server L1 (search)

See [PHASE3_LAYOUT_CHECKLIST.md](PHASE3_LAYOUT_CHECKLIST.md).

Since then these are built too:
- page URLs and the full-page sample view at `/samples/:id`
- L2 server paging for samples and audit, and L5 bulk status
- A1 #3 (3D slot picker), #5 (scroll story) and #6 (scanner tube)

Not built, by choice:
- L3, because the existing status filter covers it
- L6 (per-section settings save)
- A1 #7 (3D freezer icons on the dashboard)

---

## Part A: Sections to redesign in 3D

**Priority scale:** ★★★ = do first (big value), ★★ = good addition, ★ = optional polish.

### A1. User side (front end)

| # | Section | 3D idea | Why it's worth it | Priority | Effort |
|---|---|---|---|---|---|
| 1 | **Storage map**: freezer explorer | A real 3D freezer you can open, as described below | This is the app's core idea (Room → Freezer → Shelf → Rack → Box → Slot), and 3D makes "where is my sample?" instantly clear | ★★★ | L |
| 2 | **Landing page hero** | A slowly rotating cryo-box with a few tubes (sample-type colours), tilting slightly towards the cursor. Sits to the right of the headline | First impression, and it shows what the product does without words | ★★★ | M |
| 3 | **Register sample → slot picker** | Pick the slot by clicking it in a small 3D box view (the 2D grid stays as the default tab) | Placing a tube in the right slot is the most error-prone step | ★★ | M (reuses #1) |
| 4 | **Sample details header** | A small 3D tube: cap colour = sample type, liquid level = remaining quantity, QR label on the tube | Premium detail, and the "how much is left" level is genuinely useful | ★★ | M |
| 5 | **Landing "How it works"** | One tube travels through the 5 steps as you scroll (register → store → move → experiment → audit) | A memorable storytelling moment; landing page only | ★ | L |
| 6 | **QR scanner** | A 3D tube rotates to its label while scanning, and the tube "drops" into place on success | Delight only | ★ | S |
| 7 | **Dashboard freezer status** | Small 3D freezer icons showing fill level and an open/closed state | Nice, but the data is still demo data (see B4) | ★ | M |

**How the storage map explorer (#1) works:**
- **Room view:** freezers stand in the room, each with a fill gauge.
- **Click a freezer:** the door swings open and the camera glides in to show the shelves and racks.
- **Click a rack:** boxes slide out.
- **Click a box:** a top-down 3D tube grid. Tubes are coloured by sample type; empty slots are hollow.
- **Hover a tube:** a tooltip appears. Click opens the sample.
- **2D / 3D toggle:** the current 2D grid stays available as a toggle.

**Where we will NOT use 3D** (it would hurt usability): tables (registry, team, audit), forms, transfer log, experiments, settings, sign-in. These get the layout changes in Part C instead. Cards and buttons may get *subtle depth*: soft layered shadows and a 2–3° hover tilt on landing cards only. That's done with CSS, not WebGL.

### A2. Server side (back end) work needed for 3D

The 3D views need data the server doesn't store yet. Today only boxes have a grid size (`gridRows`/`gridCols`). Freezers, shelves and racks have no position, order or size, and samples have no container size.

| # | Change | Where | Needed for |
|---|---|---|---|
| S1 | **Layout fields on storage nodes:** `order`, and `layout` (e.g. freezer `{ shelves: 4, style: 'upright' \| 'chest' }`, shelf `{ racks: 3 }`, rack `{ slots: 4 }`) | `storageRoutes.js` (create/update), `seedData.js`, a one-time migration for `labledger_db.json` | A1 #1 and #3: placing shelves, racks and boxes in 3D |
| S2 | **One "3D scene" endpoint:** `GET /api/storage/freezer/:id/scene` returns the freezer → shelves → racks → boxes → tubes tree in **one** response (type, status, position, expiry per tube) | `storageRoutes.js` | A1 #1, so the 3D view doesn't fire dozens of requests |
| S3 | **Occupancy summary:** `GET /api/storage/summary` returns used / total slots for every freezer and box | `storageRoutes.js` or `statsRoutes.js` | Fill gauges in A1 #1 and #7 |
| S4 | **Container size on samples:** `containerVolume` + unit (e.g. 2 ml cryovial) and unit conversion (µl ↔ ml) | `sampleRoutes.js`, the sample form, a migration | Liquid level in A1 #4 |
| S5 | **Update-storage endpoint:** `PUT /api/storage/nodes/:id` (today you can only create or delete) | `storageRoutes.js` | Letting admins arrange the layout from the 3D view |
| S6 | **Performance:** ETag / short cache on the scene and summary endpoints | `server.js` middleware | Smooth 3D on slow lab PCs |
| S7 | *(Optional)* **Real freezer temperatures:** a `POST /api/telemetry` endpoint and a readings collection | New route | Replacing the "Demo data" freezer panel; only if real sensors exist |

### A3. 3D technical approach (decide before building)

- **Library:** Three.js through **@react-three/fiber** + **@react-three/drei**. Fiber v8 is the line that supports React 18 (v9 needs React 19); check exact versions when installing.
- **Models:** build tubes, boxes, racks and freezers from simple shapes in code ("procedural"), **not** downloaded 3D files. This keeps the download tiny, makes colours follow the light/dark theme, and fits the minimalist look.
- **Loading:** lazy-load the 3D code only on pages that use it, so the rest of the app stays fast. The 3D library adds roughly 150–250 KB gzipped, so it must not load for every page.
- **Performance:**
  - render only when something changes (`frameloop="demand"`)
  - cap pixel density on high-DPI screens
  - use instanced meshes for 81-slot boxes
- **Accessibility:** every 3D view has a 2D equivalent (the 2D grid stays). It respects "reduced motion" (no camera flights, instant cuts) and is keyboard-navigable.
- **Fallback:** if WebGL isn't available, show the 2D view automatically.
- **Look:** soft studio lighting, matte materials, one accent (brand red) for selection, and a neutral grey environment. No neon, no glow.

---

## Part B: Look and feel rules for "premium minimalist"

These apply to every layout change in Part C.

1. **Fewer boxes.** Use whitespace and dividers instead of cards inside cards. One card level per section at most.
2. **Spacing scale:** stick to 8 / 16 / 24 / 32 / 48. Sections are 32px apart and card padding is 24px.
3. **Typography:**
   - Use 3 text sizes per screen at most (title / body / caption).
   - Headings use tighter letter-spacing.
   - Optionally use a display font for page titles (e.g. Inter Tight or Geist).
4. **Colour:** grey neutrals carry 95% of the UI. Red appears only for the main action, selection and danger, so it stays meaningful.
5. **One primary button per screen.** Other actions are secondary or move into a "⋯" menu.
6. **Depth instead of borders:** soft two-layer shadows on raised surfaces (menus, drawers, the 3D canvas frame), and hairline borders everywhere else.
7. **Motion:** 150–250 ms ease-out, and only on things that change: drawer slide, row expand, 3D camera.
8. **Density toggle** on data-heavy screens (comfortable / compact).
9. **Content width:** forms and reading text max out at about 720px, and data screens use the full width.

---

## Part C: Sections that need layout changes

### C1. User side: public and shared

| # | Section | Today | New layout | Priority | Effort |
|---|---|---|---|---|---|
| 1 | **Landing hero** | Centred text and one button | **Split hero:** headline, subtext and two buttons on the left; the 3D box (A1 #2) on the right. On mobile it stacks, with a still image instead of 3D | ★★★ | M |
| 2 | **Landing sections** | 6 feature cards, 5 steps, 4 role cards, footer, all equal weight | <ul><li>**Rhythm:** a 3-feature highlight band with large icons and lots of air, then "How it works" as a horizontal scroll story (A1 #5), then roles in one compact row.</li><li>**Ending:** a closing CTA band and a slim footer.</li><li>**Trim:** remove repeated copy.</li></ul> | ★★ | M |
| 3 | **Sign-in** | A window over the landing page | A **dedicated sign-in page**: a brand panel on the left (calm illustration or the 3D box) and the form on the right. Demo-account buttons in a collapsible "Try a demo account" section | ★★ | S |
| 4 | **Loading screen** | Spinner and text | Logo mark with a thin progress line; under 300 ms show nothing at all (avoids a flash) | ★ | S |

### C2. User side: signed-in workspace

| # | Section | Today | New layout | Priority | Effort |
|---|---|---|---|---|---|
| 5 | **App shell: top bar** | Search box, toggle, Scan, New sample, role pill, avatar | <ul><li>**Search:** becomes a **⌘K command palette** (search samples, jump to pages, run actions) behind a search button.</li><li>**Role pill:** moves into the avatar menu.</li><li>**Toggle:** stays.</li><li>**Result:** the bar holds 4 items instead of 7.</li></ul> | ★★★ | M |
| 6 | **App shell: sidebar** | 3 groups with labels, profile card at the bottom | Narrower (232px), with group labels as subtle dividers. Profile moves to a compact footer row (avatar, name, ⋯). Collapsed mode shows icon-only | ★★ | S |
| 7 | **Dashboard** | Header, attention list, 4 metrics, journey, types, freezers, transfers, audit (8 blocks) | <ul><li>**Cut to 5 blocks:**<ol><li>Greeting and the primary action.</li><li>A row of 4 metrics.</li><li>A "Needs attention" inbox: expiring samples **plus pending transfer approvals**.</li><li>Inventory: journey and types merged into one card with a switch.</li><li>Activity: transfers and audit as one feed with a filter.</li></ol></li><li>**Freezer status:** becomes a small card that links to the 3D storage map.</li></ul> | ★★★ | M |
| 8 | **Sample registry** | Table with filters, and a details window on click | <ul><li>**Master–detail:** the table on the left and a **slide-in side panel** with the sample details on the right. You stay in the list and can arrow up and down through samples.</li><li>**Table:** sticky header, a column picker, and a density toggle.</li><li>**Bulk actions:** a bar for print labels, move and change status.</li><li>**Filters:** saved filter chips such as "Expiring", "In transit" and "Mine".</li></ul> | ★★★ | L |
| 9 | **Sample details** | Large window with 4 tabs | <ul><li>**Container:** becomes the side panel from #8, with a full-page version for deep links and QR scans.</li><li>**Header:** the 3D tube (A1 #4), the name, ID and status, and the actions.</li><li>**Body:** an "Overview" section, then the timeline.</li><li>**Tabs:** the Transfers / Experiments / Audit tabs become sections below.</li></ul> | ★★★ | M |
| 10 | **Register / edit sample** | One long 2-column form | A **3-step form**: 1) What (name, type, quantity, donor) → 2) Where (2D grid or 3D slot picker, A1 #3) → 3) Review and save. A progress bar sits at the top | ★★ | M |
| 11 | **Storage map** | Breadcrumb, box grid, inspector, room list | A **three-pane workspace**: a location tree on the left (rooms › freezers › shelves › racks › boxes), the **3D / 2D view** in the centre (A1 #1), and the inspector on the right (slot or sample details, occupancy, actions). It fills the full height, with no page scrolling | ★★★ | L |
| 12 | **Transfer log** | A single list | Tabs: **Approvals** (an inbox for admins, with approve/reject inline), **All transfers** (grouped by day) and **My requests**. Rows get a compact "from → to" chip style | ★★ | M |
| 13 | **Experiment notes** | Stacked entries | **Two panes:** the experiment list on the left (title, date, status) and the reading view on the right (protocol, linked samples, notes, results). "New experiment" opens a full-height side panel | ★★ | M |
| 14 | **Audit history** | A list of rows | A **dense log table**: time · person · action · record · summary. Filters live in a collapsible left rail (date range, action, person, record). Rows are grouped by day, and clicking one opens a side panel with the before/after diff | ★★ | M |
| 15 | **Team** | Members table, permissions table, enroll window | Tabs: **Members** (table with search; role changes in a ⋯ menu instead of an always-visible dropdown) and **Roles and permissions** (the matrix). "Add member" becomes a side panel | ★ | S |
| 16 | **Lab settings** | One long card | A **settings layout** with a sub-navigation on the left (General · Sample IDs · Sample types · Storage · Notifications) and one focused section at a time on the right, with save per section | ★ | S |
| 17 | **QR scanner** | A window | **Full-screen on phones** (camera fills the screen, controls at the bottom), and a centred window on desktop | ★★ | S |
| 18 | **Print labels** | A window with a preview | A real **print preview** at page scale with page breaks, and a format and paper-size picker | ★ | S |

### C3. Server side changes needed for the layout changes

| # | Change | Needed for |
|---|---|---|
| L1 | `GET /api/search?q=`: one endpoint searching samples, people, boxes and experiments | ⌘K command palette (C2 #5) |
| L2 | Server-side **pagination, sorting and filtering** for `/samples` and `/audit` (`page`, `limit`, `sort`, `from`, `to`, `actor`) | Dense tables (C2 #8, #14); today the server returns everything |
| L3 | `GET /api/transfers/pending/count`, plus a `mine=true` filter | Approvals tab and the dashboard inbox (C2 #7, #12) |
| L4 | `GET /api/samples/:id` by ID **or** sample ID (one route) | Deep links and the full-page sample view (C2 #9) |
| L5 | Bulk endpoints: `POST /api/samples/bulk-status`, `POST /api/transfers/bulk` | Registry bulk actions (C2 #8) |
| L6 | Settings split into sections: `PUT /api/stats/settings/:section` | Settings layout (C2 #16) |

---

## Part D: Suggested order of work

| Step | What | Why first |
|---|---|---|
| 1 | **Foundations:** layout rules from Part B, a side-panel (drawer) component, the command palette | Everything else reuses them |
| 2 | **Storage map:** three-pane layout + **3D explorer** + server S1–S3 | The flagship 3D feature and the app's core idea |
| 3 | **Registry + sample side panel + 3D tube** + server L2, L4, S4 | The screens people use most |
| 4 | **Landing split hero with the 3D box** + dedicated sign-in page | First impression for reviewers |
| 5 | **Dashboard inbox** + **Transfer approvals tab** + server L3 | Builds on the approval feature |
| 6 | Register form steps + 3D slot picker | Reuses the step 2 3D scene |
| 7 | Experiments, audit, team, settings layouts + server L1, L5, L6 | Lower traffic, simpler changes |
| 8 | Optional polish: scroll story, scanner animation, 3D freezer icons | Only if time allows |

**Rough size:** steps 1–5 are the "wow" set, about 2–3 weeks for two people. Steps 6–8 add about 1–2 weeks.

---

## Part E: Decisions needed before building

1. **Which 3D items?** Recommended: Storage map explorer (★★★) + Landing hero (★★★) + Sample tube (★★). Drop the ★ items unless there's spare time.
2. **Procedural shapes vs downloaded 3D models?** Recommended: procedural (smaller, theme-aware, minimalist).
3. **Sample details as a side panel instead of a window?** Recommended: yes (premium apps use list + side panel).
4. **Dedicated sign-in page instead of the window?** Recommended: yes.
5. **Display font for titles** (Inter Tight / Geist), or keep Inter everywhere?
6. **Deadline.** If it's tight, do steps 1–4 only.

## Part F: Risks

- **Performance on old lab PCs:** mitigated by lazy loading, render-on-demand and the 2D fallback.
- **Bundle size:** the 3D code loads only on the pages that use it.
- **Accessibility:** the 2D view always exists; 3D is an enhancement, never the only way.
- **Data migration (S1, S4):** existing freezers and samples get sensible defaults; the migration script is tested on a copy of `labledger_db.json` first.
- **Vercel:** the server changes need the server project redeployed.
