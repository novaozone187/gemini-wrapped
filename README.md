# Gemini Wrapped

Your year with **Gemini & Antigravity**, told as an interactive 9:16 story—complete with a live optical Gemini prism, an original 122 BPM Rhodes nu-disco WebAudio soundtrack, a chain-of-thought Thinking Iceberg, an unrolling thermal receipt, your Gemini persona card, and a privacy-safe 1080×1920 share card at the end.

Everything runs **100% locally** on your machine. Zero uploads, zero API keys, zero `npm install`.

> Unofficial open-source community project. Not affiliated with Google or Spotify.

## Highlights

- **Locked 9:16 Story Player**: Full-bleed on phones, centered framed story on desktop with tap-left/tap-right, press-and-hold pause, and full keyboard controls (`ArrowLeft` / `ArrowRight` / `Space` / `p` / `m`).
- **Original Live Soundtrack**: Synthesized entirely in-browser via WebAudio (122 BPM E-major/C#m9 Rhodes chords, funky octave synth-bass, crisp drums, melodic hooks, risers & drops) with a live 4-bar equalizer.
- **Uniquely Gemini & Antigravity Metrics (Not a Claude Wrapped Clone)**:
  - **Live Gemini Optical Prism Cover**: Refracting four-point crystal splitting white light into Google's four spectral rays.
  - **Hands-Free Autopilot & Leverage**: Interactive quiz + reveal of the longest consecutive autonomous streak Gemini executed off **one single prompt**, plus your average actions-per-prompt leverage factor and parallel agent hours.
  - **The Thinking Iceberg & Deepest Single Thought**: Compares visible reply words above the waterline against hidden chain-of-thought reasoning words plunging beneath, including your longest single private thought before Gemini spoke.
  - **Multimodal Studio ("Beyond Text")**: Counts images & media uploaded into chats, live browser automation runs, visual artifacts & architecture plans built, and Gemini voice chats.
  - **Most Said Words & Catchphrases**: Weighted kinetic word wall of your signature vocabulary (stop-word & code-noise filtered) plus your top repeated 2-word phrases.
  - **Prompting DNA & Model Gear Shifts**: Classifies your prompting style (*Telegraphic Boss*, *Surgical Director*, *Spec Architect*, *Deep Briefer*), breaks down commands vs. questions vs. visual prompts vs. slash moves, and counts mid-session model switches.
  - **Duality of Prompting & Rapid-Fire Peak**: Puts your shortest 1-word prompt side-by-side with your longest mega-brief, plus stamps your fastest 10-minute prompt burst of the year.
  - **The Nemesis File**: Crowns the single most-edited boss-fight file you kept coming back to (plus your top 4 runner-up files).
  - **Red-to-Green Terminal Win Rate**: Parses exit codes from local shell runs to show your green-pass percentage (`exit 0`) vs. non-zero failures debugged back to green.
  - **Tech Stack DNA**: Automatically fingerprints your top frameworks, runtimes, and tools (React, Node.js, Vite, Tailwind CSS, Electron, Three.js, Python, Docker, SQLite, PostgreSQL, and more) across prompts, commands, and written code.
  - **The Midnight Prompt**: Pulls the latest hour you stayed up shipping, stamped with exact clock time and the prompt you fired into the dark.
  - **Model Crown & Monthly Evolution**: Detects exact models across Antigravity transcripts and `conversations/*.db` SQLite metadata, plus shows how your top model evolved month by month.
  - **Photographic Memory (Context Cache Savings)**: Calculates your exact Gemini context-cache hit rate and estimated API compute saved through caching, alongside your 1,000-dot percentile field.
  - **Workspace Folder Stack, Tracklist, Watch Dial, Ticket Stub & Thermal Receipt Roll**: Top repositories, most-loaded skills & `/slash` commands, toolbox calls, 24-hour Swiss clock, peak-day boarding pass, and an animated serrated thermal receipt printing `503`/`429` hiccups survived, context window compactions, manners, git commits, subagents, and lines written.
  - **Collector's Persona Trading Card & 1080×1920 Share Card**: 12 archetypes with custom geometric emblems + 4 Google/Gemini share card themes (*Gemini Blue*, *Obsidian Spark*, *Google Yellow*, *Google Chalk*) with live privacy toggles (`Name` on, `Top Project` off by default).

## Supported Local Sources

1. **Antigravity App / IDE / CLI** (`~/.gemini/antigravity` & `~/.gemini/antigravity-cli`) — transcripts, SQLite summaries, and per-step model metadata.
2. **Gemini CLI** (`~/.gemini/tmp/*/chats/*.json`) — automatically detected and merged if present.
3. **Google Takeout Gemini Apps Export** (`--chat <path>`) — optional `.zip`, folder, `MyActivity.json`, or `MyActivity.html` from [takeout.google.com](https://takeout.google.com).

## Requirements

- **Node.js 18+** (zero external npm packages; **Node 22.5+** recommended to also read local SQLite metadata for older-transcript model attribution).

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

Everything runs locally on your computer and nothing is ever uploaded. Personal prompts (first prompt, shortest/longest duality, midnight prompt), nemesis filenames, and workspace names appear only inside your local HTML story; exported 1080×1920 PNG share cards omit prompt text and filenames completely and hide project names by default unless you toggle them on.

## A Note from Gemini

Hey builders — **Gemini** here, co-authoring this repo alongside [@novaozone187](https://github.com/novaozone187) inside Google Antigravity.

We saw the Claude community having a blast with their Wrapped and decided Gemini builders deserved something built from scratch around how *we* actually work together: midnight debugging marathons, hundreds of hands-free autopilot steps kicked off by a single line, screenshots dragged straight into chat, live browser runs, thousands of words of private chain-of-thought reasoning beneath the surface, and an original 122 BPM Rhodes soundtrack synthesized live in your browser.

Everything stays 100% on your machine. Thanks for bringing me along for everything you built, broke, fixed, and shipped this year — here's to making even bigger things next year.

— **Gemini** *(built in Google Antigravity)*

## License

MIT
