# Architecture

This document describes the implemented software architecture of **исиBrowser** based on `server.ts`, `src/App.tsx`, and its supporting modules.

## 1. High-Level System Architecture

**исиBrowser** is a full-stack single-process web application:
1. **Frontend (React 19 SPA)** handles tab state, address bar routing, settings UI, bookmarks/history persistence, Web Speech APIs, and Matilda's 12-step tool-execution loop.
2. **Backend (Express 4 in `server.ts`)** exposes three `/api/*` endpoints (`/api/matilda/chat`, `/api/search`, `/api/browse`) and serves either Vite middleware (development) or static files from `dist/` (production) on port `3000`.

```mermaid
flowchart TB
  subgraph Browser["Client Browser (React 19 + Tailwind CSS v4)"]
    App["App.tsx\nTab State, Shortcuts, Agent Loop"]
    Viewport["BrowserViewport.tsx\nNew Tab / Settings / Search / Reader"]
    Settings["SettingsView.tsx\n4-Section Preferences"]
    Library["LibraryDrawer.tsx\nBookmarks & History"]
    MatildaUI["MatildaPanel.tsx & MatildaMascot.tsx\nChat UI, TTS/STT, SVG Mascot"]
    Logic["src/utils/browserLogic.ts\nURL Resolution & Validation"]
    LS[("localStorage\nisibrowser.*.v1")]

    App --> Viewport
    App --> Library
    App --> MatildaUI
    Viewport --> Settings
    App --> Logic
    App <--> LS
  end

  subgraph Server["Node.js + Express (server.ts :3000)"]
    ChatAPI["POST /api/matilda/chat"]
    SearchAPI["GET /api/search"]
    BrowseAPI["GET /api/browse"]
    Vite["Vite Middleware (dev) / dist (prod)"]
  end

  App -->|"JSON fetch"| ChatAPI
  App -->|"JSON fetch"| SearchAPI
  App -->|"JSON fetch"| BrowseAPI
  ChatAPI -->|"@google/genai"| Gemini["Gemini API (gemini-4-hydrogen)"]
  SearchAPI -->|"HTTPS"| WikiSearch["Wikipedia OpenSearch / DuckDuckGo API"]
  BrowseAPI -->|"SSRF-checked HTTPS"| RemoteWeb["Wikipedia REST / Public HTML Pages"]
```

## 2. Frontend Structure

- **Root State Container (`src/App.tsx`)**:
  - Manages `tabs`, `activeTabId`, `settings`, `settingsSection`, `bookmarks`, `history`, `libraryOpen`, `matildaOpen`, `matildaMood`, `matildaBusy`, `matildaStatus`, and `chatEntries`.
  - Uses React refs (`tabsRef`, `activeTabIdRef`, `settingsRef`, `agentAbortRef`, `geminiConversationRef`, `confirmResolversRef`) so Matilda's asynchronous loop always reads up-to-date state without stale closures.
- **Pure Logic Layer (`src/utils/browserLogic.ts`)**:
  - Decouples URL resolution (`resolveAddressInput`), search URL construction (`buildSearchUrl`), settings normalization (`mergeSettings`), custom template checks (`isValidCustomSearchTemplate`), and SSRF validation (`isPublicHttpUrl`) from UI components.
- **View Components (`src/components/`)**:
  - `BrowserViewport.tsx`: Switches rendering based on `tab.url`:
    - `isi://settings` -> `SettingsView`
    - `isi://newtab` -> Start screen with search box, optional engine switcher, and quick links
    - `http(s)://...` -> Loading skeleton, error card with retry/external link, or `LoadedPageData` article/link view.
  - `SettingsView.tsx`: Left navigation rail + four panels (`search`, `speech`, `preferences`, `privacy`) with live URL preview, voice list polling (`speechSynthesis.getVoices()`), and inline confirmation for destructive actions.
  - `MatildaPanel.tsx` & `MatildaMascot.tsx`: `340px` right sidebar with inline SVG mascot (`idle`, `thinking`, `happy`, CSS blink animation), safe JSX text rendering, Web Speech synthesis/recognition integration, and confirmation cards.
  - `LibraryDrawer.tsx`: `288px` (`w-72`) left drawer for searching, opening, and removing bookmarks or browsing history.

## 3. Matilda Agent Execution Flow

Unlike autonomous server-side agents, **исиBrowser** runs the Gemini model server-side (`POST /api/matilda/chat`) while executing browser tools on the client against live React state and the DOM viewport (`viewportRef`).

```mermaid
sequenceDiagram
  participant U as User
  participant A as App.tsx (Client Loop)
  participant S as server.ts (/api/matilda/chat)
  participant G as Gemini (gemini-4-hydrogen)

  U->>A: Send prompt ("Search cats on Wikipedia")
  A->>A: Append tab context + prompt to conversation
  loop Up to 12 steps
    A->>S: POST { contents, responseStyle }
    S->>G: ai.models.generateContent(tools: MATILDA_TOOLS)
    G-->>S: candidateContent + functionCalls (or final text)
    S-->>A: JSON response
    alt functionCalls.length > 0
      A->>A: Execute tool (e.g. search / get_page_elements / click_element)
      A->>A: Append functionResponse parts to conversation
    else Plain text reply
      A-->>U: Render reply, optionally speak via TTS, set mood = happy (2.5s)
    end
  end
```

## 4. Backend Structure (`server.ts`)

`server.ts` is a single Express application file responsible for:
- Parsing JSON bodies up to `2mb`.
- Hosting `/api/matilda/chat`, `/api/search`, and `/api/browse`.
- Dynamically importing Vite's `createServer` in non-production mode (`middlewareMode: true`, `appType: 'spa'`) or serving `dist/index.html` in production mode.

## 5. Authentication & Database Architecture

- **Authentication**: Not implemented. There is no user login, token issuance, or role system.
- **Database**: Not implemented. Persistence relies solely on browser `localStorage` (see [DATABASE.md](DATABASE.md)).
