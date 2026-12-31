const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");

module.exports = plugin.defineWindow(ctx => {
    const Commands = ctx.GetService("Commands");
    const linux = ctx.GetService("App").Platform === "linux";
    const preference = ctx.GetService("Store").Value("performance.mode", linux ? "auto" : "balanced");
    const performance = ctx.GetService("Contracts").Use("cethiah-performance");
    const changed = ctx.CreateSignal();
    const speech = linux ? ctx.GetService("Contracts").Use("cethiah-performance.dictation") : null;
    if (speech) speech.Changed.Connect(() => changed.Fire());
    const modes = [
        { id: "balanced", label: "Balanced" },
        { id: "saver", label: "Saver" },
    ];
    if (linux) modes.unshift({ id: "auto", label: "Automatic" });
    let mode = "balanced";
    let message = "";
    function update() {
        if (performance.State() !== "active") return;
        const next = performance.Get().mode;
        // Reclaim once per window on entry. The native sweep is incremental
        // and each window owns a distinct set of caches.
        if (mode !== next && next === "saver") Commands.Run("memory.reclaim");
        mode = next;
        changed.Fire();
    }
    performance.Changed.Connect(update);
    update();
    const note = text => ui.text(text, { size: 13, lineHeight: 19, color: "text-muted", wrap: true });
    ctx.AddSettingsPage({
        id: "performance", icon: "sliders", title: "Performance",
        description: "Manage Cethiah's memory and animation workload while it runs.",
        entries: [{ id: "performance", title: "Performance", keywords: "memory RAM cleanup cache motion saver dictation speed speech whisper" }],
        render(view) {
            return view.Memo("performance", changed.Version() + "|" + preference.Get(), () => {
                const current = performance.State() === "active" ? performance.Get() : null;
                const rows = [
                    ui.text("Resource usage", { size: 16, weight: "semibold" }),
                    ui.segmented({
                        key: "mode", value: preference.Get(), items: modes, showLabels: true,
                        onChange: event => {
                            if (modes.some(item => item.id === event.value)) preference.Set(event.value);
                        },
                    }),
                    ui.text(current?.stalled ? "Saver active · High memory pressure"
                        : mode === "saver" ? "Saver active" : "Balanced active", { weight: "medium" }),
                    note("Saver pauses idle animation, uses fewer frames for gestures and releases unused caches when it starts."),
                ];
                if (preference.Get() === "auto") {
                    if (current?.available != null) {
                        const pressure = current.pressure != null;
                        const stalls = pressure ? " · " + current.pressure.toFixed(2) + "% memory stalls over 10 seconds" : "";
                        const transition = mode === "saver"
                            ? "Balanced resumes above " + current.recovery + " MiB" + (pressure ? " when stalls fall to 0.5% or less." : ".")
                            : "Saver starts below " + current.threshold + " MiB" + (pressure ? " or when stalls reach 2%." : ".");
                        rows.push(note(current.available + " MiB available" + stalls), note(transition));
                    } else {
                        rows.push(note(current?.unavailable ? "Memory reading unavailable. Keeping the current mode and retrying in 10 seconds."
                            : "Reading available memory…"));
                    }
                }
                rows.push(ui.divider({ key: "divider" }));
                rows.push(note("Clean up unused Cethiah caches without closing tabs or discarding drafts. This affects only the running app."));
                rows.push(ui.button({ key: "trim", text: "Reclaim unused memory", onPress() {
                    message = Commands.Run("memory.reclaim") ? "Cache cleanup requested." : "Cache cleanup unavailable in this build.";
                    changed.Fire();
                } }));
                if (message) rows.push(note(message));
                if (speech && speech.State() === "active") {
                    const voice = speech.Get();
                    rows.push(ui.divider({ key: "voice-divider" }));
                    rows.push(ui.text("Offline dictation", { size: 16, weight: "semibold" }));
                    if (voice.mode === "custom") {
                        rows.push(note("Using the model selected by CETHIAH_WHISPER_MODEL. Unset it and restart to use a bundled model."));
                    } else if (voice.mode) {
                        rows.push(ui.segmented({
                            key: "speech-mode", value: voice.mode, showLabels: true,
                            items: [{ id: "accurate", label: "Accurate" }, { id: "fast", label: "Fast" }],
                            onChange(event) {
                                if (!voice.busy && voice.mode !== event.value) voice.request(event.value);
                            },
                        }));
                        rows.push(note("Fast uses a smaller English model for the final draft. Accurate takes longer and can catch more detail. Both keep live previews and noise filtering."));
                    }
                    if (voice.busy) rows.push(note("Checking dictation settings…"));
                    if (voice.error) rows.push(note(voice.error), ui.button({
                        key: "retry-speech", text: "Check again", onPress: () => voice.request(),
                    }));
                }
                return ui.col({ key: "performance-page", w: "full", gap: 14 }, rows);
            });
        },
    });
});
