import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  RotateCw,
  Search,
  Settings,
  Sparkles,
} from 'lucide-react';
import type {
  BrowserSettings,
  BrowserTab,
  ReaderFontSize,
  ReaderMeasure,
  SearchEngineId,
  SettingsSectionId,
} from '../types/browser';
import {
  INTERNAL_NEWTAB_URL,
  INTERNAL_SETTINGS_URL,
  SEARCH_ENGINES,
  estimateReadingStats,
  getEngineLabel,
  splitIntoParagraphs,
} from '../utils/browserLogic';
import { SettingsView } from './SettingsView';

interface BrowserViewportProps {
  tab: BrowserTab;
  settings: BrowserSettings;
  settingsSection: SettingsSectionId;
  onSettingsSectionChange: (section: SettingsSectionId) => void;
  onUpdateSettings: (next: BrowserSettings) => void;
  onResetDefaults: () => void;
  onClearHistory: () => void;
  onClearBookmarks: () => void;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => { ok: boolean; message: string };
  historyCount: number;
  bookmarkCount: number;
  onNavigate: (input: string, options?: { newTab?: boolean; overrideEngine?: SearchEngineId }) => void;
  onOpenSettings: (section?: SettingsSectionId) => void;
  onReload: () => void;
  onSummarizePage: () => void;
  viewportRef: React.RefObject<HTMLDivElement | null>;
}

