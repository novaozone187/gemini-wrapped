// Gemini Wrapped: helpers shared across the Antigravity, Gemini CLI, and Takeout export scanners.

export const GAP_CAP_MS = 10 * 60 * 1000; // idle gaps longer than this do not count as active time

export const LANGS = {
  ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript',
  js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  py: 'Python', ipynb: 'Python', rb: 'Ruby', go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin', swift: 'Swift',
  c: 'C', h: 'C', cpp: 'C++', cc: 'C++', hpp: 'C++', cs: 'C#', php: 'PHP', scala: 'Scala', dart: 'Dart',
  lua: 'Lua', r: 'R', jl: 'Julia', ex: 'Elixir', exs: 'Elixir', sol: 'Solidity', zig: 'Zig', vue: 'Vue', svelte: 'Svelte',
  html: 'HTML', htm: 'HTML', css: 'CSS', scss: 'CSS', sass: 'CSS', less: 'CSS',
  md: 'Markdown', mdx: 'Markdown', txt: 'Plain text', rst: 'Plain text',
  json: 'JSON', jsonl: 'JSON', yaml: 'YAML', yml: 'YAML', toml: 'TOML', xml: 'XML', csv: 'CSV', tsv: 'CSV',
  sql: 'SQL', sh: 'Shell', bash: 'Shell', zsh: 'Shell', ps1: 'PowerShell', bat: 'Shell', cmd: 'Shell', dockerfile: 'Docker',
  svg: 'SVG', tf: 'Terraform', prisma: 'Prisma', graphql: 'GraphQL', gql: 'GraphQL',
};

// Use-case "genres", scored from the first prompts of each session or chat.
export const CATEGORIES = [
  ['Building apps & sites', /\b(build|app|website|site|landing page|component|frontend|front-end|react|next\.?js|ui|page|feature|implement|dashboard|game|prototype|mvp|extension|electron|tauri)\b/g],
  ['Fixing bugs', /\b(bug|bugs|error|errors|fix|fixing|broken|crash|crashing|failing|fails|doesn'?t work|not working|issue|traceback|exception|stack trace|debug)\b/g],
  ['Automation & agents', /\b(automate|automation|workflow|n8n|zapier|agent|agents|subagent|cron|schedule|scheduled|webhook|integration|mcp|pipeline|bot|scrape|scraper|swarm)\b/g],
  ['Writing & content', /\b(write|writing|rewrite|script|post|linkedin|email|copy|blog|article|caption|newsletter|youtube|outline|tweet|thread|hook|title|description|proposal)\b/g],
  ['Data & analysis', /\b(data|analy[sz]e|analysis|csv|spreadsheet|sheet|excel|chart|report|metrics|sql|database|numbers|stats|forecast|bigquery|dbt)\b/g],
  ['Research & learning', /\b(research|explain|what is|how does|how do|learn|compare|summari[sz]e|understand|teach|why does|find out|explore)\b/g],
  ['Design & media', /\b(design|logo|thumbnail|image|images|video|animation|animate|color|font|style|brand|branding|figma|render|edit|photo|music|three\.?js|3d|shader)\b/g],
  ['DevOps & setup', /\b(deploy|deployment|install|setup|set up|config|configure|server|docker|git|github|vercel|netlify|env|ssh|vps|aws|gcp|domain|dns|ci)\b/g],
  ['Refactoring & cleanup', /\b(refactor|clean ?up|organi[sz]e|rename|simplify|restructure|reorgani[sz]e|migrate|migration|tidy|optimi[sz]e|port)\b/g],
  ['Testing & review', /\b(test|tests|testing|review|audit|verify|check|qa|lint|coverage)\b/g],
];

export function categorize(text) {
  if (!text) return 'Everything else';
  const t = text.toLowerCase();
  let cat = null, best = 0;
  for (const [name, re] of CATEGORIES) {
    const m = t.match(re);
    if (m && m.length > best) { best = m.length; cat = name; }
  }
  return cat || 'Everything else';
}

export const pad = n => (n < 10 ? '0' + n : '' + n);
export const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };

export function wordCount(s) {
  if (!s) return 0;
  let n = 0, inWord = false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    const ws = c === 32 || c === 10 || c === 9 || c === 13;
    if (!ws && !inWord) { n++; inWord = true; } else if (ws) inWord = false;
  }
  return n;
}

