# Phase 1 Test Checklist: "Clinical calm" layout, red brand and dark mode

Tick each box as you go. Under every test, **✅ Expect** describes what you should see when it works. If something looks wrong, note the screen, the theme (light or dark) and what you clicked.

---

## 0. Start the app

1. Open two terminals in the project folder.
2. Start the backend in the first:
   ```
   cd server
   npm start
   ```
3. Start the frontend in the second:
   ```
   cd client
   npm run dev
   ```
4. Open **http://localhost:3000** in Chrome or Edge.

Use Chrome or Edge first, because the circular animation needs the View Transitions API.

**Signing in:** click **Sign In to Portal**, then pick a demo account (for example Dr. Sarah Chen, Admin). The demo button only fills in the form, so press **Authenticate to Logbook** afterwards.

> Every sign-in adds one "LOGIN" line to the audit log in `server/data/labledger_db.json`. That's expected.

---

## 1. Theme on first load

- [ ] **1.1 System setting.** Set Windows to dark mode (Settings → Personalization → Colors → Choose your mode → Dark), clear the saved theme (see 2.6), then reload.
  - ✅ Expect: the app opens dark. Switch Windows to light and it opens light.
- [ ] **1.2 No flash.** Switch the app to dark and press **F5** a few times.
  - ✅ Expect: the page never flashes white before turning dark.
- [ ] **1.3 Follows Windows live.** With no saved choice (see 2.6), change the Windows mode while the app is open.
  - ✅ Expect: the app follows without a reload.

## 2. Theme toggle and transition

- [ ] **2.1 Where the toggle is.** Look for the pill switch with a sun or moon.
  - ✅ Expect: it's in the top bar after sign-in, to the left of **Scan**. It's also on the landing page header (desktop and mobile).
- [ ] **2.2 Circular reveal.** Click the toggle.
  - ✅ Expect: the new theme grows as a circle **from the toggle itself** until it covers the screen, in about 0.7 seconds.
- [ ] **2.3 Toggle animation.** Watch the toggle while you click it.
  - ✅ Expect: the knob slides with a slight bounce, and the sun and moon spin past each other.
- [ ] **2.4 Both directions.** Click again.
  - ✅ Expect: the same reveal, back to the other theme.
- [ ] **2.5 Remembered.** Choose dark, reload the page, sign out and back in.
  - ✅ Expect: it stays dark.
- [ ] **2.6 Reset to system.** Press F12 → Console, run `localStorage.removeItem('labledger_theme')`, then reload.
  - ✅ Expect: the theme follows Windows again.
- [ ] **2.7 Reduced motion.** Turn off Windows Settings → Accessibility → Visual effects → **Animation effects**, reload, and toggle.
  - ✅ Expect: the theme switches instantly, with no circle.
- [ ] **2.8 Fallback browser.** Press F12 → Console, run `document.startViewTransition = undefined`, then click the toggle.
  - ✅ Expect: a soft colour fade instead of the circle. Reload afterwards to undo.
- [ ] **2.9 Keyboard.** Press Tab until the toggle is focused, then press Enter or Space.
  - ✅ Expect: a visible focus ring, and the theme switches.
- [ ] **2.10 Screen reader label.** Inspect the toggle with F12.
  - ✅ Expect: `role="switch"`, `aria-checked`, and the label "Switch to dark mode" or "Switch to light mode".

## 3. Colours (original LabLedger red)

- [ ] **3.1 Brand red.** Look at primary buttons, active sidebar items, links, the logo and the favicon.
  - ✅ Expect: the same red as https://labledeger.vercel.app (`#dc2626`) in light mode. In dark mode it's a slightly brighter red (`#ef4444`) so it stays readable. Rose (`#e11d48`) still appears as the secondary accent where the original used it.
- [ ] **3.2 Warnings still clear.** Find the **Expired** chips (registry and dashboard) and the "Needs attention" icon.
  - ✅ Expect: red, each with a label or icon.
- [ ] **3.3 Error message.** Sign out, then sign in with a wrong password.
  - ✅ Expect: a **red** error box.
