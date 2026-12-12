# Deployment Guide

This guide covers building and running **исиBrowser** in production environments such as Google Cloud Run (AI Studio runtime) or standard Node.js container hosts.

## 1. Supported Hosting Model

**исиBrowser** runs as a single Node.js HTTP server (`server.ts`) listening on `0.0.0.0:3000`:
- Express serves the built React static assets from `dist/` when `NODE_ENV=production`.
- Express also handles `/api/matilda/chat`, `/api/search`, and `/api/browse` on the same origin.

## 2. Production Environment Variables

Configure these variables in your hosting provider's Secrets / Environment configuration:

| Variable | Value | Notes |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Your Gemini API key | Required for Matilda (`/api/matilda/chat`). Never expose with a `VITE_` prefix. |
| `NODE_ENV` | `production` | Required so `server.ts` serves `dist/` instead of starting a Vite dev server. |
| `APP_URL` | `https://your-domain.example` | Optional hosting URL metadata (listed in `.env.example`). |

## 3. Build & Start Process

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Verify TypeScript and unit tests**:
   ```bash
   npm run lint
   npx --yes tsx --test src/utils/browserLogic.test.ts
   ```
3. **Build the frontend bundle**:
   ```bash
   npm run build
   ```
   This runs `vite build`, generating `dist/` (and copying `src/assets` if present via the custom plugin in `vite.config.ts`).
4. **Start the production server**:
   ```bash
   NODE_ENV=production npm start
   ```
   > **Runtime Note:** `package.json` defines `"start": "node server.ts"`. Ensure your container runs **Node.js 22.6+** (which supports native TypeScript execution / type stripping) or run `NODE_ENV=production npx tsx server.ts` on older Node versions.

## 4. Database Setup

No external database provisioning or migration step is required. All user settings, bookmarks, history, and session tab URLs are stored locally in the user's browser `localStorage`.

## 5. Domain & Reverse Proxy Considerations

- Expose port `3000` (hardcoded `PORT = 3000` in `server.ts`).
- Terminate TLS/HTTPS at your platform load balancer (e.g., Cloud Run) so browser Web Speech APIs (`SpeechRecognition` and `speechSynthesis`) and microphone permissions work in production (`https://` origin required by modern browsers).
- Because `/api/browse` makes outbound HTTP(S) requests from the server, ensure your host permits outbound TCP 80/443 egress.
