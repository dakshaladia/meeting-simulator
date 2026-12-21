# Working copy for the owner

Transfer only after checking the integrated build. Replace brackets, keep Decisions to one page and preserve the first lines.

## DECISIONS.md draft

    Live link: [verified HTTPS URL]
    Passcode (if any): [actual passcode or blank]
    Demo: [public playback URL only if demo.mp4 omitted]

**Meeting Simulator.** Pitch a two-week AI coding assistant pilot to Alex, a skeptical fictional executive. This alternative to Teach, Make or Play makes the pressure of a live objection the exercise. A presenter can see when Alex takes the floor, interrupt to correct a claim and hear whether the correction changes the next question. The goal is a defensible request, even if the answer is no.

**Live integration.** The server configures the persona and delegated tools at token mint. The JS SDK carries microphone input and Alex’s audio and video. The page appends objective and focus context and requests an opening response. Tool calls report objections, topics, follow-up and conclusion. Transcript events provide evidence. [Confirm which results actually reach users.]

**Release.** [Record actual host, repository root setting, deployment trigger, secret configuration, health and live call checks.] The Render blueprint in hello/ proposes npm ci && npm run build, npm start and /healthz. [Confirm working directory and actual commands.] Proposed rollback before submission: redeploy the last known good revision with compatible secrets, verify health, displayed hash and a fresh voice call, then package that same revision. [Replace with host-specific recovery steps. Keep the submitted revision pinned during review.]

**Three trade-offs**

1. Track transport separately from meeting phase. A dropped connection cannot grant success. This adds event ordering and reset cases.
2. Reserve 45 seconds for results. Permission and queue delays consume the remaining 4:15, so a slow start can cost a whole objection.
3. Require both the conclusion signal and a completed closing response. A missing event can leave an apparently finished exchange incomplete.

**Omission.** The presenter’s camera stays off, so Alex cannot use visual cues from the presenter.

**Another week** (proposal for owner approval). Let the presenter replay one poorly supported answer against the same objection and compare the two using exact turns.

**Agent mistake.** [Required. Retrieve a real incorrect agent change, the check that exposed it, observed failure and fix from session history. A hypothetical race or existing test alone is insufficient.]

**Time.** [Actual approximate elapsed work including testing and deployment. Avoid double-counting overlapping sessions.]

Source anchors under hello/ include src/server/token-route.js, src/persona.js, src/conversation.ts, src/meeting-state.ts and render.yaml. Live behavior remains unverified.

## DX.md evidence worksheet

No developer time loss has been established by this inspection. Ask implementers for actual incidents and inspect session records. Candidate places to look include token refusal handling, response creation and interrupted transcript events. These are investigation prompts only. Distinguish local bugs from Nuance friction.

Use once per confirmed issue, ranked by time lost, at most three.

    ## [Exact SDK version and call, API endpoint or docs section]
    - What happened: [minimal context, expected behavior, sanitized observed message or event order]
    - What it cost: [actual impact, investigation or workaround and supported estimate]
    - The fix I would ship: [specific change to the API, SDK or example and how to verify it]

If fewer than three, state the actual count and leave the rest empty. Claim zero only after checking with the team.
