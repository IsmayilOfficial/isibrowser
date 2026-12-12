import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  INTERNAL_NEWTAB_URL,
  INTERNAL_SETTINGS_URL,
  buildSearchUrl,
  isPublicHttpUrl,
  isValidCustomSearchTemplate,
  mergeSettings,
  resolveAddressInput,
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

test('mergeSettings clamps speech parameters within safe bounds', () => {
  const merged = mergeSettings({
    matilda: {
      ...DEFAULT_SETTINGS.matilda,
      rate: 9.5,
      pitch: 0.1,
      volume: -2,
    },
  });
  assert.equal(merged.matilda.rate, 1.8);
  assert.equal(merged.matilda.pitch, 0.7);
  assert.equal(merged.matilda.volume, 0);
});

test('isPublicHttpUrl blocks private and loopback addresses', () => {
  assert.equal(isPublicHttpUrl('https://en.wikipedia.org/wiki/Cat').valid, true);
  assert.equal(isPublicHttpUrl('http://127.0.0.1:3000').valid, false);
  assert.equal(isPublicHttpUrl('http://169.254.169.254/latest/meta-data/').valid, false);
  assert.equal(isPublicHttpUrl('file:///etc/passwd').valid, false);
});
