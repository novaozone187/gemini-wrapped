// Gemini Wrapped: reads a Google Takeout Gemini Apps export (MyActivity.json / MyActivity.html / zip)
// or a generic Gemini conversations JSON export. Read-only, nothing leaves the computer.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { GAP_CAP_MS, categorize, dayKey, inc, newAgg, scorePrompt, scoreReply, scoreTech } from './common.mjs';

function readZip(file) {
  const buf = fs.readFileSync(file);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not a zip file');
  let count = buf.readUInt16LE(eocd + 10), cdOff = buf.readUInt32LE(eocd + 16);
  const z64 = eocd - 20;
  if ((cdOff === 0xffffffff || count === 0xffff) && z64 >= 0 && buf.readUInt32LE(z64) === 0x07064b50) {
    const rec = Number(buf.readBigUInt64LE(z64 + 8));
    count = Number(buf.readBigUInt64LE(rec + 32));
    cdOff = Number(buf.readBigUInt64LE(rec + 48));
  }
  const entries = new Map();
  for (let i = 0, p = cdOff; i < count && buf.readUInt32LE(p) === 0x02014b50; i++) {
    const method = buf.readUInt16LE(p + 10);
    let csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    let loc = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nlen).toString('utf8');
    for (let x = p + 46 + nlen; x < p + 46 + nlen + xlen;) {
      const id = buf.readUInt16LE(x), sz = buf.readUInt16LE(x + 2); let q = x + 4;
      if (id === 1) {
        if (usize === 0xffffffff) { usize = Number(buf.readBigUInt64LE(q)); q += 8; }
        if (csize === 0xffffffff) { csize = Number(buf.readBigUInt64LE(q)); q += 8; }
        if (loc === 0xffffffff) { loc = Number(buf.readBigUInt64LE(q)); }
      }
      x += 4 + sz;
    }
    entries.set(name, { method, csize, loc });
    p += 46 + nlen + xlen + clen;
  }
  const read = name => {
    const e = entries.get(name); if (!e) return null;
    const start = e.loc + 30 + buf.readUInt16LE(e.loc + 26) + buf.readUInt16LE(e.loc + 28);
    const raw = buf.subarray(start, start + e.csize);
    if (e.method === 0) return raw;
    if (e.method === 8) return zlib.inflateRawSync(raw);
    throw new Error(`unsupported zip compression in ${name}`);
  };
  return { names: [...entries.keys()], read };
}

function findExportFile(dir, depth = 4) {
  let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return null; }
  for (const name of ['MyActivity.json', 'My Activity.json', 'conversations.json', 'MyActivity.html', 'My Activity.html']) {
    const hit = ents.find(e => e.isFile() && e.name.toLowerCase() === name.toLowerCase());
    if (hit) return path.join(dir, hit.name);
  }
  if (depth > 0) {
    for (const e of ents) {
      if (e.isDirectory()) {
        const f = findExportFile(path.join(dir, e.name), depth - 1);
        if (f) return f;
      }
    }
  }
  return null;
}

function stripHtml(s) {
  return String(s || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .trim();
}

function parseTakeoutHtml(html) {
  const blocks = html.split(/<div class="outer-cell[^"]*">/i).slice(1);
  const items = [];
  for (const b of blocks) {
    const bodyMatch = b.match(/<div class="content-cell[^"]*">([\s\S]*?)<\/div>\s*<div class="content-cell/i)
      || b.match(/<div class="content-cell[^"]*">([\s\S]*?)<\/div>/i);
    if (!bodyMatch) continue;
    const raw = stripHtml(bodyMatch[1]);
    const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    const dateLine = lines.find(l => /\b20\d{2}\b/.test(l) && !Number.isNaN(Date.parse(l.replace(/\u202f/g, ' '))));
    if (!dateLine) continue;
    const ts = Date.parse(dateLine.replace(/\u202f/g, ' '));
    const promptLine = lines.find(l => /^Prompted\s+/i.test(l));
    const prompt = promptLine ? promptLine.replace(/^Prompted\s+/i, '').trim() : lines[0];
    const reply = lines.filter(l => l !== dateLine && l !== promptLine && !/^Gemini Apps$/i.test(l)).join('\n');
    items.push({ ts, prompt, reply });
  }
  return items;
}

