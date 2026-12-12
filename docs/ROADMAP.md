# Roadmap

## Completed Features

- **Core Browser Workspace (`src/App.tsx`, `src/components/BrowserViewport.tsx`)**
  - Multi-tab strip with add, switch, close, auto-new-tab on last tab close, loading indicator, and `Standard` / `Compact` density.
  - Toolbar with Back, Forward, Reload, conditional Home button, smart address bar, Bookmark toggle, Library drawer, Settings shortcut, and Matilda panel toggle.
  - Bookmarks and History persistence in `localStorage` with filterable `LibraryDrawer`.
- **Comprehensive Settings View (`src/components/SettingsView.tsx`)**
  - **Search Engine**: DuckDuckGo, Google, YouTube, Wikipedia, Bing, Ecosia, or custom `%s` URL template with live URL preview and new-tab behavior toggles.
  - **Matilda & Speech**: TTS toggle, auto-speak toggle, system voice selector, speech rate/pitch/volume sliders with live preview button, STT voice command toggle, recognition language, auto-send voice toggle, reply length (`concise` / `balanced` / `detailed`), and sensitive action confirmation toggle.
  - **Browser Preferences**: Startup behavior (`newtab`, `restore`, `specific`), Home button visibility and destination, purple accent palette (`Royal Violet`, `Midnight Plum`, `Berry Orchid`), tab strip density, and link/New Tab toggles.
  - **Privacy & Data**: Save history toggle, URL tracking parameter stripping, and inline-confirmed clear history, clear bookmarks, and reset defaults actions.
- **Matilda AI Assistant (`server.ts`, `src/components/MatildaPanel.tsx`, `src/components/MatildaMascot.tsx`)**
  - Server-side Gemini `gemini-4-hydrogen` integration via `@google/genai` with 18 browser-control tools and up to 12-step agent loops.
  - Inline SVG mascot with blinking, `idle`, `thinking`, and `happy` states, Stop button, action log, and Yes/No confirmation cards.
- **Automated Logic Tests (`src/utils/browserLogic.test.ts`)**
  - Unit tests covering address resolution, custom search templates, speech parameter clamping, and SSRF validation.

## Currently Not Implemented / Gaps

- **User Authentication & Cloud Sync**: Persist settings, bookmarks, and history per user account (e.g., via Firebase Auth + Firestore) instead of browser-only `localStorage`.
- **Rate Limiting on `/api/*`**: Add request throttling and input payload limits on `/api/matilda/chat` and `/api/browse`.
- **Integration / E2E Test Scripts in `package.json`**: Add a formal `"test"` script in `package.json` wrapping `tsx --test`.

## Future Feature Ideas

1. **Downloads Manager**: Track file downloads with progress indicators and local save actions.
2. **Enhanced Content Filtering**: Domain-level tracker and ad-blocking rules beyond URL query parameter stripping.
3. **Full Desktop Electron Packaging**: Package the React workspace or native `WebContentsView` shell as an installable Windows desktop bundle.
4. **Rich Media & Video Embeds**: Support embedded video previews for YouTube search results inside the web viewport.
5. **Custom Keyboard Shortcut Editor**: Allow remapping `Ctrl+L`, `Alt+T`, and `Alt+W` inside `isi://settings`.
