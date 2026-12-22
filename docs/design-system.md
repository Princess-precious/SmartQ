# SmartQ design system

Version 0.1 (Phase 2). The source of truth for every visual decision. It is derived from the two reference images; see `docs/phase-1-understand.md`.

Implementation: all values live as CSS custom properties in `src/styles/tokens.css`. They are exposed to Tailwind v4 through `@theme inline`, so utilities such as `bg-surface` and `text-fg-muted` resolve to variables. Components never use raw hex, px or ms values. If a value is missing, it is added here first.

---

## 1. Principles (how to apply this system)

1. **One figure, one action.** Every view has one oversized number or word that answers the user's question, and one primary button.
2. **Ink shell, paper focus.** Pages sit on ink. The single focal object of a view sits on a paper (white) surface. Secondary information sits on raised ink. A view never has two paper surfaces of equal weight.
3. **Warmth means "now".** The maroon → orange gradient and the signal orange appear only when a student's turn is close or has come, or when the user must act right away. Never decoratively.
4. **Status is glyph + word.** Colour may reinforce a status but never carries it alone.
5. **Flat.** Shadows exist only on overlays (dialog, sheet, toast, menu), because they genuinely float.

---

## 2. Semantic tokens

Two **surface contexts** exist: `ink` (default page) and `paper` (focal cards, forms, staff sign-in). A container sets `data-surface="ink|paper"`, and the foreground tokens re-map inside it. Components therefore use one set of names (`--fg`, `--fg-muted` …) and work on both. This same mechanism is what a future light theme or dark-mode toggle would hook into. No dark mode is being built.

### 2.1 Colour primitives (never used directly by components)

```
--ink-1000: #0C0D0F   --ink-950: #121316   --ink-900: #17191C   --ink-850: #1D1F23
--ink-800:  #24272C   --ink-700: #2E3137   --ink-600: #3A3D44
--grey-500: #8B8F97   --grey-400: #B4B7BD  --grey-300: #D4D6DA
--paper-0:  #FFFFFF   --paper-50: #F6F6F4  --paper-100: #EDEDEA  --paper-200: #E2E2DE
--text-900: #111214   --text-600: #5C5E64  --text-500: #6B6D73   --text-unit: #85878C
--ember-900: #2B0604  --ember-700: #6E1206 --ember-500: #A8320A  --ember-400: #C2410C
--signal-500: #F26B1D --signal-600: #E0590C
--red-600: #C4302B    --red-300: #FF8A80
--amber-700: #9A5B00  --amber-300: #F5C451
--green-700: #1F7A44  --green-300: #7BD69B
--blue-700: #2F5BB8   --blue-300: #8FB2FF
```

### 2.2 Semantic tokens

| Token | `ink` context | `paper` context | Use |
|---|---|---|---|
| `--bg` | ink-950 | paper-50 | Page background |
| `--bg-shell` | ink-1000 | — | Staff top bar |
| `--surface` | ink-850 | paper-0 | Panels and cards |
| `--surface-sunken` | ink-900 | paper-50 | Input wells, list hover |
| `--surface-hover` | ink-800 | paper-100 | Row and button hover |
| `--surface-glass` | `rgba(255,255,255,.12)` | `rgba(17,18,20,.06)` | ControlBar, round icon buttons |
| `--fg` | `#F3F3F4` | text-900 | Primary text |
| `--fg-muted` | grey-400 | text-600 | Secondary text |
| `--fg-subtle` | grey-500 | text-500 | Meta, labels, timestamps |
| `--fg-unit` | grey-500 | text-unit | Units beside figures (≥ 24 px only) |
| `--fg-inverse` | text-900 | `#F3F3F4` | Text on primary buttons |
| `--border` | `rgba(255,255,255,.08)` | paper-200 | Hairlines, dividers |
| `--border-strong` | `rgba(255,255,255,.16)` | `#CFCFCB` | Inputs, outline buttons |
| `--primary` | `#F3F3F4` (white button) | text-900 (black button) | Primary action fill |
| `--primary-hover` | grey-300 | ink-800 | |
| `--accent` | signal-500 | signal-600 | "Now" marker, almost/called emphasis, focus ring |
| `--success` | green-300 | green-700 | Confirmation text glyph tint only |
| `--warning` | amber-300 | amber-700 | Paused, more information needed, device degraded |
| `--danger` | red-300 | red-600 | Destructive actions, errors, rejected, revoked |
| `--info` | blue-300 | blue-700 | Neutral notices (offline banner glyph, hints) |
| `--focus` | signal-500 | signal-600 | 2 px focus ring, 2 px offset |
| `--badge-done` | `#F3F3F4` circle, ink check | text-900 circle, white check | The black check badge (inverts on ink) |

