# Gemini Wrapped

Your year with **Gemini & Antigravity**, told as an interactive 9:16 story—complete with a live optical Gemini prism, an original 122 BPM Rhodes nu-disco WebAudio soundtrack, a chain-of-thought Thinking Iceberg, an unrolling thermal receipt, your Gemini persona card, and a privacy-safe 1080×1920 share card at the end.

Everything runs **100% locally** on your machine. Zero uploads, zero API keys, zero `npm install`.

> Unofficial open-source community project. Not affiliated with Google or Spotify.

## Highlights

- **Locked 9:16 Story Player**: Full-bleed on phones, centered framed story on desktop with tap-left/tap-right, press-and-hold pause, and full keyboard controls (`ArrowLeft` / `ArrowRight` / `Space` / `p` / `m`).
- **Original Live Soundtrack**: Synthesized entirely in-browser via WebAudio (122 BPM E-major/C#m9 Rhodes chords, funky octave synth-bass, crisp drums, melodic hooks, risers & drops) with a live 4-bar equalizer.
- **Uniquely Gemini & Antigravity Slides**:
  - **Live Gemini Optical Prism Cover**: Refracting four-point crystal splitting white light into Google's four spectral rays.
  - **The Thinking Iceberg**: Compares visible reply words above the waterline against hidden chain-of-thought reasoning words plunging deep beneath the surface.
  - **Model Crown & Monthly Evolution**: Detects exact models across Antigravity transcripts and `conversations/*.db` SQLite metadata, plus shows how your top model evolved month by month.
  - **Workspace Folder Stack & Studio Tracklist**: Top repositories, most-loaded skills, `/slash` commands, toolbox calls, and MCP connectors.
  - **24-Hour Swiss Watch Dial & Peak-Day Ticket Stub**: Peak coding hour, busiest weekday, heaviest day, and marathon session.
  - **Animated Thermal Receipt Roll**: Serrated paper roll printing `503`/`429` capacity hiccups survived, context window compactions, `please` count, git commits, subagents deployed, and lines written.
  - **Collector's Persona Trading Card**: 12 archetypes (*The Architect*, *The Shipper*, *The Night Owl*, *The Orchestrator*, *The Toolsmith*, etc.) with custom geometric emblems and a 4-letter callsign.
  - **1080×1920 Share Card**: 4 themes (*Gemini Blue*, *Obsidian Spark*, *Google Yellow*, *Google Chalk*) + live privacy pills (`Name` on, `Top Project` off by default).

## Supported Local Sources

1. **Antigravity App / IDE / CLI** (`~/.gemini/antigravity` & `~/.gemini/antigravity-cli`) — transcripts, SQLite summaries, and per-step model metadata.
2. **Gemini CLI** (`~/.gemini/tmp/*/chats/*.json`) — automatically detected and merged if present.
3. **Google Takeout Gemini Apps Export** (`--chat <path>`) — optional `.zip`, folder, `MyActivity.json`, or `MyActivity.html` from [takeout.google.com](https://takeout.google.com).

## Requirements

- **Node.js 22.5+** (uses built-in `node:sqlite`, zero external npm packages; tested on Node 24).

## Install as an Antigravity Skill

**macOS / Linux:**

```bash
git clone https://github.com/novaozone187/gemini-wrapped ~/.gemini/config/skills/gemini-wrapped
```

**Windows (PowerShell):**

```powershell
git clone https://github.com/novaozone187/gemini-wrapped "$env:USERPROFILE\.gemini\config\skills\gemini-wrapped"
```

## Run

Inside Antigravity, start a chat and type:

```text
/gemini-wrapped
```

Or run it directly from your terminal:

```bash
node ~/.gemini/config/skills/gemini-wrapped/scripts/wrapped.mjs
```

### CLI Options

- `--year 2026` — build Wrapped for a specific year (defaults to current year)
- `--name Alex` — customize the display name on the cover & share card
- `--chat <path>` — include a Google Takeout Gemini Apps export (`.zip`, extracted folder, `MyActivity.json`, or `MyActivity.html`)
- `--out <dir>` — output directory (defaults to `~/gemini-wrapped`)
- `--no-open` — write the HTML & JSON without opening the browser

Add `?demo=1` to the generated HTML URL to preview sample data, or `?mute=1` to start muted.

## Privacy

Everything runs locally on your computer and nothing is ever uploaded. Your first prompt and workspace names appear inside your local HTML story; exported 1080×1920 PNG share cards omit prompt text completely and hide project names by default unless you toggle them on.

## License

MIT
