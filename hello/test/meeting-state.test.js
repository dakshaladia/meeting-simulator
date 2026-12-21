import test from "node:test";
import assert from "node:assert/strict";
import { CONVERSATION_BUDGET_SECONDS, EXPERIENCE_LIMIT_SECONDS, INITIAL_STATE, canApplyMeetingSignal, meetingReducer } from "../src/meeting-state.ts";

const event = (id, type, source = "application", speaker = "system", details = {}) => ({ id, type, source, speaker, details, timestamp: "2026-12-21T00:00:00.000Z" });
const started = () => {
  let state = meetingReducer(INITIAL_STATE, { type: "START_REQUESTED", sessionId: "run-a", at: 1000 });
  state = meetingReducer(state, { type: "SDK_STATE", state: "connected", event: event("run-a:connected", "connection-state-changed", "sdk") });
  state = meetingReducer(state, { type: "SESSION_STARTED", at: 1000, event: event("run-a:started", "session-started", "sdk") });
  return state;
};
const closingReady = () => {
  let state = meetingReducer(started(), { type: "MEETING_SIGNAL", signal: { kind: "closing" }, event: event("closing-request", "closing-requested", "executive-tool", "executive") });
  state = meetingReducer(state, { type: "TURN_COMPLETED", turn: { id: "closing-user", speaker: "user", text: "Approve a bounded two-week pilot.", completed: true, interrupted: false, replacesEventId: null }, event: event("closing-user-log", "transcript-turn-completed", "sdk", "presenter") });
  return state;
};
const conclusion = (id = "conclusion-1") => ({ type: "MEETING_SIGNAL", signal: { kind: "conclusion", takeaway: "The presenter requested a scoped decision." }, event: event(id, "conclusion-signalled", "executive-tool", "executive") });
const finalResponse = ({ completed = true, interrupted = false, id = "closing-exec" } = {}) => ({ type: "TURN_COMPLETED", turn: { id, speaker: "assistant", text: "I support reviewing the scoped pilot after security approval.", status: interrupted ? "interrupted" : completed ? "completed" : "unfinished", completed, interrupted, completionReason: interrupted ? "interrupted" : completed ? "completed" : null, replacesEventId: null }, event: event(`${id}-log`, "transcript-turn-completed", "sdk", "executive", { turnId: id }) });

