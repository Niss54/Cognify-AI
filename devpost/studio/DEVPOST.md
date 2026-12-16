# Cognify AI | Beyond the correct answer

**Tagline / Pitch**

**Not another AI tutor chatbot.** Most classroom AI tools guess what a student misunderstood from chat logs. **Cognify AI** starts with **Motion Lab**—a deterministic, zero-signup counterfactual diagnostic that exposes the exact higher-line-vs-slope misconception—and passes *only* the next teaching goal (`compare` / `units` / `delayed`) into a live multi-agent classroom studio.

**Why This Stands Out in the AI-Classroom Category**

| Typical AI Classroom Entry | Cognify AI (Motion Lab + Studio) |
| --- | --- |
| Generic LLM chatbot grades answers & guesses misconceptions | **Deterministic counterfactual engine** swaps the 12 m head start and flags height-only reasoning *only* when choice, stated rule, and post-switch prediction agree |
| Requires login & LLM API spend just to try the idea | **Motion Lab runs offline with zero login, zero DB, and zero AI credits** (`Motion-Lab.html` / `/motion/index.html`) |
| Sends raw student answers to third-party models | **Strict privacy boundary:** `/?motion=<goal>` forwards only a preset goal category—never student responses |
| Stops at a single right/wrong quiz score | **Pre-registered 24-hour delayed transfer plan** (`M` vs `N` fresh graph, blind 3-point rubric + false-flag teacher audit) |
| Prototype-only mockup | Deployed studio (`https://cognifier.in/`) with `.pptx` / `.zip` export, owner-isolated Postgres, rate limiting, magic-byte upload shield, and optional ClamAV/VirusTotal v3 scanning |

**Links**

- **Live AI Classroom:** https://cognifier.in/
- **Direct Motion Lab (no sign-in):** https://cognifier.in/motion/index.html
- **Public Repository (MIT):** https://github.com/Niss54/Cognify-AI
- **Primary Demo Video (3:00 — Full Studio):** https://youtu.be/FqiE2mQkjD0 (local MP4: `devpost/studio/Cognify-AI-Studio.mp4`)
- **Companion Video (Motion Lab Module):** https://youtu.be/X3y8pVRzeqE (local MP4: `devpost/Cognify-AI-ConstructEd.mp4`)
- **Standalone Companion Artifacts:** [Motion-Lab.html](Motion-Lab.html) · [Rover-Race.html](Rover-Race.html) · [Rover-Lesson.pptx](Rover-Lesson.pptx) · [Rover-Classroom.zip](Rover-Classroom.zip) · [Proposed Pilot](../PILOT.md)

## Inspiration

Two students choose the faster rover. Both get the mark. One compared the slopes. The other picked the higher line. A conventional score hides the difference, and a teacher has to decide whether to move on.

We built Cognify AI around a different question: **What small change would make those two students disagree?**

## What it does

A teacher starts with a topic, question, or uploaded handout. Cognify AI offers model selection, classroom roles (AI Teacher and AI Classmates), voice options, and interactive lesson settings. The teacher can open a saved lesson, play scenes, inspect notes/transcripts, use a shared whiteboard, edit slide content, and export the lesson for reuse (`.pptx`, standalone `.html`, or `.zip` classroom archive).

In the **primary 3-minute demonstration**, a teacher (`Ms. Lane`) and two classmates examine a rover race. At six seconds, Pip is ahead. Is Pip faster? Learners launch the 3D projected rover simulation, swap the 12 m head start while keeping both speeds fixed (`2 m/s` and `1 m/s`), and watch the gap close: both rovers reach `24 m` at `12 s`, then separate (`26 m` vs `25 m`) one second later.

Next, a quiz removes the graph and tests transfer with water tanks. **Motion Lab** (available both inside the studio at `/motion/index.html` and offline as `Motion-Lab.html`) provides a tighter reasoning check: it records a first prediction, the stated rule, a second prediction after swapping the head start, and two calculated filling rates. It produces an explicit rule-based teacher report and sends only a preset teaching goal back into the studio (`/?motion=<goal>`)—never the student's individual answers.

*(Note: The Studio quiz labels the faster tank as Tank B, 4 → 16 L, while the standalone Motion Lab labels the faster tank as Tank A, 4 → 16 L. Both test the exact same 3 L/min vs 1 L/min transfer calculation.)*

## How we built it

- **Full Studio:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, PostgreSQL, and a multi-agent classroom runtime that links one structured course document across slides, speech actions, interactive HTML experiments, quizzes, and editable exports.
- **3D Rover Experiment (`Rover-Race.html`):** Projects a 3D track onto an HTML canvas with constant velocities (`2 m/s` and `1 m/s`) while swapping starting offsets to create a clean counterexample students can inspect frame by frame.
- **Motion Lab (`public/motion/`, bundled to `Motion-Lab.html`):** Plain JavaScript, SVG, HTML, and CSS running completely offline with no sign-in, database, or AI credits. Explicit rules flag the height-only shortcut only when the first choice, stated rule, and post-switch prediction all agree.
- **Verification:** `tests/motion.test.cjs` checks 482 graph states and 324 response/rate combinations; `scripts/test-motion.cjs` checks the offline walkthrough across `1440px`, `390px`, and `320px` viewports. We also inspected the exported five-scene classroom archive (`Rover-Classroom.zip`) and PowerPoint deck (`Rover-Lesson.pptx`).

## Challenges we ran into

- **Avoiding over-diagnosis:** A single wrong choice can come from misreading an axis or guessing. Motion Lab flags the higher-line pattern only when the stated rule and both predictions align, presenting evidence for teacher discussion rather than labeling a student.
- **Cross-surface continuity:** Keeping one lesson consistent across playback, inline editing, PowerPoint export, and classroom archives exposed bundling and state-sync edge cases.
- **Zero-friction judge access:** The full AI classroom runs on Railway/Neon with optional Google, GitHub, Email OTP/Password, or private judge demo login (`judge@cognifier.in` / `CognifyJudge#2026`, not shown in the website UI), while Motion Lab and `Rover-Race.html` run immediately without login or network calls.

## How we will evaluate learning

See the [proposed classroom pilot](../PILOT.md) and [blank score sheet](../pilot-scores.csv). Students studying linear graphs are randomly assigned in warm-up-matched pairs to the interactive lesson or an equal-time worked example with identical diagrams and numbers. Twenty-four hours later, both groups complete a fresh, unlabeled graph (`M` from `(0, 38)` to `(5, 48)` and `N` from `(0, 6)` to `(5, 31)`) with a 3-point rubric scored blind (correct choice, equal-interval comparison, both rates with units). Flagged cases are also audited against independent teacher readings of students' written explanations.

The demonstration uses a prepared classroom and scripted student responses. **No measured learning gains are claimed.**

## What's next

- Run the controlled classroom pilot and publish counts, denominators, and uncertainty intervals alongside false-flag reviews.
- Expand the diagnostic lab pattern to more misconceptions (fractions, proportional reasoning, negative acceleration, probability).
- Deepen offline export support so interactive experiments remain portable on low-connectivity devices.

## Built with

Next.js, React, TypeScript, Tailwind CSS, PostgreSQL, JavaScript, SVG, HTML Canvas, Node.js, Playwright, and Vitest.

## AI use & disclosure

Generative AI and AI coding assistants were used during development to assist with classroom agent prompt engineering, UI implementation and refactoring, troubleshooting, lesson content drafting, documentation, and demo video production. The 3-minute demonstration uses synthetic English narration and a prepared classroom with scripted student responses; it does not benchmark live LLM generation. Motion Lab's diagnostic report and calculations run deterministically in the browser with no model calls.
