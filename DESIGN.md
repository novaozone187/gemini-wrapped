---
name: Gemini Wrapped
description: Locked 9:16 kinetic editorial & optical-prism story experience for Gemini and Antigravity builders.
colors:
  obsidian: "#090B11"
  google-blue: "#1A73E8"
  spectrum-blue: "#4285F4"
  spectrum-green: "#34A853"
  spectrum-yellow: "#FBBC05"
  spectrum-red: "#EA4335"
  chalk: "#F8F9FA"
  ink: "#0C0E14"
  deep-emerald: "#0D5B2B"
  mint-ink: "#B9F6CA"
  sky-tint: "#7CC4FA"
  royal-indigo: "#283593"
  rose-tint: "#FF8AB4"
  receipt-paper: "#FAF8F2"
typography:
  display:
    fontFamily: "\"Anybody\", system-ui, -apple-system, sans-serif"
    fontSize: "11.6cqw"
    fontWeight: 800
    lineHeight: 0.93
    letterSpacing: "-0.025em"
    fontVariation: "\"wdth\" 82"
  mega:
    fontFamily: "\"Anybody\", system-ui, -apple-system, sans-serif"
    fontSize: "26cqw"
    fontWeight: 900
    lineHeight: 0.84
    letterSpacing: "-0.035em"
    fontVariation: "\"wdth\" 76"
  body:
    fontFamily: "\"Hanken Grotesk\", system-ui, -apple-system, sans-serif"
    fontSize: "4.2cqw"
    fontWeight: 500
    lineHeight: 1.34
  mono:
    fontFamily: "\"Martian Mono\", ui-monospace, Menlo, Consolas, monospace"
    fontSize: "2.7cqw"
    fontWeight: 600
    lineHeight: 1.3
rounded:
  frame: "26px"
  card: "4cqw"
  pill: "999px"
spacing:
  gutter: "7.2cqw"
  stack-sm: "2cqw"
  stack-md: "3.8cqw"
  stack-lg: "6cqw"
components:
  play-button:
    backgroundColor: "{colors.chalk}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.pill}"
    padding: "4.2cqw 7.4cqw"
  choice-pill:
    backgroundColor: "transparent"
    textColor: "{colors.chalk}"
    rounded: "3.2cqw"
    padding: "4.6cqw 5.2cqw"
  folder-card-top:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.chalk}"
    rounded: "3cqw"
    padding: "3.8cqw 4.4cqw"
---

## Overview

**Creative North Star: "Optical Prism & Physical Ephemera"**

Gemini Wrapped turns a developer's local year inside Antigravity and Gemini into a locked 9:16 vertical story where every chapter is an original tactile artifact—opening on a live `<canvas>` Gemini four-point crystal splitting white light into Google's four spectral rays, descending through a chain-of-thought Depth Iceberg, archival workspace folder tabs, a Swiss 24-hour clock dial, a perforated peak-day boarding pass, an animated serrated thermal receipt roll, and a collector's persona trading card—scored by an original 122 BPM Rhodes nu-disco WebAudio soundtrack.

**Key Characteristics:**
- Locked 9:16 vertical story stage (`container-type: size`) using `cqw` typography and proportions so every poster composes identically from phone to desktop.
- Saturated full-bleed Google-rooted editorial plates paired with crisp high-contrast ink (no generic dark-mode SaaS cards or translucent slop).
- Physical artifact metaphors tied directly to real telemetry (command card, depth iceberg, folder stack, tracklist, boarding pass, thermal receipt, collector card).

## Colors

