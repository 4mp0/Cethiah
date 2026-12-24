// A little comet carrying the routed session's latest visible assistant reply.

const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");
const { createController } = require("./character/controller.js");

const WINDOW_ID = "companion";
const MAX_TEXT = 700;
const REPLY_SECONDS = 8;

const MASCOT = `<svg xmlns="http://www.w3.org/2000/svg" width="248" height="272" viewBox="0 0 124 136">
    <defs>
        <linearGradient id="dusk" x1="0" y1="0" x2="0.3" y2="1">
            <stop stop-color="#d4ccff"/><stop offset=".55" stop-color="#a69aff"/><stop offset="1" stop-color="#7665d4"/>
        </linearGradient>
    </defs>
    <ellipse cx="61" cy="129" rx="27" ry="3.5" fill="#2b2159" opacity=".18"/>
    <g stroke="#2b2159" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">
        <!-- Trailing scarf, kicking feet and outstretched mitts -->
        <path fill="#77dfdd" d="M74 86 Q97 85 108 99 L97 100 L100 110 Q86 107 74 86Z"/>
        <path fill="#a99cff" d="M43 99 C22 119 44 130 53 108 M72 104 C85 125 103 104 82 96"/>
        <path fill="#fff9ec" d="M35 81 C11 67 7 87 30 95 M88 78 C112 67 113 90 90 93"/>
        <!-- The hood curls up into a shooting star -->
        <path fill="url(#dusk)" d="M17 64 C17 37 35 22 60 22 Q78 22 85 12 Q87 22 82 28
            C111 39 114 72 96 86 Q91 89 87 99 C79 115 45 117 34 100 Q31 92 26 87 Q17 79 17 64Z"/>
        <path fill="none" stroke="#f4eeff" stroke-width="4" d="M30 44 Q38 32 53 30 M61 29 L63 29"/>
        <path fill="#ffd164" stroke-width="2.8" d="M89 3 Q91 14 103 17 Q91 19 88 32 Q86 20 74 17 Q86 14 89 3Z"/>
        <path fill="#fffaef" d="M24 67 C24 48 41 38 56 47 C72 36 94 48 94 66
            C94 81 80 89 59 89 C37 89 24 82 24 67Z"/>
        <path fill="#77dfdd" stroke-width="2.8" d="M35 86 Q58 97 84 86 L82 94 Q59 105 36 94Z"/>
        <path fill="#ffcf60" stroke-width="2.5" d="M57 87 L61 93 L68 95 L62 100 L62 107 L56 103 L49 106 L50 99 L45 94 L53 93Z"/>
        <path fill="none" stroke-width="2.5" d="M52 73 Q57 80 62 73"/>
        <path fill="#ffe082" stroke-width="2.4" d="M16 21 Q17 29 25 31 Q17 33 16 41 Q14 33 7 31 Q14 29 16 21Z
            M113 47 L115 53 L121 55 L115 57 L113 63 L111 57 L105 55 L111 53Z"/>
    </g>
    <g fill="#ff9ba8">
        <ellipse cx="35" cy="74" rx="6" ry="3.5"/><ellipse cx="80" cy="74" rx="6" ry="3.5"/>
    </g>
    <g fill="#261d50">
        <ellipse cx="42" cy="64" rx="6.7" ry="9"/><ellipse cx="72" cy="64" rx="6.7" ry="9"/>
    </g>
    <path fill="#8877e4" d="M38 67 Q42 69 46 67 Q42 75 38 67 M68 67 Q72 69 76 67 Q72 75 68 67"/>
    <g fill="#fff">
        <circle cx="40" cy="60.5" r="2.7"/><circle cx="70" cy="60.5" r="2.7"/>
        <circle cx="45" cy="65" r="1.2"/><circle cx="75" cy="65" r="1.2"/>
        <path d="M88 11 L90 16 L95 17 L90 18 L88 23 L87 18 L82 17 L87 16Z"/>
    </g>
</svg>`;

const BALLOON = `<svg xmlns="http://www.w3.org/2000/svg" width="504" height="296" viewBox="0 0 252 148">
    <path fill="#fffbee" stroke="#241d42" stroke-width="3.5" stroke-linejoin="round"
        d="M4 73 C4 19 35 5 113 4 C197 3 232 17 232 70 Q232 87 226 98
           Q232 110 248 116 Q231 118 215 112 C196 137 159 141 115 141 C35 141 4 127 4 73Z"/>
</svg>`;

const BODY = Object.freeze({
    w: "full",
    dir: "auto",
    size: 13,
    weight: "medium",
    lineHeight: 18,
    color: "#241d42",
    textAlign: "center",
    wrap: true,
    selectable: true,
});

