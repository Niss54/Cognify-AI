# Cognify AI | ConstructEd 2026

Two students pick the right rover. One looks at height, the other at slope. Cognify AI lets teachers change the race to reveal the difference.

[Submission fields](devpost/DEVPOST.md) · [Project story](devpost/studio/PROJECT-STORY.md) · [Gallery and captions](devpost/studio/START-HERE.md) · [Cover](devpost/studio/Cover.png)

## Try the experiment

[Open Motion Lab](https://cognifier.in/motion/index.html) without signing in. Choose Atlas because the line is higher. Give Pip the head start and choose Pip. Pause at 12 seconds, then advance one second. Compare the distances and complete the tank challenge. The report keeps the prediction evidence separate from the arithmetic.

[Open Studio](https://cognifier.in/) to build a lesson from a question or teaching material. To see an existing five-scene lesson, download [Rover-Player.html](devpost/studio/Rover-Player.html) and open it in a browser. [The demo](https://youtu.be/FqiE2mQkjD0) also shows discussion, slide editing and export.

## Evidence for the [ConstructEd criteria](https://constructed-2026.devpost.com/)

| Question | What to inspect |
| --- | --- |
| Why does this matter? | Two different rules produce the same correct first answer. A teacher needs another observation. |
| What changes the outcome? | Swapping only the head start separates the higher line from the steeper one. |
| What works today? | The experiment, report and saved classroom run offline. The hosted report can prefill one of three teaching goals in Studio. |
| How will learning be assessed? | [The proposed pilot](devpost/PILOT.md) uses an equal-time comparison, a new graph after 24 hours and blind scoring. [The scoring sheet](devpost/pilot-scores.csv) is empty. |

## Reproduce the checks

- `npm run test:motion` checks the graph model, response rules and invalid inputs.
- `npm run build:motion` refreshes the self-contained web and mobile copies.
- `npm run test:motion:browser` checks the offline experience in a browser.
- `node scripts/build-devpost-architecture.cjs` renders the shared README and gallery diagram. Set `COGNIFY_BROWSER` to use a system Chromium browser.

## AI disclosure

AI tools assisted with implementation, prompts, tests, the illustration, writing and synthetic video narration. The demonstration uses scripted responses. The lab computes its results locally without model calls. No classroom learning outcomes are claimed.
