# Submission verification · 21 December 2026

## Evidence by revision

- **Application bb8c605.** Documentation review reran `npm test` in hello/ with Node 25.6.0 using installed dependencies. 74 passed, zero failed or skipped. Typechecking passed. The primary agent reported a successful production build with a large bundle warning. Tests cover closing order, interrupted turns, duplicate signals, corrected evidence, missing feedback, queue time and session reset.
- **Earlier local smoke checks.** Primary agent recorded HTTP 200 for static assets, health and token minting, including a five-tool request with zero warnings. These predate the final UI.
- **Deployment preview edb794e9.** Deployment agent reported health, zero token warnings, Nuance connection, audio/video playback and rejection of cross-origin, nonempty token requests and public .env access. Synthetic microphone only. This is a separate branch and host.
- **Production check.** The supplied hello-nuance.vercel.app URL returned Vercel HTTP 404 DEPLOYMENT_NOT_FOUND for /, /healthz and /version.json during review. Recheck after promotion. No completed human voice runs were documented in the reviewed evidence.

## Acceptance still required

Use the [ten-call plan and fault probes](assignment-review/voice.md). The [original review](assignment-review/README.md) describes b2a2836. Milestone 4 adds custom proposals and a debrief. The current limit is 300 seconds total with up to eight seconds for transcript evidence inside that limit.

- [ ] Time cold Start through meaningful ending with 30-second replies. Test deliberate pushback and both directions of state synchronization. Record completion, feedback coverage, quote accuracy, latency and deadline compliance.
- [ ] Record separate outcomes for microphone denial, double open, pre-Start idle, interruption and connection loss. At least three must hold. Also test capacity refusal, remote end, manual end and missing feedback. Require visible recovery and no false success.
- [ ] On the combined release rerun tests and build, verify clean install to speaking within five minutes, inspect browser and history for secrets, and compare the signed-out HTTPS footer to the submitted commit. Keep the deployment pinned for 14 days.
- [ ] Follow the [packaging checklist](assignment-review/release.md). Confirm one continuous real demo with sound ≤180 seconds, current transcript cutoff, final time, live form URL and a ZIP ≤30 MB with full .git and no .env or node_modules. Confirm receipt within the six-hour window.

## Independent review exceptions on bb8c605

The [review transcript](TRANSCRIPT.md) reports 73 passes in its run. The primary agent and documentation run both reported 74. Use a fresh release run for the definitive count. The reviewer separately reproduced a canceled connection blocking restart, “disapproved” supporting an approval label, and a corrected turn leaving stale assessment evidence. Retest each before release. Also check deadline polling at 300 seconds, multiword objective editing, premature conclusions consuming feedback, capacity guidance for SDK 429 and a missing build hash. Passing the existing suite does not settle these issues.

## Owner sign-off

Confirm the working public alias, actual elapsed time including final packaging, and demo file or public playback URL. Replace Decisions line 3 with the URL if the recording cannot fit, otherwise remove that line when including demo.mp4. Append any later agent exchanges under their original sessions before the release commit. The template-era findings in earlier sessions are historical.
