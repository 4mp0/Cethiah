"use strict";

const MOODS = Object.freeze(["neutral", "happy", "curious", "annoyed", "shy", "sleepy", "affectionate", "concerned"]);
const ACTIVITIES = Object.freeze(["idle", "listening", "thinking", "working", "responding", "celebrating", "resting"]);
const CLICK_REACTIONS = Object.freeze(["shy", "happy", "curious", "affectionate"]);

const ACTIVITY_POSES = Object.freeze({
  listening: "listening",
  thinking: "thinking",
  working: "working",
  responding: "responding",
  celebrating: "celebrating",
  resting: "sleepy",
});

const ACTIVITY_TRANSITIONS = Object.freeze({
  listening: "scale spring:0.18:0.04",
  thinking: "scale spring:0.18:0.04",
  working: "scale spring:0.18:0.04",
  responding: "scale spring:0.18:0.04",
  celebrating: "scale spring:0.24:0.08",
  resting: "scale spring:0.18:0.04",
  idle: "scale spring:0.18:0.04",
});

const EVENT_TRANSITIONS = Object.freeze({
  "session.execution.started": { mood: "curious", activity: "thinking" },
  "session.step.started": { mood: "curious", activity: "thinking" },
  "session.step.first-token": { mood: "curious", activity: "thinking" },
  "session.text.started": { mood: "neutral", activity: "responding" },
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
  let clickReactionIndex = -1;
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

    // Late token and tool results must not replace an active response.
    if (event.type === "session.step.first-token" && ["responding", "working", "celebrating"].includes(state.activity)) return false;
    if (["session.tool.success", "session.tool.failed"].includes(event.type) && state.activity !== "working") return false;
    if (event.type === "session.idle" && (state.activity === "celebrating" || state.mood === "concerned") && pendingUserInboxIds.size === 0) return false;
    const transition = EVENT_TRANSITIONS[event.type];
    if (!transition) return false;
    const patch = {};
    if (transition.mood) patch.mood = transition.mood;
    if (event.type === "session.tool.success" && state.mood === "concerned") patch.mood = "curious";
    if (event.type === "session.idle") patch.mood = "neutral";
    if (transition.activity) patch.activity = transition.activity;
    if (transition.activity === "idle" && pendingUserInboxIds.size > 0) patch.activity = "listening";
    const changed = set(patch);
    return changed;
  }
  function reset() {
    pendingUserInboxIds.clear();
    finishedUserInboxIds.clear();
    clickReactionIndex = -1;
    const changed = set({ mood: "neutral", activity: "idle" });
    return changed;
  }
  function interact() {
    clickReactionIndex = (clickReactionIndex + 1) % CLICK_REACTIONS.length;
    return set({ mood: CLICK_REACTIONS[clickReactionIndex] });
  }
  return Object.freeze({ snapshot, set, applyServerEvent, interact, reset });
}

function visualForState(state) {
  const pose = state.mood === "concerned"
    ? "concerned"
    : state.mood === "happy" && state.activity !== "celebrating"
      ? "greeting"
      : ["annoyed", "shy", "affectionate"].includes(state.mood)
        ? state.mood
        : ACTIVITY_POSES[state.activity] || state.mood;
  const transition = ACTIVITY_TRANSITIONS[state.activity] || ACTIVITY_TRANSITIONS.idle;
  // The old sprite must disappear immediately when a new pose takes over.
  // Animating both layers produces a visible double character on transparency.
  return { pose, enter: transition, exit: "none" };
}

module.exports = { MOODS, ACTIVITIES, createController, visualForState };
