import type {Assessment,Finding,Progress} from './engine';
let worker:Worker|undefined;
let sequence=0;
// Isolate WASM so even native inference can be cancelled without freezing UI.
export function analyzeOnDevice(text:string,progress:(p:Progress)=>void,finding:((f:Finding)=>void)|undefined,signal?:AbortSignal):Promise<Assessment>{
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(Error('review_cancelled'));return;}
  worker??=new Worker('/runtime/inference.worker.js', {type:'module'});
  const active=worker,id=++sequence;
  const cleanup=()=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel);active.onmessage=null;active.onerror=null;};
  const fail=(error:Error)=>{cleanup();active.terminate();if(worker===active)worker=undefined;reject(error);};
  const cancel=()=>fail(Error('review_cancelled'));
  const timer=setTimeout(()=>fail(Error('review_timeout: Please retry on a faster connection or device.')),210000);
  signal?.addEventListener('abort',cancel,{once:true});
  active.onerror=()=>fail(Error('model_worker_failed'));
  active.onmessage=event=>{const data=event.data;if(data.id!==id)return;if(data.error){fail(Error(data.error));return;}if(data.progress)progress(data.progress);if(data.finding)finding?.(data.finding);if(data.result){cleanup();resolve(data.result);}};
  active.postMessage({id,text});
 });
}
