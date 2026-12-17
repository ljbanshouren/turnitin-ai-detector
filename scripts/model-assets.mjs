// Publish the approved R2 release into the static export as bounded files.
// The cache is build-only; no weights are committed to the source tree.
import { readFile, writeFile, mkdir, stat, unlink, open } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const manifest = JSON.parse(await readFile('lib/detector/manifest.json', 'utf8'));
const bucket = 'turnitin-ai-detector-models-preview';
const storagePart = 240 * 1024 * 1024;
const chunkSize = 8 * 1024 * 1024;
await mkdir('.cache/model-assets', { recursive: true });
for (const file of manifest.files) {
  const cache = `.cache/model-assets/${file.sha256}`;
  let valid = false;
  try {
    if ((await stat(cache)).size === file.bytes) {
      valid = createHash('sha256').update(await readFile(cache)).digest('hex') === file.sha256;
    }
  } catch {}
  if (!valid) {
    const output = await open(cache, 'w');
    const hash = createHash('sha256');
    try {
      for (let i = 0; i < Math.ceil(file.bytes / storagePart); i++) {
        const key = file.bytes > storagePart ? `${file.path}.part${i}` : file.path;
        const temp = `${cache}.download`;
        execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'r2', 'object', 'get', `${bucket}/${key}`, '--file', temp, '--remote'], { stdio: 'inherit' });
        const data = await readFile(temp);
        if (data.length !== Math.min(storagePart, file.bytes - i * storagePart)) throw Error('model_download_truncated');
        hash.update(data);
        await output.write(data);
        await unlink(temp);
      }
      if (hash.digest('hex') !== file.sha256) throw Error('model_integrity_failed');
    } finally { await output.close(); }
  }
  const dir = `dist/model-assets/${file.path}`;
  await mkdir(dir, { recursive: true });
  const input = await open(cache, 'r');
  try {
    for (let start = 0; start < file.bytes; start += chunkSize) {
      const end = Math.min(start + chunkSize, file.bytes);
      const chunk = Buffer.alloc(end - start);
      const { bytesRead } = await input.read(chunk, 0, chunk.length, start);
      if (bytesRead !== chunk.length) throw Error('model_cache_truncated');
      await writeFile(`${dir}/${start}-${end - 1}.bin`, chunk);
    }
  } finally { await input.close(); }
}
console.log('Published verified model chunks into static export.');
