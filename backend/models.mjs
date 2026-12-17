import approved from '../lib/detector/manifest.json' with { type: 'json' };

const PART_BYTES = 240 * 1024 * 1024;
const fail = (error, status, manifest = false) => Response.json(
  manifest ? { manifest: null, error } : { error },
  { status, headers: { 'Cache-Control': 'no-store' } },
);
function validPath(path) {
  return path.length > 0 && !/[\\\u0000?#]/.test(path) &&
    !path.split('/').some(segment => !segment || segment === '.' || segment === '..');
}
async function published(env) {
  if (!env.MODELS) return { error: 'model_not_published' };
  const object = await env.MODELS.get('manifest.json');
  if (!object) return { error: 'model_not_published' };
  let manifest;
  try { manifest = await object.json(); } catch { return { error: 'model_manifest_invalid' }; }
  // Only the exact release whose hashes are pinned in this candidate is approved.
  // New releases require verifying their bytes and licenses before changing the pins.
  if (!manifest || manifest.engine !== approved.engine ||
      manifest.source_revision !== approved.source_revision ||
      manifest.deployment_version !== approved.deployment_version ||
      manifest.quantization !== approved.quantization ||
      !Array.isArray(manifest.files) || manifest.files.length !== approved.files.length ||
      !approved.files.every((pin, i) => Object.keys(pin).every(k => manifest.files[i]?.[k] === pin[k]))) {
    return { error: 'model_manifest_invalid' };
  }
  return { manifest };
}
function parts(file) {
  return Array.from({ length: Math.ceil(file.bytes / PART_BYTES) }, (_, i) => ({
    key: file.bytes > PART_BYTES ? `${file.path}.part${i}` : file.path,
    bytes: Math.min(PART_BYTES, file.bytes - i * PART_BYTES),
  }));
}
async function present(bucket, file) {
  const objects = await Promise.all(parts(file).map(part => bucket.head(part.key)));
  return objects.every((object, i) => object && object.size === parts(file)[i].bytes);
}
export async function models(request, env) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/models/')) return null;
  if (!['GET', 'HEAD'].includes(request.method)) return fail('method_not_allowed', 405);
  const isManifest = url.pathname === '/models/manifest.json';
  let key;
  try { key = decodeURIComponent(url.pathname.slice(8)); } catch { return fail('invalid_asset_path', 400); }
  if (!validPath(key)) return fail('invalid_asset_path', 400);
  try {
    const release = await published(env);
    if (release.error) return fail(release.error, 503, isManifest);
    const { manifest } = release;
    if (isManifest) {
      if (!(await Promise.all(manifest.files.map(file => present(env.MODELS, file)))).every(Boolean)) {
        return fail('model_not_published', 503, true);
      }
      return new Response(request.method === 'HEAD' ? null : JSON.stringify({ manifest, error: null }), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' },
      });
    }
    const file = manifest.files.find(file => file.path === key);
    if (!file || !await present(env.MODELS, file)) return fail('model_asset_not_found', 404);
    const headers = {
      'Content-Type': file.content_type, 'Content-Length': String(file.bytes),
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: `"${file.sha256}"`, 'X-Content-Type-Options': 'nosniff', 'Accept-Ranges': 'bytes',
    };
    if (request.headers.get('If-None-Match')?.split(',').some(tag => ['*', headers.ETag, `W/${headers.ETag}`].includes(tag.trim()))) {
      return new Response(null, { status: 304, headers });
    }
    if (request.method === 'HEAD') return new Response(null, { headers });
    let start = 0, end = file.bytes - 1, status = 200;
    const range = request.headers.get('Range');
    if (range && (!request.headers.has('If-Range') || request.headers.get('If-Range') === headers.ETag)) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || (!match[1] && !match[2])) return fail('invalid_range', 416);
      if (!match[1]) start = Math.max(0, file.bytes - Number(match[2]));
      else { start = Number(match[1]); if (match[2]) end = Math.min(Number(match[2]), end); }
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= file.bytes || (!match[1] && Number(match[2]) === 0)) {
        return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${file.bytes}`, 'Cache-Control': 'no-store' } });
      }
      status = 206;
      headers['Content-Range'] = `bytes ${start}-${end}/${file.bytes}`;
      headers['Content-Length'] = String(end - start + 1);
    }
    // Pass a single R2 range through directly. Do not re-pump its body in JS:
    // the runtime owns the stream lifetime and backpressure until delivery completes.
    const firstPart = Math.floor(start / PART_BYTES);
    if (firstPart === Math.floor(end / PART_BYTES)) {
      const object = await env.MODELS.get(parts(file)[firstPart].key, {
        range: { offset: start % PART_BYTES, length: end - start + 1 },
      });
      if (!object) return fail('model_asset_missing', 503);
      return new Response(object.body, { status, headers });
    }
    // Stream sequentially across multipart boundaries without buffering the model.
    let position = start;
    let reader;
    const stream = new ReadableStream({
      async pull(controller) {
        try {
          while (position <= end) {
            if (!reader) {
              const index = Math.floor(position / PART_BYTES);
              const length = Math.min(end - position + 1, PART_BYTES - position % PART_BYTES);
              const object = await env.MODELS.get(parts(file)[index].key, { range: { offset: position % PART_BYTES, length } });
              if (!object) throw new Error('model_asset_missing');
              reader = object.body.getReader();
            }
            const result = await reader.read();
            if (result.done) { reader = undefined; continue; }
            position += result.value.byteLength;
            controller.enqueue(result.value);
            return;
          }
          controller.close();
        } catch (error) { controller.error(error); }
      },
      async cancel(reason) { await reader?.cancel(reason); },
    });
    return new Response(stream, { status, headers });
  } catch {
    return fail('model_not_published', 503, isManifest);
  }
}
