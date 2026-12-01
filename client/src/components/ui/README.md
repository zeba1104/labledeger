# LabLedger UI guide

The building blocks in this folder implement the **"Clinical calm"** layout with the original **LabLedger red** brand. Every screen should be built from them, so the app looks consistent and dark mode works for free.

```js
import { Button, Modal, Field, Input, Select, Badge, StatusBadge, PageHeader, Page, Toolbar, Card, CardHeader, EmptyState, Alert, Tabs, useToast, useConfirm } from '../ui';
import { getExpiryInfo, sampleStatusTone, roleTone, auditActionTone, formatDate } from '../../lib/statusStyles';
```

## The look in one paragraph

The surfaces are:
- quiet white cards (`bg-white border border-slate-200 rounded-xl`)
- on a light grey page (`bg-canvas`)
- with hairline dividers (`border-slate-100`)

The rest of the look:
- **Text:** `text-slate-900` for primary text, `text-slate-500` for secondary.
- **Sizes:** 13–14px body text, 24–26px page titles.
- **Weights:** use `font-medium` and `font-semibold`; avoid `font-extrabold` and `font-black`.
- **Colour:** used only where it means something (status, role, primary action).
- **Effects:** no gradients, glows, pulsing dots, shimmer sweeps or hover-scale.

## Colour rules

| Use | Class |
|---|---|
| Primary action, active nav, links, brand mark | `brand-*` (red, `brand-600` = #dc2626). One primary button per view |
| Danger, errors, expired, delete | `danger-*`, via `<Alert tone="danger">`, `<Badge tone="danger">`, `variant="danger"` |
| Status / role / type chips | `<Badge tone=…>` with tones from `lib/statusStyles.js`; never hand-pick |
| Neutral text, borders, backgrounds | `slate-*` (inverts automatically in dark mode) |
| Surfaces | `bg-white` (becomes the dark surface in dark mode), `bg-slate-50` for subtle insets |
| Always-dark surfaces (camera view, tooltips) | `ink-*` (does **not** invert) |

**Never use** hex colours, `rgba()` literals, `from-…/to-…` gradients, `shadow-red-*` coloured shadows, or `text-white` on `bg-slate-*` (it becomes unreadable in dark mode; use `text-slate-50`).

## Components

### Buttons
- **Button:** `variant` is `primary` | `secondary` (default) | `ghost` | `danger` | `danger-ghost` | `link`; `size` is `xs` | `sm` | `md` | `lg`. Also takes `icon={Plus}` and `loading`.
- **IconButton:** `icon` and `label` (required, used for accessibility).

### Dialogs
- **Modal:** `open`, `onClose`, `title`, `description`, `icon`, `iconTone`, `headerExtra`, `footer`, `size` (`sm` | `md` | `lg` | `xl` | `full`).
  - Escape closes it, and focus stays trapped inside. Don't add your own Escape handling.
  - Put the action buttons in `footer`: Cancel (secondary) on the left, the main action (primary) on the right.

- **Drawer:** the same props as Modal, but a full-height panel that slides in from the right. Use it for detail views and long forms, where the list behind should stay in context.
  - `size` is `sm` | `md` | `lg` (default) | `xl` | `full`.
  - `import { Drawer } from '../ui'`.

### Forms
- **Field:** `label`, `hint`, `error`, `required`. Wraps `Input`, `Select`, `Textarea` or `SearchInput`.
- **Checkbox:** for tick boxes.

### Chips
- **Badge:** pass `tone`, and `dot` if you want a coloured dot.
- **StatusBadge:** `status`.
- **RoleBadge:** `role`.
- **ExpiryBadge:** `expiryDate`.

### Page layout
- **Page:** the padded page wrapper.
- **PageHeader:** `title`, `count`, `description`, `actions`.
- **Toolbar:** the filter bar.
- **Card:** `padding` is `none` | `sm` | `md` | `lg`; `onClick` makes it clickable.
- **CardHeader:** the title row inside a card.
- **StatCard:** metric tile.
- **DataItem:** a label/value pair, inside `<dl>`.
- **Tabs** (underlined), **SegmentedControl** (view toggles), **FilterChips** (single-select pills).
- **EmptyState** (nothing to show), **Alert** (inline message), **LoadingState**, **Skeleton**, **Spinner**.

### Feedback
- **useToast():** `toast.success(title, desc)`, `toast.error(…)`, `toast.info(…)`. Use it instead of `alert()`.
- **useConfirm():** `await confirm({ title, description, confirmLabel, tone: 'danger' })`. Use it instead of `window.confirm()`.

### Branding
- **Logo**, **Avatar**, **ThemeToggle**.

## Copy

- **Sentence case:** "New sample", not "Register New Specimen".
- **No emoji** in the UI.
- **Errors:** say what happened and what to do.
- **Buttons:** verb first, 1–3 words.

## Checks before you call a screen done

1. Look at it in **light and dark** mode (toggle in the top bar).
2. Check it at **375px** wide: no sideways scrolling.
3. Use the keyboard: Tab reaches every control, and Escape closes dialogs.
4. Make sure no role lost or gained abilities. Keep every `permissions.*` check exactly as it was.
