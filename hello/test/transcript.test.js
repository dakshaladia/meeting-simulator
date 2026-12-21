import test from "node:test";
import assert from "node:assert/strict";
import { createTranscriptAssembler } from "../src/transcript.ts";

test("completed turns preserve exact transcript text and order; partials are not committed", () => {
  const turns = [];
  const partials = [];
  const t = createTranscriptAssembler((x) => partials.push(x), (x) => turns.push(x));
  t.handle({ type: "session.input_transcript.delta", delta: "We'll measure " });
  assert.equal(turns.length, 0);
  t.handle({ type: "session.input_transcript.done", transcript: "We'll measure pull request cycle time.", event_id: "u1" });
  t.handle({ type: "session.output_transcript.delta", delta: "How will you control review risk?" });
  t.handle({ type: "session.output_audio.done", reason: "completed", event_id: "a1" });
  assert.deepEqual(turns.map(({ speaker, text }) => [speaker, text]), [
    ["user", "We'll measure pull request cycle time."],
    ["assistant", "How will you control review risk?"],
  ]);
  assert.equal(turns[0].id, "u1");
  assert.ok(partials.length > 0);
});

test("empty and interrupted output does not invent a completed assistant turn", () => {
  const turns = [];
  const t = createTranscriptAssembler(() => {}, (x) => turns.push(x));
  t.handle({ type: "session.output_transcript.delta", delta: "Need evidence" });
  t.handle({ type: "session.output_audio.done", reason: "interrupted" });
  assert.equal(turns[0].text, "Need evidence");
  assert.equal(turns[0].completed, false);
  assert.equal(turns[0].interrupted, true);
  t.handle({ type: "session.output_audio.done", reason: "completed" });
  assert.equal(turns.length, 1);
});
