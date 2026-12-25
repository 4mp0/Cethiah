import { afterEach, describe, expect, test } from "bun:test"
import { SpeechCompanion } from "../src/session/speech-companion"

interface ResultEvent {
  readonly resultIndex: number
  readonly results: ArrayLike<{ readonly 0: { readonly transcript: string }; readonly isFinal: boolean }>
}

class FakeSpeechRecognition {
  lang = ""
  continuous = false
  interimResults = false
  onresult: ((event: ResultEvent) => void) | null = null
  onerror: ((event: { readonly error: string; readonly message?: string }) => void) | null = null
  onend: (() => void) | null = null
  startCalls = 0
  stopCalls = 0
  startError?: Error
  stopError?: Error

  start() {
    this.startCalls++
    if (this.startError) throw this.startError
  }

  stop() {
    this.stopCalls++
    if (this.stopError) throw this.stopError
    this.onend?.()
  }
}

let recognition: FakeSpeechRecognition | undefined
const original = Object.getOwnPropertyDescriptor(globalThis, "SpeechRecognition")

afterEach(() => {
  if (original) Object.defineProperty(globalThis, "SpeechRecognition", original)
  else Object.defineProperty(globalThis, "SpeechRecognition", { configurable: true, value: undefined })
  recognition = undefined
})

function installRecognition() {
  class MockSpeechRecognition extends FakeSpeechRecognition {
    constructor() {
      super()
      recognition = this
    }
  }
  Object.defineProperty(globalThis, "SpeechRecognition", {
    configurable: true,
    value: MockSpeechRecognition,
  })
}

describe("SpeechCompanion", () => {
  test("initializes without throwing when SpeechRecognition is missing in node", () => {
    const companion = new SpeechCompanion()
    expect(companion.isSupported()).toBe(false)
  })

  test("handles start and stop safely when unsupported", () => {
    const companion = new SpeechCompanion()
    expect(companion.start(() => {})).toBe(false)
    expect(() => companion.stop()).not.toThrow()
  })

  test("forwards transcripts and resets its state when the browser ends", () => {
    installRecognition()
    const companion = new SpeechCompanion({ lang: "fil-PH", continuous: false, interimResults: false })
    const transcripts: string[] = []
    let ended = 0

    expect(companion.isSupported()).toBe(true)
    expect(recognition?.lang).toBe("fil-PH")
    expect(recognition?.continuous).toBe(false)
    expect(recognition?.interimResults).toBe(false)
    expect(companion.start((text, final) => transcripts.push(`${text}:${final}`), undefined, () => ended++)).toBe(true)

    recognition?.onresult?.({
      resultIndex: 0,
      results: [{ 0: { transcript: " hello world " }, isFinal: true }],
    })
    expect(transcripts).toEqual(["hello world:true"])

    recognition?.onend?.()
    expect(ended).toBe(1)
    expect(companion.start(() => {})).toBe(true)
    expect(recognition?.startCalls).toBe(2)
    companion.stop()
  })

  test("reports a synchronous browser start failure instead of appearing active", () => {
    installRecognition()
    const companion = new SpeechCompanion()
    const failure = new Error("already started")
    let received: Error | undefined
    if (recognition) recognition.startError = failure

    expect(companion.start(() => {}, (error) => (received = error))).toBe(false)
    expect(received).toBe(failure)
  })

  test("reports browser permission/runtime errors as Error objects", () => {
    installRecognition()
    const companion = new SpeechCompanion()
    let received: Error | undefined

    companion.start(() => {}, (error) => (received = error))
    recognition?.onerror?.({ error: "not-allowed", message: "Microphone permission denied" })
    expect(received).toBeInstanceOf(Error)
    expect(received?.message).toBe("Microphone permission denied")
    recognition?.onend?.()
  })

  test("resets state and notifies the caller if stop throws", () => {
    installRecognition()
    const companion = new SpeechCompanion()
    let ended = 0
    let received: Error | undefined

    companion.start(() => {}, (error) => (received = error), () => ended++)
    const failure = new Error("stop failed")
    if (recognition) recognition.stopError = failure
    companion.stop()

    expect(received).toBe(failure)
    expect(ended).toBe(1)
    if (recognition) recognition.stopError = undefined
    expect(companion.start(() => {})).toBe(true)
  })
})
