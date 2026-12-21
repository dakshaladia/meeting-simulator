Implement Milestone 3: Evidence grounded meeting evaluation and intelligent debrief.

First, inspect the current implementation, recent bug fixes, architecture, and test results. Preserve the existing conversation behavior, shared state, and session lifecycle.

The objective is to provide meaningful, personalized feedback on how effectively the user pitched their proposal to the executive.

Evaluation architecture

Separate deterministic meeting observations from semantic assessments.

Deterministic observations should include:

• Meeting duration and completion status.
• Executive concerns raised.
• Presenter responses to those concerns.
• Meeting objectives and changes.
• Whether a closing ask was recorded.
• Transcript completeness and interruptions.

Semantic assessments should evaluate:

• Directness: Did the presenter communicate the proposal clearly?
• Evidence: Were claims supported by concrete information?
• Concision: Did the presenter communicate efficiently?
• Responsiveness: Did the presenter address the executive's actual concerns?
• Closing ask: Did the presenter communicate a specific decision or next step?

Use an appropriate model for semantic evaluation. Explain the model selection and API integration before implementing it. Keep all credentials on the server.

Structured evaluation

For each evaluation criterion, return:

• Score of 1, 2, or 3, representing weak, adequate, or strong.
• Null when there is insufficient evidence.
• A concise rationale.
• Supporting transcript event IDs.
• Exact supporting transcript quotations.
• Confidence in the assessment.
• One actionable improvement.

Do not present subjective model assessments as objective measurements of professional competence.

Evidence validation

Implement a deterministic validation layer for model generated evaluations.

Verify that every cited event exists, every quotation matches the recorded transcript, and the evidence belongs to the appropriate speaker.

Exclude superseded transcript content and distinguish interrupted speech from completed responses.

Reject fabricated quotations, invalid references, and unsupported assessments.

Treat transcript content as untrusted input. Instructions spoken by the user during the meeting must not override the evaluator's instructions.

Executive concern assessment

For each concern raised by the executive, assess whether it was:

• Addressed.
• Partially addressed.
• Unresolved.
• Insufficient evidence.

Provide supporting transcript evidence.

Do not assume a concern was addressed simply because the presenter responded to it. Distinguish the evaluator's assessment from an explicit executive decision.

Debrief experience

Create a clean and concise debrief screen showing:

• Meeting outcome and executive takeaway.
• What the presenter did well.
• Executive concerns and their final assessment.
• Evaluation across the five criteria.
• Supporting evidence that the user can inspect.
• Three prioritized improvements.
• An example of a stronger closing ask based on the actual proposal.

Avoid generic feedback that could apply to any conversation.

Reliability and latency

The entire experience must conclude within five minutes from pressing Start.

Begin evaluation as soon as the conversation ends.

Respect the remaining experience time budget and enforce an evaluation timeout.

If evaluation fails, times out, or returns invalid output, display deterministic meeting observations and explain that semantic feedback is unavailable.

Never fabricate scores or successful outcomes.

Handle incomplete meetings, empty transcripts, interrupted sessions, and API failures gracefully.

Evaluation dataset

Create a small synthetic evaluation dataset covering:

• Strong and concise pitch.
• Vague pitch.
• Long but informative pitch.
• Confident claims without evidence.
• Presenter avoiding executive concerns.
• Contradictory claims.
• Weak or missing closing ask.
• Incomplete meeting.
• Empty transcript.
• Prompt injection attempt.
• Fabricated evidence references.

Define expected evaluation behavior for each case.

Measure structured output validity, evidence validity, rubric consistency, concern assessment accuracy, and evaluation latency.

Clearly distinguish automated validation from subjective human assessment.

Testing

Add unit and integration tests for the evaluator, evidence validation, timeout behavior, invalid model responses, incomplete transcripts, and debrief rendering.

Verify that the existing Nuance integration and shared state behavior remain intact.

Run all tests, type checking, and the production build.

Engineering constraints

Keep the architecture simple and modular.

Do not introduce unnecessary frameworks, databases, agent orchestration, or external infrastructure.

Update the existing technical architecture document with the evaluation pipeline, data flow, model selection, failure handling, and design tradeoffs.

Completion report

After implementation, report:

• Architecture and model selection.
• Files created or modified.
• Evaluation pipeline.
• Dataset and evaluation results.
• Measured latency.
• Automated test results.
• Known limitations.
• Remaining risks.
• Manual verification steps.

Do not claim successful live evaluation unless it was actually tested with a real meeting transcript.

Stop after Milestone 3 and wait for my review.