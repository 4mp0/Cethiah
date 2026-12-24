import { Buffer } from "node:buffer"
import { execFileSync } from "node:child_process"
import { homedir } from "node:os"
import { join } from "node:path"

const file = "/contents/cethiah-profile.json"
const limit = 900 * 1024

export async function download(repo: string): Promise<string> {
  const request = await repository(repo)
  const data = await request(file)
  if (!data) throw new Error("Profile not found on the default branch")
  if (data.type !== "file" || data.encoding !== "base64" || typeof data.content !== "string")
    throw new Error("Expected a GitHub profile file up to 900 KiB")

  const encoded = data.content.replace(/[\r\n]/g, "")
  const bytes = Buffer.from(encoded, "base64")
  if (bytes.length > limit || bytes.length !== data.size || bytes.toString("base64") !== encoded)
    throw new Error("Invalid GitHub profile encoding")
  const text = bytes.toString("utf8")
  if (!Buffer.from(text).equals(bytes)) throw new Error("Invalid UTF-8 in GitHub profile")
  return profile(text)
}

export async function revision(repo: string): Promise<string> {
  const request = await repository(repo)
  return version(await request(file))
}

function version(current: Record<string, unknown> | undefined) {
  if (!current) return "new"
  if (current.type !== "file") throw new Error("Expected a GitHub profile file")
  return sha(current.sha)
}

export async function upload(repo: string, text: string, expected: string): Promise<string> {
  if (expected !== "new") sha(expected)
  const content = Buffer.from(profile(text)).toString("base64")
  const request = await repository(repo)
  if (version(await request(file)) !== expected) throw new Error("GitHub profile changed. Review it before uploading.")
  const result = await request(file, {
    message: "Update Cethiah profile",
    content,
    sha: expected === "new" ? undefined : expected,
  })
  if (!object(result?.commit)) throw new Error("Missing GitHub commit")
  return sha(result.commit.sha)
}

function profile(text: string) {
  if (typeof text !== "string" || Buffer.byteLength(text) > limit) throw new Error("Expected JSON up to 900 KiB")
  try {
    JSON.parse(text)
  } catch {
    // Parser diagnostics can include excerpts of the profile.
    throw new Error("Invalid profile JSON")
  }
  return text
}

function sha(value: unknown) {
  if (typeof value !== "string" || !/^[a-f0-9]{40}$/i.test(value)) throw new Error("Invalid GitHub SHA")
  return value
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

async function repository(repo: string) {
  if (typeof repo !== "string" || !/^[a-z0-9][a-z0-9-]{0,38}\/(?!\.{1,2}$)[a-z0-9_.-]{1,100}$/i.test(repo))
    throw new Error("Expected a GitHub repository in owner/repo format")
  // Resolve credentials only in this short-lived transfer, never in the GUI,
  // background service, plugin store or tool environment.
  const token = execFileSync("/usr/bin/gh", ["auth", "token", "--hostname", "github.com"], {
    env: {
      HOME: homedir(),
      PATH: "/usr/bin:/bin",
      GH_CONFIG_DIR: join(homedir(), ".config/gh"),
      DBUS_SESSION_BUS_ADDRESS: process.env.DBUS_SESSION_BUS_ADDRESS,
      XDG_RUNTIME_DIR: process.env.XDG_RUNTIME_DIR,
    },
    stdio: ["ignore", "pipe", "ignore"],
    encoding: "utf8",
    timeout: 5000,
    maxBuffer: 4096,
  }).trim()
  if (!token || !/^[A-Za-z0-9_]{1,1024}$/.test(token)) throw new Error("Set a valid CETHIAH_GITHUB_TOKEN")

  async function request(path: "" | typeof file, body?: Record<string, unknown>) {
    const response = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      method: body ? "PUT" : "GET",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "cethiah-profile",
      },
      body: JSON.stringify(body),
    }).catch(() => {
      throw new Error("GitHub request failed or timed out")
    })
    if (!response.ok) {
      if (path === file && !body && response.status === 409) {
        const error = await read(response)
        if (error.message === "Git Repository is empty.") return
        throw new Error("GitHub repository conflict (HTTP 409)")
      }
      await response.body?.cancel().catch(() => {})
      if (path === file && !body && response.status === 404) return
      throw new Error(`GitHub request failed (HTTP ${response.status})`)
    }
    return read(response)
  }

  const info = await request("")
  if (
    info?.private !== true ||
    info.visibility !== "private" ||
    typeof info.full_name !== "string" ||
    info.full_name.toLowerCase() !== repo.toLowerCase()
  )
    throw new Error("Expected an existing private GitHub repository matching owner/repo")
  return request
}

async function read(response: Response) {
  const reader = response.body?.getReader()
  if (!reader) throw new Error("Missing GitHub response")
  // Allow for base64 expansion and metadata, even without a Content-Length.
  const bytes = Buffer.alloc(2 * limit)
  let size = 0
  try {
    while (true) {
      const part = await reader.read()
      if (part.done) break
      if (size + part.value.byteLength > bytes.length) {
        await reader.cancel()
        throw new Error()
      }
      bytes.set(part.value, size)
      size += part.value.byteLength
    }
    const data: unknown = JSON.parse(bytes.toString("utf8", 0, size))
    if (object(data)) return data
  } catch {
    throw new Error("Invalid, oversized or incomplete GitHub response")
  }
  throw new Error("Invalid GitHub response")
}
