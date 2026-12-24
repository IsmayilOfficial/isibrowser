import type {
  BackupPayload,
  BookmarkItem,
  BrowserSettings,
  BrowserTab,
  HistoryItem,
  MatildaMemoryItem,
  ReaderFontSize,
  ReaderMeasure,
  ReaderTheme,
  SearchEngineDefinition,
  SearchEngineId,
} from '../types/browser';

export const INTERNAL_NEWTAB_URL = 'isi://newtab';
export const INTERNAL_SETTINGS_URL = 'isi://settings';

export const SEARCH_ENGINES: SearchEngineDefinition[] = [
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    domain: 'duckduckgo.com',
    description: 'Privacy-focused web search without personalized tracking.',
    urlTemplate: 'https://duckduckgo.com/?q=%s',
  },
  {
    id: 'google',
    name: 'Google',
    domain: 'google.com',
    description: 'Comprehensive global web, image, and knowledge graph search.',
    urlTemplate: 'https://www.google.com/search?q=%s',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    domain: 'youtube.com',
    description: 'Search directly for videos, channels, and tutorials.',
    urlTemplate: 'https://www.youtube.com/results?search_query=%s',
  },
  {
    id: 'wikipedia',
    name: 'Wikipedia',
    domain: 'en.wikipedia.org',
    description: 'Open encyclopedia articles and reference summaries.',
    urlTemplate: 'https://en.wikipedia.org/w/index.php?search=%s',
  },
  {
    id: 'bing',
    name: 'Bing',
    domain: 'bing.com',
    description: 'Microsoft web search with visual and news results.',
    urlTemplate: 'https://www.bing.com/search?q=%s',
  },
  {
    id: 'ecosia',
    name: 'Ecosia',
    domain: 'ecosia.org',
    description: 'Eco-friendly search engine funding reforestation.',
    urlTemplate: 'https://www.ecosia.org/search?q=%s',
  },
];

export const DEFAULT_SETTINGS: BrowserSettings = {
  search: {
    defaultEngine: 'duckduckgo',
    customEngineName: 'Custom Search',
    customEngineUrl: 'https://duckduckgo.com/?q=%s',
    openSearchInNewTab: false,
    showSearchSuggestions: true,
  },
  matilda: {
    ttsEnabled: true,
    autoSpeakReplies: false,
    voiceURI: '',
    rate: 1.0,
    pitch: 1.05,
    volume: 0.9,
    sttEnabled: true,
    recognitionLang: 'auto',
    autoSubmitVoice: false,
    responseStyle: 'concise',
    confirmSensitiveActions: true,
  },
  preferences: {
    startupBehavior: 'newtab',
    startupUrl: 'https://en.wikipedia.org',
    showHomeButton: true,
    homeUrl: INTERNAL_NEWTAB_URL,
    openLinksInNewTab: false,
    showQuickLinksOnNewTab: true,
    tabDensity: 'standard',
    themeAccent: 'royal',
    saveHistory: true,
    blockTrackers: true,
    readerFontSize: 'md',
    readerMeasure: 'normal',
    readerTheme: 'violet',
  },
};

export function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

export function isValidCustomSearchTemplate(template: string): boolean {
  const trimmed = String(template || '').trim();
  if (!trimmed.includes('%s')) return false;
  try {
    const testUrl = new URL(trimmed.replace('%s', 'test'));
    return testUrl.protocol === 'http:' || testUrl.protocol === 'https:';
  } catch {
    return false;
  }
}

