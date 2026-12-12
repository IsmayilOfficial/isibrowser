# API Reference

All API endpoints are defined in `server.ts` on port `3000`. None of the endpoints currently require user authentication.

---

## 1. `POST /api/matilda/chat`

Sends the current multi-turn Gemini conversation and Matilda's 18 browser-control tool declarations to `gemini-4-hydrogen` via `@google/genai`.

- **Authentication**: None (uses server-side `process.env.GEMINI_API_KEY`).
- **Headers**: `Content-Type: application/json`

### Request Body

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `contents` | `Array<{ role: string; parts: unknown[] }>` | Yes | Non-empty Gemini conversation history including user text, model parts, and `functionResponse` parts. |
| `responseStyle` | `'concise' \| 'balanced' \| 'detailed'` | No | Appends a reply-length instruction to Matilda's system prompt. |

### Example Request

```bash
curl -X POST http://localhost:3000/api/matilda/chat \
  -H "Content-Type: application/json" \
  -d '{
    "responseStyle": "concise",
    "contents": [
      {
        "role": "user",
        "parts": [{ "text": "[Current browser tab: \"New Tab\" at isi://newtab]\nSearch Wikipedia for Alan Turing" }]
      }
    ]
  }'
```

### Success Response (`200 OK`)

```json
{
  "candidateContent": {
    "role": "model",
    "parts": [
      {
        "functionCall": {
          "id": "call_123",
          "name": "search",
          "args": {
            "query": "Alan Turing",
            "engine": "wikipedia"
          }
        }
      }
    ]
  },
  "functionCalls": [
    {
      "id": "call_123",
      "name": "search",
      "args": {
        "query": "Alan Turing",
        "engine": "wikipedia"
      }
    }
  ],
  "text": ""
}
```

### Error Responses

| Status | Condition | Example Body |
| :--- | :--- | :--- |
| `400` | `contents` is missing or empty | `{ "error": "Invalid conversation contents." }` |
| `503` | `GEMINI_API_KEY` not set on server | `{ "error": "GEMINI_API_KEY is not configured in Settings > Secrets." }` |
| `502` | Upstream Gemini SDK/API error | `{ "error": "Gemini request failed." }` |

---

## 2. `GET /api/search`

Executes a web or encyclopedia search query and returns structured results for `BrowserViewport.tsx`.

- **Authentication**: None

### Query Parameters

| Parameter | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `q` | `string` | Yes | — | Non-empty search query string. |
| `engine` | `string` | No | `'duckduckgo'` | Engine identifier (`wikipedia` uses Wikipedia OpenSearch API; other engines query DuckDuckGo Instant Answer API). |

### Example Request

```bash
curl "http://localhost:3000/api/search?q=Alan%20Turing&engine=wikipedia"
```

### Success Response (`200 OK`)

```json
{
  "engine": "wikipedia",
  "query": "Alan Turing",
  "results": [
    {
      "label": "Alan Turing",
      "subtitle": "Wikipedia article",
      "url": "https://en.wikipedia.org/wiki/Alan_Turing"
    }
  ]
}
```

### Error Responses

| Status | Condition | Example Body |
| :--- | :--- | :--- |
| `400` | Missing or blank `q` parameter | `{ "error": "Search query is required." }` |
| `500` | Network/parse failure | `{ "error": "Search failed", "results": [] }` |

---

## 3. `GET /api/browse`

Fetches a public `http` or `https` web page, strips executable/style tags, and returns clean readable text plus up to 25 extracted links. Wikipedia `/wiki/*` URLs are handled via Wikipedia's REST summary API.

- **Authentication**: None
- **Network Protection**: Validates URLs through `isPublicHttpUrl()` both before fetching and after following redirects. Caps response HTML reads at `220,000` characters, text output at `12,000` characters, and request duration at `7s` (`6s` for Wikipedia REST).

### Query Parameters

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `url` | `string` | Yes | Public `http://` or `https://` URL to inspect. |

### Example Request

```bash
curl "http://localhost:3000/api/browse?url=https%3A%2F%2Fen.wikipedia.org%2Fwiki%2FAlan_Turing"
```

### Success Response (`200 OK`)

```json
{
  "url": "https://en.wikipedia.org/wiki/Alan_Turing",
  "title": "Alan Turing",
  "description": "English mathematician and computer scientist (1912–1954)",
  "sourceType": "wikipedia",
  "textContent": "Alan Mathison Turing OBE FRS was an English mathematician...",
  "links": [
    {
      "label": "Open on Wikipedia",
      "url": "https://en.wikipedia.org/wiki/Alan_Turing",
      "subtitle": "External reference page"
    }
  ]
}
```

### Error Responses

| Status | Condition | Example Body |
| :--- | :--- | :--- |
| `400` | Missing, malformed, non-HTTP(S), or private/loopback URL | `{ "error": "Private or loopback addresses cannot be fetched." }` |
| `403` | Redirect resolved to a private/loopback address | `{ "error": "Redirect target is not a public web address." }` |
| `502` | Remote site unreachable or timed out | `{ "error": "Unable to fetch remote page." }` |
