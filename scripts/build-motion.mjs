import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = (name) => readFileSync('public/motion/' + name, 'utf8');
let html = read('index.html')
  .replace('<body>', '<body data-standalone>')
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
mkdirSync('devpost/site', { recursive: true });
writeFileSync('devpost/site/index.html', html);
