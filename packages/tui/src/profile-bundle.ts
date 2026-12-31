import { lstatSync, readdirSync, readFileSync } from "node:fs"
import { join, win32 } from "node:path"
import { MemoryRecord } from "@opencode/core/memory/record"
import { applyEdits, getNodeValue, modify, parseTree, type Node, type ParseError } from "jsonc-parser"

const configs = ["opencode.json", "opencode.jsonc", "cli.json", "cli.jsonc"]
const directories = ["agents", "commands", "skills", "agent", "command", "skill"]
const memory = "cethiah-memory"
const maximum = 512 * 1024
const total = 8 * 1024 * 1024
const reserved = /^(?:__proto__|prototype|constructor)$/i
const identifier = /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,99}$/

export class ProfileConflict extends Error {}

class SkipMarkdown extends Error {}

function invalid(): never {
  throw new Error("Unsafe or unsupported profile content")
}

function record(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === null || proto === Object.prototype
}

// Heuristics cannot identify arbitrary secrets in prose. Review Markdown and
// prompts locally before sharing; never send their contents to diagnostics.
function safe(text: string) {
  // Prose can contain slash commands. Match filesystem roots in context,
  // and check structured path lists separately for arbitrary mount points.
  return !(
    /file:\/\/|(?:^|[\s"'\x60(=:\[>])(?:[a-z]:[\\/]|\\\\[^\\\s]+\\|\/(?:home|Users|root|private|Volumes|mnt|media|tmp|var|etc|opt|usr|srv|run|data)\/)/i.test(
      text,
    ) ||
    /[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]|\{(?:file|env):|!`|https?:\/\/\S*(?:webhooks?\/|[?&][^=\s]+=)/i.test(text) ||
    /-----BEGIN [^\n]*PRIVATE KEY|(?:github_pat_|gh[pousr]_|\bsk-|xox[baprs]-|AKIA|ASIA|AIza)[\w-]{6,}|eyJ[\w-]+\.[\w-]+\.[\w-]+/i.test(
      text,
    ) ||
    /(?:authorization|api[ _-]?key|password|passwd|token|secret|private[ _-]?key|credentials?|auth)\b["']?\s*(?:[:=]|\s+["']?[\w-]{8})|\bbearer\s+\S+|:\/\/[^\s/]+@/i.test(
      text,
    )
  )
}

function name(key: string) {
  return identifier.test(key) && !reserved.test(key) && safe(key)
}

export function allowed(path: string) {
  if (configs.includes(path)) return true
  if (memoryID(path)) return true
  const parts = path.split("/")
  if (path.length > 240 || !path.endsWith(".md") || !parts.every(name)) return false
  if (reserved.test(parts[parts.length - 1].slice(0, -3))) return false
  if (parts.some((part) => /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)|\.$/i.test(part))) return false
  return parts.length >= 2 && directories.includes(parts[0])
}

export function memoryID(path: string) {
  if (!path.startsWith(memory + "/") || !path.endsWith(".json")) return
  const id = path.slice(memory.length + 1, -5)
  if (MemoryRecord.validID(id)) return id
}

function fact(content: string, id: string) {
  const value = MemoryRecord.parse(content, id)
  if (!value || (value.text !== null && !safe(value.text))) invalid()
  return value
}

// An edit and a deletion are both intentional changes. Never choose between
// different memories by comparing clocks on two devices.
export function memoryChange(path: string, before: string | null, incoming: string) {
  const id = memoryID(path)
  if (!id) return
  const source = fact(incoming, id)
  if (before === null) {
    return { item: `${source.text === null ? "Deletion" : "Memory"}: ${path}`, merge: incoming, replace: incoming }
  }
  const target = fact(before, id)
  if (target.text !== source.text) {
    const reason =
      source.text === null ? "delete memory" : target.text === null ? "restore deleted memory" : "edit memory"
    return { item: `Conflict: ${path} (${reason})`, merge: before, replace: incoming }
  }
  const strength = Math.max(target.strength ?? 1, source.strength ?? 1)
  const updated = Math.max(target.updated, source.updated)
  if (updated === target.updated && strength === (target.strength ?? 1)) {
    return { item: `Unchanged: ${path}`, merge: before, replace: before }
  }
  const merged = JSON.stringify({ ...target, updated, ...(strength > 1 ? { strength } : {}) }) + "\n"
  return { item: `Update: ${path}`, merge: merged, replace: merged }
}

// A push replaces the settings snapshot. Memories are independent records,
// so preserve IDs from other devices even when this device has never pulled.
export function prepareExport(local: Record<string, string>, remote: Record<string, string>, replace: boolean) {
  const files = { ...local }
  const items = Object.entries(local).map(([path, content]) => {
    const change = memoryChange(path, remote[path] ?? null, content)
    if (!change) return `Include: ${path}`
    files[path] = replace ? change.replace : change.merge
    return change.item
  })
  for (const [path, content] of Object.entries(remote)) {
    if (!memoryID(path) || Object.hasOwn(local, path)) continue
    files[path] = content
    items.push(`Retain: ${path}`)
  }
  return { files: validate(files), items }
}

function parse(text: string) {
  const errors: ParseError[] = []
  const root = parseTree(text, errors, { allowTrailingComma: true })
  if (errors.length || root?.type !== "object") invalid()
  function check(node: Node, depth: number) {
    if (depth > 40) invalid()
    if (!node.children) return
    const keys = new Set<string>()
    for (const child of node.children) {
      if (child.type === "property") {
        const key = child.children?.[0].value
        if (reserved.test(key) || keys.has(key)) invalid()
        keys.add(key)
      }
      check(child, depth + 1)
    }
  }
  check(root, 0)
  return getNodeValue(root) as Record<string, unknown>
}

type Filter = (value: unknown) => unknown
const bool: Filter = (v) => (typeof v === "boolean" ? v : undefined)
const text: Filter = (v) => (typeof v === "string" && safe(v) ? v : undefined)
const id: Filter = (v) => (typeof v === "string" && name(v) ? v : undefined)
const positive: Filter = (v) => (typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : undefined)
const choice =
  (...values: string[]): Filter =>
  (v) =>
    typeof v === "string" && values.includes(v) ? v : undefined

// Local config may have additional fields; a portable file must only contain
// portable fields. MCP definitions are always rebuilt, even on import.
function project(input: Record<string, unknown>, cli: boolean, strict: boolean) {
  function fields(schema: Record<string, Filter>): Filter {
    return (v) => {
      if (!record(v)) return
      const out: Record<string, unknown> = {}
      for (const [key, value] of Object.entries(v)) {
        const result = Object.hasOwn(schema, key) ? schema[key](value) : undefined
        if (result !== undefined) out[key] = result
        else if (strict) invalid()
      }
      return out
    }
  }
  function named(filter: Filter): Filter {
    return (v) => {
      if (!record(v)) return
      return fields(
        Object.fromEntries(
          Object.keys(v)
            .filter(name)
            .map((key) => [key, filter]),
        ),
      )(v)
    }
  }
  const selection = fields({ providerID: id, model: text, variant: id })
  const model: Filter = (v) => {
    if (typeof v === "string" && /^[\w.-]+\/[\w./:@-]+(?:#[\w.-]+)?$/.test(v)) return text(v)
    const value = selection(v)
    if (record(value) && value.providerID && value.model) return value
  }
  const permissions: Filter = (v) => {
    if (!Array.isArray(v)) return
    const rule = fields({ action: text, resource: text, effect: choice("ask", "deny") })
    const rules = v.map(rule).filter((r) => record(r) && r.action && r.resource && r.effect)
    if (strict && rules.length !== v.length) invalid()
    if (rules.length) return rules
  }
  const server: Filter = (v) => {
    if (!record(v)) return
    if (v.type === "remote") {
      // Keep common endpoints but not userinfo, query strings or opaque path tokens.
      const url =
        typeof v.url === "string" && safe(v.url) && /^https:\/\/[\w.-]+(?::\d+)?(?:\/(?:mcp|sse)?)?$/.test(v.url)
          ? v.url
          : "https://example.invalid/"
      return { type: "remote", disabled: true, url }
    }
    if (v.type !== "local") return
    const keys = record(v.environment) ? Object.keys(v.environment) : []
    const environment = Object.fromEntries(
      keys.filter((k) => name(k) && /^[A-Za-z_]\w*$/.test(k)).map((k) => [k, "<set locally>"]),
    )
    const command = Array.isArray(v.command) ? v.command : []
    const executable = command.length === 1 && typeof command[0] === "string" && name(command[0])
    const pkg = command.at(-1)
    const launcher =
      ["npx", "bunx", "uvx"].includes(command[0]) &&
      (command.length === 2 || (command.length === 3 && command[1] === "-y")) &&
      typeof pkg === "string" &&
      safe(pkg) &&
      /^(?:@[\w-]+\/)?[\w-]+(?:@[\w.-]+)?$/.test(pkg)
    return { type: "local", disabled: true, command: executable || launcher ? command : ["<set locally>"], environment }
  }
  const command = fields({ template: text, description: text, agent: id, model, subagent: bool })
  const strings: Filter = (v) => {
    if (!Array.isArray(v)) return
    const result = v
      .map(text)
      .filter((item): item is string => typeof item === "string" && !win32.isAbsolute(item.trim()))
    if (strict && result.length !== v.length) invalid()
    return result.length ? result : undefined
  }
  const plugins: Filter = (v) => {
    if (!Array.isArray(v)) return
    const result = v.flatMap((entry) => {
      const packageName = typeof entry === "string" ? entry : record(entry) ? entry.package : undefined
      if (
        typeof packageName !== "string" ||
        !/^(?:@[\w-]+\/)?[\w.-]+(?:@[\w.-]+)?$/.test(packageName) ||
        !safe(packageName)
      ) {
        if (strict) invalid()
        return []
      }
      if (strict && record(entry) && Object.keys(entry).some((key) => key !== "package")) invalid()
      return [packageName]
    })
    if (strict && result.length !== v.length) invalid()
    return result.length ? result : undefined
  }
  const config = fields({
    shell: id,
    model,
    default_agent: id,
    update: choice("disable", "notify", "auto"),
    share: choice("manual", "auto", "disabled"),
    username: text,
    timezone: text,
    automations: bool,
    snapshots: bool,
    instructions: strings,
    skills: strings,
    plugins,
    websearch: (v) => (v === false || v === "random" ? v : id(v)),
    permissions,
    agents: named(
      fields({
        model,
        system: text,
        description: text,
        mode: choice("primary", "subagent", "all"),
        hidden: bool,
        disabled: bool,
        steps: positive,
        permissions,
        color: (v) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined),
      }),
    ),
    commands: named((v) => {
      const result = command(v)
      if (record(result) && typeof result.template === "string") return result
    }),
    mcp: fields({ servers: named(server) }),
    experimental: fields({ cethiah_recovery: bool, todo: bool, model_speeds: bool, model_promotions: bool }),
  })
  const visibility = choice("show", "hide")
  const ui = fields({
    theme: fields({ name: id, mode: choice("system", "dark", "light") }),
    animations: bool,
    highlights: bool,
    mouse: bool,
    cursor: fields({ style: choice("block", "underline", "line", "default"), blinking: bool }),
    leader: fields({ timeout: positive }),
    scroll: fields({
      speed: (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0.001 ? v : undefined),
      acceleration: bool,
    }),
    attention: fields({ notifications: bool, sound: bool }),
    diffs: fields({
      wrap: choice("word", "none"),
      tree: bool,
      single: bool,
      fullscreen: bool,
      view: choice("auto", "split", "unified"),
    }),
    terminal: fields({ title: bool, copy: choice("manual", "select") }),
    prompt: fields({ paste: choice("compact", "full"), image_preview: bool, hints: bool }),
    session: fields({
      sidebar: choice("auto", "hide"),
      scrollbar: bool,
      submit_scroll: choice("bottom", "keep"),
      thinking: visibility,
      grouping: choice("auto", "none"),
      verbosity: choice("low", "medium", "high"),
      image_preview: bool,
      tps: bool,
      markdown: choice("source", "rendered"),
    }),
    tabs: fields({
      mode: choice("auto", "on", "off"),
      scope: choice("global", "cwd"),
      layout: choice("horizontal", "vertical"),
      indicators: choice("status", "numbers"),
    }),
    mini: fields({
      thinking: visibility,
      tools: visibility,
      shell_output: visibility,
      turn_summary: visibility,
      footer: visibility,
      splash: visibility,
      mono: bool,
    }),
  })
  return (cli ? ui : config)(input) as Record<string, unknown>
}

function portable(path: string, content: string, strict: boolean) {
  if (Buffer.byteLength(content) > maximum) invalid()
  const id = memoryID(path)
  if (id) {
    const value = fact(content, id)
    parse(content) // Reject duplicate keys before canonicalizing.
    return JSON.stringify(value) + "\n"
  }
  if (path.endsWith(".md")) {
    if (!safe(content)) throw new SkipMarkdown("potentially private text or local references")
    // Accept plain Markdown or simple YAML metadata, never an executable
    // frontmatter engine or inline permission/request overrides.
    const body = content.trimStart()
    if (body.startsWith("---")) {
      const header = /^---[ \t]*\r?\n([\s\S]*?)^---[ \t]*\r?$/m.exec(body)
      if (
        !header ||
        header.index ||
        !header[1]
          .split(/\r?\n/)
          .every(
            (line) =>
              !line.trim() ||
              (/^agents?\//.test(path) && /^temperature:[ \t]+(?:[01](?:\.\d+)?|2(?:\.0+)?)[ \t]*$/.test(line)) ||
              /^(?:name|description|mode|model|variant|color|steps|hidden|disabled|agent|subagent|subtask|disable-model-invocation):/.test(
                line,
              ),
          )
      )
        throw new SkipMarkdown("unsupported Markdown metadata")
    }
    return content
  }
  const result = project(parse(content), path.startsWith("cli."), strict)
  const output = JSON.stringify(result, null, 2) + "\n"
  if (Buffer.byteLength(output) > maximum) invalid()
  return output
}

export function validate(files: unknown): Record<string, string> {
  if (!record(files) || Object.keys(files).length > 512) invalid()
  const output: Record<string, string> = {}
  const seen = new Set<string>()
  const folders = new Set<string>()
  let bytes = 0
  for (const [path, content] of Object.entries(files)) {
    if (!allowed(path) || typeof content !== "string") invalid()
    // Singular and plural directories feed the same configuration namespace.
    const key = path.toLowerCase().replace(/^(agent|command|skill)s\//, "$1/")
    if (seen.has(key) || folders.has(key))
      throw new ProfileConflict(`Duplicate profile path: ${path}. Check singular and plural folders and letter case.`)
    for (let i = key.indexOf("/"); i !== -1; i = key.indexOf("/", i + 1)) {
      const folder = key.slice(0, i)
      if (seen.has(folder)) throw new ProfileConflict(`A file blocks the profile folder for ${path}.`)
      folders.add(folder)
    }
    seen.add(key)
    output[path] = portable(path, content, true)
    bytes += Math.max(Buffer.byteLength(content), Buffer.byteLength(output[path]))
    if (bytes > total) invalid()
  }
  return output
}

export function snapshot(root: string) {
  const files: Record<string, string> = {}
  const skipped: string[] = []
  const reasons = new Map<string, number>()
  function skip(path: string, reason: string) {
    skipped.push(path)
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1)
  }
  const info = lstatSync(root, { throwIfNoEntry: false })
  if (!info) return { files, skipped, summary: "" }
  if (!info.isDirectory()) invalid()
  let bytes = 0
  let count = 0
  let scanned = 0
  function visit(path: string) {
    if (++scanned > 8192) invalid()
    if (path.length > 240) {
      return skip(path, "path too long")
    }
    const file = join(root, path)
    const stat = lstatSync(file, { throwIfNoEntry: false })
    if (!stat) return
    if (stat.isSymbolicLink()) {
      return skip(path, "symbolic link")
    }
    if (stat.isDirectory() && !configs.includes(path) && !memoryID(path)) {
      for (const entry of readdirSync(file).sort()) {
        if (path === memory ? memoryID(`${memory}/${entry}`) : name(entry)) visit(`${path}/${entry}`)
      }
      return
    }
    if (!allowed(path)) return
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > maximum) {
      return skip(path, "linked, special or oversized file")
    }
    try {
      files[path] = portable(path, readFileSync(file, "utf8"), false)
    } catch (error) {
      return skip(path, error instanceof SkipMarkdown ? error.message : "unreadable or unsupported file")
    }
    bytes += Buffer.byteLength(files[path])
    if (++count > 512 || bytes > total) invalid()
  }
  for (const path of [...configs, ...directories, memory]) visit(path)
  const summary = Array.from(reasons, ([reason, count]) => `${count} (${reason})`).join(", ")
  return { files: validate(files), skipped, summary: summary ? ` Skipped ${summary}.` : "" }
}

export function merge(path: string, current: string, incoming: string, replace: boolean): string {
  if (!configs.includes(path)) invalid()
  const source = parse(portable(path, incoming, true))
  if (!current.trim()) return JSON.stringify(source, null, 2) + "\n"
  const target = parse(current)
  let result = current
  function edit(keys: string[], before: unknown, after: unknown) {
    if (
      !replace &&
      keys.length === 1 &&
      ["plugins", "skills"].includes(keys[0]) &&
      Array.isArray(before) &&
      Array.isArray(after)
    ) {
      // Portable plugin references and skill paths augment local lists without discarding plugin options.
      const present = new Set(
        before.flatMap((entry) => {
          const value = typeof entry === "string" ? entry : record(entry) ? entry.package : undefined
          return typeof value === "string" ? [value] : []
        }),
      )
      const merged = [...before, ...after.filter((entry) => typeof entry === "string" && !present.has(entry))]
      if (merged.length === before.length) return
      result = applyEdits(
        result,
        modify(result, keys, merged, { formattingOptions: { insertSpaces: true, tabSize: 2 } }),
      )
      return
    }
    // A server or model is one selection, not independently mergeable fields.
    const atomic =
      (keys.at(-1) === "model" && keys.length !== 2) ||
      (keys[0] === "mcp" && keys.length === 3) ||
      (keys.length === 2 && ["agents", "commands"].includes(keys[0]))
    if (!atomic && record(before) && record(after)) {
      for (const [key, value] of Object.entries(after)) edit([...keys, key], before[key], value)
      return
    }
    if (before !== undefined && (!replace || JSON.stringify(before) === JSON.stringify(after))) return
    result = applyEdits(result, modify(result, keys, after, { formattingOptions: { insertSpaces: true, tabSize: 2 } }))
  }
  edit([], target, source)
  return result
}