export function newAgg() {
  return {
    files: 0, bytes: 0, subagentFiles: 0,
    models: {},               // model -> { msgs, input, output, cacheRead, cacheWrite }
    modelMonths: {},          // YYYY-MM -> { model -> msgs }
    tools: {}, skills: {}, slash: {}, mcp: {}, agentTypes: {}, langs: {},
    words: {}, bigrams: {},   // signature vocabulary & 2-word phrases
    fileEdits: {}, stack: {}, // nemesis file & tech stack DNA
    promptTimes: [],          // timestamps for rapid-fire 10-min burst detection
    hours: new Array(24).fill(0), weekdays: new Array(7).fill(0),
    days: {},                 // YYYY-MM-DD -> { prompts, msgs, minutes, tokens, sessions }
    sessions: [],
    prompts: 0, promptWords: 0, slashPrompts: 0,
    please: 0, thanks: 0, sorry: 0, swears: 0, pushback: 0, allCaps: 0, questions: 0, wow: 0,
    interrupts: 0, overloaded: 0, checkpoints: 0,
    goodCatch: 0, absolutelyRight: 0, greatQuestion: 0,
    geminiWords: 0, thinkingWords: 0, thinkingSteps: 0, maxThoughtWords: 0, assistantTurns: 0,
    maxAutoRun: 0, maxAutoProject: null,
    multimodalPrompts: 0, mediaUploads: 0, modelSwitches: 0,
    browserActions: 0, artifactsCreated: 0, plansCreated: 0, voiceChats: 0,
    cmdOk: 0, cmdFail: 0,
    gitCommits: 0, gitPushes: 0, webSearches: 0, webFetches: 0, subagentsSpawned: 0, todoUpdates: 0,
    linesWritten: 0, filesTouched: 0,
    entrypoints: {}, versions: {},
    firstPrompt: null, longestPrompt: null, shortestPrompt: null, latePrompt: null,
  };
}

const STOP_WORDS = new Set([
  // English function words & ultra-common filler
  'the','and','for','that','this','with','you','your','have','from','are','was','were','been','will','would','could','should',
  'can','cant','cannot','not','but','what','when','where','which','who','how','why','all','any','some','one','two','more','most',
  'just','also','like','into','about','than','then','them','they','their','there','these','those','here','only','very','much',
  'make','made','want','need','get','got','use','using','used','add','set','see','look','looks','let','lets','give','take','put',
  'know','think','going','well','really','still','right','now','new','same','other','each','both','over','after','before','back',
  'out','off','down','way','does','did','done','dont','doesnt','didnt','isnt','arent','wont','thats','its','ive','ill','im','youre',
  'were','theyre','hes','shes','lets','please','thanks','thank','yes','yeah','yep','nope','okay','hey','hello','hi','sure','good',
  'bit','lot','thing','things','stuff','something','anything','everything','nothing','maybe','actually','basically','probably',
  'first','last','next','work','working','works','try','trying','keep','change','check','run','running','start','stop','open',
  'our','too','own','few','via','per','etc','his','her','him','she','whom','had','has','yet','nor','may','might','must','even',
  'ever','many','every','such','else','onto','upon','under','through','between','during','while','again','once','since','until',
  'without','within','across','around','behind','below','above','already','always','never','better','best','big','small','full',
  'use','lets','dont','wont','cant','shouldnt','wouldnt','couldnt','please','thanks','actually','literally','basically',
  // Common code / path / URL noise
  'http','https','www','com','org','net','html','css','tsx','jsx','json','mjs','cjs','txt','png','jpg','svg','pdf','zip',
  'src','app','dist','build','node','npm','npx','git','true','false','null','undefined','const','var','function','return',
  'import','export','default','class','async','await','void','string','number','boolean','object','array','type','file','files',
  'folder','path','line','lines','code','error','errors','users','user','desktop','documents','downloads','github','gemini',
  // Common German filler (for bilingual prompts)
  'und','der','die','das','ein','eine','ich','wir','du','sie','ist','sind','nicht','mit','auf','für','von','zu','aber','auch','noch','oder','wenn','wie','was','mal','halt','schon','kann','bitte','danke',
]);

