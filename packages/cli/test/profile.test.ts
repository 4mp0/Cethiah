import { expect, test } from "bun:test"
import { mkdtempSync, realpathSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { MemoryStore } from "../../core/src/memory/store"
import { run } from "../../tui/src/profile"
import { prepareExport } from "../../tui/src/profile-bundle"

function profile() {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "profile-")))
  const config = join(home, "config")
  const state = join(home, "state")
  const previous = {
    OPENCODE_CONFIG_DIR: process.env.OPENCODE_CONFIG_DIR,
    XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME,
    XDG_STATE_HOME: process.env.XDG_STATE_HOME,
  }
  delete process.env.OPENCODE_CONFIG_DIR
  process.env.XDG_CONFIG_HOME = config
  process.env.XDG_STATE_HOME = state
  const target = join(home, "backup.json")
  return {
    target,
    file: (path: string) => join(config, "opencode", path),
    journal: join(state, "cethiah", "rollback.json"),
    bundle: (files: Record<string, string>) =>
      Bun.write(target, JSON.stringify({ format: "cethiah-profile-v1", files })),
    [Symbol.dispose]() {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
      rmSync(home, { recursive: true, force: true })
    },
  }
}

async function preview(action: string, target = "") {
  const result = await run([`${action}-preview`, target])
  if (!result.ok || !("token" in result) || !result.token) throw new Error(result.message)
  return result
}

test("export previews portable files and strips credentials, executable settings and unsafe Markdown", async () => {
  using p = profile()
  const config = {
    model: "demo/small",
    provider: { demo: { apiKey: "synthetic-private" } },
    mcp: {
      servers: {
        tools: {
          type: "local",
          command: ["demo", "--key", "synthetic-private"],
          environment: { KEY: "synthetic-private" },
        },
        docs: {
          type: "remote",
          url: "https://demo.invalid/?key=synthetic-private",
          headers: { key: "synthetic-private" },
        },
      },
    },
  }
  await Bun.write(p.file("opencode.json"), JSON.stringify(config))
  await Bun.write(p.file("auth.json"), "synthetic-private")
  await Bun.write(p.file("skills/demo/SKILL.md"), "Review changes")
  await Bun.write(p.file("commands/private.md"), "password: synthetic-private")
  const plan = await preview("export", p.target)
  expect(plan.items).toContain("Skipped: commands/private.md")
  expect(await Bun.file(p.target).exists()).toBe(false)
  expect((await run(["export", p.target, plan.token])).ok).toBe(true)
  const backup = await Bun.file(p.target).json()
  expect(backup.format).toBe("cethiah-profile-v1")
  expect(Object.keys(backup.files).sort()).toEqual(["opencode.json", "skills/demo/SKILL.md"])
  expect(backup.files["skills/demo/SKILL.md"]).toBe("Review changes")
  expect(JSON.parse(backup.files["opencode.json"])).toEqual({
    model: "demo/small",
    mcp: {
      servers: {
        tools: { type: "local", disabled: true, command: ["<set locally>"], environment: { KEY: "<set locally>" } },
        docs: { type: "remote", disabled: true, url: "https://example.invalid/" },
      },
    },
  })
  expect(JSON.stringify([plan, backup])).not.toContain("synthetic-private")
  expect((await run(["export", p.target, plan.token])).ok).toBe(false)
})

test.each(["import", "replace"])("%s resolves conflicts and rollback restores exact originals", async (action) => {
  using p = profile()
  const config = p.file("opencode.json")
  const agent = p.file("agents/demo.md")
  const command = p.file("commands/new.md")
  const original = '{"model":"demo/local","localOnly":true}\n'
  await Bun.write(config, original)
  await Bun.write(agent, "Local")
  await p.bundle({
    "opencode.json": JSON.stringify({ model: "demo/incoming", default_agent: "demo" }),
    "agents/demo.md": "Incoming",
    "commands/new.md": "New command",
  })
  const plan = await preview("import", p.target)
  expect(plan.items).toContain("Conflict: agents/demo.md")
  expect(plan.items).toContain("New: commands/new.md")
  expect(await Bun.file(config).text()).toBe(original)
  expect(await Bun.file(command).exists()).toBe(false)
  expect(await Bun.file(p.journal).exists()).toBe(false)
  expect((await run([action, p.target, plan.token])).ok).toBe(true)
  expect(await Bun.file(config).json()).toEqual({
    model: action === "replace" ? "demo/incoming" : "demo/local",
    default_agent: "demo",
    localOnly: true,
  })
  expect(await Bun.file(agent).text()).toBe(action === "replace" ? "Incoming" : "Local")
  const undo = await preview("rollback")
  expect(await Bun.file(command).text()).toBe("New command")
  expect((await run(["rollback", "", undo.token])).ok).toBe(true)
  expect(await Bun.file(config).text()).toBe(original)
  expect(await Bun.file(agent).text()).toBe("Local")
  expect(await Bun.file(command).exists()).toBe(false)
  expect(await Bun.file(p.journal).exists()).toBe(false)
})

