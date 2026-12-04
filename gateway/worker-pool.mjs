import { Worker } from 'node:worker_threads';

const failure = code=>Object.assign(new Error(code),{code});

export function createWorkerPool({maxWorkers=4,timeoutMs=5000,workerUrl=new URL('./worker.mjs',import.meta.url)}={}) {
  const slots = new Set();
  let closed = false;
  let closing;

  function settle(slot, value, error) {
    const job = slot.job;
    if (!job) return;
    slot.job = null;
    clearTimeout(job.timer);
    slot.worker.unref();
    if (error) job.reject(error);
    else job.resolve(value);
  }

  function retire(slot, code) {
    if (slot.retiring) return slot.retiring;
    slot.retiring = slot.worker.terminate().catch(()=>{}).then(()=>{
      slots.delete(slot);
      settle(slot,undefined,failure(code));
    });
    return slot.retiring;
  }

  function spawn() {
    const worker = new Worker(workerUrl,{resourceLimits:{maxOldGenerationSizeMb:128}});
    const slot = {worker,job:null,retiring:null};
    slots.add(slot);
    worker.on('message',value=>{
      if (!slot.retiring) settle(slot,value);
    });
    worker.on('messageerror',()=>retire(slot,'E_INTERNAL'));
    worker.on('error',()=>retire(slot,'E_INTERNAL'));
    worker.on('exit',()=>{
      if (slot.retiring) return;
      slots.delete(slot);
      settle(slot,undefined,failure('E_INTERNAL'));
    });
    return slot;
  }

  return {
    get active() {
      return [...slots].filter(slot=>slot.job).length;
    },
    async run(name,args,kind='legacy') {
      if (closed) throw failure('E_INTERNAL');
      let slot = [...slots].find(entry=>!entry.job&&!entry.retiring);
      if (!slot) {
        if (slots.size>=maxWorkers) throw failure('E_BUSY');
        try { slot=spawn(); }
        catch { throw failure('E_INTERNAL'); }
      }
      slot.worker.ref();
      return new Promise((resolve,reject)=>{
        const timer = setTimeout(()=>retire(slot,'E_TIMEOUT'),timeoutMs);
        slot.job = {resolve,reject,timer};
        try { slot.worker.postMessage({kind,name,args}); }
        catch { settle(slot,undefined,failure('E_INTERNAL')); }
      });
    },
    close() {
      closed = true;
      closing ??= Promise.all([...slots].map(slot=>retire(slot,'E_INTERNAL')));
      return closing;
    },
  };
}
