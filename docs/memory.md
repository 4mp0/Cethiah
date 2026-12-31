# Personal memory

Open **Settings → Memory** or enter `/memory` in the native desktop app. Both switches start off.

1. Turn on **Use saved memories** if you want approved preferences to accompany your chat requests. Add a preference with **New memory**, such as “Give me a worked example before the formula.”
2. Optionally enable **Learn from my messages**. Keep a local chat open. The first review runs in the background. Check the **Review** tab after a few seconds. Use **Refresh** to check progress or **Review past chats** for another pass.
3. Approve or dismiss suggestions. Use **Edit** to correct a saved preference. Cethiah will never rewrite its wording based on a later chat.
4. Choose **Include in backups** individually for the memories you want to carry to other devices. Export or push from **Settings → Backup & Sync**. There is no automatic upload.

## What learning does

Cethiah looks for short, standalone English statements about how you work and learn. Examples include “I learn best with diagrams”, “I am studying robotics” and “My laptop runs Linux”. You can manually add preferences in other languages.

A one-off correction like “Use Bun instead of npm” leaves only a local fingerprint in memory. A second matching message, even in a later chat, makes it a suggestion. Each distinct matching message can strengthen a preference once, up to 100. Reopening or rescanning the same message adds no extra weight. Suggestions need approval before use. If a shared preference gets stronger, your next export or push carries the updated strength.

This is local pattern matching and retrieval. It does not fine-tune a model, make training requests, or send chat history to a separate service. With learning enabled, a running local session service checks for new activity about every five minutes. Each pass considers up to 40 recent root sessions, the last 60 user messages in each available context and 200 matching messages. Archived, forked, automated, maintenance and remote workspace conversations are excluded. Compacted history may be unavailable.

Cethiah ranks approved preferences by word overlap, strength and recency. Up to five can accompany a primary chat request, even across projects. **Your selected provider can see them.** Current instructions take priority. These preferences cannot grant tool permissions. Avoid sensitive information. The filters for common credentials, paths and contact details are incomplete.

## Review and sync

- Only shared records, their IDs, timestamps and strength, and deletion markers are portable. Local settings, pending suggestions, source fingerprints, dismissed preference fingerprints and the original conversations stay on the device. This is independent of the existing workspace memory files.
- On another device, import or pull and review the preview. New and changed shared text needs local approval in **Memory → Review** before recall. Shared entries remain part of the portable set. Matching records keep the higher strength. A push preserves records unique to the remote profile.
- When two copies of the same record disagree, a normal merge keeps the destination's version. Check every conflict before using **Replace**, including edits, deletions and unrelated settings. A deletion is a conflict if the destination still has a copy.
- **Exclude from backups** keeps a private copy. **Forget** removes the memory and suppresses matching historical suggestions. Both create a deletion record for previously shared text. Apply the deletion through the next backup or sync. Earlier exports, Git history, restore points and chat history may still contain old text.
- **Clear all memories** removes entries, disables both switches and prevents earlier history from repopulating the list. It does not erase chat history. Turning off **Use saved memories** alone stops recall and learning while keeping the saved list.

## Terminal

Use `cethiah memory list` to inspect this device's entries. It prints their text, so avoid sharing the output. Use `cethiah memory enable`, `cethiah memory learn-on`, `cethiah memory scan`, `cethiah memory learn-off` or `cethiah memory disable` to change settings. A scan is queued for a running local chat service.

Use `cethiah memory add --stdin` for a single preference and `cethiah memory edit ID --stdin` to revise one. The actions `accept`, `share`, `unshare` and `forget` take an entry ID. Use the desktop for confirmation dialogs. Terminal changes apply immediately.
