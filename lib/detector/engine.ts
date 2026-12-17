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
     const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);
     try {
      const response=await fetch(`${url}?segment=${start}-${end}`,{signal:controller.signal,cache:'no-store',headers:{Range:`bytes=${start}-${end}`}});
      if(response.status!==206 || response.headers.get('content-range')!==`bytes ${start}-${end}/${file.bytes}`)throw Error('model_range_invalid');
      const data=new Uint8Array(await response.arrayBuffer());
      if(data.length!==end-start+1)throw Error('model_range_truncated');
      bytes.set(data,start);counts[index]=data.length;update(counts.reduce((a,b)=>a+b,0));break;
     } catch(e){if(attempt>=2)throw e;} finally{clearTimeout(timer);}
    }
   }
  }));
 }
 if(await digest()!==file.sha256)throw Error('model_integrity_failed');
 if(!stored && cache){try{await cache.put(url,new Response(bytes,{headers:{'Content-Type':file.content_type}}));}catch{/* Storage can be unavailable without stopping inference. */}}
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
 const chunks=splitPassages(text);const findings:Finding[]=[];
 for(let i=0;i<chunks.length;i++){
 progress({stage:'analyze',fraction:.5+.48*i/chunks.length,completed:i,total:chunks.length});
 const chunk=chunks[i];const tokens=await tokenizer(chunk.text,{truncation:false,padding:false});
 const ids=tokens.input_ids;const mask=tokens.attention_mask;
 if(Number(ids.dims.at(-1))>512)throw Error('passage_token_limit');
 const results=await session.run({input_ids:new ort.Tensor('int64',BigInt64Array.from(ids.data as BigInt64Array),ids.dims),attention_mask:new ort.Tensor('int64',BigInt64Array.from(mask.data as BigInt64Array),mask.dims)});
 const logit=Number(results.logits.data[0]);const confidence=1/(1+Math.exp(-logit));findings.push({...chunk,confidence});onFinding?.(findings[findings.length-1]);
 }
 progress({stage:'complete',fraction:1,completed:chunks.length,total:chunks.length});
 return {text,words:countWords(text),findings,confidence:aggregate(findings.map(f=>({...f,signal:f.confidence}))),engine:manifest.deployment_version,coverage:findings.reduce((n,f)=>n+f.words,0)/countWords(text)*100};
}
