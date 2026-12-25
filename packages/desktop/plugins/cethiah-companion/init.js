// Cethiah: a transparent floating companion for the routed OpenCode session.

const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");
const { createController, visualForState } = require("./character/controller.js");
const { createSpritePlayer } = require("./character/sprite-player.js");
const { fitWindowBounds } = require("./character/window-bounds.js");
const { companionWindowsToPin } = require("./character/hyprland-workspace.js");
const characterManifest = require("./character/manifest.json");

const WINDOW_ID = "companion";
const MAX_TEXT = 700;
const REPLY_SECONDS = 8;
const DEFAULT_BLINK_INTERVAL_SECONDS = 4.5;
const BREATHING_PERIOD_SECONDS = 5.2;
const BREATHING_TICK_SECONDS = 1 / 16;
const BREATHING_SCALE = 0.008;
const COMPACT_BOUNDS = Object.freeze({ width: 132, height: 142 });
const REPLY_BOUNDS = Object.freeze({ width: 306, height: 164 });
const RESIZE_RETRY_DELAYS = Object.freeze([0.12, 0.28, 0.55]);
const POSE_FALLBACKS = Object.freeze({
    concerned: "curious", affectionate: "happy", responding: "idle",
    listening: "curious", greeting: "happy", thinking: "curious", working: "curious", celebrating: "happy",
});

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
    lineHeight: 16,
    maxLines: 5,
    color: "#241d42",
    textAlign: "center",
    wrap: true,
    selectable: true,
});

