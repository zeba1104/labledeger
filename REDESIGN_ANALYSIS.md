# LabLedger: Pre-Redesign Analysis

This analysis was done on 2026-12-01 by running the app locally, clicking through every screen as Admin, and reading the code.

## 1. What the app is

LabLedger is a sample-tracking logbook for research labs. A lab uses it to register specimens and print QR labels for them. It records where each sample sits in storage (Room → Freezer → Shelf → Rack → Box → Position) and logs every move between freezers or people. Experiment notes link to the samples they used. Every action goes into an append-only audit log. There are four roles: Admin, Researcher, Technician and Viewer.

## 2. Stack and how to run it

| Part | Tech |
|---|---|
| Frontend | React 18 + Vite 5 + Tailwind 3, lucide-react icons, canvas-confetti. No router and no state library. |
| Backend | Express 4 (ESM), JWT auth, bcryptjs, node-cron, nodemailer, qrcode |
| Database | MongoDB Atlas when `MONGODB_URI` is set. Otherwise it falls back to `server/data/labledger_db.json`, held in memory and written to disk. |
| Deploy | Vercel. The client rewrites `/api/*` to a separate Vercel server project, and a daily cron calls the expiry alert. |

**Running locally** (Node 22 tested):
```
cd server && npm install && npm start      # http://localhost:5000  (health: /api/health)
cd client && npm install && npm run dev    # http://localhost:3000  (Vite proxies /api → :5000)
```
- No `.env` file exists, so the server uses the local JSON database and only simulates email (nodemailer jsonTransport). Nothing leaves the machine.
- `.claude/launch.json` was added so both servers can start from the Claude app.
- A production build works: 433 kB JS (106 kB gzip), 85 kB CSS. The console showed no errors on any screen.
- Demo logins are in the README. The login modal has 1-click demo buttons; they only fill in the form, and you still press "Authenticate".

## 3. Screens (what the redesign must cover)

There is no URL routing. `App.jsx` switches views with an `activeView` state, and all modals live at the App level.

| # | Screen | File | Lines | Contents |
|---|---|---|---|---|
| 1 | Landing / onboarding (public) | `components/OnboardingScreen.jsx` | 751 | Hero, 6 feature cards, 5-step "chain of custody", 4 role cards, footer |
| 2 | Login modal | `auth/LoginModal.jsx` | 296 | 4 demo-account buttons, email/password form |
| 3 | Dashboard | `dashboard/Dashboard.jsx` | 730 | Welcome banner, expiry alerts, 4 KPI cards, 4-stage pipeline, type distribution bars, freezer "telemetry" (hardcoded), recent transfers, audit stream |
| 4 | Sample Registry | `samples/SamplesList.jsx` | 846 | Table/kanban toggle, search, status and type filters, expandable rows, mobile card list, drag-and-drop status board |
| 5 | Sample details modal | `samples/SampleDetailsModal.jsx` + `common/ChainOfCustodyTimeline.jsx` | 373 + 477 | 4 tabs (custody timeline, transfers, experiments, audit), QR, metadata, a dark "forensic life cycle" panel |
| 6 | Register/Edit sample modal | `samples/SampleFormModal.jsx` | 492 | About 12 fields plus a box and slot picker; confetti on save |
| 7 | Storage Map | `storage/StorageMap.jsx` (+ `StorageNodeModal.jsx`) | 403 + 228 | Breadcrumb, box selector, 9×9 / 8×12 slot grid, slot inspector, room list |
| 8 | QR Scanner modal | `qr/QRScannerModal.jsx` | 277 | Camera HUD (getUserMedia), simulated scan select, manual ID lookup |
| 9 | Print labels modal | `qr/PrintLabelSheetModal.jsx` | 133 | Printable QR label sheet |
| 10 | Transfer Log | `transfers/TransferLogView.jsx` | 373 | Transfer list with from → to, custodian, approval; "Initiate Transfer" modal |
| 11 | Experiment Notes | `experiments/ExperimentNotesView.jsx` | 425 | Experiment cards with linked samples, results, tags; create modal |
| 12 | Audit History | `audit/AuditHistoryView.jsx` | 189 | Filterable log stream, JSON diff, CSV export |
| 13 | Team & Roles | `team/TeamManagement.jsx` | 638 | User table with inline role select, RBAC matrix, "Enroll member" modal with password generator |
| 14 | Lab Settings | `settings/LabSettings.jsx` | 189 | ID prefix and preview, sample types, lab name, PI |
| — | Shell | `layout/Navbar.jsx`, `layout/Sidebar.jsx` | 286 + 320 | Top bar (search with ⌘K, Scan QR, Register, role pill, user menu); collapsible sidebar and mobile drawer |
| — | Loader | `common/ChemicalMixingLoader.jsx` | 283 | Animated SVG flask shown on app load |

The frontend totals about 9,300 lines, and 20 of its files are components. The backend totals about 2,600 lines.

## 4. Role-based UI to preserve

The permissions live in `context/AuthContext.jsx`, and the backend enforces the same rules again in `server/src/middleware/auth.js`.

| Permission | Admin | Researcher | Technician | Viewer |
|---|---|---|---|---|
| Register / edit samples | ✓ | ✓ | ✓ | – |
| Delete samples | ✓ | – | – | – |
| Manage storage, team, settings | ✓ | – | – | – |
| Create transfers | ✓ | ✓ | ✓ | – |
| Approve transfers | ✓ | – | – | – |
| Write experiments | ✓ | ✓ | – | – |
| Export reports | ✓ | ✓ | ✓ | ✓ |

