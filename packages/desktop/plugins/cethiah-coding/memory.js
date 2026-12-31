const ui = require("@opencode/ui");

const pageSize = 4;
const prompts = {
    add: ["New memory", "Save"],
    edit: ["Edit memory", "Save changes"],
    share: ["Include in Backup & Sync?", "Include memory", "This text will go into future profile exports and GitHub pushes. You can stop including it later. Earlier copies may remain in backups and Git history."],
    unshare: ["Exclude from Backup & Sync?", "Exclude memory", "Keep this memory locally and send a deletion record with the next backup or push. Earlier backups and Git history may still contain the text."],
    forget: ["Forget this memory?", "Forget", "Remove the entry from this device. Chat history and past backups remain."],
    clear: ["Clear all memories?", "Clear all", "Turn off memory and learning. Remove every saved memory and pending suggestion on this device, including entries outside your search. Future backups include deletion records for shared entries. Chat history and past backups remain."],
};

function step(state, event) {
    if (event.type === "finished") {
        if (state !== event.request) return state;
        const result = event.result;
        if (!result.ok) return { ...state, phase: "error", message: result.message };
        const reset = state.action === "add" || state.action === "clear";
        return {
            phase: "ready", data: result, tab: reset ? "saved" : state.tab, page: reset ? 0 : state.page,
            message: state.action === "list" ? "" : result.message,
        };
    }
    if (state.phase === "running") return state;
    if (event.type === "request") return { ...state, phase: "running", action: event.action, item: event.item, form: event.action === "list" ? undefined : state.form };
    if (event.type === "form") return { ...state, phase: "ready", form: event.form, item: event.item, message: "" };
    if (event.type === "filter") return { ...state, phase: "ready", tab: event.tab, page: event.page, message: "" };
    return state;
}

function valid(data) {
    return typeof data.enabled === "boolean" && typeof data.learning === "boolean" &&
        Number.isFinite(data.lastLearned) && Number.isFinite(data.scanRequested) &&
        Array.isArray(data.items) && data.items.every(item =>
            item && typeof item.id === "string" && typeof item.text === "string" &&
            ["saved", "suggested", "imported"].includes(item.status) &&
            typeof item.shared === "boolean" && Number.isFinite(item.evidence) && Number.isFinite(item.updated)
        );
}