export function mergeSettings(raw: Partial<BrowserSettings> | null | undefined): BrowserSettings {
  if (!raw || typeof raw !== 'object') {
    return structuredClone(DEFAULT_SETTINGS);
  }
  const search = raw.search ?? ({} as Partial<BrowserSettings['search']>);
  const matilda = raw.matilda ?? ({} as Partial<BrowserSettings['matilda']>);
  const preferences = raw.preferences ?? ({} as Partial<BrowserSettings['preferences']>);

  const validEngines: SearchEngineId[] = [
    'duckduckgo',
    'google',
    'youtube',
    'wikipedia',
    'bing',
    'ecosia',
    'custom',
  ];

  const defaultEngine = validEngines.includes(search.defaultEngine as SearchEngineId)
    ? (search.defaultEngine as SearchEngineId)
    : DEFAULT_SETTINGS.search.defaultEngine;

  const customUrl = isValidCustomSearchTemplate(search.customEngineUrl || '')
    ? String(search.customEngineUrl).trim()
    : DEFAULT_SETTINGS.search.customEngineUrl;

  return {
    search: {
      defaultEngine,
      customEngineName:
        typeof search.customEngineName === 'string' && search.customEngineName.trim()
          ? search.customEngineName.trim().slice(0, 40)
          : DEFAULT_SETTINGS.search.customEngineName,
      customEngineUrl: customUrl,
      openSearchInNewTab:
        typeof search.openSearchInNewTab === 'boolean'
          ? search.openSearchInNewTab
          : DEFAULT_SETTINGS.search.openSearchInNewTab,
      showSearchSuggestions:
        typeof search.showSearchSuggestions === 'boolean'
          ? search.showSearchSuggestions
          : DEFAULT_SETTINGS.search.showSearchSuggestions,
    },
    matilda: {
      ttsEnabled:
        typeof matilda.ttsEnabled === 'boolean'
          ? matilda.ttsEnabled
          : DEFAULT_SETTINGS.matilda.ttsEnabled,
      autoSpeakReplies:
        typeof matilda.autoSpeakReplies === 'boolean'
          ? matilda.autoSpeakReplies
          : DEFAULT_SETTINGS.matilda.autoSpeakReplies,
      voiceURI: typeof matilda.voiceURI === 'string' ? matilda.voiceURI : '',
      rate: Number(clampNumber(Number(matilda.rate), 0.6, 1.8, DEFAULT_SETTINGS.matilda.rate).toFixed(2)),
      pitch: Number(clampNumber(Number(matilda.pitch), 0.7, 1.5, DEFAULT_SETTINGS.matilda.pitch).toFixed(2)),
      volume: Number(clampNumber(Number(matilda.volume), 0, 1, DEFAULT_SETTINGS.matilda.volume).toFixed(2)),
      sttEnabled:
        typeof matilda.sttEnabled === 'boolean'
          ? matilda.sttEnabled
          : DEFAULT_SETTINGS.matilda.sttEnabled,
      recognitionLang:
        typeof matilda.recognitionLang === 'string' && matilda.recognitionLang.trim()
          ? matilda.recognitionLang.trim()
          : DEFAULT_SETTINGS.matilda.recognitionLang,
      autoSubmitVoice:
        typeof matilda.autoSubmitVoice === 'boolean'
          ? matilda.autoSubmitVoice
          : DEFAULT_SETTINGS.matilda.autoSubmitVoice,
      responseStyle:
        matilda.responseStyle === 'concise' ||
        matilda.responseStyle === 'balanced' ||
        matilda.responseStyle === 'detailed'
          ? matilda.responseStyle
          : DEFAULT_SETTINGS.matilda.responseStyle,
      confirmSensitiveActions:
        typeof matilda.confirmSensitiveActions === 'boolean'
          ? matilda.confirmSensitiveActions
          : DEFAULT_SETTINGS.matilda.confirmSensitiveActions,
    },
    preferences: {
      startupBehavior:
        preferences.startupBehavior === 'newtab' ||
        preferences.startupBehavior === 'restore' ||
        preferences.startupBehavior === 'specific'
          ? preferences.startupBehavior
          : DEFAULT_SETTINGS.preferences.startupBehavior,
      startupUrl:
        typeof preferences.startupUrl === 'string' && preferences.startupUrl.trim()
          ? preferences.startupUrl.trim()
          : DEFAULT_SETTINGS.preferences.startupUrl,
      showHomeButton:
        typeof preferences.showHomeButton === 'boolean'
          ? preferences.showHomeButton
          : DEFAULT_SETTINGS.preferences.showHomeButton,
      homeUrl:
        typeof preferences.homeUrl === 'string' && preferences.homeUrl.trim()
          ? preferences.homeUrl.trim()
          : DEFAULT_SETTINGS.preferences.homeUrl,
      openLinksInNewTab:
        typeof preferences.openLinksInNewTab === 'boolean'
          ? preferences.openLinksInNewTab
          : DEFAULT_SETTINGS.preferences.openLinksInNewTab,
      showQuickLinksOnNewTab:
        typeof preferences.showQuickLinksOnNewTab === 'boolean'
          ? preferences.showQuickLinksOnNewTab
          : DEFAULT_SETTINGS.preferences.showQuickLinksOnNewTab,
      tabDensity:
        preferences.tabDensity === 'compact' || preferences.tabDensity === 'standard'
          ? preferences.tabDensity
          : DEFAULT_SETTINGS.preferences.tabDensity,
      themeAccent:
        preferences.themeAccent === 'royal' ||
        preferences.themeAccent === 'plum' ||
        preferences.themeAccent === 'berry'
          ? preferences.themeAccent
          : DEFAULT_SETTINGS.preferences.themeAccent,
      saveHistory:
        typeof preferences.saveHistory === 'boolean'
          ? preferences.saveHistory
          : DEFAULT_SETTINGS.preferences.saveHistory,
      blockTrackers:
        typeof preferences.blockTrackers === 'boolean'
          ? preferences.blockTrackers
          : DEFAULT_SETTINGS.preferences.blockTrackers,
      readerFontSize:
        preferences.readerFontSize === 'sm' ||
        preferences.readerFontSize === 'md' ||
        preferences.readerFontSize === 'lg' ||
        preferences.readerFontSize === 'xl'
          ? (preferences.readerFontSize as ReaderFontSize)
          : DEFAULT_SETTINGS.preferences.readerFontSize,
      readerMeasure:
        preferences.readerMeasure === 'narrow' ||
        preferences.readerMeasure === 'normal' ||
        preferences.readerMeasure === 'wide'
          ? (preferences.readerMeasure as ReaderMeasure)
          : DEFAULT_SETTINGS.preferences.readerMeasure,
      readerTheme:
        preferences.readerTheme === 'violet' ||
        preferences.readerTheme === 'sepia' ||
        preferences.readerTheme === 'light'
          ? (preferences.readerTheme as ReaderTheme)
          : DEFAULT_SETTINGS.preferences.readerTheme,
    },
  };
}

