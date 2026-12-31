import { createHash, randomUUID } from "node:crypto"
import { lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, isAbsolute, join, parse, resolve, sep } from "node:path"
import {
  allowed,
  snapshot,
  validate,
  merge,
  memoryChange,
  memoryID,
  prepareExport,
  ProfileConflict,
} from "./profile-bundle"
import { download, revision, upload } from "./profile-github"

const limit = 900 * 1024
const format = "cethiah-profile-v1"
type Change = { path: string; before: string | null; after: string | null }
class Problem extends Error {}

function check(path: string) {
  const absolute = resolve(path)
  let dir = parse(absolute).root
  for (const part of absolute.slice(dir.length).split(sep).filter(Boolean)) {
    dir = join(dir, part)
    if (lstatSync(dir, { throwIfNoEntry: false })?.isSymbolicLink())
      throw new Problem("Choose a path without symbolic links.")
  }
}

function read(path: string, max = limit) {
  check(path)
  const entry = lstatSync(path, { throwIfNoEntry: false })
  if (!entry) return null
  if (!entry.isFile() || entry.size > max || entry.nlink !== 1)
    throw new Problem("Expected a regular, unlinked file within the size limit.")
  return readFileSync(path, "utf8")
}

function destination(root: string, path: string) {
  const slash = path.indexOf("/")
  if (slash === -1 || memoryID(path)) return path
  const dir = path.slice(0, slash)
  const alias = dir.endsWith("s") ? dir.slice(0, -1) : dir + "s"
  const other = alias + path.slice(slash)
  function exists(relative: string) {
    const file = join(root, relative)
    check(file)
    return !!lstatSync(file, { throwIfNoEntry: false })
  }
  // Keep skill references beside their manifest even for newly added files.
  const end = dir.startsWith("skill") ? path.indexOf("/", slash + 1) : -1
  const suffix = end === -1 ? path.slice(slash) : path.slice(slash, end)
  if (!exists(alias + suffix)) return path
  if (exists(dir + suffix)) throw new Problem(`Consolidate ${dir + suffix} and ${alias + suffix} before importing.`)
  if (!allowed(other)) throw new Problem("Destination path is too long.")
  return other
}

function write(path: string, data: string | null) {
  check(path)
  if (data === null) return unlinkSync(path)
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  const tmp = `${path}.${randomUUID()}.tmp`
  writeFileSync(tmp, data, { mode: 0o600, flag: "wx" })
  try {
    renameSync(tmp, path)
  } catch (error) {
    unlinkSync(tmp)
    throw error
  }
}

function decode(text: string) {
  const doc = JSON.parse(text)
  if (doc?.format !== format) throw new Problem("Not a Cethiah v1 settings backup.")
  return validate(doc.files)
}

function confirm(action: string, token: string, input: unknown, message: string, items: string[]) {
  const digest = createHash("sha256").update(JSON.stringify(input)).digest("hex")
  if (action.endsWith("-preview")) return { ok: true, token: digest, message, items }
  if (token !== digest) throw new Problem("Preview again before applying. The source or destination may have changed.")
}

export async function memory(args: string[]) {
  const { MemoryStore } = await import("@opencode/core/memory/store")
  return MemoryStore.run(args)
}

async function withMemoryLock<T>(changes: Change[], fn: () => T) {
  if (!changes.some((change) => memoryID(change.path))) return fn()
  const { MemoryStore } = await import("@opencode/core/memory/store")
  return MemoryStore.lock(async () => fn())
}

function commit(root: string, journal: string, changes: Change[]) {
  if (!changes.length) return { ok: true, message: "No changes to apply." }
  for (const change of changes) {
    if (read(join(root, change.path)) !== change.before) throw new Problem("Local files changed. Preview again.")
  }
  // Keep exactly one private undo record. It never enters a portable backup.
  const record = JSON.stringify({ root, changes })
  if (Buffer.byteLength(record) > 8 * limit) throw new Problem("Changes too large to back up safely.")
  write(journal, record)
  for (const change of changes) {
    const file = join(root, change.path)
    if (read(file) !== change.before) throw new Problem("Local files changed during import. Preview rollback.")
    write(file, change.after)
  }
  const review = changes.some((change) => memoryID(change.path)) ? " Review imported memories in Memory." : ""
  return { ok: true, message: `Updated ${changes.length} files. Use /reload to refresh settings.${review}` }
}

function rollback(root: string, journal: string, action: string, token: string) {
  const raw = read(journal, 8 * limit)
  if (!raw) throw new Problem("No local restore point.")
  const undo = JSON.parse(raw)
  if (undo.root !== root || !Array.isArray(undo.changes)) throw new Problem("Invalid restore point.")
  const changes: Change[] = []
  for (const entry of undo.changes) {
    const path = entry.path
    if (typeof path !== "string" || !allowed(path) || !(entry.before === null || typeof entry.before === "string"))
      throw new Problem("Invalid restore path.")
    const current = read(join(root, path))
    if (current === entry.before) continue
    if (current !== entry.after)
      throw new Problem("A restored file has since been edited. Rollback stopped to protect your changes.")
    changes.push({ path, before: current, after: entry.before })
  }
  const preview = confirm(
    action,
    token,
    ["rollback", root, changes],
    "Undo the last import?",
    changes.map((c) => `Restore: ${c.path}`),
  )
  if (preview) return preview
  return withMemoryLock(changes, () => {
    if (read(journal, 8 * limit) !== raw) throw new Problem("Restore point changed. Review rollback again.")
    for (const c of changes) {
      const path = join(root, c.path)
      if (read(path) !== c.before) throw new Problem("A file changed. Review rollback again.")
      write(path, c.after)
    }
    unlinkSync(journal)
    return { ok: true, message: "Restore complete. Use /reload." }
  })
}

