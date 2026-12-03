import { parentPort, workerData } from 'node:worker_threads';
import { callTool } from './service.mjs';
import { errorEnvelope } from './errors.mjs';
try {parentPort.postMessage({ok:true,value:callTool(workerData.name,workerData.args)});}
catch(e){parentPort.postMessage({ok:false,error:errorEnvelope(e)});}