A third context, `moment`, is used only on the ember gradient. Every foreground there is solid snow (`#F3F3F4`, 4.68:1 on the lightest stop), because translucent whites fail AA on the lighter end. Hierarchy on that screen comes from size and weight.

Gradient (single use, the "your turn" moment):

```
--gradient-moment: linear-gradient(180deg,
  var(--ember-900) 0%, var(--ember-700) 34%, var(--ember-500) 72%, var(--ember-400) 100%);
--gradient-approach: linear-gradient(180deg, var(--ember-900) 0%, var(--ink-950) 55%);
```

### 2.3 Contrast checks (required pairs)

| Pair | Ratio | Passes |
|---|---|---|
| `--fg` on ink-950 / ink-850 | 16.75 / 14.88 | AA text |
| `--fg-muted` grey-400 on ink-850 | 8.21 | AA text |
| `--fg-subtle` grey-500 on ink-850 | 5.09 | AA text (12 px ok) |
| text-600 on paper-0 | 6.48 | AA text |
| text-500 on paper-0 / paper-50 | 5.17 / 4.78 | AA text |
| `--fg-unit` text-unit on paper-0 | 3.59 | AA large only, so units are always ≥ 24 px |
| white on ember-400 (lightest point of the gradient, at the bottom) | 5.18 | AA text everywhere on the gradient |
| signal-500 on ink-950 | 6.10 | AA text and non-text |
| signal-600 focus ring on paper-0 | 3.75 | Non-text 3:1 |
| red-600 on paper-0 / red-300 on ink-850 | 5.52 / 7.23 | AA text |
| amber-700 on paper-0 / amber-300 on ink-850 | 5.43 / 10.14 | AA text |
| green-700 on paper-0 / green-300 on ink-850 | 5.35 / 9.38 | AA text |
| blue-700 on paper-0 / blue-300 on ink-850 | 6.35 / 7.84 | AA text |

Measured with the WCAG 2 relative-luminance formula on 2026-12-22. Stage 1 adds a unit test over the token file so the table can't drift.

---

## 3. Scales

### 3.1 Typography

Family: **Inter** (variable, with the `opsz` axis), self-hosted through `next/font/google` with the latin subset and `display: swap`. Fallback metrics are adjusted to avoid layout shift. Numerals always use `font-variant-numeric: tabular-nums` so changing numbers don't jitter.

| Token | Size / line | Weight | Tracking | Use |
|---|---|---|---|---|
| `text-micro` | 12 / 16 | 400–500 | 0 | Labels, timestamps, page refs |
| `text-caption` | 13 / 18 | 400–500 | 0 | Nav tabs, breadcrumb, meta |
| `text-body` | 15 / 22 | 400 | 0 | Default body (staff) |
| `text-body-lg` | 17 / 24 | 400–500 | -0.005em | Student body, outcome sentences |
| `text-input` | 16 / 24 | 400 | 0 | All inputs (prevents iOS zoom) |
| `text-title-sm` | 20 / 26 | 500 | -0.01em | Card titles ("Approved") |
| `text-title` | 24 / 30 | 600 | -0.015em | Section and page titles (staff) |
| `text-title-lg` | 32 / 36 | 700 | -0.02em | Student screen titles ("Session" style) |
| `figure-sm` | 32 / 32 | 600 | -0.02em | Stat values |
| `figure-md` | 48 / 48 | 600 | -0.03em | Secondary figures ("12 ahead") |
| `figure-lg` | clamp(64px, 16vw, 96px) / 0.95 | 600 | -0.04em | Focal figures (wait range, decided in) |
| `figure-xl` | clamp(88px, 26vw, 128px) / 0.9 | 700 | -0.045em | Ticket number, now serving |
| `figure-hero` | clamp(112px, 40vw, 240px) / 0.85 | 700 | -0.05em | "It's your turn" number only |

