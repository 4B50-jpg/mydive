import type {
  CommandAction,
  CommandQuickLink,
  ConnectedAppConfig,
  VoiceLanguageOption,
} from '../types/chat';

const TYPO_MAP: Record<string, string> = {
  // Verbs (English + Hindi + Telugu)
  opn: 'open',
  opan: 'open',
  opne: 'open',
  oen: 'open',
  openn: 'open',
  opem: 'open',
  kholo: 'open',
  khol: 'open',
  teruvu: 'open',
  teru: 'open',
  lanch: 'launch',
  luanch: 'launch',
  serch: 'search',
  seach: 'search',
  srch: 'search',
  saerch: 'search',
  serach: 'search',
  ply: 'play',
  paly: 'play',
  plau: 'play',
  shudown: 'shutdown',
  shutdon: 'shutdown',
  shutdwn: 'shutdown',
  restrat: 'restart',
  resart: 'restart',
  rebot: 'reboot',
  screnshot: 'screenshot',
  scrnshot: 'screenshot',
  timr: 'timer',
  alrm: 'timer',
  // Popular apps & websites (heavy typo tolerance)
  fb: 'facebook',
  facebok: 'facebook',
  facbook: 'facebook',
  fbok: 'facebook',
  faceboo: 'facebook',
  facebbok: 'facebook',
  youtub: 'youtube',
  yutube: 'youtube',
  utube: 'youtube',
  ytb: 'youtube',
  youtbe: 'youtube',
  youtuve: 'youtube',
  yt: 'youtube',
  chorme: 'chrome',
  chrom: 'chrome',
  crhome: 'chrome',
  chrm: 'chrome',
  gogle: 'google',
  googel: 'google',
  googl: 'google',
  ggole: 'google',
  watsp: 'whatsapp',
  whatapp: 'whatsapp',
  whatsap: 'whatsapp',
  wtsp: 'whatsapp',
  whtsapp: 'whatsapp',
  watsapp: 'whatsapp',
  instgram: 'instagram',
  instrgam: 'instagram',
  instagrm: 'instagram',
  insta: 'instagram',
  ig: 'instagram',
  snapcht: 'snapchat',
  snap: 'snapchat',
  discrd: 'discord',
  pintrest: 'pinterest',
  gamil: 'gmail',
  gmal: 'gmail',
  gmeil: 'gmail',
  githb: 'github',
  gitub: 'github',
  spotfy: 'spotify',
  soptify: 'spotify',
  netflx: 'netflix',
  notpad: 'notepad',
  notepd: 'notepad',
  calcuator: 'calculator',
  calcultor: 'calculator',
  calclator: 'calculator',
  vscod: 'vscode',
  amazn: 'amazon',
  flipkrt: 'flipkart',
  wikipdia: 'wikipedia',
  telegrm: 'telegram',
  tg: 'telegram',
  linkdin: 'linkedin',
  swiggi: 'swiggy',
  zomat: 'zomato',
  hotstr: 'hotstar',
  translat: 'translate',
  weathr: 'weather',
  map: 'maps',
  flie: 'file',
  fldr: 'folder',
  khanacademy: 'khan academy',
  gfg: 'geeksforgeeks',
  geekforgeeks: 'geeksforgeeks',
  w3: 'w3schools',
  w3school: 'w3schools',
  stackover: 'stackoverflow',
  courser: 'coursera',
  duoling: 'duolingo',
  ga4: 'google analytics',
  analytics: 'google analytics',
  notebooklm: 'notebooklm',
  notebook: 'notebooklm',
  huggingface: 'hugging face',
  hf: 'hugging face',
  gpay: 'google pay',
  'g pay': 'google pay',
  grow: 'groww',
  zeroda: 'zerodha',
  zero: 'zerodha',
  capcut: 'capcut',
  todo: 'todoist',
  freecodecamp: 'freecodecamp',
  codepen: 'codepen',
  mailchmp: 'mailchimp',
  hubspt: 'hubspot',
  semrsh: 'semrush',
  ahref: 'ahrefs',
  subtak: 'substack',
  manycht: 'manychat',
  hootsuit: 'hootsuite',
  perplxity: 'perplexity',
  obsi: 'obsidian',
  headspac: 'headspace',
  metaai: 'meta',
  'meta ai': 'meta',
  ppt: 'powerpoint',
  pptx: 'powerpoint',
  powepoint: 'powerpoint',
  powerpnt: 'powerpoint',
  msword: 'word',
  docx: 'word',
  xlsx: 'excel',
  exel: 'excel',
  // Connectors
  an: 'and',
  nd: 'and',
};

