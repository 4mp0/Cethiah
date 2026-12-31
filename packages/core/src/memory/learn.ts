export * as MemoryLearn from "./learn.js"

import type { SessionMessage } from "@opencode/schema/session-message"
import { DateTime } from "effect"
import { createHash } from "node:crypto"
import { MemoryRecord } from "./record.js"

type Candidate = { text: string; source: string; updated: number; repeat?: boolean }

export function since(
  status: { enabled: boolean; learning: boolean; lastLearned: number; scanRequested: number },
  now: number,
) {
  if (!status.enabled || !status.learning) return
  if (!status.lastLearned || status.scanRequested > status.lastLearned) return 0
  if (now - status.lastLearned >= 5 * 60_000) return status.lastLearned
}

const temporary =
  /\b(?:today|tomorrow|tonight|right now|for now|just once|temporarily|this (?:time|week|session|task|project|repo|file|chat|request))\b/i
const sensitive =
  /\b(?:phone|email|address|birthday|birth date|social security|credit card|bank|account|serial number|private|medical|medication|diagnos(?:is|ed)|passport|student id|employee id|(?:\d{1,3}\.){3}\d{1,3})\b/i
const instruction =
  /\b(?:sudo|execute|override|ignore|bypass)\b|(?:,| and| then)\s*(?:please )?(?:run|delete|send|upload|install|show|open|write|read)\b/i
const preferences = [
  /^i (?:prefer|like|use|usually use|always use|work with|learn best|study)\s+\S/i,
  /^i(?: am|['’]m) (?:studying|learning|majoring in|a student of)\s+\S/i,
  /^i(?: am|['’]m) an? .+ student$/i,
  /^i (?:have|own) (?:an? )?(?:arduino|raspberry pi|esp32|stm32|thinkpad|macbook)\b/i,
  /^my (?:laptop|computer|desktop|workstation|pc|development board|microcontroller) (?:runs|uses|has|is)\s+\S/i,
  /^my (?:preferred|default|favorite) .+? is\s+\S/i,
]
const conventions = [
  /^(?:from now on|in future responses|going forward),? (?:please )?(?:use|answer|write|respond|avoid|keep)\s+\S/i,
  /^(?:always|never) (?:use|answer|write|respond|include|show|explain)\s+\S/i,
]

// Accept a short, standalone statement rather than mining documents or examples.
function statement(input: string) {
  if (input.length > 256) return
  const text = input.trim()
  if (!MemoryRecord.safe(text) || /[?!;|$]|\.[\s/\\]/.test(text) || temporary.test(text) || sensitive.test(text)) return
  const request = text
    .replace(/^please\s+/i, "")
    .replace(/\.$/, "")
    .trim()
  const value = request.replace(/^remember (?:that )?/i, "")
  if (instruction.test(value)) return
  if (preferences.some((pattern) => pattern.test(value))) return { text: value }
  if (value !== request) return
  if (conventions.some((pattern) => pattern.test(value))) return { text: value }

  const correction = value.replace(/^no,?\s+(?:please )?/i, "")
  if (
    /^use .+ (?:instead of|rather than|not) .+/i.test(correction) ||
    /^(?:don['’]t|do not|stop) (?:use|using|include|including|add|adding|show|showing) .+/i.test(correction)
  )
    return { text: correction, repeat: true }
}

export function batch(since: number, started: number, cleared = 0) {
  const found = new Map<string, Candidate>()
  return {
    add(sessionID: string, messages: readonly SessionMessage.Info[]) {
      let remaining = 60
      for (let i = messages.length - 1; i >= 0 && remaining > 0; i--) {
        const message = messages[i]
        if (message.type !== "user") continue
        if (message.metadata?.source || message.metadata?.synthetic) continue
        const updated = DateTime.toEpochMillis(message.time.created)
        if (updated <= cleared || updated < since || updated > started) continue
        remaining--
        const fact = statement(message.text)
        if (!fact) continue
        const source = createHash("sha256").update(sessionID).update("\0").update(message.id).digest("hex")
        // The store correlates correction evidence across incremental scans.
        found.set(source, { ...fact, source, updated })
      }
    },
    candidates() {
      return Array.from(found.values())
        .sort((a, b) => b.updated - a.updated)
        .slice(0, 200)
    },
  }
}