**Figure units**: rendered by the `Figure` component at 0.42× the figure size, weight 500, colour `--fg-unit`, baseline-aligned, with 0.12em gap ("12 *min*"). The same treatment is used for a leading qualifier (`prefix`), so short waits read "*under* 5 *min*" rather than "< 5 min".

Staff UI is 600 max except figures. Student titles and figures go to 700, as in image 2. Sentence case everywhere. No uppercase labels.

### 3.2 Spacing (4 px base)

`0, 0.5=2, 1=4, 2=8, 3=12, 4=16, 5=20, 6=24, 7=28, 8=32, 10=40, 12=48, 14=56, 16=64, 20=80`

- Panel padding: 24 (staff), 20 (student phone), 28 (focal paper card ≥ md).
- Bento gutter: 12 (< lg), 14 (≥ lg).
- List row: 14 vertical, 0 horizontal (inherits panel padding).
- Student vertical rhythm between blocks: 40–56.

### 3.3 Radius

| Token | Value | Use |
|---|---|---|
| `radius-sm` | 6 | Focus ring on small items, file-type tag |
| `radius-md` | 10 | Buttons, inputs, menus, toasts |
| `radius-lg` | 16 | Panels, cards, dialogs |
| `radius-xl` | 24 | Bottom sheets (top corners), student focal card on phones |
| `radius-full` | 9999 | Avatar, check badge, round icon button, ControlBar, dial |

### 3.4 Elevation

| Token | Value | Use |
|---|---|---|
| `elev-0` | none | Everything in-flow (tone and hairline only) |
| `elev-overlay` | `0 24px 48px -12px rgba(0,0,0,.45), 0 0 0 1px var(--border)` | Dialog, sheet, drawer, menu |
| `elev-toast` | `0 12px 24px -8px rgba(0,0,0,.4)` | Toast |
| `scrim` | `rgba(8,9,10,.64)` | Behind dialogs and sheets |

### 3.5 Motion

| Token | Value | Use |
|---|---|---|
| `dur-fast` | 150 ms | Hover, press, toggle, focus |
| `dur-base` | 200 ms | Fades, row reorder, tab underline |
| `dur-slow` | 300 ms | Page, sheet, drawer, dialog enter |
| `dur-figure` | 600 ms | Number roll (position, wait range) |
| `dur-moment` | 1200 ms | "It's your turn" sequence (total) |
| `ease-standard` | `cubic-bezier(.2,0,0,1)` | Most transitions |
| `ease-enter` | `cubic-bezier(.05,.7,.1,1)` | Elements arriving |
| `ease-exit` | `cubic-bezier(.3,0,1,1)` | Elements leaving (use 0.8× duration) |
| `ease-spring` | `linear(...)` approximation of a light spring | Check badge pop, primary press release |

`@media (prefers-reduced-motion: reduce)`: every transform animation becomes a 120 ms opacity fade or an instant change. Number rolls jump to the final value. The moment sequence becomes a 200 ms cross-fade. No information is carried only by motion.

### 3.6 Z-index

`base 0 · raised 1 · sticky 10 (top bar, sticky footers) · dropdown 20 · banner 30 (connection) · overlay 40 (scrim) · modal 50 · toast 60 · moment 70 (called takeover) · devtools 90`

### 3.7 Breakpoints