- [ ] **3.4 Delete button.** As Admin, hover the trash icon on a registry row.
  - ✅ Expect: the icon turns red.
- [ ] **3.5 Status colours.** Open the registry's **Status Board** view.
  - ✅ Expect: Stored is green, In Transit amber, Quarantined red, Depleted and Disposed grey.
- [ ] **3.6 Font.** Look at any text.
  - ✅ Expect: Inter, a clean straight sans-serif. Sample IDs stay monospace.

## 4. Dashboard (rebuilt)

- [ ] **4.1 Header.** Open the dashboard.
  - ✅ Expect: "Good morning / afternoon / evening, <name>", the title **Lab overview**, then your role · department.
- [ ] **4.2 Header buttons.** Click **Storage map**, **Scan QR** and **New sample**.
  - ✅ Expect: each opens the right screen or window. **New sample** is hidden for the Viewer role.
- [ ] **4.3 Needs attention list.** Look below the header.
  - ✅ Expect: the 4 expired samples, each with a red dot and "Expired". The chips show "4 expired" and "0 expiring in 7 days".
- [ ] **4.4 Open a sample.** Click a row in the list.
  - ✅ Expect: that sample's details window opens.
- [ ] **4.5 Email owners now.** Click the button.
  - ✅ Expect: a spinner, then a green line "Expiry check finished. Emailed N sample owners." Email is only simulated locally, because no SMTP is set.
- [ ] **4.6 Metric cards.** Click each of the 4 cards.
  - ✅ Expect: they go to Samples, Storage, Transfers and Audit. Numbers count up when the page loads, and "Storage used" has a thin red bar.
- [ ] **4.7 Copy fixed.** Read the dashboard text.
  - ✅ Expect: no "synchronized with MongoDB Atlas" anywhere.

## 5. Top bar (rebuilt)

- [ ] **5.1 Logo.** Click it.
  - ✅ Expect: it takes you to the dashboard.
- [ ] **5.2 Search.** Press **Ctrl+K** and type `0042`.
  - ✅ Expect: the search box gets focus and you jump to the registry, filtered.
- [ ] **5.3 Scan.** Click **Scan**.
  - ✅ Expect: the QR scanner opens.
- [ ] **5.4 New sample.** Click **New sample**.
  - ✅ Expect: the register form opens. The button is hidden for the Viewer role.
- [ ] **5.5 Role pill.** Sign in as each role (on wide screens only).
  - ✅ Expect: a grey pill with a coloured dot: Admin red, Researcher purple, Technician amber, Viewer blue.
- [ ] **5.6 Account menu.** Click the avatar.
  - ✅ Expect: your name, email and role, then **Product tour**, **Lab settings** and **Sign out**, all working.

## 6. Sample timeline card (rebuilt)

- [ ] **6.1 Light card.** Open any sample and stay on **Chain of Custody Timeline**.
  - ✅ Expect: the summary is a light card (dark card in dark mode), not the old near-black panel, with the title "LAB-xxxx · Life cycle".
- [ ] **6.2 Card buttons.** Click **Move Specimen** and **Print QR** in that card.
  - ✅ Expect: the transfer window and the label sheet open.

## 7. Escape closes windows (new)

Open each window and press **Esc**.

- [ ] **7.1** Sample details.
  - ✅ Expect: it closes.
- [ ] **7.2** Register or edit sample form.
  - ✅ Expect: it closes.
- [ ] **7.3** QR scanner.
  - ✅ Expect: it closes.
- [ ] **7.4** Print QR labels.
  - ✅ Expect: it closes.
- [ ] **7.5** Add storage element (Storage Map, as Admin).
  - ✅ Expect: it closes.
- [ ] **7.6** Initiate transfer (Transfer Log).
  - ✅ Expect: it closes.
- [ ] **7.7** Sign-in window (landing page).
  - ✅ Expect: it closes.
- [ ] **7.8** Two windows open at once: open a sample, click **Move Specimen**, press Esc.
  - ✅ Expect: only the top window closes.

