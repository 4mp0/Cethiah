// Floating companion: an always-on-top reply bubble for the routed session.
// Replies come from the desktop Timeline service (visible assistant turns only).

const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");

const WINDOW_ID = "companion";
const MAX_TEXT = 700;

const LABEL = Object.freeze({
    size: 12,
    weight: "medium",
    lineHeight: 16,
    color: "text-chrome",
    truncate: true,
});
const BODY = Object.freeze({
    size: 13,
    weight: "regular",
    lineHeight: 19,
    color: "text-chrome",
    wrap: true,
    selectable: true,
});
const HINT = Object.freeze({
    size: 11,
    weight: "regular",
    lineHeight: 15,
    color: "text-faint",
    truncate: true,
});

module.exports = plugin.defineWindow((ctx) => {
    const Timeline = ctx.GetService("Timeline");
    const Windows = ctx.GetService("Windows");

    function latestReply() {
        const turns = Timeline.Turns();
        if (!Array.isArray(turns)) {
            return null;
        }
        for (let index = turns.length - 1; index >= 0; index -= 1) {
            const turn = turns[index];
            if (turn != null && turn.role === "assistant" && typeof turn.text === "string" && turn.text.trim() !== "") {
                return turn;
            }
        }
        return null;
    }

    function toggle() {
        if (Windows.IsOpen(WINDOW_ID)) {
            Windows.Close(WINDOW_ID);
            return;
        }
        Windows.Open(WINDOW_ID, { width: 360, height: 220, alwaysOnTop: true });
    }

    ctx.AddWindow({
        id: WINDOW_ID,
        title: "Cethiah Companion",
        width: 360,
        height: 220,
        minWidth: 260,
        minHeight: 120,
        resizable: true,
        alwaysOnTop: true,
        frameless: true,
        transparent: true,
        render: () => {
            const reply = latestReply();
            const text = reply === null ? "Speak in the Cethiah composer and the reply will appear here." : reply.text.trim();
            const shown = text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text;
            return ui.col(
                {
                    key: "cethiah-companion-bubble",
                    w: "full",
                    h: "full",
                    px: 14,
                    pt: 12,
                    pb: 12,
                    gap: 8,
                    radius: 14,
                    fill: "surface-1",
                    shadow: "floating",
                },
                [
                    ui.row({ w: "full", gap: 8, align: "center" }, [
                        ui.col({ w: 8, h: 8, radius: 4, fill: "status-success" }),
                        ui.text("CETHIAH", LABEL),
                        ui.col({ grow: 1 }),
                        ui.button({
                            key: "cethiah-companion-close",
                            text: "×",
                            size: "small",
                            variant: "ghost-muted",
                            onPress: () => Windows.Close(WINDOW_ID),
                        }),
                    ]),
                    ui.col({ key: "cethiah-companion-body", w: "full", grow: 1, scrollY: true }, [ui.text(shown, BODY)]),
                    ui.text(reply === null ? "Floating companion · /companion to toggle" : "Latest reply · /companion to toggle", HINT),
                ],
            );
        },
    });

    ctx.AddCommand({
        id: "toggle",
        title: "Cethiah Companion",
        description: "Show or hide the floating reply bubble for the active session",
        keywords: "floating bubble voice companion",
        group: "Cethiah",
        section: "general",
        bind: "mod+alt+b",
        featured: true,
        slash: { name: "companion" },
        run: () => {
            toggle();
            return null;
        },
    });
});
