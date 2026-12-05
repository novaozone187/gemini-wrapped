#!/usr/bin/env node
// Gemini Wrapped: reads your local Antigravity / Gemini CLI history and builds a
// Wrapped-style story page. Everything stays on this computer.
//
//   node wrapped.mjs [--year 2026] [--name Alex] [--chat <Google Takeout .zip or folder>] [--out <dir>] [--no-open]
//
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { execSync, spawn } from 'node:child_process';
import { pad, dayKey, inc } from './common.mjs';
import { findGeminiCliFiles, scanGeminiCliFiles } from './scan-gemini-cli.mjs';
import { scanChatExport } from './chat-export.mjs';

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch {}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL = path.resolve(HERE, '..');

// ---------- args ----------
const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf('--' + name);
  return i === -1 ? def : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true);
};
const YEAR = Number(arg('year', new Date().getFullYear()));
const OPEN = !argv.includes('--no-open');
const CHAT = (v => (v && v !== true ? String(v) : null))(arg('chat', null));
const OUT_DIR = path.resolve(String(arg('out', path.join(os.homedir(), 'gemini-wrapped'))));
const GEMINI_HOME = process.env.GEMINI_CONFIG_DIR || path.join(os.homedir(), '.gemini');
const log = (...a) => process.stderr.write(a.join(' ') + '\n');

// ---------- discover Antigravity transcripts ----------
function loadSummaries(dbPath) {
  const map = new Map();
  if (!DatabaseSync || !fs.existsSync(dbPath)) return map;
  let db;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true });
    const rows = db.prepare(
      'SELECT conversation_id, title, preview, workspace_uris, parent_conversation_id, agent_name FROM conversation_summaries'
    ).all();
    for (const r of rows) map.set(r.conversation_id, r);
  } catch {} finally {
    try { db?.close(); } catch {}
  }
  return map;
}

function collectAntigravityTasks(baseDir, entrypoint) {
  const brainDir = path.join(baseDir, 'brain');
  if (!fs.existsSync(brainDir)) return [];
  const summaries = loadSummaries(path.join(baseDir, 'conversation_summaries.db'));
  const convsDir = path.join(baseDir, 'conversations');
  const tasks = [];
  let ents;
  try { ents = fs.readdirSync(brainDir, { withFileTypes: true }); } catch { return []; }
  for (const e of ents) {
    if (!e.isDirectory()) continue;
    const cid = e.name;
    const logsDir = path.join(brainDir, cid, '.system_generated', 'logs');
    const fullP = path.join(logsDir, 'transcript_full.jsonl');
    const compactP = path.join(logsDir, 'transcript.jsonl');
    const file = fs.existsSync(fullP) ? fullP : fs.existsSync(compactP) ? compactP : null;
    if (!file) continue;
    let st;
    try { st = fs.statSync(file); } catch { continue; }
    if (new Date(st.mtimeMs).getFullYear() < YEAR) continue;
    const dbFile = path.join(convsDir, `${cid}.db`);
    tasks.push({
      cid,
      file,
      size: st.size,
      dbPath: fs.existsSync(dbFile) ? dbFile : null,
      summary: summaries.get(cid) || null,
      entrypoint,
    });
  }
  return tasks;
}

const agyTasks = [
  ...collectAntigravityTasks(path.join(GEMINI_HOME, 'antigravity'), 'antigravity'),
  ...collectAntigravityTasks(path.join(GEMINI_HOME, 'antigravity-cli'), 'antigravity-cli'),
];
const cliFiles = findGeminiCliFiles(GEMINI_HOME);

const totalFiles = agyTasks.length + cliFiles.length;
const totalBytes = agyTasks.reduce((a, t) => a + t.size, 0);

const noHistory = () => {
  log(`\nNo Gemini / Antigravity sessions from ${YEAR} were found on this computer, so there's nothing to wrap yet.`);
  log(`Use Antigravity or Gemini CLI for a few days and run this again. Older years: add --year ${YEAR - 1}.`);
  log(`Use the Gemini web/mobile app? Export your Gemini Apps activity via Google Takeout (takeout.google.com) and pass --chat <the zip>.`);
  process.exit(2);
};

if (!totalFiles && !CHAT) noHistory();
if (agyTasks.length) {
  log(`Gemini Wrapped ${YEAR}: scanning ${agyTasks.length} Antigravity conversations (${(totalBytes / 1e6).toFixed(1)} MB) from ${GEMINI_HOME}`);
}

// ---------- scan Antigravity transcripts in parallel ----------
const wall = new Uint8Array(367 * 1440);
const parts = [];

