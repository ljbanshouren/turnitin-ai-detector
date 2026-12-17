import type {Assessment,Finding,Progress} from './engine';
let worker:Worker|undefined;
let sequence=0;
// Only real work (received bytes, a completed stage or a finding) renews the
// deadline. A worker heartbeat must never keep a stalled native call alive.
export const REVIEW_INACTIVITY_MS=120000;
export const REVIEW_NATIVE_INACTIVITY_MS=210000;
export function analyzeOnDevice(text:string,progress:(p:Progress)=>void,finding:((f:Finding)=>void)|undefined,signal?:AbortSignal):Promise<Assessment>{
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(Error('review_cancelled'));return;}
  worker??=new Worker('/runtime/inference.worker.js', {type:'module'});
  const active=worker,id=++sequence;
  let timer:ReturnType<typeof setTimeout>,lastStage='',lastCompleted=-1,lastFraction=-1,settled=false;
  const cleanup=()=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel);active.onmessage=null;active.onerror=null;};
  const fail=(error:Error)=>{if(settled)return;settled=true;cleanup();active.terminate();if(worker===active)worker=undefined;reject(error);};
  const cancel=()=>fail(Error('review_cancelled'));
  const renew=(stage:string)=>{clearTimeout(timer);timer=setTimeout(()=>fail(Error('review_timeout: No progress was received. Check your connection and available memory, then retry.')),stage==='prepare'||stage==='analyze'?REVIEW_NATIVE_INACTIVITY_MS:REVIEW_INACTIVITY_MS);};
  renew('download');
  signal?.addEventListener('abort',cancel,{once:true});
  active.onerror=()=>fail(Error('model_worker_failed'));
  active.onmessage=event=>{const data=event.data;if(data.id!==id||settled)return;if(data.error){fail(Error(data.error));return;}if(data.progress){const p:Progress=data.progress;if(p.stage!==lastStage||p.completed>lastCompleted||p.fraction>lastFraction){renew(p.stage);lastStage=p.stage;lastCompleted=p.completed;lastFraction=p.fraction;}progress(p);}if(data.finding){renew('analyze');finding?.(data.finding);}if(data.result){settled=true;cleanup();resolve(data.result);}};
  active.postMessage({id,text});
 });
}
