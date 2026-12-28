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
        const target = event.operation.field === "repo"
            ? event.target.replace(/^https:\/\/github\.com\//i, "").replace(/\/$/, "").replace(/\.git$/i, "")
            : event.target;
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
    const Workspace = ctx.GetService("Workspace");
    const Process = ctx.GetService("Process");
    const changed = ctx.CreateSignal();
    const file = ctx.CreateEditor("");
    const saved = ctx.GetService("Store").Value("backup.repository", "");
    const repo = ctx.CreateEditor(saved.Get() || "");
    let tab = "file";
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
        if (next.phase === "review" && next.operation.field === "repo") saved.Set(next.target);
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

    async function browse(kind) {
        const operation = operations.find(op => op.action === (kind === "export" ? "export" : "import"));
        const previous = state;
        try {
            const paths = kind === "file"
                ? await Workspace.PickFileAsync({ title: "Choose a backup", extensions: ["json"] })
                : [await Workspace.PickDirectoryAsync({ title: kind === "export" ? "Save a backup in this folder" : "Choose settings to import" })];
            if (!paths || !paths[0] || state !== previous || tab !== "file") return;
            const separator = App.Platform === "windows" ? "\\" : "/";
            const target = kind === "export"
                ? paths[0].replace(/[\\/]$/, "") + separator + "cethiah-" + Date.now() + ".json"
                : paths[0];
            file.SetText(target);
            dispatch({ type: "edited" });
        } catch {
            if (state !== previous || tab !== "file") return;
            state = { phase: "error", operation, message: "Could not open the picker. Enter the full path manually." };
            changed.Fire();
        }
    }

    function section(field, title, description, editor, placeholder) {
        const busy = state.phase === "previewing" || state.phase === "applying";
        const children = [ui.text(title, { size: 16, weight: "medium", color: "text-chrome" }), note(description)];
        if (editor) {
            children.push(ui.field({
                key: `backup-${field}`, editor, label: title, placeholder, dir: "ltr", w: "full", readOnly: busy,
            }));
        }
        if (field === "file") {
            children.push(ui.row({ gap: 6, wrap: true }, [
                ui.button({ key: "choose-backup", text: "Open JSON", variant: "neutral", disabled: busy, onPress: () => browse("file") }),
                ui.button({ key: "choose-config", text: "Import folder", variant: "neutral", disabled: busy, onPress: () => browse("folder") }),
                ui.button({ key: "choose-export", text: "Save to folder", variant: "neutral", disabled: busy, onPress: () => browse("export") }),
            ]));
        }
        const buttons = operations.filter((op) => op.field === field).map((operation) =>
            ui.button({
                key: `preview-${operation.action}`,
                text: `Preview ${operation.action}`,
                variant: ["export", "push"].includes(operation.action) ? "primary" : "neutral",
                disabled: busy || (!!editor && !editor.Text().trim()),
                onPress: () => dispatch({ type: "preview", operation, target: editor ? editor.Text().trim() : "" }),
            })
        );
        children.push(ui.row({ gap: 8, wrap: true }, buttons));
        if (state.phase !== "idle" && state.operation.field === field) children.push(feedback());
        return ui.col({ key: `backup-section-${field}`, w: "full", gap: 12, px: 16, py: 16, radius: 8, fill: "surface-1", border: "border-weak" }, children);
    }

    function feedback() {
        if (state.phase === "previewing") return note("Preparing preview…");
        if (state.phase === "applying") return note("Applying changes…");
        if (state.phase === "error") {
            return ui.text(state.message, { role: "alert", color: "status-danger", size: 13, wrap: true });
        }
        if (state.phase === "done") return ui.text(state.message, { weight: "medium", wrap: true });

        const review = state;
        const op = review.operation;
        const rows = [
            ui.text(`${op.label} preview${review.target ? ` · ${review.target}` : ""}`, { weight: "medium", wrap: true }),
            note(review.message),
        ];
        const groups = new Map();
        for (const item of review.items) {
            const match = /^(Conflict|New|Identical|Include|Skipped): (.+)$/.exec(item);
            const key = match ? match[1] : "Restore";
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(match ? match[2] : item);
        }
        const conflicts = groups.get("Conflict") || [];
        for (const key of ["Conflict", "New", "Include", "Restore", "Skipped", "Identical"]) {
            const files = groups.get(key);
            if (!files) continue;
            const label = { Conflict: "Conflicts", New: "New files", Include: "Included", Restore: "Restore", Skipped: "Skipped", Identical: "Unchanged" }[key];
            rows.push(ui.divider({ key: "rule-" + key }));
            rows.push(ui.row({ align: "center", gap: 8 }, [
                ui.text(label, { weight: "medium", color: key === "Conflict" ? "status-danger" : "text-chrome" }),
                ui.badge({ text: String(files.length) }),
            ]));
            rows.push(ui.text(files.join("\n"), { size: 13, lineHeight: 19, wrap: true, selectable: true }));
        }
        if (review.items.some(item => /\.md$/i.test(item))) {
            rows.push(note("Read custom Markdown for private information and instructions before transferring it."));
        }
        const buttons = [
            ui.button({
                key: `apply-${op.action}`,
                text: conflicts.length ? op.label + " and keep local versions" : op.label,
                variant: "primary",
                onPress: () => dispatch({ type: "apply", review }),
            }),
        ];
        if (op.replace && conflicts.length) {
            rows.push(note("By default, local versions win conflicts. Replacing them overwrites your local changes."));
            buttons.push(ui.button({
                key: `apply-${op.replace}`,
                text: "Replace conflicting files",
                variant: "danger",
                onPress: () => dispatch({ type: "apply", review, replace: true }),
            }));
        }
        buttons.push(ui.button({
            key: "cancel-review", text: "Cancel", variant: "neutral",
            onPress: () => dispatch({ type: "edited" }),
        }));
        rows.push(ui.row({ gap: 8, wrap: true }, buttons));
        return ui.col({ key: "backup-review", w: "full", gap: 8 }, rows);
    }

    ctx.AddSettingsPage({
        id: "cethiah-backup",
        icon: "archive",
        title: "Backup & Sync",
        description: "Preview each profile transfer before applying changes.",
        entries: [{ id: "cethiah-backup", title: "Backup & Sync", keywords: "profile export import GitHub push pull rollback" }],
        render: (v) => v.Memo("backup", `${changed.Version()}|${file.Version()}|${repo.Version()}`, () => {
            const busy = state.phase === "previewing" || state.phase === "applying";
            return ui.col({ key: "backup-page", w: "full", gap: 16 }, [
                ui.segmented({
                    key: "backup-method", value: tab,
                    items: [
                        { id: "file", label: "Local file" },
                        { id: "repo", label: "GitHub" },
                        { id: "rollback", label: "Recovery" },
                    ],
                    onChange: v.Handler(event => {
                        if (busy || event.value === tab || !["file", "repo", "rollback"].includes(event.value)) return;
                        tab = event.value;
                        dispatch({ type: "edited" });
                    }),
                }),
                tab === "file"
                    ? section("file", "Local backup", "Export to a new JSON file or import a trusted backup or OpenCode settings folder. Choose a location outside your profile.", file, App.Platform === "windows" ? "C:\\Backups\\profile.json" : "/path/to/profile.json")
                    : tab === "repo"
                        ? section("repo", "Private GitHub sync", "Sign in with gh auth login. Push saves this device’s profile to cethiah-profile.json on the default branch. Pull brings it to this device.", repo, "owner/repository")
                        : section("rollback", "Restore previous settings", "Review the local files saved before the last import or pull. Restoring affects only this device."),
                ui.text("What transfers", { weight: "medium", size: 14 }),
                note("Preferences, agents, commands, skills, plugin names and MCP definitions. Imported MCP servers start disabled."),
                ui.divider({ key: "privacy-rule" }),
                note("Credentials, MCP environment values and chat history stay local. Use relative paths for skills and instructions. Review Markdown and prompts for private details before sharing."),
            ]);
        }),
    });
});
