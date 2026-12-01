# Layout Redesign Checklist (Phase 3, Part C)

Premium, minimalist layouts for every screen, as planned in [PHASE3_PLAN.md](PHASE3_PLAN.md) Part C. The 3D features have their own list in [PHASE3_CHECKLIST.md](PHASE3_CHECKLIST.md).

Start the app as in [PHASE1_CHECKLIST.md](PHASE1_CHECKLIST.md), section 0. **Restart the server**, because `/api/search` is new.

Check every section in **light and dark mode**, and at **375px** (Chrome F12 → device toolbar).

> **Data warning:** creating, editing, moving or deleting samples, and changing roles, changes `server/data/labledger_db.json`. Copy that file first if you want to restore it.

---

## 1. App shell

- [ ] **1.1 Top bar items:** look at the bar.
  - ✅ Expect: logo, a **"Search or jump to… ⌘K"** button, theme toggle, Scan, New sample and avatar. There is no role pill; the role is in the account menu with a coloured dot.
- [ ] **1.2 Command palette:** press **Ctrl+K** (⌘K on Mac), or click the search button.
  - ✅ Expect: the palette opens, the cursor is in the box, and it lists **Actions** (New sample, Scan, Initiate transfer, Switch theme) and **Go to** (pages).
- [ ] **1.3 Palette search:** type `0042`, then ↓/↑ and **Enter**.
  - ✅ Expect: sample LAB-2026-0042 is listed with its type and status, and opens in the side panel.
  - ✅ Expect: typing `freezer`, `pcr` or `anita` finds storage, experiments and people.
- [ ] **1.4 Palette closing:** press Ctrl+K again, or Esc.
  - ✅ Expect: the palette closes.
- [ ] **1.5 Palette by role:** sign in as a Viewer.
  - ✅ Expect: no "New sample" or "Initiate transfer" in the palette.
- [ ] **1.6 Sidebar:** look at the sidebar.
  - ✅ Expect: it is narrower (232px), with a compact profile row at the bottom (avatar, name, role). Hovering the row shows what the role can do. Collapse still works.

## 2. Sign-in and landing

- [ ] **2.1 Sign-in page:** sign out, then click **Sign in**.
  - ✅ Expect: a full **sign-in page**, not a pop-up. The 3D box panel is on the left (wide screens only) and the form on the right, with the email field focused.
- [ ] **2.2 Back:** click **Back**.
  - ✅ Expect: you return to the landing page.
- [ ] **2.3 Demo accounts:** click **Try a demo account**.
  - ✅ Expect: the 4 accounts appear. Picking one fills the form, and Sign in goes to the **Dashboard**, even if you were elsewhere before signing out.
- [ ] **2.4 Wrong password:** sign in with a wrong password.
  - ✅ Expect: a red "Sign-in failed" message.
- [ ] **2.5 Landing page:** scroll the landing page.
  - ✅ Expect: hero, highlights band (3 items), "Also included" list, "How it works" timeline (horizontal on wide screens, vertical on phones), roles row, closing band, slim footer.
- [ ] **2.6 "See how it works":** click it.
  - ✅ Expect: the page scrolls to the timeline, which isn't hidden under the header.

## 3. Dashboard (5 blocks)

- [ ] **3.1 Header:** look at the top.
  - ✅ Expect: greeting, "Lab overview" and role, with one red **New sample** button and secondary Storage map / Scan QR buttons.
- [ ] **3.2 Metrics:** look below the header.
  - ✅ Expect: 4 metric cards that count up when the page loads.
- [ ] **3.3 Needs attention:** switch the tabs.
  - ✅ Expect: tabs **All / Samples / Approvals** with counts. Samples lists the expired and expiring ones.
- [ ] **3.4 Approvals:** sign in as a Technician and request a transfer, then sign in as Admin.
  - ✅ Expect: it appears under **Approvals**. **Review** opens the Transfer log on its **Approvals** tab.
- [ ] **3.5 Nothing to do:** look at a lab with nothing pending.
  - ✅ Expect: a calm "All clear" message.
- [ ] **3.6 Inventory:** use the **Journey / By type** switch.
  - ✅ Expect: one card that switches view. Beside it is a compact **Freezer status** card with "Demo data".
- [ ] **3.7 Activity:** use the chips **All / Transfers / Audit**.
  - ✅ Expect: one feed of transfers and audit entries, newest first, filtered by the chips.

## 4. Sample registry

- [ ] **4.1 Saved views:** click the chips **All / Expiring soon / In transit / Registered by me**.
  - ✅ Expect: each shows a count, and they combine with the search, status and type filters.
- [ ] **4.2 Sorting:** click the Sample ID, Sample, Status and Registered column headers.
  - ✅ Expect: the list sorts up and down. The default is newest first.
- [ ] **4.3 Density:** switch **Comfortable / Compact**.
  - ✅ Expect: compact has tighter rows and no QR thumbnail, and it is remembered.
- [ ] **4.4 Sticky header:** scroll a long list.
  - ✅ Expect: the column headers stay visible under the top bar.