export function scanChatExport(input, year) {
  const p = path.resolve(input);
  if (!fs.existsSync(p)) throw new Error(`can't find ${p}`);
  let contentStr, isHtml = false;
  const st = fs.statSync(p);
  if (st.isDirectory()) {
    const f = findExportFile(p);
    if (!f) throw new Error(`no MyActivity.json / MyActivity.html / conversations.json inside ${p}`);
    contentStr = fs.readFileSync(f, 'utf8');
    isHtml = /\.html?$/i.test(f);
  } else {
    const head = Buffer.alloc(2);
    const fd = fs.openSync(p, 'r'); fs.readSync(fd, head, 0, 2, 0); fs.closeSync(fd);
    if (/\.zip$/i.test(p) || head.toString('latin1') === 'PK') {
      const z = readZip(p);
      const match = z.names.find(n => /(?:Gemini Apps|Bard).*My ?Activity\.json$/i.test(n))
        || z.names.find(n => /(?:^|\/)(?:My ?Activity|conversations)\.json$/i.test(n))
        || z.names.find(n => /(?:Gemini Apps|Bard).*My ?Activity\.html?$/i.test(n));
      if (!match) throw new Error('this zip has no Gemini Apps MyActivity.json or MyActivity.html');
      contentStr = z.read(match).toString('utf8');
      isHtml = /\.html?$/i.test(match);
    } else {
      contentStr = fs.readFileSync(p, 'utf8');
      isHtml = /\.html?$/i.test(p);
    }
  }

  const A = newAgg();
  const YEAR_START = new Date(year, 0, 1).getTime();
  const minuteMap = new Uint8Array(367 * 1440);
  const mark = (from, to) => {
    const a = Math.max(0, Math.floor((from - YEAR_START) / 60000));
    const b = Math.min(minuteMap.length - 1, Math.floor((to - YEAR_START) / 60000));
    for (let i = a; i <= b; i++) minuteMap[i] = 1;
  };
  const day = k => (A.days[k] ||= { prompts: 0, msgs: 0, minutes: 0, tokens: 0, sessions: 0 });
  const chat = { conversations: 0, messages: 0, attachments: 0, webSearches: 0, longest: null, firstDay: null, lastDay: null };
  const seen = { conversations: 0, messages: 0, inYear: 0, years: {} };

  if (isHtml) {
    const items = parseTakeoutHtml(contentStr);
    seen.conversations = items.length;
    seen.messages = items.length * 2;
    const inYear = items.filter(x => {
      const y = new Date(x.ts).getFullYear();
      inc(seen.years, y);
      return y === year;
    }).sort((a, b) => a.ts - b.ts);
    seen.inYear = inYear.length * 2;

    let sessStart = 0, last = 0, sPrompts = 0, sMsgs = 0, sText = '', sDays = new Set();
    const flushSession = () => {
      if (!sPrompts) return;
      chat.conversations++;
      for (const dk of sDays) day(dk).sessions++;
      A.sessions.push({
        project: 'Gemini app chats', start: sessStart, end: last,
        activeMin: Math.max(1, Math.round((last - sessStart) / 60000)),
        prompts: sPrompts, msgs: sMsgs, tokens: 0, entry: 'gemini.google.com',
        cat: categorize(sText), weekday: new Date(sessStart).getDay(),
      });
    };

    for (const it of inYear) {
      if (!sessStart || it.ts - last > GAP_CAP_MS) {
        flushSession();
        sessStart = it.ts; sPrompts = 0; sMsgs = 0; sText = ''; sDays = new Set();
      }
      const d = new Date(it.ts), dk = dayKey(d);
      if (last && it.ts > last && it.ts - last <= GAP_CAP_MS) {
        const add = it.ts - last;
        day(dk).minutes += add / 60000;
        mark(last, it.ts);
      } else {
        mark(it.ts, it.ts);
      }
      last = it.ts;
      sDays.add(dk);
      if (it.prompt) {
        A.prompts++; sPrompts++; chat.messages++; day(dk).prompts++;
        A.hours[d.getHours()]++; A.weekdays[d.getDay()]++;
        inc(A.entrypoints, 'gemini.google.com');
        const words = scorePrompt(A, it.prompt);
        A.promptTimes.push(it.ts);
        scoreTech(A.stack, it.prompt.slice(0, 1500), 1);
        const flat = it.prompt.replace(/\s+/g, ' ').trim();
        if (sPrompts <= 3) sText += ' ' + it.prompt.slice(0, 1500);
        if (!A.firstPrompt || it.ts < A.firstPrompt.ts) A.firstPrompt = { ts: it.ts, text: flat.slice(0, 160), project: 'the Gemini app' };
        if (!A.longestPrompt || words > A.longestPrompt.words) A.longestPrompt = { ts: it.ts, words, text: flat.slice(0, 160) };
        if (words >= 1 && flat.length >= 2 && flat.length <= 40 && !flat.startsWith('/') && (!A.shortestPrompt || words < A.shortestPrompt.words || (words === A.shortestPrompt.words && flat.length < A.shortestPrompt.text.length))) {
          A.shortestPrompt = { ts: it.ts, words, text: flat };
        }
        const hr = d.getHours(), mn = d.getMinutes();
        if (hr < 5 || hr >= 22) {
          const lateScore = (hr < 5 ? 2400 : 0) + hr * 60 + mn;
          if (flat.length >= 4 && !flat.startsWith('/') && (!A.latePrompt || lateScore > A.latePrompt.score)) {
            A.latePrompt = { ts: it.ts, score: lateScore, hour: hr, minute: mn, text: flat.slice(0, 120), project: 'the Gemini app' };
          }
        }
      }
      if (it.reply) {
        chat.messages++; sMsgs++; A.assistantTurns++; day(dk).msgs++;
        scoreReply(A, it.reply);
      }
    }
    flushSession();
  } else {
    let parsed;
    try { parsed = JSON.parse(contentStr); } catch (e) { throw new Error(`export isn't valid JSON (${e.message})`); }
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.conversations) ? parsed.conversations : [parsed];
    // Handle Google Takeout MyActivity.json array
    if (list.length && (list[0]?.header === 'Gemini Apps' || list[0]?.title?.startsWith('Prompted '))) {
      const items = [];
      for (const row of list) {
        const ts = Date.parse(row?.time || 0);
        if (!ts) continue;
        const prompt = String(row.title || '').replace(/^Prompted\s+/i, '').trim();
        const reply = (row.safeHtmlItem || []).map(x => stripHtml(x?.html || '')).join('\n');
        items.push({ ts, prompt, reply });
      }
      seen.conversations = items.length;
      seen.messages = items.length * 2;
      const inYear = items.filter(x => { const y = new Date(x.ts).getFullYear(); inc(seen.years, y); return y === year; }).sort((a, b) => a.ts - b.ts);
      seen.inYear = inYear.length * 2;
      let sessStart = 0, last = 0, sPrompts = 0, sMsgs = 0, sText = '', sDays = new Set();
      const flush = () => {
        if (!sPrompts) return;
        chat.conversations++;
        for (const dk of sDays) day(dk).sessions++;
        A.sessions.push({
          project: 'Gemini app chats', start: sessStart, end: last,
          activeMin: Math.max(1, Math.round((last - sessStart) / 60000)),
          prompts: sPrompts, msgs: sMsgs, tokens: 0, entry: 'gemini.google.com',
          cat: categorize(sText), weekday: new Date(sessStart).getDay(),
        });
      };
      for (const it of inYear) {
        if (!sessStart || it.ts - last > GAP_CAP_MS) { flush(); sessStart = it.ts; sPrompts = 0; sMsgs = 0; sText = ''; sDays = new Set(); }
        const d = new Date(it.ts), dk = dayKey(d);
        if (last && it.ts > last && it.ts - last <= GAP_CAP_MS) { day(dk).minutes += (it.ts - last) / 60000; mark(last, it.ts); }
        else mark(it.ts, it.ts);
        last = it.ts; sDays.add(dk);
        if (it.prompt) {
          A.prompts++; sPrompts++; chat.messages++; day(dk).prompts++;
          A.hours[d.getHours()]++; A.weekdays[d.getDay()]++;
          inc(A.entrypoints, 'gemini.google.com');
          const words = scorePrompt(A, it.prompt);
          A.promptTimes.push(it.ts);
          scoreTech(A.stack, it.prompt.slice(0, 1500), 1);
          const flat = it.prompt.replace(/\s+/g, ' ').trim();
          if (sPrompts <= 3) sText += ' ' + it.prompt.slice(0, 1500);
          if (!A.firstPrompt || it.ts < A.firstPrompt.ts) A.firstPrompt = { ts: it.ts, text: flat.slice(0, 160), project: 'the Gemini app' };
          if (!A.longestPrompt || words > A.longestPrompt.words) A.longestPrompt = { ts: it.ts, words, text: flat.slice(0, 160) };
          if (words >= 1 && flat.length >= 2 && flat.length <= 40 && !flat.startsWith('/') && (!A.shortestPrompt || words < A.shortestPrompt.words || (words === A.shortestPrompt.words && flat.length < A.shortestPrompt.text.length))) {
            A.shortestPrompt = { ts: it.ts, words, text: flat };
          }
          const hr = d.getHours(), mn = d.getMinutes();
          if (hr < 5 || hr >= 22) {
            const lateScore = (hr < 5 ? 2400 : 0) + hr * 60 + mn;
            if (flat.length >= 4 && !flat.startsWith('/') && (!A.latePrompt || lateScore > A.latePrompt.score)) {
              A.latePrompt = { ts: it.ts, score: lateScore, hour: hr, minute: mn, text: flat.slice(0, 120), project: 'the Gemini app' };
            }
          }
        }
        if (it.reply) { chat.messages++; sMsgs++; A.assistantTurns++; day(dk).msgs++; scoreReply(A, it.reply); }
      }
      flush();
    } else {
      // Generic conversation list export
      for (const conv of list) {
        if (!conv || typeof conv !== 'object') continue;
        seen.conversations++;
        const raw = conv.messages || conv.chat_messages || [];
        seen.messages += raw.length;
        const msgs = raw.map(m => ({ m, ts: Date.parse(m.created_at || m.timestamp || conv.created_at || 0) }))
          .filter(x => x.ts && (() => { inc(seen.years, new Date(x.ts).getFullYear()); return new Date(x.ts).getFullYear() === year; })())
          .sort((a, b) => a.ts - b.ts);
        seen.inYear += msgs.length;
        if (!msgs.length) continue;
        const S = { start: msgs[0].ts, end: msgs.at(-1).ts, activeMs: 0, prompts: 0, msgs: 0, text: '', textPrompts: 0, days: new Set() };
        let last = 0;
        for (const { m, ts } of msgs) {
          const d = new Date(ts), dk = dayKey(d);
          if (last && ts > last) { const add = Math.min(ts - last, GAP_CAP_MS); S.activeMs += add; day(dk).minutes += add / 60000; mark(ts - add, ts); }
          else mark(ts, ts);
          if (ts > last) last = ts;
          S.days.add(dk);
          const role = String(m.role || m.sender || '').toLowerCase();
          const text = typeof m.content === 'string' ? m.content.trim() : (typeof m.text === 'string' ? m.text.trim() : '');
          if (role === 'user' || role === 'human') {
            chat.messages++;
            if (!text) continue;
            A.prompts++; S.prompts++; day(dk).prompts++;
            A.hours[d.getHours()]++; A.weekdays[d.getDay()]++;
            inc(A.entrypoints, 'gemini.google.com');
            const words = scorePrompt(A, text);
            A.promptTimes.push(ts);
            scoreTech(A.stack, text.slice(0, 1500), 1);
            const flat = text.replace(/\s+/g, ' ').trim();
            if (S.textPrompts < 3) { S.text += ' ' + text.slice(0, 1500); S.textPrompts++; }
            if (!A.firstPrompt || ts < A.firstPrompt.ts) A.firstPrompt = { ts, text: flat.slice(0, 160), project: 'the Gemini app' };
            if (!A.longestPrompt || words > A.longestPrompt.words) A.longestPrompt = { ts, words, text: flat.slice(0, 160) };
            if (words >= 1 && flat.length >= 2 && flat.length <= 40 && !flat.startsWith('/') && (!A.shortestPrompt || words < A.shortestPrompt.words || (words === A.shortestPrompt.words && flat.length < A.shortestPrompt.text.length))) {
              A.shortestPrompt = { ts, words, text: flat };
            }
            const hr = d.getHours(), mn = d.getMinutes();
            if (hr < 5 || hr >= 22) {
              const lateScore = (hr < 5 ? 2400 : 0) + hr * 60 + mn;
              if (flat.length >= 4 && !flat.startsWith('/') && (!A.latePrompt || lateScore > A.latePrompt.score)) {
                A.latePrompt = { ts, score: lateScore, hour: hr, minute: mn, text: flat.slice(0, 120), project: 'the Gemini app' };
              }
            }
          } else if (role === 'model' || role === 'assistant' || role === 'gemini') {
            chat.messages++; S.msgs++; A.assistantTurns++; day(dk).msgs++;
            if (text) scoreReply(A, text);
          }
        }
        if (!S.prompts) continue;
        chat.conversations++;
        for (const dk of S.days) day(dk).sessions++;
        if (!chat.longest || msgs.length > chat.longest.messages) {
          chat.longest = { name: String(conv.title || conv.name || '').trim().slice(0, 80) || 'Untitled chat', messages: msgs.length, date: dayKey(new Date(S.start)) };
        }
        A.sessions.push({
          project: 'Gemini app chats', start: S.start, end: S.end,
          activeMin: Math.round(S.activeMs / 60000), prompts: S.prompts, msgs: S.msgs, tokens: 0,
          entry: 'gemini.google.com', cat: categorize(S.text), weekday: new Date(S.start).getDay(),
        });
      }
    }
  }

  const dayKeys = Object.keys(A.days).sort();
  chat.firstDay = dayKeys[0] || null;
  chat.lastDay = dayKeys.at(-1) || null;
  return { agg: A, minuteMap, chat, seen };
}