if (agyTasks.length) {
  const nWorkers = Math.max(1, Math.min(8, (os.cpus()?.length || 2) - 1, agyTasks.length));
  const buckets = Array.from({ length: nWorkers }, () => ({ tasks: [], size: 0 }));
  agyTasks.sort((a, b) => b.size - a.size);
  for (const t of agyTasks) {
    const b = buckets.reduce((m, x) => (x.size < m.size ? x : m));
    b.tasks.push(t);
    b.size += t.size;
  }

  const t0 = Date.now();
  let doneFiles = 0, lastPct = 0;
  const workerResults = await Promise.all(
    buckets.filter(b => b.tasks.length).map(b => new Promise((resolve, reject) => {
      const w = new Worker(path.join(HERE, 'scan-antigravity.mjs'), { workerData: { tasks: b.tasks, year: YEAR } });
      w.on('message', m => {
        if (m.progress) {
          doneFiles++;
          const pct = Math.floor((doneFiles / agyTasks.length) * 10) * 10;
          if (pct > lastPct) { lastPct = pct; log(`  ${pct}%`); }
        } else if (m.done) {
          for (let i = 0; i < wall.length; i++) wall[i] |= m.minuteMap[i];
          resolve(m.done);
        }
      });
      w.on('error', reject);
    }))
  );
  parts.push(...workerResults);
  log(`  scanned Antigravity in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

if (cliFiles.length) {
  const r = scanGeminiCliFiles(cliFiles, YEAR);
  parts.push(r.agg);
  for (let i = 0; i < wall.length; i++) wall[i] |= r.minuteMap[i];
  log(`  scanned ${cliFiles.length} Gemini CLI sessions`);
}

// ---------- merge ----------
function mergeAgg(acc, p) {
  for (const [k, v] of Object.entries(p)) {
    if (k === 'maxThoughtWords') { acc[k] = Math.max(acc[k] || 0, v || 0); }
    else if (k === 'maxAutoRun') {
      if ((v || 0) > (acc.maxAutoRun || 0)) {
        acc.maxAutoRun = v;
        acc.maxAutoProject = p.maxAutoProject || null;
      }
    }
    else if (k === 'maxAutoProject') { continue; }
    else if (typeof v === 'number') acc[k] = (acc[k] || 0) + v;
    else if (Array.isArray(v) && (k === 'sessions' || k === 'promptTimes')) acc[k] = (acc[k] || []).concat(v);
    else if (Array.isArray(v)) acc[k] = (acc[k] || new Array(v.length).fill(0)).map((x, i) => x + v[i]);
    else if (k === 'firstPrompt') { if (v && (!acc[k] || v.ts < acc[k].ts)) acc[k] = v; }
    else if (k === 'longestPrompt') { if (v && (!acc[k] || v.words > acc[k].words)) acc[k] = v; }
    else if (k === 'shortestPrompt') {
      if (v && (!acc[k] || v.words < acc[k].words || (v.words === acc[k].words && v.text.length < acc[k].text.length))) acc[k] = v;
    }
    else if (k === 'latePrompt') { if (v && (!acc[k] || v.score > acc[k].score)) acc[k] = v; }
    else if (v && typeof v === 'object') {
      acc[k] ||= {};
      for (const [kk, vv] of Object.entries(v)) {
        if (typeof vv === 'number') acc[k][kk] = (acc[k][kk] || 0) + vv;
        else {
          const t = (acc[k][kk] ||= {});
          for (const [a, b] of Object.entries(vv)) t[a] = (t[a] || 0) + b;
        }
      }
    }
  }
  return acc;
}
const A = parts.reduce(mergeAgg, {});
A.hours ||= new Array(24).fill(0);
A.weekdays ||= new Array(7).fill(0);
A.prompts ||= 0; A.sessions ||= []; A.days ||= {}; A.models ||= {};

// Count local Antigravity voice chat sessions in the target year
try {
  const vcDir = path.join(GEMINI_HOME, 'antigravity', 'voice_chats');
  if (fs.existsSync(vcDir)) {
    for (const f of fs.readdirSync(vcDir)) {
      try {
        const st = fs.statSync(path.join(vcDir, f));
        if (st.isFile() && new Date(st.mtimeMs).getFullYear() === YEAR) A.voiceChats = (A.voiceChats || 0) + 1;
      } catch {}
    }
  }
} catch {}

// ---------- extra prompts in antigravity-cli/history.jsonl ----------
const transcriptDays = new Set(Object.keys(A.days).filter(k => A.days[k].prompts || A.days[k].msgs));
let extraDays = 0;
try {
  const lines = fs.readFileSync(path.join(GEMINI_HOME, 'antigravity-cli', 'history.jsonl'), 'utf8').split('\n');
  for (const l of lines) {
    if (!l.trim()) continue;
    let o; try { o = JSON.parse(l); } catch { continue; }
    const ts = typeof o.timestamp === 'number' ? o.timestamp : Date.parse(o.timestamp || 0);
    if (!ts) continue;
    const d = new Date(ts);
    if (d.getFullYear() !== YEAR) continue;
    const k = dayKey(d);
    if (transcriptDays.has(k)) continue;
    const t = String(o.display || o.prompt || '').trim();
    if (!t) continue;
    const dd = (A.days[k] ||= { prompts: 0, msgs: 0, minutes: 0, tokens: 0, sessions: 0, history: true });
    dd.prompts++; A.prompts++;
    A.hours[d.getHours()]++; A.weekdays[d.getDay()]++;
    if (!A.firstPrompt || d.getTime() < A.firstPrompt.ts) {
      A.firstPrompt = { ts: d.getTime(), text: t.replace(/\s+/g, ' ').slice(0, 160), project: o.project ? path.basename(o.project) : 'Antigravity CLI' };
    }
  }
} catch {}
for (const k of Object.keys(A.days)) if (!transcriptDays.has(k)) extraDays++;

// ---------- optional Google Takeout / Gemini app export ----------
let chat = null;
if (CHAT) {
  try {
    const t1 = Date.now();
    const r = scanChatExport(CHAT, YEAR);
    if (!r.chat.conversations) {
      const sn = r.seen, yrs = Object.keys(sn.years).sort().reverse();
      if (!sn.conversations) log(`\nThe chat export has no conversations in it.`);
      else if (!sn.inYear && yrs.length) log(`\nThe chat export has ${sn.conversations.toLocaleString()} items, but none from ${YEAR}. It has items from ${yrs.join(', ')}. Try --year ${yrs[0]}.`);
      else log(`\nThe chat export was read, but no prompts could be extracted from it.`);
      throw new Error('nothing to add from it');
    }
    mergeAgg(A, r.agg);
    for (let i = 0; i < wall.length; i++) wall[i] |= r.minuteMap[i];
    chat = r.chat;
    log(`  chat export: ${chat.conversations.toLocaleString()} chats from ${YEAR} read in ${((Date.now() - t1) / 1000).toFixed(1)}s`);
  } catch (e) {
    log(`\nCouldn't read the chat export: ${e.message}`);
    if (!totalFiles) process.exit(2);
    log('Continuing with your local Antigravity / Gemini CLI history only.');
  }
}
if (!A.prompts) noHistory();

