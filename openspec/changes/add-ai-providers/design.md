# Design

## Transport and keys
`packages/ai` never touches the network. It builds requests and parses responses; a `Transport` sends them. A request names its provider and the auth scheme (`bearer`, `x-api-key`, `x-goog-api-key`, `none`). In the desktop app the transport is the Rust command `ai_http`. That command reads the key for that provider from the keychain (service `ch.timbr.desktop`, account `provider:<id>`), adds the header and performs the request with reqwest. Running requests from Rust also avoids CORS, which several providers do not allow for browser origins.

In the browser preview (`pnpm dev:web`) keys live in memory for the session only and requests use `fetch`. Some cloud providers refuse browser origins there; the preview reports that error as is.

## Wire formats
- **Anthropic:**
  - `POST {base}/v1/messages`, header `anthropic-version: 2023-06-01`;
  - images as base64 `image` blocks;
  - JSON is requested by instruction and validated after parsing;
  - models from `GET /v1/models`.
- **OpenAI-compatible:**
  - `POST {base}/chat/completions`;
  - images as `image_url` data URLs;
  - JSON via `response_format: {type: "json_object"}`;
  - models from `GET {base}/models`.

  Base URL defaults:

  | Provider | Base URL |
  |---|---|
  | OpenAI | `https://api.openai.com/v1` |
  | Mistral | `https://api.mistral.ai/v1` |
  | Ollama | `http://localhost:11434/v1` |
  | LM Studio | `http://localhost:1234/v1` |
  | llama.cpp | `http://localhost:8080/v1` |
- **Google:**
  - `POST {base}/models/{model}:generateContent` with `x-goog-api-key`;
  - images as `inline_data`;
  - JSON via `generationConfig.responseMimeType = "application/json"`;
  - models from `GET {base}/models`.

  The base URL defaults to `https://generativelanguage.googleapis.com/v1beta`.

## Capability probes
Probes rather than a model list, because local model names are free-form and new cloud models appear monthly.

| Probe | Prompt | Passes when |
|---|---|---|
| `text` | "Reply with the single word: ready" | The response contains "ready" |
| `json` | Return `{"sum": 2+3}` as JSON | The parsed response has `sum === 5` |
| `vision` | A generated 64×64 PNG, solid red, embedded in the code: "What colour fills this image? One word." | The response contains "red" |

A failed request counts as a failed probe and keeps the error text.

## Settings storage
Non-secret settings are a versioned JSON document `ai.json` in the app config directory, written by the Rust commands `settings_read`/`settings_write`. It holds providers, probe results and routes. The browser preview uses localStorage. Later, project storage (change 7) keeps its own SQLite database; settings stay in JSON.

## Routing
`resolveRoute(settings, task)` returns the route, or a coded reason why there is none: `no_route`, `provider_missing`, `missing_key`, `not_checked`, `capability_failed`. The UI translates these codes like engine messages.
