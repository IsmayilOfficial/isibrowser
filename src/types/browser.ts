export type SearchEngineId =
  | 'duckduckgo'
  | 'google'
  | 'youtube'
  | 'wikipedia'
  | 'bing'
  | 'ecosia'
  | 'custom';

export type StartupBehavior = 'newtab' | 'restore' | 'specific';
export type ThemeAccent = 'royal' | 'plum' | 'berry';
export type TabDensity = 'standard' | 'compact';
export type ResponseStyle = 'concise' | 'balanced' | 'detailed';
export type ReaderFontSize = 'sm' | 'md' | 'lg' | 'xl';
export type ReaderMeasure = 'narrow' | 'normal' | 'wide';
export type ReaderTheme = 'violet' | 'sepia' | 'light';

export interface SearchEngineDefinition {
  id: SearchEngineId;
  name: string;
  domain: string;
  description: string;
  urlTemplate: string;
}

export interface SearchSettings {
  defaultEngine: SearchEngineId;
  customEngineName: string;
  customEngineUrl: string;
  openSearchInNewTab: boolean;
  showSearchSuggestions: boolean;
}

export interface MatildaSpeechSettings {
  ttsEnabled: boolean;
  autoSpeakReplies: boolean;
  voiceURI: string;
  rate: number;
  pitch: number;
  volume: number;
  sttEnabled: boolean;
  recognitionLang: string;
  autoSubmitVoice: boolean;
  responseStyle: ResponseStyle;
  confirmSensitiveActions: boolean;
}

export interface BrowserPreferences {
  startupBehavior: StartupBehavior;
  startupUrl: string;
  showHomeButton: boolean;
  homeUrl: string;
  openLinksInNewTab: boolean;
  showQuickLinksOnNewTab: boolean;
  tabDensity: TabDensity;
  themeAccent: ThemeAccent;
  saveHistory: boolean;
  blockTrackers: boolean;
  readerFontSize: ReaderFontSize;
  readerMeasure: ReaderMeasure;
  readerTheme: ReaderTheme;
}

export interface BrowserSettings {
  search: SearchSettings;
  matilda: MatildaSpeechSettings;
  preferences: BrowserPreferences;
}

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  isLoading: boolean;
  historyStack: string[];
  historyIndex: number;
  pageData?: LoadedPageData | null;
  error?: string | null;
  isPinned?: boolean;
}

export interface ClosedTabEntry {
  url: string;
  title: string;
  isPinned?: boolean;
  closedAt: string;
}

export interface MatildaMemoryItem {
  id: string;
  text: string;
  createdAt: string;
}

export interface LoadedPageData {
  url: string;
  title: string;
  description?: string;
  sourceType: 'wikipedia' | 'web' | 'search' | 'youtube-demo' | 'github-demo';
  textContent: string;
  paragraphs?: string[];
  imageUrl?: string;
  siteName?: string;
  wordCount?: number;
  readingTimeMinutes?: number;
  links: Array<{ label: string; url: string; subtitle?: string }>;
  searchQuery?: string;
  searchEngine?: SearchEngineId;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  settings: BrowserSettings;
  bookmarks: BookmarkItem[];
  history: HistoryItem[];
  memories?: MatildaMemoryItem[];
}

export interface BookmarkItem {
  url: string;
  title: string;
  createdAt: string;
}

export interface HistoryItem {
  url: string;
  title: string;
  visitedAt: string;
}

export type MatildaMood = 'idle' | 'thinking' | 'happy';

export interface MatildaChatEntry {
  id: string;
  kind: 'user' | 'assistant' | 'action' | 'error' | 'confirm';
  text: string;
  confirmId?: string;
  confirmDecision?: 'approved' | 'declined' | null;
}

export type SettingsSectionId = 'search' | 'speech' | 'preferences' | 'privacy';
