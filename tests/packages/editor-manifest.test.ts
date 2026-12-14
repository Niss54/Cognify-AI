import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
const editorPackage = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../packages/@cognify-ai/editor/package.json', import.meta.url)),
    'utf8',
  ),
) as {
  repository?: { type?: string; url?: string; directory?: string };
};
describe('@cognify-ai/editor publish manifest',  () => {
  it('declares provenance repository metadata',  () => {
    expect(editorPackage.repository).toEqual({
      type: 'git',
      url: 'https://github.com/cognify-ai/cognify-ai',
      directory: 'packages/@cognify-ai/editor',
    });
  });
});
