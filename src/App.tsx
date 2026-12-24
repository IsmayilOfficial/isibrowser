import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Copy,
  Home,
  Menu,
  Pin,
  PinOff,
  Plus,
  RotateCw,
  Settings,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import type {
  BookmarkItem,
  BrowserSettings,
  BrowserTab,
  ClosedTabEntry,
  HistoryItem,
  LoadedPageData,
  MatildaChatEntry,
  MatildaMemoryItem,
  MatildaMood,
  SearchEngineId,
  SettingsSectionId,
} from './types/browser';
import {
  DEFAULT_SETTINGS,
  INTERNAL_NEWTAB_URL,
  INTERNAL_SETTINGS_URL,
  buildSearchUrl,
  createBackupPayload,
  formatArticleAsMarkdown,
  formatSummaryAsMarkdown,
  getEngineLabel,
  getQuickPromptsForTab,
  mergeSettings,
  parseAndValidateBackup,
  resolveAddressInput,
  sanitizeMemoryText,
  slugifyFilename,
  sortTabsPinnedFirst,
} from './utils/browserLogic';
import { BrowserViewport } from './components/BrowserViewport';
import { LibraryDrawer } from './components/LibraryDrawer';
import { MatildaPanel } from './components/MatildaPanel';

const STORAGE_KEYS = {
  settings: 'isibrowser.settings.v1',
  bookmarks: 'isibrowser.bookmarks.v1',
  history: 'isibrowser.history.v1',
  session: 'isibrowser.session.v1',
  memory: 'isibrowser.memory.v1',
};

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const downloadUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(downloadUrl);
}

const MAX_AGENT_STEPS = 12;

function createTabObject(url = INTERNAL_NEWTAB_URL, title = 'New Tab'): BrowserTab {
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    url,
    isLoading: false,
    historyStack: [url],
    historyIndex: 0,
    pageData: null,
    error: null,
  };
}

function loadSettingsFromStorage(): BrowserSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    return mergeSettings(JSON.parse(raw));
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