module.exports = function memory(ctx) {
    const App = ctx.GetService("App");
    if (App.Platform === "web") return;
    const Process = ctx.GetService("Process");
    const Dialog = ctx.GetService("Dialog");
    const changed = ctx.CreateSignal();
    const search = ctx.CreateEditor("");
    const draft = ctx.CreateEditor("");
    let state = { phase: "cold", tab: "saved", page: 0 };

    async function run(request) {
        try {
            const cli = App.CliCommand();
            if (!cli) return { ok: false, message: "The Cethiah CLI is unavailable. Check the desktop installation." };
            const args = [...cli.args, "memory", request.action];
            if (request.item) args.push(request.item.id);
            // Never include personal text in the system process list.
            const writing = request.action === "add" || request.action === "edit";
            const reviewing = request.action === "accept" || request.action === "share";
            const stdin = writing ? draft.Text().trim() : reviewing ? request.item.text : undefined;
            if (stdin !== undefined) args.push("--stdin");
            const out = await Process.RunAsync({
                program: cli.program, args, timeout: 30, ...(stdin !== undefined ? { stdin } : {}),
            });
            if (out.timedOut) return { ok: false, message: "Memory timed out. Refresh to check what was saved." };
            const data = JSON.parse(out.stdout);
            if (data && typeof data.message === "string") {
                if (data.ok === false && data.message) return { ok: false, message: data.message };
                if (out.ok && data.ok === true && valid(data)) return data;
            }
        } catch {
            // Raw command output may include private details.
        }
        return { ok: false, message: "Could not read memory. Check that the installed Cethiah CLI supports memory." };
    }

    function dispatch(event) {
        const next = step(state, event);
        if (state === next) return;
        state = next;
        if (event.type === "form") draft.SetText(event.form === "edit" ? event.item.text : "");
        if (event.type === "finished" && event.result.ok) {
            if (event.result.scanRequested && ["scan", "learn-on"].includes(event.request.action)) {
                // One refresh after the worker's five-second poll. Never interrupt an edit.
                task.delay(6, () => {
                    if (state.phase === "ready" && !state.form && state.data === event.result) request("list");
                });
            }
            draft.SetText("");
            if (event.request.action === "add" || event.request.action === "clear") search.SetText("");
        }
        changed.Fire();
        if (next.phase === "running") {
            task.spawn(async () => dispatch({ type: "finished", request: next, result: await run(next) }));
        }
    }

    const request = (action, item) => dispatch({ type: "request", action, item });
    const form = (form, item) => dispatch({ type: "form", form, item });
    const filter = (tab, page = 0) => dispatch({ type: "filter", tab, page });
    search.Changed.Connect(() => filter(state.tab));
    draft.Changed.Connect(() => changed.Fire());

    const note = (text, key = "note") => ui.text(text, { key, size: 13, lineHeight: 18, color: "text-muted", wrap: true });
    const title = text => ui.text(text, { size: 15, weight: "semibold", color: "text-strong", wrap: true });
    const row = (key, children) => ui.row({ key, w: "full", gap: 8, align: "center", wrap: true }, children);
    const card = (key, children) => ui.col({ key, w: "full", gap: 8, pad: 12, radius: 10, fill: "surface-1", border: "border-weak" }, children);
    const button = (key, text, onPress, variant = "neutral", disabled = false) => ui.button({
        key, text, size: "small", onPress, variant, disabled: disabled || state.phase === "running",
    });

    function editor() {
        const action = state.form;
        const item = state.item;
        const [heading, label, detail] = prompts[action];
        const children = [title(heading)];
        const text = draft.Text().trim();
        const invalid = !detail && (!text || text.length > 240 || text === item?.text);
        const submit = () => {
            if (!invalid) request(action, item);
        };
        if (detail) {
            if (item) children.push(ui.text(item.text, { wrap: true }));
            children.push(note(detail));
            if (action === "forget" && item.shared) children.push(note("Your next backup or push will include a deletion record.", "deletion"));
        } else {
            children.push(
                ui.field({
                    key: "memory-draft", editor: draft, w: "full", label: heading, onSubmit: submit,
                    placeholder: "I learn best with short examples.", readOnly: state.phase === "running",
                    invalid: text.length > 240,
                }),
                note(text.length + " / 240   ·   Write one preference. Leave out credentials and personal contact details."),
            );
        }
        children.push(row("edit-actions", [
            button("confirm", label, submit, action === "forget" || action === "clear" ? "danger" : "primary", invalid),
            button("cancel", "Cancel", () => form()),
        ]));
        return card("memory-form", children);
    }

    function entry(item) {
        const saved = item.status === "saved";
        const source = saved ? item.shared ? "Included in Backup & Sync" : "Excluded from backups"
            : item.status === "imported" ? "Imported" : "Suggested from your messages";
        const actions = saved ? [
            button("edit-" + item.id, "Edit", () => form("edit", item)),
            item.shared
                ? button("unshare-" + item.id, "Exclude from backups", () => form("unshare", item))
                : button("share-" + item.id, "Include in backups", () => form("share", item)),
        ] : [button("accept-" + item.id, "Approve", () => request("accept", item), "primary")];
        actions.push(button("forget-" + item.id, saved ? "Forget" : "Dismiss", () => form("forget", item), "ghost"));
        return card(item.id, [
            note(item.evidence > 1 ? source + "   ·   Seen " + item.evidence + " times" : source),
            ui.text(item.text, { size: 14, lineHeight: 20, color: "text-strong", wrap: true, selectable: true }),
            row("actions", actions),
        ]);
    }

    function library(data) {
        const busy = state.phase === "running";
        const saved = data.items.filter(item => item.status === "saved");
        const pending = data.items.filter(item => item.status !== "saved");
        const review = state.tab === "review";
        const terms = search.Text().trim().toLowerCase().split(/\s+/);
        const items = (review ? pending : saved).filter(item => terms.every(term => item.text.toLowerCase().includes(term)));
        const last = Math.max(0, Math.ceil(items.length / pageSize) - 1);
        const page = Math.min(state.page, last);
        const settings = [
            ui.settingsRow({
                id: "memory-use", title: "Use saved memories",
                description: "Cethiah may send approved preferences to your model provider when you chat.",
            }, ui.switch({
                key: "enable", label: "Use saved memories", checked: data.enabled, disabled: busy,
                onChange: event => request(event.checked ? "enable" : "disable"),
            })),
            ui.settingsRow({
                id: "memory-learning", title: "Learn from my messages",
                description: data.enabled
                    ? "Find preferences in your recent local chats. Suggestions and imports require your approval."
                    : "Enable saved memories to let Cethiah suggest preferences from your messages.",
            }, ui.switch({
                key: "learn", label: "Learn from my messages", checked: data.learning, disabled: busy || (!data.enabled && !data.learning),
                onChange: event => request(event.checked ? "learn-on" : "learn-off"),
            })),
        ];
        const rows = [ui.settingsList({ key: "preferences", w: "full" }, settings)];
        if (data.enabled && data.learning) {
            rows.push(row("scan-controls", [
                button("scan", "Review past chats", () => request("scan"), "outline", data.scanRequested > 0),
                note(data.scanRequested ? "Review queued. Keep a local chat open, then refresh if needed."
                    : data.lastLearned ? "Last reviewed " + new Date(data.lastLearned).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "Review your earlier messages on this device."),
            ]));
        }
        rows.push(
            ui.divider({ key: "memory-library" }),
            row("navigation", [
                ui.segmented({
                    key: "tabs", value: state.tab,
                    items: [{ id: "saved", label: "Saved (" + saved.length + ")" }, { id: "review", label: "Review (" + pending.length + ")" }],
                    onChange: event => filter(event.value),
                }),
                ui.spacer(),
                button("add", "New memory", () => form("add"), "primary"),
            ]),
            ui.field({
                key: "search-memory", editor: search, w: "full", icon: "magnifying-glass", clearable: true, readOnly: busy,
                label: "Search memories", placeholder: review ? "Search suggestions and imports" : "Search saved memories",
            }),
        );
        if (items.length && review) {
            rows.push(note("Approve only preferences you recognize. Approved memories can be used across chats when memory is on.", "approval"));
        }
        if (!items.length) {
            rows.push(note(search.Text().trim() ? "No matches in this tab. Try a shorter search."
                : review ? "Nothing to review. Suggestions and imported memories will appear here."
                : "Add a preference or approve one in Review. New memories stay out of backups until you include them.", "empty"));
        }
        if (last) {
            rows.push(row("pagination", [
                button("prev", "Previous", () => filter(state.tab, page - 1), "neutral", !page),
                note("Page " + (page + 1) + " of " + (last + 1)),
                button("next", "Next", () => filter(state.tab, page + 1), "neutral", page === last),
            ]));
        }
        rows.push(...items.slice(page * pageSize, (page + 1) * pageSize).map(entry));
        if (data.items.length) rows.push(row("clear-controls", [button("clear", "Clear all memories…", () => form("clear"), "ghost")]));
        return rows;
    }

    function render(view, dialog) {
        return view.Memo("memory", [changed.Version(), draft.Version(), search.Version()].join("|"), () => {
            if (state.phase === "cold") task.defer(() => {
                if (state.phase === "cold") request("list");
            });
            const rows = [row("heading", [
                title(dialog ? "Memory" : "Personalization"),
                ui.spacer(),
                ...(state.form ? [] : [button("refresh", "Refresh", () => request("list"))]),
            ])];
            if (state.phase === "cold" || state.phase === "running") {
                rows.push(note(!state.action || state.action === "list" ? "Loading memories…" : "Updating memory…"));
            } else if (state.phase === "error") {
                rows.push(ui.text(state.message, { key: "error", role: "alert", color: "status-danger", size: 13, wrap: true }));
            } else if (state.message) rows.push(note(state.message));
            if (state.form) rows.push(editor());
            else if (state.data) rows.push(...library(state.data));
            return ui.col({ key: "memory", w: "full", gap: 12, ...(dialog ? { pad: 18, h: "full", scrollY: true } : {}) }, rows);
        });
    }

    ctx.AddSettingsPage({
        id: "cethiah-memory", icon: "brain", title: "Memory",
        description: "Choose what Cethiah remembers across chats and what to include in Backup & Sync.",
        entries: [
            { id: "memory-use", title: "Use saved memories", keywords: "memory preferences personalization forget backup sync" },
            { id: "memory-learning", title: "Learn from my messages", keywords: "history suggestions import review past chats" },
        ],
        render: view => render(view, false),
    });
    ctx.AddDialog({
        id: "memory", title: "Memory", size: "large", render: view => render(view, true),
        onDismiss() {
            if (state.form) form();
        },
    });
    ctx.AddCommand({
        id: "memory", title: "Manage memory", group: "Cethiah", slash: { name: "memory" },
        keywords: "preferences remember learn forget review",
        run() {
            request("list");
            Dialog.Open("memory");
        },
    });
};