module.exports = plugin.defineWindow((ctx) => {
    const Images = ctx.GetService("Images");
    const Timeline = ctx.GetService("Timeline");
    const Windows = ctx.GetService("Windows");
    const App = ctx.GetService("App");
    const Process = ctx.GetService("Process");
    const Server = ctx.GetService("Server");
    const Sessions = ctx.GetService("Sessions");
    const Store = ctx.GetService("Store");
    const Layout = ctx.GetService("Layout");
    const settings = Store.Value("companion.settings", { autonomousBehavior: true, reducedMotion: false });
    const notes = Store.Value("companion.notes", "");
    const notesEditor = ctx.CreateEditor(typeof notes.Get() === "string" ? notes.Get() : "");
    notesEditor.Changed.Connect((text) => notes.Set(text.slice(0, 100000)));
    function motionReduced() {
        return settings.Get().reducedMotion === true || App.ReducedMotion();
    }

    const storedSettings = settings.Get() || {};
    settings.Set({ ...storedSettings, autonomousBehavior: storedSettings.autonomousBehavior !== false, roaming: storedSettings.roaming !== false, reducedMotion: storedSettings.reducedMotion === true, blinkIntervalSeconds: Number.isFinite(storedSettings.blinkIntervalSeconds) ? Math.max(2.5, Math.min(8, storedSettings.blinkIntervalSeconds)) : DEFAULT_BLINK_INTERVAL_SECONDS, characterScale: Number.isFinite(storedSettings.characterScale) ? Math.max(0.75, Math.min(1.25, storedSettings.characterScale)) : 1, animationIntensity: Number.isFinite(storedSettings.animationIntensity) ? Math.max(0.5, Math.min(1.5, storedSettings.animationIntensity)) : 1 });
    let idleTask = null;
    let reactionTask = null;
    let reactionGeneration = 0;
    let blinkTask = null;
    let isBlinking = false;
    let blinkGeneration = 0;
    let idleGeneration = 0;
    let breathingTask = null;
    let breathingGeneration = 0;
    let breathingScale = 1;
    let roamTask = null;
    let roamGeneration = 0;
    let resizeRetry = null;
    let resizeGeneration = 0;
    let scaleResizeTask = null;
    let currentBounds = { x: -1, y: -1, ...COMPACT_BOUNDS };
    let resizeReopenBounds = null;
    let reactionPreviousMood = "neutral";
    let reactionMood = null;
    let terminalTask = null;
    let terminalGeneration = 0;
    let workspacePinGeneration = 0;

    function cancelWorkspacePin() {
        workspacePinGeneration += 1;
    }

    function pinToWorkspaces() {
        cancelWorkspacePin();
        if (App.Platform !== "linux") return;
        const generation = workspacePinGeneration;
        const delays = [0.2, 0.5, 1, 1.5];
        const attempt = (index) => task.delay(delays[index], async () => {
            if (generation !== workspacePinGeneration || !Windows.IsOpen(WINDOW_ID)) return;
            // Wayland clients cannot pin themselves. On Hyprland, ask the
            // compositor to pin this exact window, including after a resize
            // recreates it. Other compositors simply lack hyprctl.
            try {
                const clients = await Process.RunAsync({ program: "hyprctl", args: ["clients", "-j"], timeout: 2 });
                if (!clients.ok || generation !== workspacePinGeneration) return;
                const windows = companionWindowsToPin(JSON.parse(clients.stdout));
                const results = await Promise.all(windows.filter((window) => !window.pinned).map(async (window) => {
                    // Hyprland's Lua configuration requires a dispatcher
                    // expression. Classic configurations use the old form.
                    const target = "address:" + window.address;
                    const lua = await Process.RunAsync({
                        program: "hyprctl",
                        args: ["dispatch", 'hl.dsp.window.pin({ window = "' + target + '", action = "set" })'],
                        timeout: 2,
                    });
                    if (lua.ok && lua.stdout.trim() === "ok") return lua;
                    return Process.RunAsync({ program: "hyprctl", args: ["dispatch", "pin", target], timeout: 2 });
                }));
                if (generation !== workspacePinGeneration) return;
                if (windows.length && results.every((result) => result.ok && result.stdout.trim() === "ok")) return;
            } catch {
                // A compositor may not expose hyprctl or return client JSON.
            }
            if (generation === workspacePinGeneration && index + 1 < delays.length) attempt(index + 1);
        });
        attempt(0);
    }

    function cancelTerminal() {
        terminalGeneration += 1;
        if (terminalTask) task.cancel(terminalTask);
        terminalTask = null;
    }

    function settleTerminal() {
        cancelTerminal();
        const generation = terminalGeneration;
        const finish = () => {
            if (generation !== terminalGeneration) return;
            if (reactionTask) {
                terminalTask = task.delay(0.3, finish);
                return;
            }
            terminalTask = null;
            const current = characterController.snapshot();
            if (current.activity !== "celebrating" && !(current.activity === "idle" && current.mood === "concerned")) return;
            characterController.set({ mood: "neutral", activity: "idle" });
            syncCharacterPose();
            surface.Refresh();
            scheduleBlink(1.5);
            scheduleAutonomousIdle();
        };
        terminalTask = task.delay(2.5, finish);
    }

    function cancelBlink() {
        blinkGeneration += 1;
        if (blinkTask) task.cancel(blinkTask);
        blinkTask = null;
        isBlinking = false;
    }

    function cancelBreathing() {
        breathingGeneration += 1;
        if (breathingTask) task.cancel(breathingTask);
        breathingTask = null;
        breathingScale = 1;
    }

    function scheduleBreathing() {
        if (breathingTask) task.cancel(breathingTask);
        if (!Windows.IsOpen(WINDOW_ID) || motionReduced()) {
            breathingTask = null;
            breathingScale = 1;
            return;
        }
        const generation = ++breathingGeneration;
        const startedAt = Date.now();
        const tick = () => {
            if (generation !== breathingGeneration) return;
            if (!Windows.IsOpen(WINDOW_ID) || motionReduced()) {
                breathingTask = null;
                breathingScale = 1;
                return;
            }
            const period = BREATHING_PERIOD_SECONDS / (settings.Get().animationIntensity || 1);
            const phase = ((Date.now() - startedAt) / (period * 1000)) % 1;
            if (["listening", "thinking", "working", "responding", "celebrating", "greeting", "concerned"].includes(activePose)) {
                breathingScale = 1;
                breathingTask = task.delay(BREATHING_TICK_SECONDS, tick);
                return;
            }
            // Avoid redrawing the transparent window for imperceptible changes.
            const scale = 1 + Math.round(((1 - Math.cos(phase * Math.PI * 2)) / 2) * BREATHING_SCALE / 0.002) * 0.002;
            if (scale !== breathingScale) {
                breathingScale = scale;
                surface.Refresh();
            }
            breathingTask = task.delay(BREATHING_TICK_SECONDS, tick);
        };
        breathingTask = task.delay(BREATHING_TICK_SECONDS, tick);
    }

    function cancelAutonomousIdle() {
        idleGeneration += 1;
        if (idleTask) task.cancel(idleTask);
        idleTask = null;
    }

    function cancelRoaming() {
        roamGeneration += 1;
        if (roamTask) task.cancel(roamTask);
        roamTask = null;
    }

    function cancelResizeRetries() {
        resizeGeneration += 1;
        if (resizeRetry) task.cancel(resizeRetry);
        resizeRetry = null;
    }

    function cancelReaction() {
        reactionGeneration += 1;
        if (reactionTask) task.cancel(reactionTask);
        reactionTask = null;
    }

    function settleReaction() {
        if (!reactionTask) return;
        if (characterController.snapshot().mood === reactionMood) characterController.set({ mood: reactionPreviousMood });
        reactionMood = null;
        cancelReaction();
    }

    const characterController = createController();

    // Load the required idle state immediately. Other states are lazy-loaded
    // from the manifest when first selected, and each image handle is reused.
    const sequenceCache = Object.create(null);
    function loadSequence(name) {
        const spec = characterManifest.states && characterManifest.states[name];
        if (!spec) return null;
        if (!sequenceCache[name]) {
            const sheet = spec.sheet;
            const sheetImage = sheet && typeof sheet.image === "string" ? Images.Load("character/" + sheet.image) : null;
            const startFrame = Math.max(0, Math.floor(sheet && sheet.startFrame || 0));
            const frames = sheet && typeof sheet.image === "string" && sheet.columns > 0 && sheet.frameWidth > 0 && sheet.frameHeight > 0
                ? Array.from({ length: Math.max(0, Math.floor(sheet.count || 0)) }, (_, index) => ({
                    image: sheetImage,
                    x: ((index + startFrame) % sheet.columns) * sheet.frameWidth,
                    y: Math.floor((index + startFrame) / sheet.columns) * sheet.frameHeight,
                    width: sheet.frameWidth,
                    height: sheet.frameHeight,
                    sheetWidth: sheet.sheetWidth || sheet.columns * sheet.frameWidth,
                    sheetHeight: sheet.sheetHeight || Math.ceil(sheet.count / sheet.columns) * sheet.frameHeight,
                }))
                : Array.isArray(spec.frames) ? spec.frames.map((frame) => ({ image: Images.Load("character/" + frame) })) : [];
            if (frames.length === 0) return null;
            sequenceCache[name] = {
                frames,
                fps: spec.fps,
                loop: spec.loop !== false,
            };
        }
        return sequenceCache[name];
    }
    const idleSequence = loadSequence("idle");
    const idleAsset = idleSequence && idleSequence.frames[0] ? idleSequence.frames[0] : null;
    let activeCharacterFrame = idleAsset;
    let activePose = null;
    let pausedPose = null;
    let spritePlayer = null;
    const balloon = Images.FromSvg(BALLOON);

    function renderCharacterFrame(frame, width, height, opacity = 1, label) {
        if (frame.x === undefined) {
            return ui.image({ image: frame.image, label, w: width, h: height, pin: { left: 0, top: 0 }, opacity });
        }
        const scale = width / frame.width;
        return ui.frame(
            { w: width, h: height, pin: { left: 0, top: 0 }, clip: true, opacity },
            [ui.image({ image: frame.image, label, w: frame.sheetWidth * scale, h: frame.sheetHeight * scale, pin: { left: -frame.x * scale, top: -frame.y * scale } })],
        );
    }


    // Don't expose a restored conversation when the desktop starts. Clicking
    // the character can reveal that reply, or dismiss a new one while it streams.
    let preview = { mode: "new", since: Date.now() };
    let expiry = null;
    let renderedReplyVisible = false;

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
            syncWindowBounds();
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

    function windowSize() {
        const reply = latestReply();
        const scale = settings.Get().characterScale || 1;
        if (reply && visible(reply)) {
            return {
                width: REPLY_BOUNDS.width + Math.ceil(128 * scale) - 128,
                height: Math.max(144, Math.ceil(140 * scale) + 24),
            };
        }
        return {
            width: Math.ceil(124 * scale) + 8,
            height: Math.ceil(140 * scale) + 2,
        };
    }

    function destination(width, height, random = false) {
        return fitWindowBounds(currentBounds, width, height, Windows.Displays(), random);
    }

    function syncWindowBounds(random = false, force = false) {
        if (!Windows.IsOpen(WINDOW_ID)) return;
        const size = windowSize();
        const sizeChanged = size.width !== currentBounds.width || size.height !== currentBounds.height;
        if (!random && !force && !sizeChanged) return;
        const nextBounds = destination(size.width, size.height, random);
        currentBounds = nextBounds;
        // Linux compositors can ignore resize requests even when the window
        // stays at the same position. Reopen at the desired content size.
        if (App.Platform === "linux" && sizeChanged) {
            cancelResizeRetries();
            resizeReopenBounds = nextBounds;
            Windows.Close(WINDOW_ID);
            return;
        }
        Windows.SetBounds(WINDOW_ID, currentBounds.x, currentBounds.y, currentBounds.width, currentBounds.height);
        cancelResizeRetries();
        if (!sizeChanged && !force) return;
        const target = { ...currentBounds };
        const generation = resizeGeneration;
        const retry = (index) => {
            if (generation !== resizeGeneration || !Windows.IsOpen(WINDOW_ID)) return;
            const latest = windowSize();
            if (latest.width !== target.width || latest.height !== target.height) return;
            Windows.SetBounds(WINDOW_ID, target.x, target.y, target.width, target.height);
            if (index + 1 >= RESIZE_RETRY_DELAYS.length) return;
            resizeRetry = task.delay(RESIZE_RETRY_DELAYS[index + 1], () => retry(index + 1));
        };
        resizeRetry = task.delay(RESIZE_RETRY_DELAYS[0], () => retry(0));
    }

    function scheduleRoaming() {
        cancelRoaming();
        if (motionReduced() || !settings.Get().roaming || !Windows.IsOpen(WINDOW_ID)) return;
        const generation = roamGeneration;
        roamTask = task.delay(55 + Math.random() * 35, () => {
            if (generation !== roamGeneration || motionReduced() || !settings.Get().roaming || !Windows.IsOpen(WINDOW_ID)) return;
            roamTask = null;
            const activity = characterController.snapshot().activity;
            if (activity === "idle" || activity === "resting") syncWindowBounds(true);
            scheduleRoaming();
        });
    }

    function toggle() {
        if (Windows.IsOpen(WINDOW_ID)) {
            Windows.Close(WINDOW_ID);
            return;
        }
        const size = windowSize();
        currentBounds = destination(size.width, size.height);
        Windows.Open(WINDOW_ID, currentBounds);
        pinToWorkspaces();
        if (pausedPose !== null && pausedPose === activePose && pausedPose === resolveCharacterPose()) {
            spritePlayer.resume();
        } else {
            syncCharacterPose(true);
        }
        pausedPose = null;
        scheduleBlink(1.2);
        scheduleBreathing();
        scheduleRoaming();
        // Re-arm autonomous idle when the companion becomes visible again.
        scheduleAutonomousIdle();
    }

    const surface = ctx.AddWindow({
        id: WINDOW_ID,
        title: "Cethiah Companion",
        width: COMPACT_BOUNDS.width,
        height: COMPACT_BOUNDS.height,
        resizable: false,
        alwaysOnTop: true,
        frameless: true,
        transparent: true,
        onClose: () => {
            cancelWorkspacePin();
            if (resizeReopenBounds) {
                const bounds = destination(windowSize().width, windowSize().height);
                resizeReopenBounds = null;
                currentBounds = bounds;
                task.delay(0.12, () => {
                    if (Windows.IsOpen(WINDOW_ID)) return;
                    Windows.Open(WINDOW_ID, { ...bounds, title: "Cethiah Companion", alwaysOnTop: true });
                    pinToWorkspaces();
                    task.delay(0.18, () => {
                        if (!Windows.IsOpen(WINDOW_ID)) return;
                        syncWindowBounds(false, true);
                        syncCharacterPose(true);
                        scheduleBlink(1.2);
                        scheduleBreathing();
                        scheduleRoaming();
                        scheduleAutonomousIdle();
                        surface.Refresh();
                    });
                });
                return;
            }
            cancelResizeRetries();
            if (scaleResizeTask) task.cancel(scaleResizeTask);
            scaleResizeTask = null;
            cancelBreathing();
            cancelAutonomousIdle();
            cancelRoaming();
            settleReaction();
            cancelBlink();
            blinkTask = null;
            isBlinking = false;
            pausedPose = activePose;
            if (spritePlayer) spritePlayer.pause();
            expireAfterReading(null);
            preview = { mode: "new", since: Date.now() };
        },
        render: () => {
            const children = [];
            const selectedAsset = activeCharacterFrame || idleAsset;
            const selectedState = selectedAsset ? Images.State(selectedAsset.image) : null;
            const idleState = idleAsset
                ? (selectedAsset === idleAsset ? selectedState : Images.State(idleAsset.image))
                : null;
            const character = selectedState && selectedState.status === "loaded"
                ? selectedAsset
                : idleState && idleState.status === "loaded" ? idleAsset : null;
            const reply = latestReply();
            const shownReply = visible(reply);
            if (shownReply !== renderedReplyVisible) {
                renderedReplyVisible = shownReply;
                syncWindowBounds(false, true);
            }
            if (character) {
                const characterScale = settings.Get().characterScale || 1;
                const props = { w: (shownReply ? 128 : 124) * characterScale, h: 140 * characterScale, scale: breathingScale, origin: { x: 0.5, y: 1 }, pin: { right: 0, bottom: 0 } };
                props.label = reply ? (shownReply ? "Hide reply" : "Show latest reply") : "Interact with Cethiah";
                props.onPress = () => {
                    if (reply) {
                        preview = shownReply
                            ? { mode: "new", since: Date.now() }
                            : { mode: "show", id: reply.id, since: Date.now() };
                        syncWindowBounds();
                    }
                    cancelBlink();
                    blinkTask = null;
                    isBlinking = false;
                    if (!reactionTask) reactionPreviousMood = characterController.snapshot().mood;
                    characterController.interact();
                    reactionMood = characterController.snapshot().mood;
                    syncCharacterPose();
                    cancelReaction();
                    const generation = reactionGeneration;
                    const reactionState = characterController.snapshot();
                    reactionTask = task.delay(1.8, () => {
                        if (generation !== reactionGeneration) return;
                        reactionTask = null;
                        const current = characterController.snapshot();
                        if (current.revision !== reactionState.revision || current.mood !== reactionState.mood) return;
                        characterController.set({ mood: reactionPreviousMood });
                        reactionMood = null;
                        syncCharacterPose();
                        surface.Refresh();
                        scheduleBlink(1.5);
                        scheduleAutonomousIdle();
                    });
                    surface.Refresh();
                };
                const visual = visualForState(characterController.snapshot());
                const noMotion = motionReduced();
                props.key = `cethiah-${visual.pose}`;
                props.enter = noMotion ? "none" : visual.enter;
                props.exit = noMotion ? "none" : visual.exit;
                children.push(ui.frame(props, [renderCharacterFrame(character, props.w, props.h, 1, "Cethiah")]));
            }
            const paper = shownReply && balloon && Images.State(balloon).status === "loaded" ? balloon : null;
            expireAfterReading(paper ? reply : null);
            if (paper) {
                const text = reply.text.trim().replace(/^§\d{1,6}§(?:\s+|$)/, "");
                const end = text.codePointAt(MAX_TEXT - 1) > 0xffff ? MAX_TEXT - 1 : MAX_TEXT;
                const shown = text.length > MAX_TEXT ? `${text.slice(0, end)}…` : text;
                const bubbleTop = Math.max(0, Math.floor((windowSize().height - REPLY_BOUNDS.height) / 2));
                children.push(
                    ui.image({ key: `bubble-${reply.id}`, image: paper, w: 224, h: 132, pin: { left: 0, top: bubbleTop }, enter: motionReduced() ? "none" : "slide-up spring:0.22:0.12", exit: motionReduced() ? "none" : "slide-down spring:0.16:0.08" }),
                    ui.col(
                        { key: `reply-${reply.id}`, pin: { left: 20, top: bubbleTop + 20 }, w: 166, h: 92, justify: "center", clip: true },
                        [ui.text(shown, BODY)],
                    ),
                );
            }
            return ui.frame({ w: "full", h: "full", dir: "ltr" }, children);
        },
    });

    spritePlayer = createSpritePlayer({
        schedule: (seconds, callback) => task.delay(seconds, callback),
        cancel: (handle) => task.cancel(handle),
        onFrame: (frame) => {
            activeCharacterFrame = frame || idleAsset;
            if (Windows.IsOpen(WINDOW_ID)) surface.Refresh();
        },
    });

    Timeline.Changed.Connect(() => {
        syncWindowBounds();
        if (Windows.IsOpen(WINDOW_ID)) surface.Refresh();
    });

    function resolveCharacterPose() {
        if (isBlinking) return "blink";
        return visualForState(characterController.snapshot()).pose;
    }

    function syncCharacterPose(force = false) {
        const pose = resolveCharacterPose();
        if (!force && pose === activePose) return;
        activePose = pose;
        const sequence = loadSequence(pose) || loadSequence(POSE_FALLBACKS[pose]) || idleSequence;
        if (!sequence || sequence.frames.length === 0) {
            spritePlayer.stop();
            activeCharacterFrame = idleAsset;
            return;
        }
        const reducedMotion = motionReduced();
        const visibleFrames = Windows.IsOpen(WINDOW_ID) && !reducedMotion ? sequence.frames : sequence.frames.slice(0, 1);
        spritePlayer.play({
            frames: visibleFrames,
            fps: sequence.fps * (settings.Get().animationIntensity || 1),
            loop: Windows.IsOpen(WINDOW_ID) && !reducedMotion && sequence.loop,
        });
    }

    syncCharacterPose(true);

    function getBlinkIntervalSeconds() {
        const value = settings.Get().blinkIntervalSeconds;
        return Number.isFinite(value) ? Math.max(2.5, Math.min(8, value)) : DEFAULT_BLINK_INTERVAL_SECONDS;
    }

    function scheduleBlinkEnd() {
        if (blinkTask) task.cancel(blinkTask);
        const generation = blinkGeneration;
        const blinkSequence = loadSequence("blink");
        const blinkFps = blinkSequence && blinkSequence.fps > 0
            ? blinkSequence.fps * (settings.Get().animationIntensity || 1)
            : 0;
        const blinkDuration = blinkFps > 0
            ? blinkSequence.frames.length / blinkFps
            : 0.16;
        blinkTask = task.delay(blinkDuration, () => {
            if (generation !== blinkGeneration) return;
            blinkTask = null;
            isBlinking = false;
            syncCharacterPose();
            surface.Refresh();
            scheduleBlink(getBlinkIntervalSeconds());
        });
    }

    function scheduleBlink(delaySeconds = getBlinkIntervalSeconds()) {
        cancelBlink();
        if (!Windows.IsOpen(WINDOW_ID) || motionReduced()) return;
        const generation = blinkGeneration;
        blinkTask = task.delay(delaySeconds, () => {
            if (generation !== blinkGeneration) return;
            blinkTask = null;
            if (!Windows.IsOpen(WINDOW_ID) || motionReduced()) return;
            const current = characterController.snapshot();
            // Active work suspends blinking; every idle or resting pose can blink.
            if (current.activity !== "idle" && current.activity !== "resting") return;
            isBlinking = true;
            syncCharacterPose();
            surface.Refresh();
            scheduleBlinkEnd();
        });
    }

    function scheduleAutonomousIdle() {
        cancelAutonomousIdle();
        if (!settings.Get().autonomousBehavior || motionReduced() || !Windows.IsOpen(WINDOW_ID)) return;
        const generation = idleGeneration;
        const idleRevision = characterController.snapshot().revision;
        if (characterController.snapshot().activity !== "idle") return;
        idleTask = task.delay(90, () => {
            if (generation !== idleGeneration) return;
            idleTask = null;
            const current = characterController.snapshot();
            if (motionReduced() ||
                !settings.Get().autonomousBehavior ||
                !Windows.IsOpen(WINDOW_ID) ||
                current.revision !== idleRevision ||
                current.activity !== "idle") return;
            characterController.set({ mood: "sleepy", activity: "resting" });
            syncCharacterPose();
            surface.Refresh();
        });
    }

    // Translate documented server events for the currently routed session.
    // Tool completion does not end assistant activity; execution-level events do.
    Server.OnEvent("session.").Connect((event) => {
        const session = Sessions.Routed();
        if (!session || !event || !event.data || event.data.sessionID !== session.id || event.serverId !== session.serverId) return;
        const changed = characterController.applyServerEvent(event);
        if (changed) cancelTerminal();
        if (event.type === "session.execution.succeeded" || event.type === "session.execution.failed") settleTerminal();
        if (!changed && event.type !== "session.idle") return;
        cancelAutonomousIdle();
        if (changed) {
            cancelReaction();
            reactionMood = null;
        }
        cancelBlink();
        blinkTask = null;
        isBlinking = false;
        syncCharacterPose();
        if (event.type === "session.idle") {
            scheduleAutonomousIdle();
            scheduleRoaming();
        }
        const current = characterController.snapshot();
        if (current.activity === "idle" || current.activity === "resting") scheduleBlink(getBlinkIntervalSeconds());
        if (changed) surface.Refresh();
    });

    Sessions.RoutedChanged.Connect(() => {
        cancelTerminal();
        cancelAutonomousIdle();
        settleReaction();
        cancelBlink();
        blinkTask = null;
        isBlinking = false;
        characterController.reset();
        syncCharacterPose();
        if (Windows.IsOpen(WINDOW_ID)) {
            scheduleBlink(1.5);
            scheduleAutonomousIdle();
        }
        surface.Refresh();
    });

    function applyMotionPreference() {
        if (motionReduced()) {
            cancelBlink();
            cancelBreathing();
            cancelAutonomousIdle();
            cancelRoaming();
            isBlinking = false;
        }
        syncCharacterPose(true);
        if (!motionReduced()) {
            scheduleBlink(1.5);
            scheduleBreathing();
            scheduleAutonomousIdle();
            scheduleRoaming();
        }
        surface.Refresh();
    }

    App.ReducedMotionChanged.Connect(applyMotionPreference);

    ctx.AddSetting({
        id: "reduced-motion",
        title: "Reduce motion",
        description: "System and app reduced-motion preferences are always respected.",
        render: (view) => ui.settingsRow(
            { id: "reduced-motion", title: "Reduce motion", description: "Stop animation and roaming. System and app preferences also apply." },
            ui.switch({
                key: "cethiah-reduced-motion",
                label: "Reduce motion",
                checked: motionReduced(),
                onChange: view.Handler((event) => {
                    const current = settings.Get();
                    const enabled = event.checked === true;
                    settings.Set({ ...current, reducedMotion: enabled });
                    applyMotionPreference();
                }),
            }),
        ),
    });

    ctx.AddSetting({
        id: "character-scale",
        title: "Character size",
        description: "Adjust Cethiah's on-screen size and fit the companion window to her.",
        render: (view) => ui.settingsRow(
            { id: "character-scale", title: "Character size", description: "Scale the character from 75% to 125%." },
            ui.slider({
                value: settings.Get().characterScale || 1,
                min: 0.75,
                max: 1.25,
                step: 0.05,
                showValue: true,
                onChange: view.Handler((event) => {
                    if (!event || !Number.isFinite(event.numberValue)) return;
                    const characterScale = Math.round(Math.max(0.75, Math.min(1.25, event.numberValue)) * 20) / 20;
                    settings.Set({ ...settings.Get(), characterScale });
                    // Apply the final slider value once, avoiding repeated window
                    // recreation while dragging on Linux compositors.
                    if (scaleResizeTask) task.cancel(scaleResizeTask);
                    scaleResizeTask = task.delay(0.3, () => {
                        scaleResizeTask = null;
                        syncWindowBounds();
                        surface.Refresh();
                    });
                    surface.Refresh();
                }),
            }),
        ),
    });

    ctx.AddSetting({
        id: "animation-intensity",
        title: "Animation intensity",
        description: "Adjust the speed of timed expressions and future sprite animations.",
        render: (view) => ui.settingsRow(
            { id: "animation-intensity", title: "Animation intensity", description: "Adjust animation speed from subtle to lively." },
            ui.slider({
                value: settings.Get().animationIntensity || 1,
                min: 0.5,
                max: 1.5,
                step: 0.1,
                showValue: true,
                onChange: view.Handler((event) => {
                    if (!event || !Number.isFinite(event.numberValue)) return;
                    const animationIntensity = Math.round(Math.max(0.5, Math.min(1.5, event.numberValue)) * 10) / 10;
                    settings.Set({ ...settings.Get(), animationIntensity });
                    if (isBlinking) {
                        blinkGeneration += 1;
                        scheduleBlinkEnd();
                    }
                    syncCharacterPose(true);
                    surface.Refresh();
                }),
            }),
        ),
    });

    ctx.AddSetting({
        id: "blink-interval",
        title: "Blink frequency",
        description: "Adjust how often Cethiah blinks while idle.",
        render: (view) => ui.settingsRow(
            { id: "blink-interval", title: "Blink frequency", description: "Set the idle blink interval from 2.5 to 8 seconds." },
            ui.slider({
                value: getBlinkIntervalSeconds(),
                min: 2.5,
                max: 8,
                step: 0.5,
                showValue: true,
                onChange: view.Handler((event) => {
                    if (!event || !Number.isFinite(event.numberValue)) return;
                    const blinkIntervalSeconds = Math.round(Math.max(2.5, Math.min(8, event.numberValue)) * 2) / 2;
                    settings.Set({ ...settings.Get(), blinkIntervalSeconds });
                    if (Windows.IsOpen(WINDOW_ID)) scheduleBlink(1);
                    surface.Refresh();
                }),
            }),
        ),
    });

    ctx.AddSetting({
        id: "roaming",
        title: "Roaming",
        description: "Allow Cethiah to move to another position while idle.",
        render: (view) => ui.settingsRow(
            { id: "roaming", title: "Roaming", description: "Move around the display while idle. Turn off to keep the companion in place." },
            ui.switch({
                key: "cethiah-roaming",
                label: "Roaming",
                checked: !!settings.Get().roaming,
                onChange: view.Handler((event) => {
                    const enabled = event.checked === true;
                    settings.Set({ ...settings.Get(), roaming: enabled });
                    if (enabled) scheduleRoaming();
                    else cancelRoaming();
                    surface.Refresh();
                }),
            }),
        ),
    });

    ctx.AddSetting({
        id: "autonomous-behavior",
        title: "Autonomous idle behavior",
        description: "Let Cethiah become sleepy after 90 seconds of session inactivity.",
        render: (view) => ui.settingsRow(
            { id: "autonomous-behavior", title: "Autonomous idle behavior", description: "Allow a sleepy resting pose after 90 seconds without session activity." },
            ui.switch({
                key: "cethiah-autonomous-behavior",
                label: "Autonomous idle behavior",
                checked: !!settings.Get().autonomousBehavior,
                onChange: view.Handler((event) => {
                    const current = settings.Get();
                    const enabled = event.checked === true;
                    settings.Set({ ...current, autonomousBehavior: enabled });
                    if (enabled) scheduleAutonomousIdle();
                    else {
                        cancelAutonomousIdle();
                    }
                    surface.Refresh();
                }),
            }),
        ),
    });

    ctx.AddCommand({
        id: "toggle-autonomous",
        title: "Toggle Cethiah idle behavior",
        description: "Allow Cethiah to enter a sleepy resting pose after 90 seconds of session inactivity",
        keywords: "companion autonomous idle sleepy",
        group: "Cethiah",
        section: "general",
        run: () => {
            const enabled = !settings.Get().autonomousBehavior;
            settings.Set({ ...settings.Get(), autonomousBehavior: enabled });
            if (enabled) scheduleAutonomousIdle();
            else {
                cancelAutonomousIdle();
            }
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

    ctx.AddSettingsPage({
        id: "cethiah-notes",
        icon: "outline-text",
        title: "Cethiah Notes",
        description: "Write and save notes on this device.",
        entries: [{ id: "cethiah-notes", title: "Cethiah Notes", keywords: "companion notes save memo" }],
        render: (view) => view.Memo("cethiah-notes", `${notes.Version()}|${notesEditor.Version()}`, () =>
            ui.col({ key: "cethiah-notes-page", w: "full", gap: 12 }, [
                ui.text("Notes are saved locally as you type.", { size: 13, color: "text-muted", wrap: true }),
                ui.field({
                    key: "cethiah-notes-editor",
                    editor: notesEditor,
                    label: "Notes",
                    placeholder: "Write a note…",
                    multiline: true,
                    minH: 280,
                    w: "full",
                    keys: ["Mod+S"],
                    onSubmit: view.Handler(() => notes.Set(notesEditor.Text().slice(0, 100000))),
                }),
                ui.row({ gap: 8 }, [
                    ui.button({
                        key: "cethiah-notes-save",
                        text: "Save notes",
                        variant: "primary",
                        onPress: view.Handler(() => notes.Set(notesEditor.Text().slice(0, 100000))),
                    }),
                ]),
            ])
        ),
    });

    ctx.AddCommand({
        id: "notes",
        title: "Cethiah Notes",
        description: "Open your saved Cethiah notes",
        keywords: "companion notes memo",
        group: "Cethiah",
        section: "general",
        run: () => {
            Layout.OpenSettings("cethiah-notes");
            return null;
        },
    });
});
