import { expect, test } from "bun:test"
import { InputRenderable, TextareaRenderable } from "@opentui/core"
import { createAppFixture } from "./fixture/app"
import { json } from "./fixture/tui-client"
import { until } from "./fixture/turn"

type SessionInput = { id?: string; location?: { directory: string } }

const location = {
  directory: "/tmp/opencode/packages/tui",
  project: { id: "project", directory: "/tmp/opencode", canonical: "/tmp/opencode" },
}

function sessionInfo(record: SessionInput) {
  return {
    ...record,
    location: record.location ?? { directory: location.directory },
    projectID: "project",
    cost: 0,
    tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    time: { created: 0, updated: 0 },
  }
}

async function launch(options: { failCreates?: number; pin?: "cli" | "agent" } = {}) {
  const attempts: (string | undefined)[] = []
  const created: SessionInput[] = []
  const prompts: string[] = []
  const models: unknown[] = []
  const model = options.pin === "agent" ? { providerID: "demo", id: "model" } : undefined
  let failures = options.failCreates ?? 0
  const setup = await createAppFixture({
    args: { newSessionID: "ses_chosen", model: options.pin === "cli" ? "demo/model" : undefined },
    config: { animations: false, keybinds: { "session.new": "f6" } },
    fetch: async (url, request) => {
      if (url.pathname === "/api/agent")
        return json({ location, data: [{ id: "build", mode: "primary", hidden: false, permissions: [], model }] })
      if (url.pathname === "/api/provider") return json({ location, data: [{ id: "demo", name: "Demo" }] })
      if (url.pathname === "/api/model")
        return json({ location, data: [{ id: "model", providerID: "demo", name: "Demo Model", variants: [] }] })
      if (url.pathname === "/api/session" && request.method === "POST") {
        const record: SessionInput = await request.json()
        attempts.push(record.id)
        if (failures > 0) {
          failures--
          return json({ message: "create failed" }, { status: 500 })
        }
        created.push(record)
        return json({ data: sessionInfo(record) })
      }
      if (/^\/api\/session\/[^/]+\/prompt$/.test(url.pathname)) {
        prompts.push(url.pathname.split("/")[3] ?? "")
        return json({ data: {} })
      }
      if (/^\/api\/session\/[^/]+\/(message|inbox|permission)$/.test(url.pathname))
        return json({ data: [], cursor: {} })
      if (/^\/api\/session\/[^/]+\/(agent|model)$/.test(url.pathname)) {
        if (url.pathname.endsWith("/model")) models.push(await request.json())
        return new Response(null, { status: 204 })
      }
      if (/^\/api\/session\/[^/]+$/.test(url.pathname)) {
        const record = created.find((item) => item.id === url.pathname.split("/")[3])
        if (!record) return json({ message: "not found" }, { status: 404 })
        return json({ data: sessionInfo(record) })
      }
      return undefined
    },
  })
  return { setup, attempts, created, prompts, models }
}

async function searchServerDefault(setup: Awaited<ReturnType<typeof createAppFixture>>, available: boolean) {
  setup.mockInput.pressKey("p", { ctrl: true })
  await setup.waitFor(() => setup.renderer.currentFocusedRenderable instanceof InputRenderable)
  await setup.mockInput.typeText("allow fallback")
  if (available) {
    await setup.waitForFrame((frame) => frame.includes("Send with server default (allow fallback)"))
    return
  }
  await setup.waitForFrame((frame) => frame.includes("No results found"))
  setup.mockInput.pressEscape()
  await setup.waitFor(() => setup.renderer.currentFocusedRenderable instanceof TextareaRenderable)
}

test("only the explicit server-default action sends a new prompt without committing the composer model", async () => {
  const run = await launch()
  await using setup = run.setup
  await setup.ready
  await setup.waitForFrame((frame) => frame.includes("Demo Model"))
  await searchServerDefault(setup, false)
  await setup.mockInput.typeText("hello")
  await searchServerDefault(setup, true)
  expect(run.attempts).toEqual([])
  setup.mockInput.pressEnter()
  await until(() => run.prompts.length > 0)
  expect(run.prompts).toEqual(["ses_chosen"])
  expect(run.created[0]).not.toHaveProperty("model")
  expect(run.models).toEqual([])

  await setup.waitFor(() => setup.renderer.currentFocusedRenderable instanceof TextareaRenderable)
  await setup.mockInput.typeText("next")
  await searchServerDefault(setup, false)
  setup.mockInput.pressEnter()
  await until(() => run.prompts.length > 1)
  expect(run.models).toEqual([{ model: { providerID: "demo", id: "model" } }])
})

test.each(["cli", "agent"] as const)("server default cannot override the %s model pin", async (pin) => {
  const run = await launch({ pin })
  await using setup = run.setup
  await setup.ready
  await setup.waitForFrame((frame) => frame.includes("Demo Model"))
  await setup.mockInput.typeText("hello")
  await searchServerDefault(setup, false)
  setup.mockInput.pressEnter()
  await until(() => run.prompts.length > 0)
  const model = { providerID: "demo", id: "model" }
  expect(run.created[0]).toMatchObject({ model })
  expect(run.models).toEqual([{ model }])
})

test("the first new session uses the launch session ID and later ones mint their own", async () => {
  const run = await launch()
  await using setup = run.setup

  await setup.ready
  await setup.waitForFrame((frame) => frame.includes("Demo Model"))
  await setup.mockInput.typeText("hello")
  setup.mockInput.pressEnter()
  await setup.waitForFrame(() => run.prompts.length === 1)
  expect(run.prompts[0]).toBe("ses_chosen")
  expect(run.created.map((item) => item.id)).toEqual(["ses_chosen"])

  setup.mockInput.pressKey("F6")
  await setup.renderOnce()
  await setup.mockInput.typeText("again")
  setup.mockInput.pressEnter()
  await setup.waitForFrame(() => run.created.length === 2)
  expect(run.created[1]?.id).toMatch(/^ses/)
  expect(run.created[1]?.id).not.toBe("ses_chosen")
})

test("a failed first create keeps the launch session ID for the retry", async () => {
  const run = await launch({ failCreates: 1 })
  await using setup = run.setup

  await setup.ready
  await setup.waitForFrame((frame) => frame.includes("Demo Model"))
  await setup.mockInput.typeText("hello 中文")
  setup.mockInput.pressEnter()
  await setup.waitForFrame((frame) => frame.includes("Creating a session failed") && frame.includes("hello"))
  expect(run.attempts).toEqual(["ses_chosen"])
  await setup.mockInput.typeText("!")
  expect(setup.renderer.currentFocusedEditor?.plainText).toBe("hello 中文!")

  setup.mockInput.pressEnter()
  await setup.waitForFrame(() => run.created.length === 1)
  expect(run.attempts).toEqual(["ses_chosen", "ses_chosen"])
})
