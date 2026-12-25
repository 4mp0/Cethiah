/** @jsxImportSource @opentui/solid */
import { testRender } from "@opentui/solid"
import { afterEach, expect, test } from "bun:test"
import type { JSX } from "solid-js"
import { DialogCethiahCompanion } from "../../src/component/dialog-cethiah-companion"
import { Logo } from "../../src/component/logo"
import { ConfigProvider } from "../../src/config"
import { ThemeProvider } from "../../src/context/theme"
import { logo } from "../../src/logo"
import { emptyThemeSource } from "../fixture/fixture"
import { TestTuiContexts } from "../fixture/tui-environment"
import { createTuiResolvedConfig } from "../fixture/tui-runtime"

function render(content: () => JSX.Element, width: number) {
  return testRender(
    () => (
      <TestTuiContexts>
        <ConfigProvider config={createTuiResolvedConfig()}>
          <ThemeProvider mode="dark" source={emptyThemeSource}>
            <box alignItems="center">{content()}</box>
          </ThemeProvider>
        </ConfigProvider>
      </TestTuiContexts>
    ),
    { width, height: 16, kittyKeyboard: true },
  )
}

test.each([32, 80])("companion explains unavailable speech input and closes at width %i", async (width) => {
  let closed = false
  const app = await render(() => <DialogCethiahCompanion onClose={() => (closed = true)} />, width)
  try {
    await app.renderOnce()
    const frame = app.captureCharFrame()
    expect(frame).toContain("╭")
    expect(frame).toContain("Cethiah Voice Companion")
    expect(frame).toContain("desktop mic")
    expect(frame).not.toContain("Start Voice")
    expect(frame).not.toContain("Listening")
    const lines = frame.split("\n")
    const row = lines.findIndex((line) => line.includes("[ Close ]"))
    expect(row).toBeGreaterThan(-1)
    await app.mockMouse.click(lines[row].indexOf("Close"), row)
    expect(closed).toBe(true)
  } finally {
    app.renderer.destroy()
  }
})


type MockRecognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: any) => void) | null
  onerror: ((event: { error: string; message?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

let recognition: MockRecognition | undefined
const originalSpeechRecognition = Object.getOwnPropertyDescriptor(globalThis, "SpeechRecognition")

afterEach(() => {
  if (originalSpeechRecognition) Object.defineProperty(globalThis, "SpeechRecognition", originalSpeechRecognition)
  else Object.defineProperty(globalThis, "SpeechRecognition", { configurable: true, value: undefined })
  recognition = undefined
})

function installSpeechRecognition() {
  class FakeRecognition implements MockRecognition {
    lang = ""
    continuous = false
    interimResults = false
    onresult: MockRecognition["onresult"] = null
    onerror: MockRecognition["onerror"] = null
    onend: MockRecognition["onend"] = null
    start = () => {}
    stop = () => this.onend?.()
    constructor() {
      recognition = this
    }
  }
  Object.defineProperty(globalThis, "SpeechRecognition", {
    configurable: true,
    value: FakeRecognition,
  })
}

test("companion returns to idle after recognition ends and displays runtime errors", async () => {
  installSpeechRecognition()
  const app = await render(() => <DialogCethiahCompanion onClose={() => {}} />, 80)
  try {
    await app.renderOnce()
    let frame = app.captureCharFrame()
    expect(frame).toContain("Start Voice")
    let row = frame.split("\n").findIndex((line) => line.includes("Start Voice"))
    await app.mockMouse.click(frame.split("\n")[row].indexOf("Start Voice"), row)
    await app.renderOnce()
    expect(app.captureCharFrame()).toContain("Stop Voice")

    recognition?.onend?.()
    await app.renderOnce()
    frame = app.captureCharFrame()
    expect(frame).toContain("Start Voice")

    row = frame.split("\n").findIndex((line) => line.includes("Start Voice"))
    await app.mockMouse.click(frame.split("\n")[row].indexOf("Start Voice"), row)
    recognition?.onerror?.({ error: "not-allowed", message: "Microphone permission denied" })
    recognition?.onend?.()
    await app.renderOnce()
    frame = app.captureCharFrame()
    expect(frame).toContain("Speech error: Microphone permission denied")
    expect(frame).toContain("Start Voice")
  } finally {
    app.renderer.destroy()
  }
})

test("logo centers all five lines and switches to the name in a narrow terminal", async () => {
  const app = await render(() => <Logo />, 80)
  try {
    await app.renderOnce()
    const lines = app.captureCharFrame().split("\n")
    expect(lines.slice(0, 5).map((line) => line.trimEnd())).toEqual(logo.left.map((line) => " ".repeat(24) + line))
    app.resize(24, 16)
    await app.renderOnce()
    expect(app.captureCharFrame().trim()).toBe("Cethiah")
  } finally {
    app.renderer.destroy()
  }
})
