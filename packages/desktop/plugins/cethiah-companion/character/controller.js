"use strict";

const MOODS = Object.freeze(["neutral", "happy", "curious", "annoyed", "shy", "sleepy", "affectionate", "concerned"]);
const ACTIVITIES = Object.freeze(["idle", "listening", "thinking", "working", "celebrating", "resting"]);

const EVENT_TRANSITIONS = Object.freeze({
  "session.inbox.enqueued": { mood: "curious", activity: "thinking" },
  "session.execution.started": { mood: "curious", activity: "thinking" },
  "session.step.started": { mood: null, activity: "thinking" },
  "session.step.first-token": { mood: "curious", activity: "thinking" },
  "session.text.started": { mood: null, activity: "thinking" },
  "session.tool.input.started": { mood: "curious", activity: "working" },
  "session.tool.called": { mood: null, activity: "working" },
  "session.tool.success": { mood: null, activity: "working" },
  "session.tool.failed": { mood: "concerned", activity: "working" },
  "session.execution.succeeded": { mood: "happy", activity: "celebrating" },
  "session.execution.failed": { mood: "concerned", activity: "idle" },
  "session.execution.interrupted": { mood: "neutral", activity: "idle" },
  "session.idle": { mood: "neutral", activity: "idle" },
});

function createController(initial = {}) {
  const seenEventIds = new Set();
  let state = {
    mood: MOODS.includes(initial.mood) ? initial.mood : "neutral",
    activity: ACTIVITIES.includes(initial.activity) ? initial.activity : "idle",
    revision: 0,
    lastEventId: null,
  };
  function snapshot() { return { ...state }; }
  function set(patch) {
    const mood = patch.mood === undefined ? state.mood : patch.mood;
    const activity = patch.activity === undefined ? state.activity : patch.activity;
    if (!MOODS.includes(mood) || !ACTIVITIES.includes(activity)) return false;
    if (mood === state.mood && activity === state.activity) return false;
    state = { ...state, mood, activity, revision: state.revision + 1 };
    return true;
  }
  function applyServerEvent(event) {
    if (!event || typeof event.type !== "string" || !event.data || typeof event.data !== "object") return false;
    if (event.id && seenEventIds.has(event.id)) return false;
    // Only an actual user prompt should trigger the companion's response;
    // synthetic, compaction, and move inbox items are internal operations.
    if (event.type === "session.inbox.enqueued" && event.data.item?.type !== "user") return false;
    const transition = EVENT_TRANSITIONS[event.type];
    if (!transition) return false;
    const patch = {};
    if (transition.mood) patch.mood = transition.mood;
    if (transition.activity) patch.activity = transition.activity;
    const changed = set(patch);
    if (event.id) {
      seenEventIds.add(event.id);
      state = { ...state, lastEventId: event.id };
      if (seenEventIds.size > 64) seenEventIds.delete(seenEventIds.values().next().value);
    }
    return changed;
  }
  function reset() {
    seenEventIds.clear();
    const changed = set({ mood: "neutral", activity: "idle" });
    state = { ...state, lastEventId: null };
    return changed;
  }
  return Object.freeze({ snapshot, set, applyServerEvent, reset });
}

module.exports = { MOODS, ACTIVITIES, createController };
