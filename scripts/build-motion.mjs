import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = (name) => readFileSync('public/motion/' + name, 'utf8');
const markDataUri =
  'data:image/png;base64,' + readFileSync('public/cognify-ai-mark.png').toString('base64');
let html = read('index.html')
  .replace('<body>', '<body data-standalone>')
  .replaceAll('/cognify-ai-mark.png', markDataUri)
  .replace(
    '<link rel="stylesheet" href="motion.css">',
    () => `<style>${read('motion.css')}</style>`,
  );
for (const name of ['engine', 'motion']) {
  html = html
    .replace(`<script defer src="${name}.js"></script>`, '')
    .replace('</body>', () => `<script>\n${read(name + '.js')}\n</script></body>`);
}
if (/<script[^>]+src=|rel="stylesheet"/.test(html)) throw Error('External dependency');
for (const target of [
  'devpost/site/index.html',
  'devpost/studio/Motion-Lab.html',
  'android/app/src/main/assets/motion-lab/index.html',
  'apple/Sources/CognifyAIApp/Resources/OfflineLabs/motion-lab/index.html',
]) {
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, html);
}
