import { SpeechCompanion } from "@opencode/core/session/speech-companion"
import { TextAttributes } from "@opentui/core"
import { createSignal, onCleanup, Show } from "solid-js"
import { useTheme } from "../context/theme"

export function DialogCethiahCompanion(props: { readonly onClose: () => void }) {
  const theme = useTheme().surface("dialog")
  const companion = new SpeechCompanion({ lang: "en-US", continuous: true, interimResults: true })
  const supported = companion.isSupported()
  const [listening, setListening] = createSignal(false)
  const [transcript, setTranscript] = createSignal("")
  const [error, setError] = createSignal("")

  function toggleListen() {
    if (listening()) {
      companion.stop()
      setListening(false)
      return
    }
    setError("")
    const started = companion.start(
      (text) => setTranscript(text),
      (reason) => {
        setError(reason.message)
        setListening(false)
      },
      () => setListening(false),
    )
    setListening(started)
  }

  onCleanup(() => companion.stop())

  return (
    <box
      width="100%"
      maxWidth={60}
      border
      borderStyle="rounded"
      borderColor={theme.border.base}
      backgroundColor={theme.background.base}
      padding={1}
      gap={1}
    >
      <text attributes={TextAttributes.BOLD} fg={theme.text.base}>
        Cethiah Voice Companion
      </text>
      <Show when={!supported}>
        <text fg={theme.text.muted}>Speech input is unavailable here. Use the desktop mic instead.</text>
      </Show>
      <Show when={transcript()}>
        <text fg={theme.text.base}>Transcript: {transcript()}</text>
      </Show>
      <Show when={error()}>
        <text fg={theme.text.feedback.error.base}>Speech error: {error()}</text>
      </Show>
      <box flexDirection="row" justifyContent="space-between" flexWrap="wrap">
        <Show when={supported}>
          <text fg={theme.text.action.primary.base} onMouseUp={toggleListen}>
            [ {listening() ? "Stop Voice" : "Start Voice"} ]
          </text>
        </Show>
        <text fg={theme.text.action.primary.base} onMouseUp={props.onClose}>
          [ Close ]
        </text>
      </box>
    </box>
  )
}
