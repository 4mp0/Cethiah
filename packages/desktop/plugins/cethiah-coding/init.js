const plugin = require("@opencode/plugin");
const guidance = require("./guidance.js");
const ui = require("@opencode/ui");

module.exports = plugin.defineWindow((ctx) => {
    const Composer = ctx.GetService("Composer");
    const Commands = ctx.GetService("Commands");
    const Dialog = ctx.GetService("Dialog");
    const Diff = ctx.GetService("Diff");
    const Models = ctx.GetService("Models");
    const Sessions = ctx.GetService("Sessions");
    const query = ctx.CreateEditor("");
    const compare = () => {
        query.SetText("");
        Dialog.Open("compare");
    };
    const topic = ctx.CreateEditor("");
    const changed = ctx.CreateSignal();
    const tabs = [...Object.keys(guidance).map(id => ({ id, label: guidance[id].label })), { id: "coding", label: "Code" }];
    let tab = "study";
    let task = 0;
    let owner;
    let agentNotice = "";
    function location() {
        const session = Sessions.Routed();
        return JSON.stringify([session?.serverId, session?.id, Composer.Directory()]);
    }
    function select(id) {
        if (!tabs.some(item => item.id === id)) return;
        agentNotice = "";
        tab = id;
        task = 0;
        changed.Fire();
    }
    function open(id) {
        if (location() !== owner) topic.SetText("");
        agentNotice = "";
        owner = location();
        if (id) select(id);
        Dialog.Open("coding");
    }
    const title = text => ui.text(text, { color: "text-strong", size: 14, weight: "semibold", wrap: true });
    const note = text => ui.text(text, { color: "text-muted", size: 13, lineHeight: 19, wrap: true });
    const card = children => ui.col({ w: "full", gap: 8, pad: 12, radius: 10, fill: "surface-1", border: "border-weak" }, children);
    const actions = children => ui.row({ w: "full", gap: 8, wrap: true, align: "center" }, children);

    for (const [id, guide] of Object.entries(guidance)) {
        ctx.AddCommand({
            id, title: guide.label + " assistance", group: "Cethiah", slash: { name: id },
            keywords: guide.tasks.map(item => item[0]).join(" "),
            enabled: () => Composer.Active(), run: () => open(id),
        });
    }
    ctx.AddCommand({
        id: "tools", title: "Coding tools", group: "Cethiah", slash: { name: "coding" },
        keywords: "changes review debug verify model context", enabled: () => Composer.Active(), run: () => open("coding"),
    });
    ctx.AddCommand({
        id: "compare", title: "Compare model limits", group: "Cethiah", slash: { name: "compare" },
        keywords: "context output tokens provider", enabled: () => Composer.Active(), run: compare,
    });
    ctx.AddMenuItem({ id: "coding", menu: "composer.add", title: "Task guide", icon: "checklist", run: () => open() });
    ctx.AddSlot({
        id: "coding", at: "composer.toolbar",
        render(view, props) {
            if (props.compact || !Composer.Active()) return null;
            return ui.iconButton({
                key: "coding", icon: "checklist", label: "Task guide", help: "Study, research, tech and code",
                size: "small", variant: "ghost", onPress: () => open(),
            });
        },
    });

    function limits(info) {
        return [
            info?.contextLimit && info.contextLimit + " context tokens",
            info?.outputLimit && info.outputLimit + " max output tokens",
        ].filter(Boolean).join("  ·  ") || "Model limits unavailable";
    }

    ctx.AddDialog({
        id: "compare", title: "Compare models", size: "normal", radius: 12,
        render() {
            const current = Composer.Model();
            const rows = [title("Compare models")];
            if (current) {
                const info = Models.Get(current.providerId, current.modelId);
                rows.push(card([
                    note("Selected  ·  " + (info.providerName || current.providerId)),
                    title(current.name), note(limits(info)),
                ]));
            }
            rows.push(ui.field({
                key: "search", editor: query, label: "Find another model", w: "full",
                placeholder: "Search by provider or model",
            }));
            const term = query.Text().trim().toLowerCase();
            const matches = Models.List().filter(item => {
                if (item.providerId === current?.providerId && item.modelId === current?.modelId) return false;
                return [item.providerName, item.providerId, item.name, item.modelId].join(" ").toLowerCase().includes(term);
            });
            if (!matches.length) rows.push(note("No other matching models."));
            if (matches.length > 6) rows.push(note("Showing 6 of " + matches.length + " alternatives. Type to narrow the list."));
            for (const item of matches.slice(0, 6)) {
                const info = Models.Get(item.providerId, item.modelId);
                rows.push(card([
                    title(item.name),
                    note((item.providerName || item.providerId) + (item.free ? "  ·  Free" : item.paid ? "  ·  Metered" : "")),
                    note(limits(info)),
                    ui.button({
                        key: JSON.stringify([item.providerId, item.modelId]), text: "Use this model", size: "small",
                        onPress() {
                            Dialog.Close();
                            Composer.SetModel(item.providerId, item.modelId);
                            Composer.Focus();
                        },
                    }),
                ]));
            }
            return ui.col({ w: "full", gap: 10, pad: 18 }, rows);
        },
    });

    ctx.AddDialog({
        id: "coding", title: "Task guide", size: "large", radius: 12,
        render() {
            if (owner !== location()) return note("Session changed. Reopen the task guide to use this session.");
            const session = Sessions.Routed();
            const directory = Composer.Directory();
            const model = Composer.Model();
            const info = model && Models.Get(model.providerId, model.modelId);
            const summary = tab === "coding" && session && Diff.Summary(session.id);
            const ready = summary && summary.status === "ready";
            const files = ready ? Diff.Files(session.id).slice(0, 6) : [];
            const paths = files.map(file => file.path);
            function draft(prompt, includePaths) {
                const active = Sessions.Routed();
                if (owner !== location() || !Composer.Active() || active?.id !== session?.id || active?.serverId !== session?.serverId || directory !== Composer.Directory()) return;
                const scope = includePaths && paths.length ? "\nStart with these paths: " + JSON.stringify(paths) : "";
                Dialog.Close();
                Composer.InsertText((Composer.Text().trim() ? "\n\n" : "") + prompt + scope);
                Composer.Focus();
                return true;
            }
            const rows = [
                title("Task guide"),
                ui.segmented({ key: "area", items: tabs, value: tab, showLabels: true, onChange: event => select(event.value) }),
            ];
            if (tab !== "coding") {
                const guide = guidance[tab];
                const instruction = guide.tasks[task][1];
                const agent = tab === "tech" ? "technical-guide" : "study";
                const active = Composer.Agent();
                rows.push(ui.field({ key: "topic", editor: topic, label: "Topic or question", placeholder: guide.example, w: "full" }));
                rows.push(actions(guide.tasks.map(([label], index) => ui.button({
                    key: tab + index, text: label, variant: task === index ? "contrast" : "outline",
                    onPress() { task = index; changed.Fire(); },
                }))));
                rows.push(card([title("Instructions"), note(instruction)]));
                rows.push(actions([
                    note(active ? "Current agent  ·  " + active : "Default agent"),
                    active === agent ? note("Selected") : ui.button({
                        key: "agent-" + agent, text: agent === "study" ? "Use Study" : "Use Technical Guide", size: "small",
                        onPress() {
                            if (owner !== location()) return;
                            agentNotice = Composer.SetAgent(agent) ? "" : "Agent unavailable. You can still add the instructions to your draft.";
                            changed.Fire();
                        },
                    }),
                ]));
                if (agentNotice) rows.push(note(agentNotice));
                rows.push(actions([
                    ui.button({ key: "insert", text: "Add to draft", variant: "primary", onPress() {
                        const subject = topic.Text().trim();
                        if (draft(subject ? subject + "\n\n" + instruction : instruction, false)) topic.SetText("");
                    } }),
                    note("Edit before sending. You can add notes or an image in chat."),
                ]));
            }
            rows.push(
                card([
                    title(model ? model.name : "Choose a model"),
                    note(limits(info)),
                    actions([
                        ui.button({ key: "models", icon: "models", text: "Model guide", size: "small", onPress() {
                            Dialog.Close();
                            Commands.Run("model");
                        } }),
                        ui.button({ key: "compare", text: "Compare", size: "small", onPress() {
                            Dialog.Close();
                            compare();
                        } }),
                        ui.button({ key: "hardware", icon: "terminal", text: "Hardware", size: "small", onPress() {
                            Dialog.Close();
                            Commands.Run("cethiah-workbench.hardware");
                        } }),
                    ]),
                ]),
            );
            if (tab !== "coding") return ui.col({ w: "full", gap: 12, pad: 18 }, rows);
            rows.push(note(directory || "New session"));
            if (session) {
                const changes = [title("Changes")];
                if (ready) {
                    changes.push(note(summary.files + " files   ·   +" + summary.added + "   −" + summary.removed));
                    for (const file of files) changes.push(note(file.path + "   +" + file.added + "   −" + file.removed));
                    if (summary.files > files.length) changes.push(note("Showing the first " + files.length + " paths."));
                } else changes.push(note(summary.status === "loading" ? "Reading changes…" : "Change summary unavailable for this session."));
                rows.push(card(changes));
            }
            rows.push(title("Prepare a request"));
            rows.push(note("Review and Verify include the paths shown above. Edit the draft before sending."));
            rows.push(actions([
                ui.button({ key: "review", text: "Review", icon: "eye", variant: "primary", onPress: () => draft(
                    "Review the current diff for regressions and missing edge cases. Prioritize concrete issues with file and line references. Leave files unchanged.", true) }),
                ui.button({ key: "verify", text: "Verify", icon: "checklist", onPress: () => draft(
                    "Identify and run the smallest relevant checks allowed by the project. Report what passed, failures and anything you could not verify. Leave the code unchanged.", true) }),
                ui.button({ key: "explain", text: "Explain", icon: "branch", onPress: () => draft(
                    "Trace the implementation through the relevant files and explain the data flow. Identify the safest place to change this behavior: ", false) }),
                ui.button({ key: "debug", text: "Debug", icon: "terminal", onPress: () => draft(
                    "Diagnose the root cause before editing. Suggest a narrow fix and explain how to verify it. Observed behavior: ", false) }),
            ]));
            return ui.col({ w: "full", gap: 12, pad: 18 }, rows);
        },
    });
});
