# Cognify AI | Motion Lab

[Open the lesson](devpost/site/index.html) · [Read the story](devpost/DEVPOST.md)

Download the HTML and open it in Chrome or Edge. No sign-in or network is required. The activity uses sample responses from the person operating it. Restart clears the attempt. A saved file stays on your device.

## Try it in 90 seconds

1. Open Motion Lab. Choose **Atlas** and **The line is higher.** Both height and slope point to Atlas.
2. Switch the head start. Predict **Pip**. Press **Play** and watch the gap close.
3. At 12 seconds both rovers are 24 m from base. Click **+1 s**. Read 26 m and 25 m. Why did they separate?
4. Choose **Tank A**. Enter **3** and **1** litres per minute. Review the stated rule, the failed prediction and the calculation together.
5. Open **Plan follow-up in Cognify** and reveal the teaching key. Try the same activity again with the steeper-line explanation and Atlas both times. The report changes.

## Reproduce

- Run `node scripts/build-motion.mjs` to bundle the four files under `public/motion`.
- Use `node scripts/serve-motion.mjs` for a local preview at http://127.0.0.1:4318/ without the full studio.
- Run `node --test tests/motion.test.cjs` for the graph model, report logic and invalid inputs.
- With Playwright and Chrome installed, set `COGNIFY_BROWSER` to the Chrome executable or use Playwright Chromium. Run `npm run test:motion:browser` in the full workspace to test the offline walkthrough, download and reset.
- For static hosting publish only `devpost/site`. The full studio can separately serve `/motion/index.html` and pass a preset category to the AI classroom.

The walkthrough is scripted. See the [proposed classroom pilot](devpost/PILOT.md) for the learning outcome, comparison group and marking scheme.
