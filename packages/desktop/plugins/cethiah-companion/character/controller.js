"use strict";

const MOODS = Object.freeze(["neutral", "happy", "curious", "annoyed", "shy", "sleepy", "affectionate", "concerned"]);
const ACTIVITIES = Object.freeze(["idle", "listening", "thinking", "working", "celebrating", "resting"]);

const EVENT_TRANSITIONS = Object.freeze({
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
  "session.idle": { mood: null, activity: "idle" },
});

function createController(initial = {}) {
  const pendingUserInboxIds = new Set();
  const finishedUserInboxIds = new Set();
  let state = {
    mood: MOODS.includes(initial.mood) ? initial.mood : "neutral",
    activity: ACTIVITIES.includes(initial.activity) ? initial.activity : "idle",
    revision: 0,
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

    if (event.type === "session.inbox.enqueued") {
      // Synthetic, compaction, and move inbox items are internal operations.
      if (event.data.item?.type !== "user") return false;
      const inboxID = event.data.inboxID;
      if (typeof inboxID !== "string" || pendingUserInboxIds.has(inboxID) || finishedUserInboxIds.has(inboxID)) return false;
      pendingUserInboxIds.add(inboxID);
      const activity = state.activity === "idle" || state.activity === "resting" ? "listening" : state.activity;
      return set({ mood: "curious", activity });
    }

    if (event.type === "session.inbox.delivered" || event.type === "session.inbox.cancelled") {
      if (typeof event.data.inboxID !== "string" || !pendingUserInboxIds.has(event.data.inboxID)) return false;
      pendingUserInboxIds.delete(event.data.inboxID);
      finishedUserInboxIds.add(event.data.inboxID);
      if (finishedUserInboxIds.size > 64) finishedUserInboxIds.delete(finishedUserInboxIds.values().next().value);
      if (event.type === "session.inbox.cancelled" && pendingUserInboxIds.size === 0 && state.activity === "listening") {
        return set({ mood: "neutral", activity: "idle" });
      }
      if (event.type === "session.inbox.delivered" && state.activity === "listening") {
        return set({ mood: "curious", activity: "thinking" });
      }
      return false;
    }

    const transition = EVENT_TRANSITIONS[event.type];
    if (!transition) return false;
    const patch = {};
    if (transition.mood) patch.mood = transition.mood;
    if (transition.activity) patch.activity = transition.activity;
    if (transition.activity === "idle" && pendingUserInboxIds.size > 0) patch.activity = "listening";
    const changed = set(patch);
    return changed;
  }
  function reset() {
    pendingUserInboxIds.clear();
    finishedUserInboxIds.clear();
    const changed = set({ mood: "neutral", activity: "idle" });
    return changed;
  }
  return Object.freeze({ snapshot, set, applyServerEvent, reset });
}

module.exports = { MOODS, ACTIVITIES, createController };
