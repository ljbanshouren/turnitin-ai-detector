import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
await mkdir('dist/runtime',{recursive:true});
for(const name of ['ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm']){
 const data=await readFile(`node_modules/onnxruntime-web/dist/${name}`);
 if(data.length>25*1024*1024)throw Error('runtime_asset_too_large');
 await writeFile(`dist/runtime/${name}`,data);
 console.log(name,data.length,createHash('sha256').update(data).digest('hex'));
}

await import('./model-assets.mjs');