export function buildSearchUrl(
  query: string,
  engine: SearchEngineId,
  customTemplate?: string
): string {
  const encoded = encodeURIComponent(query.trim());
  if (engine === 'custom') {
    const template = isValidCustomSearchTemplate(customTemplate || '')
      ? String(customTemplate).trim()
      : 'https://duckduckgo.com/?q=%s';
    return template.replace('%s', encoded);
  }
  const found = SEARCH_ENGINES.find((item) => item.id === engine);
  const template = found ? found.urlTemplate : 'https://duckduckgo.com/?q=%s';
  return template.replace('%s', encoded);
}

export function resolveAddressInput(
  rawInput: string,
  settings: BrowserSettings = DEFAULT_SETTINGS
): { url: string; isSearch: boolean; query?: string; engine?: SearchEngineId } {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed || trimmed === INTERNAL_NEWTAB_URL || trimmed === 'about:blank') {
    return { url: INTERNAL_NEWTAB_URL, isSearch: false };
  }

  if (trimmed === INTERNAL_SETTINGS_URL || trimmed.toLowerCase() === 'settings') {
    return { url: INTERNAL_SETTINGS_URL, isSearch: false };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return { url: trimmed, isSearch: false };
  }

  // Block dangerous schemes like javascript:, data:, file:, vbscript:
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    const engine = settings.search.defaultEngine;
    return {
      url: buildSearchUrl(trimmed, engine, settings.search.customEngineUrl),
      isSearch: true,
      query: trimmed,
      engine,
    };
  }

  const looksLikeDomain =
    !/\s/.test(trimmed) &&
    (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+([:/?#].*)?$/.test(trimmed) ||
      /^localhost(:\d+)?(\/.*)?$/i.test(trimmed));

  if (looksLikeDomain) {
    const protocol = /^localhost(:\d+)?(\/.*)?$/i.test(trimmed) ? 'http://' : 'https://';
    return { url: `${protocol}${trimmed}`, isSearch: false };
  }

  const engine = settings.search.defaultEngine;
  return {
    url: buildSearchUrl(trimmed, engine, settings.search.customEngineUrl),
    isSearch: true,
    query: trimmed,
    engine,
  };
}

export function isPublicHttpUrl(rawUrl: string): { valid: boolean; normalized?: string; error?: string } {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, error: 'Only http and https URLs are supported.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return { valid: false, error: 'Private or loopback addresses cannot be fetched.' };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, error: 'Invalid URL.' };
  }
}

export function getEngineLabel(settings: BrowserSettings): string {
  if (settings.search.defaultEngine === 'custom') {
    return settings.search.customEngineName || 'Custom Search';
  }
  return (
    SEARCH_ENGINES.find((e) => e.id === settings.search.defaultEngine)?.name || 'DuckDuckGo'
  );
}