`xs 360 · sm 480 · md 768 · lg 1024 · xl 1280 · 2xl 1536`. The minimum supported width is 320 and is tested. Student layouts are designed at 375 and enhance up to a centred 480 column ≥ md, which never stretches across a desktop. Staff layouts are designed at 1024 and 1440, adapt down to 768 (stacked bento), and stay usable at 375.

---

## 4. Iconography

- About 20 hand-drawn line icons in one `Icon` component (inline SVG sprite, `currentColor`, 1.5 px stroke at 20 px, round caps). No icon library.
- Set: check, x, arrow-left, arrow-right, chevron-down, download, upload, file, copy, refresh (call again), play, stop, pause, user, speaker, speaker-off, wifi-off, alert-triangle, info, more.
- Icons are functional only. Each sits next to a text label, or has an `aria-label` when standalone (round icon buttons).

---

## 5. Components

Each component is listed with its anatomy, variants and states. Every interactive component has these states: default, hover, active (pressed scale 0.98 over `dur-fast`), focus-visible (`--focus` ring 2 px at 2 px offset), disabled (40% opacity, `aria-disabled`, still focusable when it explains why), and loading where relevant.

### 5.1 Foundations

**Surface** (`<Surface tone="ink|raised|paper|glass" radius pad>`): sets `data-surface` and background. It is the only way to create a panel. Nesting rule: a paper Surface may contain hairline sections but never another Surface (no cards in cards).

**Figure** (`<Figure value unit size="sm|md|lg|xl|hero" animate>`)
- Anatomy: value (tabular) + optional unit(s), for example `[{v:6,u:'h'},{v:12,u:'min'}]`, + optional `label` above in `text-micro --fg-subtle`.
- Behaviour: when `animate` is set and the value changes, digits roll vertically (translateY, `dur-figure`, `ease-standard`), with the old value moving out up when decreasing. Ranges render as `10–15 min` with an en dash.
- Accessibility: renders the full text for screen readers ("10 to 15 minutes"). Visual digits are `aria-hidden`.

**Text helpers**: `Label` (micro, subtle), `Meta` (caption, subtle), `Outcome` (body-lg 500 `--fg`) + `Comparison` (body-lg `--fg-muted`). These are the "Monday's infusion is authorized. / 28 min faster…" pair.

**Divider**: 1 px `--border`, horizontal or vertical.

**Icon**: see §4.

**VisuallyHidden** and **LiveRegion** (`polite` or `assertive`, with throttle; see §7).

### 5.2 Actions

