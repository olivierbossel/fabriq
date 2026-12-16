# Shared folders

For the workshop: textures on a server, and one configuration for several computers.

## What you need

A folder every computer can reach: a share on a NAS, Samba or Windows (SMB 2 or 3), or a folder already open on the computer, such as a mapped drive. You do not need to mount an SMB share; Timbr connects to it. Use a login that can read the textures, and one that can also write in the profiles folder.

## Texture folders

Textures › **Add a folder…**, then the share or a folder on this computer. Timbr lists what is in it and copies a texture only when you pick it, so a project keeps its textures when the server is off. After adding files, choose **Read again** in the folder's menu.

Give each folder a default real size: it is used when the file name does not say it (`H1180_2800x2070mm.jpg` does).

## Sharing a profile

1. On the first computer: Profile › the profile's name › **Profiles folder…**, choose the folder, then **Publish … here**.
2. Add a password if AI keys or share passwords should go with it. They are encrypted with it.
3. On the others: choose the same folder, then **Use**. The password is asked once.

Language, theme, AI services and texture folders come with the profile.

## Working together

- Your edits apply on your computer at once. **Publish…** gives them to the others, who are asked before anything changes.
- If someone published in the meantime, you see their version first. If you take it, your changes wait in **History**.
- **History** brings back any version. Nothing is ever deleted from the folder.

## When someone leaves

Change their access to the server, and replace the AI keys at each provider. A new password does not protect the versions published before.

## If something is wrong

| Message | What to do |
| --- | --- |
| The server does not answer | Check its name and the network. On macOS, also System Settings › Privacy & Security › Local Network. |
| Wrong user name or password | Profiles folder… › Choose another…, and enter the login again. |
| Update Timbr | The last version was published with a newer Timbr. |

Back up the profiles folder like any other: it is plain files, one per version.