export function estimateReadingStats(text: string): {
  wordCount: number;
  readingTimeMinutes: number;
} {
  const cleaned = String(text || '').trim();
  if (!cleaned) {
    return { wordCount: 0, readingTimeMinutes: 0 };
  }
  const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));
  return { wordCount, readingTimeMinutes };
}

export function splitIntoParagraphs(text: string): string[] {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const blocks = raw
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 0);
  if (blocks.length > 1) return blocks;
  return [raw.replace(/\s+/g, ' ').trim()];
}

function isSafeBookmarkOrHistoryUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeMemoryText(raw: unknown): string {
  return String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}

export function createBackupPayload(input: {
  settings: BrowserSettings;
  bookmarks: BookmarkItem[];
  history: HistoryItem[];
  memories?: MatildaMemoryItem[];
}): BackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: mergeSettings(input.settings),
    bookmarks: input.bookmarks.slice(0, 500),
    history: input.history.slice(0, 300),
    memories: Array.isArray(input.memories) ? input.memories.slice(0, 50) : [],
  };
}

export function parseAndValidateBackup(
  rawJson: string
): { ok: true; data: BackupPayload } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'The selected file is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Backup file must contain a JSON object.' };
  }

  const obj = parsed as Record<string, unknown>;
  const hasAnySection =
    'settings' in obj || 'bookmarks' in obj || 'history' in obj || 'memories' in obj;
  if (!hasAnySection) {
    return {
      ok: false,
      error: 'Backup file does not contain settings, bookmarks, history, or memories.',
    };
  }

  const settings = mergeSettings(
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Partial<BrowserSettings>)
      : undefined
  );

  const bookmarks: BookmarkItem[] = [];
  const seenBookmarks = new Set<string>();
  if (Array.isArray(obj.bookmarks)) {
    for (const item of obj.bookmarks) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const url = typeof rec.url === 'string' ? rec.url.trim() : '';
      if (!url || !isSafeBookmarkOrHistoryUrl(url) || seenBookmarks.has(url)) continue;
      seenBookmarks.add(url);
      bookmarks.push({
        url,
        title:
          typeof rec.title === 'string' && rec.title.trim()
            ? rec.title.trim().slice(0, 200)
            : url,
        createdAt:
          typeof rec.createdAt === 'string' && rec.createdAt.trim()
            ? rec.createdAt.trim()
            : new Date().toISOString(),
      });
      if (bookmarks.length >= 500) break;
    }
  }

  const history: HistoryItem[] = [];
  if (Array.isArray(obj.history)) {
    for (const item of obj.history) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const url = typeof rec.url === 'string' ? rec.url.trim() : '';
      if (!url || !isSafeBookmarkOrHistoryUrl(url)) continue;
      history.push({
        url,
        title:
          typeof rec.title === 'string' && rec.title.trim()
            ? rec.title.trim().slice(0, 200)
            : url,
        visitedAt:
          typeof rec.visitedAt === 'string' && rec.visitedAt.trim()
            ? rec.visitedAt.trim()
            : new Date().toISOString(),
      });
      if (history.length >= 300) break;
    }
  }

  const memories: MatildaMemoryItem[] = [];
  const seenMemoryText = new Set<string>();
  if (Array.isArray(obj.memories)) {
    for (const item of obj.memories) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const text = sanitizeMemoryText(rec.text);
      if (!text) continue;
      const norm = text.toLowerCase();
      if (seenMemoryText.has(norm)) continue;
      seenMemoryText.add(norm);
      memories.push({
        id:
          typeof rec.id === 'string' && rec.id.trim()
            ? rec.id.trim().slice(0, 64)
            : `mem-${Date.now()}-${memories.length}`,
        text,
        createdAt:
          typeof rec.createdAt === 'string' && rec.createdAt.trim()
            ? rec.createdAt.trim()
            : new Date().toISOString(),
      });
      if (memories.length >= 50) break;
    }
  }

  return {
    ok: true,
    data: {
      version: 1,
      exportedAt:
        typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      settings,
      bookmarks,
      history,
      memories,
    },
  };
}

