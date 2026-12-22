import { createSignal, onCleanup } from "solid-js"
import { useTheme } from "../context/theme"
import { SpeechCompanion } from "@opencode/core/session/speech-companion"

export function DialogCethiahCompanion(props: { readonly onClose: () => void }) {
  const theme = useTheme().surface("dialog")
  const [listening, setListening] = createSignal(false)
  const [transcript, setTranscript] = createSignal("Say something or click start voice input...")
  const [bubble, setBubble] = createSignal("Hello! I'm your Cethiah voice companion. Click Start Voice to speak.")

  const companion = new SpeechCompanion({ lang: "en-US", continuous: true, interimResults: true })

  const toggleListen = () => {
    if (listening()) {
      companion.stop()
      setListening(false)
      setBubble("Voice input paused.")
    } else {
      if (!companion.isSupported()) {
        setBubble("Speech recognition is not supported in this environment.")
        return
      }
      setListening(true)
      setBubble("Listening...")
      companion.start(
        (text, isFinal) => {
          setTranscript(text)
          if (isFinal) {
            setBubble(`You said: "${text}". Processing response...`)
          }
        },
        (error) => {
          setBubble(`Speech error: ${error?.message || error}`)
          setListening(false)
        },
      )
    }
  }

  onCleanup(() => {
    companion.stop()
  })

  return (
    <box
      flexDirection="column"
      width={60}
      height={14}
      borderStyle="round"
      borderColor={theme.text.muted}
      backgroundColor={theme.background.base}
      padding={1}
    >
      <text bold fg={theme.text.base}>
        🎙️ Cethiah Floating Voice Companion
      </text>
      <box marginY={1} padding={1} borderStyle="single" borderColor={theme.text.muted} backgroundColor={theme.background.raised?.base}>
        <text fg={theme.text.base}>💬 Speech Bubble: {bubble()}</text>
      </box>
      <box marginY={1}>
        <text fg={theme.text.muted}>Transcript: {transcript()}</text>
      </box>
      <box flexDirection="row" justifyContent="space-between">
        <text fg={listening() ? theme.text.feedback.success.base : theme.text.feedback.warning.base}>
          {listening() ? "● Listening (Zero-Cost Web Speech API)" : "○ Paused"}
        </text>
        <text fg={theme.text.action.primary.base} onMouseUp={toggleListen}>
          [ {listening() ? "Stop Voice" : "Start Voice"} ]
        </text>
        <text fg={theme.text.muted} onMouseUp={props.onClose}>
          [ Close ]
        </text>
      </box>
    </box>
  )
}
