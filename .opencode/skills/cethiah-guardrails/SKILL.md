---
name: Cethiah Guardrails & Preflight
description: Enforce architectural rules, privacy boundaries, rate-limit recovery protocols, and pre-flight validation checks before finalizing code modifications.
---

# Cethiah Guardrails & Preflight

## Rules
1. **Privacy First:** Never transmit private repository names, internal paths, secrets, or sensitive user data to public APIs or external services.
2. **Rate Limit Resilience:** Rely on shared cooldowns and opt-in fallback routing (`cethiah_recovery`) rather than uncoordinated retries.
3. **Preflight Checks:** Before finalizing changes:
   - Run typechecks / unit tests (`bun run test`).
   - Verify no unhandled exceptions in Effect flows.
   - Confirm compatibility with SQLite version constraints (max 3.39.4 for legacy macOS support if applicable).
4. **Zero-Cost STT & Voice Companion:** Ensure voice input uses browser Web Speech API (`SpeechRecognition`) without incurring external AI transcription costs.
