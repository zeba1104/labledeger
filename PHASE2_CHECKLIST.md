# Phase 2 Test Checklist: every screen redesigned

Phase 2 rebuilt every screen from shared building blocks in `client/src/components/ui/`. The style rules are in `client/src/components/ui/README.md`. The red theme, dark mode and the circle transition from phase 1 are unchanged.

Start the app the same way as in [PHASE1_CHECKLIST.md](PHASE1_CHECKLIST.md) (section 0).

**Do every section twice: once in light mode and once in dark mode.** In each pass, look for:
- white boxes left behind in dark mode
- text you can't read
- borders that disappeared
- anything that overflows sideways

> Every sign-in adds a "LOGIN" line to the audit log. Creating, editing, moving or deleting samples while testing **changes the local database** (`server/data/labledger_db.json`). Copy that file first if you want to restore it afterwards.

---

## 1. Shared behaviour (applies everywhere)

- [ ] **1.1 Escape closes windows.** Open any window and press Esc.
  - ✅ Expect: it closes. With two windows open (sample details → Move sample), Esc closes only the top one.
- [ ] **1.2 Keyboard focus stays inside a window.** Open a window and press Tab repeatedly.
  - ✅ Expect: focus cycles inside the window and never jumps to the page behind it. When the window closes, focus returns to the button that opened it.
- [ ] **1.3 First field is focused.** Open "New sample".
  - ✅ Expect: the cursor is in the first field. There is no ring around the X button.
- [ ] **1.4 Grey focus outline.** Press Tab through buttons and inputs.
  - ✅ Expect: a grey outline, not a red one. Red now only means "main action" or "danger".
- [ ] **1.5 No browser pop-ups.** Delete, change a status, or trigger an error.
  - ✅ Expect: no browser `alert()` or `confirm()` boxes. You get a small message in the bottom-right corner, or an in-app confirmation window.
- [ ] **1.6 Phone windows.** At 375px wide, open any window.
  - ✅ Expect: it slides up from the bottom as a sheet.
- [ ] **1.7 Reduced motion.** Turn off Windows → Accessibility → Visual effects → Animation effects, then reload.
  - ✅ Expect: no animations anywhere. That includes spinners stopping, the scanner line, and windows popping open.

## 2. Sidebar and top bar

- [ ] **2.1 Grouping.** Look at the sidebar.
  - ✅ Expect: three groups: **Samples**, **Records**, **Lab**. The active page has a red bar on the left and a light-red background. The old badges ("IDs & QR", "Chain", …) are gone.
- [ ] **2.2 Team and Lab settings by role.** Sign in as each role.
  - ✅ Expect: "Team and roles" shows for Admin and Viewer only, and "Lab settings" for Admin only, the same as before.
- [ ] **2.3 Your card.** Look at the bottom of the sidebar.
  - ✅ Expect: your initials, name, role badge, and one line describing what your role can do.
- [ ] **2.4 Collapse.** Click "Collapse", then hover the icons.
  - ✅ Expect: dark tooltips with the page names. Collapse and expand are remembered after a reload.
- [ ] **2.5 Mobile drawer.** At phone width, tap ☰.
  - ✅ Expect: the drawer opens. Esc or a tap outside closes it.

## 3. Dashboard

- [ ] **3.1 Top section.** Look at the top half.
  - ✅ Expect: the same as phase 1: header, "Needs attention", 4 metric cards.
- [ ] **3.2 Sample journey.** Look at the 4 stage tiles.
  - ✅ Expect: each has a thin coloured bar. "View all" is a small link, not big text.
- [ ] **3.3 Samples by type.** Look at the type list.
  - ✅ Expect: a coloured dot and a bar per type.
- [ ] **3.4 Freezer status.** Look at the freezer panel.
  - ✅ Expect: a grey **"Demo data"** badge, because the readings are hardcoded.
- [ ] **3.5 Activity lists.** Look at Recent transfers and the Audit log.
  - ✅ Expect: tidy rows with status or action badges and dates.
- [ ] **3.6 Error message.** Stop the server (`Ctrl+C` in the server terminal) and reload the dashboard.
  - ✅ Expect: a red "Some dashboard data couldn't load" message with a **Retry** button. Start the server again and click Retry.

## 4. Sample registry

- [ ] **4.1 Table fits (bug fix).** At a 1440px-wide window with the sidebar open, look at the table.
  - ✅ Expect: the whole table fits, including the **Actions** column, with no sideways scrolling.
- [ ] **4.2 Filters.** Try the search box, the status dropdown, the type chips, Reset and Refresh.
  - ✅ Expect: all of them filter or reset the list as before.
- [ ] **4.3 Global search.** Type in the top-bar search.
  - ✅ Expect: you jump here and the list is filtered.
- [ ] **4.4 Table and Status board.** Switch between the two views.
  - ✅ Expect: on the board, dragging a card to another column changes its status, and a confirmation message appears.
