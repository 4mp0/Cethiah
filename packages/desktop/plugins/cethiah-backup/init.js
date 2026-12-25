const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");

const operations = [
    { action: "export", label: "Export", field: "file" },
    { action: "import", label: "Import", field: "file", replace: "replace" },
    { action: "push", label: "Push", field: "repo" },
    { action: "pull", label: "Pull", field: "repo", replace: "pull-replace" },
    { action: "rollback", label: "Roll back", field: "rollback" },
];

function step(state, event, platform) {
    if (event.type === "finished") {
        if (state !== event.request) return state;
        const result = event.result;
        const operation = state.operation;
        if (!result.ok) return { phase: "error", operation, message: result.message };
        if (state.phase === "applying") return { phase: "done", operation, message: result.message };
        if (typeof result.token !== "string" || !result.token.trim()) {
            return { phase: "error", operation, message: "No confirmation token received. Preview again." };
        }
        return {
            phase: "review",
            operation,
            target: state.target,
            token: result.token,
            message: result.message,
            items: result.items || [],
        };
    }
    if (state.phase === "applying") return state;
    if (event.type === "edited") return { phase: "idle" };
    if (state.phase === "previewing") return state;
    if (event.type === "preview") {
        const target = event.target;
        const operation = event.operation;
        const absolute = platform === "windows" ? /^(?:[a-z]:[\\/]|\\\\[^\\]+\\[^\\]+)/i.test(target) : target.startsWith("/");
        if (operation.field === "file" && (!absolute || (operation.action === "export" && !target.endsWith(".json")))) {
            return { phase: "error", operation, message: "Enter an absolute path. Exports need a new .json file." };
        }
        if (operation.field === "repo" && !/^[a-z0-9][a-z0-9-]*\/[a-z0-9_.-]+$/i.test(target)) {
            return { phase: "error", operation, message: "Enter the private repository as owner/repo, not a URL." };
        }
        return { phase: "previewing", operation, target };
    }
    if (event.type === "apply" && state.phase === "review" && event.review === state) {
        return {
            phase: "applying",
            operation: state.operation,
            action: event.replace ? state.operation.replace : state.operation.action,
            target: state.target,
            token: state.token,
        };
    }
    return state;
}