// Counts one human prompt into the aggregate: words, receipts, questions, ALL CAPS, and signature vocabulary.
export function scorePrompt(A, prompt) {
  const words = wordCount(prompt);
  A.promptWords += words;
  const low = prompt.toLowerCase();
  if (/\b(please|pls|plz)\b/.test(low)) A.please++;
  if (/\b(thank you|thanks|thx|ty|appreciate it)\b/.test(low)) A.thanks++;
  if (/\b(sorry|my bad|apologies)\b/.test(low)) A.sorry++;
  if (/\b(wtf|wth|ffs|fuck\w*|shit\w*|damn\w*|goddamn|ugh+|bruh)\b/.test(low)) A.swears++;
  if (/\b(that'?s wrong|still (not|broken|doesn'?t|isn'?t)|not what i (asked|wanted)|doesn'?t work|try again|you broke|nope)\b/.test(low)) A.pushback++;
  if (/\b(wow|amazing|incredible|perfect|beautiful|love it|nailed it|awesome|insane|crazy)\b/.test(low)) A.wow++;
  if (prompt.includes('?')) A.questions++;
  const letters = prompt.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 12 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.75) A.allCaps++;

  // Extract signature vocabulary & 2-word phrases (strip code blocks, URLs, file paths)
  const cleaned = low
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[a-z]:\\[^\s]+/gi, ' ')
    .replace(/(?:\/[\w.-]+){2,}/g, ' ');
  const tokens = cleaned.match(/[a-z][a-z'-]{2,22}/g) || [];
  let prevTok = null;
  for (let i = 0; i < Math.min(tokens.length, 160); i++) {
    const tok = tokens[i].replace(/^['-]+|['-]+$/g, '');
    if (tok.length < 3 || /^\d+$/.test(tok)) { prevTok = null; continue; }
    const norm = tok.replace(/'/g, '');
    if (!STOP_WORDS.has(norm) && !STOP_WORDS.has(tok)) {
      if (Object.keys(A.words).length < 6000 || A.words[tok]) inc(A.words, tok);
      if (prevTok && prevTok !== tok) {
        const bg = `${prevTok} ${tok}`;
        if (Object.keys(A.bigrams).length < 4000 || A.bigrams[bg]) inc(A.bigrams, bg);
      }
      prevTok = tok;
    } else {
      prevTok = null;
    }
  }
  return words;
}

// Counts one Gemini reply's text: words and catchphrases.
export function scoreReply(A, text) {
  if (!text) return;
  A.geminiWords += wordCount(text);
  if (/good catch|spot on/i.test(text)) A.goodCatch++;
  if (/absolutely right/i.test(text)) A.absolutelyRight++;
  if (/great question/i.test(text)) A.greatQuestion++;
}

export const TECH_PATTERNS = [
  ['React', /\b(?:react|react-dom|create-react-app)\b|\.(?:tsx|jsx)\b/i],
  ['Next.js', /\b(?:next\.js|nextjs|next\.config|next\s+(?:build|dev|start))\b/i],
  ['Tailwind CSS', /\b(?:tailwind|tailwindcss|tailwind\.config)\b/i],
  ['Vite', /\b(?:vite|vitejs|vite\.config)\b/i],
  ['Three.js', /\b(?:three\.js|threejs|r3f)\b|@react-three|THREE\.[A-Z]|from\s+['"]three['"]/i],
  ['Electron', /\b(?:electron|electron-builder|electron-vite)\b/i],
  ['Node.js', /\b(?:node|npm|pnpm|yarn|npx)\s+|node:[a-z]+/i],
  ['Python', /\b(?:python3?|pytest|pyproject\.toml)\b|\b(?:pip|uv)\s+/i],
  ['SQLite', /\b(?:sqlite3?|better-sqlite3)\b|node:sqlite/i],
  ['PostgreSQL', /\b(?:postgres|postgresql|psql|prisma|drizzle|supabase|neon)\b/i],
  ['Docker', /\b(?:docker|dockerfile|docker-compose)\b/i],
  ['Vercel', /\b(?:vercel|vercel\.json)\b/i],
  ['Framer / GSAP', /\b(?:framer-motion|gsap)\b|motion\/react/i],
  ['Playwright / Vitest', /\b(?:playwright|vitest|jest)\b/i],
  ['Rust', /\b(?:rustc|Cargo\.toml)\b|\bcargo\s+/i],
  ['Go', /\b(?:go\s+(?:build|run|test)|go\.mod)\b/i],
  ['FastAPI / Flask', /\b(?:fastapi|uvicorn|flask)\b/i],
  ['Svelte / Vue', /\b(?:svelte|sveltekit|vuejs|nuxt)\b/i],
  ['WebGL / Shaders', /\b(?:webgl|glsl|shader|ShaderMaterial)\b/i],
  ['Java / Gradle', /\b(?:gradle|gradlew|maven)\b|\bmvn\s+|\.java\b/i],
  ['Firebase', /\b(?:firebase|firestore)\b/i],
];

export function scoreTech(stackObj, text, weight = 1) {
  if (!text) return;
  for (const [name, re] of TECH_PATTERNS) {
    if (re.test(text)) inc(stackObj, name, weight);
  }
}

export function extLanguage(fp) {
  if (!fp || typeof fp !== 'string') return null;
  const base = fp.split(/[\\/]/).pop()?.toLowerCase() || '';
  if (!base) return null;
  const ext = base === 'dockerfile' ? 'dockerfile' : base.includes('.') ? base.split('.').pop() : '';
  return LANGS[ext] || null;
}
