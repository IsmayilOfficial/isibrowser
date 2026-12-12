# Development Guide

This guide explains how to extend **исиBrowser** safely and consistently with its existing architecture.

## 1. Local Workflow & Checks

Before opening a pull request or finishing a change, run:

```bash
# Type check
npm run lint

# Run unit tests for pure URL/settings/SSRF logic
npx --yes tsx --test src/utils/browserLogic.test.ts

# Verify Vite production build
npm run build
```

## 2. Adding a New Internal Browser Page (`isi://*`)

Internal browser pages are routed by URL prefix inside `src/App.tsx`, `src/utils/browserLogic.ts`, and `src/components/BrowserViewport.tsx`.

1. Define a constant in `src/utils/browserLogic.ts` (for example, `export const INTERNAL_DOWNLOADS_URL = 'isi://downloads';`).
2. Add recognition in `resolveAddressInput()` in `src/utils/browserLogic.ts`.
3. Update `fetchTabContent()` in `src/App.tsx` so navigating to that `isi://` URL sets `isLoading: false` and avoids calling `/api/browse`.
4. Add a conditional branch in `src/components/BrowserViewport.tsx` to render your new component when `tab.url === INTERNAL_DOWNLOADS_URL`.
5. Add unit tests in `src/utils/browserLogic.test.ts` verifying `resolveAddressInput`.

## 3. Creating a Reusable UI Component

1. Place components under `src/components/<ComponentName>.tsx`.
2. Define explicit TypeScript prop interfaces (referencing shared types in `src/types/browser.ts`).
3. Follow the dark-purple palette (`#0b0814`, `#140f24`, `#2e234e`) and accessible native HTML semantics (`<button>`, `<label>`, `<input>`, `aria-label`, `focus-visible`).
4. Never use `innerHTML` or `dangerouslySetInnerHTML` for untrusted web or AI content.

## 4. Adding a New Backend API Endpoint

All backend routes live in `server.ts` inside `startServer()` **before** the Vite / static SPA fallback middleware.

```ts
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});
```

- Always place `/api/*` routes above the `if (!isProduction)` Vite middleware block so Express handles them instead of Vite's SPA fallback.
- Validate query/body inputs explicitly and keep any secrets (such as `process.env.GEMINI_API_KEY`) strictly on the server.

## 5. Adding a New Browser Setting

1. Add the field to the corresponding interface in `src/types/browser.ts`.
2. Add a safe default value to `DEFAULT_SETTINGS` and sanitization/clamping logic to `mergeSettings()` in `src/utils/browserLogic.ts`.
3. Add the UI control in `src/components/SettingsView.tsx` under the appropriate section (`search`, `speech`, `preferences`, or `privacy`).
4. Consume the new setting from `settings` or `settingsRef.current` inside `src/App.tsx` or `BrowserViewport.tsx`.
5. Add a test case to `src/utils/browserLogic.test.ts` verifying `mergeSettings()` handles invalid/missing values for the new field.

## 6. Adding a New Tool for Matilda

1. Declare the tool schema in `MATILDA_TOOLS` inside `server.ts` using `Type` from `@google/genai`.
2. Implement the client-side execution branch inside `executeMatildaTool()` in `src/App.tsx`, adding a human-readable label to `actionLabels`.
3. Return `{ ok: true, ... }` or `{ ok: false, error: '...' }` so Gemini receives accurate tool feedback.
4. If the tool performs a destructive or sensitive action, call `requestUserConfirmation(...)` before executing.

## 7. Modifying Data Persistence

Because there is no backend database, client state lives in `localStorage` (`src/App.tsx`). If you introduce a breaking change to stored array structures (`bookmarks` or `history`), increment the version suffix on the corresponding key in `STORAGE_KEYS` (e.g., `isibrowser.bookmarks.v2`) or migrate on load.
