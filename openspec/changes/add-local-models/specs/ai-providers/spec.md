## MODIFIED Requirements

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