module.exports = plugin.defineWindow((ctx) => {
    const Images = ctx.GetService("Images");
    const Timeline = ctx.GetService("Timeline");
    const Windows = ctx.GetService("Windows");
    const Server = ctx.GetService("Server");
    const Sessions = ctx.GetService("Sessions");
    const Store = ctx.GetService("Store");
    const settings = Store.Value("companion.settings", { showStatus: true });
    const characterController = createController();

    // The required idle frame is packaged beside the manifest. Keep the
    // legacy SVG available as a resilient fallback if decoding or packaging
    // fails; Images.State is read during render to observe async completion.
    const characterAsset = Images.Load("character/sprites/idle/frame-000.webp");
    // One lazy handle per drawing. Never put session text into SVG markup.
    function sprite(svg) {
        let image;
        return () => {
            if (image) {
                const state = Images.State(image);
                if (state.status !== "failed") return state.status === "loaded" ? image : null;
            }
            image = Images.FromSvg(svg);
            return image && Images.State(image).status === "loaded" ? image : null;
        };
    }

    const mascot = sprite(MASCOT);
    const balloon = sprite(BALLOON);

    // Don't expose a restored conversation when the desktop starts. Clicking
    // the character can reveal that reply, or dismiss a new one while it streams.
    let preview = { mode: "new", since: Date.now() };
    let expiry = null;

    function expireAfterReading(reply) {
        // Redraws must not extend the timer. Wait until streaming has ended.
        const id = reply && reply.completed ? reply.id : null;
        if (expiry && expiry.id === id) return;
        if (expiry) task.cancel(expiry.handle);
        expiry = null;
        if (!id) return;
        const handle = task.delay(REPLY_SECONDS, () => {
            if (!expiry || expiry.handle !== handle) return;
            expiry = null;
            preview = { mode: "new", since: Date.now() };
            surface.Refresh();
        });
        expiry = { id, handle };
    }
    function latestReply() {
        const turns = Timeline.Turns();
        if (!Array.isArray(turns)) return null;
        const turn = turns[turns.length - 1];
        return turn && turn.role === "assistant" && typeof turn.text === "string" && turn.text.trim() !== "" ? turn : null;
    }

    function visible(turn) {
        if (!turn) return false;
        if (preview.mode === "show" && preview.id === turn.id) return true;
        return turn.timestamp >= preview.since;
    }

    function toggle() {
        if (Windows.IsOpen(WINDOW_ID)) {
            Windows.Close(WINDOW_ID);
            return;
        }
        Windows.Open(WINDOW_ID);
    }

    const surface = ctx.AddWindow({
        id: WINDOW_ID,
        title: "Cethiah Companion",
        width: 360,
        height: 176,
        resizable: false,
        alwaysOnTop: true,
        frameless: true,
        transparent: true,
        onClose: () => {
            expireAfterReading(null);
            preview = { mode: "new", since: Date.now() };
        },
        render: () => {
            const children = [];
            const assetState = Images.State(characterAsset);
            const character = assetState.status === "loaded" ? characterAsset : mascot();
            const characterState = characterController.snapshot();
            const activityLabel = {
                idle: "",
                listening: "I'm listening…",
                thinking: "Thinking…",
                working: "Working…",
                celebrating: "All done!",
                resting: "Taking a breather…",
            }[characterState.activity] || "";
            const moodLabel = {
                neutral: "",
                happy: "",
                curious: "Hmm?",
                annoyed: "Hmph!",
                shy: "…",
                sleepy: "Zzz…",
                affectionate: "♡",
                concerned: "Oh?",
            }[characterState.mood] || "";
            const statusLabel = activityLabel || moodLabel;
            const reply = latestReply();
            const shownReply = visible(reply);
            if (character) {
                const props = { w: 124, h: 136, pin: { right: 0, bottom: 0 } };
                if (reply) {
                    props.label = shownReply ? "Hide reply" : "Show latest reply";
                    props.onPress = () => {
                        preview = shownReply
                            ? { mode: "new", since: Date.now() }
                            : { mode: "show", id: reply.id, since: Date.now() };
                        surface.Refresh();
                    };
                }
                children.push(ui.frame(props, [ui.image({ image: character, label: "Cethiah", w: 124, h: 136 })]));
            }
            if (settings.Get().showStatus && statusLabel) {
                children.push(ui.frame(
                    { w: 124, h: 22, pin: { left: 0, bottom: 0 } },
                    [ui.text(statusLabel, { ...BODY, size: 10, color: "#241d42", weight: "bold" })],
                ));
            }
            const paper = shownReply && balloon();
            expireAfterReading(paper ? reply : null);
            if (paper) {
                const text = reply.text.trim();
                const end = text.codePointAt(MAX_TEXT - 1) > 0xffff ? MAX_TEXT - 1 : MAX_TEXT;
                const shown = text.length > MAX_TEXT ? `${text.slice(0, end)}…` : text;
                children.push(
                    ui.image({ image: paper, w: 252, h: 148, pin: { right: 108, bottom: 28 } }),
                    ui.col(
                        { key: `reply-${reply.id}`, pin: { right: 154, bottom: 59 }, w: 176, h: 90, scrollY: true, clip: true },
                        [ui.col({ w: "full", minH: 90, shrink: false, justify: "center" }, [ui.text(shown, BODY)])],
                    ),
                );
            }
            return ui.frame({ w: "full", h: "full", dir: "ltr" }, children);
        },
    });

    // Translate documented server events for the currently routed session.
    // Tool completion does not end assistant activity; execution-level events do.
    function routedSessionId() {
        const session = Sessions.Routed();
        return session && session.id;
    }

    Server.OnEvent("session.").Connect((event) => {
        const sessionId = routedSessionId();
        if (!sessionId || !event || !event.data || event.data.sessionID !== sessionId) return;
        if (characterController.applyServerEvent(event)) surface.Refresh();
    });

    Sessions.RoutedChanged.Connect(() => {
        characterController.reset();
        surface.Refresh();
    });

    ctx.AddCommand({
        id: "toggle-status",
        title: "Toggle Cethiah status captions",
        description: "Show or hide the companion's thinking and activity captions",
        keywords: "companion status captions settings",
        group: "Cethiah",
        section: "general",
        run: () => {
            const current = settings.Get();
            settings.Set({ ...current, showStatus: !current.showStatus });
            surface.Refresh();
            return null;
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
