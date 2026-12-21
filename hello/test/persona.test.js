import test from "node:test";
import assert from "node:assert/strict";
import { FOCUS, OBJECTIVES, focusContext, objectiveContext } from "../src/persona.js";
import { MEETING_TOOLS } from "../src/meeting-tools.js";

const supportedFocus = {
  productivity: "productivity evidence",
  quality: "code quality and review risk",
  cost: "pilot cost and developer time",
  security: "security, data access, and code handling",
  "success-criteria": "success criteria and stop/go decision",
};

for (const [focus, expected] of Object.entries(supportedFocus)) {
  test(`focus context maps ${focus} to its own persona concern`, () => {
    assert.equal(FOCUS[focus], expected);
    assert.ok(focusContext(focus).includes(expected));
  });
}

test("persona, UI-level objective values, and tool topic parameters share the supported vocabulary", () => {
  const focusKeys = Object.keys(FOCUS).sort();
  assert.deepEqual(focusKeys, Object.keys(supportedFocus).sort());
  const objectionAreas = MEETING_TOOLS.find((tool) => tool.name === "raise_executive_objection").parameters.properties.area.enum.slice().sort();
  const topicAreas = MEETING_TOOLS.find((tool) => tool.name === "set_discussion_topic").parameters.properties.topic.enum.slice().sort();
  assert.deepEqual(objectionAreas, focusKeys);
  assert.deepEqual(topicAreas, focusKeys);
  assert.deepEqual(Object.keys(OBJECTIVES).sort(), ["pilot-decision", "safe-scope", "success-measure"]);
  for (const objective of Object.keys(OBJECTIVES)) assert.ok(objectiveContext(objective).includes(OBJECTIVES[objective]));
});
