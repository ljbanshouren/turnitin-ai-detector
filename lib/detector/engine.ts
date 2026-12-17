import { countWords, splitPassages, aggregate } from './text';
import manifest from './manifest.json';
export type Progress = { stage: 'download' | 'prepare' | 'analyze' | 'complete'; fraction: number; completed: number; total: number };
export type Finding = { start: number; end: number; text: string; words: number; confidence: number };
export type Assessment = { text: string; words: number; findings: Finding[]; confidence: number; engine: string; coverage: number };
let ready: Promise<{session: import('onnxruntime-web/wasm').InferenceSession; tokenizer: Awaited<ReturnType<typeof import('@huggingface/transformers').AutoTokenizer.from_pretrained>>}> | undefined;
async function checkedAsset(file: typeof manifest.files[number], update: (n:number)=>void) {
 const cache = 'caches' in globalThis ? await caches.open(manifest.deployment_version) : null;
 const url = `/models/${file.path}`;
 let stored = await cache?.match(url);
 let bytes = stored ? new Uint8Array(await stored.arrayBuffer()) : new Uint8Array(file.bytes);
 const digest = async () => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');
 if (stored && (bytes.length !== file.bytes || await digest() !== file.sha256)) {
  await cache?.delete(url); stored=undefined; bytes=new Uint8Array(file.bytes);
 }
 if(stored) update(file.bytes);
 else {
  const step=8*1024*1024, counts=new Array(Math.ceil(file.bytes/step)).fill(0);let next=0;
  await Promise.all(Array.from({length:4},async()=>{
   for(;;){const index=next++;const start=index*step;if(start>=file.bytes)return;const end=Math.min(start+step,file.bytes)-1;
    for(let attempt=0;;attempt++){
     const controller=new AbortController();let timer=setTimeout(()=>controller.abort(),20000);counts[index]=0;
     try {
      const partUrl=`/model-assets/${file.path}/${start}-${end}.bin`;
      const cached=await cache?.match(partUrl);
      const response=cached ?? await fetch(partUrl,{signal:controller.signal});
      if(!response.ok)throw Error('model_download_failed');
      if(!response.body)throw Error('model_download_failed');
      const reader=response.body.getReader();let received=0;
      try {for(;;){const {done,value}=await reader.read();if(done)break;
       if(received+value.length>end-start+1)throw Error('model_range_overflow');
       bytes.set(value,start+received);received+=value.length;counts[index]=received;
       // Renew only on bytes, not a timer heartbeat, including slow WebKit downloads.
       clearTimeout(timer);timer=setTimeout(()=>controller.abort(),20000);update(counts.reduce((a,b)=>a+b,0));
      }} finally {reader.releaseLock();}
      if(received!==end-start+1)throw Error('model_range_truncated');break;
     } catch(e){if(attempt>=2)throw e;} finally{clearTimeout(timer);}
    }
   }
  }));
 }
 if(await digest()!==file.sha256)throw Error('model_integrity_failed');
 // Cache bounded chunks only after verifying the entire asset. Cloning a 477 MB
 // Response for Cache.put can exhaust WebKit's memory alongside the WASM heap.
 if(!stored && cache){
  const step=8*1024*1024;
  for(let start=0;start<file.bytes;start+=step){
   const end=Math.min(start+step,file.bytes)-1;
   try{await cache.put(`/model-assets/${file.path}/${start}-${end}.bin`,new Response(bytes.slice(start,end+1),{headers:{'Content-Type':file.content_type}}));}catch{break;}
  }
 }
 return bytes;
}
async function load(progress:(p:Progress)=>void){
 if(!ready)ready=(async()=>{
 const total=manifest.files.reduce((n,f)=>n+f.bytes,0);let completed=0;
 const assets:Uint8Array[]=[];
 for(const file of manifest.files){assets.push(await checkedAsset(file,n=>progress({stage:'download',fraction:(completed+n)/total*.45,completed:completed+n,total})));completed+=file.bytes;}
 progress({stage:'prepare',fraction:.46,completed:0,total:1});
 const ort=await import('onnxruntime-web/wasm');
 ort.env.wasm.wasmPaths='/runtime/';ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
 const { DebertaV2Tokenizer }=await import('@huggingface/transformers');
 // Use the verified JSON bytes, not a second potentially truncated HTTP fetch.
 const jsonAsset=(name:string)=>JSON.parse(new TextDecoder().decode(assets[manifest.files.findIndex(f=>f.path.endsWith('/'+name))]));
 const tokenizer=new DebertaV2Tokenizer(jsonAsset('tokenizer.json'),jsonAsset('tokenizer_config.json'));
 const session=await ort.InferenceSession.create(assets[0],{executionProviders:['wasm'],graphOptimizationLevel:'all'});
 return {session,tokenizer};
 })().catch(e=>{ready=undefined;throw e;});
 return ready;
}
export async function analyze(text:string,progress:(p:Progress)=>void,onFinding?:(finding:Finding)=>void):Promise<Assessment>{
 if(!countWords(text))throw Error('empty_draft');
 const {session,tokenizer}=await load(progress); const ort=await import('onnxruntime-web/wasm');
 // Bound attention work by actual tokens, not word counts: PDF identifiers and
 // URLs can produce many subwords. Split source spans (never truncate tokens),
 // so offsets, word weighting and full-document coverage remain genuine.
 const chunks=splitPassages(text);const findings:Finding[]=[];
 for(let i=0;i<chunks.length;i++){
 const chunk=chunks[i];const tokens=await tokenizer(chunk.text,{truncation:false,padding:false});
 const ids=tokens.input_ids;const mask=tokens.attention_mask;
 if(Number(ids.dims.at(-1))>256){
  const middle=Math.floor(chunk.text.length/2);
  const boundaries=[...chunk.text.matchAll(/\s+/gu)].map(m=>m.index!+m[0].length).filter(n=>n>0&&n<chunk.text.length);
  const cut=boundaries.sort((a,b)=>Math.abs(a-middle)-Math.abs(b-middle))[0] ?? middle;
  if(cut<=0||cut>=chunk.text.length)throw Error('passage_token_limit');
  const parts=[{start:chunk.start,end:chunk.start+cut,text:chunk.text.slice(0,cut)},{start:chunk.start+cut,end:chunk.end,text:chunk.text.slice(cut)}].map(p=>({...p,words:countWords(p.text)}));
  chunks.splice(i,1,...parts);i--;continue;
 }
 const covered=findings.reduce((n,f)=>n+f.words,0);
 progress({stage:'analyze',fraction:.5+.48*covered/countWords(text),completed:i,total:chunks.length});
 const results=await session.run({input_ids:new ort.Tensor('int64',BigInt64Array.from(ids.data as BigInt64Array),ids.dims),attention_mask:new ort.Tensor('int64',BigInt64Array.from(mask.data as BigInt64Array),mask.dims)});
 const logit=Number(results.logits.data[0]);const confidence=1/(1+Math.exp(-logit));findings.push({...chunk,confidence});onFinding?.(findings[findings.length-1]);
 }
 progress({stage:'complete',fraction:1,completed:chunks.length,total:chunks.length});
 return {text,words:countWords(text),findings,confidence:aggregate(findings.map(f=>({...f,signal:f.confidence}))),engine:manifest.deployment_version,coverage:findings.reduce((n,f)=>n+f.words,0)/countWords(text)*100};
}
