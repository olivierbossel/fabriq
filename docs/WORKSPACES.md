# Workspaces and shared folders

A workspace holds everything in Fabriq: projects, company profile, textures, settings. Keep it in a folder on your computer or on a server, and open it from any computer.

## What you need

A folder every computer can reach: a share on a NAS, Samba or Windows (SMB 2 or 3), or a folder already open on the computer. You do not need to mount an SMB share; Fabriq connects to it. The login must be able to write in it.

## Start

Fabriq asks for a workspace before anything else, and shows nothing more until it has one in a folder.

- **First computer:** what you already have is your first workspace. **Choose a share and folder…**: a share, then a folder on it (**New folder…** makes one), or a folder on this computer. If the folder is not empty, Fabriq makes one inside it.
- **Other computers:** at the first launch, **Open a workspace…** and choose that folder. If Fabriq has been used there already, use the same command in the workspace menu.
- **New workspace…** makes an empty one. The menu goes from one to another.

## Change its folder

Settings › **Workspace** shows the share and folder. **Change its folder…** (also in the workspace menu) copies everything to another one, history included. The old folder stays as a copy; nothing more is written there.

The other computers then read "Moved to another folder", with the new place. Choose **Change its folder…** there too and pick it. What they changed meanwhile is sent.

If the current folder does not answer, Fabriq asks first: only what is on this computer goes to the new one.

## The projects in the folder

Each project has a folder of its own, by year and month of its creation:

```
projects/2026/12/Kitchen Dupont/
  Kitchen Dupont.timbr     the whole project
  Drawings/  Renders/      copies to look at
```

- A render is named after when it was made: `Render 2026-12-09 22.14.png`.
- A new name renames the folder. If one of its files is open on another computer, the old name stays until the next save.
- You can add files of your own: they stay, also when the project is deleted.
- Two projects can't have the same name. If two computers offline give the same one, the second folder is "Kitchen Dupont 2".
- You can put an earlier `.timbr` back from a backup, under the same name: it counts the next time the project is opened.
- Do not move or rename these folders by hand: Fabriq would make the project's folder again at the next save.

Projects from before these folders get theirs the first time Fabriq opens the workspace. Update Fabriq on every computer at the same time: an older one says "Update Fabriq".

## Projects outside the workspace

Projects belong in the workspace. For the exception, such as a file on a USB stick or for someone outside the company:

- **File › Save outside the workspace…** (⇧⌘S, Ctrl+Shift+S) asks where, and you go on in that file. The project in the workspace stays as it was last saved.
- **Open…** a `.timbr` from elsewhere works on that file.

A notice stays under the top bar while such a project is open: your colleagues don't see it, and it is not in the workspace's folder. **Add to the workspace** brings it in; the file stays where it is, as a copy.

If the project of a file is also in the workspace, Fabriq asks first, with the date of each:

- **Update the workspace project** opens it with the file's content as changes. **Save** to keep them, or File › **Discard changes…** to keep what was there. It is not possible while a colleague has the project open.
- **Open the file separately** works on the file.

## Every day

A project is sent when you **Save** it (⌘S, Ctrl+S); until then its changes are on your computer only. Its name, customer and notes, the profile, the settings and the textures save by themselves. They reach the others within seconds.

- **Offline:** go on working. The menu says how many changes wait, and they are sent when the server answers.
- **A project someone has open** is read-only for you, with their name. You see their changes as they are saved. **Edit anyway** is for when their computer was left on.
- **If two people changed the same project anyway,** both versions are kept, one as "Kitchen (Marc's copy)".
- **Profile and settings** changed by two people are put together. For the same value, the last one counts. **History…** shows the earlier versions and brings one back for everyone.

## What stays on each computer

The window, the recent files, the AI models (only their list is shared; download them where you need them), and the login of the share the workspace is on.

A texture folder stays where it is: its images are not copied. If it is on the computer's own disk, the others choose **Locate…**.

## AI keys and passwords

They stay on your computer until you set a password: workspace menu › **Password for the keys…**. They then go into the workspace, encrypted with it, and the others type it once.

When someone leaves, change their access to the server and replace the AI keys at each provider. A new password does not protect the versions saved before.

## SMB shares

Settings › **SMB shares** › **Add a share…**: the server, a user name and password (or guest), then the shares to keep. You enter them once; texture folders and the workspace are then chosen on them.

- **Edit login…** after a password change or when the server moved: every folder on the share uses it at once.
- **Remove…** forgets the login and disconnects the folders on the share. Nothing is deleted on the server.

Passwords stay in the computer's password store (Keychain on macOS, Credential Manager on Windows).

## Texture folders

Textures › **Add a folder…**, then one of your shares or a folder on this computer. Fabriq lists what is in it and copies a texture only when you pick it, so a project keeps its textures when the server is off. After adding files, choose **Read again** in the folder's menu.

Give each folder a default real size: it is used when the file name does not say it (`H1180_2800x2070mm.jpg` does).

## If something is wrong

| Message | What to do |
| --- | --- |
| The server does not answer | Check its name and the network. On macOS, also System Settings › Privacy & Security › Local Network. |
| Wrong user name or password | Settings › SMB shares › Edit login…, and enter it again. |
| Update Fabriq | Someone uses a newer Fabriq in this workspace. |
| Moved to another folder | Settings › Workspace › Change its folder…, and choose the folder named there. |
| There is no workspace in this folder | Choose the folder that holds `workspace.json`. |

Back up the workspace's folder like any other: it is plain files. Do not rename or edit what is in `items`, `assets` and `locks`.
