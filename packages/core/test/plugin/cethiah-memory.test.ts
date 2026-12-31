import { expect } from "bun:test"
import { MemoryStore } from "@opencode/core/memory/store"
import { CethiahMemoryPlugin } from "@opencode/core/plugin/cethiah-memory"
import { HomeMemoryPlugin } from "@opencode/core/plugin/home-memory"
import { Money } from "@opencode/schema/money"
import { Project } from "@opencode/schema/project"
import { AbsolutePath } from "@opencode/schema/schema"
import { Session } from "@opencode/schema/session"
import { SessionMessage } from "@opencode/schema/session-message"
import { WorkspaceID } from "@opencode/schema/workspace-id"
import { DateTime, Effect } from "effect"
import { withEnv } from "../fixture/env"
import { withTempDir } from "../fixture/tmpdir"
import { it } from "../lib/effect"

function session(updated: number) {
  return Session.Info.make({
    id: Session.ID.create(),
    projectID: Project.ID.global,
    cost: Money.USD.zero,
    tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    time: { created: DateTime.makeUnsafe(0), updated: DateTime.makeUnsafe(updated) },
    location: { directory: AbsolutePath.make("/project") },
  })
}

it.effect("reads only updated local conversations and excludes maintenance, automations and shared fork history", () =>
  Effect.gen(function* () {
    const active = session(100)
    const message = SessionMessage.User.make({
      type: "user",
      id: SessionMessage.ID.create(),
      time: { created: DateTime.makeUnsafe(80) },
      text: "I prefer detailed explanations",
    })
    const data: Session.Info[] = [
      { ...session(200), metadata: { [HomeMemoryPlugin.MAINTENANCE_METADATA_KEY]: true } },
      { ...session(180), metadata: { automation: "assistant" } },
      { ...session(160), location: { ...active.location, workspaceID: WorkspaceID.create() } },
      { ...session(150), fork: { sessionID: active.id, boundary: { type: "through", messageID: message.id } } },
      active,
      session(10),
    ]
    const facts = yield* CethiahMemoryPlugin.collect(
      {
        list: (options) => {
          expect(options).toEqual({ parentID: null, archived: false, order: "desc", limit: 40 })
          return Effect.succeed({ data, cursor: {} })
        },
        context: ({ sessionID }) => {
          expect(sessionID).toBe(active.id)
          return Effect.succeed([message])
        },
      },
      50,
      220,
    )
    expect(facts.map((fact) => fact.text)).toEqual([message.text])
  }),
)

it.effect("a failed context read propagates so the learning cursor can retry", () =>
  Effect.gen(function* () {
    const result = yield* CethiahMemoryPlugin.collect(
      {
        list: () => Effect.succeed({ data: [session(100)], cursor: {} }),
        context: () => Effect.fail("unavailable"),
      },
      0,
      150,
    ).pipe(Effect.flip)
    expect(result).toBe("unavailable")
  }),
)

it.effect("a correction requires distinct messages, even across manual and incremental polls", () =>
  withTempDir((dir) =>
    withEnv({ OPENCODE_CONFIG_DIR: dir.path }, () =>
      Effect.gen(function* () {
        const run = (action: string) => Effect.tryPromise(() => MemoryStore.run([action]))
        const history = (text: string, time: number) => {
          const page = { data: [session(time)], cursor: {} }
          const message = SessionMessage.User.make({
            type: "user",
            id: SessionMessage.ID.create(),
            time: { created: DateTime.makeUnsafe(time) },
            text,
          })
          return {
            list: () => Effect.succeed(page),
            context: () => Effect.succeed([message]),
          }
        }
        yield* run("enable")
        const first = yield* run("learn-on")
        const conversation = history("No, use Bun instead of npm.", 100)
        yield* CethiahMemoryPlugin.poll(conversation, first.scanRequested)
        expect((yield* run("list")).items).toEqual([])
        const again = yield* run("scan")
        yield* CethiahMemoryPlugin.poll(conversation, again.scanRequested)
        expect((yield* run("list")).items).toEqual([])
        const next = history("Please use Bun instead of npm.", again.scanRequested + 1)
        yield* CethiahMemoryPlugin.poll(next, again.scanRequested + 300_000)
        expect((yield* run("list")).items).toEqual([
          expect.objectContaining({ text: "use Bun instead of npm", evidence: 2, status: "suggested" }),
        ])
      }),
    ),
  ),
)

it.effect("live settings gate history reads and manual rescans cannot inflate evidence", () =>
  withTempDir((dir) =>
    withEnv({ OPENCODE_CONFIG_DIR: dir.path }, () =>
      Effect.gen(function* () {
        const run = (action: string) => Effect.tryPromise(() => MemoryStore.run([action]))
        const page = { data: [session(100)], cursor: {} }
        const message = SessionMessage.User.make({
          type: "user",
          id: SessionMessage.ID.create(),
          time: { created: DateTime.makeUnsafe(80) },
          text: "I prefer concise explanations.",
        })
        const reads: number[] = []
        const history = {
          list: () => {
            reads.push(1)
            return Effect.succeed(page)
          },
          context: () => Effect.succeed([message]),
        }
        yield* CethiahMemoryPlugin.poll(history, 100)
        yield* run("enable")
        yield* CethiahMemoryPlugin.poll(history, 100)
        expect(reads).toHaveLength(0)

        const first = yield* run("learn-on")
        yield* CethiahMemoryPlugin.poll(history, first.scanRequested)
        expect(reads).toHaveLength(1)
        const again = yield* run("scan")
        yield* CethiahMemoryPlugin.poll(history, again.scanRequested)
        expect(reads).toHaveLength(2)
        const state = yield* run("list")
        expect(state.lastLearned).toBe(again.scanRequested)
        expect(state.items).toEqual([
          expect.objectContaining({ text: "I prefer concise explanations", evidence: 1, status: "suggested" }),
        ])
        expect(yield* Effect.tryPromise(() => MemoryStore.recall("explanations"))).toBe("")
        yield* run("learn-off")
        yield* CethiahMemoryPlugin.poll(history, again.scanRequested + 500_000)
        expect(reads).toHaveLength(2)

        yield* run("clear")
        yield* run("enable")
        const fresh = yield* run("learn-on")
        yield* CethiahMemoryPlugin.poll(
          { ...history, context: () => Effect.die("read a conversation from before clear") },
          fresh.scanRequested,
        )
        expect((yield* run("list")).items).toEqual([])
      }),
    ),
  ),
)