- [ ] **4.5 IDs fit:** at a 1440px window, look at the ID column.
  - ✅ Expect: full IDs (e.g. `LAB-2026-1007`), not cut off, and no sideways scrolling.
- [ ] **4.6 Bulk actions:** tick 2 or more rows.
  - ✅ Expect: a bar at the bottom with **N selected · Print labels · Change status · Clear**. Change status only shows for roles that can edit, and gives one summary message.
- [ ] **4.7 Previous / Next:** click a row.
  - ✅ Expect: the sample opens in a **side panel from the right**. **↑ / ↓** buttons and **"n / 8"** let you step through the list; **Alt+↑ / Alt+↓** do the same. Each step shows the right sample, never the previous one's details.

## 5. Register / edit sample (3 steps)

- [ ] **5.1 Stepper:** click **New sample**.
  - ✅ Expect: a stepper **1 What · 2 Where · 3 Review**.
- [ ] **5.2 Required fields:** click **Next** with empty fields.
  - ✅ Expect: errors on the fields, and you don't move on.
- [ ] **5.3 Slot picker:** on step **Where**, look at the grid.
  - ✅ Expect: occupied slots are coloured by sample type and can't be clicked. A free slot gets a red ring when picked, and the typed slot box stays in sync.
- [ ] **5.4 Review:** go to step 3.
  - ✅ Expect: a summary with **Edit** links back to each step. Submitting registers the sample, with confetti.
- [ ] **5.5 Empty-slot shortcut:** on the Storage map, click an empty slot.
  - ✅ Expect: the form opens with that box and slot already chosen.
- [ ] **5.6 Enter key:** press Enter in a text field on steps 1–2.
  - ✅ Expect: it goes to the next step and doesn't submit early.

## 6. Storage map

- [ ] **6.1 2D view:** switch to **2D**.
  - ✅ Expect: three panes: a **location tree** (rooms › freezers › shelves › racks › boxes, with counts), the slot grid, and the slot inspector (the inspector sits under the grid on medium screens).
- [ ] **6.2 Phone:** at phone width, look at the tree.
  - ✅ Expect: it becomes a collapsible "Locations" card.
- [ ] **6.3 3D view:** switch back to **3D**.
  - ✅ Expect: the explorer is unchanged, with the box chips above it.

## 7. Transfer log

- [ ] **7.1 Tabs:** look under the header.
  - ✅ Expect: **Approvals** (admins only, with a count), **All transfers**, **My requests**.
- [ ] **7.2 All transfers:** open that tab.
  - ✅ Expect: grouped by day (Today / Yesterday / date), with search and status filter.
- [ ] **7.3 Approvals:** open that tab as Admin.
  - ✅ Expect: inline Approve and Reject on each waiting transfer, as before.

## 8. Experiments, audit, team, settings

- [ ] **8.1 Experiments (wide screen):** open Experiment notes.
  - ✅ Expect: the list is on the left and the reading view on the right, and ↑/↓ moves through the list.
  - ✅ Expect: on a phone, tapping an item opens a side panel.
  - ✅ Expect: **New experiment** opens a side panel.
- [ ] **8.2 Audit table:** open Audit history.
  - ✅ Expect: a dense table grouped by day, with a filter rail on the left (search, action, person, from/to dates).
  - ✅ Expect: clicking a row opens a side panel with all details and before/after blocks, plus Previous / Next.
- [ ] **8.3 Team:** open Team.
  - ✅ Expect: tabs **Members / Roles and permissions**.
  - ✅ Expect: as Admin, the **⋯** menu on a row changes the role (Esc closes it).
  - ✅ Expect: **Add member** opens a side panel.
- [ ] **8.4 Settings:** open Lab settings.
  - ✅ Expect: a left sub-menu (General / Sample IDs / Sample types) showing one section at a time, each with Save. On phones the sub-menu becomes a switch at the top.

## 9. General

- [ ] **9.1 Escape:** press **Esc** in any side panel or window.
  - ✅ Expect: it closes, and focus returns to where you were.
- [ ] **9.2 Sideways scroll:** at 375px, check the 8 workspace screens.
  - ✅ Expect: no sideways page scroll on any of them (checked during development).
- [ ] **9.3 Console:** press F12 → Console and click through everything.
  - ✅ Expect: no red errors after a fresh reload.
- [ ] **9.4 Build:** run `npm run build` in `client/`.
  - ✅ Expect: it passes.

---

## What changed

- **New:**
  - `ui/Modal.jsx` → **Drawer** (side panel) variant
  - `layout/CommandPalette.jsx`
  - `auth/SignInPage.jsx`
  - server `routes/searchRoutes.js` (`GET /api/search`)
- **Rebuilt layouts:**
  - Navbar, Sidebar, Dashboard
  - SamplesList, SampleDetailsModal (now a side panel), SampleFormModal (3 steps)
  - StorageMap (2D three-pane), TransferLogView (tabs), ExperimentNotesView (two panes), AuditHistoryView (table + rail)
  - TeamManagement (tabs), LabSettings (sub-menu), OnboardingScreen (sections)
