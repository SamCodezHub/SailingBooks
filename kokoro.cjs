const {app,ipcMain,utilityProcess} = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const dir = app.isPackaged ? path.join(process.resourcesPath,'kokoro') : path.join(__dirname,'release/kokoro');
const available = process.platform==='win32' && fs.existsSync(path.join(dir,'worker.cjs'));
let worker, pending, serial=0, idle;
ipcMain.on('kokoro-available', event=>{ event.returnValue=available; });
function shutdown() {
  clearTimeout(idle);
  worker?.kill();
  worker=null;
  pending?.resolve({error:'Narrator stopped'});
  pending=null;
}
app.on('before-quit',shutdown);
ipcMain.on('kokoro-stop',()=>{ if (pending) shutdown(); });
ipcMain.handle('kokoro-generate',async (_, {words,voice,rate,paragraph})=>{
  if (!available || !['af_heart','am_michael'].includes(voice) || ![0.75,1,1.25,1.5,2].includes(rate) ||
      !Array.isArray(words) || !words.length || words.length>100 ||
      words.some(w=>typeof w.text!=='string'||w.text.length>280||typeof w.punct!=='string'||w.punct.length>4 ||
        ![undefined,'','“'].includes(w.opening)))
    throw Error('Invalid narration request');
  if (pending) shutdown();
  clearTimeout(idle);
  if (!worker) {
    const child = worker = utilityProcess.fork(path.join(dir,'worker.cjs'),[],{serviceName:'Sailing Books narration'});
    child.on('exit',()=>{
      if (worker!==child) return;
      worker=null;
      pending?.resolve({error:'Narrator unavailable'});
      pending=null;
    });
    child.on('message',({id,error,samples,times})=>{
      if (pending?.id!==id) return;
      pending.resolve({error,samples,times});
      pending=null;
    });
  }
  const id=++serial;
  try {
    return await new Promise(resolve=>{
      pending={id,resolve};
      idle=setTimeout(shutdown,60000);
      worker.postMessage({words,voice,rate,id,paragraph:!!paragraph});
    });
  } finally {
    if (serial===id) {
      clearTimeout(idle);
      idle=setTimeout(shutdown,120000);
    }
  }
});
