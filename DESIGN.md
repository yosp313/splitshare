---
name: SplitShare
description: A warm, plainspoken tool for splitting a shared meal fairly.
colors:
  light:
    ground: '#f5f2ea'
    paper: '#fbfaf6'
    raised: '#ffffff'
    sunk: '#eeeade'
    ink: '#16140f'
    ink-2: '#4f4b41'
    muted: '#6d685d'
    line: '#e3ddd0'
    line-strong: '#cbc4b3'
    yellow: '#f4c63d'
    yellow-soft: '#fff4cc'
    yellow-line: '#ecd68a'
    yellow-ink: '#4d4328'
    coral: '#c9532c'
    blue: '#6d7fce'
    success: '#2e7d4f'
    pending: '#86610f'
    error: '#b3261e'
  dark:
    ground: '#12122a'
    paper: '#1a1a2e'
    raised: '#25263a'
    sunk: '#0f0f24'
    ink: '#e8e6e1'
    ink-2: '#cfcdc6'
    muted: '#aaa8a0'
    line: '#3a3c53'
    line-strong: '#4d4f6b'
    yellow: '#f4c63d'
    yellow-soft: '#2f2a1c'
    yellow-line: '#6b5c2a'
    yellow-ink: '#f2dc94'
    coral: '#ee8a68'
    blue: '#8c9be0'
    success: '#7cc48a'
    pending: '#e0b954'
    error: '#f0877d'
typography:
  display:
    fontFamily: 'Manrope, sans-serif'
    fontSize: 'clamp(48px, 7.4vw, 88px)'
    fontWeight: 800
    lineHeight: 0.96
    letterSpacing: '-0.045em'
  heading:
    fontFamily: 'Manrope, sans-serif'
    fontSize: 'clamp(30px, 3.6vw, 44px)'
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: '-0.035em'
  title:
    fontSize: '20px–26px'
    fontWeight: 800
    letterSpacing: '-0.02em to -0.03em'
  body:
    fontSize: '15px'
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontSize: '13px–14px'
  label:
    fontFamily: 'DM Mono, monospace'
    fontSize: '11px'
    letterSpacing: '0.08em'
    textTransform: uppercase
rounded:
  control: '8px–12px'
  panel: '12px'
  card: '18px'
  modal: '20px'
  pill: '999px (status badges, room chip, date chip only)'
  circle: 'avatars and icon buttons'
spacing:
  scale: '4 · 8 · 12 · 16 · 20 · 24 · 32 · 40'
  gutter: '24px desktop, 16px mobile'
  page-max: '1180px'
components:
  button-primary:
    backgroundColor: '{colors.ink}'
    textColor: 'on-ink (#fff light, #12122a dark)'
    rounded: '10px'
    height: '44px (48px coarse pointer)'
  button-accent:
    backgroundColor: '{colors.yellow}'
    textColor: '#16140f'
    rounded: '10px'
    height: '44px (48px coarse pointer)'
  card:
    backgroundColor: '{colors.paper}'
    rounded: '18px'
    padding: '20px–28px'
---

# Design System: SplitShare

## Overview

**Creative North Star: "A good table, made legible."**

A warm paper ground, black ink, and small signals of yellow and coral make a practical money tool feel human. The voice is direct and lightly editorial: confident headlines, quiet supporting copy, and ruled surfaces that keep the arithmetic auditable.

**Key Characteristics:**
- Warm off-white ground (light) or deep navy ground (dark). Never pure black or pure white backgrounds.
- Ink for text and the primary action; yellow for selection, claims, and the one thing to do next; coral for warmth and emphasis.
- One token set per theme in `src/styles.css`. Components reference tokens only, so dark mode needs no per-component overrides.
- Body text is 15px, supporting text 13–14px, mono labels 11px. Nothing smaller.

## Colors

Defined as CSS custom properties on `:root` (light) and `[data-theme="dark"]`. Do not hardcode hex values in components; the only literals are `#16140f` on yellow surfaces (yellow stays yellow in both themes) and the translucent shadows.

