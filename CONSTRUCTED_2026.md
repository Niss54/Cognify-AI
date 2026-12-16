# Cognify AI | ConstructEd 2026 Submission Guide

> **Primary Entry:** **Cognify AI (Full Studio featuring Motion Lab)** — complete judge package in [devpost/studio/](devpost/studio/START-HERE.md).
> **Quick Links:** [Live AI Classroom](https://cognifier.in/) · [Motion Lab (no sign-in)](https://cognifier.in/motion/index.html) · [GitHub Repo](https://github.com/Niss54/Cognify-AI) · [Devpost Write-up](devpost/studio/DEVPOST.md) · [Studio Demo (YouTube)](https://youtu.be/FqiE2mQkjD0) · [Motion Lab Video (YouTube)](https://youtu.be/X3y8pVRzeqE) · [Local MP4](devpost/studio/Cognify-AI-Studio.mp4) · [Proposed Pilot](devpost/PILOT.md)
> **Judge Demo Login (live site, not displayed on the website UI):** Email `judge@cognifier.in` · Password `CognifyJudge#2026` — click **Log in**, enter that email → **Continue** → **Password** tab (all other emails use real OTP / OAuth / Neon Auth).

---

## 1. Pitch

Two students pick the faster rover. Both earn the mark. One compared slopes; the other picked the higher line.

**Not another AI tutor chatbot:** Instead of asking an LLM to guess what a student misunderstood, **Cognify AI** puts **Motion Lab** first—a deterministic, zero-login, zero-credit counterfactual diagnostic that swaps a 12 m head start to separate height-readers from slope-readers—and passes *only* the resulting teaching goal (`compare` / `units` / `delayed`) into a live multi-agent interactive classroom studio.

| Typical AI-Classroom Submission | Cognify AI Differentiator |
| --- | --- |
| LLM-guessed misconception feedback | Rule-based counterfactual detector (482 graph states, 324 response/rate combos verified) |
| Needs signup + AI credits to evaluate | Standalone `Motion-Lab.html` & `/motion/index.html` run offline with 0 accounts & 0 credits |
| Raw student data sent to models | Privacy-scoped `/?motion=<goal>` bridge forwards only a preset goal category |
| No evaluation rigor | Controlled 24h delayed transfer protocol (`PILOT.md` + `pilot-scores.csv`, `M` vs `N` graph, blind rubric) |
| Unhardened demo app | Rate limiting, auth gates, magic-byte/active-PDF/OOXML-macro upload shield + optional ClamAV/VirusTotal v3 scanner |

---

## 2. Judging Rubric Mapping

ConstructEd 2026 evaluates submissions on four approximate criteria:

| Criterion (Weight) | How Cognify AI Addresses It | Evidence |
| --- | --- | --- |
| **Clarity & Significance of Educational Problem (30%)** | Correct scores hide shallow shortcuts (e.g., reading line height instead of slope on a distance–time graph). Teachers need to surface *why* students agree before moving on. | [devpost/studio/DEVPOST.md](devpost/studio/DEVPOST.md), [devpost/studio/gallery/01-preset.png](devpost/studio/gallery/01-preset.png) |
| **Creativity & Originality (25%)** | Combines a multi-agent classroom (AI teacher + simulated classmates + interactive 3D rover canvas + quiz + editable slides) with a deterministic diagnostic activity that swaps one variable (the head start) and bridges only a goal category (`/?motion=<goal>`) back into the studio. | [devpost/studio/Rover-Race.html](devpost/studio/Rover-Race.html), [devpost/studio/Motion-Lab.html](devpost/studio/Motion-Lab.html), `lib/motion/follow-up-goals.ts` |
| **Quality of Solution or Prototype (25%)** | Deployed Next.js 16 + React 19 + TypeScript + PostgreSQL studio at `https://cognifier.in/`, zero-login offline HTML simulations (`Motion-Lab.html`, `Rover-Race.html`), exported `.pptx` deck (`Rover-Lesson.pptx`), and importable 5-scene classroom archive (`Rover-Classroom.zip`). | Live URLs above, `tests/motion.test.cjs` (482 graph states + 324 response/rate combos), `scripts/test-motion.cjs` (1440 / 390 / 320 px) |
| **Depth of Evaluation & Planning (20%)** | Pre-registered-style classroom pilot comparing the interactive lesson to an equal-time worked example with identical diagrams, warm-up-matched random pairing, 24-hour delayed transfer graph (`M`: `(0,38)→(5,48)`, `N`: `(0,6)→(5,31)`), blind 3-point scoring rubric, and false-flag teacher audit. Honestly claims **no measured learning gains yet**. | [devpost/PILOT.md](devpost/PILOT.md), [devpost/pilot-scores.csv](devpost/pilot-scores.csv) |

---

## 3. Complete Devpost Write-Up

### Inspiration
Two students look at the same distance–time graph and both circle Atlas. Both earn full marks, yet one thinks Atlas is faster because its line sits higher while the other compares distance travelled per second. Scores alone cannot tell a teacher who needs another example.

### What It Does
- **Multi-agent Classroom Studio (`https://cognifier.in/`):** Turns a topic, question, or uploaded handout into an editable multi-scene classroom with an AI teacher, AI classmates, narrated slides, whiteboard, interactive HTML simulations, diagnostic quizzes, and exports (`.pptx`, offline `.html`, `.zip` classroom archive).
- **3D Rover Experiment (`devpost/studio/Rover-Race.html`):** Lets learners swap a 12 m head start between Atlas (`2 m/s`) and Pip (`1 m/s`), watch the crossing at `12 s` (`24 m`), and step one second forward (`26 m` vs `25 m`).
- **Motion Lab Diagnostic (`https://cognifier.in/motion/index.html` / `devpost/studio/Motion-Lab.html`):** Zero-account, offline-capable check that records a prediction, stated rule, post-switch prediction, and water-tank rate transfer calculation (`3 L/min` vs `1 L/min`). Outputs an explicit rule-based teacher report and opens a preset teaching goal in the studio via `/?motion=<goal>`—keeping individual student answers private in the browser.

### How We Built It
- **Studio:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, PostgreSQL, and a deterministic action/playback engine keeping slides, narration, quizzes, and interactive scenes synchronized across editing and export.
- **Motion Lab & Simulations:** Zero-dependency JavaScript, SVG, HTML Canvas, and CSS. Motion Lab flags the height-only pattern only when the initial choice, stated rule, and post-switch prediction all agree.
- **Privacy boundary:** The `/?motion=<goal>` bridge passes only a preset category (`compare`, `units`, or `delayed`)—never student responses or personal data.

### Challenges & Honest Limitations
- Avoiding over-diagnosis from a single attempt (flags are presented as discussion clues, not labels).
- Keeping one course document consistent across playback, inline editing, `.pptx` export, and `.zip` archive import.
- The 3-minute demonstration uses a prepared classroom, synthetic English narration, and scripted student responses; **no student trials or measured learning gains are claimed**.

### What's Next
Run the controlled classroom pilot in [devpost/PILOT.md](devpost/PILOT.md), publish full denominators and uncertainty intervals, review false flags against independent teacher judgments, and expand diagnostic modules to more concepts.

---

## 4. Try Motion Lab in 90 Seconds

1. Open [devpost/studio/Motion-Lab.html](devpost/studio/Motion-Lab.html) (or [https://cognifier.in/motion/index.html](https://cognifier.in/motion/index.html)).
2. Choose **Atlas** and **The line is higher.** (both height and slope point to Atlas).
3. Switch the head start, predict **Pip**, press **Play**, and watch the gap close.
4. At `12 s` both rovers are at `24 m`. Click **+1 s** → `26 m` vs `25 m`.
5. Choose **Tank A**, enter **3** and **1** L/min, review the evidence, and click **Plan follow-up in Cognify** (or **Open goal in AI classroom ↗** on the live site to prefill `/?motion=delayed`).

---

## 5. AI Use & Disclosure

Generative AI and AI coding assistants were used during development to assist with classroom agent prompt engineering, UI implementation and refactoring, debugging, test authoring, lesson content drafting, documentation, and demo video production. The 3-minute demo uses synthetic English narration and scripted student responses and does not benchmark live LLM generation. Motion Lab's diagnostic report and rate calculations run deterministically in the browser with no AI model calls.

---

## 6. Reproduce & Devpost Submission Checklist

### Local Verification Commands
- `npm run test:motion` — runs `tests/motion.test.cjs` (graph model, report rules, invalid inputs).
- `npm run build:motion` — rebuilds `devpost/site/index.html` from the four files under `public/motion/`.
- `node scripts/serve-motion.mjs` — serves Motion Lab standalone at `http://127.0.0.1:4318/`.
- `npm run test:motion:browser` — runs Playwright offline walkthrough (`1440`, `390`, `320` widths) with `COGNIFY_BROWSER` set if using system Chrome.

### Before Clicking Submit on Devpost
- [ ] Primary package chosen: **Cognify AI (Full Studio featuring Motion Lab)** from `devpost/studio/`.
- [x] Primary Studio demo video uploaded to YouTube: https://youtu.be/FqiE2mQkjD0 (local MP4: [devpost/studio/Cognify-AI-Studio.mp4](devpost/studio/Cognify-AI-Studio.mp4)). Motion Lab companion video: https://youtu.be/X3y8pVRzeqE (local MP4: [devpost/Cognify-AI-ConstructEd.mp4](devpost/Cognify-AI-ConstructEd.mp4)). Verify playback while signed out before submitting.
- [ ] Paste write-up + AI disclosure from [devpost/studio/DEVPOST.md](devpost/studio/DEVPOST.md).
- [ ] Upload [devpost/studio/Cover.png](devpost/studio/Cover.png) and `devpost/studio/gallery/01-preset.png`–`08-pptx.png`.
- [ ] Confirm GitHub URL (`https://github.com/Niss54/Cognify-AI`) and live URL (`https://cognifier.in/` + `https://cognifier.in/motion/index.html`) work in an incognito window.
- [ ] Submit before **Dec 28, 2026 @ 11:45 PM CST / Dec 29, 2026 @ 12:45 AM EST** (Dec 29 @ 11:15 AM IST).
