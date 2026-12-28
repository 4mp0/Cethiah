# Coding with Cethiah

Open **New session** and choose a project folder. **Plan feature** and **Debug** put editable starting points in the composer. Add the behavior you want or the failure you saw, then review and send.

## Choose a model

Open **Model guide** or type `/model`. Hover over a row to see a suggested task, the provider, available context and listed input and tool support. The **Image** badge identifies models that accept pictures. For edits across a repository, look for tool support as well.

| Task | Starting point | What to ask for |
| --- | --- | --- |
| Implement a change | Codex or a coding model | Inspect related files, patch them and explain the diff. |
| Investigate a difficult failure | Opus, Gemini Pro or a reasoning model | Compare possible causes and identify evidence for each. |
| Iterate on a small fix | Haiku, Flash or a compact model | Work from a narrow example and a clear expected result. |
| Diagnose a visual issue | Any model with Image | Compare a screenshot or board photo with a specific file. |

These are suggestions based on model names, not measured rankings. The provider catalog supplies capabilities and limits. Custom names fall back to capability-based advice. Providers can expose different tools for the same family. See the [OpenAI Codex profile](https://developers.openai.com/api/docs/models/gpt-5-codex), [Anthropic selection guide](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model), [Gemini catalog](https://ai.google.dev/gemini-api/docs/models) and [DeepSeek thinking mode](https://api-docs.deepseek.com/guides/thinking_mode/).

## Share just what matters

Use **Attach image** for a screenshot, schematic or photo. On Linux with a compatible Wayland compositor, **Capture region** or `/capture` uses `slurp` and `grim` to select one region. Choose an image-capable model first. The PNG limit is 20 MiB. Escape cancels selection. Review the draft for secrets before sending. Other desktops can paste or attach screenshots. There is no background screen or camera feed.

## Work with hardware

Open **+ → Hardware** or `/hardware`. Use a trusted local project folder. **Scan** checks top-level project markers and available command-line tools. Device discovery uses Arduino CLI, with PlatformIO as a fallback. A serial port alone does not identify a board. Confirm the exact target before building.

| Project | Setup | Build locally |
| --- | --- | --- |
| Arduino | Open the sketch folder. Choose a reported board ID or enter one such as `arduino:avr:uno`. Install the matching board core. | [arduino-cli compile](https://docs.arduino.cc/arduino-cli/commands-reference/arduino-cli_compile/) |
| PlatformIO | Open the directory containing `platformio.ini`. | [pio run](https://docs.platformio.org/en/latest/core/userguide/cmd_run.html) with one job |
| ESP-IDF | Launch Cethiah from an initialized ESP-IDF environment and open the project root. Select ESP-IDF manually if no sdkconfig file exists. | `idf.py build` |

The app uses executables on its PATH. Builds can run project-defined scripts and default targets, so review those before clicking **Build locally**. Cethiah adds no flash or upload step. Builds time out after five minutes. Long diagnostics show the beginning and end.

Choose **Scaffold**, **Debug** or **Check wiring** and select **Add context to draft**. Check the selected board, ports, paths and output before sending. For wiring, include a close-up of board labels and the exact revision. Confirm the model's interpretation against the pinout before connecting power.
