# ai-providers Specification

## Purpose
Lets the workshop configure cloud and local AI model providers, keeps their keys secret, checks what each model can do, and routes each AI task to a chosen model.

## Requirements

### Requirement: Provider configuration
The application SHALL support these provider kinds:

| Kind | Type | Default base URL |
|---|---|---|
| Anthropic | cloud | — |
| OpenAI | cloud | — |
| Mistral | cloud | — |
| Google | cloud | — |
| On this computer (built-in) | local | `http://timbr.local/v1` (fixed) |
| Ollama | local | `http://localhost:11434/v1` |
| LM Studio | local | `http://localhost:1234/v1` |
| llama.cpp server | local | `http://localhost:8080/v1` |
| OpenAI-compatible | custom | — (the user enters it) |

Each provider SHALL have a name and an editable base URL, except the built-in provider, which SHALL exist at most once, SHALL be created by the application when a local model is installed and SHALL not be removable or editable. Providers SHALL be managed on Settings › AI models: cloud services apart, and external local servers (Ollama, LM Studio, llama.cpp, OpenAI-compatible) under Advanced. Settings files written before the built-in kind existed SHALL still load unchanged.

#### Scenario: Adding a local provider
- **WHEN** the user adds an Ollama provider
- **THEN** its base URL is `http://localhost:11434/v1` and no key is asked for

#### Scenario: Listing models
- **WHEN** the user tests the connection of a reachable provider
- **THEN** the application lists the models the provider reports

#### Scenario: Unreachable provider
- **WHEN** the provider cannot be reached or rejects the key
- **THEN** the application shows the error and the HTTP status, and no models

#### Scenario: Built-in provider
- **WHEN** the first local model is installed
- **THEN** one "On this computer" provider with base URL `http://timbr.local/v1` exists and the task routes offer the installed models

### Requirement: Secret keys
API keys SHALL be stored in the operating system's credential store and SHALL never be written to settings files, logs or quotes. The interface SHALL only know whether a key is set. Requests to a provider SHALL carry its key, added outside the interface.

#### Scenario: Key saved
- **WHEN** the user enters a key for an OpenAI provider and saves
- **THEN** the key is in the OS credential store, `ai.json` contains no key, and the provider shows "Key saved"

#### Scenario: Provider removed
- **WHEN** the user removes a provider
- **THEN** its key is deleted from the credential store

### Requirement: Capability checks
The application SHALL check a model by probing it for text, JSON output, image understanding and embeddings. It SHALL store each probe's result, error text and the date checked. The embedding probe SHALL pass when the model returns one vector of the same non-zero length for each of two texts. For a provider without an embeddings API (Anthropic) the embedding probe SHALL fail without sending a request, with a message that says so.

#### Scenario: Vision probe
- **WHEN** a model is checked and answers "Red" about the red test image
- **THEN** the model is recorded as passing the vision check

#### Scenario: Text-only model
- **WHEN** a text-only model fails or rejects the image probe
- **THEN** the model is recorded as failing the vision check with the error text, and still passing text and JSON if those succeeded

#### Scenario: Embedding model
- **WHEN** `bge-m3` on Ollama is checked
- **THEN** it passes the embedding check and the result is stored with the other checks

#### Scenario: Anthropic has no embeddings
- **WHEN** an Anthropic model is checked
- **THEN** the embedding check fails with "Anthropic has no embeddings API" and no embedding request is sent

### Requirement: Task routing
The application SHALL define the tasks `drawing_intake` (requires vision and JSON), `extraction` (requires JSON) and `embedding` (requires embedding). Each task SHALL be routable to one provider and model. A route SHALL only be usable when the provider exists, its key is set if it is a cloud provider, and the model passed every check the task requires. Otherwise the application SHALL report a coded reason.

#### Scenario: Usable route
- **WHEN** `drawing_intake` routes to a model that passed vision and JSON checks
- **THEN** the route is usable

#### Scenario: Unchecked model
- **WHEN** `drawing_intake` routes to a model that has not been checked
- **THEN** the route is not usable with reason `not_checked`

#### Scenario: Missing capability
- **WHEN** `drawing_intake` routes to a model that failed the vision check
- **THEN** the route is not usable with reason `capability_failed`

#### Scenario: Embedding route
- **WHEN** `embedding` routes to `bge-m3` on Ollama after it passed the embedding check
- **THEN** the route is usable and the library indexes jobs with that model

### Requirement: AI only proposes
Model output SHALL only be used as a proposal for a design or for extracted data. Parts, costs and prices SHALL always be computed by the engine.

#### Scenario: Price never from a model
- **WHEN** any AI task returns a value named price or cost
- **THEN** the value is ignored by quoting; the engine computes price and cost

### Requirement: Embedding requests
The application SHALL request embeddings with the provider's own API: `POST /embeddings` with `{ model, input: [texts] }` for OpenAI-compatible providers (OpenAI, Mistral, Ollama, LM Studio, llama.cpp, custom), `batchEmbedContents` for Google, and SHALL return one vector per input text in input order.

#### Scenario: OpenAI-compatible answer out of order
- **WHEN** a provider answers with `data` items whose `index` values are 1 then 0
- **THEN** the vectors are returned in the order of the input texts

#### Scenario: Google
- **WHEN** embeddings are requested from Google for two texts
- **THEN** one `batchEmbedContents` request carries two requests with `models/<model>` and the answer's `embeddings[].values` are returned
