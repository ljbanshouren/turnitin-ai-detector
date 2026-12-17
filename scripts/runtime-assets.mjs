import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
await mkdir('dist/runtime',{recursive:true});
await build({entryPoints:['lib/detector/inference.worker.ts'],outdir:'dist/runtime',bundle:true,format:'esm',platform:'browser',splitting:true,target:'es2022',minify:true});
for(const name of ['ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm']){
 const data=await readFile(`node_modules/onnxruntime-web/dist/${name}`);
 if(data.length>25*1024*1024)throw Error('runtime_asset_too_large');
 await writeFile(`dist/runtime/${name}`,data);
 console.log(name,data.length,createHash('sha256').update(data).digest('hex'));
}
