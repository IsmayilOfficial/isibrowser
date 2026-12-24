import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  INTERNAL_NEWTAB_URL,
  INTERNAL_SETTINGS_URL,
  buildSearchUrl,
  createBackupPayload,
  estimateReadingStats,
  formatArticleAsMarkdown,
  formatSummaryAsMarkdown,
  getQuickPromptsForTab,
  isPublicHttpUrl,
  isValidCustomSearchTemplate,
  mergeSettings,
  parseAndValidateBackup,
  resolveAddressInput,
  slugifyFilename,
  sortTabsPinnedFirst,
  splitIntoParagraphs,
} from './browserLogic';

test('resolveAddressInput resolves internal URLs and domains', () => {
  assert.equal(resolveAddressInput('').url, INTERNAL_NEWTAB_URL);
  assert.equal(resolveAddressInput('isi://settings').url, INTERNAL_SETTINGS_URL);
  assert.equal(resolveAddressInput('youtube.com').url, 'https://youtube.com');
  assert.equal(resolveAddressInput('https://github.com/openai').url, 'https://github.com/openai');
});

test('resolveAddressInput uses configured default search engine for queries', () => {
  const wikiSettings = mergeSettings({
    search: {
      ...DEFAULT_SETTINGS.search,
      defaultEngine: 'wikipedia',
    },
  });
  const res = resolveAddressInput('quantum mechanics', wikiSettings);
  assert.equal(res.isSearch, true);
  assert.equal(res.engine, 'wikipedia');
  assert.equal(res.url, 'https://en.wikipedia.org/w/index.php?search=quantum%20mechanics');
});

test('resolveAddressInput blocks javascript: URLs and treats them as search text', () => {
  const res = resolveAddressInput('javascript:alert(1)', DEFAULT_SETTINGS);
  assert.equal(res.isSearch, true);
  assert.ok(res.url.startsWith('https://duckduckgo.com/?q='));
});

test('buildSearchUrl supports custom %s templates', () => {
  const url = buildSearchUrl('cats', 'custom', 'https://search.example.org/?term=%s');
  assert.equal(url, 'https://search.example.org/?term=cats');
  assert.equal(isValidCustomSearchTemplate('https://search.example.org/?q=%s'), true);
  assert.equal(isValidCustomSearchTemplate('javascript:%s'), false);
  assert.equal(isValidCustomSearchTemplate('https://example.org/no-placeholder'), false);
});

test('mergeSettings clamps speech parameters and validates reader preferences', () => {
  const merged = mergeSettings({
    matilda: {
      ...DEFAULT_SETTINGS.matilda,
      rate: 9.5,
      pitch: 0.1,
      volume: -2,
    },
    preferences: {
      ...DEFAULT_SETTINGS.preferences,
      readerFontSize: 'xl',
      readerMeasure: 'narrow',
      readerTheme: 'sepia',
    },
  });
  assert.equal(merged.matilda.rate, 1.8);
  assert.equal(merged.matilda.pitch, 0.7);
  assert.equal(merged.matilda.volume, 0);
  assert.equal(merged.preferences.readerFontSize, 'xl');
  assert.equal(merged.preferences.readerMeasure, 'narrow');
  assert.equal(merged.preferences.readerTheme, 'sepia');
});

test('isPublicHttpUrl blocks private and loopback addresses', () => {
  assert.equal(isPublicHttpUrl('https://en.wikipedia.org/wiki/Cat').valid, true);
  assert.equal(isPublicHttpUrl('http://127.0.0.1:3000').valid, false);
  assert.equal(isPublicHttpUrl('http://169.254.169.254/latest/meta-data/').valid, false);
  assert.equal(isPublicHttpUrl('file:///etc/passwd').valid, false);
});

test('estimateReadingStats calculates word count and minutes', () => {
  assert.deepEqual(estimateReadingStats('   '), { wordCount: 0, readingTimeMinutes: 0 });
  const short = estimateReadingStats('hello world test');
  assert.equal(short.wordCount, 3);
  assert.equal(short.readingTimeMinutes, 1);
  const longText = Array.from({ length: 450 }, () => 'word').join(' ');
  const longStats = estimateReadingStats(longText);
  assert.equal(longStats.wordCount, 450);
  assert.equal(longStats.readingTimeMinutes, 3);
});

test('splitIntoParagraphs preserves multi-paragraph blocks', () => {
  const parts = splitIntoParagraphs('First paragraph.\n\nSecond paragraph.\n\nThird.');
  assert.equal(parts.length, 3);
  assert.equal(parts[1], 'Second paragraph.');
});