## 5. API surface (unchanged by a visual redesign)

`services/api.js` wraps everything. The endpoints are:
- `/api/auth`: login, register, me, users, users/:id/role
- `/api/samples`: CRUD, by-id/:sampleId, alerts/expiring, alerts/trigger-cron
- `/api/storage`: tree, box/:boxId, nodes CRUD
- `/api/transfers`: list, create, :id/approve
- `/api/experiments`: CRUD
- `/api/audit`: list and export (CSV)
- `/api/stats`: dashboard metrics and settings

Seed data has 9 users, 8 samples, 14 storage nodes (room/freezer/shelf/rack/box), 6 transfers, 3 experiments and about 53 audit logs.

## 6. Current design system

- **Look:** Crimson red (`#dc2626` / `#e11d48`) on white and slate, the Plus Jakarta Sans and JetBrains Mono fonts, heavy gradients, glows, pulsing dots, shimmer buttons and many animations.
- **Tokens exist but are barely used.** `styles/tokens.css` defines brand, surface, status, spacing, radius, shadow, motion and z-index variables, and it even has a `[data-theme="dark"]` block. Only Navbar and Sidebar use them, and only partly.
- **Colour is hardcoded everywhere.** All 20 of 20 component files contain hardcoded `red-*` or `rose-*` Tailwind classes, about 790 occurrences in total. The custom Tailwind palette `labred` is defined but used **0** times. `index.css` also hardcodes crimson as rgba and hex values in 9 rules.
- **Custom CSS classes** in `index.css`:
  - Used: `modal-shell`, `saas-card`, `card-base`, `btn-shimmer`, `status-chip-*`, `sidebar-*`, `hero-*`, `stepper-*`, and others.
  - Unused: `glass-nav`, `glass-panel`, `saas-input`, `status-chip-info` and `.delay-*`. The `.delay-*` classes also clash with Tailwind's own utility names.
- **Animations come from three places:** `tailwind.config.js` keyframes, `index.css` keyframes, and an inline `<style>` in the loader. Reduced-motion support covers only some of them.

## 7. Duplication a redesign should consolidate

These patterns are copied across files instead of shared:

| Pattern | Copies |
|---|---|
| Modal shell (backdrop, red gradient ribbon, close X, footer) | 9 files |
| Input and label class strings | about 45 copies |
| Page header (title, count pill, subtitle, CTA) | 7 views |
| Primary gradient button | about 10 |
| Search input | 6 |
| Filter toolbar | 4 |
| Empty state | 5 |
| Spinner | 4 |
| Toast banners | 6 |
| Status, role, action and type colour maps | separately defined in 5+ files |

**Suggested primitives:** `Button`, `Card`, `Modal` (with header and footer), `Field` / `Input` / `Select` / `SearchInput`, `Badge` / `StatusChip` / `RoleBadge` (one central colour map), `PageHeader`, `Toolbar`, `Tabs` / `SegmentedControl`, `EmptyState`, `Spinner` / `Skeleton`, `Toast`, `StatCard`, `DataTable`, `Logo`.

**Suggested hooks:** `useCountUp`, `useSpotlight`, `useFocusTrap`, `getExpiryInfo`.

## 8. Issues found while running and reading

**UX and visual**
- The Sample Registry table overflows horizontally at 1440px wide, so the Actions column is cut off.
- Modals don't close with **Escape**. You have to click the X.
- On mobile, the dashboard's "Quarantine" strip squeezes its text into a very narrow column.
- The visuals are very dense: almost every card has a badge, glow, gradient or animation, so nothing stands out. A dark "forensic" panel sits inside the light sample modal.
- Some copy is misleading:
  - The dashboard says "synchronized with MongoDB Atlas" even when it runs on the local JSON file.
  - The freezer "Cryogenic Telemetry" figures are hardcoded, not live.
  - "Recent Chain Relocations" isn't sorted by date.
- `alert()` and `confirm()` native dialogs appear in 5 files.

**Dead or broken code** (a good time to fix or remove)
- `auth/RegisterModal.jsx` is never imported.
- StorageMap declares drill-down state it never uses.
- AuditHistoryView has a `userFilter` that is never set.
- TransferLogView's `handleApprove` exists, but no button calls it, so the approve-transfer UI is missing.
- PrintLabelSheetModal's format toggle has no effect.
- The QR scanner opens the camera, but I found no QR-decoding library in the project, so real scanning relies on the simulator select or manual entry.
- Dashboard declares `useCountUp` inside its render body, which breaks React's hook rules.

**Security and hygiene** (not design, but worth knowing)
- The README, the server startup banner and `LoginModal` contain real-looking account emails and demo passwords. `.env.example` contains a default JWT secret.
- CORS allows `*`.

## 9. Suggested redesign approach

1. **Decide the new visual direction first:** palette, type, density, and whether to add dark mode.
2. **Rebuild the foundation.** Wire `tokens.css` into `tailwind.config.js` (for example `bg-brand`, `text-muted`, `bg-surface`) so colours change in one place. Delete the unused CSS.
3. **Build the shared primitives** from §7 in `components/ui/`.
4. **Migrate screens one at a time:** shell (Navbar and Sidebar) → Dashboard → Registry → Sample modals → Storage → Transfers / Experiments / Audit → Team / Settings → Landing and Login.
5. **Optionally add react-router,** so each view gets a real URL and back-button support. This matters for QR codes that should open a sample page.
6. **Keep `services/api.js`, `AuthContext` and the backend as they are.** A visual reframe doesn't need to touch them.
