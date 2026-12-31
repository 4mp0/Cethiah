const plugin = require("@opencode/plugin");
const guidance = require("./guidance.js");
const outline = require("./outline.js");
const memory = require("./memory.js");
const ui = require("@opencode/ui");

module.exports = plugin.defineWindow((ctx) => {
    memory(ctx);
    const Composer = ctx.GetService("Composer");
    const Commands = ctx.GetService("Commands");
    const Dialog = ctx.GetService("Dialog");
    const Diff = ctx.GetService("Diff");
    const Models = ctx.GetService("Models");
    const Sessions = ctx.GetService("Sessions");
    const Tabs = ctx.GetService("Tabs");
    const changed = ctx.CreateSignal();
    const query = ctx.CreateEditor("");
    let compareOwner;
    let page = 0;
    const pageSize = 3;
    query.Changed.Connect(() => {
        page = 0;
        changed.Fire();
    });
    const compare = () => {
        compareOwner = location();
        page = 0;
        query.SetText("");
        Dialog.Open("compare");
    };
    const topic = ctx.CreateEditor("");
    const tabs = [...Object.keys(guidance).map(id => ({ id, label: guidance[id].label })), { id: "coding", label: "Code" }];
    let tab = "study";
    let task = 0;
    let owner;
    let agentNotice = "";
    function location() {
        const session = Sessions.Routed();
        // Two unsent drafts can share a directory without a session ID.
        const draft = session ? null : Tabs.List().find(item => item.active);
        return JSON.stringify([session?.serverId ?? draft?.server, session?.id, draft?.id, Composer.Directory()]);
    }
    function select(id) {
        if (!tabs.some(item => item.id === id)) return;
        agentNotice = "";
        tab = id;
        task = 0;
        changed.Fire();
    }
    function open(id) {
        const target = location();
        if (target !== owner) topic.SetText("");
        agentNotice = "";
        owner = target;
        if (id) select(id);
        Dialog.Open("coding");
    }
    const title = text => ui.text(text, { color: "text-strong", size: 14, weight: "semibold", wrap: true });
    const note = text => ui.text(text, { color: "text-muted", size: 13, lineHeight: 19, wrap: true });
    const card = children => ui.col({ w: "full", gap: 8, pad: 12, radius: 10, fill: "surface-1", border: "border-weak" }, children);
    const actions = children => ui.row({ w: "full", gap: 8, wrap: true, align: "center" }, children);

    const goal = ctx.CreateEditor("");
    let planning;
    function plan(input = "") {
        if (!Composer.Active() || Composer.Composing()) return;
        // Slash commands consume the editor before dispatch. Put their arguments
        // back so Cancel and Escape leave the user's request in the composer.
        const text = Composer.Text();
        const original = text || input.trim();
        if (!text && original) Composer.InsertText(original);
        // Only replace a matching generated suffix. Leave hand edits, mentions
        // and all user text before the suffix untouched.
        const previous = outline.kinds.find(label => original.endsWith("\n\n" + outline.instructions(label)));
        const prefix = previous ? original.slice(0, -outline.instructions(previous).length - 2) : original;
        planning = { owner: location(), original, prefix, previous, kind: previous };
        goal.SetText("");
        Dialog.Open("outline");
    }
    goal.Changed.Connect(() => changed.Fire());
    ctx.AddCommand({
        id: "outline", title: "Plan from prompt", group: "Cethiah",
        slash: { name: "outline", arguments: true }, keywords: "expand short prompt structured plan",
        enabled: () => Composer.Active(), run: input => plan(input || ""),
    });
    ctx.AddMenuItem({ id: "outline", menu: "composer.add", title: "Plan from prompt", icon: "checklist", run: () => plan() });
    ctx.AddDialog({
        id: "outline", title: "Plan from prompt", size: "normal", radius: 12,
        render() {
            const draft = planning;
            const current = () => draft && draft.owner === location() && Composer.Active() && Composer.Text() === draft.original;
            if (!current()) return note("Draft changed. Reopen Plan from prompt to use the current text.");
            const original = draft.prefix.trim();
            const request = original || goal.Text().trim();
            const kind = draft.kind || outline.suggest(request);
            const instructions = outline.instructions(kind);
            const prepared = draft.previous === kind;
            return ui.col({ w: "full", gap: 12, pad: 18 }, [
                title("Plan from prompt"),
                original ? note(original) : ui.field({
                    key: "goal", label: "What do you want to accomplish?", editor: goal, w: "full",
                    placeholder: "Fix dropped Wi-Fi connections…",
                }),
                actions(outline.kinds.map(label => ui.button({
                    key: "kind-" + label, text: label, size: "small", variant: kind === label ? "contrast" : "outline",
                    onPress() { draft.kind = label; changed.Fire(); },
                }))),
                card([title(draft.previous ? "Planning instructions" : "Instructions to add"), note(instructions)]),
                note("Review the draft before sending. Your selected model will write the plan when you send it."),
                actions([
                    ui.button({
                        key: "prepare-plan", text: prepared ? "Already added" : draft.previous ? "Update draft" : "Add to draft", variant: "primary",
                        disabled: !request || prepared,
                        onPress() {
                            if (!current() || Composer.Composing() || !request || prepared) return;
                            Dialog.Close();
                            // Keep inline mentions and attachments in place. One insert is one undo.
                            Composer.SetSelection(draft.prefix.length, draft.original.length);
                            Composer.InsertText((original ? "" : request) + "\n\n" + instructions);
                            Composer.Focus();
                        },
                    }),
                    ui.button({ key: "cancel-plan", text: "Cancel", onPress: () => Dialog.Close() }),
                ]),
            ]);
        },
    });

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

    function tokens(count) {
        if (count % 1000000 === 0) return count / 1000000 + "M";
        if (count % 1000 === 0) return count / 1000 + "K";
        return String(count).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function limits(info) {
        return [
            info?.contextLimit && tokens(info.contextLimit) + " context tokens",
            info?.outputLimit && tokens(info.outputLimit) + " max output tokens",
        ].filter(Boolean).join("  ·  ") || "Model limits unavailable";
    }

    function modelCard(item, selected) {
        const info = Models.Get(item.providerId, item.modelId);
        const id = item.modelId.toLowerCase();
        const hint = /codex|coder/.test(id) ? "Walk through code, review patches or debug a project."
            : /flash-lite|haiku|-nano/.test(id) ? "Summarize short notes, make flashcards or explain an error."
            : /opus|reasoner|deepseek-r1|gemini.*-pro/.test(id) ? "Work through difficult problems or compare conflicting evidence."
            : /flash|-mini/.test(id) ? "Practice a quiz, clarify a concept or iterate on a small edit."
            : /sonnet|^gpt-5/.test(id) ? "Plan a project, explain a topic or synthesize supplied sources."
            : "";
        const price = item.free ? "Free" : item.paid || info.paid ? "Metered" : "";
        const action = selected ? note("Selected") : ui.button({
            key: JSON.stringify([item.providerId, item.modelId]), text: "Use this model", size: "small",
            onPress() {
                if (compareOwner !== location() || !Composer.Active()) return;
                Dialog.Close();
                Composer.SetModel(item.providerId, item.modelId);
                Composer.Focus();
            },
        });
        const content = [
            ui.row({ w: "full", gap: 8, align: "center", wrap: true }, [
                title(item.name),
                note([info.providerName || item.providerName || item.providerId, price].filter(Boolean).join("  ·  ")),
                ui.spacer(),
                action,
            ]),
            note(limits(info)),
        ];
        if (hint) content.push(note(hint));
        return ui.col({ w: "full", gap: 3, pad: 10, radius: 10, fill: "surface-1", border: "border-weak" }, content);
    }

    ctx.AddDialog({
        id: "compare", title: "Compare models", size: "large", radius: 12,
        render() {
            if (compareOwner !== location()) return note("Chat changed. Reopen Compare models to choose a model for this chat.");
            const current = Composer.Model();
            const catalog = Models.List();
            const selected = item => item.providerId === current?.providerId && item.modelId === current?.modelId;
            const rows = [title("Compare models"), note("Task suggestions use model names. Check /model for input and tool support.")];
            if (current) rows.push(modelCard(catalog.find(selected) || current, true));
            rows.push(ui.field({
                key: "search", editor: query, label: "Find another model", w: "full",
                placeholder: "Search by provider or model",
            }));
            const terms = query.Text().trim().toLowerCase().split(/\s+/);
            const matches = catalog.filter(item => {
                if (selected(item)) return false;
                const words = [item.providerName, item.providerId, item.name, item.modelId].join(" ").toLowerCase();
                return terms.every(term => words.includes(term));
            });
            if (!matches.length) rows.push(note("No other matching models."));
            const last = Math.ceil(matches.length / pageSize) - 1;
            const index = Math.max(0, Math.min(page, last));
            const start = index * pageSize;
            if (last > 0) {
                rows.push(actions([
                    ui.button({ key: "previous", text: "Previous", size: "small", disabled: index === 0,
                        onPress() { page = index - 1; changed.Fire(); } }),
                    note((start + 1) + "–" + Math.min(start + pageSize, matches.length) + " of " + matches.length),
                    ui.button({ key: "next", text: "Next", size: "small", disabled: index === last,
                        onPress() { page = index + 1; changed.Fire(); } }),
                ]));
            }
            for (const item of matches.slice(start, start + pageSize)) rows.push(modelCard(item, false));
            return ui.col({ w: "full", gap: 10, pad: 18 }, rows);
        },
    });

    ctx.AddDialog({
        id: "coding", title: "Task guide", size: "large", radius: 12,
        render() {
            const target = location();
            if (owner !== target) return note("Chat changed. Reopen the task guide to use this chat.");
            const session = Sessions.Routed();
            const directory = Composer.Directory();
            const model = Composer.Model();
            const info = model && Models.Get(model.providerId, model.modelId);
            const summary = tab === "coding" && session && Diff.Summary(session.id);
            const ready = summary && summary.status === "ready";
            const files = ready ? Diff.Files(session.id).slice(0, 6) : [];
            const paths = files.map(file => file.path);
            function draft(prompt, includePaths) {
                if (target !== location() || !Composer.Active()) return;
                const scope = includePaths && paths.length ? "\nStart with these paths: " + JSON.stringify(paths) : "";
                const text = Composer.Text();
                Dialog.Close();
                // InsertText replaces a selection. Append after the user's notes instead.
                Composer.SetSelection(text.length, text.length);
                Composer.InsertText((text.trim() ? "\n\n" : "") + prompt + scope);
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
                            if (target !== location() || !Composer.Active()) return;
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
