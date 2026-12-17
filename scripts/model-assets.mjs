// Publish the exact approved model to the static export as small immutable parts.
// The source is this site's own published model route; no third-party runtime service.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import manifest from '../lib/detector/manifest.json' with { type: 'json' };
const origin = 'https://shipsite-site-prj-0156686c-55b-turnitin-ai-det.lidaban2025.workers.dev';
const partBytes = 4 * 1024 * 1024;
for (const file of manifest.files) {
 const cachePath = `.cache/model-build/${file.sha256}`;
 let bytes;
 try { bytes = await readFile(cachePath); } catch {}
 const valid = data => data?.length === file.bytes && createHash('sha256').update(data).digest('hex') === file.sha256;
 if (!valid(bytes)) {
  bytes = Buffer.alloc(file.bytes);
  let next = 0;
  async function download() {
   while (next < file.bytes) {
    const start = next; next += partBytes;
    const end = Math.min(start + partBytes, file.bytes) - 1;
    let lastError;
    for (let attempt = 0; attempt < 4; attempt++) {
     try {
      let position = start;
      while (position <= end) {
       const response = await fetch(`${origin}/models/${file.path}?buildpart=${position}`, { headers: { Range: `bytes=${position}-${end}` }, signal: AbortSignal.timeout(60000) });
       if (response.status !== 206 || response.headers.get('content-range') !== `bytes ${position}-${end}/${file.bytes}`) throw Error(`Invalid model range: ${response.status}`);
       const part = Buffer.from(await response.arrayBuffer());
       if (!part.length || part.length > end - position + 1) throw Error('Invalid model part size');
       part.copy(bytes, position); position += part.length;
      }
      lastError = null; break;
     } catch (error) { lastError = error; }
    }
    if (lastError) throw lastError;
   }
  }
  await Promise.all(Array.from({ length: 6 }, download));
  if (!valid(bytes)) throw Error(`Model checksum mismatch: ${file.path}`);
  await mkdir(dirname(cachePath), { recursive: true }); await writeFile(cachePath, bytes);
 }
 for (let start = 0, index = 0; start < file.bytes; start += partBytes, index++) {
  const path = `dist/model-parts/${file.path}.part-${index}`;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes.subarray(start, Math.min(start + partBytes, file.bytes)));
 }
 console.log(`Verified static model: ${file.path} (${file.bytes} bytes, sha256 ${file.sha256})`);
}
