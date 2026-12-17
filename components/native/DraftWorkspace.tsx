'use client';
import {useRef,useState} from 'react';
import type {UiStrings} from '@/lib/ui-strings';
import {capabilityRunners} from '@/lib/capabilities';
import {countWords} from '@/lib/detector/text';
import {track} from '@/lib/shipsite-events';
import type {Finding,Progress} from '@/lib/detector/engine';
export function DraftWorkspace({t}:{t:UiStrings}){
 const [text,setText]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState<Progress|null>(null),[result,setResult]=useState<{findings:Finding[];confidence:number;words:number}|null>(null),[copied,setCopied]=useState(false);
 const [partial,setPartial]=useState<Finding[]>([]);
 const input=useRef<HTMLTextAreaElement>(null);const words=countWords(text);
 async function review(){if(!words){setError(t.missing);input.current?.focus();return;}setBusy(true);setPartial([]);setError('');setResult(null);try{const response=await capabilityRunners['draft-analysis']({draft:text},{params:{},onProgress:setProgress,onFinding:f=>setPartial(previous=>[...previous,f])});if(response.assessment)setResult(response.assessment);}catch(e){track('task_failed',{tool:'draft-analysis',reason:'analysis_failed'});setError(`${t.error} ${e instanceof Error?e.message:''}`);}finally{setBusy(false);}}
 async function file(file?:File){if(!file)return;if(!file.name.toLowerCase().endsWith('.txt')){setError(t.txtError);return;}setText(await file.text());setResult(null);setError('');}
 const pct=progress?Math.round(progress.total?progress.completed/progress.total*100:0):0;
 const summary=result?`${t.summary}: ${Math.round(result.confidence*100)}%. ${result.words} ${t.words}. ${t.limitation}`:'';
 return <section id="draft-tool" className="workspace" data-tool="draft-analysis" data-capability="draft-analysis" data-operation="draft-analysis" data-state={busy?'running':error?'error':result?'success':'idle'} data-tool-state={busy?'running':error?'error':result?'success':'idle'} aria-busy={busy}>
 <div className="work-grid"><div className="editor"><div className="editor-label"><label htmlFor="draft">{t.draft}</label><span>{words} {t.words}</span></div><textarea ref={input} id="draft" name="draft" data-tool-input="draft" data-input="draft" value={text} placeholder={t.placeholder} onChange={e=>{setText(e.target.value);setResult(null);}}/>
 <div className="file-line"><label className="file-button">{t.choose}<input type="file" accept=".txt,text/plain" name="txt" data-tool-input="txt" data-input="txt" onChange={e=>void file(e.target.files?.[0])}/></label><button className="quiet" onClick={()=>{setText('');setResult(null);setError('');input.current?.focus();}}>{t.clear}</button></div>
 {error&&<p className="error" role="alert">{error}</p>}{words>0&&words<100&&<p className="hint">{t.short}</p>}
 <button className="primary" data-jtbd-action="run" data-tool-action="run" data-tool-run data-run data-tool-primary aria-disabled={busy} onClick={()=>{if(!busy)void review();}}>{busy?t.working:words?t.start:t.missing}</button><p className="hint">{t.loading}</p>
 </div>
 {<div className="findings" data-tool-output data-result data-state={busy?"running":error?"error":result?"success":"idle"} aria-live="polite">{busy&&<><h2>{progress?.stage==='download'?t.downloadStage:progress?.stage==='analyze'?t.passageStage:t.prepareStage}</h2><progress aria-label={t.working} value={pct} max="100"/><p>{progress?.stage==='analyze'?`${progress.completed} / ${progress.total} ${t.passage}`:`${pct}%`}</p>{partial.map((f,i)=><p key={i}>{t.passage} {i+1}: {Math.round(f.confidence*100)}%</p>)}</>}{result&&<><h2>{t.summary}</h2><strong className="confidence">{Math.round(result.confidence*100)}%</strong><p>{t.summary}</p><p>{t.coverage} {result.words} {t.words}</p><p className="boundary">{t.limitation}</p><div className="passages">{result.findings.map((f,i)=><details key={f.start}><summary>{t.passage} {i+1} — {Math.round(f.confidence*100)}% <small>{t.locate} {f.start}–{f.end}</small></summary><p>{f.text}</p><button className="quiet" onClick={()=>{input.current?.focus();input.current?.setSelectionRange(f.start,f.end);}}>{t.locate}</button></details>)}</div><button className="secondary" onClick={async()=>{await navigator.clipboard.writeText(summary);track('export',{tool:'draft-analysis',format:'clipboard'});setCopied(true);}}>{copied?t.copied:t.copy}</button></> }</div>}
 </div></section>
}
