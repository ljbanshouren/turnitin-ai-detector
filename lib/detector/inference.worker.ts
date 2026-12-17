import {analyze} from './engine';
self.onmessage = async (event: MessageEvent<{id:number;text:string}>) => {
 const {id,text}=event.data;
 try {
  const result=await analyze(text,progress=>self.postMessage({id,progress}),finding=>self.postMessage({id,finding}));
  self.postMessage({id,result});
 } catch(error) { self.postMessage({id,error:error instanceof Error?error.message:'inference_failed'}); }
};
