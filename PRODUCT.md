# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Casual and daily puzzle players looking for a focused, distraction-free 5-letter word guessing game on desktop and mobile browsers.

## Product Purpose

Deliver a fast, responsive 5-letter word puzzle (Daily and Random modes) with optional Hard Mode constraints, timed runs, contextual hints, and local statistics — all fitting on a single screen without clutter.

## Operating Context

Single-page static web application (`index.html`, `style.css`, `script.js`, `words.js`) with offline PWA support (`manifest.json`, `sw.js`) and `localStorage` persistence for stats and preferences.

## Capabilities and Constraints

- 6-attempt × 5-letter grid with physical and on-screen keyboard input.
- Daily word mode and unlimited Random word mode.
- Optional Hard Mode (must reuse revealed letters) and Timer Mode (3m / 5m / 10m).
- Up to 3 hints per game, Web Audio synthesized sound effects, and emoji share export.
- Single crisp white editorial theme (`data-theme="light"`).

## Brand Commitments

- Name: **WORDLEX**
- Visual commitment: Clean white editorial surface (`#fafafa` / `#ffffff`) with high-contrast semantic tile states.

## Product Principles

- **Single-screen fit:** Header, mode badge, 5×6 board, and full keyboard fit inside `100dvh` without vertical scrolling.
- **Immediate clarity:** Tile states, active typing cell, and keyboard feedback are unmistakable at a glance.
- **Zero friction:** Instant load, responsive keyboard/touch input, and clean modal overlays.
