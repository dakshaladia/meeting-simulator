# Nuance Live developer experience

Two integration questions took investigation with JavaScript SDK 0.37.1. Both came up during closing. We did not measure separate time costs.

## 1. When is the last answer finished?

Our first reducer expected the delegated conclusion call before `session.output_audio.done`. We had to inspect the SDK event path to determine whether we could rely on that sequence. A final response arriving first could leave the screen waiting indefinitely. We now test both sequences and interruption separately. This was an application assumption, not an observed provider outage.

**Suggested fix.** Add a closing example to the SDK event reference with two side-by-side traces showing tool-first and audio-first delivery. Mark which events establish completion, how interrupted audio is represented and when it is safe to disconnect after sending a tool result.

## 2. Can the application require a feedback tool call?

While choosing how to generate a debrief, we checked the tools and live direction guides. We found a way to request speech with `response.create`, but no documented guarantee that a named feedback tool would run. We had to design for a completed conversation with missing feedback and validate any returned evidence independently.

**Suggested fix.** In the [tools guide](https://docs.nuancelabs.ai/tools), state whether a specific tool can be required for one response. Show a bounded end-of-call example with an omitted call, late transcript evidence and a fallback that keeps the verified meeting outcome.