test("meeting moves through pitch, objections, follow-up, and closing; conclusion before final response completes", () => {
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
  state = meetingReducer(state, { type: "MEETING_SIGNAL", signal: { kind: "closing" }, event: event("c1", "closing-requested", "executive-tool", "executive") });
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

test("final response before conclusion signal also completes", () => {
  let state = meetingReducer(closingReady(), finalResponse());
  assert.equal(state.phase, "closing-ask");
  assert.equal(state.closingAssistantTurnId, "closing-exec");
  state = meetingReducer(state, conclusion());
  assert.equal(state.phase, "completed");
  assert.equal(state.conclusionPending, false);
  assert.equal(state.eventLog.filter((item) => item.type === "meeting-completed").length, 1);
});

test("interrupted or unfinished final response cannot complete even if conclusion is signalled", () => {
  let state = meetingReducer(closingReady(), finalResponse({ id: "earlier-complete-response" }));
  state = meetingReducer(state, { type: "TURN_PARTIAL", turn: { speaker: "assistant", text: "A new response has begun" } });
  assert.equal(state.closingAssistantTurnId, null, "a later assistant response invalidates the earlier candidate");
  state = meetingReducer(state, conclusion());
  assert.equal(state.phase, "closing-ask");
  state = meetingReducer(state, finalResponse({ completed: false, interrupted: true, id: "interrupted-final-response" }));
  assert.equal(state.phase, "closing-ask");
  assert.equal(state.closingAssistantTurnId, null);
  assert.equal(state.conclusionPending, true);
  assert.equal(state.eventLog.some((item) => item.type === "meeting-completed"), false);
});

test("duplicate conclusion signals are ignored while pending and after completion", () => {
  let state = meetingReducer(closingReady(), conclusion("conclusion-first"));
  const duplicatePending = meetingReducer(state, conclusion("conclusion-duplicate"));
  assert.equal(duplicatePending.eventLog.filter((item) => item.type === "conclusion-signalled").length, 1);
  state = meetingReducer(state, finalResponse());
  state = meetingReducer(state, conclusion("conclusion-after-completion"));
  assert.equal(state.phase, "completed");
  assert.equal(state.eventLog.filter((item) => item.type === "conclusion-signalled").length, 1);
  assert.equal(state.eventLog.filter((item) => item.type === "meeting-completed").length, 1);
});

test("conclusion is premature before a valid closing ask or before the presenter states it", () => {
  let state = started();
  assert.equal(canApplyMeetingSignal(state, { kind: "conclusion", takeaway: "done" }), false);
  state = meetingReducer(state, { type: "MEETING_SIGNAL", signal: { kind: "closing" }, event: event("closing-without-user", "closing-requested", "executive-tool", "executive") });
  assert.equal(canApplyMeetingSignal(state, { kind: "conclusion", takeaway: "done" }), false);
  state = meetingReducer(state, conclusion("invalid-conclusion"));
  assert.equal(state.phase, "closing-ask");
  assert.equal(state.eventLog.some((item) => item.id === "invalid-conclusion"), false);
});

test("connection state is independent from meeting phase and early end is incomplete", () => {
  let state = meetingReducer(INITIAL_STATE, { type: "START_REQUESTED", sessionId: "run-b", at: 1000 });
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
  state = meetingReducer(state, { type: "START_REQUESTED", sessionId: "run-c", at: 2000 });
  assert.equal(state.phase, "setup");
  assert.equal(state.sessionId, "run-c");
  assert.equal(state.eventLog.length, 0);
  assert.equal(state.remainingSeconds, EXPERIENCE_LIMIT_SECONDS);
  assert.equal(state.objective, "safe-scope");
});

test("custom proposal-specific concern categories synchronize into meeting state", () => {
  let state = meetingReducer(INITIAL_STATE, { type: "START_REQUESTED", sessionId: "custom-topic", at: 1_000 });
  state = meetingReducer(state, { type: "SESSION_STARTED", at: 1_001, event: event("custom-start", "session-started", "sdk", "system") });
  state = meetingReducer(state, { type: "MEETING_SIGNAL", signal: { kind: "objection", area: "market demand", concern: "What evidence shows buyers will pay?" }, event: event("market-concern", "executive-objection-raised", "executive", "executive-tool") });
  assert.equal(state.currentTopic, "market demand");
  assert.equal(state.concerns[0].area, "market demand");
  assert.equal(state.concerns[0].status, "open");
});

test("slow connection and queue time count against the single Start-anchored five-minute deadline", () => {
  let state = meetingReducer(INITIAL_STATE, { type: "START_REQUESTED", sessionId: "slow-run", at: 1000 });
  state = meetingReducer(state, { type: "SDK_STATE", state: "queued", event: event("queued", "connection-state-changed", "sdk") });
  state = meetingReducer(state, { type: "CLOCK_TICK", now: 61000 });
  assert.equal(state.phase, "setup");
  assert.equal(state.remainingSeconds, 240);
  assert.equal(state.conversationRemainingSeconds, CONVERSATION_BUDGET_SECONDS - 60);
  state = meetingReducer(state, { type: "CLOCK_TICK", now: 299000 });
  assert.equal(state.phase, "setup", "the entire experience budget includes connection and queueing");
  assert.equal(state.remainingSeconds, 2);
  assert.equal(state.conversationRemainingSeconds, 2);
  state = meetingReducer(state, { type: "CLOCK_TICK", now: 301000 });
  assert.equal(state.phase, "incomplete");
  assert.equal(state.experienceExpired, true);
  assert.equal(state.remainingSeconds, 0);
  assert.ok(state.eventLog.some((item) => item.type === "experience-expired"));
});

test("normal and early completion preserve the one authoritative experience deadline", () => {
  let state = meetingReducer(closingReady(), conclusion());
  state = meetingReducer(state, finalResponse());
  assert.equal(state.phase, "completed", "a valid early meeting completion is preserved");
  state = meetingReducer(state, { type: "TIME_REMAINING", seconds: 8, event: event("sdk-time", "time-remaining", "sdk") });
  assert.equal(state.remainingSeconds, EXPERIENCE_LIMIT_SECONDS, "SDK session timing does not reset or replace the experience deadline");
  state = meetingReducer(state, { type: "CLOCK_TICK", now: 31000 });
  assert.equal(state.remainingSeconds, 270);
  assert.equal(state.conversationRemainingSeconds, 270);
  state = meetingReducer(state, { type: "CLOCK_TICK", now: 221000 });
  assert.equal(state.phase, "completed");
  assert.equal(state.remainingSeconds, 80);
});

test("completion near the five-minute deadline keeps the same remaining experience time", () => {
  let state = meetingReducer(closingReady(), conclusion());
  state = meetingReducer(state, finalResponse());
  state = meetingReducer(state, { type: "CLOCK_TICK", now: 251000 });
  assert.equal(state.phase, "completed");
  assert.equal(state.remainingSeconds, 50);
  assert.equal(state.conversationRemainingSeconds, 50);
});

test("the full experience deadline ends unfinished conversation honestly", () => {
  let state = meetingReducer(INITIAL_STATE, { type: "START_REQUESTED", sessionId: "deadline", at: 5000 });
  state = meetingReducer(state, { type: "SESSION_STARTED", at: 6500, event: event("deadline-started", "session-started", "sdk") });
  state = meetingReducer(state, { type: "CLOCK_TICK", now: 305000 });
  assert.equal(state.phase, "incomplete");
  assert.equal(state.connection, "connected", "meeting expiry and transport cleanup are separate states");
  assert.equal(state.remainingSeconds, 0);
  assert.match(state.message, /five-minute/i);
});

test("transcript correction replaces referenced event and duplicate completion is ignored", () => {
  let state = started();
  const first = { id: "turn-1", speaker: "user", text: "We have a target.", status: "completed", completed: true, interrupted: false, completionReason: "completed", replacesEventId: null };
  state = meetingReducer(state, { type: "TURN_COMPLETED", turn: first, event: event("log-1", "transcript-turn-completed", "sdk", "presenter", { turnId: "turn-1", status: "completed" }) });
  state = meetingReducer(state, { type: "TURN_PARTIAL", turn: { speaker: "user", text: "A newer partial" } });
  const corrected = { ...first, id: "turn-2", text: "We have a measured target.", replacesEventId: "turn-1" };
  state = meetingReducer(state, { type: "TURN_COMPLETED", turn: corrected, event: event("log-2", "transcript-turn-completed", "sdk", "presenter", { turnId: "turn-2", status: "completed", replacesEventId: "turn-1" }) });
  assert.equal(state.turns.length, 1);
  assert.equal(state.turns[0].text, "We have a measured target.");
  assert.equal(state.eventLog.find((item) => item.id === "log-1").details.supersededByTurnId, "turn-2");
  assert.equal(state.eventLog.find((item) => item.id === "log-2").details.turnId, "turn-2");
  assert.equal(state.activeTurn.text, "A newer partial");
  const duplicate = meetingReducer(state, { type: "TURN_COMPLETED", turn: corrected, event: event("log-2", "transcript-turn-completed", "sdk", "presenter") });
  assert.equal(duplicate.eventLog.length, state.eventLog.length);
});

test("a late correction of an earlier user turn cannot satisfy the closing ask", () => {
  let state = started();
  const earlier = { id: "earlier-user", speaker: "user", text: "My initial pitch.", status: "completed", completed: true, interrupted: false, completionReason: "completed", replacesEventId: null };
  state = meetingReducer(state, { type: "TURN_COMPLETED", turn: earlier, event: event("earlier-user-event", "transcript-turn-completed", "sdk", "presenter", { turnId: earlier.id }) });
  state = meetingReducer(state, { type: "MEETING_SIGNAL", signal: { kind: "closing" }, event: event("exec-asks-close", "closing-requested", "executive-tool", "executive") });
  const corrected = { ...earlier, id: "earlier-user-corrected", text: "My corrected initial pitch.", replacesEventId: earlier.id };
  state = meetingReducer(state, { type: "TURN_COMPLETED", turn: corrected, event: event("earlier-user-correction", "transcript-turn-completed", "sdk", "presenter", { turnId: corrected.id }) });
  assert.equal(state.closingUserTurnCount, 0);
  assert.equal(canApplyMeetingSignal(state, { kind: "conclusion", takeaway: "finished" }), false);
});