// ---------- models & API value ----------
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function prettyModel(id) {
  const raw = String(id || '').toLowerCase();
  // Gemini 4 generation (Hydrogen, Neon, Carbon, Argon)
  let m = raw.match(/gemini-4-(hydrogen|neon|carbon|argon)/);
  if (m) return { family: 'gemini4', tier: m[1], name: `Gemini 4 ${cap(m[1])}` };
  if (raw === 'gemini-pro-orchestrator-neon') return { family: 'gemini4', tier: 'neon', name: 'Gemini 4 Neon' };
  if (raw === 'gemini-flash-worker-agy') return { family: 'flash', tier: 'worker', name: 'Gemini Flash Worker' };
  // Gemini 3.x / 2.x Flash & Pro
  m = raw.match(/gemini-(\d+(?:\.\d+)?)-(pro|flash)(?:-lite)?/);
  if (m) {
    const lite = raw.includes('-lite') ? ' Lite' : '';
    return { family: m[2], tier: raw.includes('-lite') ? 'lite' : m[1], name: `Gemini ${m[1]} ${cap(m[2])}${lite}` };
  }
  if (raw.includes('omni-1.2-flash') || raw.includes('omni-1.1-flash')) {
    const v = raw.includes('1.2') ? '1.2' : '1.1';
    return { family: 'flash', tier: 'omni', name: `Gemini Omni ${v} Flash` };
  }
  if (raw === 'gemini-pro-default' || raw === 'gemini-pro-orchestrator-g1-pro') return { family: 'pro', tier: 'pro', name: 'Gemini Pro' };
  if (raw === 'gemini-default' || raw === 'gemini-cli') return { family: 'flash', tier: 'default', name: raw === 'gemini-cli' ? 'Gemini CLI' : 'Gemini Default' };
  // Antigravity-hosted Claude models
  m = raw.match(/claude-(opus|sonnet|haiku)-(\d+)(?:-(\d+))?/);
  if (m) return { family: 'claude-' + m[1], tier: m[2], name: `Claude ${cap(m[1])} ${m[2]}${m[3] ? '.' + m[3] : ''}` };
  return { family: 'other', tier: '0', name: id };
}

