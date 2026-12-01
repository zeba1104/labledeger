# Phase 3 Test Checklist: 3D storage, landing hero and sample tube

This covers the "recommended set" from [PHASE3_PLAN.md](PHASE3_PLAN.md):
- the **3D storage explorer**, with its server endpoints
- the **3D landing hero**
- the **3D sample tube**

Start the app as in [PHASE1_CHECKLIST.md](PHASE1_CHECKLIST.md) (section 0). **After pulling these changes, run `npm install` in `client/`**, because three new packages were added.

Test in **Chrome or Edge**, in **light and dark** mode.

---

## 1. Storage map: 3D explorer

Open **Storage map** on a laptop or desktop screen (1024px or wider).

- [ ] **1.1 3D by default.** Open the page.
  - ✅ Expect: it opens in **3D**, with a **3D / 2D** switch next to "Add storage". Your choice is remembered after a reload.
- [ ] **1.2 Room view.** Look at the scene.
  - ✅ Expect: freezers stand on a floor with soft shadows. Each has a label (name · temperature · used/total slots), a display panel with a green light, and a red fill gauge on the door.
- [ ] **1.3 Hover a freezer.** Move the mouse over one.
  - ✅ Expect: it tints slightly and the cursor becomes a hand.
- [ ] **1.4 Open a freezer.** Click it.
  - ✅ Expect: the door swings open, the camera glides in, and you see the shelves, rack outlines and white boxes. Each box shows a small red bar for how full it is. Other freezers fade back.
- [ ] **1.5 Hover a box.** Move the mouse over a box inside.
  - ✅ Expect: it slides forward and a label shows its name and used/total slots.
- [ ] **1.6 Open a box.** Click it.
  - ✅ Expect: the box slides out onto the floor in front of the freezer, with row letters and column numbers. Tubes stand in their slots, with cap and liquid colours by sample type (same colours as the 2D grid). The open door doesn't block the box.
- [ ] **1.7 Hover a tube.** Move the mouse over one.
  - ✅ Expect: it lifts up and a tooltip shows position · sample ID · name · type.
- [ ] **1.8 Open a sample.** Click a tube.
  - ✅ Expect: that sample's details window opens.
- [ ] **1.9 Breadcrumb.** Use the top-left breadcrumb (room › freezer › box).
  - ✅ Expect: clicking any part jumps back to that level.
- [ ] **1.10 Reset.** Click **Reset view** (↺, top right).
  - ✅ Expect: the camera returns to the room view.
- [ ] **1.11 Camera controls.** Drag inside the scene, then scroll.
  - ✅ Expect: dragging orbits and scrolling zooms. You can't go under the floor or zoom infinitely far.
- [ ] **1.12 2D and 3D stay in sync.** Pick a different box in the **Box** chips above the scene.
  - ✅ Expect: the 3D view flies to that box. Opening a box in 3D also updates the chips and breadcrumb above.
- [ ] **1.13 Second room.** In the room view, use the bottom chips to switch to "Genomics Clean Suite 202".
  - ✅ Expect: its freezer appears.
- [ ] **1.14 Empty freezer.** Open "Ultra-Low Backup Freezer".
  - ✅ Expect: it says "No boxes in this freezer yet".
- [ ] **1.15 Keyboard only.** Use Tab and Enter on the bottom chips (freezers → boxes → tube positions) and the breadcrumb.
  - ✅ Expect: you can reach every freezer, box and sample without a mouse.
- [ ] **1.16 Dark mode.** Toggle the theme while in 3D.
  - ✅ Expect: the floor, freezers and box change colour with the theme. Tubes keep their type colours.
- [ ] **1.17 2D still works.** Switch to **2D**.
  - ✅ Expect: the old grid, slot inspector and room list, unchanged.

## 2. Landing page: 3D hero

Open Account menu → **Product tour**, or sign out.

- [ ] **2.1 Split hero.** Look at the top of the page.
  - ✅ Expect: the headline and buttons are on the left; a cryo box with colourful tubes on the right turns slowly and tilts a little towards the mouse.
- [ ] **2.2 "See how it works".** Click it.
  - ✅ Expect: the page scrolls smoothly to the steps.
- [ ] **2.3 Dark mode.** Switch to dark mode.
  - ✅ Expect: the box becomes slate with dark slot holes, and the tubes keep their colours.
- [ ] **2.4 Phone size.** Use the 375px width.
  - ✅ Expect: the 3D box is **not shown** (it saves battery and data), and the text and buttons are centred.

## 3. Sample window: 3D tube

- [ ] **3.1 3D tube.** Open any sample.
  - ✅ Expect: the left card shows a 3D tube that turns slowly. Its cap and liquid are in the sample-type colour, and the **sample ID is printed on the label**. Dragging turns it, and a "Drag to turn" hint shows.