test("keep-local import of opencode.jsonc does not shadow the model in opencode.json", async () => {
  using p = profile()
  const local = p.file("opencode.json")
  await Bun.write(local, JSON.stringify({ model: "demo/local" }))
  await p.bundle({ "opencode.jsonc": '{\n  // Incoming settings\n  "model": "demo/incoming"\n}' })

  const plan = await preview("import", p.target)
  expect((await run(["import", p.target, plan.token])).ok).toBe(true)
  expect(await Bun.file(local).json()).toEqual({ model: "demo/local" })
  expect(await Bun.file(p.file("opencode.jsonc")).exists()).toBe(false)
})

test("stale export, import and rollback confirmations never overwrite later edits", async () => {
  using p = profile()
  const file = p.file("agents/demo.md")
  await Bun.write(file, "First")
  const save = await preview("export", p.target)
  await Bun.write(file, "Second")
  expect((await run(["export", p.target, save.token])).ok).toBe(false)
  expect(await Bun.file(p.target).exists()).toBe(false)
  await p.bundle({ "agents/demo.md": "Incoming" })
  const load = await preview("import", p.target)
  await Bun.write(file, "Third")
  expect((await run(["replace", p.target, load.token])).ok).toBe(false)
  expect(await Bun.file(file).text()).toBe("Third")
  expect(await Bun.file(p.journal).exists()).toBe(false)
  const fresh = await preview("import", p.target)
  expect((await run(["replace", p.target, fresh.token])).ok).toBe(true)
  const undo = await preview("rollback")
  await Bun.write(file, "Fourth")
  expect((await run(["rollback", "", undo.token])).ok).toBe(false)
  expect(await Bun.file(file).text()).toBe("Fourth")
  expect(await Bun.file(p.journal).exists()).toBe(true)
})

test("import rejects malicious paths and unsafe content before offering a preview", async () => {
  using p = profile()
  for (const [path, text] of Object.entries({
    "../outside.md": "Outside",
    "skills/demo/../../../outside.md": "Outside",
    "agents\\..\\outside.md": "Outside",
    [p.file("../outside.md")]: "Outside",
    "auth.json": "{}",
    "commands/read.md": "{file:synthetic.txt}",
    "opencode.json": '{"__proto__":{"model":"demo/unsafe"}}',
  })) {
    await p.bundle({ "agents/demo.md": "Valid", [path]: text })
    expect((await run(["import-preview", p.target])).ok).toBe(false)
  }
  expect(await Bun.file(p.file("agents/demo.md")).exists()).toBe(false)
  expect(await Bun.file(p.file("../outside.md")).exists()).toBe(false)
})

const first = "aaaaaaaa-0000-4000-a000-000000000001"
const second = "bbbbbbbb-0000-4000-b000-000000000002"
const third = "cccccccc-0000-4000-a000-000000000003"
const path = (id: string) => `cethiah-memory/${id}.json`
const memory = (id: string, text: string | null, strength?: number, updated = 100) =>
  JSON.stringify({ version: 1, id, text, updated, strength }) + "\n"

test("only explicitly shared memories and deletion markers enter a backup", async () => {
  using p = profile()
  const valid = memory(first, "Prefer examples", 3)
  const removed = memory(second, null)
  await Bun.write(p.file(path(first)), valid)
  await Bun.write(p.file(path(second)), removed)
  await Bun.write(p.file(path(third)), memory(third, "token: private-secret"))
  await Bun.write(p.file("cethiah-memory/local.md"), "Private notes")
  await Bun.write(p.file("cethiah-memory/review.json"), valid)
  await Bun.write(p.file("cethiah-memory/private/" + path(first)), valid)
  await Bun.write(p.file("memory.json"), valid)
  const save = await preview("export", p.target)
  expect(save.items).toEqual([`Memory: ${path(first)}`, `Deletion: ${path(second)}`, `Skipped: ${path(third)}`])
  expect(JSON.stringify(save)).not.toContain("Prefer examples")
  expect((await run(["export", p.target, save.token])).ok).toBe(true)
  expect((await Bun.file(p.target).json()).files).toEqual({ [path(first)]: valid, [path(second)]: removed })
})

