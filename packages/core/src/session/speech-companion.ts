/**
 * Cethiah Zero-Cost Speech-to-Text (STT) & Floating Voice Companion
 * Uses browser Web Speech API (SpeechRecognition / webkitSpeechRecognition)
 * with zero external API costs.
 */

export interface SpeechCompanionOptions {
  readonly lang?: string
  readonly continuous?: boolean
  readonly interimResults?: boolean
}

export class SpeechCompanion {
  private recognition: any | null = null
  private onTranscript?: (text: string, isFinal: boolean) => void
  private onError?: (error: any) => void

  constructor(options: SpeechCompanionOptions = {}) {
    const SpeechRecognition = (globalThis as any).SpeechRecognition || (globalThis as any).webkitSpeechRecognition
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition()
      this.recognition.lang = options.lang || "en-US"
      this.recognition.continuous = options.continuous ?? true
      this.recognition.interimResults = options.interimResults ?? true

      this.recognition.onresult = (event: any) => {
        let transcript = ""
        let isFinal = false
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          transcript += event.results[i][0].transcript
          if (event.results[i].isFinal) {
            isFinal = true
          }
        }
        if (this.onTranscript) {
          this.onTranscript(transcript.trim(), isFinal)
        }
      }

      this.recognition.onerror = (event: any) => {
        if (this.onError) {
          this.onError(event.error)
        }
      }
    }
  }

  public isSupported(): boolean {
    return this.recognition !== null
  }

  public start(
    onTranscript: (text: string, isFinal: boolean) => void,
    onError?: (error: any) => void,
  ): void {
    this.onTranscript = onTranscript
    this.onError = onError
    if (this.recognition) {
      try {
        this.recognition.start()
      } catch (e) {
        // Already started or restarting
      }
    }
  }

  public stop(): void {
    if (this.recognition) {
      try {
        this.recognition.stop()
      } catch (e) {
        // Ignore
      }
    }
  }
}
