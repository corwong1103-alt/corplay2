import { parentPort, threadId } from 'node:worker_threads';

parentPort.on('message', ({args}) => {
  if (args?.operation === 'slow') return;
  if (args?.operation === 'crash') process.exit(1);
  parentPort.postMessage({ok:true,value:threadId});
});
