# Submission verification · 21 December 2026

## Evidence by revision

- **Integrated main 531aaf38.** Fresh standalone Git clone, Node 25.6.0. All 79 tests passed with loopback enabled, including Vercel HTTP handlers. The initial sandbox blocked the listener. From hello/, npm ci --include=dev and npm run serve succeeded. Typechecking and bundling passed with a 911 kB chunk warning. Local / and /healthz returned 200 on port 4187 with the expected commit. A placeholder .env exercised startup only. Real speech within five minutes of install is still unverified.
- **Earlier local smoke checks.** Primary agent recorded HTTP 200 for static assets, health and token minting, including a five-tool request with zero warnings. These predate the final UI.
- **Deployment preview edb794e9.** Deployment agent reported health, zero token warnings, Nuance connection, audio/video playback and rejection of cross-origin, nonempty token requests and public .env access. Synthetic microphone only. This is a separate branch and host.
- **Production check.** https://meeting-simulator-three.vercel.app/ returned 200. GET /healthz, /version.json and /api/nuance-token returned 404. The integrated token route should reject GET with 405. No live token was requested. Deploy the final commit and repeat these checks before upload. No completed human voice runs were documented in the reviewed evidence.

## Acceptance still required

Use the [ten-call plan and fault probes](assignment-review/voice.md). The [original review](assignment-review/README.md) describes b2a2836. Milestone 4 adds custom proposals and a debrief. The current limit is 300 seconds total with up to eight seconds for transcript evidence inside that limit.

- [ ] Time cold Start through meaningful ending with 30-second replies. Test deliberate pushback and both directions of state synchronization. Record completion, feedback coverage, quote accuracy, latency and deadline compliance.
- [ ] Record separate outcomes for microphone denial, double open, pre-Start idle, interruption and connection loss. At least three must hold. Also test capacity refusal, remote end, manual end and missing feedback. Require visible recovery and no false success.
- [ ] On the public release verify clean install to speaking within five minutes, inspect browser and history for secrets, and compare the signed-out HTTPS footer to the submitted commit. Keep the deployment pinned for 14 days.
- [ ] Follow the [packaging checklist](assignment-review/release.md). Confirm one continuous real demo with sound ≤180 seconds, current transcript cutoff, final time, live form URL and a ZIP ≤30 MB with full .git and no .env or node_modules. Confirm receipt within the six-hour window.

## Independent review exceptions on bb8c605

The [review transcript](TRANSCRIPT.md) reports 73 passes in its run. The primary agent and documentation run both reported 74. Use a fresh release run for the definitive count. The reviewer separately reproduced a canceled connection blocking restart, “disapproved” supporting an approval label, and a corrected turn leaving stale assessment evidence. Retest each before release. Also check deadline polling at 300 seconds, multiword objective editing, premature conclusions consuming feedback, capacity guidance for SDK 429 and a missing build hash. Passing the existing suite does not settle these issues.

## Owner sign-off

Confirm deployment parity and demo file or public playback URL. Replace Decisions line 3 with the URL if the recording cannot fit, otherwise remove that line when including demo.mp4. Append any later agent exchanges under their original sessions before the release commit. The template-era findings in earlier sessions are historical.
