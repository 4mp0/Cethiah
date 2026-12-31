# Working with Cethiah

Open **New session** and choose a project folder. Use the composer’s **+** menu or type a slash command to access tools. Add the behavior you want or the failure you saw, then review and send.

## Turn a short prompt into a plan

Type a goal such as “Fix dropped Wi-Fi connections” and choose **+ → Plan from prompt**. You can also type `/outline Fix dropped Wi-Fi connections` and press Enter to preview the instructions. Pick **General**, **Build**, **Fix**, **Study** or **Research** to adjust the focus. **Add to draft** keeps your original text and appends the instructions. Undo removes the insertion.

To change the focus, reopen **Plan from prompt**, choose another mode and select **Update draft**. This replaces only the exact instructions Cethiah appended. If you have edited those instructions, the dialog treats them as your own text and offers to append instead. You can undo the update in the composer.

The preview works locally. Sending the draft asks your selected model for a goal, a checklist and success criteria. It asks the model to wait for approval before acting. This instruction does not change tool permissions.

## Finding tools

In Code Mode, `search` looks up tools available to the current request. If a model calls the helper directly, Cethiah can route it through the same filtered catalog when `execute` is available. Discovery does not send the query to the web. Online research uses a configured web search provider or browser.

## Learn, investigate and troubleshoot

Open **+ → Task guide** or use the checklist icon. Choose an area, enter a topic and pick a task. Review the instructions and choose **Add to draft**. Nothing is sent automatically.

| Area | Examples | Optional agent |
| --- | --- | --- |
| `/study` | Learn subnetting, practice with a quiz, plan revision | Study |
| `/research` | Compare battery types, check a claim against primary sources | Study |
| `/tech` | Diagnose a network problem, design a system, analyze data | Technical Guide |

Adding instructions appends them after your notes, even if text is selected. Changing chats requires reopening the guide for the new draft. You can keep your current agent and use just the draft.

**Use Study** and **Use Technical Guide** switch agents through the composer picker. The model and effort can change when the agent has its own remembered or configured choice. Check the model shown before sending. The guide reads project changes only on the Code tab. Attach source material in chat before sending. Live research depends on available tools and source access.

## Work in an active session

Use **+ → Task guide → Code** or `/coding`. The panel shows the selected model’s limits and a summary of changed files when available. **Review** and **Verify** prepare requests with up to six displayed file paths. **Explain** and **Debug** start a question you can finish. These actions only edit the draft. Sending a verification request may run project checks.

## Choose a model

Open **Task guide → Model guide** or type `/model`. Hover over a row to see a suggested task, the provider, available context and listed input and tool support. The **Image** badge identifies models that accept pictures. For edits across a repository, look for tool support as well.

| Task | Starting point | What to ask for |
| --- | --- | --- |
| Implement a change | Codex or a coding model | Inspect related files, patch them and explain the diff. |
| Investigate a difficult failure | Opus, Gemini Pro or a reasoning model | Compare possible causes and identify evidence for each. |
| Iterate on a small fix | Haiku, Flash or a compact model | Work from a narrow example and a clear expected result. |
| Diagnose a visual issue | Any model with Image | Compare a screenshot or board photo with a specific file. |

Use **Task guide → Compare** or `/compare` to keep the current model visible while browsing three alternatives per page. Combine provider and model search terms in any order. Editing the search returns to the first page. Compare context and output token limits. The Free and Metered labels reflect provider catalog entries, which may differ from your subscription. **Use this model** changes the active selection without sending the draft.

These are suggestions based on model names, not measured rankings. The provider catalog supplies capabilities and limits. Custom names fall back to capability-based advice. Providers can expose different tools for the same family. See the [OpenAI Codex profile](https://developers.openai.com/api/docs/models/gpt-5-codex), [Anthropic selection guide](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model), [Gemini catalog](https://ai.google.dev/gemini-api/docs/models) and [DeepSeek thinking mode](https://api-docs.deepseek.com/guides/thinking_mode/).

## Share just what matters

Use **Attach image** for a screenshot, schematic or photo. On Linux, **Capture region** or `/capture` selects one region. Wayland prefers `slurp` and `grim` and uses Flameshot if they are missing. X11 supports `maim`, Flameshot or ImageMagick’s `import`. Choose an image-capable model first. The PNG limit is 20 MiB. With slurp, Escape cancels selection. Review the draft for secrets before sending. Other desktops can paste or attach screenshots. There is no background screen or camera feed.

## Work with hardware

Open **+ → Hardware** or `/hardware`. Use a trusted local project folder. **Scan** checks top-level project markers and available command-line tools. Device discovery checks PlatformIO when Arduino CLI has unmatched ports or no board matches. Identified devices appear first. Unidentified port names stay out of the AI draft. The scan includes tool versions when available. Scanning preserves a manually chosen platform or board ID. If the detected project type differs, check the target before building.

| Project | Setup | Build locally |
| --- | --- | --- |
| Arduino | Open the sketch folder. Choose a reported board ID or enter one such as `arduino:avr:uno`. Install the matching board core. | [arduino-cli compile](https://docs.arduino.cc/arduino-cli/commands-reference/arduino-cli_compile/) |
| PlatformIO | Open the directory containing `platformio.ini`. | [pio run](https://docs.platformio.org/en/latest/core/userguide/cmd_run.html) with one job |
| ESP-IDF | On Linux the installer supports an SDK under `~/esp/esp-idf` or an absolute `IDF_PATH`. Otherwise launch from an initialized ESP-IDF environment. Open the project root. Select ESP-IDF manually if no sdkconfig file exists. | `idf.py build` |

The Linux launcher includes `~/.local/bin` for per-user installations. If a version probe fails, use **Setup guide** for the selected platform, then **Check again**. Restart Cethiah if you changed its environment. The Arduino Uno and ESP32 board IDs are examples. Match your exact board before compiling.

The app uses executables on its PATH. Builds can run project-defined scripts and default targets, so review those before clicking **Build locally**. Cethiah adds no flash or upload step. The workbench requests one compile job for Arduino, PlatformIO and ESP-IDF versions supporting IDF_PY_BUILD_JOBS. Builds time out after five minutes. Long diagnostics show the beginning and end.

Choose **Scaffold**, **Debug** or **Check wiring** and select **Add context to draft**. Check the selected board, ports, paths and output before sending. For wiring, include a close-up of board labels and the exact revision. Confirm the model's interpretation against the pinout before connecting power.
