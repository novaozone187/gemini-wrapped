// Gemini Wrapped: scans a batch of Antigravity conversation transcripts
// and returns mergeable aggregates. Runs in a worker thread. Read-only.
import { parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { GAP_CAP_MS, categorize, dayKey, inc, wordCount, newAgg, scorePrompt, scoreReply, extLanguage, scoreTech } from './common.mjs';

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch {}

const { tasks, year } = workerData;

const BUILTIN_SLASH = new Set([
  '/clear', '/compact', '/plan', '/goal', '/grill-me', '/teamwork', '/teamwork-preview',
  '/boost', '/learn', '/schedule', '/browser', '/swarm', '/automation', '/plugin',
  '/help', '/exit', '/quit', '/status', '/usage', '/model', '/init', '/mcp',
]);

const TOOL_LABELS = {
  run_command: 'Run Command',
  read_file: 'Read File',
  view_file: 'Read File',
  edit_file: 'Edit File',
  replace_file_content: 'Edit File',
  multi_replace_file_content: 'Edit File',
  write_file: 'Write File',
  write_to_file: 'Write File',
  grep_search: 'Grep Search',
  find_by_name: 'Find Files',
  list_dir: 'List Dir',
  invoke_subagent: 'Subagents',
  manage_subagents: 'Subagents',
  send_message: 'Agent Messaging',
  manage_task: 'Task Control',
  search_web: 'Web Search',
  read_url_content: 'Web Fetch',
  webview_browser: 'Browser',
  browser_subagent: 'Browser',
  update_steps: 'Checklist',
  update_focus: 'Focus Tracker',
  ask_question: 'Ask User',
  schedule: 'Scheduler',
  run_workflow: 'Workflows',
  call_mcp_tool: 'MCP',
  exit_plan_mode: 'Plan Mode',
};

const A = newAgg();
const YEAR_START = new Date(year, 0, 1).getTime();
const minuteMap = new Uint8Array(367 * 1440);
const markMinutes = (from, to) => {
  const a = Math.max(0, Math.floor((from - YEAR_START) / 60000));
  const b = Math.min(minuteMap.length - 1, Math.floor((to - YEAR_START) / 60000));
  for (let i = a; i <= b; i++) minuteMap[i] = 1;
};

const fileSet = new Set();
const day = k => (A.days[k] ||= { prompts: 0, msgs: 0, minutes: 0, tokens: 0, sessions: 0 });

function readVarint(buf, pos) {
  let val = 0, shift = 0;
  while (pos < buf.length) {
    const b = buf[pos++];
    val |= (b & 0x7f) << shift;
    if (!(b & 0x80)) return [val, pos];
    shift += 7;
  }
  return [val, pos];
}

// Extracts step_index -> model map and mode model from conversations/<cid>.db gen_metadata
function readConvDbModels(dbPath) {
  const stepToModel = new Map();
  const modelCounts = new Map();
  if (!DatabaseSync || !dbPath || !fs.existsSync(dbPath)) return { stepToModel, fallbackModel: null };
  let db;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true });
    const rows = db.prepare('SELECT data FROM gen_metadata').all();
    for (const r of rows) {
      if (!r?.data || r.data.length < 6) continue;
      const buf = Buffer.from(r.data.buffer, r.data.byteOffset, r.data.byteLength);
      // Field 19 (tag 0x9a 0x01) holds the UTF-8 model string
      let model = null;
      for (let i = 0; i < buf.length - 3; i++) {
        if (buf[i] === 0x9a && buf[i + 1] === 0x01) {
          const [len, start] = readVarint(buf, i + 2);
          if (len >= 4 && len <= 80 && start + len <= buf.length) {
            const s = buf.subarray(start, start + len).toString('utf8');
            if (/^[a-z0-9][a-z0-9._-]+$/i.test(s) && /(gemini|claude|gpt)/i.test(s)) {
              model = s;
              break;
            }
          }
        }
      }
      if (!model) continue;
      modelCounts.set(model, (modelCounts.get(model) || 0) + 1);
      // Field 2 (tag 0x12) holds packed varint step indices covered by this generation
      if (buf[0] === 0x12) {
        const [len, start] = readVarint(buf, 1);
        let p = start;
        const end = Math.min(buf.length, start + len);
        while (p < end) {
          const [stepIdx, nextP] = readVarint(buf, p);
          stepToModel.set(stepIdx, model);
          if (nextP <= p) break;
          p = nextP;
        }
      }
    }
  } catch {
    // ignore locked or unreadable sqlite files
  } finally {
    try { db?.close(); } catch {}
  }
  let fallbackModel = null, bestCount = 0;
  for (const [m, c] of modelCounts.entries()) {
    if (c > bestCount) { bestCount = c; fallbackModel = m; }
  }
  return { stepToModel, fallbackModel };
}

