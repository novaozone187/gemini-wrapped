---
name: gemini-wrapped
description: >-
  Use when someone says "gemini wrapped", "/gemini-wrapped", "my Gemini Wrapped",
  "my year with Gemini", "Antigravity wrapped", or asks for a Spotify Wrapped
  style recap of how they used Gemini and Antigravity. Scans local Antigravity
  and Gemini CLI history on this computer (sessions, prompts, models, skills,
  tools, projects, hours, receipts), plus an optional Google Takeout Gemini Apps
  export, then builds an interactive 9:16 story page with an original live
  synthesized soundtrack, a quiz, a Gemini persona card, and a shareable
  1080x1920 summary card. Nothing is uploaded.
---

# Gemini Wrapped

One command turns a person's local Gemini & Antigravity history into an interactive 9:16 story: optical Gemini prism cover, Hands-Free Autopilot quiz & peak streak, Thinking Iceberg + deepest single thought, Multimodal Studio (uploads, browser runs, plans, voice chats), Most Said Words & catchphrases, Prompting DNA & model gear shifts, Duality of Prompting & Rapid-Fire Peak, monthly model evolution, workspace folder tabs, The Nemesis File, skills & `/slash` tracklist, Red-to-Green Terminal Win Rate, languages & Tech Stack DNA, 24h watch dial, The Midnight Prompt, thermal receipt roll, Photographic Memory context-cache savings, and collector persona card—scored by an original live WebAudio soundtrack and ending with a privacy-safe 1080×1920 PNG share card. Everything stays local on the user's computer—no API key, no `npm install`, no upload.

It reads up to three sources:

- **Antigravity App / IDE / CLI** (`~/.gemini/antigravity` and `~/.gemini/antigravity-cli`): conversation transcripts, SQLite summaries, and `conversations/*.db` per-step model metadata.
- **Gemini CLI** (`~/.gemini/tmp/*/chats/*.json`), automatically merged when present.
- **Google Takeout Gemini Apps export** (`--chat <path>`), when the user supplies a Takeout `.zip`, unzipped folder, `MyActivity.json`, or `MyActivity.html`.

## Run it

1. Verify Node.js is available (`v18+`, with `v22.5+` recommended for built-in `node:sqlite` metadata enrichment):

   ```bash
   node --version
   ```

2. Check if the user provided a Google Takeout export path to pass via `--chat "<path>"`. Otherwise run without `--chat`.

3. Build and open the Wrapped page from this skill directory (passing any `--year`, `--name`, `--out`, or `--no-open` flags requested):

   ```bash
   node "<this skill folder>/scripts/wrapped.mjs" [--chat "<export path>"]
   ```

   - Progress prints to stderr; the generated HTML path (`~/gemini-wrapped/gemini-wrapped-<year>.html`) prints to stdout and opens automatically in the default browser.

4. Read `~/gemini-wrapped/gemini-wrapped-<year>.json` and give the user a short teaser without spoiling the reveals (hours, active days, top model, and that a persona card waits at the end), along with the HTML file path and a note to keep sound on.

## Controls & URL Flags

- Tap right 70% to advance, left 30% to go back, press and hold to pause.
- Keyboard: `ArrowRight` / `Space` / `Enter` (next), `ArrowLeft` (back), `p` (pause), `m` (mute).
- URL flags: `?demo=1` shows generic sample data, `?mute=1` starts muted.

## Privacy

- Read-only local scan under `~/.gemini/` (or `GEMINI_CONFIG_DIR`) plus any `--chat` file provided. Nothing leaves the machine.
- Exported 1080×1920 share cards omit prompt text and filenames completely (first prompt, duality, midnight prompt, and nemesis files stay local-only) and keep workspace names hidden by default unless the user toggles **Top Project: On**.
