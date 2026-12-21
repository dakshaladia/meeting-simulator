import test from "node:test";
import assert from "node:assert/strict";
import { completedTranscriptCount, createTranscriptAssembler } from "../src/transcript.ts";

test("full user transcript and completed assistant output remain exact and ordered", () => {
  const turns = [];
  const partials = [];
  const t = createTranscriptAssembler((x) => partials.push(x), (x) => turns.push(x), "run-a:");
  t.handle({ type: "session.input_transcript.delta", delta: "We'll measure ", event_id: "u-d1" });
  assert.equal(turns.length, 0);
  t.handle({ type: "session.input_transcript.done", transcript: "We'll measure pull request cycle time.", event_id: "u1" });
  t.handle({ type: "session.output_transcript.delta", delta: "How will you control review risk?", event_id: "a-d1" });
  t.handle({ type: "session.output_audio.done", reason: "completed", event_id: "a1" });
  assert.deepEqual(turns.map(({ speaker, text, status }) => [speaker, text, status]), [
    ["user", "We'll measure pull request cycle time.", "completed"],
    ["assistant", "How will you control review risk?", "completed"],
  ]);
  assert.equal(turns[0].id, "run-a:u1");
  assert.ok(partials.some((turn) => turn.text === ""), "completed buffers are cleared from the partial view");
});

test("duplicate delta and completion event IDs do not duplicate transcript text or turns", () => {
  const turns = [];
  const partials = [];
  const t = createTranscriptAssembler((turn) => partials.push(turn), (turn) => turns.push(turn));
  t.handle({ type: "session.input_transcript.delta", delta: "Build ", event_id: "user-delta-1" });
  t.handle({ type: "session.input_transcript.delta", delta: "Build ", event_id: "user-delta-1" });
  t.handle({ type: "session.input_transcript.done", transcript: "Build time is a hypothesis.", event_id: "user-done-1" });
  t.handle({ type: "session.input_transcript.done", transcript: "Build time is a hypothesis.", event_id: "user-done-1" });
  t.handle({ type: "session.output_transcript.delta", delta: "Show me the baseline.", event_id: "assistant-delta-1" });
  t.handle({ type: "session.output_transcript.delta", delta: "Show me the baseline.", event_id: "assistant-delta-1" });
  t.handle({ type: "session.output_audio.done", reason: "completed", event_id: "assistant-done-1" });
  t.handle({ type: "session.output_audio.done", reason: "completed", event_id: "assistant-done-1" });
  assert.equal(turns.length, 2);
  assert.equal(turns[1].text, "Show me the baseline.");
  assert.equal(partials.at(-1).text, "");
});

test("late user correction replaces its referenced turn without erasing a newer partial", () => {
  const turns = [];
  const partials = [];
  const t = createTranscriptAssembler((turn) => partials.push(turn), (turn) => turns.push(turn), "run-c:");
  t.handle({ type: "session.input_transcript.done", transcript: "Use the west repository.", event_id: "user-a" });
  t.handle({ type: "session.output_transcript.delta", delta: "Which repository?", event_id: "assistant-delta" });
  t.handle({ type: "session.output_audio.done", reason: "completed", event_id: "assistant-audio" });
  t.handle({ type: "session.input_transcript.delta", delta: "Next,", event_id: "next-user-delta" });
  t.handle({ type: "session.input_transcript.done", transcript: "Use the east repository.", event_id: "user-b", replaces_event_id: "user-a" });
  assert.equal(turns[0].text, "Use the west repository.");
  assert.equal(turns[2].text, "Use the east repository.");
  assert.equal(turns[2].replacesEventId, "run-c:user-a");
  assert.equal(partials.at(-1).text, "Next,", "a late correction must not clear the current partial utterance");
  t.handle({ type: "session.input_transcript.done", transcript: "Next, test only the approved repo.", event_id: "user-c" });
  assert.equal(turns[3].text, "Next, test only the approved repo.");
});

test("assistant completion distinguishes completed, interrupted, revised, and empty endings", () => {
  const turns = [];
  const partials = [];
  const t = createTranscriptAssembler((turn) => partials.push(turn), (turn) => turns.push(turn));
  t.handle({ type: "session.output_transcript.delta", delta: "Partial answer.", event_id: "out-1" });
  t.handle({ type: "session.output_audio.done", reason: "interrupted", event_id: "end-1" });
  t.handle({ type: "session.output_transcript.delta", delta: "Revised answer.", event_id: "out-2" });
  t.handle({ type: "session.output_audio.done", reason: "revised", event_id: "end-2" });
  t.handle({ type: "session.output_transcript.delta", delta: "Final answer.", event_id: "out-3" });
  t.handle({ type: "session.output_audio.done", reason: "completed", event_id: "end-3" });
  t.handle({ type: "session.output_audio.done", reason: "completed", event_id: "empty-end" });
  t.handle({ type: "session.output_transcript.delta", delta: "New response.", event_id: "out-5" });
  t.handle({ type: "session.output_audio.done", reason: "completed", event_id: "end-5" });
  assert.deepEqual(turns.map((turn) => [turn.status, turn.completed, turn.interrupted]), [
    ["interrupted", false, true], ["revised", false, false], ["completed", true, false], ["completed", true, false],
  ]);
  assert.equal(turns[3].text, "New response.", "an empty completion cleared the previous pending buffer");
  assert.equal(completedTranscriptCount(turns), 2, "only fully completed user/assistant turns count as completed");
  assert.equal(partials.at(-1).text, "");
});

test("clear drops partial buffers so later session content cannot inherit stale text", () => {
  const turns = [];
  const partials = [];
  const t = createTranscriptAssembler((turn) => partials.push(turn), (turn) => turns.push(turn), "run-one:");
  t.handle({ type: "session.output_transcript.delta", delta: "unfinished", event_id: "old-delta" });
  t.clear();
  t.handle({ type: "session.output_transcript.delta", delta: "new", event_id: "new-delta" });
  t.handle({ type: "session.output_audio.done", reason: "completed", event_id: "new-end" });
  assert.equal(turns.length, 1);
  assert.equal(turns[0].text, "new");
  assert.equal(partials.at(-1).text, "");
});
