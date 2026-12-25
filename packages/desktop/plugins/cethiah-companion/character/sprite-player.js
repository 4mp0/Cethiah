"use strict";

const MAX_FRAMES_PER_SEQUENCE = 60;

function createSpritePlayer({ schedule, cancel, onFrame }) {
    if (typeof schedule !== "function" || typeof cancel !== "function" || typeof onFrame !== "function") {
        throw new TypeError("createSpritePlayer requires schedule, cancel, and onFrame functions");
    }

    let frames = [];
    let fps = 1;
    let loop = true;
    let index = 0;
    let handle = null;
    let generation = 0;
    let playing = false;
    let disposed = false;

    function snapshot() {
        return { frame: frames[index] ?? null, index, frameCount: frames.length, fps, loop, playing };
    }

    function cancelPending() {
        if (handle !== null) cancel(handle);
        handle = null;
    }

    function stop() {
        generation += 1;
        cancelPending();
        playing = false;
    }

    function scheduleNext(token) {
        handle = schedule(1 / fps, () => {
            // A cancelled callback may still be delivered by a scheduler race.
            // Reject it before clearing the handle for the current generation.
            if (disposed || token !== generation || !playing) return;
            handle = null;
            if (index + 1 < frames.length) index += 1;
            else if (loop) index = 0;
            else {
                playing = false;
                return;
            }
            onFrame(frames[index], index);
            scheduleNext(token);
        });
    }

    function play(sequence = {}) {
        const nextFrames = Array.isArray(sequence.frames)
            ? sequence.frames.filter((frame) => frame !== null && frame !== undefined)
            : [];
        if (nextFrames.length > MAX_FRAMES_PER_SEQUENCE) {
            throw new RangeError(`sprite sequences may contain at most ${MAX_FRAMES_PER_SEQUENCE} frames`);
        }
        stop();
        disposed = false;
        frames = nextFrames;
        fps = Number.isFinite(sequence.fps) && sequence.fps > 0 ? sequence.fps : 1;
        loop = sequence.loop !== false;
        index = 0;
        onFrame(frames[0] ?? null, 0);
        if (frames.length > 1) {
            playing = true;
            scheduleNext(generation);
        }
        return snapshot();
    }

    function pause() {
        if (!playing) return snapshot();
        generation += 1;
        cancelPending();
        playing = false;
        return snapshot();
    }

    function resume() {
        if (disposed || playing || frames.length < 2) return snapshot();
        playing = true;
        scheduleNext(generation);
        return snapshot();
    }

    function reset() {
        if (frames.length === 0) return snapshot();
        index = 0;
        onFrame(frames[0], 0);
        if (playing) {
            generation += 1;
            cancelPending();
            scheduleNext(generation);
        }
        return snapshot();
    }

    function dispose() {
        stop();
        frames = [];
        disposed = true;
        onFrame(null, 0);
        return snapshot();
    }

    return Object.freeze({ play, pause, resume, reset, stop, dispose, snapshot });
}

module.exports = { createSpritePlayer };