- [ ] **4.5 Expand a row.** Click ▸ on a row.
  - ✅ Expect: the details panel opens.
- [ ] **4.6 Delete confirmation.** As Admin, click the trash icon.
  - ✅ Expect: a red confirmation window titled "Delete LAB-…?". **Cancel** keeps the sample. Only delete a test sample if you want to try Confirm.
- [ ] **4.7 Permissions.** Sign in as each role.
  - ✅ Expect: only Admin sees delete, and Viewer sees no edit, move or "New sample" buttons.
- [ ] **4.8 Phone width.** Look at the registry at phone width.
  - ✅ Expect: cards instead of a table.

## 5. Sample details, timeline, register form

- [ ] **5.1 Header.** Open any sample.
  - ✅ Expect: the header shows its name, ID, type, status, temperature and expiry.
- [ ] **5.2 Tabs.** Switch through the tabs.
  - ✅ Expect: Chain of custody, Transfers, Experiments and Audit trail, with counts. The ← → arrow keys also switch tabs.
- [ ] **5.3 QR code in dark mode.** Look at the QR code.
  - ✅ Expect: it stays black on white, so it can still be scanned.
- [ ] **5.4 Timeline tools.** Use the timeline filter chips, search and Oldest/Newest sort.
  - ✅ Expect: they all work.
- [ ] **5.5 Move buttons by role.** As **Viewer**, open a sample.
  - ✅ Expect: no "Move sample" buttons anywhere in the window, including the timeline. This was a bug before.
- [ ] **5.6 Register form.** Open "New sample".
  - ✅ Expect: two columns (one on phones). The box and slot picker shows free slots. Saving shows **confetti** and a "saved" message.
- [ ] **5.7 Edit.** Edit an existing sample.
  - ✅ Expect: the button says "Save changes".

## 6. Storage map, scanner, labels

- [ ] **6.1 Storage map.** Look at the map.
  - ✅ Expect: a breadcrumb of the location, box chips, and a slot grid. Filled slots are coloured by sample type, and there is a legend underneath.
- [ ] **6.2 Slot inspector.** Hover or Tab onto a filled slot, then click **View sample**.
  - ✅ Expect: the inspector shows that sample, and "View sample" opens it. Before, the inspector went blank before you could click.
- [ ] **6.3 Empty slot.** As Admin, Researcher or Technician, click an empty slot.
  - ✅ Expect: the register form opens with that slot already filled in.
- [ ] **6.4 Add storage (bug fix).** As Admin, click **Add storage**.
  - ✅ Expect: the **Parent** list shows rooms, freezers, shelves and racks, and typing in the name field no longer wipes the form.
- [ ] **6.5 QR scanner.** Click **Scan**.
  - ✅ Expect: a dark viewfinder in both themes, "Simulate scan" with a sample picked, and manual lookup with Enter.
- [ ] **6.6 Camera (fixed).** Click "Start camera" and allow access.
  - ✅ Expect: the webcam shows. Closing the window turns the camera light off. Before, the camera could never start.
- [ ] **6.7 Label formats (fixed).** Open **Print labels** and switch between **Cryo tube** and **Box / rack**.
  - ✅ Expect: clearly different layouts. Tube labels are small, three per row. Box labels are large, with location, quantity and expiry. Labels stay black on white in dark mode.
- [ ] **6.8 Printing.** Press **Print** with 6 or more labels selected.
  - ✅ Expect: the print preview shows all labels across pages, not cut off.

## 7. Transfers, experiments, audit

- [ ] **7.1 Transfer rows.** Look at the Transfer log.
  - ✅ Expect: each row shows the sample, the old location crossed out → the new location, who moved it, the custodian, the reason, a status badge and the date.
- [ ] **7.2 Initiate transfer.** Open the form, then press Esc.
  - ✅ Expect: the form opens, Esc closes it, and creating a transfer shows a success message.
- [ ] **7.3 Approval workflow.** Test it in this order:
  - Sign in as **Technician** (or Researcher) and initiate a transfer.
    - ✅ Expect: the message says **"Sent for approval"**. The row shows "Pending approval", "Requested by", and the source location *not* crossed out. The sample's location (registry or storage map) has **not** changed.
  - Try a second transfer for the same sample.
    - ✅ Expect: it's refused with "already has a transfer waiting for approval".
  - Sign in as **Admin** and open the Transfer log.
    - ✅ Expect: a yellow banner "1 transfer waiting for approval" with **Show pending**, plus **Reject** and **Approve** buttons on that row.
  - Click **Approve**.
    - ✅ Expect: "Transfer approved" appears, the row becomes "Completed / Approved by …", and the sample's location now shows the new place.
  - Create another request as Technician, then **Reject** it as Admin.
    - ✅ Expect: a red confirmation window appears, the row becomes "Rejected" with the destination crossed out, and the sample does **not** move.
  - As **Admin**, initiate a transfer yourself.
    - ✅ Expect: it completes straight away, because an admin doesn't need to approve their own move.
  - Open **Audit history**.
    - ✅ Expect: `Request transfer`, `Approve transfer` (green) and `Reject transfer` (red) entries.
  - Open the sample in its details window.
    - ✅ Expect: pending and rejected requests show in the **Transfers** tab, but **not** in the Chain of custody timeline, which only shows moves that happened.