type Result = { ok: boolean; message: string } & ({ token: string; items: string[] } | { token?: never; items?: never })

export async function run(args: string[]): Promise<Result> {
  const [action = "", target = "", token = ""] = args
  const root = resolve(
    process.env.OPENCODE_CONFIG_DIR || join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "opencode"),
  )
  const journal = resolve(process.env.XDG_STATE_HOME || join(homedir(), ".local/state"), "cethiah/rollback.json")
  try {
    check(root)
    if (action === "rollback-preview" || action === "rollback") return await rollback(root, journal, action, token)
    if (!/^(export|import|push|pull)(-preview)?$|^(replace|pull-replace|push-replace)$/.test(action))
      throw new Problem(
        "Use profile export-preview, import-preview, push-preview or pull-preview with an absolute .json path or owner/repo; rollback-preview needs no target.",
      )
    const github = action.startsWith("pu")
    const folder =
      !github &&
      (action.startsWith("import") || action === "replace") &&
      isAbsolute(target) &&
      lstatSync(target, { throwIfNoEntry: false })?.isDirectory()
    if (
      !github &&
      (!isAbsolute(target) ||
        (!folder && !target.endsWith(".json")) ||
        resolve(target) === journal ||
        resolve(target) === root ||
        resolve(target).startsWith(root + sep))
    )
      throw new Problem("Choose an absolute .json path outside your profile.")
    if (action.startsWith("export") || action.startsWith("push")) {
      const bundle = snapshot(root)
      if (!Object.keys(bundle.files).length) throw new Problem("No portable settings found." + bundle.summary)
      const previous = github ? await revision(target) : undefined
      const remote = previous?.text ? decode(previous.text) : {}
      const plan = prepareExport(bundle.files, remote, action === "push-replace")
      const text = JSON.stringify({ format, files: plan.files }, null, 2) + "\n"
      if (Buffer.byteLength(text) > limit) throw new Problem("Backup exceeds 900 KiB.")
      if (!github && read(target) !== null)
        throw new Problem("Choose a new filename. Existing files are never overwritten.")
      const sync = previous
        ? " Push replaces remote settings. Conflicting memories stay on GitHub unless replaced."
        : ""
      const preview = confirm(
        action,
        token,
        ["export", github, target, previous?.sha, bundle.files],
        "Review shared memories and Markdown for secrets. Authentication and chat history are excluded." +
          sync +
          bundle.summary,
        [...plan.items, ...bundle.skipped.map((p) => `Skipped: ${p}`)],
      )
      if (preview) return preview
      if (previous)
        return { ok: true, message: `Saved private GitHub commit ${await upload(target, text, previous.sha)}` }
      writeFileSync(target, text, { flag: "wx", mode: 0o600 })
      return { ok: true, message: "Backup saved." }
    }
    if (folder) check(target)
    const portable = folder ? snapshot(target) : undefined
    const source = portable
      ? JSON.stringify({ format, files: portable.files })
      : github
        ? await download(target)
        : read(target)
    if (!source) throw new Problem("Backup missing or empty.")
    const files = decode(source)
    if (!Object.keys(files).length)
      throw new Problem("No compatible files. Select a config folder or a Cethiah backup." + (portable?.summary ?? ""))
    // JSON and JSONC describe one logical config. Never create an overriding
    // sibling file when the destination already has the other extension.
    for (const base of ["opencode.json", "cli.json"]) {
      const jsonc = base + "c"
      if (!files[base] && !files[jsonc]) continue
      const json = read(join(root, base))
      const comments = read(join(root, jsonc))
      if (json !== null && comments !== null) throw new Problem(`Consolidate ${base} and ${jsonc} before importing.`)
      const content =
        files[base] && files[jsonc] ? merge(base, files[base], files[jsonc], true) : (files[base] ?? files[jsonc])
      const dest = json !== null ? base : comments !== null || files[jsonc] ? jsonc : base
      delete files[base]
      delete files[jsonc]
      files[dest] = content
    }
    const existing = Object.entries(files).map(([sourcePath, incoming]) => {
      const path = destination(root, sourcePath)
      const before = read(join(root, path))
      return { path, before, incoming, memory: memoryChange(path, before, incoming) }
    })
    const preview = confirm(
      action,
      token,
      ["import", github, target, root, existing],
      "Import only trusted content. Review imported memories before use. MCP servers stay disabled. Replace applies conflicting edits and deletions." +
        (portable?.summary ?? ""),
      [
        ...existing.map(
          (c) =>
            c.memory?.item ??
            `${c.before === null ? "New" : c.before === c.incoming ? "Identical" : "Conflict"}: ${c.path}`,
        ),
        ...(portable?.skipped ?? []).map((p) => `Skipped: ${p}`),
      ],
    )
    if (preview) return preview
    const replace = action.endsWith("replace")
    const changes: Change[] = []
    for (const c of existing) {
      const after = c.memory
        ? c.memory[replace ? "replace" : "merge"]
        : c.before === null || c.path.endsWith(".md")
          ? replace
            ? c.incoming
            : (c.before ?? c.incoming)
          : merge(c.path, c.before, c.incoming, replace)
      if (Buffer.byteLength(after) > limit) throw new Problem("Merged file is too large.")
      if (after !== c.before) changes.push({ path: c.path, before: c.before, after })
    }
    return await withMemoryLock(changes, () => commit(root, journal, changes))
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Problem || error instanceof ProfileConflict
          ? error.message
          : "Operation refused. Check backup format and permissions. For GitHub check gh auth login and private repository access.",
    }
  }
}
