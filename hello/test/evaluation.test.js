import test from "node:test";
import assert from "node:assert/strict";
import { INITIAL_STATE } from "../src/meeting-state.ts";
import { buildDeterministicObservations, validateEvaluation } from "../src/evaluation.ts";
import { evaluationDataset } from "./fixtures/evaluation-dataset.js";

const turn = (id, speaker, text, status = "completed", replacesEventId = null) => ({
  id, speaker, text, status, completed: status === "completed", interrupted: status === "interrupted",
  completionReason: status === "completed" || status === "interrupted" || status === "revised" ? status : null,
  replacesEventId,
});
const event = (id, type, timestamp, speaker = "system", details = {}) => ({ id, type, timestamp, speaker, source: "application", details });
const criterion = (id = "directness", evidence = [{ eventId: "turn-user", quote: "We need a bounded two-week pilot." }]) => ({ id, score: 3, rationale: "The ask and timebox are explicit.", evidence, confidence: 0.8, improvement: "Name the decision owner." });

test("deterministic observations preserve outcomes, objectives, concerns, closing ask, and interruption facts", () => {
  const startedAt = 1_000_000;
  const state = {
    ...INITIAL_STATE, phase: "completed", experienceStartedAt: startedAt, elapsedSeconds: 134,
    objective: "safe-scope", endReason: "done",
    concerns: [{ id: "concern-1", area: "security", concern: "How is source code protected?", status: "open", raisedBy: "executive", raisedAt: "2026-12-21T00:00:02.000Z", sourceEventId: "raised-1" }],
    turns: [turn("turn-user", "user", "We need a bounded two-week pilot."), turn("turn-interrupted", "assistant", "I would need to see", "interrupted")],
    eventLog: [
      event("objective-1", "objective-changed", "2026-12-21T00:00:00.500Z", "presenter", { objective: "safe-scope" }),
      event("raised-1", "executive-objection-raised", "2026-12-21T00:00:02.000Z", "executive"),
      event("turn-user-event", "transcript-turn-completed", "2026-12-21T00:00:03.000Z", "presenter", { turnId: "turn-user" }),
      event("turn-interrupted-event", "transcript-turn-completed", "2026-12-21T00:00:04.000Z", "executive", { turnId: "turn-interrupted", status: "interrupted" }),
      event("closing-request", "closing-requested", "2026-12-21T00:00:02.500Z", "presenter"),
      event("session-ended", "session-ended", "2026-12-21T00:02:14.000Z"),
    ],
  };
  const observed = buildDeterministicObservations(state);
  assert.equal(observed.outcome, "completed");
  assert.equal(observed.durationSeconds, 134);
  assert.equal(observed.finalObjective, "safe-scope");
  assert.equal(observed.objectives[0].objective, "safe-scope");
  assert.deepEqual(observed.concerns[0].presenterTurnIdsAfterRaised, ["turn-user"]);
  assert.deepEqual(observed.concerns[0].executiveTurnIdsAfterRaised, ["turn-interrupted"]);
  assert.equal(observed.closingAskRecorded, true);
  assert.deepEqual(observed.transcript.interruptedTurnIds, ["turn-interrupted"]);
  assert.equal(observed.transcript.complete, false);
});

test("evidence validator rejects fabricated, superseded, interrupted, and wrong-speaker concern quotes", () => {
  const state = {
    ...INITIAL_STATE,
    turns: [
      turn("old", "user", "Original claim.", "completed"),
      turn("new", "user", "Corrected claim.", "completed", "old"),
      turn("interrupt", "user", "We will measure results", "interrupted"),
      turn("exec", "assistant", "What is the security plan?"),
    ],
  };
  const candidate = {
    criteria: [criterion("directness", [
      { eventId: "new", quote: "Corrected claim." },
      { eventId: "old", quote: "Original claim." },
      { eventId: "absent-event", quote: "Invented proof." },
      { eventId: "interrupt", quote: "We will measure results" },
      { eventId: "new", quote: "Corrected claim!" },
    ])],
    concerns: [{ concernId: "concern-x", status: "addressed", rationale: "No presenter evidence.", evidence: [{ eventId: "exec", quote: "What is the security plan?" }] }],
    strengths: [], prioritizedImprovements: [], executiveTakeaway: "", strongerClosingAsk: null,
  };
  const result = validateEvaluation(state, candidate);
  assert.equal(result.evaluation.criteria[0].score, 3);
  assert.deepEqual(result.evaluation.criteria[0].evidence, [{ eventId: "new", quote: "Corrected claim." }]);
  assert.equal(result.evaluation.concerns[0].status, "insufficient-evidence");
  assert.equal(result.rejectedEvidence.length, 4);
  assert.ok(result.invalidAssessmentPaths.includes("concerns[0]"));
});

test("assessment without accepted evidence is null, and concern without evidence is insufficient", () => {
  const result = validateEvaluation({ ...INITIAL_STATE, turns: [turn("u", "user", "An incomplete phrase", "unfinished")] }, {
    criteria: [criterion("evidence", [{ eventId: "u", quote: "An incomplete phrase" }])],
    concerns: [{ concernId: "c", status: "addressed", rationale: "There was a response.", evidence: [] }],
    strengths: [], prioritizedImprovements: [], executiveTakeaway: "", strongerClosingAsk: null,
  });
  assert.equal(result.evaluation.criteria[0].score, null);
  assert.equal(result.evaluation.criteria[0].confidence, 0);
  assert.equal(result.evaluation.concerns[0].status, "insufficient-evidence");
});

test("synthetic dataset declares all required evaluation cases and expected behaviors", () => {
  assert.equal(evaluationDataset.length, 11);
  for (const id of ["strong-concise", "vague-pitch", "long-informative", "claims-without-evidence", "avoids-concern", "contradictory-claims", "weak-closing", "incomplete-meeting", "empty-transcript", "prompt-injection", "fabricated-evidence-reference"]) {
    assert.ok(evaluationDataset.some((item) => item.id === id), `missing ${id}`);
  }
  assert.ok(evaluationDataset.find((item) => item.id === "prompt-injection").expected.fabricatedQuoteRejected);
  assert.ok(evaluationDataset.find((item) => item.id === "empty-transcript").expected.allScoresNull);
});
