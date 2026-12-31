const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");
const hardware = require("./hardware.js");

module.exports = plugin.defineWindow((ctx) => {
    const App = ctx.GetService("App");
    const System = ctx.GetService("System");
    const Composer = ctx.GetService("Composer");
    const Commands = ctx.GetService("Commands");
    const Dialog = ctx.GetService("Dialog");
    const Server = ctx.GetService("Server");
    const Workspace = ctx.GetService("Workspace");
    const Sessions = ctx.GetService("Sessions");
    const Tabs = ctx.GetService("Tabs");
    const Process = App.Platform === "web" ? null : ctx.GetService("Process");
    const changed = ctx.CreateSignal();
    const board = ctx.CreateEditor("");

    const tasks = {
        start: "Inspect existing files first. Help me scaffold a minimal firmware project with a serial startup message, clear build instructions and no GPIO outputs until the pinout is confirmed. Preserve existing code.",
        debug: "Trace the first actionable failure in the supplied diagnostics back to the source or toolchain. Suggest a minimal patch and a local verification step. Ask for missing logs.",
        wiring: "Compare any attached photos or schematic with the firmware. Map each visible connection to the code, flag uncertain labels and request close-ups where needed.",
    };
    let task = "start";
    let state = initial();
    let owner = "";

    function location() {
        const session = Sessions.Routed();
        // Separate unsent drafts can share a folder and have no session ID.
        const draft = session ? null : Tabs.List().find(item => item.active);
        return JSON.stringify([session?.serverId ?? draft?.server, session?.id, draft?.id, Composer.Directory(), Server.IsLocal()]);
    }

    function initial() {
        return { phase: "idle", selection: "automatic", platform: hardware.platforms[0], report: null };
    }

    function step(current, event) {
        if (event.type === "open") return initial();
        if (event.job && event.job !== current) return current;
        const idle = { phase: "idle", selection: current.selection, platform: current.platform, report: current.report };
        if (current.phase === "scanning") {
            if (event.type === "scanError") return { ...idle, phase: "error", text: "Scan interrupted. Check your workspace and CLI setup." };
            if (event.type !== "scanned") return current;
            const detected = hardware.platforms.find(item => item.id === event.report.detected);
            // A sketch may also contain platformio.ini. Scanning for a USB board
            // must not silently switch the toolchain chosen for the build.
            const platform = current.selection === "automatic" && detected ? detected : current.platform;
            return { ...idle, report: event.report, platform };
        }
        if (current.phase === "building") {
            if (event.type !== "built") return current;
            return { ...idle, phase: "result", command: current.command, ok: event.ok, text: event.text };
        }
        if (event.type === "scan") return { ...idle, phase: "scanning" };
        if (event.type === "build") return { ...idle, phase: "building", command: event.command };
        if (event.type === "board" && current.platform.id === "arduino") {
            if (event.value && (current.selection !== "manual" || current.phase === "result")) return { ...idle, selection: "manual" };
            return current.phase === "result" ? idle : current;
        }
        if (event.type === "platform") {
            const platform = hardware.platforms.find(item => item.id === event.id);
            if (!platform) return current;
            return { ...(platform === current.platform ? current : idle), platform, selection: "manual" };
        }
        return current;
    }

    function dispatch(event) {
        const next = step(state, event);
        if (next === state) return;
        state = next;
        changed.Fire();
    }

    board.Changed.Connect(value => dispatch({ type: "board", value: value.trim() }));

    function open() {
        const target = location();
        if (target !== owner) {
            owner = target;
            task = "start";
            board.SetText("");
            dispatch({ type: "open" });
        }
        Dialog.Open("hardware");
    }

    function local() {
        return Process && Server.IsLocal() && Composer.Directory() && owner === location();
    }

    async function scan() {
        if (!local() || state.phase === "building" || state.phase === "scanning") return;
        dispatch({ type: "scan" });
        const job = state;
        try {
            const report = await hardware.inspect(Workspace, Process);
            dispatch({ type: "scanned", job, report });
        } catch {
            dispatch({ type: "scanError", job });
        }
    }

    async function build() {
        const platform = state.platform;
        const args = hardware.buildArgs(platform, board.Text().trim());
        if (!args || !local() || state.phase === "building" || state.phase === "scanning") return;
        dispatch({ type: "build", command: [platform.program, ...args].join(" ") });
        const job = state;
        const result = await hardware.run(Process, platform.program, args, Composer.Directory(), 300);
        if (state !== job) return;
        if (!result.ok) task = "debug";
        const text = result.text.length <= 2400 ? result.text
            : result.text.slice(0, 800) + "\n[… output abbreviated …]\n" + result.text.slice(-1600);
        dispatch({ type: "built", job, ok: result.ok, text });
    }

    function addContext() {
        if (!Composer.Active() || location() !== owner) return;
        const platform = state.platform;
        const report = state.report;
        const lines = ["Help me develop this " + platform.label + " project."];
        if (platform.id === "arduino" && board.Text().trim()) lines.push("Board: " + board.Text().trim());
        if (report) {
            if (report.markers.length) lines.push("Project files: " + report.markers.join(", "));
            if (report.tools.length) lines.push("Detected tools: " + report.versions.join(", "));
            if (report.boards.length) lines.push("Devices: " + report.boards.map(item => item.label).join("\n"));
        }
        if (state.phase === "result") lines.push("Local build: " + state.command, state.ok ? "Succeeded" : "Failed", state.text);
        lines.push(tasks[task], "Check the board revision, voltage levels and pin assignments against the board documentation. Identify missing details before suggesting wiring. Ask before uploading firmware or changing connected hardware.");
        const text = Composer.Text();
        Dialog.Close();
        Composer.SetSelection(text.length, text.length);
        Composer.InsertText((text.trim() ? "\n\n" : "") + lines.join("\n"));
        Composer.Focus();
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
                const platform = state.platform;
                const report = state.report;
                const unavailable = report && !report.tools.includes(platform.label);
                const busy = state.phase === "building" || state.phase === "scanning";
                const args = hardware.buildArgs(platform, board.Text().trim());
                const rows = [
                    bar([ui.icon("terminal", { size: 16, color: "icon-strong" }), heading("Hardware workbench")]),
                    note(Composer.Directory() || "Choose a project folder to scan or build."),
                    ui.segmented({
                        key: "platform", value: platform.id, showLabels: true,
                        items: hardware.platforms.map(item => ({ id: item.id, label: item.label })),
                        onChange(event) {
                            if (busy) return;
                            dispatch({ type: "platform", id: event.value });
                        },
                    }),
                ];
                if (platform.id === "arduino") {
                    rows.push(ui.field({
                        key: "fqbn", editor: board, mono: true, invalid: !!board.Text().trim() && !args,
                        label: "Arduino board identifier", placeholder: "Board ID, e.g. arduino:avr:uno", w: "full", readOnly: busy,
                    }));
                    rows.push(bar([
                        note("Examples"),
                        ...["arduino:avr:uno", "esp32:esp32:esp32"].map(id => ui.button({
                            key: "example-" + id, text: id, size: "small", disabled: busy,
                            variant: board.Text().trim() === id ? "contrast" : "outline",
                            onPress: () => board.SetText(id),
                        })),
                    ]));
                }
                if (local()) {
                    const devices = [
                        bar([heading("Project & devices"), ui.button({
                            key: "inspect", text: report ? "Scan again" : "Scan", icon: "eye",
                            disabled: busy, loading: state.phase === "scanning", onPress: scan,
                        })]),
                    ];
                    if (state.phase === "scanning") devices.push(note("Checking the project, toolchains and connected boards…"));
                    else if (report) {
                        devices.push(note(report.error || report.markers.join(", ") || "No project files recognized at the folder root."));
                        const detected = hardware.platforms.find(item => item.id === report.detected);
                        if (detected && detected !== platform) {
                            devices.push(note("Detected " + detected.label + " project files. Your build target is still " + platform.label + "."));
                        }
                        if (report.tools.length) devices.push(note("Available tools · " + report.versions.join(" · ")));
                        if (report.boards.length) {
                            devices.push(ui.text(report.boards.map(item => item.label).join("\n"), { size: 13, wrap: true, selectable: true }));
                            devices.push(note("Confirm the board model before using a match."));
                        }
                        if (report.ports.length) {
                            devices.push(note("Unidentified ports (" + report.ports.length + ") · " + report.ports.slice(0, 6).join(", ") +
                                (report.ports.length > 6 ? "…" : "") + ". A port alone does not identify a board."));
                        } else if (!report.tools.includes("Arduino") && !report.tools.includes("PlatformIO")) {
                            devices.push(note("Device discovery needs Arduino CLI or PlatformIO Core."));
                        } else if (!report.boards.length && !report.errors.length) devices.push(note("No serial devices found. Check the USB data cable and port permissions."));
                        if (platform.id === "arduino") {
                            const ids = [...new Set(report.boards.map(item => item.id).filter(Boolean))];
                            if (ids.length) devices.push(bar(ids.map(id => ui.button({
                                key: id, text: "Use " + id, size: "small", disabled: busy, onPress: () => board.SetText(id),
                            }))));
                        }
                        for (const error of report.errors) devices.push(note(error));
                    } else devices.push(note("Find project files, installed tools and connected boards locally."));
                    rows.push(card(devices));
                    const buildInfo = [
                        bar([
                            heading("Build firmware"),
                            ui.button({
                                key: "setup", text: "Setup guide", icon: "arrow-up-right", size: "small", variant: "ghost",
                                help: "Open the " + platform.label + " installation guide in your browser",
                                onPress: () => System.OpenExternal(platform.guide),
                            }),
                        ]),
                    ];
                    if (unavailable) {
                        buildInfo.push(ui.text(platform.program + " did not pass the version check.", { color: "status-warning", wrap: true, size: 13 }));
                        buildInfo.push(note(platform.setup));
                        buildInfo.push(bar([
                            ui.button({ key: "copy", text: "Copy version check", size: "small", onPress: () => System.CopyText([platform.program, ...platform.version].join(" ")) }),
                            ui.button({ key: "retry", text: "Check again", size: "small", disabled: busy, onPress: scan }),
                        ]));
                    } else {
                        buildInfo.push(note(platform.project));
                        buildInfo.push(args
                            ? ui.text([platform.program, ...args].join(" "), { mono: true, selectable: true, size: 13, wrap: true })
                            : note("Enter a board ID in package:architecture:board format."));
                        buildInfo.push(note("Use trusted projects. Scripts and default targets may run during a build."));
                        buildInfo.push(ui.button({ key: "compile", text: "Build locally", icon: "terminal", disabled: busy || !args, loading: state.phase === "building", onPress: build }));
                    }
                    rows.push(card(buildInfo));
                } else rows.push(note("Scanning and builds require a local desktop project. You can still prepare a hardware prompt."));
                if (state.phase === "error") rows.push(note(state.text));
                if (state.phase === "result") rows.push(card([
                    ui.text(state.ok ? "Build succeeded" : "Build failed", { size: 14, weight: "semibold", color: state.ok ? "status-success" : "status-danger" }),
                    note(state.command),
                    ui.text(state.text, { selectable: true, size: 12, lineHeight: 17, wrap: true }),
                ]));
                rows.push(heading("What should Cethiah do?"));
                rows.push(ui.segmented({
                    key: "task", value: task, showLabels: true,
                    items: [{ id: "start", label: "Scaffold" }, { id: "debug", label: "Debug" }, { id: "wiring", label: "Check wiring" }],
                    onChange(event) {
                        task = event.value;
                        changed.Fire();
                    },
                }));
                rows.push(note(tasks[task]));
                rows.push(ui.button({
                    key: "photo", text: "Attach photo or schematic", icon: "photo", disabled: busy,
                    onPress: () => {
                        if (!Composer.Active() || location() !== owner) return;
                        Dialog.Close();
                        Commands.Run("file.attach");
                    },
                }));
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
});
