# Cethiah settings backup and sync

Open **Settings → Backup & sync** to export a local profile, import one, or push and pull it through a private GitHub repository.

## Desktop controls

Choose **Local file** to export a new JSON file or import a trusted profile or configuration directory. Use **Open JSON**, **Import folder** or **Save to folder** to fill the path. Saving to a folder proposes a new timestamped filename. You can edit it before preview. **GitHub** remembers the last private repository that passed preview. **Recovery** previews the local restore point from the last import or pull.

Review the grouped file counts and paths. Conflicts appear first. Choose a group to browse eight paths at a time. Applying a transfer covers the full preview across all groups and pages. A conflict means the incoming file differs from an existing file. **Keep local versions** preserves local conflicts while adding new settings. **Replace conflicting files** is available only for conflicting imports and pulls. **Cancel** discards the preview. Changing the destination requires another preview.

Export and folder previews list skipped paths and count the reasons. Agent Markdown can include a numeric `temperature` from 0 through 2. A file with unsupported metadata, including permission overrides, is skipped in full. Review those files locally before transferring them. Removing permission rules can change what an agent is allowed to do.

## First-time GitHub setup

Install the GitHub CLI and sign in on each device with `gh auth login`. Create a private repository in GitHub, or run:

```sh
gh repo create <owner>/<repo> --private
```

Enter `<owner>/<repo>` or its GitHub URL in **Private GitHub repository**. Cethiah checks that the repository exists and is private before reading or writing the profile. Cethiah uses the GitHub CLI login for each transfer and does not save its token in Cethiah config, profile files, or local TUI storage.

The profile is one versioned `cethiah-profile.json` file at the repository root. Uploads use the current GitHub file SHA as a concurrency check, so a changed profile must be reviewed again before it is replaced.

## What is included

- Safe global `opencode.json` and `cli.json` settings, including model and agent choices, UI preferences, custom agents, command definitions, plugin package references, skill search paths, and web search selection.
- Markdown in `agent/`, `command/` and `skill/` and their plural equivalents, including nested agent groups and skill references. The preview uses the destination's existing file or skill folder when its spelling differs. For example, an incoming `agent/team/tutor.md` conflicts with a local `agents/team/tutor.md`. If a backup contains both spellings of one file, consolidate them before transferring.
- MCP server names and safe launch details. Imported MCP servers are disabled until you review and enable them locally.
- Plugin package names only. Arbitrary plugin options are omitted.

Provider credential stores, API keys, OAuth credentials, auth files, MCP environment values, MCP headers, and unrecognized configuration fields are excluded. Local MCP environment variables are retained by name with a `<set locally>` placeholder. Portable skill and instruction lists omit absolute paths. Markdown and free-text filters also look for common Unix home and system paths, Windows drive and network paths, and file URLs. Unsafe paths, symlinks, oversized files, and Markdown matching secret patterns are skipped. Review Markdown files in the preview before sharing: automated checks cannot recognize every secret embedded in prose.

Local exports are created with owner-only permissions and do not overwrite an existing file. Imports show a preview, preserve local conflicts by default, disable MCP servers, and create one local rollback record outside the portable profile.
