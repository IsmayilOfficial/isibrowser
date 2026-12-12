import type {
  BrowserSettings,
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