test("invalid memory records fail the whole incoming preview without exposing contents", async () => {
  using p = profile()
  const valid = memory(first, "Prefer examples")
  for (const [key, content] of [
    [path(first.toUpperCase()), valid],
    [path(first), memory(second, "Wrong identifier")],
    [path(first), memory(first, "secret: synthetic-private")],
    [path(first), memory(first, "Multiple\nlines")],
    [path(first), memory(first, "x".repeat(241))],
    [path(first), memory(first, "Prefer examples", 101)],
    [path(first), valid.replace("{", '{"local":true,')],
    [path(first), valid.replace("{", '{"text":"synthetic-private",')],
    ["cethiah-memory/local.json", valid],
    ["cethiah-memory/private/" + path(first), valid],
  ]) {
    await p.bundle({ [path(third)]: memory(third, "Other"), [key]: content })
    const result = await run(["import-preview", p.target])
    expect(result.ok).toBe(false)
    expect(JSON.stringify(result)).not.toContain("synthetic-private")
  }
  expect(await Bun.file(p.file(path(third))).exists()).toBe(false)
})

test.each(["import", "replace"])("%s merges independent memories and reinforcement with undo", async (action) => {
  using p = profile()
  const original = memory(first, "Prefer examples", 2, 200)
  const local = memory(second, "Prefer metric")
  const marker = memory(second, null, undefined, 300)
  const incoming = memory(third, "Use short answers")
  await Bun.write(p.file(path(first)), original)
  await Bun.write(p.file(path(second)), local)
  await p.bundle({
    [path(first)]: memory(first, "Prefer examples", 6),
    [path(second)]: marker,
    [path(third)]: incoming,
  })
  const plan = await preview("import", p.target)
  expect(plan.items).toEqual([
    `Update: ${path(first)}`,
    `Conflict: ${path(second)} (delete memory)`,
    `Memory: ${path(third)}`,
  ])
  expect((await run([action, p.target, plan.token])).ok).toBe(true)
  expect(await Bun.file(p.file(path(first))).text()).toBe(memory(first, "Prefer examples", 6, 200))
  expect(await Bun.file(p.file(path(second))).text()).toBe(action === "replace" ? marker : local)
  expect(await Bun.file(p.file(path(third))).text()).toBe(incoming)
  const undo = await preview("rollback")
  expect((await run(["rollback", "", undo.token])).ok).toBe(true)
  expect(await Bun.file(p.file(path(first))).text()).toBe(original)
  expect(await Bun.file(p.file(path(second))).text()).toBe(local)
  expect(await Bun.file(p.file(path(third))).exists()).toBe(false)
})

test("push retains remote memories and protects against resurrecting deleted facts", () => {
  const local = { [path(first)]: memory(first, "Prefer metric"), [path(second)]: memory(second, "Local edit") }
  const remote = {
    [path(first)]: memory(first, null),
    [path(second)]: memory(second, "Remote edit"),
    [path(third)]: memory(third, "Other device"),
  }
  const merged = prepareExport(local, remote, false)
  expect(merged.files).toEqual(remote)
  expect(merged.items).toEqual([
    `Conflict: ${path(first)} (restore deleted memory)`,
    `Conflict: ${path(second)} (edit memory)`,
    `Retain: ${path(third)}`,
  ])
  expect(prepareExport(local, remote, true).files).toEqual({ ...remote, ...local })
  expect(prepareExport({}, remote, true).files).toEqual(remote)
})

test("a second device receives learned strength but requires its own approval before recall", async () => {
  using source = profile()
  const text = "Prefer metric units"
  await MemoryStore.run(["enable"])
  const started = (await MemoryStore.run(["learn-on"])).scanRequested
  const id = (await MemoryStore.run(["add", text])).items[0].id
  await MemoryStore.run(["share", id])
  await MemoryStore.run(["add", "Local only"])
  await MemoryStore.learn([{ text, source: "private-source", updated: started }], started + 1)
  const save = await preview("export", source.target)
  expect((await run(["export", source.target, save.token])).ok).toBe(true)
  const backup = await Bun.file(source.target).text()
  expect(backup).not.toContain("private-source")
  expect(backup).not.toContain("Local only")
  using target = profile()
  const restore = await preview("import", source.target)
  expect((await run(["import", source.target, restore.token])).ok).toBe(true)
  expect(await Bun.file(target.file(path(id))).json()).toMatchObject({ id, text, strength: 2 })
  const state = await MemoryStore.run(["list"])
  expect(state.enabled).toBe(false)
  expect(state.learning).toBe(false)
  expect(state.items).toMatchObject([{ id, status: "imported", evidence: 2 }])
  await MemoryStore.run(["enable"])
  expect(await MemoryStore.recall("metric")).toBe("")
  await MemoryStore.run(["accept", id])
  expect(await MemoryStore.recall("metric")).toContain(text)
})
