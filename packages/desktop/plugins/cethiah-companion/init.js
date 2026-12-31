// Cethiah: a transparent floating companion for the routed Cethiah session.

const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");
const { createController, visualForState } = require("./character/controller.js");
const { createSpritePlayer } = require("./character/sprite-player.js");
const { fitWindowBounds } = require("./character/window-bounds.js");
const { companionWindowsToPin } = require("./character/hyprland-workspace.js");
const characterManifest = require("./character/manifest.json");

const WINDOW_ID = "companion";
const SAMPLE = Object.freeze({
    id: "local-companion-preview",
    text: "This is how replies appear. Click the character to hide this preview.",
    completed: true,
});
const REPLY_SECONDS = 8;
const DEFAULT_BLINK_INTERVAL_SECONDS = 4.5;
const COMPACT_BOUNDS = Object.freeze({ width: 132, height: 142 });
const REPLY_BOUNDS = Object.freeze({ width: 306, height: 164 });
const RESIZE_RETRY_DELAYS = Object.freeze([0.12, 0.28, 0.55]);
const POSE_FALLBACKS = Object.freeze({
    concerned: "curious", affectionate: "happy", responding: "idle", resting: "idle",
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
    const settings = Store.Value("companion.settings", { autonomousBehavior: true, reducedMotion: false });
    function motionReduced() {
        return settings.Get().reducedMotion === true || App.ReducedMotion();
    }

    const storedSettings = settings.Get() || {};
    settings.Set({ ...storedSettings, autonomousBehavior: storedSettings.autonomousBehavior !== false, reducedMotion: storedSettings.reducedMotion === true, blinkIntervalSeconds: Number.isFinite(storedSettings.blinkIntervalSeconds) ? Math.max(2.5, Math.min(8, storedSettings.blinkIntervalSeconds)) : DEFAULT_BLINK_INTERVAL_SECONDS, characterScale: Number.isFinite(storedSettings.characterScale) ? Math.max(0.75, Math.min(1.25, storedSettings.characterScale)) : 1, animationIntensity: Number.isFinite(storedSettings.animationIntensity) ? Math.max(0.5, Math.min(1.5, storedSettings.animationIntensity)) : 1 });
    let idleTask = null;
    let reactionTask = null;
    let reactionGeneration = 0;
    let blinkTask = null;
    let isBlinking = false;
    let blinkGeneration = 0;
    let idleGeneration = 0;
    let resizeRetry = null;
    let resizeGeneration = 0;
    let scaleResizeTask = null;
    let currentBounds = { x: -1, y: -1, ...COMPACT_BOUNDS };
    let monitorName = null;
    let displayTask = null;
    let displayLayout = "";
    let hyprMonitor = null;
    let desktopPid = null;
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
        // Hyprland centers a resized surface on its old bounds. Correct the
        // anchor immediately, then check again after the new frame maps.
        const delays = [0, 0.12, 0.5, 1, 1.5];
        const attempt = (index) => task.delay(delays[index], async () => {
            if (generation !== workspacePinGeneration || !Windows.IsOpen(WINDOW_ID)) return;
            // Wayland clients cannot pin themselves. On Hyprland, ask the
            // compositor to pin this exact window, after it opens or resizes. Other compositors simply lack hyprctl.
            try {
                const clients = await Process.RunAsync({ program: "hyprctl", args: ["clients", "-j"], timeout: 2 });
                if (!clients.ok || generation !== workspacePinGeneration) return;
                // The app launches cat directly. Its parent identifies this desktop
                // even while a second instance's companion is the only mapped one.
                if (desktopPid === null) {
                    const status = await Process.RunAsync({ program: "/usr/bin/cat", args: ["/proc/self/status"], timeout: 2 });
                    if (!status.ok || generation !== workspacePinGeneration) return;
                    const parent = Number(/^PPid:\s+(\d+)$/m.exec(status.stdout)?.[1]);
                    if (!(parent > 1)) return;
                    desktopPid = parent;
                }
                const list = JSON.parse(clients.stdout);
                const windows = companionWindowsToPin(list.filter(client => client?.pid === desktopPid));
                if (windows.length > 1) return;
                if (windows.length === 1) {
                    const window = windows[0];
                    const client = list.find(item => item.address === window.address);
                    const target = "address:" + window.address;
                    const dispatch = async (action, options, legacy, value) => {
                        if (generation !== workspacePinGeneration) return false;
                        const lua = await Process.RunAsync({
                            program: "hyprctl",
                            args: ["dispatch", 'hl.dsp.window.' + action + '({ window = "' + target + '", ' + options + ' })'],
                            timeout: 2,
                        });
                        if (lua.ok && lua.stdout.trim() === "ok") return true;
                        if (generation !== workspacePinGeneration) return false;
                        const classic = await Process.RunAsync({
                            program: "hyprctl", args: ["dispatch", legacy, value + target], timeout: 2,
                        });
                        return classic.ok && classic.stdout.trim() === "ok";
                    };
                    // A resizable Wayland surface can initially be tiled. Float before
                    // resizing so the compositor never resizes adjacent tiled windows.
                    if (client.floating === false) {
                        await dispatch("float", 'action = "enable"', "setfloating", "");
                    } else {
                        const monitors = await Process.RunAsync({ program: "hyprctl", args: ["monitors", "-j"], timeout: 2 });
                        if (generation !== workspacePinGeneration) return;
                        const screens = monitors.ok ? JSON.parse(monitors.stdout) : [];
                        const screen = screens.find(d => d.name === hyprMonitor)
                            || screens.find(d => d.id === client.monitor) || screens[0];
                        let bounds = currentBounds;
                        if (screen && screen.scale > 0) {
                            hyprMonitor = screen.name;
                            const [left, top, right, bottom] = screen.reserved || [0, 0, 0, 0];
                            const rotated = screen.transform % 2 === 1;
                            const workWidth = Math.floor((rotated ? screen.height : screen.width) / screen.scale) - left - right;
                            const workHeight = Math.floor((rotated ? screen.width : screen.height) / screen.scale) - top - bottom;
                            bounds = fitWindowBounds({ ...bounds, x: -1, y: -1 }, bounds.width, bounds.height, [{
                                workX: screen.x + left, workY: screen.y + top, workWidth, workHeight,
                            }]);
                        }
                        const changes = [
                            ["resize", client.size, bounds.width, bounds.height],
                            ["move", client.at, bounds.x, bounds.y],
                        ].filter(([, actual, x, y]) => !actual || actual[0] !== x || actual[1] !== y);
                        if (changes.some(([, , x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) return;
                        // Send both changes in one compositor request, so a growing
                        // balloon never has to wait at the old right-hand edge.
                        if (changes.length === 2 && index === 0 && window.pinned) {
                            const batch = changes.map(([action, , x, y]) =>
                                'dispatch hl.dsp.window.' + action + '({ window = "' + target +
                                '", x = ' + Math.round(x) + ', y = ' + Math.round(y) + ', relative = false })'
                            ).join("; ");
                            await Process.RunAsync({ program: "hyprctl", args: ["--batch", batch], timeout: 2 });
                            if (generation === workspacePinGeneration) attempt(1);
                            return;
                        }
                        let placed = true;
                        for (const [action, , x, y] of changes) {
                            const coords = Math.round(x) + " " + Math.round(y);
                            const ok = await dispatch(action, "x = " + Math.round(x) + ", y = " + Math.round(y) +
                                ", relative = false", action + "windowpixel", "exact " + coords + ",");
                            placed = placed && ok;
                        }
                        const pinned = window.pinned || await dispatch("pin", 'action = "enable"', "pin", "");
                        if (placed && pinned && index > 0) return;
                    }
                }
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
            if (!characterController.finishTerminal() || !Windows.IsOpen(WINDOW_ID)) return;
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

    function cancelAutonomousIdle() {
        idleGeneration += 1;
        if (idleTask) task.cancel(idleTask);
        idleTask = null;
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
        reactionMood = null;
        cancelReaction();
    }

    const characterController = createController();
    const reactionController = createController();

    function wakeRestingCharacter() {
        if (characterController.snapshot().activity !== "resting") return false;
        return characterController.set({ activity: "idle", mood: "neutral" });
    }

    const performance = ctx.GetService("Contracts").Use("cethiah-performance");
    let saver = performance.State() === "active" && performance.Get().mode === "saver";
    const alternate = new Set();
    // Reacquire handles from the native cache. The host can evict older poses.
    function loadSequence(name, still) {
        const spec = characterManifest.states[name];
        if (!spec?.frames?.length) return null;
        const paths = still ? spec.frames.slice(0, 1)
            : saver ? spec.frames.filter((_, index) => index % 5 === 0) : spec.frames;
        return {
            frames: paths.map(path => ({ image: Images.Load("character/" + path) })),
            duration: spec.frames.length / spec.fps,
            loop: spec.loop !== false,
        };
    }
    let idleAsset = loadSequence("idle", true).frames[0];
    let activeCharacterFrame = idleAsset;
    let lastReadyCharacterFrame = null;
    let activePose = null;
    let spritePlayer = null;
    let sequenceTask = null;
    let sequenceGeneration = 0;
    const balloon = Images.FromSvg(BALLOON);

    function renderCharacterFrame(frame, width, height) {
        return ui.image({ image: frame.image, label: "Cethiah", w: width, h: height, pin: { left: 0, top: 0 } });
    }

    // Don't expose a restored conversation when the desktop starts. Clicking
    // the character can reveal that reply, or dismiss a new one while it streams.
    let preview = { mode: "new", since: Date.now() };
    // The native timeline version tracks transcript edits, busy state and
    // reverts. Avoid reconstructing a long assistant turn on every sprite tick.
    let cachedReply;
    let expiry = null;
    let previewTask = null;

    function cancelPreview() {
        if (preview.mode !== "sample") return false;
        if (previewTask) task.cancel(previewTask);
        previewTask = null;
        preview = { mode: "new", since: preview.since };
        expireAfterReading(null);
        return true;
    }

    function showPreview(poses) {
        wakeRestingCharacter();
        cancelPreview();
        expireAfterReading(null);
        settleReaction();
        cancelBlink();
        cancelAutonomousIdle();
        const sample = { mode: "sample", since: Date.now(), pose: poses[0] };
        preview = sample;
        function advance(index) {
            if (preview !== sample) return;
            previewTask = null;
            sample.pose = poses[index];
            if (!Windows.IsOpen(WINDOW_ID)) {
                if (index !== 0) return;
                toggle();
            } else {
                syncWindowBounds();
                syncCharacterPose(true);
            }
            surface.Refresh();
            if (index + 1 < poses.length) {
                previewTask = task.delay(1.6, () => advance(index + 1));
            }
        }
        advance(0);
    }

    let renderedReplyVisible = false;
    let routeGeneration = 0;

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
            const sample = preview.mode === "sample";
            preview = { mode: "hide", id, since: Date.now() };
            if (sample) {
                syncCharacterPose();
                scheduleBlink();
                scheduleAutonomousIdle();
            }
            syncWindowBounds();
            surface.Refresh();
        });
        expiry = { id, handle };
    }
    function latestReply() {
        if (preview.mode === "sample") return preview.pose === "responding" ? SAMPLE : null;
        if (cachedReply !== undefined) return cachedReply;
        const turns = Timeline.Turns();
        if (!Array.isArray(turns)) return null;
        const turn = turns[turns.length - 1];
        cachedReply = null;
        if (turn?.role === "assistant" && typeof turn.text === "string") {
            const text = turn.text.trim().replace(/^§\d{1,6}§(?:\s+|$)/, "").replace(/\s+/g, " ");
            if (text) {
                cachedReply = { ...turn, text };
                // A fast provider can start the reply before the desktop routes a
                // newly created session. Remember a live reply through completion
                // without reviving a dismissed turn or replaying old chat history.
                if (preview.id !== turn.id && !turn.completed && Sessions.Routed()?.busy) {
                    preview = { mode: "show", id: turn.id, since: preview.since };
                }
            }
        }
        return cachedReply;
    }

    function visible(turn) {
        if (!turn) return false;
        if (turn === SAMPLE) return true;
        // A remote server's clock may be ahead of the desktop. A dismissal
        // applies to the entire turn, including text that is still streaming.
        if (preview.id === turn.id) return preview.mode === "show";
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

    function destination(width, height) {
        const displays = Windows.Displays().filter(d => d.workWidth > 0 && d.workHeight > 0);
        displayLayout = JSON.stringify(displays);
        const screen = displays.find(d => monitorName && d.name === monitorName)
            || displays.find(d => d.primary) || displays[0];
        if (screen) monitorName = screen.name;
        return fitWindowBounds(currentBounds, width, height, screen ? [screen] : []);
    }

    function watchDisplay() {
        displayTask = task.delay(10, () => {
            if (!Windows.IsOpen(WINDOW_ID)) return;
            syncWindowBounds(true);
            watchDisplay();
        });
    }

    function syncWindowBounds(checkDisplay = false) {
        if (!Windows.IsOpen(WINDOW_ID)) return;
        const size = windowSize();
        if (!checkDisplay && size.width === currentBounds.width && size.height === currentBounds.height) return;
        const previousLayout = displayLayout;
        const next = destination(size.width, size.height);
        if (previousLayout === displayLayout && next.x === currentBounds.x && next.y === currentBounds.y &&
            next.width === currentBounds.width && next.height === currentBounds.height) return;
        currentBounds = next;
        pinToWorkspaces();
        // Let a known Hyprland compositor place the surface first. Native
        // clients otherwise grow around the old center, briefly clipping text.
        if (!hyprMonitor) Windows.SetBounds(WINDOW_ID, currentBounds.x, currentBounds.y, currentBounds.width, currentBounds.height);
        cancelResizeRetries();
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
        resizeRetry = task.delay(hyprMonitor ? 0.55 : RESIZE_RETRY_DELAYS[0], () => retry(0));
    }

    function toggle() {
        if (Windows.IsOpen(WINDOW_ID)) {
            Windows.Close(WINDOW_ID);
            return;
        }
        wakeRestingCharacter();
        const size = windowSize();
        currentBounds = destination(size.width, size.height);
        Windows.Open(WINDOW_ID, currentBounds);
        pinToWorkspaces();
        watchDisplay();
        syncCharacterPose(true);
        scheduleBlink(1.2);
        // Re-arm autonomous idle when the companion becomes visible again.
        scheduleAutonomousIdle();
    }

    const surface = ctx.AddWindow({
        id: WINDOW_ID,
        title: "Cethiah Companion",
        width: COMPACT_BOUNDS.width,
        height: COMPACT_BOUNDS.height,
        resizable: App.Platform === "linux",
        alwaysOnTop: true,
        frameless: true,
        transparent: true,
        onClose: () => {
            cancelPreview();
            cancelTerminal();
            characterController.finishTerminal();
            cachedReply = undefined;
            cancelWorkspacePin();
            if (displayTask) task.cancel(displayTask);
            displayTask = null;
            cancelResizeRetries();
            if (scaleResizeTask) task.cancel(scaleResizeTask);
            scaleResizeTask = null;
            cancelAutonomousIdle();
            settleReaction();
            cancelBlink();
            blinkTask = null;
            isBlinking = false;
            cancelSequencePreparation();
            activePose = null;
            if (spritePlayer) spritePlayer.dispose();
            lastReadyCharacterFrame = null;
            expireAfterReading(null);
            preview = { mode: "new", since: Date.now() };
        },
        render: () => {
            const children = [];
            const selectedAsset = activeCharacterFrame || idleAsset;
            // Keep the last decoded frame visible while the next one loads.
            // Falling back to idle on every load caused visible pose flashes.
            if (selectedAsset && Images.State(selectedAsset.image).status === "loaded") {
                lastReadyCharacterFrame = selectedAsset;
            }
            if (lastReadyCharacterFrame && Images.State(lastReadyCharacterFrame.image).status !== "loaded") {
                lastReadyCharacterFrame = null;
            }
            if (!lastReadyCharacterFrame) {
                if (Images.State(idleAsset.image).status === "failed") idleAsset = loadSequence("idle", true).frames[0];
                if (Images.State(idleAsset.image).status === "loaded") lastReadyCharacterFrame = idleAsset;
            }
            const character = lastReadyCharacterFrame;
            const reply = latestReply();
            const shownReply = visible(reply);
            if (shownReply !== renderedReplyVisible) {
                renderedReplyVisible = shownReply;
                syncWindowBounds();
            }
            if (character) {
                const characterScale = settings.Get().characterScale || 1;
                const props = { w: 124 * characterScale, h: 140 * characterScale, pin: { right: 0, bottom: 0 } };
                const route = routeGeneration;
                props.label = preview.mode === "sample" ? "Dismiss preview" : reply ? (shownReply ? "Hide reply" : "Show latest reply") : "Interact with Cethiah";
                props.onPress = () => {
                    if (route !== routeGeneration) return;
                    wakeRestingCharacter();
                    cancelAutonomousIdle();
                    // Consecutive presses can arrive before the next window render.
                    const current = latestReply();
                    if (cancelPreview()) {
                        syncWindowBounds();
                    } else if (current) {
                        expireAfterReading(null);
                        preview = { mode: visible(current) ? "hide" : "show", id: current.id, since: Date.now() };
                        syncWindowBounds();
                    }
                    cancelBlink();
                    blinkTask = null;
                    isBlinking = false;
                    reactionController.interact();
                    reactionMood = reactionController.snapshot().mood;
                    syncCharacterPose();
                    cancelReaction();
                    const generation = reactionGeneration;
                    reactionTask = task.delay(1.8, () => {
                        if (generation !== reactionGeneration) return;
                        reactionTask = null;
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
                props.key = "cethiah-character";
                props.enter = noMotion ? "none" : visual.enter;
                props.exit = noMotion ? "none" : visual.exit;
                children.push(ui.frame(props, [renderCharacterFrame(character, props.w, props.h)]));
            }
            const paper = shownReply && balloon && Images.State(balloon).status === "loaded" ? balloon : null;
            // A missing bubble image must not leave a preview or expanded window stuck.
            expireAfterReading(shownReply ? reply : null);
            if (paper) {
                const bubbleTop = Math.max(0, Math.floor((windowSize().height - REPLY_BOUNDS.height) / 2));
                children.push(
                    ui.image({ key: `bubble-${reply.id}`, image: paper, w: 224, h: 132, pin: { left: 0, top: bubbleTop } }),
                    ui.col(
                        { key: `reply-${reply.id}`, pin: { left: 24, top: bubbleTop + 17 }, w: 158, h: 92, justify: "center", clip: true },
                        [ui.text(reply.text, BODY)],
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
            const next = frame || idleAsset;
            if (next === activeCharacterFrame) return;
            activeCharacterFrame = next;
            if (Windows.IsOpen(WINDOW_ID)) surface.Refresh();
        },
    });

    Timeline.Changed.Connect(() => {
        cachedReply = undefined;
        if (cancelPreview()) {
            syncCharacterPose();
            scheduleBlink();
            scheduleAutonomousIdle();
        }
        syncWindowBounds();
        if (Windows.IsOpen(WINDOW_ID)) surface.Refresh();
    });

    function resolveCharacterPose() {
        if (preview.mode === "sample") return preview.pose;
        if (isBlinking) return "blink";
        if (reactionMood) return reactionMood === "happy" ? "greeting" : reactionMood;
        const state = characterController.snapshot();
        // Rest uses the open-eyed idle artwork but must stop the running idle clip.
        if (state.activity === "resting") return "resting";
        const pose = visualForState(state).pose;
        return pose === "neutral" ? "idle" : pose;
    }

    function cancelSequencePreparation() {
        sequenceGeneration += 1;
        if (sequenceTask) task.cancel(sequenceTask);
        sequenceTask = null;
    }

    function syncCharacterPose(force = false) {
        const pose = resolveCharacterPose();
        if (!force && pose === activePose) return;
        cancelSequencePreparation();
        spritePlayer.stop();
        activePose = null;
        if (!Windows.IsOpen(WINDOW_ID)) return;
        activePose = pose;
        const still = pose === "resting" || motionReduced() || (saver && (pose === "idle" || pose === "sleepy"));
        const variant = characterManifest.states[pose + "Alt"] && !still && !saver;
        const clip = variant && alternate.has(pose) ? pose + "Alt" : pose;
        const sequence = loadSequence(clip, still) || loadSequence(POSE_FALLBACKS[pose], still) || loadSequence("idle", still);
        const generation = sequenceGeneration;
        function complete() {
            if (generation !== sequenceGeneration || !Windows.IsOpen(WINDOW_ID)) return;
            if (pose === "blink") {
                isBlinking = false;
                syncCharacterPose();
                scheduleBlink();
                return;
            }
            if (variant && sequence.loop) syncCharacterPose(true);
        }
        function play(frames) {
            if (variant && frames.length > 1) {
                if (clip === pose) alternate.add(pose);
                else alternate.delete(pose);
            }
            spritePlayer.play({
                frames,
                fps: frames.length / sequence.duration * (settings.Get().animationIntensity || 1),
                loop: sequence.loop && !variant,
                onComplete: complete,
            });
            if (frames.length < 2 && pose === "blink") complete();
        }
        if (sequence.frames.length === 1) {
            play(sequence.frames);
            return;
        }

        // Show the first available frame as soon as the new pose decodes.
        // A slow load must not consume the entire activity or freeze on one frame.
        const deadline = Date.now() + 250;
        const prepare = () => {
            if (generation !== sequenceGeneration || !Windows.IsOpen(WINDOW_ID)) return;
            sequenceTask = null;
            const states = sequence.frames.map((frame) => Images.State(frame.image).status);
            if (states.every((status) => status === "loaded")) {
                play(sequence.frames);
                surface.Refresh();
                return;
            }
            const first = sequence.frames[states.indexOf("loaded")];
            if (first && first !== activeCharacterFrame) {
                activeCharacterFrame = first;
                surface.Refresh();
            }
            if (states.every(status => status === "loaded" || status === "failed") || Date.now() >= deadline) {
                // The renderer holds the last decoded image while pending frames
                // load. Keep those frames on the playback clock for later ticks.
                const frames = sequence.frames.filter((_, index) => states[index] !== "failed");
                play(frames.length ? frames : [idleAsset]);
                return;
            }
            sequenceTask = task.delay(0.05, prepare);
        };
        prepare();
    }

    syncCharacterPose(true);

    function getBlinkIntervalSeconds() {
        const value = settings.Get().blinkIntervalSeconds;
        return Number.isFinite(value) ? Math.max(2.5, Math.min(8, value)) : DEFAULT_BLINK_INTERVAL_SECONDS;
    }

    function scheduleBlink(delaySeconds = getBlinkIntervalSeconds()) {
        cancelBlink();
        if (!Windows.IsOpen(WINDOW_ID) || motionReduced()) return;
        if (saver || preview.mode === "sample" || characterController.snapshot().activity !== "idle") return;
        const generation = blinkGeneration;
        blinkTask = task.delay(delaySeconds * (0.85 + Math.random() * 0.3), () => {
            if (generation !== blinkGeneration) return;
            blinkTask = null;
            if (!Windows.IsOpen(WINDOW_ID) || motionReduced()) return;
            const current = characterController.snapshot();
            // Blink keys share the neutral silhouette. Avoid cutting away from
            // gestures or an error reaction just to show the idle blink.
            if (reactionMood || current.activity !== "idle" || current.mood !== "neutral") return;
            isBlinking = true;
            syncCharacterPose();
            surface.Refresh();
        });
    }

    function scheduleAutonomousIdle() {
        cancelAutonomousIdle();
        if (preview.mode === "sample" || saver || !settings.Get().autonomousBehavior || motionReduced() || !Windows.IsOpen(WINDOW_ID)) return;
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
            cancelBlink();
            characterController.set({ mood: "neutral", activity: "resting" });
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
        if (!Windows.IsOpen(WINDOW_ID)) {
            characterController.finishTerminal();
            return;
        }
        if (changed && cancelPreview()) syncWindowBounds();
        if (changed) cancelTerminal();
        if (event.type === "session.execution.succeeded" || event.type === "session.execution.failed") settleTerminal();
        if (!changed && event.type !== "session.idle") return;
        cancelAutonomousIdle();
        if (changed) settleReaction();
        cancelBlink();
        blinkTask = null;
        isBlinking = false;
        syncCharacterPose();
        const current = characterController.snapshot();
        if (current.activity === "idle") {
            scheduleAutonomousIdle();
            scheduleBlink();
        }
        if (changed) surface.Refresh();
    });

    Sessions.RoutedChanged.Connect(() => {
        routeGeneration++;
        cachedReply = undefined;
        cancelPreview();
        cancelTerminal();
        expireAfterReading(null);
        preview = { mode: "new", since: Date.now() };
        syncWindowBounds();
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
        if (saver || motionReduced()) {
            cancelBlink();
            cancelAutonomousIdle();
            isBlinking = false;
        }
        syncCharacterPose(true);
        if (!saver && !motionReduced()) {
            scheduleBlink(1.5);
            scheduleAutonomousIdle();
        }
        surface.Refresh();
    }

    App.ReducedMotionChanged.Connect(applyMotionPreference);
    performance.Changed.Connect(() => {
        const next = performance.State() === "active" && performance.Get().mode === "saver";
        if (next === saver) return;
        saver = next;
        applyMotionPreference();
    });
    ctx.Disposing.Connect(() => {
        cancelPreview();
        expireAfterReading(null);
        cancelTerminal();
        settleReaction();
        cancelWorkspacePin();
        cancelResizeRetries();
        if (displayTask) task.cancel(displayTask);
        if (scaleResizeTask) task.cancel(scaleResizeTask);
        cancelSequencePreparation();
        cancelBlink();
        cancelAutonomousIdle();
        spritePlayer.dispose();
    });

    function setAutonomousIdle(enabled) {
        settings.Set({ ...settings.Get(), autonomousBehavior: enabled });
        if (enabled) scheduleAutonomousIdle();
        else {
            cancelAutonomousIdle();
            if (wakeRestingCharacter()) {
                syncCharacterPose();
                scheduleBlink();
            }
        }
        surface.Refresh();
    }

    const controls = [
        {
            id: "visibility", title: "Show companion",
            description: "Keep Cethiah above other windows. Use /companion to show or hide her.",
            control: view => ui.switch({
                key: "cethiah-visibility", label: "Show companion", checked: Windows.IsOpen(WINDOW_ID),
                onChange: view.Handler(event => {
                    if (event.checked !== Windows.IsOpen(WINDOW_ID)) toggle();
                }),
            }),
        },
        {
            id: "preview-reply", title: "Preview companion",
            description: "Show a sample reply for eight seconds. Click the character to dismiss it.",
            control: view => ui.button({
                key: "preview-reply", text: "Preview",
                onPress: view.Handler(() => showPreview(["responding"])),
            }),
        },
        {
            id: "preview-activity", title: "Preview activity",
            description: "Play listening, thinking, working and replying without sending a prompt.",
            control: view => ui.button({
                key: "preview-activity", text: "Play",
                onPress: view.Handler(() => showPreview(["listening", "thinking", "working", "responding"])),
            }),
        },
        {
            id: "character-scale", title: "Character size",
            description: "Scale Cethiah and her window from 75% to 125%.",
            control: view => ui.slider({
                key: "character-scale", label: "Size (%)", w: 196,
                value: Math.round(settings.Get().characterScale * 100),
                min: 75,
                max: 125,
                step: 5,
                showValue: true,
                onChange: view.Handler((event) => {
                    if (!event || !Number.isFinite(event.numberValue)) return;
                    const characterScale = Math.round(Math.max(75, Math.min(125, event.numberValue)) / 5) / 20;
                    settings.Set({ ...settings.Get(), characterScale });
                    // Apply the final slider value once, avoiding repeated window
                    // bounds updates while dragging on Linux compositors.
                    if (scaleResizeTask) task.cancel(scaleResizeTask);
                    scaleResizeTask = task.delay(0.3, () => {
                        scaleResizeTask = null;
                        syncWindowBounds();
                        surface.Refresh();
                    });
                    surface.Refresh();
                }),
            }),
        },
        {
            id: "reduced-motion", title: "Reduce motion",
            description: "Keep expressions still. System and app preferences also apply.",
            control: view => ui.switch({
                key: "cethiah-reduced-motion",
                label: "Reduce motion",
                checked: settings.Get().reducedMotion,
                onChange: view.Handler((event) => {
                    const current = settings.Get();
                    const enabled = event.checked === true;
                    settings.Set({ ...current, reducedMotion: enabled });
                    applyMotionPreference();
                }),
            }),
        },
        {
            id: "animation-intensity", title: "Animation speed",
            description: "Choose a slower or faster pace for gestures.",
            control: view => ui.slider({
                key: "animation-intensity", label: "Speed", w: 196,
                value: settings.Get().animationIntensity || 1,
                min: 0.5,
                max: 1.5,
                step: 0.1,
                showValue: true,
                onChange: view.Handler((event) => {
                    if (!event || !Number.isFinite(event.numberValue)) return;
                    const animationIntensity = Math.round(Math.max(0.5, Math.min(1.5, event.numberValue)) * 10) / 10;
                    settings.Set({ ...settings.Get(), animationIntensity });
                    syncCharacterPose(true);
                    surface.Refresh();
                }),
            }),
        },
        {
            id: "blink-interval", title: "Blink interval",
            description: "Seconds between blinks while idle.",
            control: view => ui.slider({
                key: "blink-interval", label: "Seconds", w: 196,
                value: getBlinkIntervalSeconds(),
                min: 2.5,
                max: 8,
                step: 0.5,
                showValue: true,
                onChange: view.Handler((event) => {
                    if (!event || !Number.isFinite(event.numberValue)) return;
                    const blinkIntervalSeconds = Math.round(Math.max(2.5, Math.min(8, event.numberValue)) * 2) / 2;
                    settings.Set({ ...settings.Get(), blinkIntervalSeconds });
                    if (Windows.IsOpen(WINDOW_ID) && !isBlinking) scheduleBlink(1);
                    surface.Refresh();
                }),
            }),
        },
        {
            id: "autonomous-behavior", title: "Rest when idle",
            description: "Pause after 90 seconds. Click Cethiah or start a task to wake her.",
            control: view => ui.switch({
                key: "cethiah-autonomous-behavior",
                label: "Rest when idle",
                checked: !!settings.Get().autonomousBehavior,
                onChange: view.Handler(event => setAutonomousIdle(event.checked === true)),
            }),
        },
    ];
    ctx.AddSettingsPage({
        id: "companion", icon: "speech-bubble", title: "Companion",
        description: "Choose how Cethiah appears and reacts to the active session.",
        entries: controls.map(item => ({
            id: item.id, title: item.title, description: item.description, keywords: "Cethiah companion",
        })),
        render(view) {
            const stamp = [settings.Version(), Windows.IsOpen(WINDOW_ID), motionReduced(), saver].join("|");
            return view.Memo("companion", stamp, () => {
                const rows = controls.map(item => ui.settingsRow({
                    id: item.id, title: item.title, description: item.description,
                }, item.control(view)));
                const sections = [ui.settingsList({ key: "display" }, rows.slice(0, 4))];
                if (motionReduced() || saver) {
                    sections.push(ui.text(motionReduced()
                        ? "Reduced motion is active. Animation preferences are saved for when motion resumes."
                        : "Saver is active. Idle animations are paused to conserve memory.",
                    { size: 13, color: "text-muted", wrap: true }));
                }
                sections.push(ui.settingsList({ key: "motion" }, rows.slice(4)));
                return ui.col({ w: "full", gap: 16 }, sections);
            });
        },
    });

    ctx.AddCommand({
        id: "toggle-autonomous",
        title: "Toggle Cethiah idle behavior",
        description: "Let Cethiah rest after 90 seconds of session inactivity",
        keywords: "companion autonomous idle sleepy",
        group: "Cethiah",
        section: "general",
        run: () => {
            setAutonomousIdle(!settings.Get().autonomousBehavior);
            return null;
        },
    });

    ctx.AddCommand({
        id: "toggle",
        title: "Cethiah Companion",
        description: "Show or hide Cethiah and the active session’s reply bubble",
        keywords: "floating bubble voice companion",
        group: "Cethiah",
        section: "general",
        bind: "mod+alt+c",
        featured: true,
        slash: { name: "companion" },
        run: () => {
            toggle();
            return null;
        },
    });
});
