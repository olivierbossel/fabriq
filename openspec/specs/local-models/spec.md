# local-models Specification

## Purpose
Lets the workshop download verified local models from an in-app catalogue and run them on its own computer with the bundled llama.cpp runtime, ready for Fabriq's AI tasks without any other installation.

## Requirements

### Requirement: Local model catalogue
The application SHALL offer a catalogue of local models chosen for its tasks: vision models for drawing intake, text and JSON models for extraction, and embedding models for library search. Each entry SHALL name its Hugging Face repository, a pinned commit, every file with its size and sha256, the capabilities and tasks it suits, the memory it needs, its context size and its licence with a link. Vision entries SHALL include their vision projector file. Every task SHALL have at least one model. For each task the application SHALL recommend one model that fits the computer's memory and SHALL mark models that need more memory than the computer has.

#### Scenario: Recommendation on a 16 GB computer
- **WHEN** the catalogue is shown on a computer with 16 GB of memory
- **THEN** each task shows one recommended model whose memory need is at most 16 GB, and models needing more are marked "Too large for this computer"

#### Scenario: Licence shown
- **WHEN** the user looks at the Gemma 3 4B card
- **THEN** the card shows its download size, the memory it needs and a link to the Gemma terms of use

### Requirement: Model download
Downloading a catalogue model SHALL fetch its files only from `https://huggingface.co/<repo>/resolve/<pinned commit>/<file>`, following redirects only to Hugging Face hosts; the desktop shell SHALL build the URL itself and refuse any repository, revision or file name that could leave that host or the model's folder. The files SHALL be written to `<file>.part` in the model's folder under the app data folder, and SHALL be used only after their sha256 matches the catalogue. Progress (bytes, total, speed) SHALL be shown while downloading. A download SHALL be cancellable, and a later download of the same model SHALL resume from the bytes already on disk. Before starting, the application SHALL refuse a download that does not fit the free disk space, with the space needed and available. Only one download per model SHALL run at a time.

#### Scenario: Download and verify
- **WHEN** the user clicks Download on nomic-embed-text
- **THEN** progress is shown, the file is checked against its sha256 and the model is listed as installed

#### Scenario: Resume after cancel
- **WHEN** the user cancels a download halfway and clicks Download again
- **THEN** the download continues from the bytes already received with a range request

#### Scenario: Corrupted file
- **WHEN** a downloaded file does not match its sha256
- **THEN** the partial file is deleted, the model is not installed and the error says the file was corrupted

#### Scenario: Not enough disk space
- **WHEN** the free space is smaller than the bytes still to download plus a margin
- **THEN** the download does not start and the message gives the space needed and the space free

#### Scenario: Other host refused
- **WHEN** the interface asks for a repository or file name containing a path to another host or folder
- **THEN** the shell refuses the download without any request

### Requirement: Model deletion
Deleting an installed model SHALL ask for confirmation, stop its server if it runs, delete its files and its record, and clear its capability checks. Routes that used it SHALL then report that the model is not checked.

#### Scenario: Delete a model in use
- **WHEN** the user deletes the embedding model that serves library search
- **THEN** its server stops, its folder is gone and the library search route reports `not_checked` with a link to the AI models page

### Requirement: Built-in runtime
The desktop application SHALL run installed models itself with a bundled llama.cpp `llama-server`, without any other installation. It SHALL start a server on the loopback interface on a free port when a model is first used and wait until it is healthy, keep at most one chat or vision server and one embedding server, replace a slot's model when another is asked for, stop a server after 10 minutes without requests, stop all servers when the application quits, and stop servers left by an earlier run at the next start. Server output SHALL go to a log file whose last lines explain a failed start.

#### Scenario: First use starts the model
- **WHEN** the library asks the built-in provider for embeddings with nomic-embed-text and no server runs
- **THEN** a server starts on 127.0.0.1, the request is answered once it is healthy, and later requests reuse it

#### Scenario: Idle server stops
- **WHEN** no request reached a server for 10 minutes
- **THEN** the server is stopped and the next request starts it again

#### Scenario: Quit
- **WHEN** the user quits the application
- **THEN** no llama-server process started by the application is left running

### Requirement: Built-in provider address
The built-in provider SHALL use the fixed base URL `http://timbr.local/v1`. The desktop shell SHALL answer `GET /v1/models` with the installed models without starting any, and for a `POST` SHALL start the model named in the request body and forward the request to its server. A model that is not installed SHALL get an error answer naming it. Requests to other hosts SHALL be unchanged.

#### Scenario: Model list
- **WHEN** the built-in provider's models are listed
- **THEN** the installed catalogue models are returned and no server is started

#### Scenario: Unknown model
- **WHEN** a request names a model that is not installed
- **THEN** the answer is an error with status 404 that names the model

### Requirement: Ready after download
After a model is downloaded, the application SHALL add the built-in provider if it does not exist, run the capability checks for the model through the built-in runtime, store them, and route to the model every task whose checks it passed and that has no route or a route that is not usable. Routes that are usable SHALL never be changed. The application SHALL say which tasks the model now serves and offer to undo the routing.

#### Scenario: First vision model
- **WHEN** Gemma 3 4B finishes downloading and no task is routed
- **THEN** its text, JSON and vision checks run, drawing intake and extraction are routed to it, and a message says so with Undo

#### Scenario: Working route kept
- **WHEN** drawing intake already uses a working cloud model and Gemma 3 4B is downloaded
- **THEN** drawing intake keeps the cloud model

#### Scenario: Browser preview
- **WHEN** the AI models page is opened in the browser preview
- **THEN** the catalogue says that local models need the desktop app and offers no download
