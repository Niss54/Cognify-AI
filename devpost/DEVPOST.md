# Devpost submission fields

## Project name

Cognify AI | Beyond the correct answer

## Elevator pitch

Two students pick the right rover. One looks at height, the other at slope. Cognify AI lets teachers change the race to reveal the difference.

## Built with

Next.js, React, TypeScript, JavaScript, SVG, HTML Canvas, PostgreSQL, Neon, S3, Railway, Vercel, Kotlin, Playwright

## Links

- [Live AI Studio](https://cognifier.in/)
- [No-login Motion Lab](https://cognifier.in/motion/index.html)
- [Three-minute Studio demo](https://youtu.be/FqiE2mQkjD0)
- [Source code](https://github.com/Niss54/Cognify-AI)
- [Android v1.4 debug release](https://github.com/Niss54/Cognify-AI/releases/tag/v1.4-android)
- [Optional Motion Lab walkthrough](https://youtu.be/X3y8pVRzeqE)

## Project Story

Paste only the seven sections below into **About the project**. The same text is in [PROJECT-STORY.md](PROJECT-STORY.md).

## Inspiration

Imagine asking a class which rover is moving faster.

“Atlas. Its line is higher.”

“Atlas. Its line is steeper.”

Both students get the point. Only one explanation will survive a change to the race.

**What could a teacher change in the next thirty seconds to tell those answers apart?**

## What it does

Cognify AI turns a question or a handout into an interactive classroom. A teacher can edit the lesson, bring in AI classmates to debate a prediction, pause for an experiment and check what students understood.

[Try Motion Lab](https://cognifier.in/motion/index.html). Give Pip the 12-metre head start that Atlas had. Leave both motors alone.

At six seconds, Pip is ahead. At twelve, both rovers reach 24 metres. Now press **+1 s**.

Atlas moves two metres. Pip moves one.

The next problem has no rovers. One tank holds more water, but the other fills faster. Can the student explain why?

## How we built it

In Studio, Next.js coordinates the AI agents and React renders each scene. Teachers can revise the outline before generation, edit slides during playback and export the lesson as PowerPoint or interactive HTML.

We kept the experiment small enough to run offline. JavaScript calculates both positions and checks the predictions against the student's chosen reason. On the web, a teacher can send a preset goal back to Studio and edit it before starting a lesson. The answers stay on the device.

*We used AI tools to help with code, writing, the cover illustration and demo narration.*

## Challenges we ran into

A changed answer could be a guess. We only flag the higher-line pattern when a student picks Atlas, selects height as the reason and then switches to Pip. When the evidence conflicts, the report gives the teacher a question to ask.

## Accomplishments that we're proud of

In our demo, the student follows the higher line twice, then correctly calculates both tank rates. The report keeps both results visible. That gives the teacher a much better opening than a single score.

“You found the change in water level. Where would you look for a change in distance on the graph?”

Our automated tests cover 482 graph states and 324 response combinations. The demo uses scripted responses.

## What we learned

The most useful frame is the one just after the tie. In that single second, students can see what speed measures.

## What's next for Cognify AI | Beyond the correct answer

We plan to randomly assign students to six minutes in Motion Lab or six minutes studying the same problem as a worked example. A day later, both groups will explain a fresh graph. A reviewer who doesn't know the groups will score the choice, the comparison over equal time and the units.

We'll check each flag against a teacher's reading and report disagreements. We haven't run the student pilot yet.

**When the rovers disappear, does the reasoning stick?**