function extractProject(workspaceUrisJson, fallbackHints) {
  if (workspaceUrisJson) {
    try {
      const uris = JSON.parse(workspaceUrisJson);
      if (Array.isArray(uris) && uris.length) {
        const first = String(uris[0]).replace(/^file:\/\/\/+/i, '');
        const clean = decodeURIComponent(first).replace(/[\\/]+$/, '');
        const base = path.basename(clean);
        if (base && base !== 'scratch' && !/\.[a-z0-9]{1,5}$/i.test(base)) return base;
      }
    } catch {}
  }
  // Try inferring from first edited/viewed workspace path if outside-of-project
  for (const p of fallbackHints) {
    if (!p || typeof p !== 'string') continue;
    if (/[\\/]\.gemini[\\/]/i.test(p)) {
      const m = p.match(/[\\/]scratch[\\/]([^\\/]+)/i);
      if (m && !/\.[a-z0-9]{1,5}$/i.test(m[1])) return m[1];
      continue;
    }
    const m = p.match(/[\\/](?:GitHub|Projects|Repos|code|workspace|workspaces|src|work|dev|sites|apps)[\\/]([^\\/]+)/i);
    if (m && !/\.[a-z0-9]{1,5}$/i.test(m[1])) return m[1];
  }
  return 'General';
}

function extractUserPrompt(content) {
  if (!content || typeof content !== 'string') return '';
  const m = content.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/i);
  let txt = m ? m[1] : content;
  txt = txt
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, '')
    .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/gi, '')
    .trim();
  return txt;
}

