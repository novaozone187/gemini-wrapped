// Gemini Wrapped: optional scanner for open-source @google/gemini-cli sessions (~/.gemini/tmp/*/chats/*.json).
// Read-only, nothing leaves the computer.
import fs from 'node:fs';
import path from 'node:path';
import { GAP_CAP_MS, categorize, dayKey, inc, newAgg, scorePrompt, scoreReply, scoreTech, extLanguage } from './common.mjs';

export function findGeminiCliFiles(geminiDir) {
  const tmpDir = path.join(geminiDir, 'tmp');
  if (!fs.existsSync(tmpDir)) return [];
  const out = [];
  let projects;
  try { projects = fs.readdirSync(tmpDir, { withFileTypes: true }); } catch { return []; }
  for (const p of projects) {
    if (!p.isDirectory()) continue;
    const chatsDir = path.join(tmpDir, p.name, 'chats');
    if (!fs.existsSync(chatsDir)) continue;
    try {
      for (const f of fs.readdirSync(chatsDir, { withFileTypes: true })) {
        if (f.isFile() && f.name.endsWith('.json')) {
          out.push({ file: path.join(chatsDir, f.name), projectHash: p.name });
        }
      }
    } catch {}
  }
  return out;
}

export function scanGeminiCliFiles(files, year) {
  const A = newAgg();
  const YEAR_START = new Date(year, 0, 1).getTime();
  const minuteMap = new Uint8Array(367 * 1440);
  const mark = (from, to) => {
    const a = Math.max(0, Math.floor((from - YEAR_START) / 60000));
    const b = Math.min(minuteMap.length - 1, Math.floor((to - YEAR_START) / 60000));
    for (let i = a; i <= b; i++) minuteMap[i] = 1;
  };
  const day = k => (A.days[k] ||= { prompts: 0, msgs: 0, minutes: 0, tokens: 0, sessions: 0 });
  const fileSet = new Set();

  for (const { file, projectHash } of files) {
    let data;
    try {
      const st = fs.statSync(file);
      A.files++; A.bytes += st.size;
      data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch { continue; }

    const msgs = Array.isArray(data?.messages) ? data.messages : Array.isArray(data) ? data : [];
    if (!msgs.length) continue;

    const S = { start: 0, end: 0, activeMs: 0, prompts: 0, msgs: 0, tokens: 0, text: '', textPrompts: 0, last: 0, days: new Set() };
    const project = data?.projectName || projectHash.slice(0, 12);

    for (const m of msgs) {
      if (!m || typeof m !== 'object') continue;
      const ts = Date.parse(m.timestamp || m.createdAt || data?.startTime || 0);
      if (!ts) continue;
      const d = new Date(ts);
      if (d.getFullYear() !== year) continue;
      const dk = dayKey(d);
      if (!S.start || ts < S.start) S.start = ts;
      if (ts > S.end) S.end = ts;
      if (S.last && ts > S.last) {
        const add = Math.min(ts - S.last, GAP_CAP_MS);
        S.activeMs += add;
        day(dk).minutes += add / 60000;
        mark(ts - add, ts);
      } else {
        mark(ts, ts);
      }
      if (ts > S.last) S.last = ts;
      S.days.add(dk);

      const sender = String(m.type || m.role || '').toLowerCase();
      const text = typeof m.content === 'string' ? m.content.trim()
        : Array.isArray(m.content) ? m.content.map(p => p?.text || '').join('\n').trim()
        : String(m.text || '').trim();

      if (sender === 'user' || sender === 'human') {
        if (!text) continue;
        A.prompts++; S.prompts++; day(dk).prompts++;
        A.hours[d.getHours()]++; A.weekdays[d.getDay()]++;
        inc(A.entrypoints, 'gemini-cli');
        const words = scorePrompt(A, text);
        A.promptTimes.push(ts);
        scoreTech(A.stack, text.slice(0, 1500), 1);
        const flat = text.replace(/\s+/g, ' ').trim();
        if (S.textPrompts < 3) { S.text += ' ' + text.slice(0, 1500); S.textPrompts++; }
        if (!A.firstPrompt || ts < A.firstPrompt.ts) {
          A.firstPrompt = { ts, text: flat.slice(0, 160), project: 'Gemini CLI' };
        }
        if (!A.longestPrompt || words > A.longestPrompt.words) A.longestPrompt = { ts, words, text: flat.slice(0, 160) };
        if (words >= 1 && flat.length >= 2 && flat.length <= 40 && !flat.startsWith('/') && (!A.shortestPrompt || words < A.shortestPrompt.words || (words === A.shortestPrompt.words && flat.length < A.shortestPrompt.text.length))) {
          A.shortestPrompt = { ts, words, text: flat };
        }
        const hr = d.getHours(), mn = d.getMinutes();
        if (hr < 5 || hr >= 22) {
          const lateScore = (hr < 5 ? 2400 : 0) + hr * 60 + mn;
          if (flat.length >= 4 && !flat.startsWith('/') && (!A.latePrompt || lateScore > A.latePrompt.score)) {
            A.latePrompt = { ts, score: lateScore, hour: hr, minute: mn, text: flat.slice(0, 120), project: 'Gemini CLI' };
          }
        }
      } else if (sender === 'gemini' || sender === 'model' || sender === 'assistant') {
        S.msgs++; A.assistantTurns++; day(dk).msgs++;
        if (text) scoreReply(A, text);
        const model = m.model || data?.model || 'gemini-cli';
        const tks = m.tokens || m.usageMetadata || {};
        const inT = tks.input || tks.promptTokenCount || 0;
        const outT = tks.output || tks.candidatesTokenCount || 0;
        const cached = tks.cached || tks.cachedContentTokenCount || 0;
        const mm = (A.models[model] ||= { msgs: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
        mm.msgs++;
        mm.input += Math.max(0, inT - cached);
        mm.output += outT;
        mm.cacheRead += cached;
        const tot = inT + outT;
        S.tokens += tot;
        day(dk).tokens += tot;

        for (const tc of Array.isArray(m.toolCalls) ? m.toolCalls : []) {
          const name = tc?.name || 'tool';
          inc(A.tools, name);
          const fp = tc?.args?.file_path || tc?.args?.path;
          if (typeof fp === 'string') {
            const lang = extLanguage(fp);
            if (lang) inc(A.langs, lang, 2);
            fileSet.add(fp);
            if (/write|edit|replace/i.test(name)) {
              scoreTech(A.stack, fp, 1);
              const base = path.basename(fp);
              const parent = path.basename(path.dirname(fp));
              const generic = /^(index|main|app|page|layout|styles?|readme|package|config)\.[a-z0-9]+$/i.test(base);
              const label = (generic && parent && parent !== 'src') ? `${parent}/${base}` : base;
              if (label && label.length <= 48) inc(A.fileEdits, label);
            }
          }
        }
      }
    }
    if (!S.prompts) continue;
    for (const k of S.days) day(k).sessions++;
    A.sessions.push({
      project, start: S.start, end: S.end, activeMin: Math.round(S.activeMs / 60000),
      prompts: S.prompts, msgs: S.msgs, tokens: S.tokens, entry: 'gemini-cli',
      cat: categorize(S.text), weekday: new Date(S.start).getDay(),
    });
  }
  A.filesTouched = fileSet.size;
  return { agg: A, minuteMap };
}
