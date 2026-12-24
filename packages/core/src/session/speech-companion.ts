/**
 * Cethiah browser speech recognition adapter.
 *
 * This is a browser Web Speech API integration for the TUI where available. It
 * is not the native Linux Whisper dictation backend.
 */

export interface SpeechCompanionOptions {
  readonly lang?: string
  readonly continuous?: boolean
  readonly interimResults?: boolean
}

interface SpeechRecognitionResult {
  readonly 0: { readonly transcript: string }
  readonly isFinal: boolean
}

interface SpeechRecognitionResultEvent {
  readonly resultIndex: number
  readonly results: ArrayLike<SpeechRecognitionResult>
}

interface SpeechRecognitionErrorEvent {
  readonly error: string
  readonly message?: string
}

interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike
type SpeechRecognitionHost = typeof globalThis & {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

export class SpeechCompanion {
  private recognition: SpeechRecognitionLike | null = null
  private running = false
  private onTranscript?: (text: string, isFinal: boolean) => void
  private onError?: (error: Error) => void
  private onEnd?: () => void

  constructor(options: SpeechCompanionOptions = {}) {
    const host = globalThis as SpeechRecognitionHost
    const SpeechRecognition = host.SpeechRecognition ?? host.webkitSpeechRecognition
    if (!SpeechRecognition) return

    const recognition = new SpeechRecognition()
    this.recognition = recognition
    recognition.lang = options.lang ?? "en-US"
    recognition.continuous = options.continuous ?? true
    recognition.interimResults = options.interimResults ?? true

    recognition.onresult = (event) => {
      const transcript: string[] = []
      let isFinal = false
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript.push(event.results[i][0].transcript)
        isFinal ||= event.results[i].isFinal
      }
      const text = transcript.join("").trim()
      if (text) this.onTranscript?.(text, isFinal)
    }

    recognition.onerror = (event) => {
      this.onError?.(new Error(event.message || event.error || "Speech recognition failed."))
    }

    recognition.onend = () => {
      this.running = false
      const onEnd = this.onEnd
      this.clearCallbacks()
      onEnd?.()
    }
  }

  public isSupported(): boolean {
    return this.recognition !== null
  }

  /**
   * Starts recognition and reports whether the browser accepted the request.
   * A natural browser stop is reported through onEnd so the UI cannot remain stuck.
   */
  public start(
    onTranscript: (text: string, isFinal: boolean) => void,
    onError?: (error: Error) => void,
    onEnd?: () => void,
  ): boolean {
    if (!this.recognition) return false
    if (this.running) {
      onError?.(new Error("Speech recognition is already running."))
      return false
    }

    this.onTranscript = onTranscript
    this.onError = onError
    this.onEnd = onEnd
    try {
      this.recognition.start()
      this.running = true
      return true
    } catch (error) {
      this.running = false
      this.clearCallbacks()
      onError?.(error instanceof Error ? error : new Error(String(error)))
      return false
    }
  }

  public stop(): void {
    if (!this.recognition || !this.running) return
    try {
      this.recognition.stop()
    } catch (error) {
      this.running = false
      const onError = this.onError
      const onEnd = this.onEnd
      this.clearCallbacks()
      onError?.(error instanceof Error ? error : new Error(String(error)))
      onEnd?.()
    }
  }

  private clearCallbacks(): void {
    this.onTranscript = undefined
    this.onError = undefined
    this.onEnd = undefined
  }
}
