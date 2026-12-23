---
name: Cethiah Guardrails & Preflight
description: Enforce architectural rules, privacy boundaries, rate-limit recovery protocols, and pre-flight validation checks before finalizing code modifications.
---

# Cethiah Guardrails & Preflight

## Rules
1. **Privacy First:** Never transmit private repository names, internal paths, secrets, or sensitive user data to public APIs or external services.
2. **Rate Limit Resilience:** Rely on shared cooldowns and opt-in fallback routing (`cethiah_recovery`) rather than uncoordinated retries.
3. **Preflight Checks:** Before finalizing changes:
   - Run `./script/cethiah-preflight.sh` (git diff check, script syntax, Core typecheck, recovery/permission/command tests).
   - Verify no unhandled exceptions in Effect flows.
   - Confirm compatibility with SQLite version constraints (max 3.39.4 for legacy macOS support if applicable).
4. **Zero-Cost Voice Input:** Desktop voice input uses local offline `whisper.cpp` with a checksum-verified model and editable drafts. Do not add paid transcription APIs or transmit audio.