export function sortTabsPinnedFirst<T extends { isPinned?: boolean }>(tabs: T[]): T[] {
  const pinned: T[] = [];
  const unpinned: T[] = [];
  for (const tab of tabs) {
    if (tab.isPinned) pinned.push(tab);
    else unpinned.push(tab);
  }
  return [...pinned, ...unpinned];
}

export function slugifyFilename(input: string, fallback = 'isibrowser-export'): string {
  const slug = String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || fallback;
}

export function formatArticleAsMarkdown(tab: Pick<BrowserTab, 'url' | 'title' | 'pageData'>): string {
  const page = tab.pageData;
  const title = (page?.title || tab.title || 'Untitled').trim();
  const paragraphs =
    page?.paragraphs && page.paragraphs.length > 0
      ? page.paragraphs
      : page?.textContent
        ? splitIntoParagraphs(page.textContent)
        : [];
  const stats =
    page?.wordCount && page?.readingTimeMinutes
      ? { wordCount: page.wordCount, readingTimeMinutes: page.readingTimeMinutes }
      : estimateReadingStats(paragraphs.join('\n\n'));

  const lines: string[] = [`# ${title}`, ''];
  lines.push(`- **Source:** ${tab.url}`);
  if (page?.siteName) lines.push(`- **Site:** ${page.siteName}`);
  if (stats.wordCount > 0) {
    lines.push(`- **Reading time:** ${stats.readingTimeMinutes} min (${stats.wordCount.toLocaleString()} words)`);
  }
  lines.push(`- **Exported:** ${new Date().toISOString().slice(0, 10)}`);

  if (page?.description) {
    lines.push('', `> ${page.description}`);
  }

  if (page?.imageUrl && isSafeBookmarkOrHistoryUrl(page.imageUrl)) {
    lines.push('', `![${title}](${page.imageUrl})`);
  }

  if (paragraphs.length > 0) {
    lines.push('', ...paragraphs.flatMap((p) => [p, '']));
  }

  if (page?.links && page.links.length > 0) {
    lines.push('## Links', '');
    for (const item of page.links) {
      if (!isSafeBookmarkOrHistoryUrl(item.url)) continue;
      const safeLabel = item.label.replace(/[[\]]/g, '').trim() || item.url;
      lines.push(`- [${safeLabel}](${item.url})${item.subtitle ? ` — ${item.subtitle}` : ''}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function formatSummaryAsMarkdown(title: string, url: string, text: string): string {
  const safeTitle = (title || 'Matilda Summary').trim();
  const lines: string[] = [
    `# ${safeTitle}`,
    '',
    '- **Assistant:** Matilda (исиBrowser)',
  ];
  if (url && !url.startsWith('isi://')) {
    lines.push(`- **Page:** ${url}`);
  }
  lines.push(`- **Exported:** ${new Date().toISOString().slice(0, 10)}`, '', text.trim(), '');
  return lines.join('\n');
}

export interface QuickPromptChip {
  label: string;
  prompt: string;
}

export function getQuickPromptsForTab(
  tab: Pick<BrowserTab, 'url' | 'title' | 'pageData'> | undefined
): QuickPromptChip[] {
  if (!tab || tab.url === INTERNAL_NEWTAB_URL) {
    return [
      { label: 'Explore Wikipedia', prompt: 'Search Wikipedia for Space exploration' },
      { label: 'Open settings', prompt: 'Open browser settings' },
      { label: 'List open tabs', prompt: 'List all currently open tabs' },
    ];
  }
  if (tab.url === INTERNAL_SETTINGS_URL) {
    return [
      { label: 'Switch to search', prompt: 'Open the search engine settings section' },
      { label: 'Speech settings', prompt: 'Open Matilda speech settings' },
      { label: 'List open tabs', prompt: 'List all currently open tabs' },
    ];
  }
  if (tab.pageData?.sourceType === 'search') {
    return [
      { label: 'Summarize results', prompt: 'Read the current search results and summarize the best links.' },
      { label: 'Open top result', prompt: 'Inspect the page elements and open the first search result.' },
      { label: 'Bookmark search', prompt: 'Bookmark this page.' },
    ];
  }
  return [
    { label: 'Summarize page', prompt: 'Read this page text and give me a clear summary with the key points.' },
    { label: 'Key takeaways', prompt: 'Read this page and list the 3 to 5 main takeaways.' },
    { label: 'Explain simply', prompt: 'Read this page and explain it in simple, friendly terms.' },
    { label: 'Bookmark page', prompt: 'Bookmark this page.' },
  ];
}
