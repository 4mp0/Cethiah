import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createSpritePlayer } = require("../packages/desktop/plugins/cethiah-companion/character/sprite-player.js");

const pending = [];
const shown = [];
let clockMs = 0;
function schedule(delay, callback) {
    const handle = { delay, callback, cancelled: false };
    pending.push(handle);
    return handle;
}
function cancel(handle) {
    handle.cancelled = true;
}
function tick() {
    while (pending.length > 0) {
        const handle = pending.shift();
        if (handle.cancelled) continue;
        clockMs += handle.delay * 1000;
        handle.callback();
        return handle;
    }
    assert.fail("expected a scheduled frame");
}

const player = createSpritePlayer({ schedule, cancel, now: () => clockMs, onFrame: (frame, index) => shown.push([frame, index]) });

let state = player.play({ frames: ["idle-0", "idle-1", "idle-2"], fps: 8, loop: true });
assert.deepEqual([state.frame, state.index, state.frameCount, state.playing], ["idle-0", 0, 3, true]);
assert.equal(pending[0].delay, 1 / 8);
tick();
assert.deepEqual(shown.at(-1), ["idle-1", 1]);
tick();
assert.deepEqual(shown.at(-1), ["idle-2", 2]);
tick();
assert.deepEqual(shown.at(-1), ["idle-0", 0], "looping sequences return to their first frame");

const previous = pending[0];
player.pause();
assert.equal(previous.cancelled, true);
assert.equal(player.snapshot().playing, false);
player.resume();
assert.equal(player.snapshot().playing, true);
tick();
assert.deepEqual(shown.at(-1), ["idle-1", 1]);

const interrupted = pending[0];
state = player.play({ frames: ["blink-0", "blink-1"], fps: 12, loop: false });
assert.equal(interrupted.cancelled, true);
assert.deepEqual([state.frame, state.index, state.playing], ["blink-0", 0, true]);
tick();
assert.deepEqual(shown.at(-1), ["blink-1", 1]);
assert.equal(player.snapshot().playing, true);
tick();
assert.equal(player.snapshot().playing, false, "non-looping sequences stop on their final frame");
assert.equal(player.snapshot().frame, "blink-1");
assert.equal(player.resume().playing, false, "completed one-shots do not resume past their end");

player.reset();
assert.deepEqual(shown.at(-1), ["blink-0", 0]);
assert.equal(player.resume().playing, true, "reset makes a completed one-shot replayable");
player.dispose();
assert.equal(player.snapshot().frame, null);
assert.equal(player.snapshot().playing, false);

// A scheduler can deliver a callback after cancellation. It must not erase
// the newer sequence's active handle or prevent that handle being cancelled.
state = player.play({ frames: ["stale-0", "stale-1"], fps: 4, loop: true });
const stale = pending.at(-1);
state = player.play({ frames: ["current-0", "current-1"], fps: 10, loop: true });
const current = pending.at(-1);
assert.equal(stale.cancelled, true);
stale.callback();
assert.equal(player.snapshot().frame, "current-0");
player.pause();
assert.equal(current.cancelled, true, "stale callbacks must not detach the current timer handle");
assert.equal(player.snapshot().playing, false);

// Empty and single-frame sequences are stable, non-playing states.
state = player.play({ frames: [], fps: 0 });
assert.deepEqual([state.frame, state.frameCount, state.playing], [null, 0, false]);
state = player.play({ frames: ["still"], fps: -1 });
assert.deepEqual([state.frame, state.frameCount, state.fps, state.playing], ["still", 1, 1, false]);
assert.equal(player.resume().playing, false);
assert.throws(() => createSpritePlayer({ schedule: null, cancel, onFrame() {} }), TypeError);

const sixtyFrames = Array.from({ length: 60 }, (_, index) => `frame-${index}`);
state = player.play({ frames: sixtyFrames, fps: 60, loop: true });
assert.deepEqual([state.frame, state.index, state.frameCount, state.fps, state.playing], ["frame-0", 0, 60, 60, true]);
assert.equal(pending.at(-1).delay, 1 / 60);
for (let index = 1; index < 60; index += 1) tick();
assert.deepEqual([player.snapshot().frame, player.snapshot().index], ["frame-59", 59]);
tick();
assert.deepEqual([player.snapshot().frame, player.snapshot().index], ["frame-0", 0], "a 60-frame sequence loops to its first frame at 60 fps");
assert.throws(() => player.play({ frames: [...sixtyFrames, "frame-60"], fps: 60 }), RangeError);
assert.equal(player.snapshot().playing, true, "rejecting an oversized replacement keeps the current sequence running");

// A delayed callback should jump to the current frame and keep the original
// sequence cadence. Time spent paused must not advance playback.
player.play({ frames: ["a", "b", "c", "d"], fps: 10, loop: true });
const delayed = pending.pop();
clockMs += 350;
delayed.callback();
assert.deepEqual([player.snapshot().frame, player.snapshot().index], ["d", 3]);
assert.ok(Math.abs(pending.at(-1).delay - 0.05) < 1e-8);
player.pause();
clockMs += 5000;
player.resume();
assert.ok(Math.abs(pending.at(-1).delay - 0.05) < 1e-8);
tick();
assert.equal(player.snapshot().frame, "a");

// Replacing playback from a frame callback must not leave an old timer alive.
const reentrantPending = [];
let reentrant;
reentrant = createSpritePlayer({
    now: () => clockMs,
    schedule: (delay, callback) => {
        const handle = { delay, callback, cancelled: false };
        reentrantPending.push(handle);
        return handle;
    },
    cancel,
    onFrame: (frame) => {
        if (frame === "replace") reentrant.play({ frames: ["new", "next"], fps: 10 });
    },
});
reentrant.play({ frames: ["start", "replace"], fps: 10 });
clockMs += 100;
reentrantPending[0].callback();
assert.equal(reentrant.snapshot().frame, "new");
assert.equal(reentrantPending.length, 2);

console.log("[companion-sprite-player] Playback, 60-frame 60fps looping, frame cap, stale callback rejection, empty/single-frame handling, interruption, pause/resume, and disposal checks passed.");