- **App.jsx:** sign-in page instead of the pop-up, the palette and its Ctrl/⌘K shortcut, sample Previous/Next list, the sidebar width, and back to the Dashboard after each sign-in.
- **Removed:** `auth/LoginModal.jsx`, replaced by the sign-in page.
- **Fixed along the way:**
  - the sample panel could briefly show the previous sample's data
  - the register form could replace a pre-filled box with the first box
  - IDs were cut off by 2px in the registry
  - the hero 3D box was cut off on narrow panels

## 10. Final items (paging, direct links, remaining 3D)

**Page URLs and direct links**
- [ ] **10.1 URLs follow the page:** click through the sidebar.
  - ✅ Expect: the address bar shows `/`, `/samples`, `/storage`, `/transfers`, `/experiments`, `/audit`, `/team` and `/settings`. Browser **Back / Forward** move between them.
- [ ] **10.2 Direct link:** open `http://localhost:3000/samples/LAB-2026-0042`.
  - ✅ Expect: the sample as a **full page**, with "Back to registry", title, badges and actions. The sidebar highlights Sample registry.
- [ ] **10.3 Open full page:** in the sample side panel, click the **⤢** button.
  - ✅ Expect: the full page opens at its own URL.
- [ ] **10.4 Copy link:** click the **🔗** button on the panel or the page.
  - ✅ Expect: the sample's link is copied, with a confirmation message.
- [ ] **10.5 Link while signed out:** while signed out, open a sample link, then sign in.
  - ✅ Expect: you land on **that sample**, not the dashboard. Signing out returns to `/`.
- [ ] **10.6 Bad links:** open `/samples/LAB-9999-0000`, then `/anything-else`.
  - ✅ Expect: "Sample not found" with a way back, and the unknown page redirects to the dashboard.

**Server-side paging and bulk status**
- [ ] **10.7 Registry pages:** look at the registry footer.
  - ✅ Expect: "Showing 1–N of N samples" with Previous / Next and page numbers. The saved-view counts and sorting come from the server, and changing a filter or sort goes back to page 1.
- [ ] **10.8 Audit pages:** go through the audit history.
  - ✅ Expect: 50 entries per page, with the person and date filters applied on the server. With the current data, page 1 shows 1–50 and page 2 shows the rest.
- [ ] **10.9 Bulk status:** select several samples and use **Change status**.
  - ✅ Expect: **one** request (`POST /api/samples/bulk-status`) and one message ("Updated n…"). A Viewer can't do it (403 from the server).

**Remaining 3D**
- [ ] **10.10 3D slot picker:** go to New sample → step **Where** and switch **2D / 3D**.
  - ✅ Expect: in 3D, a free slot shows a red ring on hover, and clicking it places a red ghost tube there and fills the slot box. Occupied tubes show their ID on hover and can't be picked.
  - ✅ Expect: dragging turns the box. The mouse wheel scrolls the form instead of zooming. Your 2D / 3D choice is remembered.
- [ ] **10.11 Scroll story:** on a wide screen, scroll through **How it works** on the landing page.
  - ✅ Expect: a 3D tube travels through the steps (label, stored in a box, moved to the other box, tilted with the liquid dropping, settled with a ring). The highlighted step matches, and phones keep the simple timeline.
- [ ] **10.12 Scanner tube:** open **Scan**.
  - ✅ Expect: a small tube turns beside the viewfinder. After a scan (try "Simulate scan") its cap takes the sample-type colour and it drops into place.
- [ ] **10.13 Reduced motion:** turn reduced motion on.
  - ✅ Expect: all of these stand still or jump instead of animating.

**QR codes with links**

Every sample's QR code now contains its link, `<CLIENT_URL>/samples/<ID>`. The server sets `CLIENT_URL` (see `server/.env.example`); it defaults to `http://localhost:3000`.

- [ ] **10.14 Startup regeneration:** start the server.
  - ✅ Expect: if any code is outdated, the log shows "🔗 Updated N sample QR code(s) to link to …". Existing samples get new codes automatically, and the old JSON and text formats are replaced.
- [ ] **10.15 Code contents:** open a sample and look at its QR code.
  - ✅ Expect: it is simpler than before, because it holds less data. Scanning it with any QR app shows `http://localhost:3000/samples/LAB-…`.
- [ ] **10.16 Pasted link:** in **Scan**, paste a sample link into "Or enter a sample ID" and click Look up.
  - ✅ Expect: that sample opens. Old codes still work: a JSON code, "LAB-2026-0001: …" text, or a plain ID.
- [ ] **10.17 Phone test on the same Wi-Fi:** set up and scan as follows.
  - Set `CLIENT_URL=http://<this-PC-IP>:3000` in `server/.env`.
  - Start the client with `npm run dev -- --host`.
  - Restart the server, so the codes regenerate with that address.
  - Scan a label with the phone camera.
  - ✅ Expect: the phone opens LabLedger. After sign-in it shows that exact sample.
- [ ] **10.18 Production:** on Vercel, set `CLIENT_URL=https://labledeger.vercel.app` in the **server** project's environment variables and redeploy.
  - ✅ Expect: the codes are regenerated on the next start.

> Printed labels from before this change still contain the old data. Reprint them from **Print labels** to get the link codes.

## Not done

Everything from the plan is built.