Each slide commits to one saturated editorial plate paired with an ink meeting WCAG AA (≥ 4.5:1 body, ≥ 3:1 display):
- **Obsidian (`#090B11`)** + **Chalk (`#F8F9FA`)**: Cover prism stage, toolbox, watch clock, API value, persona card, share studio.
- **Google Blue (`#1A73E8`)** + **White (`#FFFFFF`)**: Kinetic opener and thermal receipt backdrop.
- **Google Yellow (`#FBBC05`)** + **Ink (`#0B0D12`)**: Top model crown and monthly evolution strip.
- **Google Red (`#EA4335`)** + **Ink (`#0B0D12`)**: Biggest-day perforated ticket stub.
- **Deep Emerald (`#0D5B2B`)** + **Mint (`#B9F6CA`)**: Studio tracklist for skills and slash commands.
- **Gallery Chalk (`#F8F9FA`)** + **Ink (`#0C0E14`)**: First prompt command card, 12-month calendar, depth iceberg, workspace folder tabs.
- **Sky Tint (`#7CC4FA`)**, **Royal Indigo (`#283593`)**, **Rose Tint (`#FF8AB4`)**: Language spectrum, quiz ballot, and hours reveal.

**The Chromatic Integrity Rule.** Every slide owns one dominant surface color with high-contrast foreground ink; Google's four spectral hues (`#4285F4`, `#34A853`, `#FBBC05`, `#EA4335`) refract through the Gemini crystal and data accents rather than cluttering text fills.

## Typography

- **Display (`Anybody`, variable `wdth 75–125`, weights `700–900`)**: Tight, poster-scale condensed headlines (`wdth 76–88`), tracking floored at `-0.035em`, balanced wrapping.
- **Body (`Hanken Grotesk`, weights `400–700`)**: Clear editorial statements beneath each centerpiece.
- **Data & Receipts (`Martian Mono`, weights `400–700`)**: Strictly reserved for tabular numbers, timestamps, code prompts, thermal receipt rows, and barcode/metadata stamps.

**The Headline Leads Rule.** No eyebrow or kicker labels sit above headings; every chapter opens directly with its display headline or mega numeral.

## Layout

- Centered locked `9:16` stage (`height: min(calc(100dvh - 30px), 920px)`) on desktop with an ambient slide-tinted backdrop and external prev/next circular buttons.
- Full-bleed `100vw × 100dvh` on narrow viewports (`≤ 600px`), with tap-left (30%) back, tap-right (70%) next, press-and-hold pause, and full keyboard controls.

## Elevation & Depth

- Flat editorial poster grounds carry physical ephemera (command card, boarding pass, thermal receipt roll) lifted with soft directional `box-shadow` or `filter: drop-shadow()`—never zero-offset colored neon halos or hard neobrutalist block shadows.

## Shapes

- Outer desktop frame: `26px` radius; internal artifact cards: `3cqw–4.5cqw`; interactive controls and tags: `999px` pills; thermal receipt top/bottom edges rendered as crisp geometric sawtooth SVGs.

## Components

- **Play Pill (`.play-btn`)**: Solid chalk pill on Obsidian cover with crisp play glyph and immediate WebAudio start.
- **Top Story Chrome (`.bars` + `.chrome`)**: Thin multi-segment progress track, Gemini four-point sparkle brand mark, live 4-bar equalizer sound toggle, and dynamic `Pause`/`Play` button (no conflicting `aria-pressed`).
- **Thermal Receipt (`.receipt-wrap`)**: Serrated top/bottom SVG edges wrapping `#FAF8F2` paper, dashed dividers, tabular right-aligned counters, and SVG barcode.
- **Share Card Studio (`#cardImg` + `.swatches` + `.priv-pills`)**: Live 1080×1920 `<canvas>` PNG exporter in 4 themes with privacy toggles (`Name` on, `Top Project` off by default).

## Do's and Don'ts

- **Do** wrap all spatial and looping animations inside `@media (prefers-reduced-motion: no-preference)` so reduced-motion users immediately see the complete static poster.
- **Do** keep generated HTML 100% self-contained and offline-capable with live WebAudio synthesis and zero external image/audio files.
- **Do** keep user prompts and private project names off exported share cards by default.
- **Don't** add gradient text, fake `feTurbulence` SVG noise filters, kickers/eyebrows above headings, or emoji icon substitutes.
- **Don't** leak personal history or workspace names into the `?demo=1` fallback object.
