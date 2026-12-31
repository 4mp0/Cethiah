import { Buffer } from "node:buffer"
import { spawn } from "node:child_process"
import { homedir } from "node:os"

const file = "cethiah-profile.json"
const limit = 900 * 1024

export async function download(repo: string): Promise<string> {
  const current = await revision(repo)
  if (!current.text) throw new Error("Profile not found on the default branch")
  return current.text
}

export async function revision(repo: string) {
  const request = await repository(repo)
  const data = await request(file)
  if (!data) return { sha: "new", text: null }
  if (data.type !== "file" || data.encoding !== "base64" || typeof data.content !== "string")
    throw new Error("Expected a GitHub profile file up to 900 KiB")

  const encoded = data.content.replace(/[\r\n]/g, "")
  const bytes = Buffer.from(encoded, "base64")
  if (bytes.length > limit || bytes.length !== data.size || bytes.toString("base64") !== encoded)
    throw new Error("Invalid GitHub profile encoding")
  const text = bytes.toString("utf8")
  if (!Buffer.from(text).equals(bytes)) throw new Error("Invalid UTF-8 in GitHub profile")
  return { sha: version(data), text: profile(text) }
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

function slug(value: string) {
  const input = value.trim()
  const web = /^https:\/\/github\.com\/([^/?#]+\/[^/?#]+?)(?:\.git)?\/?$/.exec(input)
  const ssh = /^git@github\.com:([^/?#]+\/[^/?#]+?)(?:\.git)?$/.exec(input)
  const repo = web?.[1] ?? ssh?.[1] ?? input
  if (!/^[a-z0-9][a-z0-9-]{0,38}\/(?!\.{1,2}$)[a-z0-9_.-]{1,100}$/i.test(repo))
    throw new Error("Expected owner/repo or a GitHub repository URL")
  return repo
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

async function repository(value: string) {
  const repo = slug(value)
  async function request(path: string, body?: Record<string, unknown>) {
    let output: string
    try {
      output = await command(
        [
          "api",
          ...(body ? ["--method", "PUT", "--input", "-"] : []),
          `repos/${repo}${path ? `/contents/${path}` : ""}`,
        ],
        body ? JSON.stringify(body) : undefined,
      )
    } catch (error) {
      const message = error instanceof Error ? error.message : ""
      if (message.includes("HTTP 404") && path) return
      const status = /HTTP (\d{3})/.exec(message)?.[1]
      if (status) throw new Error(`GitHub request failed (HTTP ${status})`)
      throw new Error("GitHub CLI request failed. Run `gh auth login` on this machine first.")
    }
    try {
      const result: unknown = JSON.parse(output)
      return object(result) ? result : undefined
    } catch {
      throw new Error("Invalid GitHub response")
    }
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

function command(args: string[], input?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn("gh", args, {
      env: {
        PATH: process.env.PATH ?? "",
        HOME: homedir(),
        ...(process.env.USERPROFILE ? { USERPROFILE: process.env.USERPROFILE } : {}),
        ...(process.env.XDG_CONFIG_HOME ? { XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME } : {}),
        ...(process.env.APPDATA ? { APPDATA: process.env.APPDATA } : {}),
        ...(process.env.GH_CONFIG_DIR ? { GH_CONFIG_DIR: process.env.GH_CONFIG_DIR } : {}),
        ...(process.env.DBUS_SESSION_BUS_ADDRESS
          ? { DBUS_SESSION_BUS_ADDRESS: process.env.DBUS_SESSION_BUS_ADDRESS }
          : {}),
        ...(process.env.XDG_RUNTIME_DIR ? { XDG_RUNTIME_DIR: process.env.XDG_RUNTIME_DIR } : {}),
      },
      stdio: ["pipe", "pipe", "pipe"],
    })
    const stdout: Buffer[] = []
    const stderr: Buffer[] = []
    let stdoutBytes = 0
    let stderrBytes = 0
    let settled = false
    const timer = setTimeout(() => finish(new Error("GitHub CLI request timed out")), 15_000)

    function finish(error?: Error, output?: string) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (error) {
        child.kill()
        reject(error)
        return
      }
      resolve(output ?? "")
    }

    child.stdout.on("data", (chunk: Buffer) => {
      stdoutBytes += chunk.length
      if (stdoutBytes > 2 * limit) return finish(new Error("GitHub response too large"))
      stdout.push(chunk)
    })
    child.stderr.on("data", (chunk: Buffer) => {
      if (stderrBytes >= 16 * 1024) return
      const remaining = 16 * 1024 - stderrBytes
      stderr.push(chunk.subarray(0, remaining))
      stderrBytes += Math.min(chunk.length, remaining)
    })
    child.on("error", () => finish(new Error("GitHub CLI could not be started")))
    child.on("close", (code) => {
      if (settled) return
      if (code !== 0) {
        const status = /HTTP (\d{3})/.exec(Buffer.concat(stderr).toString("utf8"))?.[1]
        finish(new Error(status ? `HTTP ${status}` : "GitHub CLI request failed"))
        return
      }
      finish(undefined, Buffer.concat(stdout).toString("utf8").trim())
    })
    child.stdin.on("error", () => finish(new Error("GitHub CLI request input failed")))
    child.stdin.end(input)
  })
}