function loadArrayFromStorage<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function stripTrackingParams(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const trackingKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid'];
    for (const k of trackingKeys) {
      parsed.searchParams.delete(k);
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export default function App() {
  const [settings, setSettings] = useState<BrowserSettings>(() => loadSettingsFromStorage());
  const [settingsSection, setSettingsSection] = useState<SettingsSectionId>('search');
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() =>
    loadArrayFromStorage<BookmarkItem>(STORAGE_KEYS.bookmarks)
  );
  const [history, setHistory] = useState<HistoryItem[]>(() =>
    loadArrayFromStorage<HistoryItem>(STORAGE_KEYS.history)
  );
  const [memories, setMemories] = useState<MatildaMemoryItem[]>(() =>
    loadArrayFromStorage<MatildaMemoryItem>(STORAGE_KEYS.memory)
  );
  const [recentlyClosedTabs, setRecentlyClosedTabs] = useState<ClosedTabEntry[]>([]);

  const [tabs, setTabs] = useState<BrowserTab[]>(() => {
    const initialSettings = loadSettingsFromStorage();
    if (initialSettings.preferences.startupBehavior === 'restore') {
      const savedSession = loadArrayFromStorage<string | { url: string; title?: string; isPinned?: boolean }>(
        STORAGE_KEYS.session
      );
      if (savedSession.length > 0) {
        const restored = savedSession
          .map((entry) => {
            if (typeof entry === 'string') {
              return createTabObject(
                entry,
                entry === INTERNAL_SETTINGS_URL
                  ? 'Settings'
                  : entry === INTERNAL_NEWTAB_URL
                    ? 'New Tab'
                    : entry
              );
            }
            const url = typeof entry?.url === 'string' ? entry.url : INTERNAL_NEWTAB_URL;
            return {
              ...createTabObject(
                url,
                entry?.title ||
                  (url === INTERNAL_SETTINGS_URL
                    ? 'Settings'
                    : url === INTERNAL_NEWTAB_URL
                      ? 'New Tab'
                      : url)
              ),
              isPinned: Boolean(entry?.isPinned),
            };
          });
        return sortTabsPinnedFirst(restored);
      }
    }
    if (initialSettings.preferences.startupBehavior === 'specific') {
      const target = initialSettings.preferences.startupUrl || INTERNAL_NEWTAB_URL;
      return [createTabObject(target, target)];
    }
    return [createTabObject(INTERNAL_NEWTAB_URL, 'New Tab')];
  });

  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0]?.id || '');
  const [addressInput, setAddressInput] = useState<string>('');
  const [libraryOpen, setLibraryOpen] = useState<boolean>(false);
  const [matildaOpen, setMatildaOpen] = useState<boolean>(true);
  const [matildaMood, setMatildaMood] = useState<MatildaMood>('idle');
  const [matildaBusy, setMatildaBusy] = useState<boolean>(false);
  const [matildaStatus, setMatildaStatus] = useState<string>('');
  const [chatEntries, setChatEntries] = useState<MatildaChatEntry[]>([
    {
      id: 'welcome-1',
      kind: 'assistant',
      text: 'Hi! I’m Matilda. Ask me in any language to search, open pages, remember preferences, or manage tabs!',
    },
  ]);

  const addressBarRef = useRef<HTMLInputElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const happyTimeoutRef = useRef<number | null>(null);
  const agentAbortRef = useRef<AbortController | null>(null);
  const geminiConversationRef = useRef<Array<{ role: string; parts: unknown[] }>>([]);
  const confirmResolversRef = useRef<Map<string, (approved: boolean) => void>>(new Map());

  // Always keep latest refs for Matilda's async agent loop
  const tabsRef = useRef(tabs);
  const activeTabIdRef = useRef(activeTabId);
  const settingsRef = useRef(settings);
  const memoriesRef = useRef(memories);
  const recentlyClosedRef = useRef(recentlyClosedTabs);
  tabsRef.current = tabs;
  activeTabIdRef.current = activeTabId;
  settingsRef.current = settings;
  memoriesRef.current = memories;
  recentlyClosedRef.current = recentlyClosedTabs;

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  // Persist settings, bookmarks, history, memories, and open tab URLs
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {}
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarks));
    } catch {}
  }, [bookmarks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
    } catch {}
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.memory, JSON.stringify(memories));
    } catch {}
  }, [memories]);

  useEffect(() => {
    try {
      const session = tabs.map((t) => ({
        url: t.url,
        title: t.title,
        isPinned: Boolean(t.isPinned),
      }));
      localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
    } catch {}
  }, [tabs]);

  // Keep address bar synced when switching tabs
  useEffect(() => {
    if (!activeTab) return;
    if (document.activeElement !== addressBarRef.current) {
      setAddressInput(activeTab.url === INTERNAL_NEWTAB_URL ? '' : activeTab.url);
    }
  }, [activeTab?.id, activeTab?.url]);

  const recordHistoryItem = useCallback((url: string, title: string) => {
    if (
      !settingsRef.current.preferences.saveHistory ||
      !url ||
      url.startsWith('isi://')
    ) {
      return;
    }
    setHistory((prev) => {
      const now = new Date().toISOString();
      if (prev[0]?.url === url) {
        return [{ url, title: title || url, visitedAt: now }, ...prev.slice(1)];
      }
      return [{ url, title: title || url, visitedAt: now }, ...prev].slice(0, 300);
    });
  }, []);

  const fetchTabContent = useCallback(
    async (
      tabId: string,
      targetUrl: string,
      meta?: { isSearch?: boolean; query?: string; engine?: SearchEngineId }
    ) => {
      if (targetUrl === INTERNAL_NEWTAB_URL) {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId
              ? { ...t, url: targetUrl, title: 'New Tab', isLoading: false, pageData: null, error: null }
              : t
          )
        );
        return;
      }

      if (targetUrl === INTERNAL_SETTINGS_URL) {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId
              ? { ...t, url: targetUrl, title: 'Settings', isLoading: false, pageData: null, error: null }
              : t
          )
        );
        return;
      }

      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId ? { ...t, url: targetUrl, isLoading: true, error: null } : t
        )
      );

      try {
        if (meta?.isSearch && meta.query) {
          const eng = meta.engine || settingsRef.current.search.defaultEngine;
          const resp = await fetch(
            `/api/search?q=${encodeURIComponent(meta.query)}&engine=${encodeURIComponent(eng)}`
          );
          const data = (await resp.json()) as {
            results?: Array<{ label: string; url: string; subtitle?: string }>;
          };

          const searchTitle = `${meta.query} — ${eng.toUpperCase()} Search`;
          const results = Array.isArray(data.results) ? data.results : [];
          const pageData: LoadedPageData = {
            url: targetUrl,
            title: searchTitle,
            description: `Results via ${eng}`,
            sourceType: 'search',
            searchQuery: meta.query,
            searchEngine: eng,
            textContent:
              results.length > 0
                ? `Showing ${results.length} results for "${meta.query}".`
                : `Search query "${meta.query}" is ready on ${eng}. Click "Open Original" above to launch the full external search page.`,
            links:
              results.length > 0
                ? results
                : [
                    {
                      label: `Open "${meta.query}" on ${eng}`,
                      url: targetUrl,
                      subtitle: 'Direct search page',
                    },
                  ],
          };

          setTabs((prev) =>
            prev.map((t) =>
              t.id === tabId
                ? { ...t, title: searchTitle, isLoading: false, pageData, error: null }
                : t
            )
          );
          recordHistoryItem(targetUrl, searchTitle);
          return;
        }

        const resp = await fetch(`/api/browse?url=${encodeURIComponent(targetUrl)}`);
        const data = (await resp.json()) as LoadedPageData & { error?: string };

        if (!resp.ok) {
          throw new Error(data.error || `Failed to load (${resp.status})`);
        }

        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId
              ? {
                  ...t,
                  url: data.url || targetUrl,
                  title: data.title || targetUrl,
                  isLoading: false,
                  pageData: data,
                  error: null,
                }
              : t
          )
        );
        recordHistoryItem(data.url || targetUrl, data.title || targetUrl);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load this page.';
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId
              ? {
                  ...t,
                  title: 'Page Load Notice',
                  isLoading: false,
                  pageData: null,
                  error: msg,
                }
              : t
          )
        );
      }
    },
    [recordHistoryItem]
  );

  // Load startup specific/restored non-newtab pages on initial mount
  useEffect(() => {
    for (const t of tabsRef.current) {
      if (t.url !== INTERNAL_NEWTAB_URL && t.url !== INTERNAL_SETTINGS_URL) {
        fetchTabContent(t.id, t.url);
      }
    }
  }, [fetchTabContent]);

  const navigateTab = useCallback(
    (
      rawInput: string,
      options?: { newTab?: boolean; targetTabId?: string; overrideEngine?: SearchEngineId }
    ) => {
      const currentSettings = settingsRef.current;
      const effectiveSettings: BrowserSettings = options?.overrideEngine
        ? {
            ...currentSettings,
            search: { ...currentSettings.search, defaultEngine: options.overrideEngine },
          }
        : currentSettings;

      const resolved = resolveAddressInput(rawInput, effectiveSettings);
      const finalUrl = currentSettings.preferences.blockTrackers
        ? stripTrackingParams(resolved.url)
        : resolved.url;

      const shouldOpenNewTab =
        options?.newTab ??
        (resolved.isSearch && currentSettings.search.openSearchInNewTab && !options?.targetTabId);

      if (shouldOpenNewTab) {
        const newTab = createTabObject(finalUrl, finalUrl);
        setTabs((prev) => [...prev, newTab]);
        setActiveTabId(newTab.id);
        fetchTabContent(newTab.id, finalUrl, resolved);
        return { tabId: newTab.id, url: finalUrl };
      }

      const targetId = options?.targetTabId || activeTabIdRef.current;
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== targetId) return t;
          const nextStack = [...t.historyStack.slice(0, t.historyIndex + 1), finalUrl];
          return {
            ...t,
            url: finalUrl,
            historyStack: nextStack,
            historyIndex: nextStack.length - 1,
          };
        })
      );
      fetchTabContent(targetId, finalUrl, resolved);
      return { tabId: targetId, url: finalUrl };
    },
    [fetchTabContent]
  );

  const openNewTab = useCallback(
    (url = INTERNAL_NEWTAB_URL) => {
      const resolved = resolveAddressInput(url, settingsRef.current);
      const tab = createTabObject(
        resolved.url,
        resolved.url === INTERNAL_SETTINGS_URL
          ? 'Settings'
          : resolved.url === INTERNAL_NEWTAB_URL
            ? 'New Tab'
            : resolved.url
      );
      setTabs((prev) => [...prev, tab]);
      setActiveTabId(tab.id);
      if (resolved.url !== INTERNAL_NEWTAB_URL && resolved.url !== INTERNAL_SETTINGS_URL) {
        fetchTabContent(tab.id, resolved.url, resolved);
      }
      return tab;
    },
    [fetchTabContent]
  );

  const closeTab = useCallback((tabId: string) => {
    setTabs((prev) => {
      const idx = prev.findIndex((t) => t.id === tabId);
      if (idx === -1) return prev;
      const closing = prev[idx];
      if (closing.isPinned) return prev;

      setRecentlyClosedTabs((closed) =>
        [
          {
            url: closing.url,
            title: closing.title,
            isPinned: false,
            closedAt: new Date().toISOString(),
          },
          ...closed,
        ].slice(0, 15)
      );

      const nextTabs = prev.filter((t) => t.id !== tabId);
      if (nextTabs.length === 0) {
        const fresh = createTabObject(INTERNAL_NEWTAB_URL, 'New Tab');
        setActiveTabId(fresh.id);
        return [fresh];
      }
      if (activeTabIdRef.current === tabId) {
        const nextActive = nextTabs[Math.min(idx, nextTabs.length - 1)];
        setActiveTabId(nextActive.id);
      }
      return nextTabs;
    });
  }, []);

  const togglePinTab = useCallback((tabId: string) => {
    setTabs((prev) =>
      sortTabsPinnedFirst(
        prev.map((t) => (t.id === tabId ? { ...t, isPinned: !t.isPinned } : t))
      )
    );
  }, []);

  const duplicateTab = useCallback(
    (tabId: string) => {
      const source = tabsRef.current.find((t) => t.id === tabId);
      if (!source) return null;
      const copy: BrowserTab = {
        ...createTabObject(source.url, source.title),
        pageData: source.pageData ?? null,
        error: source.error ?? null,
        isPinned: false,
      };
      setTabs((prev) => {
        const idx = prev.findIndex((t) => t.id === tabId);
        if (idx === -1) return [...prev, copy];
        const next = [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)];
        return sortTabsPinnedFirst(next);
      });
      setActiveTabId(copy.id);
      if (!copy.pageData && !copy.url.startsWith('isi://')) {
        fetchTabContent(copy.id, copy.url);
      }
      return copy;
    },
    [fetchTabContent]
  );

  const reopenClosedTab = useCallback(() => {
    const lastClosed = recentlyClosedRef.current[0];
    if (!lastClosed) return null;
    setRecentlyClosedTabs((prev) => prev.slice(1));
    const reopened = createTabObject(lastClosed.url, lastClosed.title || lastClosed.url);
    setTabs((prev) => sortTabsPinnedFirst([...prev, reopened]));
    setActiveTabId(reopened.id);
    if (!reopened.url.startsWith('isi://')) {
      fetchTabContent(reopened.id, reopened.url);
    }
    return reopened;
  }, [fetchTabContent]);

  const openSettingsTab = useCallback((section: SettingsSectionId = 'search') => {
    setSettingsSection(section);
    const existing = tabsRef.current.find((t) => t.url === INTERNAL_SETTINGS_URL);
    if (existing) {
      setActiveTabId(existing.id);
      return;
    }
    const newTab = createTabObject(INTERNAL_SETTINGS_URL, 'Settings');
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
  }, []);

  const goBack = useCallback(() => {
    const tab = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    if (!tab || tab.historyIndex <= 0) return false;
    const nextIdx = tab.historyIndex - 1;
    const targetUrl = tab.historyStack[nextIdx];
    setTabs((prev) =>
      prev.map((t) => (t.id === tab.id ? { ...t, historyIndex: nextIdx, url: targetUrl } : t))
    );
    fetchTabContent(tab.id, targetUrl);
    return true;
  }, [fetchTabContent]);

  const goForward = useCallback(() => {
    const tab = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    if (!tab || tab.historyIndex >= tab.historyStack.length - 1) return false;
    const nextIdx = tab.historyIndex + 1;
    const targetUrl = tab.historyStack[nextIdx];
    setTabs((prev) =>
      prev.map((t) => (t.id === tab.id ? { ...t, historyIndex: nextIdx, url: targetUrl } : t))
    );
    fetchTabContent(tab.id, targetUrl);
    return true;
  }, [fetchTabContent]);

  const reloadActiveTab = useCallback(() => {
    const tab = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    if (!tab) return false;
    fetchTabContent(tab.id, tab.url);
    return true;
  }, [fetchTabContent]);

  const toggleBookmark = useCallback(() => {
    const tab = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    if (!tab || tab.url.startsWith('isi://')) return { ok: false, error: 'Cannot bookmark internal page.' };
    const exists = bookmarks.some((b) => b.url === tab.url);
    if (exists) {
      setBookmarks((prev) => prev.filter((b) => b.url !== tab.url));
      return { ok: true, bookmarked: false, url: tab.url };
    }
    setBookmarks((prev) => [
      { url: tab.url, title: tab.title || tab.url, createdAt: new Date().toISOString() },
      ...prev,
    ]);
    return { ok: true, bookmarked: true, url: tab.url };
  }, [bookmarks]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        addressBarRef.current?.focus();
        addressBarRef.current?.select();
      } else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        reopenClosedTab();
      } else if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        openNewTab();
        setTimeout(() => addressBarRef.current?.focus(), 20);
      } else if (e.altKey && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        if (activeTabIdRef.current) closeTab(activeTabIdRef.current);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openNewTab, closeTab, reopenClosedTab]);

  // Speech synthesis helper respecting user settings
  const speakText = useCallback((text: string) => {
    const speechCfg = settingsRef.current.matilda;
    if (!speechCfg.ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const chosen = voices.find((v) => v.voiceURI === speechCfg.voiceURI);
    if (chosen) utterance.voice = chosen;
    utterance.rate = speechCfg.rate;
    utterance.pitch = speechCfg.pitch;
    utterance.volume = speechCfg.volume;
    window.speechSynthesis.speak(utterance);
  }, []);

  const setMoodWithReset = useCallback((nextMood: MatildaMood) => {
    if (happyTimeoutRef.current) {
      window.clearTimeout(happyTimeoutRef.current);
      happyTimeoutRef.current = null;
    }
    setMatildaMood(nextMood);
    if (nextMood === 'happy') {
      happyTimeoutRef.current = window.setTimeout(() => {
        setMatildaMood('idle');
        happyTimeoutRef.current = null;
      }, 2500);
    }
  }, []);

  const appendChatEntry = useCallback((entry: Omit<MatildaChatEntry, 'id'>) => {
    const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setChatEntries((prev) => [...prev, { ...entry, id }]);
    return id;
  }, []);

  const requestUserConfirmation = useCallback(
    (reason: string): Promise<boolean> => {
      if (!settingsRef.current.matilda.confirmSensitiveActions) {
        return Promise.resolve(true);
      }
      const confirmId = `confirm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      return new Promise((resolve) => {
        confirmResolversRef.current.set(confirmId, resolve);
        appendChatEntry({
          kind: 'confirm',
          text: reason,
          confirmId,
          confirmDecision: null,
        });
      });
    },
    [appendChatEntry]
  );

  const handleConfirmDecision = useCallback(
    (confirmId: string, approved: boolean) => {
      setChatEntries((prev) =>
        prev.map((item) =>
          item.confirmId === confirmId
            ? { ...item, confirmDecision: approved ? 'approved' : 'declined' }
            : item
        )
      );
      const resolver = confirmResolversRef.current.get(confirmId);
      if (resolver) {
        confirmResolversRef.current.delete(confirmId);
        resolver(approved);
      }
      appendChatEntry({
        kind: 'action',
        text: approved ? 'Permission granted by user.' : 'Permission declined by user.',
      });
    },
    [appendChatEntry]
  );

  const executeMatildaTool = useCallback(
    async (name: string, args: Record<string, unknown>, signal: AbortSignal) => {
      if (signal.aborted) return { ok: false, error: 'Task stopped by user.' };

      const actionLabels: Record<string, string> = {
        open_url: `Opening ${String(args.url || 'page')}…`,
        new_tab: args.url ? `Opening new tab (${String(args.url)})…` : 'Opening new tab…',
        close_tab: 'Closing current tab…',
        switch_tab: `Switching to tab #${String(args.number || 1)}…`,
        list_tabs: 'Listing open tabs…',
        go_back: 'Going back…',
        go_forward: 'Going forward…',
        reload: 'Reloading page…',
        search: `Searching ${String(args.engine || 'web')} for "${String(args.query || '')}"…`,
        bookmark_page: 'Bookmarking current page…',
        open_settings: `Opening Settings (${String(args.section || 'search')})…`,
        get_page_text: 'Reading visible page text…',
        get_page_elements: 'Inspecting page links & controls…',
        click_element: `Clicking element #${String(args.id)}…`,
        type_into_element: `Typing into element #${String(args.id)}…`,
        scroll: `Scrolling ${String(args.direction || 'down')}…`,
        wait: `Waiting ${String(args.seconds || 1)}s…`,
        ask_confirmation: 'Waiting for your confirmation…',
        pin_tab: 'Toggling tab pin…',
        duplicate_tab: 'Duplicating tab…',
        reopen_closed_tab: 'Reopening last closed tab…',
        export_article_markdown: 'Exporting article as Markdown…',
        remember_fact: 'Saving to Matilda memory…',
        list_memories: 'Checking Matilda memory…',
        forget_fact: 'Removing memory note…',
      };

      const label = actionLabels[name] || `Running ${name}…`;
      setMatildaStatus(label);
      appendChatEntry({ kind: 'action', text: label });

      switch (name) {
        case 'open_url': {
          const url = String(args.url || '');
          const res = navigateTab(url, { newTab: Boolean(args.new_tab) });
          await new Promise((r) => setTimeout(r, 450));
          return { ok: true, url: res.url };
        }
        case 'new_tab': {
          const tab = openNewTab(args.url ? String(args.url) : INTERNAL_NEWTAB_URL);
          await new Promise((r) => setTimeout(r, 350));
          return { ok: true, tab_number: tabsRef.current.length, url: tab.url };
        }
        case 'close_tab': {
          const tabNum = Number(args.tab_number);
          const target =
            Number.isInteger(tabNum) && tabNum >= 1 && tabNum <= tabsRef.current.length
              ? tabsRef.current[tabNum - 1]
              : tabsRef.current.find((t) => t.id === activeTabIdRef.current);
          if (!target) return { ok: false, error: 'No tab to close.' };
          closeTab(target.id);
          return { ok: true };
        }
        case 'switch_tab': {
          const num = Number(args.number);
          if (!Number.isInteger(num) || num < 1 || num > tabsRef.current.length) {
            return { ok: false, error: `Tab #${args.number} not found.` };
          }
          const target = tabsRef.current[num - 1];
          setActiveTabId(target.id);
          return { ok: true, number: num, title: target.title, url: target.url };
        }
        case 'list_tabs': {
          return {
            ok: true,
            tabs: tabsRef.current.map((t, i) => ({
              number: i + 1,
              title: t.title,
              url: t.url,
              active: t.id === activeTabIdRef.current,
            })),
          };
        }
        case 'go_back': {
          const ok = goBack();
          return ok ? { ok: true } : { ok: false, error: 'Cannot go back from here.' };
        }
        case 'go_forward': {
          const ok = goForward();
          return ok ? { ok: true } : { ok: false, error: 'Cannot go forward.' };
        }
        case 'reload': {
          reloadActiveTab();
          await new Promise((r) => setTimeout(r, 350));
          return { ok: true };
        }
        case 'search': {
          const query = String(args.query || '').trim();
          const engine = (String(args.engine || settingsRef.current.search.defaultEngine) as SearchEngineId);
          if (!query) return { ok: false, error: 'Search query cannot be empty.' };
          const url = buildSearchUrl(query, engine, settingsRef.current.search.customEngineUrl);
          navigateTab(query, { overrideEngine: engine });
          await new Promise((r) => setTimeout(r, 500));
          return { ok: true, query, engine, url };
        }
        case 'bookmark_page': {
          const tab = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
          if (!tab || tab.url.startsWith('isi://')) {
            return { ok: false, error: 'Cannot bookmark an internal page.' };
          }
          setBookmarks((prev) => {
            if (prev.some((b) => b.url === tab.url)) return prev;
            return [{ url: tab.url, title: tab.title, createdAt: new Date().toISOString() }, ...prev];
          });
          return { ok: true, url: tab.url, title: tab.title };
        }
        case 'open_settings': {
          const sec = (args.section as SettingsSectionId) || 'search';
          openSettingsTab(sec);
          return { ok: true, section: sec };
        }
        case 'get_page_text': {
          const tab = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
          const containerText = viewportRef.current?.innerText || '';
          const text = (tab?.pageData?.textContent || containerText).slice(0, 12000);
          return {
            ok: true,
            url: tab?.url || '',
            title: tab?.title || '',
            page_text: `<page>\n${text}\n</page>`,
          };
        }
        case 'get_page_elements': {
          const root = viewportRef.current;
          if (!root) return { ok: false, error: 'Viewport unavailable.' };
          root.querySelectorAll('[data-isi-id]').forEach((el) => el.removeAttribute('data-isi-id'));
          const els = Array.from(
            root.querySelectorAll<HTMLElement>('button, a[href], input:not([type="password"]), select, textarea')
          );
          const list: string[] = [];
          let nextId = 1;
          for (const el of els) {
            const label = (
              el.innerText ||
              el.getAttribute('aria-label') ||
              el.getAttribute('placeholder') ||
              el.getAttribute('title') ||
              ''
            )
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 90);
            if (!label) continue;
            const id = nextId++;
            el.setAttribute('data-isi-id', String(id));
            list.push(`[${id}] <${el.tagName.toLowerCase()}> ${label}`);
            if (list.length >= 60) break;
          }
          return {
            ok: true,
            elements: `<page>\n${list.join('\n') || '(no interactive elements found)'}\n</page>`,
          };
        }
        case 'click_element': {
          const root = viewportRef.current;
          const id = Number(args.id);
          const target = root?.querySelector<HTMLElement>(`[data-isi-id="${id}"]`);
          if (!target) {
            return { ok: false, error: `Element #${id} not found. Run get_page_elements first.` };
          }
          target.click();
          await new Promise((r) => setTimeout(r, 350));
          return { ok: true, clicked_id: id };
        }
        case 'type_into_element': {
          const root = viewportRef.current;
          const id = Number(args.id);
          const text = String(args.text ?? '');
          const target = root?.querySelector<HTMLInputElement | HTMLTextAreaElement>(
            `[data-isi-id="${id}"]`
          );
          if (!target) {
            return { ok: false, error: `Input #${id} not found.` };
          }
          target.focus();
          const nativeSetter = Object.getOwnPropertyDescriptor(
            Object.getPrototypeOf(target),
            'value'
          )?.set;
          if (nativeSetter) {
            nativeSetter.call(target, text);
          } else {
            target.value = text;
          }
          target.dispatchEvent(new Event('input', { bubbles: true }));
          if (args.press_enter && target.form) {
            target.form.requestSubmit();
          }
          return { ok: true, typed: text };
        }
        case 'scroll': {
          const root = viewportRef.current?.firstElementChild as HTMLElement | null;
          const target = root || viewportRef.current;
          const amount = Math.min(2000, Math.max(80, Number(args.amount) || 500));
          const delta = args.direction === 'up' ? -amount : amount;
          target?.scrollBy({ top: delta, behavior: 'smooth' });
          return { ok: true, direction: args.direction || 'down', amount };
        }
        case 'wait': {
          const secs = Math.min(5, Math.max(0.2, Number(args.seconds) || 1));
          await new Promise((r) => setTimeout(r, secs * 1000));
          return { ok: true, waited_seconds: secs };
        }
        case 'ask_confirmation': {
          const approved = await requestUserConfirmation(
            String(args.reason || 'Confirm this action')
          );
          return { ok: true, approved };
        }
        case 'pin_tab': {
          const tabNum = Number(args.tab_number);
          const target =
            Number.isInteger(tabNum) && tabNum >= 1 && tabNum <= tabsRef.current.length
              ? tabsRef.current[tabNum - 1]
              : tabsRef.current.find((t) => t.id === activeTabIdRef.current);
          if (!target) return { ok: false, error: 'Tab not found.' };
          const willPin = !target.isPinned;
          togglePinTab(target.id);
          return { ok: true, title: target.title, pinned: willPin };
        }
        case 'duplicate_tab': {
          const tabNum = Number(args.tab_number);
          const target =
            Number.isInteger(tabNum) && tabNum >= 1 && tabNum <= tabsRef.current.length
              ? tabsRef.current[tabNum - 1]
              : tabsRef.current.find((t) => t.id === activeTabIdRef.current);
          if (!target) return { ok: false, error: 'Tab not found.' };
          const copy = duplicateTab(target.id);
          return copy
            ? { ok: true, title: copy.title, url: copy.url }
            : { ok: false, error: 'Could not duplicate tab.' };
        }
        case 'reopen_closed_tab': {
          const reopened = reopenClosedTab();
          return reopened
            ? { ok: true, title: reopened.title, url: reopened.url }
            : { ok: false, error: 'No recently closed tabs to reopen.' };
        }
        case 'export_article_markdown': {
          const tab = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
          if (!tab || tab.url.startsWith('isi://')) {
            return { ok: false, error: 'Open a web page or article before exporting.' };
          }
          const md = formatArticleAsMarkdown(tab);
          const filename = `${slugifyFilename(tab.pageData?.title || tab.title)}.md`;
          downloadTextFile(filename, md, 'text/markdown;charset=utf-8');
          return { ok: true, filename };
        }
        case 'remember_fact': {
          const clean = sanitizeMemoryText(args.fact);
          if (!clean) return { ok: false, error: 'Fact text cannot be empty.' };
          if (memoriesRef.current.some((m) => m.text.toLowerCase() === clean.toLowerCase())) {
            return { ok: true, saved: false, note: 'Already remembered.', fact: clean };
          }
          const item: MatildaMemoryItem = {
            id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            text: clean,
            createdAt: new Date().toISOString(),
          };
          setMemories((prev) => [item, ...prev].slice(0, 50));
          return { ok: true, saved: true, id: item.id, fact: item.text };
        }
        case 'list_memories': {
          return {
            ok: true,
            memories: memoriesRef.current.map((m) => ({ id: m.id, text: m.text })),
          };
        }
        case 'forget_fact': {
          const needle = sanitizeMemoryText(args.query_or_id).toLowerCase();
          if (!needle) return { ok: false, error: 'Provide a memory id or phrase to forget.' };
          const matches = memoriesRef.current.filter(
            (m) => m.id.toLowerCase() === needle || m.text.toLowerCase().includes(needle)
          );
          if (matches.length === 0) {
            return { ok: false, error: 'No matching memory item found.' };
          }
          const removeIds = new Set(matches.map((m) => m.id));
          setMemories((prev) => prev.filter((m) => !removeIds.has(m.id)));
          return { ok: true, removed_count: matches.length };
        }
        default:
          return { ok: false, error: `Unknown tool: ${name}` };
      }
    },
    [
      appendChatEntry,
      closeTab,
      duplicateTab,
      goBack,
      goForward,
      navigateTab,
      openNewTab,
      openSettingsTab,
      reloadActiveTab,
      reopenClosedTab,
      requestUserConfirmation,
      togglePinTab,
    ]
  );

  const handleSendToMatilda = useCallback(
    async (userText: string) => {
      agentAbortRef.current?.abort();
      const controller = new AbortController();
      agentAbortRef.current = controller;

      appendChatEntry({ kind: 'user', text: userText });
      setMatildaBusy(true);
      setMoodWithReset('thinking');
      setMatildaStatus('Matilda is thinking…');

      const tab = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
      const contextHeader = tab
        ? `[Current browser tab: "${tab.title}" at ${tab.url}; Default search engine: ${getEngineLabel(
            settingsRef.current
          )}]`
        : '';

      geminiConversationRef.current.push({
        role: 'user',
        parts: [{ text: contextHeader ? `${contextHeader}\n${userText}` : userText }],
      });

      if (geminiConversationRef.current.length > 36) {
        geminiConversationRef.current = geminiConversationRef.current.slice(-28);
      }

      try {
        for (let step = 0; step < MAX_AGENT_STEPS; step++) {
          if (controller.signal.aborted) break;

          const resp = await fetch('/api/matilda/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: geminiConversationRef.current,
              responseStyle: settingsRef.current.matilda.responseStyle,
              memories: memoriesRef.current.map((m) => m.text),
            }),
            signal: controller.signal,
          });

          const data = (await resp.json()) as {
            error?: string;
            candidateContent?: { role: string; parts: unknown[] } | null;
            functionCalls?: Array<{ id?: string; name: string; args?: Record<string, unknown> }>;
            text?: string;
          };

          if (!resp.ok) {
            throw new Error(data.error || `Request failed (${resp.status})`);
          }

          if (data.candidateContent) {
            geminiConversationRef.current.push(data.candidateContent);
          }

          const calls = data.functionCalls || [];
          if (calls.length === 0) {
            const reply = (data.text || 'Done!').trim();
            appendChatEntry({ kind: 'assistant', text: reply });
            if (settingsRef.current.matilda.autoSpeakReplies) {
              speakText(reply);
            }
            setMatildaBusy(false);
            setMatildaStatus('');
            setMoodWithReset('happy');
            return;
          }

          const functionResponses: unknown[] = [];
          for (const call of calls) {
            if (controller.signal.aborted) break;
            const result = await executeMatildaTool(call.name, call.args || {}, controller.signal);
            functionResponses.push({
              functionResponse: {
                id: call.id,
                name: call.name,
                response: result,
              },
            });
          }

          if (controller.signal.aborted) break;
          geminiConversationRef.current.push({
            role: 'user',
            parts: functionResponses,
          });
        }

        if (controller.signal.aborted) {
          appendChatEntry({ kind: 'assistant', text: 'Stopped! Tell me what you want to do next.' });
          setMoodWithReset('idle');
        } else {
          appendChatEntry({
            kind: 'assistant',
            text: 'I reached the 12-step limit for this task. Let me know if you want me to continue!',
          });
          setMoodWithReset('idle');
        }
      } catch (err) {
        if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
          appendChatEntry({ kind: 'assistant', text: 'Stopped! Tell me what you want to do next.' });
        } else {
          const msg = err instanceof Error ? err.message : 'Something went wrong.';
          appendChatEntry({ kind: 'error', text: msg });
          appendChatEntry({ kind: 'assistant', text: `I ran into an issue: ${msg}` });
        }
        setMoodWithReset('idle');
      } finally {
        setMatildaBusy(false);
        setMatildaStatus('');
      }
    },
    [appendChatEntry, executeMatildaTool, setMoodWithReset, speakText]
  );

  const handleStopMatilda = useCallback(() => {
    agentAbortRef.current?.abort();
    for (const [id, resolve] of confirmResolversRef.current.entries()) {
      confirmResolversRef.current.delete(id);
      resolve(false);
    }
    setMatildaBusy(false);
    setMatildaStatus('');
    setMoodWithReset('idle');
  }, [setMoodWithReset]);

  const handleResetMatilda = useCallback(() => {
    handleStopMatilda();
    geminiConversationRef.current = [];
    setChatEntries([
      {
        id: `welcome-${Date.now()}`,
        kind: 'assistant',
        text: 'Hi! I’m Matilda. Ask me in any language to search, open pages, or configure settings!',
      },
    ]);
  }, [handleStopMatilda]);

  const handleSummarizeActivePage = useCallback(() => {
    const tab = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    if (!tab || tab.url.startsWith('isi://')) return;
    setMatildaOpen(true);
    if (matildaBusy) return;
    const isSearch = tab.pageData?.sourceType === 'search';
    const prompt = isSearch
      ? `Read the current search results on "${tab.title}" and summarize the most helpful links.`
      : `Read the visible text of "${tab.title}" (${tab.url}) and give me a clear summary with the key points.`;
    handleSendToMatilda(prompt);
  }, [handleSendToMatilda, matildaBusy]);

  const handleAddMemory = useCallback((rawText: string) => {
    const clean = sanitizeMemoryText(rawText);
    if (!clean) return;
    setMemories((prev) => {
      if (prev.some((m) => m.text.toLowerCase() === clean.toLowerCase())) return prev;
      const item: MatildaMemoryItem = {
        id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: clean,
        createdAt: new Date().toISOString(),
      };
      return [item, ...prev].slice(0, 50);
    });
  }, []);

  const handleRemoveMemory = useCallback((id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const handleClearMemories = useCallback(() => {
    setMemories([]);
  }, []);

  const handleExportArticleMarkdown = useCallback(() => {
    const tab = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    if (!tab || tab.url.startsWith('isi://')) return;
    const md = formatArticleAsMarkdown(tab);
    const filename = `${slugifyFilename(tab.pageData?.title || tab.title)}.md`;
    downloadTextFile(filename, md, 'text/markdown;charset=utf-8');
  }, []);

  const handleExportSummaryMarkdown = useCallback((replyText: string) => {
    const tab = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    const title = tab && !tab.url.startsWith('isi://') ? `${tab.title} — Matilda Summary` : 'Matilda Note';
    const md = formatSummaryAsMarkdown(title, tab?.url || '', replyText);
    const filename = `${slugifyFilename(title, 'matilda-summary')}.md`;
    downloadTextFile(filename, md, 'text/markdown;charset=utf-8');
  }, []);

  const handleExportBackup = useCallback(() => {
    const payload = createBackupPayload({
      settings: settingsRef.current,
      bookmarks,
      history,
      memories,
    });
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `isibrowser-backup-${dateStamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
  }, [bookmarks, history, memories]);

  const handleImportBackup = useCallback((rawJson: string) => {
    const parsed = parseAndValidateBackup(rawJson);
    if (!parsed.ok) {
      return { ok: false, message: parsed.error };
    }
    setSettings(parsed.data.settings);
    setBookmarks(parsed.data.bookmarks);
    setHistory(parsed.data.history);
    if (Array.isArray(parsed.data.memories)) {
      setMemories(parsed.data.memories);
    }
    const memCount = parsed.data.memories?.length ?? 0;
    return {
      ok: true,
      message: `Restored settings, ${parsed.data.bookmarks.length} bookmarks, ${parsed.data.history.length} history entries, and ${memCount} memories.`,
    };
  }, []);

  const isBookmarked = Boolean(
    activeTab && !activeTab.url.startsWith('isi://') && bookmarks.some((b) => b.url === activeTab.url)
  );
  const canGoBack = Boolean(activeTab && activeTab.historyIndex > 0);
  const canGoForward = Boolean(
    activeTab && activeTab.historyIndex < activeTab.historyStack.length - 1
  );
  const compactTabs = settings.preferences.tabDensity === 'compact';

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden bg-[#0b0814] text-[#f4efff]"
      data-theme-accent={settings.preferences.themeAccent}
    >
      {/* Tab Strip */}
      <div
        className={`flex items-center gap-2 border-b border-[#2a2048] bg-[#08050f] px-2.5 ${
          compactTabs ? 'h-9 pt-1' : 'h-10 pt-1.5'
        }`}
      >
        <span className="font-display text-sm font-bold tracking-tight text-purple-200 px-2 whitespace-nowrap shrink-0">
          исиBrowser
        </span>

        <div className="flex flex-1 items-center gap-1 overflow-x-auto" role="tablist">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab?.id;
            const isPinned = Boolean(tab.isPinned);
            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                className={`group flex items-center gap-1.5 rounded-t-lg border border-b-0 shrink-0 transition-colors ${
                  isPinned ? 'px-2 min-w-[78px] max-w-[140px]' : 'px-2.5 min-w-[136px] max-w-[230px]'
                } ${compactTabs ? 'h-7' : 'h-8'} ${
                  isActive
                    ? 'bg-[#140f24] border-[#2e234e] text-white'
                    : 'bg-[#0f0b1a] border-transparent text-[#9c8cc2] hover:bg-[#161028] hover:text-white'
                }`}
              >
                {tab.isLoading && (
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border-2 border-purple-500/30 border-t-pink-400 animate-spin"
                    aria-hidden="true"
                  />
                )}
                {isPinned && !tab.isLoading && (
                  <Pin className="h-3 w-3 shrink-0 text-pink-300" aria-hidden="true" />
                )}
                <button
                  type="button"
                  onClick={() => setActiveTabId(tab.id)}
                  className="flex-1 truncate text-left text-xs font-medium cursor-pointer"
                >
                  {tab.title}
                </button>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => togglePinTab(tab.id)}
                    aria-label={isPinned ? `Unpin tab ${tab.title}` : `Pin tab ${tab.title}`}
                    title={isPinned ? 'Unpin tab' : 'Pin tab'}
                    className={`rounded p-0.5 cursor-pointer shrink-0 ${
                      isPinned
                        ? 'text-pink-300 hover:bg-purple-500/20 hover:text-white'
                        : 'text-[#8c7bb5] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-purple-500/20 hover:text-purple-200'
                    } ${isActive && !isPinned ? 'opacity-100' : ''}`}
                  >
                    {isPinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                  </button>
                  {!isPinned && (
                    <button
                      type="button"
                      onClick={() => duplicateTab(tab.id)}
                      aria-label={`Duplicate tab ${tab.title}`}
                      title="Duplicate tab"
                      className={`rounded p-0.5 text-[#8c7bb5] hover:bg-purple-500/20 hover:text-purple-200 cursor-pointer shrink-0 ${
                        isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                      }`}
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                  )}
                  {!isPinned && (
                    <button
                      type="button"
                      onClick={() => closeTab(tab.id)}
                      aria-label={`Close tab ${tab.title}`}
                      title="Close tab"
                      className="rounded p-0.5 text-[#8c7bb5] hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer shrink-0"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {recentlyClosedTabs.length > 0 && (
          <button
            type="button"
            onClick={reopenClosedTab}
            aria-label="Reopen closed tab"
            title={`Reopen closed tab (${recentlyClosedTabs[0].title}) — Alt+Shift+T`}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[#2e234e] bg-[#140f24] text-[#e5dcff] hover:border-purple-500 hover:bg-[#21183c] cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => openNewTab()}
          aria-label="New Tab"
          title="New Tab (Alt+T)"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[#2e234e] bg-[#140f24] text-[#e5dcff] hover:border-purple-500 hover:bg-[#21183c] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Toolbar */}
      <div className="relative flex h-12 items-center gap-2 border-b border-[#2a2048] bg-[#140f24] px-3">
        <button
          type="button"
          onClick={goBack}
          disabled={!canGoBack}
          aria-label="Back"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[#2e234e] bg-[#1b1431] text-white hover:border-purple-500 disabled:opacity-35 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={goForward}
          disabled={!canGoForward}
          aria-label="Forward"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[#2e234e] bg-[#1b1431] text-white hover:border-purple-500 disabled:opacity-35 cursor-pointer"
        >
          <ArrowRight className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={reloadActiveTab}
          disabled={!activeTab || activeTab.url.startsWith('isi://')}
          aria-label="Reload"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[#2e234e] bg-[#1b1431] text-white hover:border-purple-500 disabled:opacity-35 cursor-pointer"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>

        {settings.preferences.showHomeButton && (
          <button
            type="button"
            onClick={() => navigateTab(settings.preferences.homeUrl)}
            aria-label="Home"
            title="Go to Home Page"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[#2e234e] bg-[#1b1431] text-white hover:border-purple-500 cursor-pointer"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!addressInput.trim()) return;
            addressBarRef.current?.blur();
            navigateTab(addressInput);
          }}
          className="flex-1 min-w-0"
        >
          <input
            ref={addressBarRef}
            type="text"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            placeholder={`Search ${getEngineLabel(settings)} or enter URL… (Ctrl+L)`}
            aria-label="Address bar"
            className="h-8.5 w-full rounded-xl border border-[#2e234e] bg-[#0b0814] px-3.5 text-sm text-white placeholder-[#7d6da6] outline-none focus:border-purple-500"
          />
        </form>

        <button
          type="button"
          onClick={toggleBookmark}
          disabled={!activeTab || activeTab.url.startsWith('isi://')}
          aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
          title={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border bg-[#1b1431] disabled:opacity-35 cursor-pointer ${
            isBookmarked
              ? 'border-amber-400/60 text-amber-300'
              : 'border-[#2e234e] text-[#e5dcff] hover:border-purple-500'
          }`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
        </button>

        <button
          type="button"
          onClick={() => setLibraryOpen((v) => !v)}
          aria-label="Bookmarks and History"
          aria-expanded={libraryOpen}
          title="Bookmarks & History"
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border cursor-pointer ${
            libraryOpen
              ? 'border-purple-500 bg-purple-600/30 text-white'
              : 'border-[#2e234e] bg-[#1b1431] text-[#e5dcff] hover:border-purple-500'
          }`}
        >
          <Menu className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => openSettingsTab('search')}
          aria-label="Settings"
          title="Open Browser Settings"
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border cursor-pointer ${
            activeTab?.url === INTERNAL_SETTINGS_URL
              ? 'border-purple-500 bg-purple-600/30 text-white'
              : 'border-[#2e234e] bg-[#1b1431] text-[#e5dcff] hover:border-purple-500'
          }`}
        >
          <Settings className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setMatildaOpen((v) => !v)}
          aria-expanded={matildaOpen}
          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold text-white cursor-pointer whitespace-nowrap transition-colors ${
            matildaOpen
              ? 'border-pink-400/60 bg-gradient-to-r from-purple-700 to-pink-600'
              : 'border-[#4a3580] bg-[#241944] hover:bg-[#31215c]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Matilda
        </button>

        {activeTab?.isLoading && (
          <div className="absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-r from-purple-500 via-pink-500 to-purple-500 animate-pulse" />
        )}
      </div>

      {/* Main Workspace */}
      <div className="flex flex-1 min-h-0">
        <LibraryDrawer
          isOpen={libraryOpen}
          bookmarks={bookmarks}
          history={history}
          onClose={() => setLibraryOpen(false)}
          onOpenUrl={(url) =>
            navigateTab(url, { newTab: settings.preferences.openLinksInNewTab })
          }
          onRemoveBookmark={(url) => setBookmarks((prev) => prev.filter((b) => b.url !== url))}
          onClearHistory={() => setHistory([])}
        />

        {activeTab && (
          <BrowserViewport
            tab={activeTab}
            settings={settings}
            settingsSection={settingsSection}
            onSettingsSectionChange={setSettingsSection}
            onUpdateSettings={setSettings}
            onResetDefaults={() => setSettings(structuredClone(DEFAULT_SETTINGS))}
            onClearHistory={() => setHistory([])}
            onClearBookmarks={() => setBookmarks([])}
            onClearMemories={handleClearMemories}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            memories={memories}
            onAddMemory={handleAddMemory}
            onRemoveMemory={handleRemoveMemory}
            historyCount={history.length}
            bookmarkCount={bookmarks.length}
            onNavigate={navigateTab}
            onOpenSettings={openSettingsTab}
            onReload={reloadActiveTab}
            onSummarizePage={handleSummarizeActivePage}
            onExportArticleMarkdown={handleExportArticleMarkdown}
            viewportRef={viewportRef}
          />
        )}

        <MatildaPanel
          isOpen={matildaOpen}
          mood={matildaMood}
          isBusy={matildaBusy}
          statusText={matildaStatus}
          messages={chatEntries}
          speechSettings={settings.matilda}
          quickPrompts={getQuickPromptsForTab(activeTab)}
          memories={memories}
          onAddMemory={handleAddMemory}
          onRemoveMemory={handleRemoveMemory}
          onExportSummaryMarkdown={handleExportSummaryMarkdown}
          onSendMessage={handleSendToMatilda}
          onStop={handleStopMatilda}
          onReset={handleResetMatilda}
          onConfirmDecision={handleConfirmDecision}
          onSpeakText={speakText}
          onOpenSpeechSettings={() => openSettingsTab('speech')}
        />
      </div>
    </div>
  );
}