function processTask(task) {
  const { file, dbPath, summary, entrypoint } = task;
  let stat;
  try { stat = fs.statSync(file); } catch { return; }
  A.files++; A.bytes += stat.size;

  const isSub = Boolean(summary?.parent_conversation_id);
  if (isSub) A.subagentFiles++;

  const { stepToModel, fallbackModel } = readConvDbModels(dbPath);
  const pathHints = [];

  const S = {
    id: task.cid,
    start: 0, end: 0, activeMs: 0, prompts: 0, msgs: 0, tokens: 0,
    entry: entrypoint || 'antigravity', text: '', textPrompts: 0, last: 0, days: new Set(),
    curAuto: 0, maxAuto: 0,
  };

  const touch = (ts, kind) => {
    if (!ts || Number.isNaN(ts)) return false;
    const d = new Date(ts);
    if (d.getFullYear() !== year) return false;
    if (!S.start || ts < S.start) S.start = ts;
    if (ts > S.end) S.end = ts;
    if (S.last && ts > S.last) {
      const gap = ts - S.last;
      const add = Math.min(gap, GAP_CAP_MS);
      S.activeMs += add;
      if (!isSub) {
        day(dayKey(d)).minutes += add / 60000;
        markMinutes(ts - add, ts);
      }
    } else if (!isSub && kind) {
      markMinutes(ts, ts);
    }
    if (ts > S.last) S.last = ts;
    if (!isSub && kind) S.days.add(dayKey(d));
    return true;
  };

  let firstSubHint = false;
  let sawUserInput = false;

  const handleLine = (lineBuf) => {
    const s = lineBuf.toString('utf8').trim();
    if (!s) return;
    let o;
    try { o = JSON.parse(s); } catch { return; }
    const tp = o.type;
    const ts = Date.parse(o.created_at);
    if (!ts) return;

    if (tp === 'SYSTEM_MESSAGE' && o.step_index === 0) {
      const c = String(o.content || '');
      if (/\bsubagent\b/i.test(c) && /Your task:|You are (?:the|a)\b/i.test(c)) firstSubHint = true;
      return;
    }

    if (tp === 'CHECKPOINT') {
      if (!isSub) A.checkpoints++;
      return;
    }

    if (tp === 'ERROR_MESSAGE') {
      const err = String(o.error || o.content || '');
      if (/503|429|overloaded|RESOURCE_EXHAUSTED|capacity/i.test(err)) A.overloaded++;
      if (/interrupted/i.test(err)) A.interrupts++;
      return;
    }

    if (tp === 'USER_INPUT') {
      if (o.status === 'CANCELLED') A.interrupts++;
      if (isSub) return;
      if (!touch(ts, 'prompt')) return;
      sawUserInput = true;
      if (S.curAuto > S.maxAuto) S.maxAuto = S.curAuto;
      S.curAuto = 0;
      const d = new Date(ts);
      const dk = dayKey(d);

      const rawC = String(o.content || '');
      if (/The user has uploaded\s+\d+/i.test(rawC) || (Array.isArray(o.media) && o.media.length > 0)) {
        A.multimodalPrompts++;
      }
      if (/Model Selection/i.test(rawC) && /<USER_SETTINGS_CHANGE>/i.test(rawC)) {
        A.modelSwitches++;
      }

      let prompt = extractUserPrompt(rawC);
      if (!prompt) return;

      // Detect slash commands (e.g. /grill-me, /plan, /goal, or custom /skills)
      const slashMatches = prompt.match(/(?:^|\s)(\/[a-zA-Z][a-zA-Z0-9_-]{1,30})(?=\s|$)/g);
      if (slashMatches) {
        for (const rawCmd of slashMatches) {
          const cmd = rawCmd.trim();
          if (cmd.startsWith('//') || cmd === '/c' || cmd === '/s') continue;
          A.slashPrompts++;
          inc(A.slash, cmd.slice(1));
        }
      }

      A.prompts++; S.prompts++;
      day(dk).prompts++;
      A.hours[d.getHours()]++;
      A.weekdays[d.getDay()]++;
      A.promptTimes.push(ts);
      inc(A.entrypoints, S.entry);
      const words = scorePrompt(A, prompt);
      scoreTech(A.stack, prompt, 1);

      if (S.textPrompts < 3) { S.text += ' ' + prompt.slice(0, 1500); S.textPrompts++; }
      const snippet = prompt.replace(/\s+/g, ' ').slice(0, 160);
      const provisionalProj = extractProject(summary?.workspace_uris, pathHints);
      const projLabel = provisionalProj !== 'General' ? provisionalProj : null;
      if (!A.firstPrompt || ts < A.firstPrompt.ts) {
        A.firstPrompt = { ts, text: snippet, project: projLabel };
      }
      if (!A.longestPrompt || words > A.longestPrompt.words) {
        A.longestPrompt = { ts, words, text: snippet, project: projLabel };
      }
      // Shortest real human prompt (exclude pure slash commands & single punctuation)
      if (words >= 1 && prompt.length >= 2 && !prompt.startsWith('/') && /[a-zA-Z0-9]/.test(prompt)) {
        if (!A.shortestPrompt || words < A.shortestPrompt.words || (words === A.shortestPrompt.words && prompt.length < A.shortestPrompt.text.length)) {
          A.shortestPrompt = { ts, words, text: snippet.slice(0, 60), project: projLabel };
        }
      }
      // Latest late-night prompt (00:00–04:59 beats 22:00–23:59)
      const hh = d.getHours(), mm = d.getMinutes();
      if (hh < 5 || hh >= 22) {
        const lateScore = (hh < 5 ? 2400 : 0) + hh * 60 + mm;
        if (!A.latePrompt || lateScore > A.latePrompt.score) {
          A.latePrompt = { ts, score: lateScore, hour: hh, minute: mm, text: snippet.slice(0, 120), project: projLabel };
        }
      }
      return;
    }

    if (tp === 'PLANNER_RESPONSE') {
      const ok = touch(ts, 'msg');
      if (!ok) return;
      const d = new Date(ts);
      const dk = dayKey(d);

      const model = o.model || stepToModel.get(o.step_index) || fallbackModel || 'gemini-default';
      const inTok = Number(o.input_tokens) || 0;
      const cacheRead = Number(o.cache_read_tokens) || 0;
      const outTok = Number(o.output_tokens) || 0;

      const mm = (A.models[model] ||= { msgs: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
      mm.msgs++;
      mm.input += inTok;
      mm.output += outTok;
      mm.cacheRead += cacheRead;
      const mk = dk.slice(0, 7);
      const mon = (A.modelMonths[mk] ||= {});
      mon[model] = (mon[model] || 0) + 1;

      const tok = inTok + cacheRead + outTok;
      S.tokens += tok;
      day(dk).tokens += tok;

      if (!isSub) {
        A.assistantTurns++;
        S.msgs++;
        S.curAuto++;
        day(dk).msgs++;
      }

      if (typeof o.content === 'string' && o.content) scoreReply(A, o.content);
      if (typeof o.thinking === 'string' && o.thinking) {
        const tw = wordCount(o.thinking);
        A.thinkingWords += tw;
        A.thinkingSteps++;
        if (tw > A.maxThoughtWords) A.maxThoughtWords = tw;
      }

      for (const tc of Array.isArray(o.tool_calls) ? o.tool_calls : []) {
        if (!tc || typeof tc !== 'object') continue;
        const rawName = String(tc.name || 'unknown');
        const args = (tc.args && typeof tc.args === 'object') ? tc.args : {};

        if (rawName === 'call_mcp_tool') {
          inc(A.mcp, args.ServerName || 'mcp');
          inc(A.tools, 'MCP');
        } else if (rawName.startsWith('mcp_')) {
          const srv = rawName.split('_')[1] || 'mcp';
          inc(A.mcp, srv);
          inc(A.tools, 'MCP');
        } else {
          inc(A.tools, TOOL_LABELS[rawName] || rawName);
        }

        if ((rawName === 'read_file' || rawName === 'view_file')) {
          const p = String(args.Path || args.AbsolutePath || '');
          if (p) {
            pathHints.push(p);
            if (/[/\\]SKILL\.md$/i.test(p)) {
              const sk = path.basename(path.dirname(p));
              if (sk && sk !== 'skills') inc(A.skills, sk);
            }
          }
        }

        if (rawName === 'invoke_subagent') {
          A.subagentsSpawned++;
          inc(A.agentTypes, args.TypeName || 'subagent');
          if (String(args.TypeName || '').toLowerCase() === 'browser') A.browserActions++;
        }
        if (rawName === 'webview_browser' || rawName === 'browser_subagent') A.browserActions++;
        if (rawName === 'search_web') A.webSearches++;
        if (rawName === 'read_url_content') A.webFetches++;
        if (rawName === 'update_steps') A.todoUpdates++;

        if (rawName === 'run_command' && typeof args.CommandLine === 'string') {
          if (/\bgit\b[^\n]*\bcommit\b/.test(args.CommandLine)) A.gitCommits++;
          if (/\bgit\b[^\n]*\bpush\b/.test(args.CommandLine)) A.gitPushes++;
          scoreTech(A.stack, args.CommandLine, 2);
        }

        const fp = args.Path || args.AbsolutePath || args.TargetFile;
        if (typeof fp === 'string' && fp) {
          pathHints.push(fp);
          const isRead = rawName === 'read_file' || rawName === 'view_file';
          const isWrite = /^(edit_file|write_file|write_to_file|replace_file_content|multi_replace_file_content)$/.test(rawName);
          if (isRead || isWrite) {
            const lang = extLanguage(fp);
            if (lang) inc(A.langs, lang, isRead ? 1 : 3);
            if (isWrite) {
              if (fileSet.size < 200000) fileSet.add(fp);
              scoreTech(A.stack, fp, 1);
              // Track Nemesis File (skip internal .gemini/brain & teamwork handoff scratch files)
              if (!/[\\/]\.gemini[\\/]antigravity[\\/]brain[\\/]/i.test(fp) && !/[\\/]\.agents[\\/]teamwork[\\/]/i.test(fp)) {
                const base = path.basename(fp);
                const parent = path.basename(path.dirname(fp));
                const generic = /^(index|main|app|page|layout|styles?|readme|package|config)\.[a-z0-9]+$/i.test(base);
                const label = (generic && parent && parent !== 'src') ? `${parent}/${base}` : base;
                if (label && label.length <= 48) inc(A.fileEdits, label);
              }
            }
          }
        }

        if (rawName === 'write_file' && typeof args.Content === 'string') {
          A.linesWritten += args.Content.split('\n').length;
          scoreTech(A.stack, args.Content.slice(0, 1200), 1);
        } else if (rawName === 'write_to_file' && typeof args.CodeContent === 'string') {
          A.linesWritten += args.CodeContent.split('\n').length;
          scoreTech(A.stack, args.CodeContent.slice(0, 1200), 1);
        } else if (rawName === 'edit_file') {
          if (typeof args.Replacement === 'string') {
            A.linesWritten += args.Replacement.split('\n').length;
            scoreTech(A.stack, args.Replacement.slice(0, 600), 1);
          }
          if (Array.isArray(args.Edits)) {
            for (const ed of args.Edits) if (typeof ed?.Replacement === 'string') A.linesWritten += ed.Replacement.split('\n').length;
          }
        } else if (rawName === 'replace_file_content' && typeof args.ReplacementContent === 'string') {
          A.linesWritten += args.ReplacementContent.split('\n').length;
          scoreTech(A.stack, args.ReplacementContent.slice(0, 600), 1);
        } else if (rawName === 'multi_replace_file_content' && Array.isArray(args.ReplacementChunks)) {
          for (const ch of args.ReplacementChunks) if (typeof ch?.ReplacementContent === 'string') A.linesWritten += ch.ReplacementContent.split('\n').length;
        }
      }
      return;
    }

    // Track terminal command exit codes (Red-to-Green win rate)
    if ((tp === 'GENERIC' || tp === 'RUN_COMMAND') && typeof o.content === 'string') {
      const m = o.content.match(/(?:Command exited with code|Exit code:)\s*(-?\d+)/);
      if (m) {
        if (Number(m[1]) === 0) A.cmdOk++;
        else A.cmdFail++;
      }
    }

    // Touch timestamps for tool step entries too so activeMs reflects tool execution duration
    if (tp && tp !== 'SYSTEM_MESSAGE' && tp !== 'CONVERSATION_HISTORY') {
      touch(ts, null);
    }
  };

  const fd = fs.openSync(file, 'r');
  const CHUNK = 1 << 22;
  const buf = Buffer.allocUnsafe(CHUNK);
  let carry = null;
  let pos = 0;
  try {
    for (;;) {
      const n = fs.readSync(fd, buf, 0, CHUNK, pos);
      if (n <= 0) break;
      pos += n;
      let data = buf.subarray(0, n);
      if (carry) { data = Buffer.concat([carry, data]); carry = null; }
      let start = 0;
      for (;;) {
        const nl = data.indexOf(10, start);
        if (nl === -1) { carry = Buffer.from(data.subarray(start)); break; }
        if (nl > start) handleLine(data.subarray(start, nl));
        start = nl + 1;
      }
    }
    if (carry && carry.length) handleLine(carry);
  } finally { fs.closeSync(fd); }

  if (isSub || (firstSubHint && !sawUserInput) || !S.start) return;

  // Count user-facing artifacts & uploaded media only for non-subagent conversations active in target year
  const convDir = path.resolve(path.dirname(file), '..', '..');
  try {
    for (const ent of fs.readdirSync(convDir, { withFileTypes: true })) {
      if (ent.isFile() && /\.(md|png|jpe?g|webp|html)$/i.test(ent.name)) {
        A.artifactsCreated++;
        if (/plan/i.test(ent.name)) A.plansCreated++;
      }
    }
    const upDir = path.join(convDir, '.user_uploaded');
    if (fs.existsSync(upDir)) {
      A.mediaUploads += fs.readdirSync(upDir).length;
    }
  } catch {}

  if (S.curAuto > S.maxAuto) S.maxAuto = S.curAuto;
  const sd = new Date(S.start);
  for (const k of S.days) day(k).sessions++;
  const project = extractProject(summary?.workspace_uris, pathHints);
  if (S.maxAuto > A.maxAutoRun) {
    A.maxAutoRun = S.maxAuto;
    A.maxAutoProject = project !== 'General' ? project : null;
  }
  const cat = categorize(S.text || summary?.title || summary?.preview || '');
  A.sessions.push({
    project,
    title: summary?.title || summary?.preview || '',
    start: S.start,
    end: S.end,
    activeMin: Math.round(S.activeMs / 60000),
    prompts: S.prompts,
    msgs: S.msgs,
    tokens: S.tokens,
    entry: S.entry,
    cat,
    weekday: sd.getDay(),
  });
}

for (const t of tasks) {
  try { processTask(t); } catch {}
  parentPort.postMessage({ progress: 1 });
}
A.filesTouched = fileSet.size;
parentPort.postMessage({ done: A, minuteMap });
