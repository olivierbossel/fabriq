# Proposal

## Why

Drawing intake (change 5) needs a vision model, and workshops differ: some accept a cloud service with their own key, others want everything to stay on the computer. The app must let the user configure either kind, check that a model can do what a task needs, and choose which model serves which task, without ever letting the model compute parts or prices.

## What Changes

- `packages/ai`: provider abstraction over three wire formats:
  - Anthropic Messages;
  - OpenAI-compatible chat completions: OpenAI, Mistral, Ollama, LM Studio, llama.cpp server and any compatible endpoint;
  - Google Gemini `generateContent`.
  
  It covers model listing, text and image prompts and JSON output, and is tested against a fake transport.
- **Capability checks** by probing: a short text round trip, a JSON round trip and an image question with a known answer. Results are stored per model with the date checked.
- **Tasks and routing:** `drawing_intake` (needs vision + JSON) and `extraction` (needs JSON). Each task routes to one provider and model. A route is only usable when the model passed the checks the task needs.
- **Secrets:** API keys are stored in the OS keychain (macOS Keychain, Windows Credential Manager, Secret Service on Linux) by the Rust shell. The Rust shell sends every provider request and adds the key itself, so keys never reach the interface.
- **AI models section:**
  - add, edit and remove providers, with defaults for local servers;
  - enter or replace a key;
  - test the connection and list models;
  - run checks per model;
  - choose a model per task.

## Non-goals

- Reading drawings (change 5), embeddings and retrieval (change 10).
- Usage metering, cost tracking, rate-limit handling beyond reporting the error.
- Downloading or running local models: the user runs Ollama, LM Studio or llama.cpp themselves.
- Streaming responses.

## Capabilities

### New Capabilities
- `ai-providers`: configuring cloud and local model providers, storing their keys securely, checking model capabilities and routing tasks to models.

### Modified Capabilities
- `app-shell`: the AI models section becomes a working settings screen.

## Impact

- `packages/ai`: real implementation plus vitest.
- `apps/desktop/src-tauri`: `keyring` and `reqwest` crates; commands `secret_set`, `secret_delete`, `secret_status`, `ai_http`, `settings_read`, `settings_write`.
- `apps/desktop/src`: AI models screen, platform layer (Tauri or browser preview), translations in four languages.
