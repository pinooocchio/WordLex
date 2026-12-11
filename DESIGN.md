---
name: WORDLEX
description: A crisp white editorial 5-letter word puzzle designed for single-screen focus.
colors:
  paper-bg: "#fafafa"
  surface-pure: "#ffffff"
  surface-muted: "#f3f4f6"
  ink-primary: "#111827"
  ink-secondary: "#4b5563"
  ink-muted: "#525866"
  correct-green: "#16a34a"
  present-amber: "#d97706"
  absent-slate: "#787c7e"
  error-red: "#dc2626"
typography:
  display:
    fontFamily: "Syne, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0.08em"
  body:
    fontFamily: "Manrope, sans-serif"
    fontSize: "0.88rem"
    fontWeight: 600
  mono:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "1.35rem"
    fontWeight: 700
rounded:
  key: "9px"
  tile: "11px"
  board: "20px"
  modal: "22px"
spacing:
  tile-gap: "clamp(5px, 0.75vh, 7px)"
  section-gap: "clamp(8px, 1.4vh, 14px)"
components:
  tile:
    backgroundColor: "{colors.surface-pure}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.tile}"
  key:
    backgroundColor: "#e5e7eb"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.key}"
  button-primary:
    backgroundColor: "{colors.ink-primary}"
    textColor: "{colors.surface-pure}"
    rounded: "12px"
    padding: "12px 16px"
---

# Design System: WORDLEX

## Overview

**Creative North Star: "Editorial Precision Instrument"**

WORDLEX pairs a clean porcelain-white canvas (`#fafafa`) with crisp hairline borders, geometric sans-serif typography, and tactile keycap physics. Every element serves the 5×6 puzzle grid: chrome stays minimal in the top bar while semantic tile and key colors carry the visual weight.

**Key Characteristics:**
- Single white theme (`data-theme="light"`) with subtle ambient warmth and fine paper grain.
- Single-screen `100dvh` layout where header, mode pill, board, and keyboard never clip.
- High-contrast semantic states (`>= 4.5:1` for UI text) and `tabular-nums` for timers and statistics.

## Colors

- **Paper Canvas (`#fafafa`)** & **Pure Surface (`#ffffff`)**: Primary background, board tiles, and modal cards.
- **Ink Primary (`#111827`)**, **Ink Secondary (`#4b5563`)**, **Ink Muted (`#525866`)**: High-contrast text hierarchy.
- **Correct (`#16a34a`)**, **Present (`#d97706`)**, **Absent (`#787c7e`)**: Unmistakable white-text semantic tile and keycap states.

## Typography

- **Display (`Syne`)**: Wordmark and modal headings.
- **Body (`Manrope`)**: UI controls, tiles, keyboard labels, and modal copy.
- **Mono (`JetBrains Mono`)**: Timer, statistics values, and answer reveal.

## Layout

- Centered `560px` max-width app shell inside `100dvh`, using `clamp(44px, min(6.6vh, 13.5vw), 58px)` for square tiles.
- `680px` max-width sticky translucent header (`58px` height).

## Elevation & Depth

- Soft ambient shadows (`0 20px 50px -15px rgba(17, 24, 39, 0.1)`) on the board bezel and modals, paired with `1px` hairline borders.
- Tactile 3D keycap lip (`0 2px 0 #c2c8d2`) that depresses on `:active`.

## Shapes

- Rounded-square tiles (`11px`), keycaps (`9px`), board bezel (`20px`), modals (`22px`), and pill badges/toasts (`999px`).

## Components

- **Header Icon Buttons**: `36×36px` (`10px` radius) SVG-only controls with subtle hover fill.
- **Puzzle Tiles**: Square grid cells with active-row border lift, `.active-cell` focus ring, pop on entry, and 3D `rotateX` flip reveal.
- **On-Screen Keyboard**: 3-row QWERTY layout with tactile bottom lip and semantic state sync.

## Do's and Don'ts

- **Do** keep all text at `>= 11px` (`0.72rem`+) and `>= 4.5:1` contrast.
- **Do** use exponential ease-out (`--ease-expo`) instead of bounce/elastic easing.
- **Don't** add extra themes or clutter the `100dvh` viewport.
