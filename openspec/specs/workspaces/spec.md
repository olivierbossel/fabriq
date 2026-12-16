# workspaces

## Purpose
Keeps everything the application stores (projects, company profile, textures, settings) in one folder, local or on an SMB share, that can be opened on other computers and by several people.

## Requirements

### Requirement: Workspaces on a computer
The application SHALL keep its data in workspaces, one of them open. Each SHALL have its own projects, company profile, textures, past jobs, settings and keys; nothing of one SHALL show or be used in another. Without an open workspace the application SHALL show a start screen that opens a workspace's folder, makes a new one, or opens one known on this computer. Data from before workspaces SHALL become the first workspace, where it is, with nothing lost. A workspace SHALL have a folder: until one is chosen, the application SHALL show only that choice and the way to another workspace. The window, recent files and downloaded AI models SHALL stay with the computer.

#### Scenario: A new computer
- **WHEN** the application starts for the first time and the user opens the folder of a workspace
- **THEN** its projects, profile, textures and settings are there, and the next start opens it without asking

#### Scenario: No folder yet
- **WHEN** the application starts with data from before workspaces, and the user closes the folder dialog or starts again
- **THEN** it still shows only the choice of a share and folder

#### Scenario: A folder without a workspace
- **WHEN** the user opens a folder that holds no workspace
- **THEN** the dialog says so and nothing changes

#### Scenario: Two workspaces
- **WHEN** the user goes from a workspace with the light theme to one with the dark theme, and back
- **THEN** projects, profile, theme and keys follow each time

### Requirement: The folder and the local copy
The application SHALL work on a local copy, and SHALL keep the folder in step by itself: changes are sent a few seconds after they are made and when leaving the workspace, and the folder is looked into every 10 seconds while in use and when the window gets the focus. Each version of an item SHALL be a new, numbered, checksummed file; a number taken SHALL never be written over. An incomplete or changed file SHALL be skipped. An item SHALL only be deleted by a version that says so. Files an item needs SHALL be sent before it. Without the folder the application SHALL go on, say how many changes wait, and send them later. What a newer application wrote SHALL NOT be used or written over, and the user is told to update.

#### Scenario: Offline
- **WHEN** the folder does not answer and the user changes a project
- **THEN** the change is kept, "Offline, 1 change waiting" is shown, and it is sent when the folder answers

#### Scenario: Interrupted write
- **WHEN** a version was cut short in the folder
- **THEN** the other items still arrive and the next version takes a number above it

### Requirement: Another folder
The settings SHALL show the share and folder of the workspace and SHALL let the user choose another one, making a folder on the share when needed. Everything SHALL be copied there, history and version numbers included, and the old folder SHALL stay, marked with the new place. A computer that finds this mark SHALL stop writing there, say where the workspace is now and keep its changes until that folder is chosen. When either folder does not answer, nothing SHALL change; the user MAY then confirm to go on with the copy of this computer only.

#### Scenario: Moved
- **WHEN** Anna changes the folder while Marc has the workspace open
- **THEN** Marc reads "Moved to another folder" with its place, and after choosing it has her changes and she has his

### Requirement: Changes by several people
The company profile and the settings changed on two computers SHALL be merged field by field, and lists by the id of their entries; for the same field, the last to be sent is in use and the other stays in the history. A project changed on two computers SHALL be kept twice, the second one as a copy named after its author. A change SHALL win over a deletion. Every version of the profile and the settings SHALL be kept, except that further edits of the same person within 10 minutes replace their own version; any of them SHALL be restorable for everyone. The last 20 versions of a project SHALL be kept.

#### Scenario: Two parts of the profile
- **WHEN** one person changes a board and another the hardware at the same time
- **THEN** both changes are in use on both computers

#### Scenario: The same project
- **WHEN** a project was changed on one computer while another, offline, changed it too
- **THEN** both versions are in the list on both computers, one as "Kitchen (Marc's copy)"

### Requirement: A project open elsewhere
A project open on one computer SHALL be read-only on the others, with the name of who has it: it can be viewed and exported, and the saved changes of the other show in place. It SHALL become editable when the other closes it, or 90 seconds after the other computer stopped answering, by the clock of the server. The user SHALL be able to edit it anyway after a confirmation; the other is then told. When the folder does not answer, the project SHALL be editable.

#### Scenario: Read only
- **WHEN** Anna has a project open and Marc opens it
- **THEN** Marc sees "Open by Anna, read only", and a change he tries is refused with the reason

#### Scenario: Edit anyway
- **WHEN** Marc confirms Edit anyway
- **THEN** he can edit it, and it becomes read-only for Anna

### Requirement: Keys of a workspace
AI keys and share passwords SHALL be in the folder only encrypted with the workspace's password, and SHALL never be shown to the interface. Without a password they SHALL stay on the computer. The password SHALL be asked once per computer and kept in its credential store; skipped, the application SHALL work without those keys. A key on the computer SHALL be forgotten before the workspace gives its service another address. The login of the share the workspace is on SHALL stay with the computer, and the workspace's list SHALL NOT change it.

#### Scenario: Wrong, skipped, right
- **WHEN** the user types a wrong password, skips, and later types the right one
- **THEN** the error is shown, the workspace opens without the keys, and they are then available without asking again

### Requirement: Local AI models in a workspace
The workspace SHALL hold the list of the local AI models used in it, not their files. A computer without one of them SHALL mark it in the catalogue, where it can be downloaded.

#### Scenario: Another computer
- **WHEN** a model was downloaded on one computer
- **THEN** the others show it as used in this workspace, with Download
