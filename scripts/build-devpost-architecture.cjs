// Render the same diagram for the README and the Devpost gallery.
// Run from the repository root. Set COGNIFY_BROWSER to a local Chromium executable if needed.
async function renderArchitecture() {
  const fs = await import('node:fs');
  const { chromium } = await import('@playwright/test');
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const icons = await import('lucide-react');

  const icon = (name, size = 42) =>
    renderToStaticMarkup(createElement(icons[name], { size, strokeWidth: 1.8 }));
  const mark = fs.readFileSync('public/cognify-ai-mark.png').toString('base64');
  const node = (symbol, title, description) => `
  <article>
    <div>${icon(symbol)}<h2>${title}</h2></div>
    <p>${description}</p>
  </article>`;
  const arrow = icon('ArrowRight', 46);
  const diagram = `<!doctype html><html lang="en"><meta charset="utf-8">
<title>Cognify AI architecture</title>
<style>
*{box-sizing:border-box;margin:0}
body{font-family:"Segoe UI",Arial,sans-serif;color:#faf8ff;background:
 radial-gradient(ellipse at 84% 0%,#352151 0%,transparent 42%),
 radial-gradient(ellipse at 0% 90%,#221836 0%,transparent 50%),#0e0b19;
 padding:62px 82px 48px;width:1800px;height:1125px}
header,section,aside,footer,article div,label,header div{display:flex;align-items:center}
header{justify-content:space-between;margin-bottom:52px}
header div{font-weight:700;font-size:43px;letter-spacing:-1.4px;gap:14px}
img{width:73px}
h1{font-size:59px;letter-spacing:-2px;line-height:1.17}
label{font-size:28px;font-weight:650;letter-spacing:2px;color:var(--accent);gap:20px}
label:after{content:'';height:1px;background:#443957;flex:1}
label span{font-size:26px;letter-spacing:0;color:#c5c0d3;font-weight:400}
.lab{--accent:#ffc287;--edge:#6f4d46;--panel:#2a1b26}
.studio{--accent:#caa4ff;--edge:#5d4880;--panel:#221934}
section{gap:17px;color:var(--accent);margin-top:22px}
article{flex:1;padding:31px 32px;border:2px solid var(--edge);border-radius:24px;height:194px;
 background:linear-gradient(125deg,var(--panel),#191526)}
article div{gap:17px}
h2{font-size:35px;letter-spacing:-.8px;color:white;line-height:1.25}
p{font-size:27px;line-height:1.32;color:#e4deef;margin-top:14px}
aside{height:132px;gap:23px;font-size:27px;justify-content:center;color:#dcd7e8}
aside b{color:#83e5cc;font-weight:600}
aside svg{color:#83e5cc}
aside:before,aside:after{content:"";height:1px;border-bottom:2px dashed #407064;flex:1}
footer{margin-top:46px;border-top:1px solid #4d405f;padding-top:32px;align-items:flex-start;gap:42px}
footer div{flex:1;display:grid;grid-template-columns:50px 1fr;column-gap:14px;row-gap:7px}
footer svg{color:#c9b1f3;grid-row:1/3}
footer b{font-size:26px;font-weight:600;color:#f2edf9}
footer span{font-size:24px;line-height:1.38;color:#c8c1d8}
</style>
<header><div><img src="data:image/png;base64,${mark}">Cognify AI</div><h1>From a prediction to the next lesson</h1></header>
<main class="lab">
<label>MOTION LAB <span>Runs on the device, even offline</span></label>
<section>
${node('ChartNoAxesCombined', 'Predict', 'Pick the faster rover and explain<br>which part of the graph matters.')}
${arrow}
${node('ArrowLeftRight', 'Test the rule', 'JavaScript swaps the 12 m lead.<br>Both speeds stay fixed.')}
${arrow}
${node('ClipboardCheck', 'Review the evidence', 'Compare both predictions with<br>the reason and a water tank task.')}
</section>
</main>
<aside>${icon('ArrowDown', 34)}<b>Optional link from the web report</b> A teacher sends one preset goal. Student answers stay on the device.</aside>
<main class="studio">
<label>AI STUDIO <span>Online classroom generation and playback</span></label>
<section>
${node('FilePenLine', 'Set a goal', 'Edit the suggested prompt or<br>start with a topic, PDF or PPTX.')}
${arrow}
${node('MessagesSquare', 'Build the class', 'Next.js coordinates the model,<br>AI teacher and classmates.')}
${arrow}
${node('Presentation', 'Teach and adapt', 'Play a scene, pause for questions,<br>edit slides or run a quiz.')}
</section></main>
<footer>
<div>${icon('Network')}<b>Web requests</b><span>Vercel forwards requests to the<br>Next.js app on Railway.</span></div>
<div>${icon('Database')}<b>Saved classrooms</b><span>Neon Postgres stores course data.<br>S3 storage holds media files.</span></div>
<div>${icon('Download')}<b>Browser exports</b><span>HTML for playback, PPTX for slides<br>and ZIP for classroom import.</span></div>
</footer></html>`;
  const browser = await chromium.launch({ executablePath: process.env.COGNIFY_BROWSER });
  try {
    const page = await browser.newPage({ viewport: { width: 1800, height: 1125 }, offline: true });
    await page.setContent(diagram);
    await page.evaluate(() => {
      for (const e of document.querySelectorAll('article,body,aside')) {
        if (e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight) {
          throw Error('Diagram overflow in ' + e.tagName);
        }
      }
    });
    await page.screenshot({ path: 'devpost/studio/gallery/08-architecture.png' });
  } finally {
    await browser.close();
  }
}
renderArchitecture().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