- [ ] **3.2 Fill level.** Look below the tube.
  - ✅ Expect: for a sample measured in ml or µl, a **Fill level** % and bar. LAB-2026-1007 (1.8 ml) shows about 90% "of ~2 ml · estimated, container size not set".
- [ ] **3.3 Count units.** Open a sample measured in vials or aliquots (e.g. LAB-2026-0006, 4 vials).
  - ✅ Expect: "fill level isn't shown for count or mass units", and the tube has no liquid.
- [ ] **3.4 QR code.** Look under the tube.
  - ✅ Expect: the QR code still shows, on white, so it scans.
- [ ] **3.5 Container size.** Edit a sample and set **Container size** (new field, e.g. "5 ml cryovial"), then reopen it.
  - ✅ Expect: the fill level now uses that size, and the word "estimated" is gone.
- [ ] **3.6 Expiry alert.** Look below the tube on an expired sample.
  - ✅ Expect: the expiry alert still shows.

## 4. Motion, fallback, performance

- [ ] **4.1 Reduced motion.** Turn on Windows → Accessibility → Visual effects → turn off **Animation effects**, then reload.
  - ✅ Expect: the hero box and sample tube stand still, and the 3D camera jumps instead of flying.
- [ ] **4.2 No WebGL.** In Chrome, go to `chrome://settings/system`, turn off "Use graphics acceleration", relaunch, and open Storage map → 3D.
  - ✅ Expect: "3D isn't supported in this browser. Use the 2D view…". Turn acceleration back on afterwards.
- [ ] **4.3 3D loads only when needed.** Press F12 → Network, reload the dashboard, and look for a ~830 kB `TubeModel-…js` file (the 3D library).
  - ✅ Expect: it isn't downloaded until you open the landing page, Storage map in 3D, or a sample window.
- [ ] **4.4 Phone size.** At 375px, open Storage map.
  - ✅ Expect: it opens in **2D**, and nothing overflows sideways.
- [ ] **4.5 Idle cost.** Leave the 3D storage view still for a few seconds.
  - ✅ Expect: the laptop fan and CPU stay calm, because it only redraws when something moves.

## 5. Server endpoints (for the 3D views)

Sign in first, so the browser has a token; testing with Postman or curl also works.

- [ ] **5.1 Scene.** Call `GET /api/storage/scene`.
  - ✅ Expect: rooms › freezers › shelves › racks › boxes, with `used`/`total` on every level and each box's `tubes`.
- [ ] **5.2 Summary.** Call `GET /api/storage/summary`.
  - ✅ Expect: used/total for every freezer and box.
- [ ] **5.3 Edit storage.** As Admin, call `PUT /api/storage/nodes/:id` with `{ "name": "…", "order": 1, "layout": { "style": "chest" } }`.
  - ✅ Expect: the node is updated and an `UPDATE_STORAGE_NODE` audit entry appears. A freezer with `"style": "chest"` shows as a low chest freezer in 3D, with a lid instead of a door.
- [ ] **5.4 Container size on samples.** Call `POST`/`PUT /api/samples` with `containerVolumeMl`.
  - ✅ Expect: the value is stored (0–1000 ml; an invalid value is stored as "not set").

---

## What changed

- **New packages:** `three@0.170.0`, `@react-three/fiber@8.18.0` and `@react-three/drei@9.122.0`, pinned to the versions that support React 18.
- **New 3D components:** `client/src/components/three/`:
  - `core.jsx`: canvas with a WebGL check, lights, theme colours and motion helpers
  - `TubeModel.jsx`: a tube drawn from code, with no 3D files
  - `CryoBoxModel.jsx`
  - `HeroScene.jsx`
  - `SampleTube3D.jsx`
  - `StorageExplorer3D.jsx`
- **New helper:** `client/src/lib/tube.js` (fill level, unit conversion, container options).
- **Edited:**
  - `StorageMap.jsx`: the 3D / 2D switch
  - `OnboardingScreen.jsx`: split hero
  - `SampleDetailsModal.jsx`: tube card
  - `SampleFormModal.jsx`: Container size field
  - `api.js`
  - `statusStyles.js`: type colours for 3D
  - `ThemeContext.jsx`: applies the theme before re-rendering, so 3D colours switch correctly
  - `vite.config.js`: a size note for the 3D chunk
- **Server:**
  - `storageRoutes.js`: scene, summary, edit node, and order/layout fields
  - `sampleRoutes.js`: `containerVolumeMl`

No existing data was changed. Old freezers default to upright, and old samples show an *estimated* fill level until a container size is set.

## Known limits

- **Freezer order** follows creation order unless an `order` is set through the API; the "Add storage" form doesn't ask for it yet.
- **Rack frames and boxes** inside a freezer are simplified: one row of racks per shelf, with boxes stacked.
- **Vercel:** the server project must be redeployed for the new endpoints.
