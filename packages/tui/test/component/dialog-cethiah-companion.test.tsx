/** @jsxImportSource @opentui/solid */
import { testRender } from "@opentui/solid"
import { expect, test } from "bun:test"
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
