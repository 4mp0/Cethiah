"use strict";

const MAX_FRAMES_PER_SEQUENCE = 60;

function createSpritePlayer({ schedule, cancel, onFrame, now = Date.now }) {
    if (typeof schedule !== "function" || typeof cancel !== "function" || typeof onFrame !== "function" || typeof now !== "function") {
        throw new TypeError("createSpritePlayer requires schedule, cancel, onFrame, and a clock");
    }

    let frames = [];
    let fps = 1;
    let loop = true;
    let onComplete;
    let index = 0;
    let handle = null;
    let generation = 0;
    let playing = false;
    let disposed = false;
    let finished = false;
    let positionMs = 0;
    let startedAt = 0;

    function snapshot() {
        return { frame: frames[index] ?? null, index, frameCount: frames.length, fps, loop, playing };
    }

    function elapsed() {
        return positionMs + (playing ? Math.max(0, now() - startedAt) : 0);
    }

    function stop() {
        positionMs = elapsed();
        generation += 1;
        if (handle !== null) cancel(handle);
        handle = null;
        playing = false;
    }

    function scheduleNext(token) {
        // Schedule against the sequence clock so delayed callbacks skip stale
        // frames instead of slowing the entire animation down.
        const frameTime = elapsed() * fps / 1000;
        const nextBoundary = Math.floor(frameTime + 1e-7) + 1;
        const delay = Math.max(0, (nextBoundary * 1000 / fps - elapsed()) / 1000);
        handle = schedule(delay, () => {
            if (disposed || token !== generation || !playing) return;
            handle = null;
            const frame = Math.floor(elapsed() * fps / 1000 + 1e-7);
            const complete = !loop && frame >= frames.length;
            const next = loop ? frame % frames.length : Math.min(frame, frames.length - 1);
            if (next !== index) {
                index = next;
                onFrame(frames[index], index);
            }
            // onFrame may have replaced or stopped this sequence.
            if (token !== generation || !playing) return;
            if (complete) {
                stop();
                finished = true;
                onComplete?.();
                return;
            }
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
        finished = false;
        frames = nextFrames;
        fps = Number.isFinite(sequence.fps) && sequence.fps > 0 ? sequence.fps : 1;
        loop = sequence.loop !== false;
        onComplete = sequence.onComplete;
        index = 0;
        positionMs = 0;
        playing = frames.length > 1;
        startedAt = now();
        const token = generation;
        onFrame(frames[0] ?? null, 0);
        if (token === generation && playing) scheduleNext(token);
        return snapshot();
    }

    function pause() {
        if (playing) stop();
        return snapshot();
    }

    function resume() {
        if (disposed || finished || playing || frames.length < 2) return snapshot();
        playing = true;
        startedAt = now();
        scheduleNext(generation);
        return snapshot();
    }

    function reset() {
        if (frames.length === 0) return snapshot();
        const wasPlaying = playing;
        stop();
        index = 0;
        positionMs = 0;
        finished = false;
        playing = wasPlaying;
        startedAt = now();
        const token = generation;
        onFrame(frames[0], 0);
        if (token === generation && playing) scheduleNext(token);
        return snapshot();
    }

    function dispose() {
        stop();
        frames = [];
        positionMs = 0;
        disposed = true;
        onComplete = null;
        onFrame(null, 0);
        return snapshot();
    }

    return Object.freeze({ play, pause, resume, reset, stop, dispose, snapshot });
}

module.exports = { createSpritePlayer };
