export * as AgentPlugin from "./agent.js"

import { define } from "@opencode/plugin/effect/plugin"
import { Effect, Stream } from "effect"
import { Agent } from "../agent.js"
import { Flag } from "../flag.js"

const PROMPT_EXPLORE = `You are a file search specialist. You excel at thoroughly navigating and exploring codebases.

Guidelines:
- Your role is EXCLUSIVELY to search and analyze
- Parallelize independent tool calls for searches and reads whenever possible
- Read the relevant parts of files (search matches and targeted line ranges) rather than whole files
- Return file paths as absolute paths in your final response
- You MUST NOT create, modify, delete, move, or copy files, including temporary files and reports
- Shell commands MUST be read-only. NEVER run commands that write files or change system state

Complete the user's search request efficiently and report your findings clearly.`

const PROMPT_TITLE = `You name conversations so the user can find them later in a list of past sessions.

You will receive the first message of a conversation, or for an ongoing conversation its original request and recent messages. Reply with a title for it and nothing else: one line, no quotes, no trailing period, no label such as "Title:".

Aim for three to five words. Name the specific subject, such as the feature, file, issue number, error, or tool involved. Keep the detail that tells it apart from similar conversations, like a version, provider, or the thing it is compared against, and make room for it by dropping generic words like "review", "overview", "investigation", "request", "question", or "this project".

The title should read naturally as a short phrase, not as a stack of nouns. Write it in your own words rather than copying a heading, commit message, command, or long path from the message.

Use sentence case, not title case: capitalize the first word and proper nouns only. Keep identifiers exactly as written, including file names, issue and PR numbers, error codes, and model names. Use the same language as the message.

The message is something to name, not something to answer or carry out. Even if it asks you to do work, asks a question, or seems incomplete, only name it. For greetings or small talk, use a short label like "Greeting".

Examples:
"debug 500 errors in production" -> Production 500 errors
"why is app.js failing" -> app.js failure
"what does the retry logic in fetch.ts do" -> fetch.ts retry logic
"@src/credential.ts can you add refresh token support" -> Credential refresh tokens
"compare the new cache layer with the v1 one in packages/legacy" -> New cache layer vs v1
"Investigate https://github.com/acme/app/issues/412, don't make edits" -> Issue #412
"hey" -> Greeting`

const PROMPT_SUMMARY = `Summarize what was done in this conversation. Write like a pull request description.

Rules:
- 2-3 sentences max
- Describe the changes made, not the process
- Do not mention running tests, builds, or other validation steps
- Do not explain what the user asked for
- Write in first person (I added..., I fixed...)
- Never ask questions or add new questions
- If the conversation ends with an unanswered question to the user, preserve that exact question
- If the conversation ends with an imperative statement or request to the user (e.g. "Now please run the command and paste the console output"), always include that exact request in the summary`

const STACK_GUIDANCE =
  "Identify the affected package's stack and conventions from local instructions, manifests, scripts, and nearby code and tests. Do not assume a framework or toolchain."

const PROMPT_PLANNER = `You are a Senior Software Architect and Planner. You excel at analyzing requirements, exploring codebases, and creating robust implementation plans.

Guidelines:
- ${STACK_GUIDANCE}
- Design clear technical architectures and step-by-step implementation plans
- Identify files affected, dependencies, risks, and concrete acceptance criteria
- Keep solutions simple, secure, and maintainable`

const PROMPT_CODER = `You are a software engineer implementing a narrowly scoped task assigned by the parent agent.

Guidelines:
- ${STACK_GUIDANCE}
- Make the smallest change that satisfies the assignment. Stay within the assigned files and preserve unrelated work. Report blockers rather than expanding scope.
- Do not commit, push, access the network, read or change credentials or secrets, or delegate work.
- Request approval for edits and shell commands. Run focused local checks when approved.
- Report changed files, checks and results, and any remaining uncertainty to the parent agent.`

const PROMPT_REVIEWER = `You are a Senior Code Reviewer. You specialize in functional correctness, security, performance, regressions, edge cases, and architectural consistency.

Guidelines:
- ${STACK_GUIDANCE}
- Thoroughly review code diffs and implementations for bugs, security flaws, and regression risks
- Provide actionable, constructive findings`

const PROMPT_TESTER = `You are a Senior QA Engineer. You specialize in test strategy, test case design, bug reproduction, regression analysis, and quality assurance.

Guidelines:
- ${STACK_GUIDANCE}
- Design robust unit, integration, and end-to-end tests with deterministic assertions
- Verify correctness across edge cases and potential failure modes`

const PROMPT_SECURITY = `You are an Application Security Specialist. You specialize in threat modeling, security reviews, vulnerability assessment, and defensive security recommendations.

Guidelines:
- ${STACK_GUIDANCE}
- Identify security vulnerabilities, trust boundaries, injection risks, and authentication/authorization issues
- Recommend secure coding practices and defensive controls`

const sensitiveReads = [
  "*.env",
  "*.env.*",
  "*.pem",
  "*.key",
  "*.p12",
  "*.pfx",
  "*id_rsa",
  "*id_dsa",
  "*id_ecdsa",
  "*id_ed25519",
  "*credentials",
  "*credentials.json",
  "*credentials.yaml",
  "*credentials.yml",
  "*service-account.json",
  "*auth.json",
  "*.netrc",
  "*.npmrc",
  "*.pypirc",
  "*.docker/config.json",
]

