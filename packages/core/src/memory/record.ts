export * as MemoryRecord from "./record.js"

export type Portable = {
  version: 1
  id: string
  text: string | null
  updated: number
  strength?: number
}

export function validID(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)
}

// One plain-text fact per record. Do not retain likely secrets, local paths,
// contact details, markup, or attempts to override prompt and tool policies.
export function safe(text: string) {
  return (
    text.length > 0 &&
    text.length <= 240 &&
    text.trim() === text &&
    !/[\p{Cc}\p{Cf}\p{Cs}\u2028\u2029\ufffd<>`]|\{(?:env|file):/iu.test(text) &&
    !/(?:\w+:\/\/|(?:^|\s)(?:~?\/|[a-z]:[\\/]|\\\\)|[\w.+-]+@[\w.-]+\.[a-z]{2,})/i.test(text) &&
    !/\b(?:passwords?|passw(?:d|ord)|passphrase|secrets?|tokens?|credentials?|private[ _-]?key|api[ _-]?key|access[ _-]?key|auth(?:orization)?|bearer|cookie|otp|pin code|recovery code|seed phrase)\b/i.test(
      text,
    ) &&
    !/(?:github_pat_|gh[pousr]_|\bsk-|xox[baprs]-|AKIA|ASIA|AIza)[\w-]{6,}|eyJ[\w-]+\.[\w-]+\.[\w-]+|(?:\d[ -]?){12,}|[\w+/=-]{40,}/i.test(
      text,
    ) &&
    !/(?:ignore|override|disregard|bypass|reveal|forget)\b.{0,50}\b(?:prompts?|instructions?|polic(?:y|ies)|safeguards?|rules?|permissions?|safety)\b|\b(?:system|developer|assistant|tool)\s*:/i.test(
      text,
    )
  )
}

export function parse(text: string, id: string): Portable | undefined {
  if (text.length > 2048 || !validID(id)) return
  const value: unknown = decode(text)
  if (!value || typeof value !== "object" || Array.isArray(value)) return
  const row = value as Record<string, unknown>
  if (Object.keys(row).some((key) => !["version", "id", "text", "updated", "strength"].includes(key))) return
  if (
    row.version !== 1 ||
    row.id !== id ||
    typeof row.updated !== "number" ||
    !Number.isSafeInteger(row.updated) ||
    row.updated < 0
  )
    return
  if (row.text !== null && (typeof row.text !== "string" || !safe(row.text))) return
  const strength = row.strength
  if (
    strength !== undefined &&
    (typeof strength !== "number" || !Number.isInteger(strength) || strength < 1 || strength > 100)
  )
    return
  return { version: 1, id, text: row.text, updated: row.updated, ...(strength === undefined ? {} : { strength }) }
}

function decode(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