const SITE_MAP: Record<string, {name: string; url: string}> = {
  facebook: {name: 'Facebook', url: 'https://www.facebook.com'},
  messenger: {name: 'Messenger', url: 'https://www.messenger.com'},
  youtube: {name: 'YouTube', url: 'https://www.youtube.com'},
  'youtube music': {name: 'YouTube Music', url: 'https://music.youtube.com'},
  google: {name: 'Google', url: 'https://www.google.com'},
  gmail: {name: 'Gmail', url: 'https://mail.google.com'},
  github: {name: 'GitHub', url: 'https://github.com'},
  chatgpt: {name: 'ChatGPT', url: 'https://chatgpt.com'},
  whatsapp: {name: 'WhatsApp', url: 'https://web.whatsapp.com'},
  instagram: {name: 'Instagram', url: 'https://www.instagram.com'},
  threads: {name: 'Threads', url: 'https://www.threads.net'},
  snapchat: {name: 'Snapchat', url: 'https://web.snapchat.com'},
  tiktok: {name: 'TikTok', url: 'https://www.tiktok.com'},
  discord: {name: 'Discord', url: 'https://discord.com/app'},
  pinterest: {name: 'Pinterest', url: 'https://www.pinterest.com'},
  linkedin: {name: 'LinkedIn', url: 'https://www.linkedin.com'},
  spotify: {name: 'Spotify', url: 'https://open.spotify.com'},
  netflix: {name: 'Netflix', url: 'https://www.netflix.com'},
  'prime video': {name: 'Prime Video', url: 'https://www.primevideo.com'},
  hotstar: {name: 'Hotstar', url: 'https://www.hotstar.com'},
  drive: {name: 'Google Drive', url: 'https://drive.google.com'},
  photos: {name: 'Google Photos', url: 'https://photos.google.com'},
  docs: {name: 'Google Docs', url: 'https://docs.new'},
  sheets: {name: 'Google Sheets', url: 'https://sheets.new'},
  slides: {name: 'Google Slides', url: 'https://slides.new'},
  powerpoint: {name: 'PowerPoint', url: 'https://powerpoint.new'},
  ppt: {name: 'PowerPoint', url: 'https://powerpoint.new'},
  word: {name: 'Microsoft Word', url: 'https://word.new'},
  excel: {name: 'Microsoft Excel', url: 'https://excel.new'},
  calendar: {name: 'Google Calendar', url: 'https://calendar.google.com'},
  meet: {name: 'Google Meet', url: 'https://meet.google.com'},
  zoom: {name: 'Zoom', url: 'https://zoom.us/join'},
  maps: {name: 'Google Maps', url: 'https://maps.google.com'},
  translate: {name: 'Google Translate', url: 'https://translate.google.com'},
  weather: {name: 'Weather', url: 'https://www.google.com/search?q=weather'},
  outlook: {name: 'Outlook', url: 'https://outlook.live.com'},
  notion: {name: 'Notion', url: 'https://www.notion.so'},
  figma: {name: 'Figma', url: 'https://www.figma.com'},
  canva: {name: 'Canva', url: 'https://www.canva.com'},
  colab: {name: 'Google Colab', url: 'https://colab.research.google.com'},
  stackoverflow: {name: 'Stack Overflow', url: 'https://stackoverflow.com'},
  amazon: {name: 'Amazon', url: 'https://www.amazon.in'},
  flipkart: {name: 'Flipkart', url: 'https://www.flipkart.com'},
  swiggy: {name: 'Swiggy', url: 'https://www.swiggy.com'},
  zomato: {name: 'Zomato', url: 'https://www.zomato.com'},
  uber: {name: 'Uber', url: 'https://m.uber.com'},
  ola: {name: 'Ola', url: 'https://www.olacabs.com'},
  paytm: {name: 'Paytm', url: 'https://paytm.com'},
  phonepe: {name: 'PhonePe', url: 'https://www.phonepe.com'},
  cricbuzz: {name: 'Cricbuzz', url: 'https://www.cricbuzz.com'},
  wikipedia: {name: 'Wikipedia', url: 'https://www.wikipedia.org'},
  telegram: {name: 'Telegram', url: 'https://web.telegram.org'},
  reddit: {name: 'Reddit', url: 'https://www.reddit.com'},
  twitch: {name: 'Twitch', url: 'https://www.twitch.tv'},
  quora: {name: 'Quora', url: 'https://www.quora.com'},
  x: {name: 'X', url: 'https://x.com'},
  twitter: {name: 'X', url: 'https://x.com'},
  // Education & Learning
  coursera: {name: 'Coursera', url: 'https://www.coursera.org'},
  edx: {name: 'edX', url: 'https://www.edx.org'},
  'khan academy': {name: 'Khan Academy', url: 'https://www.khanacademy.org'},
  duolingo: {name: 'Duolingo', url: 'https://www.duolingo.com'},
  brilliant: {name: 'Brilliant', url: 'https://brilliant.org'},
  anki: {name: 'Anki', url: 'https://apps.ankiweb.net'},
  quizlet: {name: 'Quizlet', url: 'https://quizlet.com'},
  freecodecamp: {name: 'freeCodeCamp', url: 'https://www.freecodecamp.org'},
  udemy: {name: 'Udemy', url: 'https://www.udemy.com'},
  geeksforgeeks: {name: 'GeeksforGeeks', url: 'https://www.geeksforgeeks.org'},
  w3schools: {name: 'W3Schools', url: 'https://www.w3schools.com'},
  leetcode: {name: 'LeetCode', url: 'https://leetcode.com'},
  hackerrank: {name: 'HackerRank', url: 'https://www.hackerrank.com'},
  kaggle: {name: 'Kaggle', url: 'https://www.kaggle.com'},
  scholar: {name: 'Google Scholar', url: 'https://scholar.google.com'},
  'google scholar': {name: 'Google Scholar', url: 'https://scholar.google.com'},
  wolfram: {name: 'Wolfram Alpha', url: 'https://www.wolframalpha.com'},
  mit: {name: 'MIT OpenCourseWare', url: 'https://ocw.mit.edu'},
  nptel: {name: 'NPTEL', url: 'https://nptel.ac.in'},
  byjus: {name: "BYJU'S", url: 'https://byjus.com'},
  unacademy: {name: 'Unacademy', url: 'https://unacademy.com'},
  'physics wallah': {name: 'Physics Wallah', url: 'https://www.pw.live'},
  pw: {name: 'Physics Wallah', url: 'https://www.pw.live'},
  // Marketing & Growth
  hubspot: {name: 'HubSpot', url: 'https://www.hubspot.com'},
  mailchimp: {name: 'Mailchimp', url: 'https://mailchimp.com'},
  semrush: {name: 'Semrush', url: 'https://www.semrush.com'},
  ahrefs: {name: 'Ahrefs', url: 'https://ahrefs.com'},
  buffer: {name: 'Buffer', url: 'https://buffer.com'},
  hootsuite: {name: 'Hootsuite', url: 'https://www.hootsuite.com'},
  'google analytics': {name: 'Google Analytics 4', url: 'https://analytics.google.com'},
  manychat: {name: 'Manychat', url: 'https://manychat.com'},
  substack: {name: 'Substack', url: 'https://substack.com'},
  // AI & Agentic Workflows
  claude: {name: 'Claude', url: 'https://claude.ai'},
  perplexity: {name: 'Perplexity', url: 'https://www.perplexity.ai'},
  notebooklm: {name: 'Google NotebookLM', url: 'https://notebooklm.google.com'},
  'google notebooklm': {name: 'Google NotebookLM', url: 'https://notebooklm.google.com'},
  n8n: {name: 'n8n', url: 'https://n8n.io'},
  make: {name: 'Make.com', url: 'https://www.make.com'},
  'make.com': {name: 'Make.com', url: 'https://www.make.com'},
  'hugging face': {name: 'Hugging Face', url: 'https://huggingface.co'},
  gemini: {name: 'Gemini', url: 'https://gemini.google.com'},
  meta: {name: 'Meta AI', url: 'https://www.meta.ai'},
  'meta ai': {name: 'Meta AI', url: 'https://www.meta.ai'},
  // Design, UI/UX & Media
  capcut: {name: 'CapCut', url: 'https://www.capcut.com'},
  framer: {name: 'Framer', url: 'https://www.framer.com'},
  spline: {name: 'Spline', url: 'https://spline.design'},
  coolors: {name: 'Coolors', url: 'https://coolors.co'},
  // Coding & Web Development
  vercel: {name: 'Vercel', url: 'https://vercel.com'},
  netlify: {name: 'Netlify', url: 'https://www.netlify.com'},
  mdn: {name: 'MDN Web Docs', url: 'https://developer.mozilla.org'},
  'mdn web docs': {name: 'MDN Web Docs', url: 'https://developer.mozilla.org'},
  codepen: {name: 'CodePen', url: 'https://codepen.io'},
  replit: {name: 'Replit', url: 'https://replit.com'},
  // Productivity & Organization
  obsidian: {name: 'Obsidian', url: 'https://obsidian.md'},
  linear: {name: 'Linear', url: 'https://linear.app'},
  trello: {name: 'Trello', url: 'https://trello.com'},
  todoist: {name: 'Todoist', url: 'https://todoist.com'},
  raycast: {name: 'Raycast', url: 'https://www.raycast.com'},
  arc: {name: 'Arc', url: 'https://arc.net'},
  slack: {name: 'Slack', url: 'https://app.slack.com'},
  teams: {name: 'Microsoft Teams', url: 'https://teams.microsoft.com'},
  // Finance & Investing (India)
  groww: {name: 'Groww', url: 'https://groww.in'},
  zerodha: {name: 'Zerodha Kite', url: 'https://kite.zerodha.com'},
  kite: {name: 'Zerodha Kite', url: 'https://kite.zerodha.com'},
  coin: {name: 'Zerodha Coin', url: 'https://coin.zerodha.com'},
  cred: {name: 'CRED', url: 'https://cred.club'},
  'google pay': {name: 'Google Pay', url: 'https://pay.google.com'},
  // Health & Focus
  forest: {name: 'Forest', url: 'https://www.forestapp.cc'},
  headspace: {name: 'Headspace', url: 'https://www.headspace.com'},
  calm: {name: 'Calm', url: 'https://www.calm.com'},
  strava: {name: 'Strava', url: 'https://www.strava.com'},
  // Everyday Services & Media
  blinkit: {name: 'Blinkit', url: 'https://blinkit.com'},
  zepto: {name: 'Zepto', url: 'https://www.zeptonow.com'},
  myntra: {name: 'Myntra', url: 'https://www.myntra.com'},
  ajio: {name: 'Ajio', url: 'https://www.ajio.com'},
  irctc: {name: 'IRCTC', url: 'https://www.irctc.co.in'},
  jiosaavn: {name: 'JioSaavn', url: 'https://www.jiosaavn.com'},
  jiocinema: {name: 'JioCinema', url: 'https://www.jiocinema.com'},
  sonyliv: {name: 'SonyLIV', url: 'https://www.sonyliv.com'},
  zee5: {name: 'ZEE5', url: 'https://www.zee5.com'},
};