### Roles
- **ground / paper / raised / sunk**: page, cards, inputs and active segments, wells and inset areas.
- **ink / ink-2 / muted**: primary, secondary, and tertiary text. `muted` still clears 4.5:1 on `ground`.
- **line / line-strong**: decorative rules versus control borders.
- **yellow family**: actions, claimed items, the "Your total" card, copy-success states.
- **coral**: hero emphasis, "Add another item", the empty-state headline.
- **success / pending / error** with matching soft surfaces: settlement badges, alerts, sync status.
- **invite-\***: the room-invite card is intentionally high-contrast in both themes (near-black in light, raised navy in dark).

### Named Rules
**The Fair Total Rule.** The amount a person owes is the largest number on the room screen. It leads the sidebar on desktop and is pinned in a bottom bar on mobile.

## Typography

**Display / Body:** Manrope (Noto Sans Arabic in the fallback stack; `<html dir="auto">`). **Labels, codes, quantities:** DM Mono. Fonts load via `<link>` in `index.html`.

Tracking tightens with size (`-0.045em` at display, `-0.02em` at titles, none on body). Numbers that change or align use `font-variant-numeric: tabular-nums`. Form inputs are 16px so iOS never zooms.

## Layout

- **Welcome:** two columns (message left, one entry card right, 440px) collapsing to one column below 860px.
- **Room:** receipt column plus a 340px sidebar (300px below 1000px), one column below 860px. Sidebar order: your total, invite, people, friends.
- **Top bar:** sticky, blurred ground. Brand, a centered room-code chip that copies the invite, then Install, Leave, theme toggle, avatar. Labels collapse to icons below 640px.
- **Mobile:** 16px gutters, a fixed "Your total · Details" bar with safe-area padding, modals become bottom sheets.
- **Item rows:** `qty | name + who claimed | price + remove | claim`. Below 1000px the claim button drops to a second row; below 640px price joins it.

## Elevation & Depth

Mostly tonal (ground → paper → raised) with fine rules. Three shadows: `sm` for active segments, `md` for the welcome card and primary-button hover, `lg` for modals. The empty-state receipt tile keeps a hard offset shadow as the product's one signature flourish.

## Shapes

8–12px for controls, 12px for panels, 18px for cards, 20px for modals. Pills are reserved for small status labels (badges, room chip, date chip). Circles are avatars and icon buttons only.

## Components

### Buttons
`btn-primary` (ink), `btn-accent` (yellow), `btn-ghost` (outlined), `btn-text` (quiet). Sizes `sm` (36px), default (44px), `lg` (52px); all grow on coarse pointers. Hover lift only under `(hover: hover)`. Disabled drops to 50% opacity. Submit buttons show a pending label while a request is in flight.

### Inputs
White (`raised`) fill, 1px `line-strong` border, 10px radius, labels above at 13px/700. Focus is an ink border plus a 4px translucent yellow halo. Inline item fields are borderless until hover or focus. Money inputs carry an `EGP` prefix.

### Focus
Every interactive element gets a 2px ink outline with 2px offset (`:focus-visible`). Yellow alone is never the only focus signal.

### Claim button
Outlined "+ Add me" when unclaimed, filled yellow "✓ Added" when claimed, with `aria-pressed`. Claimants appear under the item name as an avatar stack and names; unclaimed items read "Split by everyone", matching the math.

### Modals
Used for the profile editor and install guide. Scrim with blur, Esc and outside-click close, body scroll locked, Tab focus trapped inside, focus returned to the opener on close. Bottom sheet below 640px.

### Status
Settlement badges: **Host** (neutral), **Not paid** (plain muted text), **Marked paid** (pending), **Confirmed** (success). Sync trouble shows as a banner under the top bar and turns the room-chip dot red.

## Do's and Don'ts

### Do:
- **Do** keep the fair amount and the next action obvious within seconds.
- **Do** reference tokens; add a token before adding a literal color.
- **Do** keep touch targets at 44px or larger on coarse pointers.
- **Do** let spacing and rules organize dense receipt information.
- **Do** respect `prefers-reduced-motion` (already handled globally).

### Don't:
- **Don't** turn the room into a dashboard of equal cards; the receipt leads.
- **Don't** use gradients (except the photo caption scrim), neon glow, or decorative illustrations.
- **Don't** imply payment verification; SplitShare only hands off to InstaPay and records the user's settlement mark.
- **Don't** hide claim state behind a modal or hover.
- **Don't** set text below 11px.
