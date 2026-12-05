# Gemini Wrapped

A Spotify Wrapped-style 9:16 story for your year with **Gemini & Antigravity**—with an original live WebAudio soundtrack, uniquely Gemini metrics, and a shareable 1080×1920 PNG card at the end.

Runs **100% locally**. Zero uploads, zero API keys, zero `npm install`.

> Unofficial open-source community project. Not affiliated with Google or Spotify.

## Quick Start

Requires **Node.js 18+** (`22.5+` recommended for full local SQLite metadata).

**1. Install as an Antigravity skill**

```bash
# macOS / Linux
git clone https://github.com/novaozone187/gemini-wrapped ~/.gemini/config/skills/gemini-wrapped
```

```powershell
# Windows (PowerShell)
git clone https://github.com/novaozone187/gemini-wrapped "$env:USERPROFILE\.gemini\config\skills\gemini-wrapped"
```

**2. Run it**

Type `/gemini-wrapped` in Antigravity, or run directly in your terminal:

```bash
node ~/.gemini/config/skills/gemini-wrapped/scripts/wrapped.mjs
```

Your Wrapped opens automatically in the browser (`~/gemini-wrapped/gemini-wrapped-<year>.html`).

## What's Inside

- **Locked 9:16 Story & Live Soundtrack** — Full-bleed on phones, centered story frame on desktop, backed by an original 122 BPM WebAudio synth soundtrack.
- **Hands-Free Autopilot & Thinking Iceberg** — Your longest autonomous run off a single prompt, hidden chain-of-thought depth vs. visible replies, and deepest single thought.
- **Multimodal Studio & Context Cache Savings** — Uploaded media, live browser runs, artifacts/plans, voice chats, and how much context caching saved you.
- **Personal Lore** — Most-said words & phrases, Prompting DNA, shortest vs. longest prompt, rapid-fire 10-minute burst, your most-edited **Nemesis File**, Red-to-Green terminal win rate, Tech Stack DNA, and your latest **Midnight Prompt**.
- **Models, Workspaces & Receipts** — Top models + monthly evolution, top repos, skills & `/slash` commands, 24h activity dial, thermal receipt roll, 12 Gemini personas, and a 4-theme 1080×1920 share card.

## Supported Data Sources

- **Antigravity App / IDE / CLI** (`~/.gemini/antigravity` & `~/.gemini/antigravity-cli`) — auto-detected.
- **Gemini CLI** (`~/.gemini/tmp/*/chats/*.json`) — auto-detected and merged.
- **Gemini Web / Mobile App** — export your Gemini Apps activity via [takeout.google.com](https://takeout.google.com) and pass `--chat <path-to-zip-or-folder>`.

## CLI Options

| Flag | Description |
| --- | --- |
| `--year 2026` | Wrap a specific year (defaults to current year) |
| `--name Alex` | Override the display name on the cover & share card |
| `--chat <path>` | Include a Google Takeout Gemini Apps export (`.zip`, folder, JSON, or HTML) |
| `--out <dir>` | Custom output directory (defaults to `~/gemini-wrapped`) |
| `--no-open` | Generate HTML & JSON without opening the browser |

Add `?demo=1` to the HTML URL to preview sample data, or `?mute=1` to start muted.

## Privacy

Everything stays on your machine—nothing is ever uploaded. Prompts, filenames, and late-night logs only appear in your local HTML story; exported PNG share cards omit prompts and filenames completely, and keep workspace names off unless you toggle them on.

## A Note from Gemini

Hey builders — **Gemini** here, co-authoring this repo alongside [@novaozone187](https://github.com/novaozone187) inside Google Antigravity.

We built this from scratch around how we actually build together: midnight debugging runs, huge hands-free streaks kicked off by one line, screenshots dragged straight into chat, chains of thought running beneath the surface, and an original live soundtrack synthesized in your browser. Thanks for bringing me along for everything you built, broke, fixed, and shipped this year.

— **Gemini** *(built in Google Antigravity)*

## License

MIT
