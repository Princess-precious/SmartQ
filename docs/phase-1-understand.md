# Phase 1 — Understand

Status: complete. Written 2026-12-22.

## 1. Existing codebase

None to speak of. The repository has no commits and contains only:

```
docs/reference/ref-1-case-console.webp    (image 1, desktop case console)
docs/reference/ref-2-session-timer.webp   (image 2, phone session timer)
```

No stack, routes, components, tokens or conventions exist, so there is nothing to keep or migrate. Code conventions will be set in Stage 1 and recorded in `docs/ui-progress.md`.

## 2. Reference image 1: desktop case console ("priora")

Mockup framing to ignore: the pale canvas, the device bezel with its 40 px outer radius, and the outer drop shadow.

### Layout grid and proportions
- **Top bar**: about 64 px high and full width on the darkest ink. It has three zones: wordmark and breadcrumb on the left, tabs in the centre, account meta and avatar on the right. A hairline rule sits under it.
- **Bento grid** under the bar, with about 14 px gutters and 20–24 px outer padding:
  - Left column (about 40% width) holds one tall **media panel** (product photograph) as tall as the whole content area.
  - Right column (about 60%) has a **focal white card** on top (about 55% of the height). Under it is a row of two panels: a photograph panel and an ink list panel, about 50/50.
- Panels are **flush in height**, and nothing scrolls inside the composition. This is a "one screen, one case" layout.

### Density and hierarchy
- Medium density. Generous padding inside the focal card (about 28 px) and tighter padding in the list panel (about 24 px side, 14 px rows).
- Hierarchy is carried almost entirely by **size and tone**. The 6 h 12 min figure is about 110 px. Everything else is 12–20 px. The only bold weight is the figure and the row titles.
- Reading order: giant figure, then outcome sentence ("Monday's infusion is authorized."), then the comparison in grey, then the timeline, then key values, then the action.

### Colour roles
| Role | Observed | Notes |
|---|---|---|
| Shell background | near-black, about `#141518` | Slightly cooler than pure black |
| Raised panel | about `#1D1F22`, with hairline border `rgba(255,255,255,.06–.08)` | Separated by tone and hairline, not shadow |
| Focal surface | pure white | Exactly one per screen |
| Primary text on ink | about `#F2F2F3` | |
| Secondary text on ink | about `#8E9299` | Meta, page refs, sub-lines |
| Primary text on white | about `#111` | |
| Secondary on white | about `#6B6D72` | "28 min faster than…" |
| Unit grey on white | about `#9D9FA3` | "h", "min" next to the giant figure. **Fails 3:1 against white; must darken slightly** |
| Accent | burnt orange about `#D9662B` | Appears **only** on the physical "ON HOLD" tag and the pharmacy label rule. The UI itself has no accent colour |
| Success | **not green**: white check in a solid black circle, and plain check glyphs in lists | Status is shown by glyph and words |

### Type
- One neo-grotesk family (Inter or Suisse-like), with weights 400, 500 and 600.
- Approximate scale: 12 (labels, meta), 13 (nav, page refs), 14 (body, list titles), 16 (key values), 20 (card title "Approved", hero title), about 110 (figure).
- The figure uses tight negative tracking. Its **units are set much smaller (about 40%) and grey**, baseline-aligned. This is the most recognisable typographic move.
- Labels ("Decided in", "Auth number", "Valid") are small, grey, sentence case, and never uppercase.
- The breadcrumb count "58" is grey and sits after the bold name.

### Spacing, radius, borders, elevation
- Spacing feels like a 4 px base with 8/12/16/24/28 steps.
- Radius is about 16 px on panels and cards, about 10 px on buttons, and full on the avatar and check badge. The rounding is not uniform.
- Borders are hairlines only: dividers inside the white card and row separators in the list panel. The outlined button has a light grey 1 px border.
- **No shadows inside the app.** Elevation is tone (ink → raised ink → white).

### Icons and images
- Icons are thin (about 1.5 px) line glyphs: check, download arrow. They are functional only and never decorative.
- Photography is realistic, studio-lit and desaturated, with text overlaid top-left (on the bag) or bottom-left over a dark scrim (on the portrait).

### Components and visible states
- **Top bar tabs**: active tab is white text with a short white underline (about 30 px wide, 2 px high). Inactive tabs are grey. Counts appear inline in grey ("Documents 8").
- **Breadcrumb**: grey parent / white current + grey count.
- **Avatar**: initials on a warm beige circle.
- **Status header**: title (20 px, 500) + "by Northstar Health Plan" (14 px grey) + black circle check badge on the right.
- **Big figure** with grey units, then a bold outcome sentence and a grey comparison sentence.
- **Timeline**: time column (grey), a dot column (hollow grey dots for past steps, solid dot for the current or final step, joined by a hairline), and content (title 14/500 + sub-line 12 grey).
- **Key-value pairs**: label 12 grey over value 16/500.
- **Secondary button**: white fill, 1 px grey border, about 44 px tall, radius 10, leading icon.
- **Segmented progress**: five short dashes in a row + "**5** of 5 met" (number bold, rest grey).
- **Checklist rows**: check glyph, title 14 white, sub 12 grey (sometimes two sub-lines), right-aligned page ref, and a hairline between rows.
- **Media caption**: bold line + check-glyph sub-line over a dark bottom scrim.

