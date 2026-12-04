import { parentPort } from 'node:worker_threads';
import { callTool } from './service.mjs';
import { errorEnvelope } from './errors.mjs';

async function run({kind,name,args}) {
  switch (kind) {
    case 'legacy': return callTool(name,args);
    case 'product': return (await import('./product.mjs')).callTool(name,args);
    case 'export': return (await import('./reading-export.mjs')).exportEvidencePack(args);
    case 'verify': return (await import('./reading-export.mjs')).verifyEvidencePack(args);
    default: throw new Error('Unknown worker task');
  }
}

parentPort.on('message',async task=>{
  try { parentPort.postMessage({ok:true,value:await run(task)}); }
  catch (error) {
    const envelope = task.kind==='legacy' ? errorEnvelope
      : (await import('./product-errors.mjs')).errorEnvelope;
    parentPort.postMessage({ok:false,error:envelope(error)});
  }
});
