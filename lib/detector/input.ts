// Both the page and capability runner use this path: never feed PDF bytes to NLP.
export async function readDraft(input: string | File, signal?: AbortSignal): Promise<string> {
 const check=()=>{if(signal?.aborted)throw Error('review_cancelled');};
 check();
 if(typeof input==='string')return input;
 if(!/\.pdf$/i.test(input.name)&&input.type!=='application/pdf'){
  if(!/\.txt$/i.test(input.name)&&input.type!=='text/plain')throw Error('unsupported_draft_file');
  const text=await input.text();check();return text;
 }
 const {getDocument,GlobalWorkerOptions}=await import('pdfjs-dist');
 GlobalWorkerOptions.workerSrc='/runtime/pdf.worker.min.mjs';
 const task=getDocument({data:new Uint8Array(await input.arrayBuffer()),cMapUrl:'/pdfjs/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdfjs/standard_fonts/',wasmUrl:'/pdfjs/wasm/'});
 const abort=()=>{void task.destroy();};
 signal?.addEventListener('abort',abort,{once:true});
 try {
  check();const pdf=await task.promise;const pages:string[]=[];
  for(let n=1;n<=pdf.numPages;n++){
   check();const page=await pdf.getPage(n);const content=await page.getTextContent();
   // EOL markers preserve reading order without turning every positioned glyph
   // into its own passage. All pages and all text items are retained.
   pages.push(content.items.map(item=>'str' in item?item.str+(item.hasEOL?'\n':' '):'').join(''));
   page.cleanup();
  }
  check();const text=pages.join('\n\n');
  if(!text.trim())throw Error('pdf_has_no_extractable_text');
  return text;
 } finally {signal?.removeEventListener('abort',abort);await task.destroy();}
}
