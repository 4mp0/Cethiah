const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");
const hardware = require("./hardware.js");

module.exports = plugin.defineWindow((ctx) => {
    const App = ctx.GetService("App");
    const Composer = ctx.GetService("Composer");
    const Commands = ctx.GetService("Commands");
    const Layout = ctx.GetService("Layout");
    const Dialog = ctx.GetService("Dialog");
    const Models = ctx.GetService("Models");
    const Server = ctx.GetService("Server");
    const Workspace = ctx.GetService("Workspace");
    const Sessions = ctx.GetService("Sessions");
    const Process = App.Platform === "web" ? null : ctx.GetService("Process");
    const changed = ctx.CreateSignal();
    const board = ctx.CreateEditor("");
    let platform = hardware.platforms[0];
    const tasks = {
        start: "Inspect existing files first. Help me scaffold a minimal firmware project with a serial startup message, clear build instructions and no GPIO outputs until the pinout is confirmed. Preserve existing code.",
        debug: "Trace the first actionable failure in the supplied diagnostics back to the source or toolchain. Suggest a minimal patch and a local verification step. Ask for missing logs.",
        wiring: "Compare any attached photos or schematic with the firmware. Map each visible connection to the code, flag uncertain labels and request close-ups where needed.",
    };
    let task = "start";
    let report = null;
    let state = { phase: "idle" };
    let owner = "";

    function location() {
        const session = Sessions.Routed();
        return JSON.stringify([Composer.Directory(), session && session.serverId, session && session.id, Server.IsLocal()]);
    }

    function set(next) {
        state = next;
        changed.Fire();
    }

    board.Changed.Connect(() => {
        if (state.phase === "result") set({ phase: "idle" });
    });

    function open() {
        if (location() !== owner) {
            owner = location();
            task = "start";
            board.SetText("");
            report = null;
            platform = hardware.platforms[0];
            set({ phase: "idle" });
        }
        Dialog.Open("hardware");
    }

    function insert(text) {
        if (!Composer.Active()) return;
        Composer.InsertText((Composer.Text().trim() ? "\n\n" : "") + text);
        Composer.Focus();
    }

    function local() {
        return Process && Server.IsLocal() && Composer.Directory() && owner === location();
    }

    async function scan() {
        if (!local()) return;
        const job = { phase: "scanning" };
        set(job);
        try {
            report = null;
            const result = await hardware.inspect(Workspace, Process);
            if (state !== job) return;
            report = result;
            platform = hardware.platforms.find(item => item.id === result.detected) || platform;
            set({ phase: "idle" });
        } catch {
            if (state === job) set({ phase: "error", text: "Could not inspect the project or read device information. Check your workspace and CLI setup." });
        }
    }

    async function build() {
        const args = hardware.buildArgs(platform, board.Text().trim());
        if (!args || !local() || state.phase === "building" || state.phase === "scanning") return;
        const job = { phase: "building", command: [platform.program, ...args].join(" ") };
        set(job);
        const result = await hardware.run(Process, platform.program, args, Composer.Directory(), 300);
        if (state !== job) return;
        if (!result.ok) task = "debug";
        const text = result.text.length <= 2400 ? result.text
            : result.text.slice(0, 800) + "\n[… output abbreviated …]\n" + result.text.slice(-1600);
        set({ phase: "result", command: job.command, ok: result.ok, text });
    }

    function addContext() {
        if (location() !== owner) return;
        const lines = ["Help me develop this " + platform.label + " project."];
        if (platform.id === "arduino" && board.Text().trim()) lines.push("Board: " + board.Text().trim());
        if (report) {
            if (report.markers.length) lines.push("Project files: " + report.markers.join(", "));
            if (report.tools.length) lines.push("Detected tools: " + report.tools.join(", "));
            if (report.boards.length) lines.push("Devices: " + report.boards.map(item => item.label).join("\n"));
        }
        if (state.phase === "result") lines.push("Local build: " + state.command, state.ok ? "Succeeded" : "Failed", state.text);
        lines.push(tasks[task], "Check the board revision, voltage levels and pin assignments against the board documentation. Identify missing details before suggesting wiring. Ask before uploading firmware or changing connected hardware.");
        Dialog.Close();
        insert(lines.join("\n"));
    }

    const note = (text) => ui.text(text, { size: 13, lineHeight: 19, color: "text-muted", wrap: true });
    const heading = (text) => ui.text(text, { size: 14, weight: "semibold", color: "text-strong", wrap: true });
    const bar = (children) => ui.row({ w: "full", align: "center", gap: 8, wrap: true }, children);
    const card = (children) => ui.col({ w: "full", gap: 8, pad: 12, radius: 10, fill: "surface-1", border: "border-weak" }, children);

    ctx.AddDialog({
        id: "hardware", title: "Hardware", size: "normal", radius: 12,
        render(view) {
            return view.Memo("hardware", [changed.Version(), board.Version(), location()].join("|"), () => {
                if (location() !== owner) return note("Project changed. Reopen Hardware for the new workspace.");
                const busy = state.phase === "building" || state.phase === "scanning";
                const args = hardware.buildArgs(platform, board.Text().trim());
                const rows = [
                    heading("Hardware"),
                    note(Composer.Directory() || "Choose a project folder to scan or build."),
                    ui.segmented({
                        key: "platform", value: platform.id,
                        items: hardware.platforms.map(item => ({ id: item.id, label: item.label })),
                        onChange(event) {
                            if (busy) return;
                            platform = hardware.platforms.find(item => item.id === event.value) || platform;
                            set({ phase: "idle" });
                        },
                    }),
                ];
                if (platform.id === "arduino") rows.push(ui.field({
                    key: "fqbn", editor: board, label: "Arduino board identifier", placeholder: "Board ID, e.g. arduino:avr:uno", w: "full", readOnly: busy,
                }));
                if (local()) {
                    const devices = [
                        bar([heading("Project & devices"), ui.button({
                            key: "inspect", text: report ? "Scan again" : "Scan", icon: "eye",
                            disabled: busy, loading: state.phase === "scanning", onPress: scan,
                        })]),
                    ];
                    if (report) {
                        devices.push(note(report.markers.join(", ") || "No recognized project files at the folder root."));
                        devices.push(note(report.tools.length ? "Available tools · " + report.tools.join(" · ") : "No supported CLI found on the desktop PATH."));
                        devices.push(ui.text(report.boards.map(item => item.label).join("\n") || "No serial devices reported.", { size: 13, wrap: true, selectable: true }));
                        if (platform.id === "arduino") {
                            const ids = [...new Set(report.boards.map(item => item.id).filter(Boolean))];
                            if (ids.length) devices.push(bar(ids.map(id => ui.button({
                                key: id, text: "Use " + id, size: "small", disabled: busy, onPress: () => board.SetText(id),
                            }))));
                        }
                        for (const error of report.errors) devices.push(note(error));
                    } else devices.push(note("Find project files, installed tools and connected boards locally."));
                    rows.push(card(devices));
                    rows.push(heading("Build firmware"));
                    rows.push(note(args ? [platform.program, ...args].join(" ") : "Enter an Arduino board ID to compile."));
                    rows.push(note("Builds can run project scripts. Use a trusted folder. No upload command is added."));
                    rows.push(bar([
                        ui.button({ key: "compile", text: "Build locally", icon: "terminal", disabled: busy || !args, loading: state.phase === "building", onPress: build }),
                        ui.button({ key: "photo", text: "Attach photo", icon: "photo", disabled: busy, onPress: () => { Dialog.Close(); Commands.Run("file.attach"); } }),
                    ]));
                } else rows.push(note("Scanning and builds require a local desktop project. You can still prepare a hardware prompt."));
                if (state.phase === "error") rows.push(note(state.text));
                if (state.phase === "result") rows.push(card([
                    heading(state.ok ? "Build succeeded" : "Build failed"),
                    note(state.command),
                    ui.text(state.text, { selectable: true, size: 12, lineHeight: 17, wrap: true }),
                ]));
                rows.push(heading("What should Cethiah do?"));
                rows.push(ui.segmented({
                    key: "task", value: task,
                    items: [{ id: "start", label: "Scaffold" }, { id: "debug", label: "Debug" }, { id: "wiring", label: "Check wiring" }],
                    onChange(event) {
                        task = event.value;
                        changed.Fire();
                    },
                }));
                rows.push(note(tasks[task]));
                rows.push(note("Review paths, port names and build output before sharing. You can edit the draft before sending."));
                rows.push(bar([
                    ui.button({ key: "context", text: "Add context to draft", variant: "primary", disabled: busy, onPress: addContext }),
                    ui.button({ key: "close", text: "Close", variant: "ghost", onPress: () => Dialog.Close() }),
                ]));
                return ui.col({ w: "full", gap: 12, pad: 18 }, rows);
            });
        },
    });

    ctx.AddCommand({
        id: "hardware", title: "Open hardware workbench", group: "Cethiah",
        keywords: "firmware arduino platformio esp32 serial board", slash: { name: "hardware" },
        enabled: () => Composer.Active(), run: open,
    });
    ctx.AddMenuItem({ id: "hardware", menu: "composer.add", title: "Hardware", icon: "terminal", run: open });
    if (App.Platform === "linux") ctx.AddMenuItem({
        id: "capture", menu: "composer.add", title: "Capture screen region", icon: "monitor", run: () => Commands.Run("screen.capture"),
    });

    ctx.AddSlot({
        id: "quick-start", at: "new-session.composer.after",
        render() {
            const compact = Layout.Narrow();
            const current = Composer.Model();
            const info = current && Models.Get(current.providerId, current.modelId);
            const model = current ? current.name : "Choose a model";
            const limit = info && info.contextLimit ? "  ·  " + Math.round(info.contextLimit / 1000) + "k context" : "";
            const tools = [
                ["plan", "branch", "Plan feature", () => insert("Inspect this project, identify the relevant files and propose a small implementation plan for ")],
                ["debug", "code", "Debug", () => insert("Trace the failure to its root cause. Explain it, make the smallest safe fix and verify it. Here is what happened:\n")],
                ["photo", "photo", "Attach image", () => Commands.Run("file.attach")],
            ];
            if (App.Platform === "linux") tools.push(["capture", "monitor", "Capture region", () => Commands.Run("screen.capture")]);
            tools.push(["hardware", "terminal", "Hardware", open]);
            return ui.col({ key: "launch", w: "full", gap: 10, pad: 12, radius: 12, border: "border-weak", fill: "surface-1" }, [
                ui.row({ w: "full", align: "center", gap: 8 }, [
                    ui.icon("models", { size: 16, color: "text-interactive" }),
                    ui.text(model + limit, { size: 13, weight: "medium", grow: 1, shrink: true, minW: 0, wrap: true }),
                    ui.button({ key: "models", text: compact ? "Models" : "Model guide", size: "small", variant: "ghost", onPress: () => Commands.Run("model") }),
                ]),
                ui.divider({ color: "border-weak" }),
                bar(tools.map(([key, icon, text, onPress]) => ui.button({
                    key, icon, text, onPress, variant: "neutral", size: compact ? "small" : "normal",
                }))),
            ]);
        },
    });
});
