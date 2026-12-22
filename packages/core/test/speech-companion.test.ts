import { describe, expect, test } from "bun:test"
import { SpeechCompanion } from "../src/session/speech-companion"

describe("SpeechCompanion", () => {
  test("initializes without throwing when SpeechRecognition is missing in node", () => {
    const companion = new SpeechCompanion()
    expect(companion.isSupported()).toBe(false)
  })

  test("handles start and stop safely when unsupported", () => {
    const companion = new SpeechCompanion()
    expect(() => companion.start(() => {})).not.toThrow()
    expect(() => companion.stop()).not.toThrow()
  })
})
