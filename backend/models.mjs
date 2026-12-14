import manifest from '../lib/detector/manifest.json' with { type: 'json' };
export async function models(request,env) {
 const url=new URL(request.url);
 if(!url.pathname.startsWith('/models/'))return null;
 if(!['GET','HEAD'].includes(request.method))return Response.json({error:'method_not_allowed'},{status:405});
 if(url.pathname==='/models/manifest.json')return Response.json(manifest,{headers:{'Cache-Control':'public, max-age=3600'}});
 const key=decodeURIComponent(url.pathname.slice(8));const file=manifest.files.find(f=>f.path===key);
 if(!file)return Response.json({error:'model_asset_not_found'},{status:404});
 const headers={'Content-Type':file.content_type,'Content-Length':String(file.bytes),'Cache-Control':'public, max-age=31536000, immutable','ETag':`"${file.sha256}"`,'X-Content-Type-Options':'nosniff'};
 if(request.method==='HEAD')return new Response(null,{headers});
 const chunk=240*1024*1024;
 const range=request.headers.get('Range')?.match(/^bytes=(\d+)-(\d+)$/);
 if(range){
  const start=Number(range[1]),end=Number(range[2]);
  if(start>end||end>=file.bytes||end-start>=24*1024*1024)return new Response(null,{status:416});
  const part=Math.floor(start/chunk);if(file.bytes>chunk&&Math.floor(end/chunk)!==part)return new Response(null,{status:416});
  const object=await env.MODELS.get(file.bytes>chunk?`${key}.part${part}`:key,{range:{offset:file.bytes>chunk?start%chunk:start,length:end-start+1}});
  if(!object)return Response.json({error:'model_asset_missing'},{status:503});
  return new Response(object.body,{status:206,headers:{...headers,'Content-Length':String(end-start+1),'Content-Range':`bytes ${start}-${end}/${file.bytes}`,'Accept-Ranges':'bytes'}});
 }
 if(file.bytes>chunk){
  return Response.json({error:'range_required'},{status:400});
 }
 const object=await env.MODELS.get(key);if(!object)return Response.json({error:'model_asset_not_found'},{status:404});
 return new Response(object.body,{headers});
}