- [ ] **7.3b Move sample opens the form (bug fix).** In the registry, click the ⇄ icon on a row, or click "Move sample" in a sample window.
  - ✅ Expect: you're taken to the Transfer log and the form opens with that sample already selected. Before, nothing visible happened.
- [ ] **7.4 Experiments.** Look at an experiment entry.
  - ✅ Expect: the title, protocol, author with a role badge, linked sample chips (clicking one opens that sample), results in a green box, and tags.
- [ ] **7.5 New experiment.** As Admin or Researcher, open the form.
  - ✅ Expect: the sample picker is a searchable checklist showing "N selected".
- [ ] **7.6 Audit history.** Look at the log rows.
  - ✅ Expect: coloured action badges, the person with a role badge, the record ID, and the time. Value changes appear in a grey code box. **Export CSV** downloads a file.

## 8. Team, settings, sign-in, loading

- [ ] **8.1 Team table.** Look at the team members.
  - ✅ Expect: avatar, name and email, department, role, and joined date. Admins can change roles from a dropdown and see a message afterwards. Viewers see role badges only.
- [ ] **8.2 Role permissions.** Scroll down to the permissions table.
  - ✅ Expect: a table with a green ✓ or a grey – for each role.
- [ ] **8.3 Add member.** As Admin, open the form.
  - ✅ Expect: Generate or Custom password, with show/hide, copy (shows a "copied" message) and "New password". **Only enrol a member if you want to test it**, because it adds a real user.
- [ ] **8.4 Lab settings.** Open Lab settings.
  - ✅ Expect: the ID prefix preview updates as you type. Save shows a success message.
- [ ] **8.5 Sign-in window.** Sign out and open the sign-in window.
  - ✅ Expect: 4 demo-account buttons in a 2×2 grid with role badges, a show/hide password toggle, and a full-width "Sign in" button. A wrong password shows a red message.
- [ ] **8.6 Loading screen.** Reload the page.
  - ✅ Expect: a red flask mark with a spinner and "Loading LabLedger…".

## 9. Landing page

- [ ] **9.1 Hero.** Look at the top of the landing page.
  - ✅ Expect: no floating blobs, glows or compliance badges.
- [ ] **9.2 Signed-in button.** While signed in, open Account menu → Product tour.
  - ✅ Expect: the hero button says **"Go to your workspace"** and takes you back. Before, it offered "Sign in" to a signed-in user.
- [ ] **9.3 Sections.** Scroll through the page.
  - ✅ Expect: 6 feature cards, a 5-step "How it works", 4 role cards matching what each role can actually do, and a simple footer.
- [ ] **9.4 Phone width.** Look at 375px.
  - ✅ Expect: the header fits, and the drawer opens and closes with Esc.

## 10. Build

- [ ] **10.1 Build.** Run `cd client` then `npm run build`.
  - ✅ Expect: "✓ built". The CSS is now about 59 KB (was 95 KB) and the JS about 355 KB (was 425 KB).
- [ ] **10.2 Console.** Press F12 → Console while clicking through every screen.
  - ✅ Expect: no red errors. If you see `useToast must be used inside <FeedbackProvider>` right after editing files, it's a dev-server hot-reload glitch; reload the page.

---

## Open items (need a decision, not bugs in phase 2)

1. ~~Transfer approval~~: **done.** Researcher and Technician transfers now wait for Admin approval. The rules are in `server/src/routes/transferRoutes.js` (new `PUT /api/transfers/:id/reject` endpoint). Existing transfers in the database are unchanged.
2. **Demo login buttons.** They are still on the sign-in window, and the README still lists the demo passwords. That's fine for a class demo; remove both before any real use.

## Files changed in phase 2

- **New:**
  - `client/src/components/ui/*`: Button, Modal, Field, Badge, Card, PageHeader, EmptyState, Tabs, Spinner, Feedback, Logo, README
  - `client/src/lib/statusStyles.js`
- **Rewritten:**
  - layout: Sidebar
  - Dashboard and OnboardingScreen
  - samples: SamplesList, SampleDetailsModal, SampleFormModal
  - common: ChainOfCustodyTimeline, ChemicalMixingLoader
  - storage: StorageMap, StorageNodeModal
  - qr: QRScannerModal, PrintLabelSheetModal
  - TransferLogView, ExperimentNotesView and AuditHistoryView
  - team, settings and auth: TeamManagement, LabSettings, LoginModal
- **Edited:** `App.jsx`, `index.css` (trimmed to the rules still used), Navbar (focus colours).
- **Deleted:** `client/src/components/auth/RegisterModal.jsx` (it was never used).