const APP_SEARCH_URLS: Record<string, (q: string) => string> = {
  youtube: (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
  google: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  github: (q) => `https://github.com/search?q=${encodeURIComponent(q)}`,
  reddit: (q) => `https://www.reddit.com/search/?q=${encodeURIComponent(q)}`,
  perplexity: (q) => `https://www.perplexity.ai/search?q=${encodeURIComponent(q)}`,
  coursera: (q) => `https://www.coursera.org/search?query=${encodeURIComponent(q)}`,
  edx: (q) => `https://www.edx.org/search?q=${encodeURIComponent(q)}`,
  'khan academy': (q) => `https://www.khanacademy.org/search?page_search_query=${encodeURIComponent(q)}`,
  udemy: (q) => `https://www.udemy.com/courses/search/?q=${encodeURIComponent(q)}`,
  'hugging face': (q) => `https://huggingface.co/models?search=${encodeURIComponent(q)}`,
  mdn: (q) => `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(q)}`,
  stackoverflow: (q) => `https://stackoverflow.com/search?q=${encodeURIComponent(q)}`,
  wikipedia: (q) => `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`,
  geeksforgeeks: (q) => `https://www.geeksforgeeks.org/search/?q=${encodeURIComponent(q)}`,
  codepen: (q) => `https://codepen.io/search/pens?q=${encodeURIComponent(q)}`,
  spotify: (q) => `https://open.spotify.com/search/${encodeURIComponent(q)}`,
  linkedin: (q) => `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(q)}`,
  amazon: (q) => `https://www.amazon.in/s?k=${encodeURIComponent(q)}`,
  flipkart: (q) => `https://www.flipkart.com/search?q=${encodeURIComponent(q)}`,
  maps: (q) => `https://www.google.com/maps/search/${encodeURIComponent(q)}`,
  quizlet: (q) => `https://quizlet.com/search?query=${encodeURIComponent(q)}`,
  substack: (q) => `https://substack.com/search/${encodeURIComponent(q)}`,
  scholar: (q) => `https://scholar.google.com/scholar?q=${encodeURIComponent(q)}`,
  canva: (q) => `https://www.canva.com/s/templates?query=${encodeURIComponent(q)}`,
  x: (q) => `https://x.com/search?q=${encodeURIComponent(q)}`,
  twitter: (q) => `https://x.com/search?q=${encodeURIComponent(q)}`,
  instagram: (q) => `https://www.instagram.com/explore/tags/${encodeURIComponent(q.replace(/\s+/g, ''))}/`,
};

const APP_MAP: Record<string, {name: string; winCmd: string; webFallback?: string}> = {
  powerpoint: {
    name: 'PowerPoint',
    winCmd: 'start powerpnt',
    webFallback: 'https://powerpoint.new',
  },
  ppt: {
    name: 'PowerPoint',
    winCmd: 'start powerpnt',
    webFallback: 'https://powerpoint.new',
  },
  word: {
    name: 'Microsoft Word',
    winCmd: 'start winword',
    webFallback: 'https://word.new',
  },
  excel: {
    name: 'Microsoft Excel',
    winCmd: 'start excel',
    webFallback: 'https://excel.new',
  },
  chrome: {name: 'Google Chrome', winCmd: 'start chrome', webFallback: 'https://www.google.com'},
  edge: {name: 'Microsoft Edge', winCmd: 'start msedge', webFallback: 'https://www.bing.com'},
  notepad: {name: 'Notepad', winCmd: 'start notepad'},
  calc: {name: 'Calculator', winCmd: 'start calc'},
  calculator: {name: 'Calculator', winCmd: 'start calc'},
  vscode: {name: 'VS Code', winCmd: 'code', webFallback: 'https://vscode.dev'},
  'vs code': {name: 'VS Code', winCmd: 'code', webFallback: 'https://vscode.dev'},
  code: {name: 'VS Code', winCmd: 'code', webFallback: 'https://vscode.dev'},
  explorer: {name: 'File Explorer', winCmd: 'start explorer'},
  files: {name: 'File Explorer', winCmd: 'start explorer'},
  'file explorer': {name: 'File Explorer', winCmd: 'start explorer'},
  terminal: {name: 'Windows Terminal', winCmd: 'start wt'},
  cmd: {name: 'Command Prompt', winCmd: 'start cmd'},
  powershell: {name: 'PowerShell', winCmd: 'start powershell'},
  paint: {name: 'Paint', winCmd: 'start mspaint'},
  settings: {name: 'Windows Settings', winCmd: 'start ms-settings:'},
};

const QUICK_OPEN_APPS: CommandQuickLink[] = [
  {label: 'YouTube', url: 'https://www.youtube.com'},
  {label: 'Facebook', url: 'https://www.facebook.com'},
  {label: 'WhatsApp', url: 'https://web.whatsapp.com'},
  {label: 'Instagram', url: 'https://www.instagram.com'},
  {label: 'Google', url: 'https://www.google.com'},
  {label: 'Gmail', url: 'https://mail.google.com'},
  {label: 'Maps', url: 'https://maps.google.com'},
  {label: 'Spotify', url: 'https://open.spotify.com'},
];

function normalizeTypos(raw: string): {normalized: string; changed: boolean} {
  const words = raw.trim().split(/\s+/);
  let changed = false;
  const fixed = words.map((word) => {
    const clean = word.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (TYPO_MAP[clean]) {
      changed = true;
      return TYPO_MAP[clean];
    }
    return word;
  });
  return {normalized: fixed.join(' '), changed};
}

function sanitizeQuote(input: string): string {
  return input.replace(/"/g, '').trim();
}

export function getLocalInstantReply(raw: string, userName?: string): string | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[!?.]+$/g, '')
    .trim();
  const who = userName ? `, ${userName}` : '';

  if (
    ['hi', 'hii', 'hiii', 'hello', 'helo', 'hlo', 'hey', 'hy', 'yo', 'hola', 'namaste'].includes(
      cleaned,
    )
  ) {
    return `Hey${who}. Ready whenever you are — ask anything, speak a command, or paste an image.`;
  }
  if (['good morning', 'gm', 'gd morning'].includes(cleaned)) {
    return `Good morning${who}. What are we focusing on today?`;
  }
  if (['good afternoon', 'gd afternoon'].includes(cleaned)) {
    return `Good afternoon${who}. How can I help?`;
  }
  if (['good evening', 'gd evening'].includes(cleaned)) {
    return `Good evening${who}. What do you need?`;
  }
  if (['thanks', 'thank you', 'thx', 'ty', 'thnks', 'tq'].includes(cleaned)) {
    return `Anytime${who}.`;
  }
  if (
    ['time', 'tim', 'what time', 'what time is it', 'current time', 'time now'].includes(cleaned)
  ) {
    const now = new Date().toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
    return `It is **${now}** on your device.`;
  }
  if (
    ['date', 'dat', 'today', 'today date', 'todays date', 'what is the date'].includes(cleaned)
  ) {
    const today = new Date().toLocaleDateString([], {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    return `Today is **${today}**.`;
  }
  return null;
}

function resolveConnectedAppKey(rawKey: string): string | undefined {
  const clean = rawKey.trim().toLowerCase();
  if (!clean) return undefined;
  const direct = CONNECTED_APPS.find(
    (app) => app.key === clean || app.name.toLowerCase() === clean,
  );
  if (direct) return direct.key;
  if (clean === 'meta ai') return 'meta';
  if (clean === 'google search' || clean === 'google account') return 'google';
  return undefined;
}

const NATIVE_APP_SCHEMES: Record<string, string> = {
  whatsapp: 'whatsapp://',
  youtube: 'youtube://',
  instagram: 'instagram://app',
  spotify: 'spotify://',
  telegram: 'tg://',
  slack: 'slack://',
  teams: 'msteams://',
  vscode: 'vscode://',
  'vs code': 'vscode://',
  code: 'vscode://',
  powerpoint: 'ms-powerpoint:',
  ppt: 'ms-powerpoint:',
  word: 'ms-word:',
  excel: 'ms-excel:',
  discord: 'discord://',
  notion: 'notion://',
  linkedin: 'linkedin://',
  x: 'twitter://',
  twitter: 'twitter://',
  facebook: 'fb://',
  snapchat: 'snapchat://',
  zoom: 'zoommtg://',
  maps: 'geo:0,0',
};

function buildNativeDeepLink(appKey: string, query?: string): string | undefined {
  const key = appKey.trim().toLowerCase();
  if (query) {
    if (key === 'youtube') return `youtube://results?search_query=${encodeURIComponent(query)}`;
    if (key === 'spotify') return `spotify:search:${encodeURIComponent(query)}`;
    if (key === 'maps') return `geo:0,0?q=${encodeURIComponent(query)}`;
  }
  return NATIVE_APP_SCHEMES[key];
}

function buildOpenAction(keyRaw: string, correctedFrom?: string): CommandAction | null {
  const key = keyRaw.trim().toLowerCase().replace(/[.!?]+$/g, '');
  if (!key) return null;

  // Prefer APP_MAP first so desktop apps like PowerPoint, Word, Excel, VS Code
  // attempt the local companion allowlist first and immediately fall back to native/web URL.
  if (APP_MAP[key]) {
    const app = APP_MAP[key];
    return {
      action: 'open_app',
      title: app.name,
      description: app.webFallback
        ? `Opens ${app.name} natively when installed (local bridge or app link), with web fallback to ${app.webFallback}.`
        : `Opens ${app.name} via your local PC companion bridge.`,
      target: key,
      url: app.webFallback,
      nativeUrl: buildNativeDeepLink(key),
      buttonLabel: `Open ${app.name}`,
      shellCommand: app.winCmd,
      correctedFrom,
    };
  }
  if (SITE_MAP[key]) {
    const site = SITE_MAP[key];
    const appKey = resolveConnectedAppKey(key);
    return {
      action: 'open_url',
      title: site.name,
      description: `Opens ${site.name} directly on this device.`,
      target: site.url,
      url: site.url,
      nativeUrl: buildNativeDeepLink(key),
      appKey,
      buttonLabel: `Open ${site.name}`,
      shellCommand: `start chrome "${site.url}"`,
      correctedFrom,
    };
  }
  return null;
}

export function parseCommandIntent(raw: string): CommandAction | null {
  const original = raw.trim();
  if (!original) return null;

  const hasExplicitUrl = /https?:\/\//i.test(original);
  const {normalized, changed} = hasExplicitUrl
    ? {normalized: original, changed: false}
    : normalizeTypos(original);
  const lower = normalized.toLowerCase().replace(/[.!?]+$/g, '').trim();
  const correctedFrom = changed ? original : undefined;

  // Instant safe protocol handlers: mailto:, tel:, uv://
  const protoMatch = original.match(/^(?:open\s+|launch\s+)?((?:mailto|tel):[^\s]+|uv:\/\/[^\s]+)$/i);
  if (protoMatch?.[1]) {
    const rawUri = protoMatch[1].trim();
    const isMail = /^mailto:/i.test(rawUri);
    const isTel = /^tel:/i.test(rawUri);
    return {
      action: 'open_url',
      title: isMail ? 'Email link' : isTel ? 'Phone call' : 'UV deep link',
      description: `Opening ${rawUri}`,
      target: rawUri,
      url: rawUri,
      buttonLabel: isMail ? 'Open Mail' : isTel ? 'Call' : 'Open Link',
      correctedFrom,
    };
  }

  // Natural-language mailto / call shortcuts
  const emailCmd = original.match(/^(?:email|mail\s+to)\s+([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})$/i);
  if (emailCmd?.[1]) {
    const mailtoUrl = `mailto:${emailCmd[1]}`;
    return {
      action: 'open_url',
      title: `Email ${emailCmd[1]}`,
      description: `Opening ${mailtoUrl}`,
      target: emailCmd[1],
      url: mailtoUrl,
      buttonLabel: 'Open Mail',
      correctedFrom,
    };
  }

  const callCmd = original.match(/^(?:call|dial)\s+(\+?[0-9][0-9\s-]{5,15})$/i);
  if (callCmd?.[1]) {
    const telDigits = callCmd[1].replace(/[^\d+]/g, '');
    const telUrl = `tel:${telDigits}`;
    return {
      action: 'open_url',
      title: `Call ${callCmd[1].trim()}`,
      description: `Opening ${telUrl}`,
      target: telDigits,
      url: telUrl,
      buttonLabel: 'Call',
      correctedFrom,
    };
  }

  // Bare "open" -> quick-launch picker with popular apps!
  if (lower === 'open' || lower === 'open app' || lower === 'launch app') {
    return {
      action: 'app_picker',
      title: 'Quick open',
      description: 'Tap any app below to launch it immediately on this device.',
      target: 'picker',
      quickLinks: QUICK_OPEN_APPS,
      correctedFrom,
    };
  }

  // Built-in live countdown timer
  const timerMatch = lower.match(
    /^(?:set\s+(?:a\s+)?)?timer\s+(?:for\s+)?(\d+)\s*(s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours)$/,
  );
  if (timerMatch) {
    const value = Number(timerMatch[1]);
    const unit = timerMatch[2];
    const mult = unit.startsWith('h') ? 3600 : unit.startsWith('m') ? 60 : 1;
    const seconds = Math.min(Math.max(value * mult, 1), 86400);
    return {
      action: 'timer',
      title: `Timer · ${value} ${unit.startsWith('h') ? 'hr' : unit.startsWith('m') ? 'min' : 'sec'}`,
      description: 'Live countdown running right inside UV.',
      target: `${seconds}s`,
      timerSeconds: seconds,
      correctedFrom,
    };
  }

  // Ambiguous single-word action commands: ask one short clarifying line
  if (lower === 'play' || lower === 'search' || lower === 'find' || lower === 'watch') {
    return {
      action: 'app_picker',
      title: `What should I ${lower}?`,
      description: `Say or type what you want to ${lower} (e.g., "${lower === 'play' ? 'anime reels in YouTube' : 'React hooks in MDN'}").`,
      target: 'clarify',
      quickLinks: QUICK_OPEN_APPS.slice(0, 6),
      correctedFrom,
    };
  }

  // Exact-query pattern: "open <exact query> in|on <app>" or "<exact query> in|on <app>"
  // e.g. "open anime reels in youtube", "search lo-fi beats on spotify", "react repo in github"
  const sortedSearchKeysTop = Object.keys(APP_SEARCH_URLS).sort((a, b) => b.length - a.length);
  const inAppReversed = original.match(
    /^(?:(?:please\s+)?(?:open|search|find|play|watch|show|look\s+up|launch)\s+)?(.+?)\s+(?:in|on|from|at)\s+([a-z0-9 .]+?)(?:\s+app|\s+website|\s+site|\s+please)?[.!?]*$/i,
  );
  if (inAppReversed?.[1] && inAppReversed?.[2]) {
    const rawQueryPart = inAppReversed[1].trim().replace(/^for\s+/i, '').trim();
    const rawAppPart = inAppReversed[2].trim();
    const normApp = normalizeTypos(rawAppPart).normalized.toLowerCase().trim();
    const appKey = sortedSearchKeysTop.find((k) => k === normApp);
    // Avoid swallowing authenticated write commands like "compose email to Rahul in gmail"
    const looksLikeAuthWrite =
      /\b(compose|send|draft|post|upload|publish|create\s+(?:an?\s+)?(?:account|post|repo|email|mail|sheet|doc|question))\b/i.test(
        rawQueryPart,
      );
    if (
      appKey &&
      rawQueryPart.length >= 1 &&
      !looksLikeAuthWrite &&
      !/^(?:the\s+)?(?:app|website|site|it|that)$/i.test(rawQueryPart)
    ) {
      const siteInfo = SITE_MAP[appKey];
      if (siteInfo) {
        // Keep the user's EXACT words — zero invented modifiers like "viral", "4K", etc.
        const exactQuery = rawQueryPart.trim();
        const url = APP_SEARCH_URLS[appKey](exactQuery);
        return {
          action: appKey === 'youtube' ? 'search_youtube' : 'open_url',
          title: `${siteInfo.name}: ${exactQuery}`,
          description: `Opening ${siteInfo.name} for "${exactQuery}".`,
          target: exactQuery,
          url,
          appKey: resolveConnectedAppKey(appKey),
          buttonLabel: `Open ${siteInfo.name}`,
          shellCommand: `start chrome "${url}"`,
          correctedFrom,
        };
      }
    }
  }

  // YouTube search / play (flexible word order, exact query words preserved)
  const ytMatch = original.match(
    /^(?:open\s+(?:youtube|yt|youtuve|youtbe|youtub|utube)\s+(?:and\s+)?(?:search|play|find|watch|type)?\s*|(?:youtube|yt)\s+open\s+(?:and\s+)?(?:search|play|find|watch)?\s*|search\s+(?:youtube|yt)\s+(?:for\s+)?|search\s+on\s+(?:youtube|yt)\s+|play\s+)(.+?)(?:\s+(?:on|in)\s+(?:youtube|yt))?[.!?]*$/i,
  );
  if (ytMatch && ytMatch[1]?.trim() && ytMatch[1].trim().toLowerCase() !== 'music') {
    const query = ytMatch[1].replace(/^for\s+/i, '').trim();
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    return {
      action: 'search_youtube',
      title: `YouTube: ${query}`,
      description: `Opening YouTube for "${query}".`,
      target: query,
      url,
      appKey: 'youtube',
      buttonLabel: 'Open YouTube',
      shellCommand: `start chrome "${url}"`,
      correctedFrom,
    };
  }

  // Google search
  const gMatch = original.match(
    /^(?:open\s+google\s+(?:and\s+)?(?:search|find|type)?\s*|search\s+google\s+(?:for\s+)?|search\s+for\s+|search\s+)(.+?)[.!?]*$/i,
  );
  if (gMatch && gMatch[1]?.trim()) {
    const query = gMatch[1].replace(/^for\s+/i, '').trim();
    const ql = query.toLowerCase();
    const isGoogleProduct =
      Boolean(SITE_MAP[ql]) ||
      Boolean(SITE_MAP[`google ${ql}`]) ||
      (/^google\s+/i.test(normalized) &&
        /\b(analytics|pay|scholar|notebooklm|drive|docs|sheets|slides|calendar|meet|photos|maps|translate|colab|gemini)\b/i.test(
          ql,
        ));
    if (!isGoogleProduct) {
      const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      return {
        action: 'search_google',
        title: `Google: ${query}`,
        description: `Opening Google for "${query}".`,
        target: query,
        url,
        appKey: 'google',
        buttonLabel: 'Open Google',
        shellCommand: `start chrome "${url}"`,
        correctedFrom,
      };
    }
  }

  // Google Maps destination search
  const mapsMatch = original.match(/^(?:open\s+maps?\s+(?:to|for|search)?\s*|directions\s+to\s+)(.+?)[.!?]*$/i);
  if (mapsMatch && mapsMatch[1]?.trim()) {
    const dest = mapsMatch[1].trim();
    const url = `https://www.google.com/maps/search/${encodeURIComponent(dest)}`;
    return {
      action: 'open_url',
      title: `Maps: ${dest}`,
      description: `Opening ${dest} in Google Maps.`,
      target: dest,
      url,
      buttonLabel: 'Open Maps',
      shellCommand: `start chrome "${url}"`,
      correctedFrom,
    };
  }

  // Chrome + target
  const chromeMatch = normalized.match(
    /^open\s+chrome\s+(?:and\s+)?(?:go\s+to|open|search|type)?\s*(.+)$/i,
  );
  if (chromeMatch && chromeMatch[1]?.trim()) {
    const rest = chromeMatch[1].trim();
    const matchedSite = buildOpenAction(rest, correctedFrom);
    if (matchedSite) return matchedSite;

    const looksLikeDomain = /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(rest);
    const url = looksLikeDomain
      ? `https://${rest.replace(/^https?:\/\//i, '')}`
      : `https://www.google.com/search?q=${encodeURIComponent(rest)}`;
    return {
      action: looksLikeDomain ? 'open_url' : 'search_google',
      title: looksLikeDomain ? rest : `Search: ${rest}`,
      description: `Opens ${url} directly.`,
      target: rest,
      url,
      buttonLabel: looksLikeDomain ? 'Open site' : 'Open search',
      shellCommand: `start chrome "${url}"`,
      correctedFrom,
    };
  }

  // Direct URL or domain
  const openDomain = normalized.match(
    /^(?:open|go to|launch)?\s*(https?:\/\/\S+|[a-z0-9.-]+\.[a-z]{2,}(?:\/\S*)?)$/i,
  );
  if (openDomain && openDomain[1]) {
    const rawUrl = openDomain[1];
    const url = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
    return {
      action: 'open_url',
      title: rawUrl,
      description: `Opens ${url} directly.`,
      target: url,
      url,
      buttonLabel: 'Open link',
      shellCommand: `start chrome "${url}"`,
      correctedFrom,
    };
  }

  // In-app direct command: "open <app> [and] [search|find|learn|play|type|watch] <exact query>"
  const deepAction = original.match(
    /^(?:open|launch|go\s+to)\s+(.+?)\s+(?:and\s+)?(?:search|find|learn|look\s+up|play|watch|type|for)\s+(?:for\s+)?(.+?)[.!?]*$/i,
  );
  if (deepAction && deepAction[1] && deepAction[2]) {
    const appKey = normalizeTypos(deepAction[1].trim()).normalized.toLowerCase();
    const query = deepAction[2].trim();
    const searchBuilder = APP_SEARCH_URLS[appKey];
    const siteInfo = SITE_MAP[appKey];
    if (searchBuilder && siteInfo) {
      const url = searchBuilder(query);
      return {
        action: appKey === 'youtube' ? 'search_youtube' : 'open_url',
        title: `${siteInfo.name}: ${query}`,
        description: `Opening ${siteInfo.name} for "${query}".`,
        target: query,
        url,
        appKey: resolveConnectedAppKey(appKey),
        buttonLabel: `Open ${siteInfo.name}`,
        shellCommand: `start chrome "${url}"`,
        correctedFrom,
      };
    }
  }

  // Match "open <app>", "<app> open", "launch <app>", "<app> launch", or bare "<app>"!
  const openPrefix = lower.match(
    /^(?:open|launch|start|please\s+open|can\s+you\s+open|go\s+to)\s+(?:the\s+)?(.+?)(?:\s+app|\s+website|\s+site|\s+please)?$/i,
  );
  if (openPrefix && openPrefix[1]) {
    const targetPhrase = openPrefix[1].trim();
    const matched =
      buildOpenAction(targetPhrase, correctedFrom) ||
      (targetPhrase.startsWith('google ')
        ? buildOpenAction(targetPhrase.slice(7).trim(), correctedFrom)
        : null);
    if (matched) return matched;

    // "<app> <exact topic>" direct action (e.g. "open youtube anime reels", "open coursera python")
    for (const key of sortedSearchKeysTop) {
      if (targetPhrase.startsWith(`${key} `)) {
        const restQuery = targetPhrase.slice(key.length).trim();
        const siteInfo = SITE_MAP[key];
        if (restQuery && siteInfo) {
          const url = APP_SEARCH_URLS[key](restQuery);
          return {
            action: key === 'youtube' ? 'search_youtube' : 'open_url',
            title: `${siteInfo.name}: ${restQuery}`,
            description: `Opening ${siteInfo.name} for "${restQuery}".`,
            target: restQuery,
            url,
            appKey: resolveConnectedAppKey(key),
            buttonLabel: `Open ${siteInfo.name}`,
            shellCommand: `start chrome "${url}"`,
            correctedFrom,
          };
        }
      }
    }

    // Avoid matching prose like "open source" or "open question"
    const skipWords =
      /^(?:file|folder|ended|source|question|mind|eyes|door|up|account|ai|chat|new\s+chat)$/i;
    if (
      targetPhrase.length >= 2 &&
      targetPhrase.split(/\s+/).length <= 3 &&
      !skipWords.test(targetPhrase) &&
      !/^file\s+|^folder\s+/i.test(targetPhrase)
    ) {
      const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(targetPhrase)}`;
      return {
        action: 'open_url',
        title: targetPhrase,
        description: `Opening ${targetPhrase} on Google.`,
        target: targetPhrase,
        url: searchUrl,
        buttonLabel: `Open ${targetPhrase}`,
        shellCommand: `start chrome "${searchUrl}"`,
        correctedFrom,
      };
    }
  }

  const openSuffix = lower.match(
    /^(?:please\s+)?(.+?)\s+(?:open|launch|start)(?:\s+app|\s+website|\s+please)?$/i,
  );
  if (openSuffix && openSuffix[1]) {
    const matched = buildOpenAction(openSuffix[1], correctedFrom);
    if (matched) return matched;
  }

  // Bare "<app> <exact query>" without needing "open" or "search"
  // e.g. "youtube anime reels", "github react hooks", "spotify lofi beats", "amazon earbuds"
  const isLikelyQuestion =
    /\?$/.test(original) ||
    /\b(what|who|why|how|when|where|which|explain|define|compare|difference|versus|vs|meaning|history|owned\s+by|founded|founder|ceo|worth|revenue|alternative|alternatives)\b/i.test(
      normalized,
    );
  if (!isLikelyQuestion) {
    const leadingSearchKeys = sortedSearchKeysTop.filter(
      (k) => k !== 'x' && k !== 'google' && k !== 'maps',
    );
    for (const key of leadingSearchKeys) {
      if (lower.startsWith(`${key} `)) {
        const restQuery = original.slice(key.length).trim().replace(/^(?:search|find|play|watch|for)\s+/i, '').trim();
        const siteInfo = SITE_MAP[key];
        const firstWord = restQuery.split(/\s+/)[0]?.toLowerCase() || '';
        const looksLikeProse = /^(is|are|was|were|has|have|had|can|could|should|will|would|does|did|and|or|to|for|app|website|site|login|sign|account|create|compose|send|post|draft|upload|publish)$/i.test(
          firstWord,
        );
        if (restQuery && !looksLikeProse && siteInfo) {
          const url = APP_SEARCH_URLS[key](restQuery);
          return {
            action: key === 'youtube' ? 'search_youtube' : 'open_url',
            title: `${siteInfo.name}: ${restQuery}`,
            description: `Click to open ${siteInfo.name} for "${restQuery}".`,
            target: restQuery,
            url,
            appKey: resolveConnectedAppKey(key),
            buttonLabel: `Open ${siteInfo.name}`,
            shellCommand: `start chrome "${url}"`,
            correctedFrom,
          };
        }
      }
    }

    // Trailing bare platform name without "in/on", e.g. "anime reels youtube", "lofi beats spotify"
    const trailingKeys = [
      'youtube',
      'spotify',
      'github',
      'amazon',
      'flipkart',
      'reddit',
      'instagram',
      'wikipedia',
      'stackoverflow',
      'canva',
      'linkedin',
    ];
    for (const key of trailingKeys) {
      const suffix = ` ${key}`;
      if (lower.endsWith(suffix)) {
        const rawPrefix = original.slice(0, original.length - suffix.length).trim();
        const words = rawPrefix.split(/\s+/);
        const looksLikeWrite =
          /\b(compose|send|draft|post|upload|publish|create\s+(?:an?\s+)?(?:account|post|repo|email|mail|sheet|doc|question))\b/i.test(
            rawPrefix,
          );
        if (rawPrefix.length >= 2 && words.length <= 6 && !looksLikeWrite && SITE_MAP[key]) {
          const siteInfo = SITE_MAP[key];
          const url = APP_SEARCH_URLS[key](rawPrefix);
          return {
            action: key === 'youtube' ? 'search_youtube' : 'open_url',
            title: `${siteInfo.name}: ${rawPrefix}`,
            description: `Click to open ${siteInfo.name} for "${rawPrefix}".`,
            target: rawPrefix,
            url,
            appKey: resolveConnectedAppKey(key),
            buttonLabel: `Open ${siteInfo.name}`,
            shellCommand: `start chrome "${url}"`,
            correctedFrom,
          };
        }
      }
    }
  }

  // Bare known site/app name (e.g. "facebook", "youtube", "whatsapp")
  const bareMatch = buildOpenAction(lower, correctedFrom);
  if (bareMatch) return bareMatch;

  // Open file path
  const fileMatch = normalized.match(/^(?:open\s+file|open\s+folder)\s+(.+)$/i);
  if (fileMatch && fileMatch[1]?.trim()) {
    const targetPath = sanitizeQuote(fileMatch[1]);
    return {
      action: 'open_file',
      title: `Open ${targetPath}`,
      description: 'Copy this Windows Explorer command to open the path directly.',
      target: targetPath,
      shellCommand: `explorer "${targetPath}"`,
      correctedFrom,
    };
  }

  // Screenshot helper
  if (/^(?:take\s+(?:a\s+)?screenshot|screenshot)$/i.test(lower)) {
    return {
      action: 'take_screenshot',
      title: 'Take screenshot',
      description: 'Press Win + Shift + S on Windows, or Side + Volume Up on mobile.',
      target: 'screenshot',
      shellCommand: 'ms-screenclip:',
      correctedFrom,
    };
  }

  // Power commands (require confirmation!)
  if (/\b(shutdown|shut\s+down|power\s+off)\b/i.test(lower)) {
    return {
      action: 'system_power',
      title: 'Shutdown Windows PC',
      description: 'Sensitive action — confirm before running.',
      target: 'shutdown',
      shellCommand: 'shutdown /s /t 30',
      confirmFirst: true,
      correctedFrom,
    };
  }
  if (
    /\b(restart|reboot)\b/i.test(lower) &&
    /\b(pc|computer|windows|system|laptop)\b/i.test(lower)
  ) {
    return {
      action: 'system_power',
      title: 'Restart Windows PC',
      description: 'Sensitive action — confirm before running.',
      target: 'restart',
      shellCommand: 'shutdown /r /t 30',
      confirmFirst: true,
      correctedFrom,
    };
  }

  return null;
}

export function extractNameFromMessage(raw: string): string | null {
  const trimmed = raw.trim();
  const match = trimmed.match(
    /^(?:my\s+name\s+is|call\s+me|set\s+my\s+name\s+(?:to|as)|change\s+my\s+name\s+(?:to|as)|i'?m\s+called)\s+([a-zA-Z][a-zA-Z\s'-]{0,28})[.!?]*$/i,
  );
  if (!match?.[1]) return null;
  const name = match[1].trim().replace(/\s+/g, ' ');
  return name.length >= 2 && name.length <= 28 ? name : null;
}

const ALLOWED_SCHEME_RE =
  /^(?:https?:\/\/|mailto:|tel:|sms:|uv:\/\/|whatsapp:\/\/|youtube:\/\/|instagram:\/\/|spotify:|tg:\/\/|slack:\/\/|discord:\/\/|vscode:\/\/|ms-powerpoint:|ms-word:|ms-excel:|notion:\/\/|linkedin:\/\/|twitter:\/\/|fb:\/\/|snapchat:\/\/|zoommtg:\/\/|msteams:\/\/|geo:)/i;

/**
 * Triggers a URL or approved native app/protocol handler immediately inside a user gesture
 * via a temporary anchor click (iframe-safe).
 */
export function launchUrlImmediately(url: string): boolean {
  if (typeof document === 'undefined' || !ALLOWED_SCHEME_RE.test(url)) {
    return false;
  }
  try {
    const link = document.createElement('a');
    link.href = url;
    if (/^https?:\/\//i.test(url)) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  } catch {
    return false;
  }
}

export interface LocalBridgeOptions {
  companionUrl?: string;
  pairingToken?: string;
  timeoutMs?: number;
}

export async function tryLocalPcBridge(
  command: CommandAction,
  options: LocalBridgeOptions = {},
): Promise<{
  ok: boolean;
  message: string;
}> {
  const baseUrl = (options.companionUrl || 'http://127.0.0.1:47821').trim().replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? 420;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const headers: Record<string, string> = {'Content-Type': 'application/json'};
  if (options.pairingToken?.trim()) {
    headers.Authorization = `Bearer ${options.pairingToken.trim()}`;
  }
  try {
    const res = await fetch(`${baseUrl}/execute`, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        action: command.action,
        target: command.target,
        url: command.url,
        command: command.shellCommand,
      }),
    });
    clearTimeout(timer);
    const data = (await res.json().catch(() => ({}))) as {message?: string; error?: string};
    if (!res.ok) return {ok: false, message: data.error || 'Could not run command.'};
    return {ok: true, message: data.message || `Launched ${command.title}`};
  } catch {
    clearTimeout(timer);
    return {ok: false, message: 'BRIDGE_OFFLINE'};
  }
}

export const CONNECTED_APPS: ConnectedAppConfig[] = [
  {
    key: 'google',
    name: 'Google Account',
    url: 'https://www.google.com',
    loginUrl: 'https://accounts.google.com',
  },
  {
    key: 'meta',
    name: 'Meta AI',
    url: 'https://www.meta.ai',
    loginUrl: 'https://www.meta.ai',
  },
  {
    key: 'youtube',
    name: 'YouTube',
    url: 'https://www.youtube.com',
    loginUrl: 'https://accounts.google.com/ServiceLogin?service=youtube',
  },
  {
    key: 'gmail',
    name: 'Gmail',
    url: 'https://mail.google.com',
    loginUrl: 'https://mail.google.com',
  },
  {
    key: 'facebook',
    name: 'Facebook',
    url: 'https://www.facebook.com',
    loginUrl: 'https://www.facebook.com/login',
  },
  {
    key: 'instagram',
    name: 'Instagram',
    url: 'https://www.instagram.com',
    loginUrl: 'https://www.instagram.com/accounts/login/',
  },
  {
    key: 'whatsapp',
    name: 'WhatsApp',
    url: 'https://web.whatsapp.com',
    loginUrl: 'https://web.whatsapp.com',
  },
  {
    key: 'chatgpt',
    name: 'ChatGPT',
    url: 'https://chatgpt.com',
    loginUrl: 'https://chatgpt.com/auth/login',
  },
  {
    key: 'github',
    name: 'GitHub',
    url: 'https://github.com',
    loginUrl: 'https://github.com/login',
  },
  {
    key: 'canva',
    name: 'Canva',
    url: 'https://www.canva.com',
    loginUrl: 'https://www.canva.com/login',
  },
  {
    key: 'notion',
    name: 'Notion',
    url: 'https://www.notion.so',
    loginUrl: 'https://www.notion.so/login',
  },
  {
    key: 'linkedin',
    name: 'LinkedIn',
    url: 'https://www.linkedin.com',
    loginUrl: 'https://www.linkedin.com/login',
  },
];

export const VOICE_LANGUAGES: VoiceLanguageOption[] = [
  {code: 'en-IN', label: 'English (India)', shortLabel: 'EN'},
  {code: 'en-US', label: 'English (US)', shortLabel: 'EN-US'},
  {code: 'te-IN', label: 'తెలుగు (Telugu)', shortLabel: 'TE'},
  {code: 'hi-IN', label: 'हिन्दी (Hindi)', shortLabel: 'HI'},
  {code: 'ta-IN', label: 'தமிழ் (Tamil)', shortLabel: 'TA'},
  {code: 'kn-IN', label: 'ಕನ್ನಡ (Kannada)', shortLabel: 'KN'},
  {code: 'ml-IN', label: 'മലയാളം (Malayalam)', shortLabel: 'ML'},
  {code: 'bn-IN', label: 'বাংলা (Bengali)', shortLabel: 'BN'},
  {code: 'mr-IN', label: 'मराठी (Marathi)', shortLabel: 'MR'},
  {code: 'gu-IN', label: 'ગુજરાતી (Gujarati)', shortLabel: 'GU'},
  {code: 'pa-IN', label: 'ਪੰਜਾਬੀ (Punjabi)', shortLabel: 'PA'},
  {code: 'ur-PK', label: 'اردو (Urdu)', shortLabel: 'UR'},
  {code: 'es-ES', label: 'Español (Spanish)', shortLabel: 'ES'},
  {code: 'fr-FR', label: 'Français (French)', shortLabel: 'FR'},
  {code: 'de-DE', label: 'Deutsch (German)', shortLabel: 'DE'},
  {code: 'ar-SA', label: 'العربية (Arabic)', shortLabel: 'AR'},
  {code: 'zh-CN', label: '中文 (Chinese)', shortLabel: 'ZH'},
  {code: 'ja-JP', label: '日本語 (Japanese)', shortLabel: 'JA'},
  {code: 'ko-KR', label: '한국어 (Korean)', shortLabel: 'KO'},
  {code: 'pt-BR', label: 'Português (Portuguese)', shortLabel: 'PT'},
  {code: 'ru-RU', label: 'Русский (Russian)', shortLabel: 'RU'},
  {code: 'it-IT', label: 'Italiano (Italian)', shortLabel: 'IT'},
  {code: 'id-ID', label: 'Bahasa Indonesia', shortLabel: 'ID'},
  {code: 'tr-TR', label: 'Türkçe (Turkish)', shortLabel: 'TR'},
];

/**
 * Validates and normalizes an Indian mobile number to WhatsApp E.164 digits (`91XXXXXXXXXX`).
 */
export function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  let local = digits;
  if (local.length === 12 && local.startsWith('91')) {
    local = local.slice(2);
  } else if (local.length === 11 && local.startsWith('0')) {
    local = local.slice(1);
  }
  if (/^[6-9]\d{9}$/.test(local)) {
    return `91${local}`;
  }
  return null;
}

export interface ParsedAppTask {
  appKey: string;
  appName: string;
  appUrl: string;
  loginUrl: string;
  task: string;
}

/**
 * Detects multi-step commands like:
 * - "open meta in that create 2+2 question answer"
 * - "open meta ai and solve 2+2"
 * - "open chatgpt and write a poem"
 * - "open gmail and compose email to Rahul"
 */
export function parseAppTaskIntent(raw: string): ParsedAppTask | null {
  const original = raw.trim();
  if (!original) return null;
  const {normalized} = normalizeTypos(original);

  // Never intercept public search/play/watch/open commands behind a sign-in wall
  if (
    /\b(search|find|watch|play|reels?|shorts?|videos?|songs?|music|news|weather|maps?|directions|docs?|tutorial)\b/i.test(
      normalized,
    ) &&
    !/\b(post|upload|publish|compose\s+email|send\s+email|create\s+(?:a\s+)?(?:post|repo|sheet|doc|question))\b/i.test(
      normalized,
    )
  ) {
    return null;
  }

  const match = normalized.match(
    /^(?:(?:open|launch|go\s+to)\s+)?([a-z0-9\s]+?)\s+(?:in\s+that|and\s+in\s+that|and\s+inside|inside\s+it|(?:and\s+)?(?:create|make|write|compose|post|draft|send|upload|publish))\s+(.+)$/i,
  );
  if (!match?.[1] || !match[2]) return null;

  const appRaw = match[1].trim().toLowerCase().replace(/\s+app$/, '');
  const taskBody = match[2].trim();
  if (!taskBody) return null;

  // Preserve verbs like "create", "compose", "write" when matched directly or via "and <verb>"
  const verbMatch = normalized.match(
    /^(?:(?:open|launch|go\s+to)\s+)?[a-z0-9\s]+?\s+(?:and\s+)?(create|make|write|compose|post|draft|send|upload|publish)\s+(.+)$/i,
  );
  const fullTask = verbMatch ? `${verbMatch[1]} ${verbMatch[2]}`.trim() : taskBody;

  const connectedMatch = CONNECTED_APPS.find(
    (app) => app.key === appRaw || app.name.toLowerCase() === appRaw,
  );
  if (connectedMatch) {
    return {
      appKey: connectedMatch.key,
      appName: connectedMatch.name,
      appUrl: connectedMatch.url,
      loginUrl: connectedMatch.loginUrl,
      task: fullTask,
    };
  }

  // Only ask sign-in for apps that genuinely require account login for write actions
  const authSite = SITE_MAP[appRaw];
  if (authSite && /^(gmail|facebook|instagram|linkedin|github|notion|docs|sheets|slides|drive|whatsapp|meta)$/i.test(appRaw)) {
    return {
      appKey: appRaw,
      appName: authSite.name,
      appUrl: authSite.url,
      loginUrl: authSite.url,
      task: fullTask,
    };
  }
  return null;
}

/**
 * Detects direct messaging intents like:
 * - "send message to 9876543210 on whatsapp hello"
 * - "send whatsapp to Rahul saying I'll be late"
 * - "whatsapp 9876543210 hi there"
 * - "sms 9876543210 running late"
 * - "text Rahul call me back"
 * - "send email to friend@example.com saying hi"
 *
 * Always stages with confirmFirst: true & safetyLevel: 'external' so nothing auto-sends.
 */
export function parseMessageIntent(raw: string): CommandAction | null {
  const original = raw.trim();
  if (!original || /\?$/.test(original)) return null;

  let platform: 'whatsapp' | 'sms' | 'email' | null = null;
  let recipient = '';
  let body = '';

  const patterns: Array<{
    platform: 'whatsapp' | 'sms' | 'email';
    re: RegExp;
    recIdx: number;
    bodyIdx: number;
  }> = [
    {
      platform: 'whatsapp',
      re: /^(?:send\s+(?:a\s+)?(?:whatsapp|wp|msg|message)\s+to|message|whatsapp)\s+([+\d][+\d\s-]{6,16}|[a-zA-Z][a-zA-Z\s]{1,28}?)\s+(?:on\s+whatsapp\s+)?(?:saying|text|message|:|-)\s+(.+)$/i,
      recIdx: 1,
      bodyIdx: 2,
    },
    {
      platform: 'whatsapp',
      re: /^(?:send\s+(?:a\s+)?message\s+to)\s+([+\d][+\d\s-]{6,16}|[a-zA-Z][a-zA-Z\s]{1,28}?)\s+on\s+whatsapp\s+(?:saying\s+)?(.+)$/i,
      recIdx: 1,
      bodyIdx: 2,
    },
    {
      platform: 'whatsapp',
      re: /^(?:whatsapp|wp)\s+(\+?[0-9][0-9\s-]{6,16})\s+(.+)$/i,
      recIdx: 1,
      bodyIdx: 2,
    },
    {
      platform: 'sms',
      re: /^(?:send\s+(?:an?\s+)?sms\s+to|sms|text)\s+(\+?[0-9][0-9\s-]{6,16}|[a-zA-Z][a-zA-Z\s]{1,28}?)\s+(?:saying|text|:|-)?\s*(.+)$/i,
      recIdx: 1,
      bodyIdx: 2,
    },
    {
      platform: 'email',
      re: /^(?:send\s+(?:an?\s+)?(?:email|mail)\s+to|email|mail)\s+([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\s+(?:saying|body|message|:|-)\s+(.+)$/i,
      recIdx: 1,
      bodyIdx: 2,
    },
  ];

  for (const p of patterns) {
    const m = original.match(p.re);
    if (m?.[p.recIdx] && m?.[p.bodyIdx]) {
      platform = p.platform;
      recipient = m[p.recIdx].trim();
      body = m[p.bodyIdx].trim();
      break;
    }
  }

  if (!platform || !recipient || !body) return null;

  const encodedBody = encodeURIComponent(body);
  const indianPhone = normalizeIndianPhone(recipient);
  const rawDigits = recipient.replace(/[^\d+]/g, '');
  const isPhone = Boolean(indianPhone) || /^\+?[0-9]{7,15}$/.test(rawDigits);
  const waDigits = indianPhone || rawDigits.replace(/^\+/, '');
  const telDigits = indianPhone ? `+${indianPhone}` : rawDigits;

  let url = '';
  let nativeUrl = '';
  let appLabel = 'WhatsApp';
  let description = '';

  if (platform === 'whatsapp') {
    appLabel = 'WhatsApp';
    if (isPhone) {
      url = `https://wa.me/${waDigits}?text=${encodedBody}`;
      nativeUrl = `whatsapp://send?phone=${waDigits}&text=${encodedBody}`;
      description = `Review and approve before opening WhatsApp to message ${recipient}.`;
    } else {
      url = `https://web.whatsapp.com`;
      nativeUrl = `whatsapp://send?text=${encodedBody}`;
      description = `Web apps can't read private contacts — approve to copy the draft and open WhatsApp to pick "${recipient}".`;
    }
  } else if (platform === 'sms') {
    appLabel = 'SMS';
    if (isPhone) {
      url = `sms:${telDigits}?body=${encodedBody}`;
      nativeUrl = `sms:${telDigits}?body=${encodedBody}`;
      description = `Review and approve before opening your SMS app to message ${recipient}.`;
    } else {
      url = `sms:?body=${encodedBody}`;
      nativeUrl = `sms:?body=${encodedBody}`;
      description = `Approve to open your SMS app with the draft ready for "${recipient}".`;
    }
  } else {
    appLabel = 'Email';
    url = `mailto:${recipient}?body=${encodedBody}`;
    nativeUrl = url;
    description = `Review and approve before opening your Mail app to email ${recipient}.`;
  }

  return {
    action: 'send_message',
    title: `Send ${appLabel} to ${recipient}`,
    description,
    target: recipient,
    url,
    nativeUrl,
    appKey: platform === 'whatsapp' ? 'whatsapp' : platform === 'email' ? 'gmail' : undefined,
    buttonLabel: `Open ${appLabel} to Send`,
    confirmFirst: true,
    safetyLevel: 'external',
    safetyReason: `External message to ${recipient} requires your confirmation.`,
    payload: {
      platform,
      recipient,
      body,
      isPhone,
    },
  };
}

