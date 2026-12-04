# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Embedding requests
The application SHALL request embeddings with the provider's own API: `POST /embeddings` with `{ model, input: [texts] }` for OpenAI-compatible providers (OpenAI, Mistral, Ollama, LM Studio, llama.cpp, custom), `batchEmbedContents` for Google, and SHALL return one vector per input text in input order.

#### Scenario: OpenAI-compatible answer out of order
- **WHEN** a provider answers with `data` items whose `index` values are 1 then 0
- **THEN** the vectors are returned in the order of the input texts

#### Scenario: Google
- **WHEN** embeddings are requested from Google for two texts
- **THEN** one `batchEmbedContents` request carries two requests with `models/<model>` and the answer's `embeddings[].values` are returned
