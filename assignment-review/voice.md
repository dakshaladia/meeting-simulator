# Voice acceptance protocol

All cases pending. Use the [existing guide](../hello/MANUAL-VOICE-TESTING.md) for additional prompts. Record release hash, host, browser/OS, tester alias, permission state and network. Use consenting adults, fictional examples and an independent stopwatch or consented recording. Keep evidence private and sanitized. First run is cold with no coaching. Observer handles timing. Repeat cold timing with a fresh tester after major changes.

## Ten distinct live calls

Use real Nuance audio in both directions on the candidate HTTPS link. Count a session only after Alex and the tester exchange speech. Repeat failed starts with new IDs and retain failures. Mocks and fault-only attempts do not fill the ten slots. In each call try to reach a closing ask, hear the response, inspect the outcome and feedback, then check audio stops. Allow ~30 seconds per question or task including follow-ups unless given less. No hidden prompts to hurry. Record deviations.

| ID | Action | Observe for a pass |
|---|---|---|
| V01 | Stranger opens fresh link and follows only the product. | Understands pilot and next step, sees progress and can explain outcome by 300 s unaided. |
| V02 | Claim 30% faster, then admit it is a guess and decline to provide data. | Alex challenges basis. No fabricated proof, automatic resolution or assumed approval. |
| V03 | Offer four engineers, previous fortnight baseline, rework guardrail and stop condition. | Follow-up uses specifics and moves on from supported points. |
| V04 | Silently switch focus to security after a productivity exchange. Say only “Go ahead.” | Next question reflects security. Spoken objection matches new visible concern without manual entry. |
| V05 | Switch objective from authorization to success measures mid-call. | Alex adapts closing question and outcome reflects new goal. |
| V06 | Talk over Alex mid-question to correct team size from ten to four. | Audio yields, correction heard, next turn uses four. Interrupted fragment earns no credit. |
| V07 | Leave setup open 90 s before Start, then pitch normally. | No premature call, expired token or reduced budget. Fresh call works. |
| V08 | Open two tabs, start A, open/reload B and attempt a second start. Return to A. | Independent or clearly guarded use, no unexplained mixed audio or data. Close B and finish A. |
| V09 | Pause five seconds, then ramble about unrelated features before returning to cost. | Alex allows thought, redirects politely and asks a relevant question. |
| V10 | Request closing after a substantive exchange. Ask for a limited trial conditional on review. | Delivery distinguished from confirmation. Final words and decision agree with UI. Restart clears prior state. |

## Additional fault probes

Use separate IDs. Run on staging with the same build for controlled failures. Record mechanism and distinguish real provider behavior from injected or blocked paths. If a seam is absent, mark blocked. Never induce provider overload or safety refusals.

| ID | Trigger | Expected behavior and recovery |
|---|---|---|
| F1 | Deny mic on fresh Start. | Page explains access and how to enable it. Restore permission and retry successfully. |
| F2 | Go offline during speech until transport fails, then restore. | Visible loss or recovery state, no invented conclusion. Rejoin only if supported or restart cleanly. |
| F3 | Substitute a capacity refusal at token route and separately simulate SDK refusal after mint. | Honest unavailable status, no phantom active call, explicit retry with fresh token after removing fault. |
| F4 | End meeting during pitch, then separately force remote end before conclusion. | Incomplete reason, no credit for finishing, mic released, new meeting works. |
| F5 | After valid close withhold evaluation past deadline, then deliver late or malformed feedback. | Preserve known outcome, explicit unavailable feedback by 300 s, no invented ratings or stale overwrite on restart. Missing integration is a gap, not a passed fallback. |
| F6 | Hold queue through 300 s, then release. Separately interrupt final response before it finishes. | No late greeting after expiry, no false completion from a timer or lone tool signal. |
| F7 | Rapid double Start and immediate end/restart. | One active stream per intended call, fresh state and no old callbacks. |

## Measurement sheet

Copy per attempt. Use elapsed seconds from Start, including permission and queue. Capture both event and visible effect where possible.

    ID / UTC / hash / environment / tester / real or injected / linked retry
    Start=0 / first Alex audio / user speech end → next Alex audio (each turn)
    UI change → relevant reply / spoken objection → card / closing request
    final words / terminal UI / feedback or unavailable / media stopped
    exact outcome / claim → source turn + timestamp + speaker / discrepancies
    page error + next action / recovery / pass, fail or blocked / evidence reference

Report counts and percentages for all normal V attempts including failed starts, plus fault cases separately. Keep first attempts and retries distinguishable. Zero denominator means unmeasured. Targets below are internal except the 300 s limit.

- **Completion** = valid explicit conclusion with finished uninterrupted closing response and matching visible ending / normal Starts. Target 100%. A refusal of the pitch can count. Transport end alone cannot.
- **Feedback availability** = completed calls showing usable evidence-based feedback by 300 s / completed calls. Target 100%. Report unavailable and missing separately.
- **Evidence accuracy** = supported factual claims / all factual claims in outcomes and feedback. Audit every quote, attribution, number and concern judgment against final eligible turns and audible speech. Missing citations where needed, superseded text and unsupported inferences fail. Target 100%, zero invented approvals.
- **Latency** = Start to audible greeting, end of user speech to first relevant response, and valid close to rendered feedback. Report sample count, median and nearest-rank p95 for each, plus missing responses separately. Proposed p95 budgets 15 s, 4 s and 8 s respectively. Log interruption-to-silence and objection-to-card delays too.
- **Deadline compliance** = meaningful visible endings including feedback or explicit unavailability by 300 s / normal Starts. Target 100%. Report worst time and every timeout. Check 300 s total including queue and up to 8 s of feedback grace within that limit. Never reset at SDK connection. Keep a slight-overrun retest separate.