**Button**
- Variants: `primary` (fill `--primary`, text `--fg-inverse`, so white on ink and black on paper), `secondary` (surface fill, 1 px `--border-strong`, as in image 1's "Approval letter"), `ghost` (text only, hover surface), `danger` (secondary anatomy with `--danger` text and border; solid danger only inside confirm dialogs).
- Sizes: `md` 44 h / 16 px pad / radius-md; `lg` 52 h (student primary, full width on phones); `sm` 36 h (staff tables, never on student screens).
- Anatomy: optional leading icon (20), label, optional trailing meta in `--fg-subtle` (for example "Served · call **043**").
- Loading: label is kept and a 16 px spinner replaces the leading icon. Width is locked to prevent shift, `aria-busy`.
- The minimum target is 44 × 44 on all touch surfaces.

**IconButton (round glass)**: 48 or 56 circle, `--surface-glass`, used for close, back on the moment screen, and copy. Always has an `aria-label`.

**ControlBar** (from image 2)
- Anatomy: capsule (`radius-full`, `--surface-glass`, 1 px `--border-strong`) holding 2 secondary actions (glyph + short label below, 56 × 56 targets) and one **primary circle** (72 px, `--primary`, `--fg-inverse` glyph, raised 4 px above the capsule edge).
- Variants: `ink` (white primary circle) and `paper` (black primary circle, matching the check badge).
- States: each action has its own disabled state with a reason in a tooltip and `aria-describedby`. The primary shows a progress ring while pending.
- Used only on the attendant serving console and the student called screen.

### 5.3 Navigation

**TopBar (staff)**: 64 h on `--bg-shell`, with a bottom hairline. Left: Wordmark + Breadcrumb. Centre: Tabs (`lg`+); below `lg` the tabs move to a second row and scroll horizontally with fade edges. Right: context meta (for example "Counter 2 · Speaker online") + Avatar menu (name, role, Sign out).

**StudentBar**: 56 h, transparent on ink. It holds the Wordmark or a back IconButton, and an account menu button (initials). On the moment screen it is replaced by the round glass close or "minimise" button, as in image 2.

**Tabs**: text caption 500, `--fg-subtle` when inactive and `--fg` when active. The active underline is 24 × 2 px, centred under the label, and slides between tabs (transform, `dur-base`). Optional count in `--fg-subtle` ("To review 12"). Uses roving tabindex with arrow keys and `role=tablist` (for in-page tabs) or `nav` + `aria-current` (for route tabs).

**Breadcrumb**: `Parent / Current count`, where the parent is a link in `--fg-subtle` and the current item is in `--fg`. The count is subtle and uses tabular numerals. Long names truncate with an ellipsis at 28ch, and the full name goes in `title`.

**Wordmark**: rounded-square mark (20 px, radius 6, white on ink and ink on paper, with a "Q" glyph cut from it) + `smartq` in 17/600.

**Avatar**: 36 circle, initials, `--paper-100` warm fill (beige as in image 1: `#E9DCCB`), ink text.

### 5.4 Data display

**Timeline** (image 1)
- Anatomy: rows of `[time 12 subtle] [dot column] [title 14/500 + sub 12 subtle]`. The dot column has an 8 px dot and a 1 px hairline connector.
- Dot states: `past` (hollow, 1 px `--fg-subtle`), `current` (solid `--fg`), `warning` (hollow + `--warning` ring), `danger` (solid `--danger`). The state is also spoken in the title text.
- Variants: `stacked` (time on top, for phones < 360) and `columns` (default).
- Accessibility: an `ol` with `time` elements.

**KeyValue / KeyValueRow**: label (micro subtle) over value (16/500). The row form lays out 2–4 pairs horizontally, wraps on narrow screens, and right-aligns one trailing action (as in image 1's auth number row).

**SegmentedProgress** (image 1 dashes)
- Anatomy: n dashes (16 × 3 px, 4 px gap, radius 2) + text "**3** of 5 met".
- Dash states: `done` (`--fg`), `todo` (`--border-strong`), `current` (`--accent`). Steps use `current`. The ratio streak uses `done`/`todo`.
- Always paired with text. `role=progressbar` with `aria-valuenow` and `aria-valuetext`.

**ListRow** (image 1 checklist)
- Anatomy: [leading glyph 20] [title 14/500 + up to 2 sub-lines 12 subtle] [trailing meta right-aligned subtle / action]. A hairline separates rows, with none after the last one.
- Variants: `static`, `link` (whole row clickable, chevron trailing, hover `--surface-hover`), `selectable` (checkbox leading).
- Long titles wrap to 2 lines then truncate. Missing values show "—" with a sr-only "not provided".

**StatusLabel**: glyph + word, with no pill. For example ✓ Approved, ◌ Awaiting review, △ More information needed, ✕ Rejected, ⊘ Revoked, ● Live. The glyph is coloured by tone and the text stays `--fg`. Sizes: caption or title-sm (when used as a card heading).

**CheckBadge**: 40 circle in `--badge-done` with a check, the "done" seal. It pops in with a scale 0.6→1 `ease-spring` 300 ms. Other badge states: `hollow` (pending: 1.5 px ring), `alert` (△ in `--warning` ring), `blocked` (✕ in `--danger` ring).

**Dial** (image 2) is the student wait ring. See §6.1 for behaviour.
- Anatomy, outside to inside:
  1. Outer track ring: `--surface-glass`, carrying fine radial hairlines (60 ticks).
  2. Progress arc: thick (≈ 7% of the diameter), black on paper or `--fg` on ink, round caps. The arc shows the share of the queue already passed since the student joined.
  3. "Now" marker: a 2 px `--accent` tick at the arc's leading end.
  4. Bezel: a white ring with black major and minor ticks (12 major / 48 minor).
  5. Inner disc: transparent, so the page shows through.
  6. Centre: label "Your number" (micro, 60% `--fg`) and the ticket number (`figure-xl`).
- Sizes: `min(84vw, 340px)` on phones and 360 max. Built in SVG with no raster images.
- States: `waiting` (arc on ink), `almost` (arc and marker in `--accent`, ticks brighten), `paused` (arc dashed, label "Paused"), `stale` (arc at 40% opacity, with the connection state shown outside the dial).
- The SVG is `aria-hidden`. Its text equivalent lives in the adjacent Figure and LiveRegion.

**QueueRow** (staff)
- Anatomy: [ticket number figure-sm tabular] [student name 14/500 + "Joined 12:04 · waiting 14 min" subtle] [queue marker: "Priority" with a ◆ glyph, or nothing for general] [state StatusLabel: Waiting / Called 1× / Called 2×].
- Animated reorder: FLIP transform (`dur-base`). An exiting row (served or missed) slides left and fades. A new row fades in from 8 px below. Called rows move to the "Now serving" card with a shared-element transition (View Transitions API where supported, otherwise a fade).
- Privacy: never shows a category or reason.

**DeviceStatus** (ESP32)
- Anatomy: speaker glyph + "Speaker" + StatusLabel + meta ("Heartbeat 12 s ago").
- States:
  - `online`: ● Online.
  - `offline`: ○ Offline, with "Last seen 2:14 pm. Calls still show on students' screens."
  - `announcement-failed`: △, with "Couldn't announce 042" + `Retry announcement` button.
  - `announcing`: an animated 3-bar speaker glyph, or static text "Announcing 042…" under reduced motion.
- Compact form for the TopBar meta, full form for the Device tab.

**ConnectionIndicator**
- Anatomy: dot glyph + text.
- States:
  - `live`: "Live".
  - `reconnecting`: "Reconnecting… · updated 10:42:05".
  - `offline`: "Offline · showing data from 10:42".
  - `error`: "Updates stopped · Retry".
- Placed in the StudentBar or TopBar meta. It escalates to a Banner after 15 s offline.

**EmptyState**: one sentence title (title-sm) + one sentence explanation + optional action. No illustration. Examples: "No one is waiting." / "New students appear here as they join."

**Skeleton**: `--surface-sunken` blocks at the final geometry (to avoid layout shift), with a 1.2 s opacity shimmer that is static under reduced motion. It is shown only after 300 ms, to avoid flashing on fast loads.

### 5.5 Inputs and forms

**Field**: label (caption 500 `--fg`) → control → hint (micro subtle) or error (micro `--danger`, with △ glyph and a message saying what happened and how to fix it). The error is linked by `aria-describedby`, and `aria-invalid` is set. The field keeps its value after errors.

**TextInput / PasswordInput / Textarea**: 48 h, `--surface-sunken` fill, 1 px `--border-strong`, radius-md, `text-input`. States: hover border `--fg-subtle`; focus border `--fg` + focus ring; invalid border `--danger`; disabled. Password has a show/hide IconButton. Textarea auto-grows to 8 lines and shows a character count at 80% of its limit.

**CodeInput** (priority code): a single input with `autocapitalize=characters` and `inputmode=text`, grouped visually `XXXX-XXXX` in tabular figure-sm. Pasting is normalised. Validation is per field, with messages such as "This code belongs to a different account. Sign in as the student it was issued to, or apply for your own."

**ChoiceList** (radio/checkbox): typographic ListRows with a leading 20 px control. The selected row shows a filled control and `--fg` text. It is not built as tile cards.

**FileUpload**
- Anatomy:
  - Drop zone: a dashed 1.5 px `--border-strong`, radius-lg panel with "Add a photo or PDF" and the hint "PDF, JPG or PNG · up to 10 MB each · up to 5 files". On phones it opens the native picker with `capture` allowed.
  - File rows: a file-type tag (PDF/JPG), the name truncated in the middle, the size, and a per-file progress bar (2 px `--fg`). Row states: `uploading n%`, `uploaded ✓`, `failed △` + Retry, `removing`.
- Behaviour: feedback is immediate (the row appears at 0% within 50 ms). Files that are too large or the wrong type are rejected at selection time, with the reason shown in the row.
- Privacy note in the hint: "Only cafeteria administrators can see these files."

**Stepper**: SegmentedProgress + "Step 2 of 4 · Tell us more", used in the priority application.

### 5.6 Feedback and overlays

**Banner** (inline, full-width inside its region): a glyph + message + optional action, with variants info, warning, danger and success. On ink it uses a raised surface with a 3 px left rule in the tone colour. On paper it uses sunken. Used for: offline or stale data, queue paused, more information needed, and device offline (staff).

**Toast**: bottom-centre on phones and bottom-right on desktop. Radius-md, `--surface` raised, `elev-toast`. It slides 12 px up and fades in over `dur-slow`. It has one optional action (Undo). Auto-dismiss is 5 s, or 8 s with an action, and it pauses on hover or focus. It is announced through a polite LiveRegion. At most 3 stack.

**Dialog (confirm)**: built on the native `<dialog>` element (focus trap, Esc, inert background and focus return come from the browser). Centred, max 440, radius-lg, `elev-overlay`, over a scrim. Anatomy: title (title-sm), body (consequence stated plainly), optional reason field, actions [Cancel ghost] [Confirm primary/danger] in reading order. Motion: scale 0.97→1 + fade from the centre, and the reverse on close; the backdrop fades with it. Focus is trapped, Esc closes, and focus returns to the trigger.

**Sheet / Drawer**: on phones a bottom sheet (radius-xl top, drag handle, slides up). On staff screens (`md`+) a right-side drawer 480 wide. Used for leave queue, application decision forms, revoke code and choose counter. Same focus rules as Dialog.

**Menu**: the avatar menu. Radius-md, `elev-overlay`, with arrow-key navigation.

**MomentTakeover**: the full-screen "It's your turn" layer (z `moment`). See §6.2.

### 5.7 Dev-only

**DevPanel**: rendered only when `process.env.NODE_ENV === 'development'`, so it is tree-shaken from production. It is a floating 40 px round button bottom-left that opens a drawer, styled with the same tokens but always ink, plus a "DEV" text tag.
- Sections: Role (Student A / Student B / Attendant / Admin), Ticket state, Application state, Queue state, Speaker state, Network (normal / slow 3G / offline / 20% errors), Data size (empty / 12 / 300 waiting), Clock speed (1× / 10×), and Reset mock data.

---

## 6. Signature behaviours

### 6.1 Wait ring (student live ticket)
- The arc grows from 12 o'clock as people ahead are served, so the ring "closes" toward your turn. Fraction = `(aheadAtJoin − aheadNow) / aheadAtJoin`.
- When the position changes, the arc animates (`dur-figure`) together with the "ahead" Figure roll.
- Entering `almost` (3 or fewer ahead): the arc and marker cross-fade to `--accent` (300 ms), and the page background cross-fades to `--gradient-approach`, so the warmth starts to rise from the top. The haptic is a single 30 ms vibration where supported.

### 6.2 "It's your turn" (the most expressive moment, 1200 ms)
1. 0–250 ms: the dial ticks rotate a quarter turn and fade out, and the arc completes to 360°.
2. 150–700 ms: `--gradient-moment` wipes up from the bottom (a full-bleed layer animating from `translateY(100%)` to 0, `ease-enter`).
3. 400–900 ms: the ticket number scales from its dial position to `figure-hero` (FLIP on the same element). "It's your turn" fades up 12 px.
4. 800–1200 ms: "Go to Counter 2" and the ControlBar fade in. The CheckBadge-style ring pulses once.
5. After that, it stays on screen until the student dismisses it or the state changes. The counter line gently breathes in opacity (1 → 0.75 → 1, 2.4 s cycle), and only that line.
- In parallel: `navigator.vibrate([200,100,200,100,400])`, the document title alternates "● Your turn — 042" / "SmartQ", the favicon swaps to the ember dot, and the screen wake lock is requested.
- Reduced motion: a 200 ms cross-fade straight to the final layout, with no breathing. The vibration still fires, because it is not motion.
- Without sound or vision: the LiveRegion is assertive ("It's your turn. Number 042. Go to counter 2."), and focus moves to the moment heading.

### 6.3 Now serving (staff)
When Call next is pressed, the next QueueRow travels into the focal card's number slot (shared element), and the old number slides up and out with a "Served" StatusLabel ghost. The SegmentedProgress streak updates its dash.

---

## 7. Accessibility rules that cut across components

- Landmarks: `header`, `nav`, `main`, and `aside` for the dev panel. One `h1` per page, which is the focal statement.
- LiveRegion policy for students:
  - Position changes are announced politely at most once every 60 s, and immediately when crossing into `almost`.
  - "Called" is announced assertively once, and again on each call-again.
  - Connection loss and recovery are announced politely once each.
- LiveRegion policy for staff: announce only the result of the user's own actions ("043 called at counter 2") and device failures. Queue growth is not announced.
- Every status has text. The dial, dashes and dots are decorative duplicates of text.
- Focus order follows visual order. The skip link "Skip to main" is the first focusable element.
- Targets are at least 44 px on touch and at least 36 px on staff pointer UI (`sm` buttons).
- Text resizes to 200% without loss. Figures use clamp and wrap units under the value when space runs out.

---

## 8. Page templates

| Template | Used by | Structure |
|---|---|---|
| **T1 Student focus** | QR landing, live ticket (waiting/almost), missed, cancelled, priority code | Ink page · StudentBar · centred column (max 480) · one focal block (Dial or Figure, or a paper card) · supporting rows · bottom action zone that sticks to the bottom on phones with safe-area padding |
| **T2 Student moment** | Called | MomentTakeover over T1: full-bleed gradient · round glass minimise top-right · centred hero number · instruction · ControlBar |
| **T3 Student form** | Sign in, register, join queue, priority application | Ink StudentBar with title and Stepper · paper sheet (`radius-xl` top, full width on phones, centred 480 card ≥ md) containing Fields · sticky footer with primary (and back) |
| **T4 Student status** | Application status, served | Paper focal card (title + StatusLabel + CheckBadge, Figure if relevant, Outcome + Comparison, Timeline, KeyValueRow, action), plus a raised panel below for detail (message from admin, files) |
| **T5 Staff shell** | All attendant and admin pages | TopBar · `main` with 24 px padding (16 < md) · 12-column bento grid with gutter 12/14 · stays within 1600 max width |
| **T6 Staff console** | Serving console | T5 + left 7 columns paper focal "Now serving" card with ControlBar · right 5 columns stacked raised panels (Up next, Queues + streak, Service state, Speaker). Below lg: focal card full width, then panels in 2 columns. Below md: single column with the ControlBar sticky at the bottom |
| **T7 Staff list** | Queues (full), application list, approved students and codes | T5 + header row (title + count, search, filter Tabs) · one raised panel of ListRows/QueueRows · pagination footer ("Showing 1–50 of 312" + Previous/Next) |
| **T8 Staff review** | Application review | Image 1 composition: left 5 columns media panel (evidence viewer, full height) · right 7 columns: paper decision card on top; below it two raised panels (Student, Evidence checklist). Below lg: decision card first, then viewer, then panels |
| **T9 Auth** | Student sign in and register (via T3), staff sign in | Staff: ink page, centred paper card max 400 with Wordmark above · Student: T3 |
| **T10 System** | Not found, error, offline, permission denied | Ink page · StudentBar or TopBar by role · left-aligned block in a 480 column: figure-lg word or code (for example `404` with unit "not found") · one sentence of what happened · one sentence of what to do · one primary action |
