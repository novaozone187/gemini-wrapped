# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Zero-dependency Node.js CLI (`scripts/*.mjs`, using built-in `node:sqlite`) that scans local Gemini/Antigravity history and compiles a single self-contained offline HTML story (`assets/template.html`) with live WebAudio synthesis and `<canvas>` 1080×1920 PNG export.

## Users

Open-source community of Gemini builders across **Antigravity** (App, IDE, CLI), **Gemini CLI** (`@google/gemini-cli`), and **Gemini web/mobile apps** (via Google Takeout export) who want a private, shareable year-in-review story installable as a one-command Antigravity skill (`/gemini-wrapped`).

## Product Purpose

Give the Gemini and Antigravity community an original, first-class year-in-review story built from scratch—celebrating Gemini-native intelligence (chain-of-thought thinking depth, model evolution across Flash/Pro/Gemini 4, parallel subagent orchestration, skills, and local engineering receipts) with an original soundtrack and privacy-safe 1080×1920 share card.

## Positioning

- Built natively around local `~/.gemini/antigravity`, `~/.gemini/antigravity-cli`, `~/.gemini/tmp` (Gemini CLI), and Google Takeout Gemini Apps exports (`--chat`).
- Locked 9:16 vertical story experience combining a live optical Gemini crystal prism cover, a chain-of-thought Depth Iceberg, monthly model evolution, workspace folder tabs, a 24-hour Swiss watch dial, a peak-day perforated ticket stub, an animated thermal receipt roll, and a collector's persona trading card.
- Original 122 BPM Rhodes nu-disco WebAudio soundtrack synthesized entirely in-browser with zero external audio files.

## Operating Context

- Installed globally (`~/.gemini/config/skills/gemini-wrapped/`) or per-workspace (`.agents/skills/gemini-wrapped/`) and triggered via `/gemini-wrapped` or `node scripts/wrapped.mjs`.
- Generates a permanent offline HTML file (`~/gemini-wrapped/gemini-wrapped-<year>.html`) + JSON summary. Nothing ever leaves the user's computer.

## Capabilities and Constraints

- Single self-contained HTML template (`assets/template.html`) with `/*__WRAPPED_DATA__*/null` injection.
- Zero external runtime dependencies, zero API keys, zero telemetry.
- Generic sample dataset built in for `?demo=1` preview mode.
- Shareable 1080×1920 PNG omits prompts completely and hides workspace names by default behind an explicit toggle.
- Unofficial open-source community project (MIT licensed, not affiliated with Google or Spotify).

## Product Principles

1. **Unmistakably Gemini & Antigravity**: Highlight thinking depth, model lineage, subagents, skills, and local engineering craft.
2. **Local-First & Privacy-Honest**: Nothing leaves the machine; share cards protect private prompts and workspace names by default.
3. **Locked 9:16 Story Craft**: Every slide is a self-contained physical/editorial artifact paced to live synthesized music.
4. **Honest Estimates**: API-equivalent value and modeled percentiles explain their assumptions clearly.
5. **One-Command Community Skill**: Zero setup friction—clone into `~/.gemini/config/skills/gemini-wrapped` and run `/gemini-wrapped`.

## Accessibility & Inclusion

- WCAG AA contrast (≥ 4.5:1 body, ≥ 3:1 large display/controls) across all slide themes and share card palettes.
- Full keyboard navigation, `:focus-visible` outlines, `aria-live="polite"` announcements, `prefers-reduced-motion` support, and Windows `forced-colors` fallbacks.
