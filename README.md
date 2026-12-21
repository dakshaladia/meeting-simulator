# Executive Meeting Rehearsal

Pitch a proposal to Alex, respond to objections and ask for a decision. [Live app](https://meeting-simulator-three.vercel.app/) · [Verification record](TESTING.md)

## Run locally

Use Git and Node.js 24 with npm. From the repository root, enter `hello/` and create a local `.env` there containing `NUANCE_API_KEY=your_key_here`. Replace the placeholder with your own key and unset any conflicting shell variable. Keep the file private.

```sh
npm ci --include=dev
npm run serve
```

Open http://localhost:3000 after the build finishes. Keep the default pilot or choose another proposal. Press **Start meeting**, allow microphone access and pitch in English. Use **Move to closing ask** to request a decision, then state your ask aloud. The presenter camera is disabled. Run `npm test` and `npm run build` in the same directory for tests and a typechecked build.

## Original assignment

<!-- Generated from BRIEF.md when the zip was built. The brief page you were sent is the authoritative version; if the two differ, it is right. -->

# Five Minutes with a Stranger

**Time budget: 6 hours** from when you pressed start on the brief page, deploy included.
Upload as you go. The last upload inside your window is the one we read.

Your API key is on the brief page (the link you were sent).

Nuance Live is our API for real-time AI personas: a face and a voice that listens while it talks, can be interrupted, can see through the camera, and can run your code through tools. It opened to developers this month, so you are one of the first people outside the company to build on it.

## The problem

Five minutes with a stranger: teach, make or play.

Build, on Nuance Live, a persona that spends five minutes with a stranger. Pick one of three topics:

1. **Teach.** Teach the stranger one thing that you love and that a person can learn in five minutes: a drum pattern on the desk, a drawing, a mental math trick, a way to remember ten words. At the end, the stranger tries it alone, and your app says truthfully whether they did it.
2. **Make.** Make one thing together with the stranger: a short story, a drawing, a tune, a plan for a party. At the end, the thing is on the screen, the stranger has shaped it, and your app shows which parts came from them.
3. **Play.** Play a short game where the face and the voice are the game: a bluff, a reaction, a performance. A round ends within five minutes, and your app judges each move fairly and shows the result.

Whatever you pick, one of us will be the stranger, cold. In a later run we will push back once on purpose (teach: a wrong try, make: an idea that we turn down, play: a move that should lose), and your app must handle it honestly. The stranger has a laptop with a microphone and its built-in camera, their hands, and a pen and paper. Count on nothing else. The camera sees the stranger's face, so your persona has to ask when it wants to see hands or paper. Put the progress and the outcome on the screen: an experience that lives only in the voice does not meet rule 2. We judge the five minutes and the honesty of the outcome, not whether every stranger succeeds.

The first thing most people build on an API like this is a chatbot with a face. A good partner for five minutes is the opposite: it watches, it waits, it lets itself be interrupted, and it knows when to stop talking. Which topic you pick and how you build it are your call. All three are scored the same way. If you have a better use for five minutes with a live persona, build that instead and say why in `DECISIONS.md`.

We look for taste and ambition. Ambition is in what you choose and in a design that needs a live face and voice. Taste is in how the five minutes feel: when the persona talks, when it watches, and when it stays quiet.

You are reading this from inside the materials you downloaded.


The starter is a bare "hello" page that gets a persona talking, plus templates for the notes we ask for. Keep it, replace it or ignore it. It handles none of what the rules below ask for.

## Four rules

There are only four, and we check each one.

1. **A stranger can use it.** One of us opens your live link cold, with no instructions except what your app and the persona say, and must reach an ending within five minutes. We time it from the moment we press Start (a passcode comes before that and does not count): the bar is 5:00, and a run that lands just over it gets one more timed run. Each time your app or the persona asks an open question (a follow-up from the persona counts too), we answer for about 30 seconds, or for the time your app gives if that is shorter. When your app asks us to try, make or play something, we do it for the time your app gives, or for about 30 seconds if it gives none. Plan the five minutes for that.
2. **The persona and the app share one state, both ways.** The persona knows what just happened on screen, and what happens in the conversation changes the screen. A transcript on the page is not enough.
3. **It survives real people.** We will use it the way users do: decline the microphone, open it twice, leave it open for a while before we press Start, talk over the persona, lose the connection. The API is in preview as well: a start can be turned away when capacity is short, and a call can end early. Your app should stay honest and usable through all of it. Honest means plain words on the page: a person who cannot see your console should know what happened and what to do next.
4. **Your API key stays on your server.**

## What to send

One zip, 30 MB or less, and one live link:

- **Your repository**, with its `.git` folder and without `node_modules` or `.env`. From a clean checkout it must install with one documented command and start with one more, reading `NUANCE_API_KEY` from `.env`. We run it with our own key, and the persona must appear and talk within five minutes of our first command. Install time counts.
- **A live link**: your app deployed on any host you like, over HTTPS (the browser needs it for the microphone and the camera), with your API key in the host's secrets, up for 14 days after you hand in. Put the link on line 1 of `DECISIONS.md` and any passcode on line 2, where the template has them, and paste the link into the upload form's Live link field too. Keep it on the commit you hand in, and show that commit's short hash on the page (a footer is fine). We do the cold run there, so it shows your deployment skill as well.
- **`DECISIONS.md`**, one page, and the file we read most closely. What it is and why it needs a face and a voice. Which parts of the API it leans on. How you deploy it, and how you would roll back a bad release. Three decisions and what each one cost you. One line on what you deliberately did not do. What you would build with one more week. One real mistake and the check that caught it: your agent's if you used one, your own if you did not. Roughly how long you spent.
- **`TRANSCRIPT.md`**: your agent session, in any readable format, no tidying needed. If you did not use one, say so in the file.
- **`DX.md`**: up to three things in our API, SDK or docs that cost you the most time, each with the fix you would ship. If you met fewer than three, say so. Do not invent one. Our API team reads these, and a sharp one counts for you.
- **`demo.mp4`**: one continuous, unedited stretch of one real session, as a screen recording with sound, three minutes or less. It need not reach the ending, and it does not need to show your face. If it makes the zip bigger than 30 MB, leave it out and put a link to it (one that plays without a sign-in) on line 3 of `DECISIONS.md`.

## How we evaluate

Two engineers review your submission independently.

**The four rules come first.** We check each one by using your app. Rules 1, 2 and 4 are pass or fail, and so is the list of files above: a submission that misses one of them does not pass, whatever else is good about it. Rule 3 is scored: we try the five things it names, and at least three must hold up.

**Then we score five things:**

- **Taste**: how it feels in use, above all how the conversation behaves.
  **Ambition**: the reach of your idea, and whether it needs a live face and voice. These two count most, and equally. Each has to reach our bar on its own: good engineering does not make up for a persona that the product does not need.
- Then, equally: **the engineering**, **how it holds up when things go wrong**, and **how clearly you explain your decisions**, in `DECISIONS.md` and `DX.md`. None of the five may sit at the bottom of its scale.

In the engineering we look at how you model the life of a session, whether you wait for the API's events instead of timers, how you check what your tools receive, how a refused start reaches the user, whether tests cover the hard logic, and whether your deploy is repeatable.

Each of the five gets a score from 1 to 4. To pass, taste and ambition must
each reach 3 and one of them must reach 4, at least three of the five checks
in rule 3 must hold, no score may be 1, and the weighted total must reach 40
of 48 (taste and ambition count three times each, the other three twice).
A 4 in taste or ambition with 3s everywhere else gives 39, so a pass needs a
second 4 somewhere. The bar is high on purpose: we move forward with few
submissions.

Aim high, then finish one slice of it. A bold idea with one finished loop beats a safe idea done fully, and a small thing that feels right beats a large thing that almost works. An honest account of a rough edge beats a polished page that hides one.

If we move forward, the next conversation starts from your repository: you walk us through it, and then you keep building it with us for about 45 minutes.

## Good to know

- **Your key.** Your API key appears on the brief page when you press Start. Its limits are lifted: you do not run out of credits, and you can run more than one conversation at once. A conversation lasts 20 minutes at most. `GET https://api.nuancelabs.ai/usage` with your key shows what you have. Keep the key on your server and in your host's secrets, never in the page or in git. If a limit stops you, tell us.
- **A session token must start its conversation within 60 seconds**, and it starts only one.
- **The persona speaks and hears English only.**
- **Prompts are reviewed when your server mints a token**, and the review is conservative. A persona that gives medical, mental health, legal, financial or religious guidance, plays a romantic partner, claims to be human, speaks as a real person or company, or asks for passwords or card details is refused. Some of these refusals count toward a pause of your key (for example a persona that claims to be human, or that asks for passwords), and several in a short time pause it. So read the [Safety page](https://docs.nuancelabs.ai/safety) and the [Acceptable Use Policy](https://app.nuancelabs.ai/acceptable-use) first, and do not probe the review. Build for adults. Teach a skill, not advice: games, practice, coaching of a skill and making things together are good ground. If you are not sure that your topic will pass the review, ask us before you build. The question is free.
- **Keep phone numbers out of tool results.** One can end a session.
- **Our review runs on your live link, with the key from your brief page.** We review one at a time, a few conversations each, and the key keeps working until the review is done. A passcode on the live link is fine. Put it on line 2 of `DECISIONS.md`.
- **The camera is on by default** and the persona can use it. You can turn that off when you mint the token. The starter page does not send the camera. Change that if your persona needs to see the stranger.
- **Any stack, any tools.** The JavaScript SDK (`@nuancelabs/js-sdk`) is the short path in a web page. Any LiveKit SDK works elsewhere.
- **Talk to it.** What separates submissions is how the conversation behaves live. Spend more of your time running it than adding to it.

## What is yours and what is ours

You keep what you build. We read your submission only to evaluate your
application, and we do not use it to create nor inform our products. We work on
many ideas in this space, so we may already be building, or may later build,
something similar on our own.

## Questions

Questions about the brief are free and do not count against your time. Reply to the email that sent you this. Tell us as well if your key is refused or paused, a limit stops you, the service is down, or conversations will not start for more than half an hour. Those are ours. Asking never counts against you, and we extend your window by at least the time you lost.

## Hand it in

Upload your zip using the form on the brief page (the link you were sent). It shows your deadline in your local time.