> Known gap: the "Enroll member" window (Team) and "Record experiment" window (Experiments) don't close with Esc yet. They're scheduled for phase 2.

## 8. Dark mode on every screen

Switch to **dark** and visit each screen. Watch for:
- white boxes that didn't turn dark
- text you can't read
- borders that vanished
- red that is too dark to read on the dark background

- [ ] **8.1** Landing page (Account menu → Product tour), every section down to the footer.
- [ ] **8.2** Sign-in window.
- [ ] **8.3** Dashboard, including the lower part: journey strip, type bars, telemetry, recent transfers, audit stream.
- [ ] **8.4** Sample Registry: table view, Status Board, an expanded row (click the ▸ arrow).
- [ ] **8.5** Sample details window, all 4 tabs.
- [ ] **8.6** Register new sample form, including the box and slot picker.
- [ ] **8.7** Storage Map, including the grid, a clicked slot and the room list.
- [ ] **8.8** QR scanner (the camera area stays dark on purpose) and the print labels sheet.
- [ ] **8.9** Transfer Log and the Initiate Transfer window.
- [ ] **8.10** Experiment Notes and the Record Experiment window.
- [ ] **8.11** Audit History, including the JSON "value delta" boxes.
- [ ] **8.12** Team & Roles, including the role dropdowns, the permissions table and the Enroll window.
- [ ] **8.13** Lab Settings.
- [ ] **8.14** Sidebar: hover icons while it's **collapsed** (tooltip should be dark with white text), and the mobile drawer.
- [ ] **8.15** QR codes stay on a **white** background in dark mode, so they still scan.

Then repeat a quick pass in **light** mode, looking for anything that became too pale.

## 9. Roles

Sign in as each demo account and check that nothing *works* differently. Phase 1 only changed looks.

- [ ] **9.1 Admin.** Check everything is visible: Team, Settings, delete icon, Add Storage Element.
- [ ] **9.2 Researcher.** Check you can register samples and write experiments, with no Team or Settings management.
- [ ] **9.3 Technician.** Check you can register and move samples, but not write experiments.
- [ ] **9.4 Viewer.** Check it's read-only: no **New sample**, no edit or delete.

## 10. Mobile and tablet

In Chrome press **F12 → device toolbar (Ctrl+Shift+M)** and pick a phone of about 375 px, then a tablet.

- [ ] **10.1 Top bar fits.** Look at the top bar.
  - ✅ Expect: menu, logo, toggle, Scan, + and avatar all fit, and nothing wraps.
- [ ] **10.2 No sideways scroll.** Scroll each page.
  - ✅ Expect: no horizontal scroll on the dashboard or landing page.
- [ ] **10.3 Attention list.** Look at the Needs attention list on the dashboard.
  - ✅ Expect: readable rows. The old squeezed strip is gone.
- [ ] **10.4 Mobile drawer.** Open it with ☰ and toggle the theme with it open.
  - ✅ Expect: the drawer and its backdrop look right in both themes.

## 11. Build and console

- [ ] **11.1 Build.** Run `cd client` then `npm run build`.
  - ✅ Expect: it finishes with "✓ built". Delete `client/dist` afterwards if you like.
- [ ] **11.2 Console.** Press F12 → Console while you click through the app.
  - ✅ Expect: no red errors.

---

## Not in phase 1 (don't log these as bugs)

These screens use the new colours and dark mode, but their **layout** is unchanged until phase 2: sidebar, registry table, all forms and windows, storage, transfers, experiments, audit, team, settings, and the lower half of the landing page.

These issues are also still open:
- The registry table is cut off on the right at 1440 px wide.
- Native `alert()` pop-ups still appear.
- Some dead buttons remain, such as the approve-transfer button and the print label format toggle.

## Undo

The original `client/src`, `index.html` and `tailwind.config.js` were copied to the temporary folder:
`C:\Users\Hp\AppData\Local\Temp\claude\f085dfca361788f2\ed3793e8-8042-43af-93a9-dbbcbb302c6e\scratchpad\client-before-redesign`

The system may clear that folder. Running `git init` and making a commit now gives you a permanent restore point.
