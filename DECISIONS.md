Live link: https://meeting-simulator-three.vercel.app/
Passcode: None
Demo: https://youtu.be/eHJah2md_zY

# Meeting Simulator

**Why I built this**

Pitching an idea to someone is very different from preparing a pitch on your own. You need to respond to unexpected questions, defend your reasoning and communicate clearly under pressure.

I wanted to build a space where people could practice these conversations before having them in real life. Users can bring any proposal, define their objective and pitch it to Alex, a skeptical AI executive who challenges their assumptions and makes a decision based on the conversation.

Unlike a text chatbot, a live persona introduces the social dynamics of a real meeting. Users need to listen, recognize conversational cues, handle interruptions and think on their feet. This makes voice and facial presence central to the experience.

**Technical implementation**

The application uses React, TypeScript, Vite and the Nuance Live JavaScript SDK. The backend generates temporary session tokens without exposing the API key to the browser.

The application and Alex share state in both directions. Changes to the user's objective or discussion focus are communicated to Alex. In return, structured tool calls allow Alex to raise objections, guide meeting progress and communicate a decision. A TypeScript reducer manages these state transitions.

The entire experience is bounded by five minutes, starting when the user clicks Start.

**Three decisions and tradeoffs**

1. **Flexible conversation with predictable application state.** Rather than giving Alex a predefined script, I wanted the conversation to evolve based on the user's responses. Structured tool calls and a deterministic reducer allow the model to behave dynamically without giving it unrestricted control over application state. This requires additional event handling but makes the experience more reliable.

2. **Use Alex for feedback instead of a separate evaluator.** Alex already understands the proposal, objections and responses from the meeting. Reusing the existing conversation avoids another API dependency and additional evaluation latency. The tradeoff is that the assessment is subjective and may be incomplete. Supporting quotations are validated against the transcript, and verified meeting facts remain available even when feedback is missing.

3. **Prioritize conversation over analytics.** I kept the live persona at the center of the experience instead of introducing continuous performance scores or an elaborate dashboard. The interface surfaces relevant objections and meeting progress, while detailed feedback is reserved for the end. This provides less immediate coaching but creates a more natural rehearsal experience.

**A mistake I encountered**

During development, the coding agent assumed that the conclusion tool would always arrive before the final spoken response. This could leave the meeting stuck in the closing state when the events arrived in reverse order.

I addressed this by tracking both events independently. Automated tests cover both event orders and interrupted final responses.

**Deployment and recovery**

The application is hosted on Vercel, with a serverless function handling Nuance session token generation. The API key is stored in environment variables. The application displays its Git commit hash to identify the deployed version.

If a deployment fails, I can restore the previous working version through Vercel and verify the application, token endpoint and live conversation before releasing a corrected version.

**What I intentionally left out**

I chose not to introduce presenter video or body language scoring. These would add complexity and potentially unreliable assessments. I wanted the feedback to focus on what the user actually communicated.

**What I would build with another week**

I would introduce a practice loop where users can revisit a specific objection, try a different response and compare their attempts. I would also conduct more user testing to improve conversational realism, feedback quality and reliability across different types of proposals.

**Time spent**

Approximately 4.5 hours.