test('backup export and import roundtrip sanitizes unsafe URLs and rejects invalid JSON', () => {
  const invalid = parseAndValidateBackup('{not json');
  assert.equal(invalid.ok, false);

  const empty = parseAndValidateBackup('{"foo":"bar"}');
  assert.equal(empty.ok, false);

  const payload = createBackupPayload({
    settings: {
      ...DEFAULT_SETTINGS,
      search: { ...DEFAULT_SETTINGS.search, defaultEngine: 'wikipedia' },
    },
    bookmarks: [
      { url: 'https://en.wikipedia.org/wiki/Cat', title: 'Cat', createdAt: '2026-01-01T00:00:00.000Z' },
      { url: 'javascript:alert(1)', title: 'Bad', createdAt: '2026-01-01T00:00:00.000Z' },
      { url: 'https://en.wikipedia.org/wiki/Cat', title: 'Duplicate', createdAt: '2026-01-02T00:00:00.000Z' },
    ],
    history: [
      { url: 'https://duckduckgo.com', title: 'DDG', visitedAt: '2026-01-01T00:00:00.000Z' },
      { url: 'data:text/html,hi', title: 'BadHistory', visitedAt: '2026-01-01T00:00:00.000Z' },
    ],
  });

  const restored = parseAndValidateBackup(JSON.stringify(payload));
  assert.equal(restored.ok, true);
  if (restored.ok) {
    assert.equal(restored.data.settings.search.defaultEngine, 'wikipedia');
    assert.equal(restored.data.bookmarks.length, 1);
    assert.equal(restored.data.bookmarks[0].title, 'Cat');
    assert.equal(restored.data.history.length, 1);
    assert.equal(restored.data.history[0].url, 'https://duckduckgo.com');
  }
});

test('getQuickPromptsForTab adapts prompts to tab type', () => {
  const newTabPrompts = getQuickPromptsForTab({ url: INTERNAL_NEWTAB_URL, title: 'New Tab' });
  assert.ok(newTabPrompts.some((p) => p.label === 'Explore Wikipedia'));

  const readerPrompts = getQuickPromptsForTab({
    url: 'https://en.wikipedia.org/wiki/Cat',
    title: 'Cat',
    pageData: {
      url: 'https://en.wikipedia.org/wiki/Cat',
      title: 'Cat',
      sourceType: 'wikipedia',
      textContent: 'A cat is a domestic species.',
      links: [],
    },
  });
  assert.ok(readerPrompts.some((p) => p.label === 'Summarize page'));
});

test('backup roundtrip sanitizes and dedupes Matilda memories', () => {
  const payload = createBackupPayload({
    settings: DEFAULT_SETTINGS,
    bookmarks: [],
    history: [],
    memories: [
      { id: 'm1', text: '  Prefers concise summaries  ', createdAt: '2026-01-01T00:00:00.000Z' },
      { id: 'm2', text: 'prefers concise summaries', createdAt: '2026-01-02T00:00:00.000Z' },
      { id: 'm3', text: 'Writes in Turkish and English', createdAt: '2026-01-03T00:00:00.000Z' },
    ],
  });
  const parsed = parseAndValidateBackup(JSON.stringify(payload));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.memories?.length, 2);
    assert.equal(parsed.data.memories?.[0].text, 'Prefers concise summaries');
  }
});

test('sortTabsPinnedFirst keeps pinned tabs on the left in stable order', () => {
  const tabs = [
    { id: 'a', isPinned: false },
    { id: 'b', isPinned: true },
    { id: 'c', isPinned: false },
    { id: 'd', isPinned: true },
  ];
  assert.deepEqual(
    sortTabsPinnedFirst(tabs).map((t) => t.id),
    ['b', 'd', 'a', 'c']
  );
});

test('markdown exporters and filename slugifier format clean documents', () => {
  assert.equal(slugifyFilename('Hello, World! 2026'), 'hello-world-2026');
  assert.equal(slugifyFilename('***'), 'isibrowser-export');

  const articleMd = formatArticleAsMarkdown({
    url: 'https://en.wikipedia.org/wiki/Cat',
    title: 'Cat',
    pageData: {
      url: 'https://en.wikipedia.org/wiki/Cat',
      title: 'Cat',
      description: 'Domestic feline',
      siteName: 'Wikipedia',
      sourceType: 'wikipedia',
      textContent: 'Cats are small carnivorous mammals.',
      paragraphs: ['Cats are small carnivorous mammals.'],
      links: [
        { label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Cat', subtitle: 'Reference' },
        { label: 'Bad', url: 'javascript:alert(1)' },
      ],
    },
  });
  assert.ok(articleMd.startsWith('# Cat'));
  assert.ok(articleMd.includes('- **Site:** Wikipedia'));
  assert.ok(articleMd.includes('Cats are small carnivorous mammals.'));
  assert.ok(articleMd.includes('[Wikipedia](https://en.wikipedia.org/wiki/Cat)'));
  assert.ok(!articleMd.includes('javascript:'));

  const summaryMd = formatSummaryAsMarkdown(
    'Cat Summary',
    'https://en.wikipedia.org/wiki/Cat',
    'Cats are friendly pets.'
  );
  assert.ok(summaryMd.includes('# Cat Summary'));
  assert.ok(summaryMd.includes('Cats are friendly pets.'));
});
