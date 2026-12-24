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
console.log("[companion-sprite-player] Playback, looping, interruption, pause/resume, and disposal checks passed.");
