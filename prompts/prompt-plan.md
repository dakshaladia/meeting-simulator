You are a senior product engineer helping me build a meeting simulator.

We are building a Meeting Simulator. The user rehearses pitching an idea to a busy executive played by an AI voice agent. The executive is direct, time constrained, skeptical but fair, and expects concise, evidence backed answers. After the conversation, the app produces a debrief with recorded outcomes, rubric based assessment, and supporting quotes from the actual conversation transcript.

My priorities, in order, are:
1. A working end to end voice conversation.
2. Reliable state management and failure handling.
3. An evidence grounded evaluation.
4. A clean, usable interface.
5. A polished submission and demo.

Before writing or modifying any code:

1. Inspect the entire existing project structure and identify the framework, entry points, scripts, dependencies, and current implementation. You can read the docs at https://developer.nuance.com/live/docs/introduction/getting-started/
2. Read the actual assignment requirements and identify every mandatory deliverable.
3. Inspect the installed Nuance Live SDK and starter examples. Verify the real API methods, authentication flow, session lifecycle, event callbacks, transcript access, and error handling. Never invent an API.
4. Identify which requirements are already implemented and which are missing.
5. Propose a minimal architecture, a staged implementation plan, and a test plan.
6. Identify technical risks that could prevent a working demo.

Keep the scope appropriate for a first version. Do not add accounts, databases, multiple agents, company integrations, or unnecessary abstractions.

Return a concise implementation plan, the important files involved, and the highest risk unknowns. Do not edit files yet. 