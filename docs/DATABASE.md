# Data Storage & Persistence

## 1. Overview

**исиBrowser does not currently use a relational or NoSQL database.** There are no database servers, ORM schemas (such as Prisma or Drizzle), SQL files, or migration scripts in this repository.

All persistent user data is stored client-side in the browser's `window.localStorage` by `src/App.tsx`.

## 2. `localStorage` Keys & Schemas

| Key | TypeScript Type (`src/types/browser.ts`) | Retention / Limits | Purpose |
| :--- | :--- | :--- | :--- |
| `isibrowser.settings.v1` | `BrowserSettings` | Persistent until reset | Stores Search Engine, Matilda Speech, Browser Preferences, and Privacy settings. |
| `isibrowser.bookmarks.v1` | `BookmarkItem[]` | Unbounded array | Stores user-saved page bookmarks. |
| `isibrowser.history.v1` | `HistoryItem[]` | Capped at `300` entries | Stores visited external URLs (when `saveHistory` is `true`). |
| `isibrowser.session.v1` | `string[]` | Overwritten on tab change | Stores currently open tab URLs for `startupBehavior: "restore"`. |

## 3. Data Structures

### `BrowserSettings` (`isibrowser.settings.v1`)

Normalized on load by `mergeSettings()` in `src/utils/browserLogic.ts` so missing or out-of-range values fall back safely to `DEFAULT_SETTINGS`.

- **`search` (`SearchSettings`)**:
  - `defaultEngine`: `'duckduckgo' | 'google' | 'youtube' | 'wikipedia' | 'bing' | 'ecosia' | 'custom'` (default: `'duckduckgo'`)
  - `customEngineName`: `string` (max 40 chars, default: `'Custom Search'`)
  - `customEngineUrl`: `string` (validated to be `http(s)` containing `%s`)
  - `openSearchInNewTab`: `boolean` (default: `false`)
  - `showSearchSuggestions`: `boolean` (default: `true`)
- **`matilda` (`MatildaSpeechSettings`)**:
  - `ttsEnabled`: `boolean` (default: `true`)
  - `autoSpeakReplies`: `boolean` (default: `false`)
  - `voiceURI`: `string` (default: `""`, meaning system default voice)
  - `rate`: `number` (clamped `0.6`–`1.8`, default: `1.0`)
  - `pitch`: `number` (clamped `0.7`–`1.5`, default: `1.05`)
  - `volume`: `number` (clamped `0.0`–`1.0`, default: `0.9`)
  - `sttEnabled`: `boolean` (default: `true`)
  - `recognitionLang`: `string` (default: `'auto'`)
  - `autoSubmitVoice`: `boolean` (default: `false`)
  - `responseStyle`: `'concise' | 'balanced' | 'detailed'` (default: `'concise'`)
  - `confirmSensitiveActions`: `boolean` (default: `true`)
- **`preferences` (`BrowserPreferences`)**:
  - `startupBehavior`: `'newtab' | 'restore' | 'specific'` (default: `'newtab'`)
  - `startupUrl`: `string` (default: `'https://en.wikipedia.org'`)
  - `showHomeButton`: `boolean` (default: `true`)
  - `homeUrl`: `string` (default: `'isi://newtab'`)
  - `openLinksInNewTab`: `boolean` (default: `false`)
  - `showQuickLinksOnNewTab`: `boolean` (default: `true`)
  - `tabDensity`: `'standard' | 'compact'` (default: `'standard'`)
  - `themeAccent`: `'royal' | 'plum' | 'berry'` (default: `'royal'`)
  - `saveHistory`: `boolean` (default: `true`)
  - `blockTrackers`: `boolean` (default: `true`)

### `BookmarkItem` (`isibrowser.bookmarks.v1`)

| Field | Type | Constraints |
| :--- | :--- | :--- |
| `url` | `string` | Unique per bookmark check (`bookmarks.some(b => b.url === tab.url)`); internal `isi://` URLs are excluded. |
| `title` | `string` | Page title or URL fallback. |
| `createdAt` | `string` | ISO-8601 timestamp (`new Date().toISOString()`). |

### `HistoryItem` (`isibrowser.history.v1`)

| Field | Type | Constraints |
| :--- | :--- | :--- |
| `url` | `string` | Skips `isi://` URLs; consecutive duplicate visits update the top entry's timestamp/title instead of duplicating. |
| `title` | `string` | Page title or URL fallback. |
| `visitedAt` | `string` | ISO-8601 timestamp. Array sliced to max `300` entries. |

## 4. Migrations & Limitations

- **Schema Evolution**: Handled defensively at runtime via `mergeSettings()` rather than SQL migrations. Adding a new setting field with a default in `DEFAULT_SETTINGS` automatically upgrades existing `localStorage` payloads.
- **Limitations**: Data is bound to a single browser profile/origin, is not synced across devices, and is cleared if the user clears browser site data.