module.exports = plugin.defineWindow((ctx) => {
    const App = ctx.GetService("App");
    if (App.Platform === "web") return;
    const Process = ctx.GetService("Process");
    const changed = ctx.CreateSignal();
    const file = ctx.CreateEditor("");
    const repo = ctx.CreateEditor("");
    let state = { phase: "idle" };
    file.Changed.Connect(() => dispatch({ type: "edited" }));
    repo.Changed.Connect(() => dispatch({ type: "edited" }));

    async function run(request) {
        const action = request.phase === "previewing" ? `${request.operation.action}-preview` : request.action;
        const cli = App.CliCommand();
        if (!cli) return { ok: false, message: "The Cethiah CLI is unavailable. Check the desktop installation." };
        try {
            const out = await Process.RunAsync({
                program: cli.program,
                args: [...cli.args, "profile", action, request.target, request.token || ""],
                timeout: 60,
            });
            if (out.timedOut) return { ok: false, message: "Command timed out. Check the target before retrying." };
            // The CLI also reports actionable errors as JSON on nonzero exits.
            const result = JSON.parse(out.stdout);
            if (
                result && typeof result.ok === "boolean" && typeof result.message === "string" &&
                (result.items === undefined || (Array.isArray(result.items) && result.items.every((s) => typeof s === "string")))
            ) {
                return { ...result, ok: out.ok && result.ok };
            }
        } catch {
            // Never surface raw command output or arguments in the settings page.
        }
        return { ok: false, message: "Could not read a profile response. Check that the Cethiah CLI is available." };
    }

    function dispatch(event) {
        const next = step(state, event, App.Platform);
        if (next === state) return;
        state = next;
        changed.Fire();
        if (next.phase === "previewing" || next.phase === "applying") {
            task.spawn(async () => {
                dispatch({ type: "finished", request: next, result: await run(next) });
            });
        }
    }

    function note(text) {
        return ui.text(text, { size: 13, lineHeight: 20, color: "text-muted", wrap: true });
    }

    function section(field, title, description, editor, placeholder) {
        const busy = state.phase === "previewing" || state.phase === "applying";
        const children = [ui.text(title, { size: 14, weight: "medium", color: "text-chrome" }), note(description)];
        if (editor) {
            children.push(ui.field({
                key: `backup-${field}`, editor, label: title, placeholder, dir: "ltr", w: "full", readOnly: busy,
            }));
        }
        const buttons = operations.filter((op) => op.field === field).map((operation) =>
            ui.button({
                key: `preview-${operation.action}`,
                text: `Preview ${operation.action}`,
                variant: "neutral",
                disabled: busy,
                onPress: () => dispatch({ type: "preview", operation, target: editor ? editor.Text().trim() : "" }),
            })
        );
        if (editor) buttons.unshift(ui.button({
            key: `edit-${field}`, text: field === "file" ? "Edit path" : "Edit repository",
            variant: "neutral", disabled: busy, onPress: () => editor.Focus(),
        }));
        children.push(ui.row({ gap: 8, wrap: true }, buttons));
        if (state.phase !== "idle" && state.operation.field === field) children.push(feedback());
        return ui.col({ key: `backup-section-${field}`, w: "full", gap: 8 }, children);
    }

    function feedback() {
        if (state.phase === "previewing") return note("Preparing preview…");
        if (state.phase === "applying") return note("Applying changes…");
        if (state.phase === "error") {
            return ui.text(state.message, { role: "alert", color: "status-danger", size: 13, wrap: true });
        }
        if (state.phase === "done") return note(state.message);

        const review = state;
        const op = review.operation;
        const rows = [
            ui.text(`${op.label} preview${review.target ? ` · ${review.target}` : ""}`, { weight: "medium", wrap: true }),
            note(review.message),
            ...review.items.map((item) => note(`• ${item}`)),
        ];
        const buttons = [
            ui.button({
                key: `apply-${op.action}`,
                text: op.replace ? `${op.label} and keep local versions` : op.label,
                variant: "primary",
                onPress: () => dispatch({ type: "apply", review }),
            }),
        ];
        if (op.replace) {
            rows.push(note("By default, local versions win conflicts. Replacing them overwrites your local changes."));
            buttons.push(ui.button({
                key: `apply-${op.replace}`,
                text: "Replace conflicting files",
                variant: "danger",
                onPress: () => dispatch({ type: "apply", review, replace: true }),
            }));
        }
        rows.push(ui.row({ gap: 8, wrap: true }, buttons));
        return ui.col({ key: "backup-review", w: "full", gap: 8 }, rows);
    }

    ctx.AddSettingsPage({
        id: "cethiah-backup",
        icon: "archive",
        title: "Backup & Sync",
        description: "Preview each profile transfer before applying changes.",
        entries: [{ id: "cethiah-backup", title: "Backup & Sync", keywords: "profile export import GitHub push pull rollback" }],
        render: (v) => v.Memo("backup", `${changed.Version()}|${file.Version()}|${repo.Version()}`, () =>
            ui.col({ key: "backup-page", w: "full", gap: 20 }, [
                note("Use only backups you trust. Manually review Markdown files for instructions and sensitive information before sharing or importing them."),
                section("file", "Local backup or OpenCode import", "Export to a new .json file. Import a backup or an OpenCode config folder (absolute path). MCP servers import disabled; some values require local setup.", file, App.Platform === "windows" ? "C:\\path\\to\\profile.json" : "/path/to/profile.json"),
                section("repo", "Private GitHub repository", "Use gh auth login first. Review a local export before pushing. Push commits cethiah-profile.json to the default branch.", repo, "owner/repo"),
                section("rollback", "Rollback", "Review the previous local state before restoring it."),
            ])
        ),
    });
});
