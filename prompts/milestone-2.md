Proceed with Milestone 2: Meeting Simulation and Shared State.

Milestone 1 and the React migration are complete. First inspect the current implementation, review the existing tests, and establish a working baseline. Preserve all existing functionality.

The objective of this milestone is to turn the working voice conversation into a structured, interactive meeting simulator.

**1. Meeting lifecycle and state management**

Use TypeScript and useReducer to maintain a single authoritative source of truth for application state.

Separate connection lifecycle from meeting progression.

Connection states should cover ready, connecting, queued, connected, disconnected, and failed, based on the actual SDK capabilities.

Meeting phases should include:
• Setup
• Initial pitch
• Executive objections
• Follow up discussion
• Closing ask
• Completed
• Incomplete

Define explicit transitions and prevent invalid state changes. Meeting progression should primarily respond to conversation events and user interactions rather than rigid timers.

**2. Executive persona behavior**

The executive should behave like a realistic, busy decision maker evaluating a proposal.

The executive should:
• Ask one focused question at a time.
• Challenge vague or unsupported claims.
• Ask follow up questions based on previous answers.
• Avoid repeating questions that have already been adequately answered.
• Push back when the user gives unnecessarily long or irrelevant answers.
• Acknowledge convincing arguments.
• Adapt to changes in the meeting objective.
• Request a clear closing ask before ending the meeting.

The initial scenario is pitching a two week AI coding assistant pilot. Relevant concerns include productivity, code quality, security, cost, and measurable success criteria.

These concerns should guide the conversation without forcing a predetermined sequence.

**3. Bidirectional shared state**

This is the primary differentiator of the application.

Implement meaningful application to persona communication:
• Meeting objective and proposal context.
• Changes to the meeting objective.
• User requesting to move to the closing discussion.
• Relevant meeting progress and remaining time.

Implement meaningful persona to application communication:
• Concerns raised by the executive.
• Current discussion topic.
• Objections introduced during the conversation.
• Meeting progression and conclusion.

Use verified SDK capabilities for structured communication wherever supported. Do not invent SDK events or rely on fragile keyword matching as the primary mechanism.

Clearly distinguish observed events from inferred outcomes. Do not mark an objection as resolved simply because the user responded to it.

Ensure that state updates do not trigger duplicate persona responses or create feedback loops.

**4. Meeting interface**

Build a functional React interface containing:

• Meeting objective and scenario.
• Executive persona and connection status.
• Current meeting phase.
• Elapsed and remaining meeting time.
• Live conversation transcript.
• Executive concerns and their current status.
• Controls to move toward the closing discussion or end the meeting.

Keep the interface clean and professional. Prioritize usability over decorative elements.

**5. Transcript and event integrity**

Maintain a structured event log with unique event IDs, timestamps, speaker information, event types, and completed transcript text.

Correctly handle partial transcript updates, completed turns, interrupted responses, duplicate events, and session resets.

The event log should provide the foundation for the evaluation system in the next milestone.

**6. Reliability and recovery**

Implement and test:
• Microphone permission denial.
• Repeated Start clicks.
• Idle time before starting.
• Connection loss.
• Capacity refusal.
• User interruption.
• Early meeting termination.
• Starting a new meeting.
• Meeting time limit.

Ensure that the complete experience can reach an ending within five minutes. Reserve sufficient time for the eventual debrief.

Do not present incomplete sessions as successfully completed meetings.

**7. Testing and verification**

Add unit tests for the reducer, state transitions, event processing, transcript reconstruction, and session reset behavior.

Add integration tests for communication between the application and persona using mocked SDK events where appropriate.

Verify the actual voice experience separately. Mocked tests must not be presented as proof that the real SDK integration works.

Follow an iterative engineering loop: implement, test, inspect failures, fix, and repeat.

**Acceptance criteria**

• The executive conducts a coherent and adaptive meeting.
• The application visibly progresses through meeting phases.
• User interactions on the screen influence the executive.
• Conversation events update the application state.
• Executive concerns are tracked without fabricating outcomes.
• Transcript events are captured accurately.
• The meeting reaches a clear ending within the time limit.
• Failure scenarios produce honest and actionable UI states.
• Existing functionality remains intact.
• Tests and production build pass.

Do not implement the full semantic evaluation or scoring system yet. However, identify the proposed evaluation mechanism and ensure that the captured event structure will support it.

At the end, report the architectural decisions, files changed, test results, real session verification, known limitations, remaining risks, and recommended next steps.

Stop after Milestone 2 for my review.