const QUICK_LINKS = [
  { label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Web_browser' },
  { label: 'DuckDuckGo', url: 'https://duckduckgo.com' },
  { label: 'YouTube', url: 'https://www.youtube.com' },
  { label: 'Google', url: 'https://www.google.com' },
  { label: 'GitHub', url: 'https://github.com' },
];

const FONT_SIZE_OPTIONS: Array<{ id: ReaderFontSize; label: string }> = [
  { id: 'sm', label: 'S' },
  { id: 'md', label: 'M' },
  { id: 'lg', label: 'L' },
  { id: 'xl', label: 'XL' },
];

const MEASURE_OPTIONS: Array<{ id: ReaderMeasure; label: string }> = [
  { id: 'narrow', label: 'Narrow' },
  { id: 'normal', label: 'Normal' },
  { id: 'wide', label: 'Wide' },
];

const FONT_SIZE_CLASSES: Record<ReaderFontSize, string> = {
  sm: 'text-[14px] leading-relaxed',
  md: 'text-[16px] leading-[1.72]',
  lg: 'text-[18px] leading-[1.75]',
  xl: 'text-[20px] leading-[1.78]',
};

const MEASURE_CLASSES: Record<ReaderMeasure, string> = {
  narrow: 'max-w-2xl',
  normal: 'max-w-4xl',
  wide: 'max-w-6xl',
};

export function BrowserViewport({
  tab,
  settings,
  settingsSection,
  onSettingsSectionChange,
  onUpdateSettings,
  onResetDefaults,
  onClearHistory,
  onClearBookmarks,
  onExportBackup,
  onImportBackup,
  historyCount,
  bookmarkCount,
  onNavigate,
  onOpenSettings,
  onReload,
  onSummarizePage,
  viewportRef,
}: BrowserViewportProps) {
  const [newTabQuery, setNewTabQuery] = useState('');
  const [selectedQuickEngine, setSelectedQuickEngine] = useState<SearchEngineId | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  useEffect(() => {
    setCopiedUrl(false);
    setFailedImageUrl(null);
  }, [tab.url, tab.pageData?.imageUrl]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(tab.url);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  if (tab.url === INTERNAL_SETTINGS_URL) {
    return (
      <div ref={viewportRef} className="flex-1 min-w-0 h-full overflow-hidden">
        <SettingsView
          settings={settings}
          activeSection={settingsSection}
          onSectionChange={onSettingsSectionChange}
          onUpdateSettings={onUpdateSettings}
          onResetDefaults={onResetDefaults}
          onClearHistory={onClearHistory}
          onClearBookmarks={onClearBookmarks}
          onExportBackup={onExportBackup}
          onImportBackup={onImportBackup}
          historyCount={historyCount}
          bookmarkCount={bookmarkCount}
        />
      </div>
    );
  }

  if (tab.url === INTERNAL_NEWTAB_URL) {
    const activeEngine = selectedQuickEngine ?? settings.search.defaultEngine;
    const engineLabel =
      selectedQuickEngine
        ? SEARCH_ENGINES.find((e) => e.id === selectedQuickEngine)?.name || 'Search'
        : getEngineLabel(settings);

    return (
      <div
        ref={viewportRef}
        className="flex-1 min-w-0 h-full overflow-y-auto bg-[radial-gradient(circle_at_top,#211542_0%,#0b0814_65%)] flex items-center justify-center p-6"
      >
        <div className="w-full max-w-xl text-center space-y-6">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-purple-200 via-fuchsia-200 to-pink-300 bg-clip-text text-transparent">
              исиBrowser
            </h1>
            <p className="text-sm text-[#a696ca]">
              Search with {engineLabel} or ask Matilda in the right panel to browse for you.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newTabQuery.trim()) return;
              onNavigate(newTabQuery, {
                newTab: settings.search.openSearchInNewTab,
                overrideEngine: activeEngine,
              });
              setNewTabQuery('');
            }}
            className="flex items-center gap-2 rounded-2xl border border-[#35285c] bg-[#130e22] p-2 focus-within:border-purple-500"
          >
            <Search className="ml-2.5 h-4 w-4 text-[#9382bd] shrink-0" />
            <input
              type="text"
              value={newTabQuery}
              onChange={(e) => setNewTabQuery(e.target.value)}
              placeholder={`Search ${engineLabel} or enter a URL…`}
              aria-label="New Tab search"
              className="flex-1 bg-transparent px-2 py-1.5 text-sm text-white placeholder-[#7d6da6] outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-500 cursor-pointer shrink-0"
            >
              Search
            </button>
          </form>

          {settings.search.showSearchSuggestions && (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {SEARCH_ENGINES.slice(0, 5).map((eng) => {
                const isSelected = activeEngine === eng.id;
                return (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() => setSelectedQuickEngine(eng.id)}
                    className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#2a1d4f] text-purple-200 border border-purple-500/60'
                        : 'bg-[#151026] text-[#a696ca] border border-[#281f45] hover:text-white'
                    }`}
                  >
                    {eng.name}
                  </button>
                );
              })}
            </div>
          )}

          {settings.preferences.showQuickLinksOnNewTab && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {QUICK_LINKS.map((link) => (
                <button
                  key={link.url}
                  type="button"
                  onClick={() =>
                    onNavigate(link.url, { newTab: settings.preferences.openLinksInNewTab })
                  }
                  className="inline-flex items-center gap-2 rounded-xl border border-[#2e234e] bg-[#161029] px-3.5 py-2 text-xs font-medium text-[#e9dfff] hover:border-purple-500 hover:bg-[#1f1738] cursor-pointer"
                >
                  <Globe className="h-3.5 w-3.5 text-purple-400" />
                  {link.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onOpenSettings('search')}
                className="inline-flex items-center gap-2 rounded-xl border border-[#2e234e] bg-[#161029] px-3.5 py-2 text-xs font-medium text-[#e9dfff] hover:border-purple-500 hover:bg-[#1f1738] cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5 text-pink-400" />
                Settings
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (tab.isLoading) {
    return (
      <div
        ref={viewportRef}
        className="flex-1 min-w-0 h-full overflow-y-auto bg-[#0d0918] p-8"
      >
        <div className="mx-auto max-w-3xl space-y-4 animate-pulse">
          <div className="h-6 w-2/5 rounded-lg bg-[#1d1534]" />
          <div className="h-4 w-3/5 rounded-lg bg-[#17112b]" />
          <div className="h-36 w-full rounded-xl bg-[#150f27]" />
          <div className="h-24 w-full rounded-xl bg-[#150f27]" />
        </div>
      </div>
    );
  }

  if (tab.error) {
    return (
      <div
        ref={viewportRef}
        className="flex-1 min-w-0 h-full overflow-y-auto bg-[#0d0918] flex items-center justify-center p-6"
      >
        <div className="max-w-md rounded-2xl border border-[#322657] bg-[#140f24] p-6 space-y-4 text-center">
          <h2 className="text-base font-semibold text-white">Could not load this page</h2>
          <p className="text-xs text-[#a696ca] leading-relaxed">{tab.error}</p>
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onReload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-purple-500 cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Try Again
            </button>
            <a
              href={tab.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#36295e] px-3.5 py-2 text-xs font-medium text-[#e4daff] hover:bg-[#1e1635]"
            >
              Open Externally
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  const page = tab.pageData;
  const isSearchPage = page?.sourceType === 'search';
  const paragraphs =
    page?.paragraphs && page.paragraphs.length > 0
      ? page.paragraphs
      : page?.textContent
        ? splitIntoParagraphs(page.textContent)
        : [];
  const readingStats =
    page?.wordCount && page?.readingTimeMinutes
      ? { wordCount: page.wordCount, readingTimeMinutes: page.readingTimeMinutes }
      : estimateReadingStats(paragraphs.join('\n\n') || page?.textContent || '');
  const readerFontSize = settings.preferences.readerFontSize;
  const readerMeasure = settings.preferences.readerMeasure;
  const showHeroImage = Boolean(
    page?.imageUrl && !isSearchPage && failedImageUrl !== page.imageUrl
  );

  const updateReaderPref = (patch: Partial<BrowserSettings['preferences']>) => {
    onUpdateSettings({
      ...settings,
      preferences: { ...settings.preferences, ...patch },
    });
  };

  return (
    <div
      ref={viewportRef}
      className="flex-1 min-w-0 h-full overflow-y-auto bg-[#0d0918] text-[#f4efff]"
      data-testid="web-viewport"
    >
      <div className={`mx-auto px-6 py-7 space-y-6 transition-[max-width] ${MEASURE_CLASSES[readerMeasure]}`}>
        {/* Page Header */}
        <header className="space-y-4 border-b border-[#251c40] pb-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-1.5">
              {(page?.siteName || (!isSearchPage && readingStats.wordCount > 0)) && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#a696ca]">
                  {page?.siteName && (
                    <span className="font-medium text-purple-300">{page.siteName}</span>
                  )}
                  {page?.siteName && !isSearchPage && readingStats.wordCount > 0 && (
                    <span aria-hidden="true">·</span>
                  )}
                  {!isSearchPage && readingStats.wordCount > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono-tabular">
                      <Clock className="h-3 w-3 text-[#8e7dba]" aria-hidden="true" />
                      {readingStats.readingTimeMinutes} min read
                    </span>
                  )}
                  {!isSearchPage && readingStats.wordCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {readingStats.wordCount.toLocaleString()} words
                      </span>
                    </>
                  )}
                </div>
              )}
              <h1 className="text-2xl font-semibold tracking-tight text-white leading-snug">
                {page?.title || tab.title}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9c8cc2]">
                <span className="font-mono-tabular truncate max-w-lg">{tab.url}</span>
                {page?.description && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#b5a7d6]">{page.description}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onSummarizePage}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {isSearchPage ? 'Summarize results' : 'Summarize with Matilda'}
              </button>
              <a
                href={tab.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#34275b] bg-[#161029] px-3 py-1.5 text-xs font-medium text-[#e4daff] hover:border-purple-400 whitespace-nowrap shrink-0"
              >
                Open Original
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Reader Toolbar */}
          {!isSearchPage && paragraphs.length > 0 && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#241b3d] bg-[#120d21] px-3.5 py-2"
              aria-label="Reader controls"
            >
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-[#9c8cc2]">Text size</span>
                  <div className="inline-flex rounded-lg border border-[#2c214a] bg-[#0b0814] p-0.5">
                    {FONT_SIZE_OPTIONS.map((opt) => {
                      const active = readerFontSize === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateReaderPref({ readerFontSize: opt.id })}
                          aria-pressed={active}
                          aria-label={`Reader text size ${opt.label}`}
                          className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-purple-600 text-white'
                              : 'text-[#a696ca] hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-[#9c8cc2]">Width</span>
                  <div className="inline-flex rounded-lg border border-[#2c214a] bg-[#0b0814] p-0.5">
                    {MEASURE_OPTIONS.map((opt) => {
                      const active = readerMeasure === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateReaderPref({ readerMeasure: opt.id })}
                          aria-pressed={active}
                          className={`rounded-md px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-purple-600 text-white'
                              : 'text-[#a696ca] hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e234e] bg-[#18112b] px-2.5 py-1 text-[11px] font-medium text-[#d8cdf2] hover:border-purple-400 cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 text-purple-300" />
                    Copy Link
                  </>
                )}
              </button>
            </div>
          )}
        </header>

        {/* Optional Hero Image */}
        {showHeroImage && page?.imageUrl && (
          <figure className="flex justify-center overflow-hidden rounded-2xl border border-[#2a2048] bg-[#130e22] p-3">
            <img
              src={page.imageUrl}
              alt={page.title || tab.title}
              referrerPolicy="no-referrer"
              onError={() => setFailedImageUrl(page.imageUrl || null)}
              className="max-h-64 w-auto max-w-full rounded-xl object-contain"
            />
          </figure>
        )}

        {/* Main Text Content */}
        {paragraphs.length > 0 && (
          <article
            data-testid="reader-article"
            className={`rounded-xl border border-[#261d42] bg-[#130e22] p-6 text-[#eae3fb] space-y-4 ${
              isSearchPage ? 'text-sm leading-relaxed' : FONT_SIZE_CLASSES[readerFontSize]
            }`}
          >
            {paragraphs.map((paragraph, index) => (
              <p key={index} className="break-words">
                {paragraph}
              </p>
            ))}
          </article>
        )}

        {/* Interactive Links / Search Results */}
        {page && page.links.length > 0 && (
          <section aria-label="Links on page" className="space-y-3">
            <h2 className="text-sm font-medium text-[#b8a8de]">
              {page.sourceType === 'search' ? 'Search Results & Links' : 'Page Links'}
            </h2>
            <div className="grid grid-cols-1 gap-2.5">
              {page.links.map((item, idx) => (
                <button
                  key={`${item.url}-${idx}`}
                  type="button"
                  onClick={() =>
                    onNavigate(item.url, { newTab: settings.preferences.openLinksInNewTab })
                  }
                  className="w-full rounded-xl border border-[#271e44] bg-[#140f25] px-4 py-3 text-left transition-colors hover:border-purple-500/60 hover:bg-[#1b1433] cursor-pointer"
                >
                  <div className="text-sm font-medium text-purple-200">{item.label}</div>
                  {item.subtitle && (
                    <div className="mt-0.5 text-xs text-[#a696ca] line-clamp-2">
                      {item.subtitle}
                    </div>
                  )}
                  <div className="mt-1 truncate text-[11px] font-mono-tabular text-[#7d6da6]">
                    {item.url}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
