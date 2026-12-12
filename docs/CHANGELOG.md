# Changelog

All notable changes verified in the current repository are recorded here.

## [Unreleased] — Current Implemented State

### Added
- **Full-Stack Server (`server.ts`)**: Express server on port `3000` with Vite dev middleware, production static serving from `dist/`, `POST /api/matilda/chat` using `@google/genai` (`gemini-4-hydrogen`), `GET /api/search` (Wikipedia OpenSearch & DuckDuckGo Instant Answer), and SSRF-validated `GET /api/browse`.
- **Browser Workspace (`src/App.tsx`, `src/components/BrowserViewport.tsx`, `src/components/LibraryDrawer.tsx`)**: Multi-tab browsing, history navigation stack, smart address bar, bookmarking, history recording, tracking parameter stripping, and keyboard shortcuts (`Ctrl+L`, `Alt+T`, `Alt+W`).
- **Comprehensive Settings View (`src/components/SettingsView.tsx`)**: Four-section `isi://settings` interface covering Search Engine configuration, Matilda TTS/STT speech settings with voice preview, Browser Preferences, and Privacy & Data management.
- **Matilda Assistant (`src/components/MatildaPanel.tsx`, `src/components/MatildaMascot.tsx`)**: `340px` chat sidebar with inline SVG anime mascot (`idle`, `thinking`, `happy`, blinking), 12-step tool-calling loop, Stop control, action logs, inline Yes/No confirmations, and Web Speech API voice input/output.
- **Pure Logic & Unit Tests (`src/utils/browserLogic.ts`, `src/utils/browserLogic.test.ts`)**: `node:test` suite verifying URL resolution, custom `%s` search templates, speech clamping, and SSRF validation.
- **Documentation (`README.md`, `docs/*.md`, `.env.example`)**: Complete repository documentation audited against source code.