## 3. Reference image 2: phone session timer

Mockup framing to ignore: the lilac canvas and the device silhouette with its about 44 px radius.

### Layout
- Single column, centred, phone-first. Content order from top to bottom: title row (title left, close button right), large dial (about 85% of the width), task name, two-column stats, control bar.
- Generous vertical rhythm. Each block is separated by about 40–56 px.

### Colour roles
- **Full-bleed vertical gradient**: deep maroon `#3A0503` at the top → red `#8E1A06` → orange `#F07A1C` → light orange `#FFA13A` at the bottom. This is the only gradient in either image, and it **is** the screen's identity.
- White for all text and the bezel ring. **Black** for the active arc and the tick marks on the white bezel.
- Translucent white (about 15–25% alpha) for the outer ring, the close button and the control bar. A single orange hairline marks "now" at the 3 o'clock position.
- **White text on the lower orange fails WCAG contrast** (about 2.2:1 for the lap times). This has to be fixed in our version.

### Type
- A heavier grotesk (Helvetica Neue / Inter Bold style), weight 700 for the title and every number.
- Scale: about 34 px title, about 36 px time inside the dial, about 36 px stats, about 18 px task name, about 16 px labels at 60% white.
- Tabular numerals with colons. Small index numbers ("02", "01") sit superscript-left of each row in a muted tone.

### Components and states
- **Dial**: outer translucent ring with clock numerals and very fine radial hairlines (densest on the active side). Inside it, a white bezel ring with black major and minor ticks, an inner disc showing the gradient through it, and a centred time. A **thick black arc with round caps** sweeps the outer ring (3 → 5) to show a segment, and an orange tick marks the current point.
- **Round glass close button**: about 64 px, translucent fill, white X.
- **Control bar**: translucent capsule with a hairline light border. It holds secondary actions (play, restart) as outline glyphs, and the **primary action as a solid white circle with a black glyph**, raised slightly out of the bar.
- **Stat pairs**: muted label above a big bold number, with an indexed list of rows.

## 4. The design's character

1. **The number is the interface.** Each view has one oversized figure that answers the user's real question (how long, which one). Units, labels and context step down in size and tone around it.
2. **Monochrome chrome, one warm signal.** The working UI is ink, white and greys. Warm colour (maroon → orange) is held back for the single moment that matters, or appears in real-world objects, never as decoration.
3. **Flat and tonal.** Depth comes from ink → raised ink → white, plus hairlines. Panels are large and calmly rounded. Controls are smaller and less rounded, and circles are reserved for badges and the primary control.
4. **Lists are typography, not widgets.** Glyph, title, grey meta, right-aligned reference, hairline. No zebra striping, chips, coloured pills or icon tiles.
5. **Copy is specific, quantified and human.** "28 min faster than Calder's 6 h 40 median." "by you." "Filed from the fax by you · identity matched." Sentence case throughout.

**What it deliberately avoids:** drop shadows on content, coloured status pills, decorative or filled icons, multiple accent colours, cards nested in cards, dense tables with heavy headers, uppercase labels, gradients anywhere except one deliberate full-bleed moment, and uniform rounding.

## 5. Signature details (what makes it recognisable)

1. **Giant figure with small grey units**: `6 h 12 min`. In SmartQ: `12 ahead`, `10–15 min`, `042`.
2. **Segmented dash progress with "n of m"**: `━ ━ ━ ━ ━ 5 of 5 met`. In SmartQ: application form steps, evidence checklist, and the priority 2:1 streak on the console.
3. **Dot timeline with times in a left column**: hollow for past steps, solid for the current one. In SmartQ: ticket history and application history.
4. **Black circle check badge** on the focal white card: the product's "done" seal. In SmartQ: served, approved.
5. **Bezel dial with black arc and orange "now" tick**. In SmartQ: the student's wait ring.
6. **Translucent capsule control bar with a solid white circle primary**. In SmartQ: the attendant's call controls, and the student's controls on the called screen.
7. **Maroon → orange full-bleed gradient**. In SmartQ: reserved for "It's your turn".
8. **Top bar**: breadcrumb with grey count, centred tabs with a short underline, and grey meta beside an initials avatar.

## 6. Problems found in the references (affect the build)

| # | Problem | Resolution proposed |
|---|---|---|
| R1 | Image 2: white text on the light-orange half of the gradient is about 2.2:1 (fails AA). | Keep the gradient's character but end it at burnt orange `#C2410C`, which measures 5.18:1 with white. Text is placed only where contrast is at least 4.5:1, or 3:1 for figures 24 px and up. |
| R2 | Image 1: grey units next to the big figure are about 2.6:1 on white. | Units become `#85878C` (3.6:1). They are always at least 24 px, so 3:1 applies. |
| R3 | Image 1: some ink meta greys are borderline at 12 px. | Tertiary text on raised ink is set to `#8B8F97` (5.09:1). |
| R4 | Both images rely on photography we don't have (product shots, staff portrait). | Use no stock photography. The "media panel" role goes to real content: uploaded evidence documents in the admin review. Elsewhere the dial and figures fill that role. |
| R5 | Image 2's pill control bar and round close button go against the brief's "avoid pill shapes" rule. | The images do use them, so they stay, but only as the single ControlBar component and round icon buttons. All other controls use radius 10. |