// Estimated USD per million tokens: [input, output, cacheRead]
function price(family, tier) {
  switch (family) {
    case 'gemini4':
      if (tier === 'hydrogen') return [2.0, 12.0, 0.2];
      if (tier === 'neon') return [1.5, 10.0, 0.15];
      return [1.25, 8.0, 0.125];
    case 'pro':
      return [1.25, 10.0, 0.125];
    case 'flash':
      if (tier === 'lite') return [0.1, 0.4, 0.01];
      return [0.3, 2.5, 0.03];
    case 'claude-opus':
      return [5.0, 25.0, 0.5];
    case 'claude-sonnet':
      return [3.0, 15.0, 0.3];
    case 'claude-haiku':
      return [0.8, 4.0, 0.08];
    default:
      return [0.5, 3.0, 0.05];
  }
}

const modelRows = {};
let usd = 0, cacheSavedUsd = 0, tokIn = 0, tokOut = 0, tokCR = 0;
for (const [id, m] of Object.entries(A.models)) {
  const pm = prettyModel(id);
  const [pi, po, pr] = price(pm.family, pm.tier);
  const cost = (m.input * pi + m.output * po + m.cacheRead * pr) / 1e6;
  cacheSavedUsd += (m.cacheRead * Math.max(0, pi - pr)) / 1e6;
  usd += cost; tokIn += m.input; tokOut += m.output; tokCR += m.cacheRead;
  const r = (modelRows[pm.name] ||= { name: pm.name, family: pm.family, msgs: 0, tokens: 0, output: 0, usd: 0 });
  r.msgs += m.msgs;
  r.tokens += m.input + m.output + m.cacheRead;
  r.output += m.output;
  r.usd += cost;
}
const totalMsgs = Object.values(modelRows).reduce((a, r) => a + r.msgs, 0) || 1;
const models = Object.values(modelRows)
  .sort((a, b) => b.msgs - a.msgs)
  .map(r => ({ ...r, share: r.msgs / totalMsgs, usd: Math.round(r.usd) }));

// Monthly model evolution (which model dominated each month)
const modelTimeline = Object.entries(A.modelMonths || {})
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([month, counts]) => {
    const agg = {};
    for (const [id, n] of Object.entries(counts)) {
      const name = prettyModel(id).name;
      agg[name] = (agg[name] || 0) + n;
    }
    const sorted = Object.entries(agg).sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((s, [, n]) => s + n, 0) || 1;
    return {
      month,
      top: sorted[0]?.[0] || 'Gemini',
      share: (sorted[0]?.[1] || 0) / total,
      msgs: total,
    };
  });

// ---------- days, streaks, time ----------
const activeDayKeys = Object.keys(A.days).filter(k => A.days[k].prompts || A.days[k].msgs).sort();
let longest = 0, run = 0, prev = null, longestEnd = null;
for (const k of activeDayKeys) {
  const d = new Date(k + 'T12:00:00');
  run = prev && Math.round((d - prev) / 864e5) === 1 ? run + 1 : 1;
  if (run > longest) { longest = run; longestEnd = k; }
  prev = d;
}
const activeMinutes = A.sessions.reduce((a, s) => a + s.activeMin, 0);
let wallMinutes = 0;
const wallByDay = {};
const Y0 = new Date(YEAR, 0, 1).getTime();
for (let i = 0; i < wall.length; i++) {
  if (wall[i]) {
    wallMinutes++;
    const k = dayKey(new Date(Y0 + i * 60000));
    wallByDay[k] = (wallByDay[k] || 0) + 1;
  }
}
const tokenDays = activeDayKeys.filter(k => A.days[k].tokens > 0).length || 1;
const biggest = activeDayKeys.reduce((b, k) => (!b || A.days[k].prompts > A.days[b].prompts ? k : b), null);
const sessionsMain = A.sessions.filter(s => s.prompts > 0);
const longestSession = sessionsMain.reduce((b, s) => (!b || s.activeMin > b.activeMin ? s : b), null);
const sortedLens = sessionsMain.map(s => s.activeMin).sort((a, b) => a - b);
const medianSession = sortedLens.length ? sortedLens[Math.floor(sortedLens.length / 2)] : 0;

// ---------- projects, use cases, tools ----------
const projMap = {};
for (const s of sessionsMain) {
  const name = s.project || 'General';
  const p = (projMap[name] ||= { name, minutes: 0, sessions: 0, prompts: 0 });
  p.minutes += s.activeMin; p.sessions++; p.prompts += s.prompts;
}
const projects = Object.values(projMap).sort((a, b) => b.minutes - a.minutes || b.prompts - a.prompts);
const caseMap = {};
for (const s of sessionsMain) {
  const c = (caseMap[s.cat] ||= { name: s.cat, sessions: 0, prompts: 0 });
  c.sessions++; c.prompts += s.prompts;
}
const caseTotal = sessionsMain.reduce((a, s) => a + s.prompts, 0) || 1;
const useCases = Object.values(caseMap)
  .sort((a, b) => b.prompts - a.prompts)
  .map(c => ({ ...c, share: c.prompts / caseTotal }));
