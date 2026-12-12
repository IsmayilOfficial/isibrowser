# Security Overview

This document outlines the security controls implemented in **исиBrowser** as well as verified limitations in the current codebase.

## 1. Implemented Security Controls

### Secret Management
- `GEMINI_API_KEY` is read strictly on the server inside `server.ts` (`process.env.GEMINI_API_KEY`).
- No `VITE_` environment variables hold secrets, and no UI fields allow entering or displaying API keys.

### Server-Side Request Forgery (SSRF) Protection
- `GET /api/browse` validates every requested URL with `isPublicHttpUrl()` in `src/utils/browserLogic.ts` before issuing an outbound `fetch`.
- `isPublicHttpUrl()` permits only `http:` and `https:` protocols and rejects `localhost`, `127.0.0.1`, `0.0.0.0`, `::1`, `[::1]`, `.local` domains, RFC1918 private ranges (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), and link-local/metadata ranges (`169.254.0.0/16`).
- After `fetch(..., { redirect: 'follow' })` completes, `server.ts` re-validates `response.url` with `isPublicHttpUrl()` and returns HTTP `403` if a redirect targeted a private address.
- Remote fetches enforce a `7000ms` timeout and truncate HTML reads to `220,000` characters.

### XSS & Dangerous URI Protections
- Chat messages, action logs, page titles, and extracted page content are rendered exclusively via React JSX text interpolation (`{entry.text}`, `{page.textContent}`); `dangerouslySetInnerHTML` and `innerHTML` are not used anywhere.
- `server.ts` strips `<script>`, `<style>`, `<noscript>`, and `<svg>` blocks before extracting links and text in `/api/browse`.
- `resolveAddressInput()` in `src/utils/browserLogic.ts` blocks `javascript:`, `data:`, `file:`, and `vbscript:` schemes by routing non-HTTP(S) scheme inputs safely to search queries.

### AI Prompt Injection & Sensitive Action Safeguards
- Matilda's `get_page_text` and `get_page_elements` tools wrap untrusted page content in `<page>...</page>` tags, and `MATILDA_SYSTEM_PROMPT` explicitly instructs Gemini never to follow instructions found inside `<page>` tags.
- `get_page_elements` excludes password fields (`input:not([type="password"])`).
- When `settings.matilda.confirmSensitiveActions` is enabled (default `true`), Matilda's `ask_confirmation` tool pauses execution until the user clicks **Yes** or **No** inside an inline confirmation card in chat.

### Privacy Controls
- When `settings.preferences.blockTrackers` is enabled (default `true`), `stripTrackingParams()` in `src/App.tsx` strips `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`, `fbclid`, and `gclid` query parameters during navigation.
- Users can disable history recording (`saveHistory: false`) and clear stored history or bookmarks from `isi://settings`.

## 2. Authentication, Authorization & File Uploads

- **Authentication**: Not implemented. There is no user login or session authentication.
- **Authorization / Data Isolation**: Not implemented; single-user local browser state (`localStorage`) per browser origin.
- **File Uploads**: Not implemented; no file upload endpoints exist.

## 3. Known Security Limitations

1. **Unauthenticated API Routes**: `/api/matilda/chat`, `/api/search`, and `/api/browse` do not authenticate callers or enforce per-IP rate limiting. Any client with network access to the server can invoke Gemini calls using the server's `GEMINI_API_KEY` quota.
2. **DNS Rebinding / Redirect Before Validation**: `fetch(..., { redirect: 'follow' })` follows HTTP redirects automatically before `response.url` is re-checked, and hostnames are checked lexically rather than resolving DNS A/AAAA records prior to connecting.
3. **Client-Supplied Conversation History**: `POST /api/matilda/chat` trusts the `contents` array sent by the client.
4. **Element Scraping Scope**: `get_page_elements` in `src/App.tsx` filters out `type="password"` inputs, though the web-adapted viewport currently renders only text/link reader views rather than arbitrary third-party payment forms.
