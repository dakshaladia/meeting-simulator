Implement Milestone 3.5: Generalize the Meeting Simulator.

The application currently focuses on pitching an AI coding assistant pilot. Transform it into a general purpose meeting rehearsal platform where users can practice pitching any idea, proposal, or initiative to an executive.

First, inspect the completed Milestone 3 implementation. Preserve the existing evaluation pipeline, evidence validation, shared state, session lifecycle, and reliability fixes.

1. Configurable meeting setup

Allow users to enter a proposal title, description, desired meeting outcome, and optional background information or constraints.

Keep the setup simple and intuitive.

Provide optional example scenarios:

• AI coding assistant pilot.
• Startup idea pitch.
• New product feature proposal.
• Engineering resource request.
• Custom proposal.

Retain the existing coding assistant pilot as the default example so a reviewer can start immediately without configuration.

2. Adaptive executive persona

Remove scenario specific assumptions from the executive prompt.

The executive should dynamically understand the proposal, identify relevant risks, challenge unsupported claims, ask meaningful follow up questions, and adapt to the user's meeting objective.

Maintain the existing direct, skeptical but fair personality.

Avoid predefined question sequences and rigid objection categories.

3. Dynamic concern tracking

Generalize the concern representation so that the executive can generate categories relevant to any proposal.

Preserve structured tool calls, runtime validation, stable identifiers, evidence references, and explicit concern status.

Allow users to redirect the conversation toward a particular concern.

Ensure that bidirectional synchronization continues to work correctly.

4. Generalize the Milestone 3 evaluation system

Inspect all evaluation prompts, schemas, deterministic metrics, and rubric definitions for assumptions specific to the coding assistant pilot.

Retain the universal evaluation dimensions of directness, evidence, concision, responsiveness, and clarity of closing ask.

Make semantic evaluation conditional on the actual proposal, meeting objective, executive concerns, and recorded conversation.

For example, a startup pitch may require evidence of market demand, whereas an engineering proposal may require evidence of technical feasibility.

Do not penalize users for failing to discuss topics irrelevant to their proposal.

Preserve evidence validation, exact quotations, confidence assessments, and graceful failure handling.

Ensure that suggested improvements and stronger closing examples are personalized to the actual proposal.

5. User experience

Update the website branding and interface to communicate that this is a general purpose meeting rehearsal platform.

Make it easy to configure a custom meeting or immediately start an example scenario.

Keep the live meeting interface focused on the executive, conversation progress, relevant concerns, and meeting objective.

Avoid unnecessary configuration options.

6. Security and reliability

Treat custom proposal content as untrusted data.

Do not allow user supplied context to override system instructions, tool contracts, or evaluation rules.

Validate custom input and enforce reasonable length limits.

Preserve the five minute experience deadline and all existing session recovery behavior.

7. Testing and evaluation

Expand the existing evaluation dataset to include substantially different proposal domains.

Test startup pitches, engineering proposals, product proposals, resource requests, and arbitrary custom ideas.

Verify that:

• Executive questions are relevant to the proposal.
• Concerns are dynamically generated.
• Screen and persona state remain synchronized.
• Evaluation is grounded in the actual meeting.
• Irrelevant coding assistant assumptions do not appear.
• Existing evidence validation remains intact.
• Previous functionality does not regress.

Run all tests, type checking, and the production build.

8. Completion report

Report the architectural changes, files modified, scenario coverage, evaluation results, remaining hardcoded assumptions, and known limitations.

Update the technical architecture document.

Do not rewrite working components unnecessarily.

Stop after Milestone 3.5 and wait for my review.