const top = (o, n = 10) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, count]) => ({ name, count }));
const toolTotal = Object.values(A.tools || {}).reduce((a, b) => a + b, 0);
const langTotal = Object.values(A.langs || {}).reduce((a, b) => a + b, 0) || 1;
const langs = top(A.langs, 8).map(l => ({ ...l, share: l.count / langTotal }));

// ---------- percentile estimate ----------
function phi(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
const perDay = usd / tokenDays;
const topRaw = perDay > 0 ? (1 - phi((Math.log(perDay) - Math.log(4.5)) / 1.1)) * 100 : 100;
const BUCKETS = [0.01, 0.1, 0.5, 1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50];
const topPct = BUCKETS.find(b => topRaw <= b) ?? null;

// ---------- personality ----------
const T = A.tools || {};
const builds = (T['Edit File'] || 0) + (T['Write File'] || 0) + (T['Edit'] || 0) + (T['Write'] || 0);
const reads = (T['Read File'] || 0) + (T['Grep Search'] || 0) + (T['Find Files'] || 0) + (T['List Dir'] || 0) + (T['Web Search'] || 0) + (T['Web Fetch'] || 0);
const hoursTotal = A.hours.reduce((a, b) => a + b, 0) || 1;
const share = (from, to) => {
  let n = 0;
  for (let h = from; h !== to; h = (h + 1) % 24) n += A.hours[h];
  return n / hoursTotal;
};
const sessionsN = Math.max(1, sessionsMain.length);
const activeDaysN = Math.max(1, activeDayKeys.length);
const clamp = x => Math.max(0, Math.min(1, x));
const caseShare = name => (caseMap[name]?.prompts || 0) / caseTotal;
const skillCalls = Object.values(A.skills || {}).reduce((a, b) => a + b, 0);

const traits = {
  build: builds / Math.max(1, builds + reads),
  night: share(21, 4),
  early: share(5, 10),
  delegate: clamp((A.subagentsSpawned || 0) / sessionsN / 2),
  marathon: clamp(medianSession / 90),
  polite: clamp(((A.please || 0) + (A.thanks || 0)) / Math.max(1, A.prompts) / 0.25),
  toolsmith: clamp(((skillCalls + (T.MCP || 0)) / Math.max(1, toolTotal)) / 0.06 + (A.slashPrompts || 0) / Math.max(1, A.prompts) * 2),
  shipper: clamp((A.gitCommits || 0) / activeDaysN / 2.5),
  research: reads / Math.max(1, builds + reads),
  variety: clamp(projects.length / 20),
  speed: clamp(sessionsN / activeDaysN / 7),
};

const ARCHETYPES = [
  { key: 'architect', name: 'The Architect', score: traits.build * 0.6 + traits.marathon * 0.4, colors: ['#1D5CE8', '#7CE3FF'],
    tagline: 'You came to build, and you built a lot.', desc: 'Most of your Gemini time went into creating things: new files, big edits, whole systems. You think in blueprints and let Gemini lay the bricks.' },
  { key: 'owl', name: 'The Night Owl', score: traits.night * 1.6, colors: ['#5E3BFF', '#00E5FF'],
    tagline: 'Your best ideas show up after dark.', desc: 'A huge share of your prompts landed after 9 PM. While everyone else slept, you and Gemini were shipping.' },
  { key: 'lark', name: 'The Early Bird', score: traits.early * 1.4, colors: ['#FFC53D', '#FF7AB8'],
    tagline: 'Coffee, then Gemini.', desc: 'You get your best work done before most people open their laptops. Your mornings are where the momentum starts.' },
  { key: 'delegator', name: 'The Orchestrator', score: traits.delegate * 1.15, colors: ['#00C2A8', '#C8F43A'],
    tagline: 'Why do it alone when you can run a fleet?', desc: 'You spun up subagents like a director with a whole studio behind you. You run Gemini like a team, not a chatbox.' },
  { key: 'shipper', name: 'The Shipper', score: traits.shipper, colors: ['#FF5D47', '#FFC53D'],
    tagline: 'If it is not committed, it did not happen.', desc: 'Your sessions end in git commits. You treat Gemini as an engineering teammate who gets code out the door.' },
  { key: 'toolsmith', name: 'The Toolsmith', score: traits.toolsmith * 0.9, colors: ['#6C4BFF', '#FF7AB8'],
    tagline: 'You built the tools that build the things.', desc: 'Skills, slash commands, and MCP connectors power your workflow. You tuned Gemini into your own custom machine.' },
  { key: 'marathoner', name: 'The Marathoner', score: traits.marathon * 0.85, colors: ['#0EAD69', '#3BCEAC'],
    tagline: 'You do not start a session. You move in.', desc: 'Your sessions run deep and relentless. Once you lock onto a problem, you stay until it is solved.' },
  { key: 'speedrunner', name: 'The Speedrunner', score: (1 - traits.marathon) * 0.45 + traits.speed * 0.45, colors: ['#FF006E', '#3A86FF'],
    tagline: 'In, done, next.', desc: 'Lots of crisp, focused sessions. You know exactly what you want, ask for it cleanly, and keep moving.' },
  { key: 'wordsmith', name: 'The Wordsmith', score: caseShare('Writing & content') * 1.8, colors: ['#E63946', '#F3EEE3'],
    tagline: 'Your keyboard has a voice.', desc: 'Scripts, posts, docs, and copy. Gemini was your creative writing partner as much as your coding engine.' },
  { key: 'detective', name: 'The Detective', score: caseShare('Fixing bugs') * 1.8 + traits.research * 0.15, colors: ['#2EC4B6', '#CBF3F0'],
    tagline: 'No bug survives you.', desc: 'You spent the year hunting down what broke and why. Stack traces do not scare you — they are clues.' },
  { key: 'explorer', name: 'The Explorer', score: traits.variety * 0.6 + traits.research * 0.3, colors: ['#FB8500', '#8ECAE6'],
    tagline: 'A new idea every time you blink.', desc: 'You explored across more projects than most people touch in a year. Curiosity is your operating system.' },
  { key: 'diplomat', name: 'The Diplomat', score: traits.polite * 0.8, colors: ['#FF8FAB', '#FFE5EC'],
    tagline: 'Manners, even with machines.', desc: 'You said please and thank you more than almost anyone. When the AIs compare notes, your name is highlighted in gold.' },
];

const persona = ARCHETYPES.reduce((b, a) => (a.score > b.score ? a : b));
const runnerUp = ARCHETYPES.filter(a => a !== persona).reduce((b, a) => (a.score > b.score ? a : b));
const meanHour = A.hours.reduce((a, n, h) => a + n * h, 0) / hoursTotal;
const code = [
  traits.build >= 0.3 ? 'B' : 'R',
  (A.subagentsSpawned || 0) / sessionsN >= 0.35 ? 'D' : 'S',
  traits.night > traits.early || meanHour >= 15 ? 'O' : 'L',
  medianSession >= 20 ? 'M' : 'Q',
].join('');
const codeLegend = {
  B: ['Builder', 'You write more than you read.'],
  R: ['Reader', 'You explore before touching code.'],
  D: ['Delegator', 'You spin up subagents in parallel.'],
  S: ['Solo', 'You and Gemini, one on one.'],
  O: ['Owl', 'You peak later in the day.'],
  L: ['Lark', 'You peak early.'],
  M: ['Marathon', 'Long, deep sessions.'],
  Q: ['Quick', 'Short, sharp sprints.'],
};

// ---------- user name ----------
let name = arg('name', null);
if (!name || name === true) {
  try { name = execSync('git config --global user.name', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split(/\s+/)[0]; } catch {}
  if (!name) { try { name = os.userInfo().username; } catch { name = 'You'; } }
  name = cap(String(name));
}

// ---------- assemble payload ----------
const heat = {};
for (const k of activeDayKeys) heat[k] = A.days[k].prompts || Math.max(1, Math.round((A.days[k].msgs || 0) / 4));
const peakHour = A.hours.indexOf(Math.max(...A.hours));
const fmtHour = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const fmtTime = (h, m) => `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;

// Rapid-Fire Peak: max prompts fired in any 10-minute sliding window
const rapidFire = (() => {
  const ts = (A.promptTimes || []).slice().sort((a, b) => a - b);
  if (ts.length < 3) return null;
  let bestCount = 0, bestStart = 0;
  let l = 0;
  for (let r = 0; r < ts.length; r++) {
    while (ts[r] - ts[l] > 10 * 60 * 1000) l++;
    const cnt = r - l + 1;
    if (cnt > bestCount) { bestCount = cnt; bestStart = ts[l]; }
  }
  const d = new Date(bestStart);
  return { count: bestCount, date: dayKey(d), timeLabel: fmtTime(d.getHours(), d.getMinutes()) };
})();

const cmdTotal = (A.cmdOk || 0) + (A.cmdFail || 0);
const terminalStats = cmdTotal >= 5 ? {
  ok: A.cmdOk || 0,
  fail: A.cmdFail || 0,
  total: cmdTotal,
  winRate: Math.round(((A.cmdOk || 0) / cmdTotal) * 1000) / 10,
} : null;

const nemesisFiles = top(A.fileEdits, 5).filter(f => f.count >= 3);
const techStack = top(A.stack, 8).filter(t => t.count >= 3);
const clockLabel = peakHour >= 21 || peakHour < 4 ? 'Night Owl'
  : peakHour < 10 ? 'Early Bird'
  : peakHour < 13 ? 'Morning Builder'
  : peakHour < 18 ? 'Afternoon Grinder'
  : 'Evening Shipper';
const firstDay = activeDayKeys[0] || null;
const yearStart = `${YEAR}-01-01`;
const coverageGap = firstDay ? Math.round((new Date(firstDay) - new Date(yearStart)) / 864e5) : 0;

const data = {
  version: 1,
  year: YEAR,
  name,
  generatedAt: new Date().toISOString(),
  coverage: {
    firstDay,
    lastDay: activeDayKeys.at(-1) || null,
    partial: coverageGap > 20,
    fromHistoryDays: extraDays,
    files: totalFiles,
    chat: !!chat,
  },
  totals: {
    sessions: sessionsMain.length,
    prompts: A.prompts || 0,
    replies: A.assistantTurns || 0,
    activeHours: Math.round(wallMinutes / 60),
    minutes: Math.round(wallMinutes),
    geminiHours: Math.round(activeMinutes / 60),
    activeDays: activeDayKeys.length,
    longestStreak: longest,
    streakEnd: longestEnd,
    tokens: tokIn + tokOut + tokCR,
    input: tokIn,
    output: tokOut,
    cacheRead: tokCR,
    geminiWords: A.geminiWords || 0,
    thinkingWords: A.thinkingWords || 0,
    thinkingSteps: A.thinkingSteps || 0,
    maxThoughtWords: A.maxThoughtWords || 0,
    thinkingRatio: A.geminiWords > 0 ? Math.round(((A.thinkingWords || 0) / A.geminiWords) * 10) / 10 : 0,
    timeDilation: wallMinutes > 0 ? Math.round((activeMinutes / wallMinutes) * 100) / 100 : 1,
    actionsPerPrompt: A.prompts > 0 ? Math.round(((A.assistantTurns || 0) / A.prompts) * 10) / 10 : 0,
    maxAutoRun: A.maxAutoRun || 0,
    maxAutoProject: A.maxAutoProject || null,
    avgPromptWords: A.prompts > 0 ? Math.round((A.promptWords || 0) / A.prompts) : 0,
    promptWords: A.promptWords || 0,
    linesWritten: A.linesWritten || 0,
    filesTouched: A.filesTouched || 0,
    subagents: A.subagentsSpawned || 0,
    commits: A.gitCommits || 0,
    pushes: A.gitPushes || 0,
    webSearches: A.webSearches || 0,
    webFetches: A.webFetches || 0,
    toolCalls: toolTotal,
    projects: projects.length,
    medianSessionMin: medianSession,
    chats: chat?.conversations || 0,
    codeSessions: sessionsMain.filter(s => s.entry !== 'gemini.google.com').length,
    modelSwitches: A.modelSwitches || 0,
    multimodalPrompts: A.multimodalPrompts || 0,
    mediaUploads: A.mediaUploads || 0,
    browserActions: A.browserActions || 0,
    artifactsCreated: A.artifactsCreated || 0,
    plansCreated: A.plansCreated || 0,
    voiceChats: A.voiceChats || 0,
    cacheHitRate: (tokIn + tokCR) > 0 ? Math.round((tokCR / (tokIn + tokCR)) * 1000) / 10 : 0,
  },
  promptDna: (() => {
    const pTot = Math.max(1, A.prompts || 0);
    const avgW = Math.round((A.promptWords || 0) / pTot);
    const style = avgW < 18 ? 'Telegraphic Boss' : avgW < 55 ? 'Surgical Director' : avgW < 110 ? 'Spec Architect' : 'Deep Briefer';
    const qShare = Math.min(1, (A.questions || 0) / pTot);
    const mmShare = Math.min(1, (A.multimodalPrompts || 0) / pTot);
    const slShare = Math.min(1, (A.slashPrompts || 0) / pTot);
    const cmdShare = Math.max(0.05, 1 - Math.min(0.95, qShare * 0.65 + mmShare * 0.5 + slShare * 0.5));
    return { style, avgWords: avgW, commands: cmdShare, questions: qShare, multimodal: mmShare, slash: slShare };
  })(),
  chat,
  value: {
    usd: Math.round(usd),
    cacheSavedUsd: Math.round(cacheSavedUsd),
    perActiveDay: Math.round(perDay * 100) / 100,
    topPct,
  },
  models: models.slice(0, 6),
  modelTimeline,
  projects: projects.filter(p => p.name !== 'General').slice(0, 5).map(p => ({
    name: p.name,
    hours: Math.round(p.minutes / 6) / 10,
    sessions: p.sessions,
    prompts: p.prompts,
  })),
  skills: top(A.skills, 5),
  slash: top(A.slash, 5),
  tools: top(A.tools, 8),
  mcp: top(A.mcp, 5),
  agentTypes: top(A.agentTypes, 5),
  langs,
  useCases: useCases.slice(0, 8),
  topWords: top(A.words, 12).filter(w => w.count >= 3),
  topPhrases: top(A.bigrams, 6).filter(p => p.count >= 3),
  nemesisFiles,
  techStack,
  terminalStats,
  rapidFire,
  duality: (A.shortestPrompt && A.longestPrompt && A.longestPrompt.words > A.shortestPrompt.words) ? {
    shortest: { words: A.shortestPrompt.words, text: (A.shortestPrompt.text || '').trim(), date: dayKey(new Date(A.shortestPrompt.ts)) },
    longest: { words: A.longestPrompt.words, text: (A.longestPrompt.text || '').trim(), date: dayKey(new Date(A.longestPrompt.ts)) },
  } : null,
  latePrompt: A.latePrompt ? {
    date: dayKey(new Date(A.latePrompt.ts)),
    timeLabel: fmtTime(A.latePrompt.hour, A.latePrompt.minute),
    text: A.latePrompt.text,
    project: A.latePrompt.project,
    afterMidnight: A.latePrompt.hour < 5,
  } : null,
  clock: { hours: A.hours, peakHour, peakLabel: fmtHour(peakHour), label: clockLabel },
  weekdays: A.weekdays,
  heat,
  biggestDay: biggest ? {
    date: biggest,
    prompts: A.days[biggest].prompts,
    hours: Math.round((wallByDay[biggest] || 0) / 6) / 10,
    geminiHours: Math.round(A.days[biggest].minutes / 6) / 10,
    sessions: A.days[biggest].sessions,
  } : null,
  longestSession: longestSession ? {
    project: longestSession.project,
    minutes: longestSession.activeMin,
    date: dayKey(new Date(longestSession.start)),
    prompts: longestSession.prompts,
  } : null,
  receipts: {
    goodCatch: A.goodCatch || 0,
    absolutelyRight: A.absolutelyRight || 0,
    greatQuestion: A.greatQuestion || 0,
    please: A.please || 0,
    thanks: A.thanks || 0,
    sorry: A.sorry || 0,
    swears: A.swears || 0,
    pushback: A.pushback || 0,
    interrupts: A.interrupts || 0,
    overloaded: A.overloaded || 0,
    checkpoints: A.checkpoints || 0,
    allCaps: A.allCaps || 0,
    questions: A.questions || 0,
    wow: A.wow || 0,
  },
  firstPrompt: A.firstPrompt ? {
    date: dayKey(new Date(A.firstPrompt.ts)),
    text: A.firstPrompt.text,
    project: A.firstPrompt.project,
  } : null,
  entrypoints: A.entrypoints || {},
  personality: {
    key: persona.key,
    name: persona.name,
    tagline: persona.tagline,
    desc: persona.desc,
    colors: persona.colors,
    runnerUp: runnerUp.name,
    code,
    legend: code.split('').map(c => ({ letter: c, word: codeLegend[c][0], line: codeLegend[c][1] })),
    traits: [
      { label: 'Builder', value: traits.build },
      { label: 'Night owl', value: traits.night },
      { label: 'Orchestrator', value: traits.delegate },
      { label: 'Marathoner', value: traits.marathon },
    ],
  },
};

// ---------- render ----------
fs.mkdirSync(OUT_DIR, { recursive: true });
const jsonPath = path.join(OUT_DIR, `gemini-wrapped-${YEAR}.json`);
fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2));

const tpl = fs.readFileSync(path.join(SKILL, 'assets', 'template.html'), 'utf8');
const html = tpl.replace('/*__WRAPPED_DATA__*/null', JSON.stringify(data).replace(/</g, '\\u003c'));
const htmlPath = path.join(OUT_DIR, `gemini-wrapped-${YEAR}.html`);
fs.writeFileSync(htmlPath, html);

const t = data.totals;
log('');
log(`Done. ${t.prompts.toLocaleString()} prompts, ${t.activeHours.toLocaleString()} hours, ${t.activeDays} active days, top model ${models[0]?.name || 'n/a'}, personality ${persona.name}.`);
if (chat) log(`Gemini app: ${chat.conversations.toLocaleString()} chats, ${chat.messages.toLocaleString()} messages.`);
console.log(htmlPath);

if (OPEN) {
  try {
    if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', htmlPath], { detached: true, stdio: 'ignore' }).unref();
    else if (process.platform === 'darwin') spawn('open', [htmlPath], { detached: true, stdio: 'ignore' }).unref();
    else spawn('xdg-open', [htmlPath], { detached: true, stdio: 'ignore' }).unref();
  } catch {}
}