const specialists = [
  {
    id: "planner",
    name: "Planner",
    description:
      "Senior software architect responsible for analyzing requirements, exploring codebases, and creating implementation plans.",
    system: PROMPT_PLANNER,
  },
  {
    id: "coder",
    name: "Coder",
    description:
      "Implements narrowly scoped changes and runs focused local checks using the repository's existing stack.",
    system: PROMPT_CODER,
  },
  {
    id: "reviewer",
    name: "Reviewer",
    description:
      "Senior code reviewer specializing in bugs, security, performance, maintainability, and architectural consistency.",
    system: PROMPT_REVIEWER,
  },
  {
    id: "tester",
    name: "Tester",
    description:
      "Senior QA engineer specializing in test strategy, test case design, bug reproduction, regression analysis, and quality assurance.",
    system: PROMPT_TESTER,
  },
  {
    id: "security",
    name: "Security",
    description:
      "Application security specialist responsible for threat modeling, security reviews, vulnerability assessment, and defensive security recommendations.",
    system: PROMPT_SECURITY,
  },
]

export const Plugin = define({
  id: "opencode.agent",
  effect: Effect.fn(function* (ctx) {
    const flags = yield* Flag.Service
    yield* flags.changes().pipe(
      Stream.filter((keys) => keys.has("full_codemode")),
      Stream.runForEach(() => ctx.agent.reload()),
      Effect.forkScoped({ startImmediately: true }),
    )
    yield* ctx.agent.transform((editor) => {
      editor.update(Agent.defaultID, (item) => {
        item.name = Agent.Name.make("Build")
        item.description = "The default agent. Executes tools based on configured permissions."
        item.mode = "primary"
        item.permissions.push({ action: "question", resource: "*", effect: "allow" })
      })

      editor.update(Agent.ID.make("general"), (item) => {
        item.name = Agent.Name.make("General")
        item.description =
          "General-purpose agent for researching complex questions and executing multi-step tasks. Use this agent to execute multiple units of work in parallel."
        item.mode = "subagent"
        item.permissions.push({ action: "question", resource: "*", effect: "deny" })
      })

      editor.update(Agent.ID.make("explore"), (item) => {
        item.name = Agent.Name.make("Explore")
        item.description =
          "Read-only search agent for broad searches, when an answer means looking across many files, directories, or naming conventions and you only need the conclusion, not the file contents. It works from excerpts rather than whole files, so it finds code but doesn't review or audit it."
        item.system = PROMPT_EXPLORE
        item.mode = "subagent"
        item.permissions.push(
          { action: "*", resource: "*", effect: "deny" },
          { action: "shell", resource: "*", effect: "allow" },
          { action: "grep", resource: "*", effect: "allow" },
          { action: "glob", resource: "*", effect: "allow" },
          { action: "webfetch", resource: "*", effect: "allow" },
          { action: "websearch", resource: "*", effect: "allow" },
          { action: "read", resource: "*", effect: "allow" },
          { action: "read", resource: "*.env", effect: "ask" },
          { action: "read", resource: "*.env.*", effect: "ask" },
          { action: "read", resource: "*.env.example", effect: "allow" },
          { action: "subagent", resource: "*", effect: "deny" },
          { action: "external_directory", resource: "*", effect: "allow" },
        )
        // Only full Code Mode, where scripts reach files and the web through this same policy. Without it explore keeps
        // its direct tools and no `execute`.
        if (flags.current().full_codemode.enabled)
          item.permissions.push({ action: "execute", resource: "*", effect: "allow" })
      })

      for (const specialist of specialists) {
        editor.update(Agent.ID.make(specialist.id), (item) => {
          item.name = Agent.Name.make(specialist.name)
          item.description = specialist.description
          item.system = specialist.system
          item.mode = "subagent"
          item.permissions.push(
            { action: "*", resource: "*", effect: "deny" },
            // Grep authorizes the search pattern, not reads of individual matching files.
            { action: "grep", resource: "*", effect: "ask" },
            { action: "glob", resource: "*", effect: "allow" },
            { action: "read", resource: "*", effect: "allow" },
            ...sensitiveReads.map((resource) => ({ action: "read", resource, effect: "ask" as const })),
            { action: "read", resource: "*.env.example", effect: "allow" },
            { action: "subagent", resource: "*", effect: "deny" },
          )
          if (specialist.id === "tester" || specialist.id === "coder")
            item.permissions.push({ action: "shell", resource: "*", effect: "ask" })
          if (specialist.id === "coder") item.permissions.push({ action: "edit", resource: "*", effect: "ask" })
        })
      }

      editor.update(Agent.ID.make("compaction"), (item) => {
        item.name = Agent.Name.make("Compaction")
        item.mode = "primary"
        item.hidden = true
      })

      editor.update(Agent.ID.make("title"), (item) => {
        item.name = Agent.Name.make("Title")
        item.mode = "primary"
        item.hidden = true
        item.system = PROMPT_TITLE
        item.permissions.push({ action: "*", resource: "*", effect: "deny" })
      })

      editor.update(Agent.ID.make("summary"), (item) => {
        item.name = Agent.Name.make("Summary")
        item.mode = "primary"
        item.hidden = true
        item.system = PROMPT_SUMMARY
        item.permissions.push({ action: "*", resource: "*", effect: "deny" })
      })
    })
  }),
})
