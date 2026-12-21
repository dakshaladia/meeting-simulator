# Assignment review · documentation branch

Baseline b2a2836. [Root assignment](../README.md) matches the initial commit. Compare the emailed brief page before sign-off; it wins any conflict. Checked items below mean source inspection only. Every empty box requires evidence on the release candidate. No live runs, build, deployment or grades are asserted here.

## Scope and gates

- [x] Nuance Live executive pitch rehearsal. Treat as the permitted **alternative** unless the team chooses a specific track. [Draft rationale](notes.md) needs owner confirmation. Teach would require one skill and a truthful independent attempt, Make a shared visible artifact with attribution, Play a live performance/game with fair judgments per move and visible result within five minutes. Do not claim these on meeting completion alone.
- [ ] Cold adult English speaker, ordinary laptop mic, built-in camera, hands and pen/paper at most. No briefing or extra equipment. Camera input disabled in token configuration. If enabled later, ask before showing hands or paper. Observe one deliberate weak or rejected answer in a later run. Show progress and a truthful outcome even when the pitch fails.
- [ ] **Rule 1, mandatory.** On HTTPS, passcode before Start. Time every open question including follow-ups and every task at ~30 s each or the shorter allowance. Reach a meaningful ending by 5:00 from click including connection. For a slight overrun repeat once and retain both times. An incomplete timeout is a miss.
- [x] Rule 2 paths in hello/src/conversation.ts, meeting-state.ts and App.tsx include objective/focus context and tool-driven topic, concern and phase changes.
- [ ] **Rule 2, mandatory.** Observe Alex respond to a silent UI change and a spoken exchange change the UI beyond transcript. Confirm state and outcome agree through closing.
- [ ] **Rule 3, scored gate.** Record separate passes for mic refusal, double open, pre-Start idle, talking over Alex and lost connection. At least 3/5 must hold. Also check capacity refusal and early API end separately. Require plain visible cause or honest uncertainty, next step and usable recovery without console access. [Run protocol](voice.md).
- [x] hello/src/server/token-route.js uses a server bearer key for POST to session-tokens. Browser requests a token from the local route.
- [ ] **Rule 4, mandatory.** Verify key stays server-only across dev, production, browser assets/network, logs, Git history and all submitted files. Review upstream errors and warnings for accidental disclosures.
- [ ] **Mandatory deliverables.** Complete [release checklist](release.md), [one-page decisions and DX](notes.md), [all sessions](sessions.md) and [continuous demo](demo.md). Root templates are unfinished and no demo is tracked at baseline.

## Scorecard for each of two independent reviews

Assign 1–4 per row with observed evidence. Require T and A each ≥3, at least one of them 4, no score below 2, and 3T + 3A + 2E + 2R + 2X ≥40/48. One high-weight 4 and all other 3s gives 39. Aim for a second 4. Gate failures override scores.

| Area | Risk at baseline | Evidence to collect |
|---|---|---|
| Taste T | Five potential concern areas can crowd out listening or closing. | Time silence, interruptions, repeated questions and redirects. Watch for one relevant question at a time and room for a considered reply. |
| Ambition A | A generic interviewer could work in text. | Show the moment a live interruption, visible reaction and changed objective alter the next challenge. Verify the face contributes to turn-taking. |
| Engineering E | Timing and event ordering can falsely imply completion. Evaluation helpers exist in evaluation.ts but App.tsx has no evaluation display and renders concerns Open. | Trace session lifecycle, late events and reset, actual final utterance plus conclusion signal in either order, malformed/out-of-phase tools, duplicate calls, refusal propagation and repeatable deploy. Review and run hello/test against final changes. Timers may bound time, never certify success. |
| Robustness R | Token handler maps upstream refusals to generic 502. Queues, abrupt disconnects and absent results may strand users. | Record exact page messages, fresh retry, media cleanup and absence of stale evidence in each fault case. |
| Explanation X | Templates and planned hosting cannot substantiate a release. | Verify URL, hash, rollback, costs, agent mistake and specific DX evidence against actual records. |

## Operating constraints to verify

- [ ] Read [Safety](https://docs.nuancelabs.ai/safety) and [AUP](https://app.nuancelabs.ai/acceptable-use) before live work. Keep adult skill practice fictional. Exclude medical, mental health, legal, financial and religious guidance, romance, human or real entity impersonation, password/card requests and phone numbers in tool results. Ask the sender about uncertainty. Never probe prompt review.
- [ ] Mint on demand. Start within 60 s of issuance, one conversation per token. Provider's 20-minute maximum does not extend the assignment clock. Check usage only server-side if needed.
- [ ] Reply to the brief sender for key refusal/pause, limiting, outage or starts blocked over 30 minutes. Record lost time and confirm any extension on the form. Prioritize live practice. Prepare to walk through the repo and continue building for ~45 minutes if invited.
