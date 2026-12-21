Live link: https://hello-nuance.vercel.app/
Passcode: None
Demo: Recording pending

# Executive Meeting Rehearsal

**Why this five minutes.** We chose a live rehearsal outside the three suggested tracks. Pitch an idea to Alex, a skeptical executive, then ask for a decision. The hard part is recovering when someone challenges your best claim. Seeing Alex take the floor helps you decide when to wait or interrupt. Speaking forces you to correct yourself in the moment. A thoughtful refusal can be a useful ending.

**How the room works.** A server route exchanges the private key for a Nuance Live session token. The JavaScript SDK handles microphone input and Alex’s video and audio. The page sends proposal, objective and focus changes through conversation context. Delegated tools let Alex raise concerns, signal a closing exchange and offer feedback. React renders the phase, concerns and debrief from a TypeScript reducer.

**Three choices and costs**

1. Keep the connection and meeting states separate. A dropped call cannot count as a decision. We have to handle more event sequences and reset paths.
2. Start one five-minute clock at the button press. Queuing and permissions consume pitch time. Even the eight-second allowance for late transcript evidence ends at that deadline.
3. Ask Alex for feedback in the same conversation. This preserves the executive’s perspective but makes the assessment subjective and optional. We check quotes against completed turns and retain meeting facts if the assessment is unusable.

**A mistake we caught.** Our agent assumed the conclusion tool would arrive before the final spoken turn. Reverse the order and a valid meeting could stick in closing. The reducer now remembers either event until the other arrives. Tests cover both orders and reject an interrupted final turn.

**Release and recovery.** The Vercel release design builds Vite from `hello/`, serves `dist` and runs token minting in a Node function with the key in production secrets. Check the public footer against Git and test a call before freezing the release. For a bad release, roll back to the last healthy Vercel deployment, verify health, revision and voice, then restore submission parity.

**Left out.** We intentionally skip presenter video and body-language scoring.

**Another week.** Let presenters retry one challenged claim and compare their two spoken answers alongside the evidence Alex cited.

**Time.** About 3 hours 43 minutes elapsed from the first recorded planning request at 20:00 UTC to documentation review at 23:43 UTC, including overlapping agent work. Final recording and upload time excluded.
