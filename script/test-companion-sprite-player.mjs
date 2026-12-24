import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createSpritePlayer } = require("../packages/desktop/plugins/cethiah-companion/character/sprite-player.js");

const pending = [];
const shown = [];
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
        handle.callback();
        return handle;
    }
    assert.fail("expected a scheduled frame");
}

const player = createSpritePlayer({ schedule, cancel, onFrame: (frame, index) => shown.push([frame, index]) });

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

player.reset();
assert.deepEqual(shown.at(-1), ["blink-0", 0]);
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
console.log("[companion-sprite-player] Playback, stale callback rejection, empty/single-frame handling, looping, interruption, pause/resume, and disposal checks passed.");
