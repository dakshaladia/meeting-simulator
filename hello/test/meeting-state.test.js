import test from "node:test";
import assert from "node:assert/strict";
import { INITIAL_STATE, MEETING_LIMIT_SECONDS, canApplyMeetingSignal, meetingReducer } from "../src/meeting-state.ts";

const event = (id, type, source = "application", speaker = "system", details = {}) => ({ id, type, source, speaker, details, timestamp: "2026-12-21T00:00:00.000Z" });
const started = () => {
  let state = meetingReducer(INITIAL_STATE, { type: "START_REQUESTED", sessionId: "run-a" });
  state = meetingReducer(state, { type: "SDK_STATE", state: "connected", event: event("run-a:connected", "connection-state-changed", "sdk") });
  state = meetingReducer(state, { type: "SESSION_STARTED", at: 1000, event: event("run-a:started", "session-started", "sdk") });
  return state;
};

test("meeting moves through pitch, objections, follow-up, closing, and only completes after the final response", () => {
  let state = started();
  assert.equal(state.phase, "initial-pitch");
  const objection = { kind: "objection", area: "productivity", concern: "No baseline supports the 30% claim" };
  assert.equal(canApplyMeetingSignal(state, objection), true);
  state = meetingReducer(state, { type: "MEETING_SIGNAL", signal: objection, event: event("o1", "executive-objection-raised", "executive-tool", "executive") });
  assert.equal(state.phase, "executive-objections");
  assert.equal(state.concerns[0].status, "open");
  state = meetingReducer(state, { type: "MEETING_SIGNAL", signal: { kind: "follow-up" }, event: event("f1", "follow-up-started", "executive-tool", "executive") });
  assert.equal(state.phase, "follow-up-discussion");
  assert.equal(state.concerns[0].status, "open", "a response does not resolve an executive objection");
  state = meetingReducer(state, { type: "REQUEST_CLOSING", event: event("c1", "closing-requested", "presenter", "presenter") });
  assert.equal(state.phase, "closing-ask");
  state = meetingReducer(state, { type: "TURN_COMPLETED", turn: { id: "u1", speaker: "user", text: "Approve four engineers for two weeks and review the results Friday.", completed: true, interrupted: false, replacesEventId: null }, event: event("u1-log", "transcript-turn-completed", "sdk", "presenter") });
  assert.equal(state.closingUserTurnCount, 1);
  state = meetingReducer(state, { type: "MEETING_SIGNAL", signal: { kind: "conclusion", takeaway: "The presenter asked for a limited pilot decision." }, event: event("co1", "conclusion-signalled", "executive-tool", "executive") });
  assert.equal(state.phase, "closing-ask", "the structured signal waits for the executive's final spoken response");
  assert.equal(state.conclusionPending, true);
  state = meetingReducer(state, { type: "TURN_COMPLETED", turn: { id: "a1", speaker: "assistant", text: "I can support a scoped pilot after the security review.", completed: true, interrupted: false, replacesEventId: null }, event: event("a1-log", "transcript-turn-completed", "sdk", "executive") });
  assert.equal(state.phase, "completed");
  assert.ok(state.eventLog.some((item) => item.type === "meeting-completed"));
});

test("connection state is independent from meeting phase and early end is incomplete", () => {
  let state = meetingReducer(INITIAL_STATE, { type: "START_REQUESTED", sessionId: "run-b" });
  state = meetingReducer(state, { type: "SDK_STATE", state: "queued", event: event("q1", "connection-state-changed", "sdk") });
  assert.equal(state.connection, "queued");
  assert.equal(state.phase, "setup");
  state = meetingReducer(state, { type: "SESSION_ENDED", reason: "connection-lost", userInitiated: false, event: event("end1", "session-ended", "sdk") });
  assert.equal(state.connection, "disconnected");
  assert.equal(state.phase, "incomplete");
  assert.match(state.message, /incomplete/);
});

test("invalid signals, duplicate event IDs, and early conclusion cannot produce completion", () => {
  let state = started();
  const concern = { kind: "objection", area: "security", concern: "Data handling is unclear" };
  state = meetingReducer(state, { type: "MEETING_SIGNAL", signal: concern, event: event("same", "executive-objection-raised", "executive-tool", "executive") });
  const duplicate = meetingReducer(state, { type: "MEETING_SIGNAL", signal: concern, event: event("same", "executive-objection-raised", "executive-tool", "executive") });
  assert.equal(duplicate.eventLog.length, state.eventLog.length);
  assert.equal(duplicate.concerns.length, 1);
  assert.equal(canApplyMeetingSignal(state, { kind: "conclusion", takeaway: "done" }), false);
  const unchanged = meetingReducer(state, { type: "MEETING_SIGNAL", signal: { kind: "conclusion", takeaway: "done" }, event: event("too-early", "conclusion-signalled", "executive-tool", "executive") });
  assert.equal(unchanged.phase, "executive-objections");
});

test("objective and focus updates are logged; a new run resets events and timer", () => {
  let state = started();
  state = meetingReducer(state, { type: "OBJECTIVE_CHANGED", objective: "safe-scope", event: event("obj1", "objective-changed", "presenter", "presenter") });
  state = meetingReducer(state, { type: "FOCUS_CHANGED", focus: "security", event: event("focus1", "focus-changed", "presenter", "presenter") });
  assert.equal(state.objective, "safe-scope");
  assert.equal(state.focus, "security");
  assert.equal(state.eventLog.length, 4);
  state = meetingReducer(state, { type: "SESSION_ENDED", reason: "close_requested", userInitiated: true, event: event("ended", "session-ended", "sdk") });
  state = meetingReducer(state, { type: "START_REQUESTED", sessionId: "run-c" });
  assert.equal(state.phase, "setup");
  assert.equal(state.sessionId, "run-c");
  assert.equal(state.eventLog.length, 0);
  assert.equal(state.remainingSeconds, MEETING_LIMIT_SECONDS);
  assert.equal(state.objective, "safe-scope");
});

test("remaining time follows SDK anchor and local clock without driving meeting phases", () => {
  let state = started();
  state = meetingReducer(state, { type: "TIME_REMAINING", seconds: 210, at: 11000, event: event("time1", "time-remaining", "sdk") });
  state = meetingReducer(state, { type: "CLOCK_TICK", now: 16000 });
  assert.equal(state.remainingSeconds, 205);
  assert.equal(state.phase, "initial-pitch");
});

test("transcript correction replaces referenced event and duplicate completion is ignored", () => {
  let state = started();
  const first = { id: "turn-1", speaker: "user", text: "We have a target.", completed: true, interrupted: false, replacesEventId: null };
  state = meetingReducer(state, { type: "TURN_COMPLETED", turn: first, event: event("log-1", "transcript-turn-completed", "sdk", "presenter") });
  const corrected = { ...first, id: "turn-2", text: "We have a measured target.", replacesEventId: "turn-1" };
  state = meetingReducer(state, { type: "TURN_COMPLETED", turn: corrected, event: event("log-2", "transcript-turn-completed", "sdk", "presenter") });
  assert.equal(state.turns.length, 1);
  assert.equal(state.turns[0].text, "We have a measured target.");
  const duplicate = meetingReducer(state, { type: "TURN_COMPLETED", turn: corrected, event: event("log-2", "transcript-turn-completed", "sdk", "presenter") });
  assert.equal(duplicate.eventLog.length, state.eventLog.length);
});
