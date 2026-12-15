# Cognify AI | Motion Lab (Standalone Companion Module)

> **Primary ConstructEd 2026 entry:** The main submission package is **Cognify AI (Full Studio featuring Motion Lab)** in [studio/DEVPOST.md](studio/DEVPOST.md) and [studio/START-HERE.md](studio/START-HERE.md) (overview + rubric mapping in [../CONSTRUCTED_2026.md](../CONSTRUCTED_2026.md)). This file documents the standalone browser-only **Motion Lab** diagnostic module included inside that submission.

**Motion Lab Demo Video (YouTube):** https://youtu.be/X3y8pVRzeqE · **Full Studio Primary Demo:** https://youtu.be/FqiE2mQkjD0

**Tagline**

Two students pick the faster rover. One reads height, one reads slope. Cognify changes the head start so a teacher can see the difference.

## Inspiration

Imagine two students looking at the same distance–time graph. Both circle Atlas. Both earn the mark. One thinks Atlas is faster because its line sits higher. The other sees that it travels farther each second.

If you are about to teach rates of change, which student needs another example? The mark alone can't tell you. That is the classroom problem behind Cognify AI's Motion Lab, a short activity for students meeting linear graphs in maths or physics.

## What it does

The student makes a prediction and chooses a reason. Then Cognify changes just one thing. It gives the twelve-metre head start to the other rover and asks the question again before revealing the motion.

At six seconds Pip is ahead. Atlas is still faster. Press play and the gap closes. At twelve seconds both rovers are 24 metres from base. Advance one second and Atlas is at 26 metres, Pip at 25. That single click gives a teacher a question worth asking aloud. **If matching positions meant matching speeds, why did they separate?**

The next problem removes the graph. Students compare two water tanks and enter both filling rates. A teacher can see the original prediction, stated reason, second prediction and calculations together, export the evidence or open a follow-up lesson.

## How we built it

A small JavaScript model drives both the SVG graph and the rover positions. The head start switches between the rovers while their speeds stay at 2 m/s and 1 m/s. The browser can replay the crossing or step through it one second at a time.

The report uses explicit rules. It flags the higher-line pattern only when the learner chooses Atlas, says they used height, then switches to Pip. A different response can lead to a different conversation. The tank task selects the next activity on comparing change, working with units or recalling the idea later. Teachers can inspect the reasoning behind each suggestion.

The standalone version runs offline without an account, AI credits or a database. Within the Next.js studio, a teacher can also take a preset goal into the AI classroom via `/?motion=<goal>`. The link carries only a goal category.

## The hardest design decision

Showing the race immediately made the answer obvious. Asking for a second prediction first gives students a reason to watch the crossing. A second challenge was deciding how much a report can infer. A student might misread an axis or guess, so the report presents a pattern for discussion and leaves the interpretation to the teacher.

## What we tested

We checked 482 graph states, 324 combinations of responses and sample rate inputs, and the offline walkthrough at three screen widths (`1440px`, `390px`, `320px`). These checks cover the software. The video uses scripted responses. We have no measured learning gains yet.

## What's next

Compare Motion Lab with an equal-time worked example, then give both groups a new graph a day later. Score whether each learner identifies the faster object and explains the rate with units. Check flagged cases against students' own explanations to see where the report misleads a teacher.

## Built with

JavaScript, SVG, HTML, CSS, Node.js, Playwright, Next.js and TypeScript.

## AI use

AI assisted with code, tests, writing and video production. The demo uses synthetic English narration and captured browser interactions. No model grades the activity.
