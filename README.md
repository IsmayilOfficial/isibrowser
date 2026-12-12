# исиBrowser

**Your web workspace, guided by Matilda.**

**исиBrowser** is a full-stack React + Express web browser workspace featuring a dark-purple multi-tab interface, configurable search and speech settings, local bookmarks and browsing history, and **Matilda**—a server-backed Gemini AI assistant with multi-step browser tool calling.

> **Documentation Scope Note:** This documentation strictly reflects the **исиBrowser** codebase currently implemented in this repository. Modules such as relational database persistence, user authentication, Idea Vault workflows, and native Electron desktop packaging are not present in this repository and are explicitly marked as unimplemented where applicable.

---

## Table of Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Installation Guide](#installation-guide)
- [Environment Configuration](#environment-configuration)
- [Available Commands](#available-commands)
- [API Overview](#api-overview)
- [Data Storage](#data-storage)
- [AI Integration (Matilda)](#ai-integration-matilda)
- [Security](#security)
- [Deployment](#deployment)
- [Development Guide](#development-guide)
- [Troubleshooting](#troubleshooting)
- [Roadmap](#roadmap)
- [Additional Documentation](#additional-documentation)
- [License and Contribution](#license-and-contribution)

---

## Features

### Implemented Features

| Area | Implemented Capabilities |
| :--- | :--- |
| **Multi-Tab Workspace** | Create (`+`), switch, and close browser tabs; automatic fresh `New Tab` creation when closing the last tab; live loading spinners and page titles; `Standard` and `Compact` tab strip density (`src/App.tsx`). |
| **Navigation & Smart Address Bar** | Back, Forward, Reload, conditional Home button, URL normalization (`https://` auto-prefix for domain-like inputs, `http://` for `localhost`), internal `isi://newtab` and `isi://settings` routes, and fallback search via the configured default search engine (`src/utils/browserLogic.ts`). |
| **Web Reader & Live Search** | Server-proxied search (`GET /api/search`) supporting Wikipedia OpenSearch and DuckDuckGo Instant Answer APIs, plus SSRF-checked public web page reader (`GET /api/browse`) supporting Wikipedia REST summaries and HTML text/link extraction (`server.ts`, `src/components/BrowserViewport.tsx`). |
| **Matilda AI Assistant Panel** | Toggleable `340px` right-side panel with an inline SVG anime mascot (`idle`, `thinking`, `happy`, blinking animations), safe React text chat bubbles, real-time action log, `Stop` cancellation, `Reset` conversation, inline `Yes`/`No` confirmation cards, and up to 12-step Gemini function-calling loops (`src/components/MatildaPanel.tsx`, `src/components/MatildaMascot.tsx`). |
| **Speech & Voice Controls** | Browser Web Speech API text-to-speech (`window.speechSynthesis`) playback on Matilda messages (with auto-speak option) and optional speech-to-text microphone input (`SpeechRecognition` / `webkitSpeechRecognition`) when supported by the host browser. |
| **Comprehensive Settings (`isi://settings`)** | Four-section settings interface (`src/components/SettingsView.tsx`): **Search Engine** (DuckDuckGo, Google, YouTube, Wikipedia, Bing, Ecosia, or custom `%s` URL template), **Matilda & Speech** (TTS voice, rate, pitch, volume, voice preview test, STT language, auto-send, reply style, sensitive action confirmation), **Browser Preferences** (startup behavior, Home button, purple accent palette, tab density, quick links), and **Privacy & Data** (history toggle, tracking parameter stripping, clear data/reset defaults). |
| **Bookmarks & History** | Toolbar bookmark star toggle, slide-over Library drawer with live text filter, bookmark deletion, and history clearing backed by `localStorage` (`src/components/LibraryDrawer.tsx`). |
| **Keyboard Shortcuts** | `Ctrl+L` / `Cmd+L` focuses and selects the address bar; `Alt+T` opens a new tab; `Alt+W` closes the active tab. |

### Not Implemented / Planned

- **User Authentication & Accounts**: No login, registration, session cookies, or multi-user access control exists.
- **Database & Migrations**: No PostgreSQL, SQLite, Prisma, Drizzle, or Firebase database exists; all state is browser-local via `localStorage`.
- **Native Desktop (`WebContentsView`) Runtime**: No Electron `main.js` or `preload.js` files exist in this repository; browsing is rendered in the React web viewport via `/api/browse` and `/api/search`.

---

## Screenshots

### Start Page & Matilda AI Panel

Multi-tab dark-purple workspace with the configurable New Tab search box, quick engine switcher, and Matilda's `340px` assistant panel featuring voice controls and inline SVG mascot.

![исиBrowser Start Page and Matilda Assistant Panel](docs/screenshots/new-tab-workspace.png)

### Live Search & Page Reader

Address bar queries automatically route through the user's configured default search engine (shown here with Wikipedia OpenSearch results).

![исиBrowser Wikipedia Search Results](docs/screenshots/wikipedia-search-results.png)

### Settings — Default Search Engine (`isi://settings`)

Configure DuckDuckGo, Google, YouTube, Wikipedia, Bing, Ecosia, or a custom `%s` URL template with a live address bar preview.

![исиBrowser Default Search Engine Settings](docs/screenshots/settings-search-engine.png)

### Settings — Matilda & Speech Controls

Adjust Matilda's system voice, speech rate, pitch, volume, voice preview playback, speech-recognition language, reply length, and sensitive-action confirmation prompts.

![исиBrowser Matilda and Speech Settings](docs/screenshots/settings-speech.png)

### Settings — Browser Preferences

Customize startup behavior, Home button destination, purple accent palette (`Royal Violet`, `Midnight Plum`, `Berry Orchid`), and tab strip density.

![исиBrowser Preferences Settings](docs/screenshots/settings-preferences.png)

---

## Technology Stack

| Layer | Technology | Version (`package.json`) | Purpose |
| :--- | :--- | :--- | :--- |
| **Frontend UI** | React & React DOM | `^19.0.1` | Component rendering, browser tab state, and agent loop orchestration. |
| **Styling** | Tailwind CSS + `@tailwindcss/vite` | `^4.3.3` | Utility-first styling, dark-purple theme variables, and custom variants. |
| **Icons** | `lucide-react` | `^0.546.0` | Toolbar, settings navigation, drawer, and chat action icons. |
| **Animations** | `motion` | `^12.23.24` | Installed animation library (current CSS keyframes drive mascot animations). |
| **Build & Bundler** | Vite + `@vitejs/plugin-react` | `^8.3.0` / `^6.1.1` | Client bundling and Vite dev middleware integration. |
| **Backend Server** | Express (`server.ts`) | `^4.21.2` | HTTP API routes (`/api/matilda/chat`, `/api/search`, `/api/browse`) and SPA serving. |
| **AI SDK** | `@google/genai` | `^3.9.0` | Server-side Gemini `gemini-4-hydrogen` integration with function declarations. |
| **Language & Runtime** | TypeScript & `tsx` | `^7.0.2` / `^4.21.0` | Type checking (`tsc --noEmit`), TypeScript execution for `server.ts` and `node:test`. |
| **Environment** | `dotenv` | `^17.2.3` | Loads `.env` variables into `server.ts`. |

---

## Architecture

**исиBrowser** runs as a single Node.js HTTP server (`server.ts`) listening on port `3000`. In development, Express mounts Vite in middleware mode; in production, Express serves the static bundle from `dist/`.

```mermaid
flowchart LR
  User["User Browser (React SPA)"] -->|"UI State & localStorage"| Storage["Browser localStorage\n(settings, bookmarks, history, session)"]
  User -->|"POST /api/matilda/chat"| Server["Express Server (server.ts :3000)"]
  User -->|"GET /api/search & /api/browse"| Server
  Server -->|"@google/genai (GEMINI_API_KEY)"| Gemini["Google Gemini API\n(gemini-4-hydrogen)"]
  Server -->|"SSRF-checked HTTPS fetch"| Web["Public Web / Wikipedia / DuckDuckGo"]
```

For full architectural details, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Project Structure

```text
.
├── .env.example                 # Template of environment variables (no secrets)
├── .gitignore                   # Git exclusions (node_modules, dist, .env*, logs)
├── index.html                   # HTML shell, font imports (Plus Jakarta Sans, DM Sans, JetBrains Mono)
├── metadata.json                # Applet metadata (name, microphone permission, Gemini server capability)
├── package.json                 # Dependencies and npm scripts
├── server.ts                    # Express server, Vite middleware, Gemini proxy, /api/search, /api/browse
├── tsconfig.json                # TypeScript compiler options (ES2022, bundler resolution, noEmit)
├── vite.config.ts               # Vite configuration with React, Tailwind v4, and src/assets copy plugin
├── docs/                        # Detailed project documentation
│   ├── API.md                   # Complete API reference
│   ├── ARCHITECTURE.md          # System, frontend, and agent-loop architecture
│   ├── CHANGELOG.md             # Recorded codebase changes
│   ├── DATABASE.md              # Client-side localStorage persistence schema
│   ├── DEPLOYMENT.md            # Build and hosting operational guide
│   ├── DEVELOPMENT.md           # Developer onboarding and extension recipes
│   ├── ROADMAP.md               # Implemented vs. future roadmap
│   ├── SECURITY.md              # Security controls, SSRF checks, and known limitations
│   └── screenshots/             # Verified UI screenshots referenced in README.md
└── src/
    ├── App.tsx                  # Root browser shell, tab/history/bookmark state, Matilda 12-step loop
    ├── index.css                # Tailwind v4 setup, theme accent variables, mascot keyframe animations
    ├── main.tsx                 # React 19 entry point
    ├── components/
    │   ├── BrowserViewport.tsx  # Renders New Tab, SettingsView, Search Results, and Web Page Reader
    │   ├── LibraryDrawer.tsx    # Slide-over Bookmarks & History drawer with filtering
    │   ├── MatildaMascot.tsx    # Inline SVG anime mascot with idle/thinking/happy & blink states
    │   ├── MatildaPanel.tsx     # 340px AI chat sidebar, voice input/output, confirmation cards
    │   └── SettingsView.tsx     # Four-section Settings UI (isi://settings)
    ├── types/
    │   └── browser.ts           # Shared TypeScript interfaces for settings, tabs, pages, and chat
    └── utils/
        ├── browserLogic.ts      # Pure URL resolution, search engine builders, settings merge, SSRF check
        └── browserLogic.test.ts # Node built-in unit tests (node:test)
```

---

## Installation Guide

1. **Prerequisites**
   - **Node.js** 20+ (tested with `@types/node` `^22.14.0`; Node 22.6+ or `tsx` required to run `.ts` files).
   - **npm** (or `bun`, as a `bun.lock` file is present).
   - A **Google Gemini API key** for Matilda chat functionality.

2. **Obtain the Source Code**
   Clone or extract the repository into a local directory and open a terminal in the project root.

3. **Install Dependencies**
   ```bash
   npm install
   ```

4. **Configure Environment Variables**
   Copy `.env.example` to `.env` and set your Gemini API key:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and replace `MY_GEMINI_API_KEY` with your real key.

5. **Database / Migrations**
   No external database setup or migration step is required; client state persists automatically in `localStorage`.

6. **Start the Development Server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

7. **Build and Run in Production**
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

---

## Environment Configuration

All variables below are verified against `server.ts`, `vite.config.ts`, and `.env.example`:

| Variable | Used In | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | `server.ts` | Yes (for Matilda) | — | Server-side API key passed to `GoogleGenAI`. Never exposed to the browser. |
| `NODE_ENV` | `server.ts` | No | `development` | When `"production"`, serves static files from `dist/` instead of Vite middleware. |
| `DISABLE_HMR` | `vite.config.ts` | No | `false` | When `"true"`, disables Vite HMR and file watching. |
| `APP_URL` | `.env.example` | No | — | Hosting URL placeholder provided by AI Studio; not currently referenced in source code. |

---

## Available Commands

Verified directly against `package.json`:

| Command | Underlying Script | Purpose |
| :--- | :--- | :--- |
| `npm run dev` | `tsx server.ts` | Starts Express + Vite dev middleware on port `3000`. |
| `npm run build` | `vite build` | Bundles the React frontend into `dist/`. |
| `npm start` | `node server.ts` | Starts `server.ts` directly with Node.js (intended for Node 22+ TypeScript execution). |
| `npm run preview` | `vite preview` | Previews the Vite `dist/` bundle without Express API routes. |
| `npm run lint` | `tsc --noEmit` | Runs TypeScript type checking across the project. |
| `npm run clean` | `rm -rf dist server.js` | Removes build artifacts. |

**Unit Tests (CLI):** `package.json` does not define a `"test"` script; run the `node:test` suite directly with `tsx`:

```bash
npx --yes tsx --test src/utils/browserLogic.test.ts
```

---

## API Overview

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/matilda/chat` | None | Forwards conversation history and browser tool declarations to Gemini `gemini-4-hydrogen`. |
| `GET` | `/api/search` | None | Queries Wikipedia OpenSearch or DuckDuckGo Instant Answer API. |
| `GET` | `/api/browse` | None | SSRF-validated reader for public `http(s)` pages and Wikipedia article summaries. |

See [docs/API.md](docs/API.md) for full request/response schemas and `curl` examples.

---

## Data Storage

This application has **no SQL or NoSQL database**. Bookmarks, browsing history, open session tab URLs, and all Settings are persisted in browser `localStorage` under `isibrowser.*.v1` keys. See [docs/DATABASE.md](docs/DATABASE.md) for exact key schemas.

---

## AI Integration (Matilda)

- **Model & Provider**: Google Gemini (`gemini-4-hydrogen`) accessed exclusively server-side via `@google/genai` in `server.ts`.
- **Tool Calling Loop**: `src/App.tsx` drives a multi-step agent loop (up to `12` steps per prompt) supporting `18` tools (`open_url`, `new_tab`, `close_tab`, `switch_tab`, `list_tabs`, `go_back`, `go_forward`, `reload`, `search`, `bookmark_page`, `open_settings`, `get_page_text`, `get_page_elements`, `click_element`, `type_into_element`, `scroll`, `wait`, `ask_confirmation`).
- **Context & Privacy**: Each user message prepends active tab title/URL and default search engine name. Visible page text (`max 12,000` chars) and element lists are wrapped in `<page>` tags and excluded from password fields (`input:not([type="password"])`).
- **Error Handling**: Missing `GEMINI_API_KEY` returns HTTP `503`; upstream failures return HTTP `502` and surface honestly in Matilda's chat log.

---

## Security

Key implemented controls (detailed in [docs/SECURITY.md](docs/SECURITY.md)):
- `GEMINI_API_KEY` remains strictly on the Express server.
- `isPublicHttpUrl` blocks `localhost`, loopback (`127.0.0.1`, `::1`), link-local (`169.254.0.0/16`), and RFC1918 private networks before and after redirects on `/api/browse`.
- `resolveAddressInput` rejects `javascript:`, `data:`, `file:`, and `vbscript:` schemes.
- React JSX renders all chat messages and scraped text safely without `dangerouslySetInnerHTML`.

---

## Deployment

Build the frontend (`npm run build`) and run `NODE_ENV=production` on port `3000` (e.g., Cloud Run or any Node 22+ container). See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for step-by-step instructions and `start` script notes.

---

## Development Guide

For step-by-step guides on adding settings sections, Matilda tools, API routes, and running tests, see [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

---

## Troubleshooting

- **`503 GEMINI_API_KEY is not configured`**: Ensure `GEMINI_API_KEY` is set in `.env` or your environment/Secrets panel, then restart the server.
- **Voice Input button hidden**: `MatildaPanel.tsx` only renders the microphone button when `settings.matilda.sttEnabled` is `true` and the host browser exposes `SpeechRecognition` or `webkitSpeechRecognition` (supported in Chromium-based browsers).
- **Audio preview silent in Settings**: Some headless or sandboxed browsers lack OS speech synthesis voices (`window.speechSynthesis.getVoices()` returns empty).
- **`/api/browse` fails on a site**: Sites that block automated fetches or require client-side JavaScript rendering may return minimal text or HTTP errors; use **Open Original** to view the site directly.
- **`npm start` fails on older Node versions**: `package.json` uses `"start": "node server.ts"`. Node.js `< 22.6` without TypeScript stripping support requires `npx tsx server.ts`.

---

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md) for completed features, current limitations, and potential future enhancements.

---

## Additional Documentation

- [Architecture Guide](docs/ARCHITECTURE.md)
- [Data Storage (Client Persistence)](docs/DATABASE.md)
- [API Reference](docs/API.md)
- [Development Guide](docs/DEVELOPMENT.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Security Overview](docs/SECURITY.md)
- [Roadmap](docs/ROADMAP.md)
- [Changelog](docs/CHANGELOG.md)

---

## License and Contribution

No `LICENSE` file or `"license"` field in `package.json` exists in this repository (`package.json` currently sets `"private": true`). **The software license has not yet been specified.**

Contributions should follow the TypeScript checks (`npm run lint`), pure-logic unit tests (`npx --yes tsx --test src/utils/browserLogic.test.ts`), and production build check (`npm run build`) described in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).
