import { Show } from "solid-js"
import { useTheme } from "../context/theme"
import { logo } from "../logo"
import { stringWidth } from "../util/string-width"
import { useTerminalDimensions } from "../util/terminal-dimensions"

const art = logo.left.join("\n")
const width = Math.max(...logo.left.map((line) => stringWidth(line)))

export function Logo() {
  const theme = useTheme()
  const dimensions = useTerminalDimensions()
  // Leave room for the stats poster's four-column margins on each side.
  const fits = () => dimensions().width >= width + 8

  return (
    <Show when={dimensions().height >= 12}>
      <text fg={theme.text.base} wrapMode="none" selectable={false}>
        {fits() ? art : "Cethiah"}
      </text>
    </Show>
  )
}
