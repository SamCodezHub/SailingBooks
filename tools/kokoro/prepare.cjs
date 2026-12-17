const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const dir = path.resolve(__dirname, '../../release/kokoro');
fs.mkdirSync(dir, {recursive:true});
const base = 'https://huggingface.co/shawnahmed/Kokoro-82M-v1.0-ONNX-timestamped/resolve/02ff6fe940737afa4ecac05273a1633ba0bfda33/';
const assets = {
  'onnx/model_quantized.onnx':'f26ee4bb4e77f02282dfd3b135282b47a89fa60d6839dd42aa596dace4686d5b',
  'voices/af_heart.bin':'d583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b',
  'voices/am_michael.bin':'1d1f21dd8da39c30705cd4c75d039d265e9bc4a2a93ed09bc9e1b1225eb95ba1',
  'tokenizer.json':'77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34'
};
for (const [file, hash] of Object.entries(assets)) {
  const out = path.join(dir,path.basename(file));
  const valid = () => fs.existsSync(out) && createHash('sha256').update(fs.readFileSync(out)).digest('hex') === hash;
  if (!valid()) execFileSync('curl.exe',['-fsSL','--retry','3','--max-time','300',base+file,'-o',out],{stdio:'inherit'});
  if (!valid()) throw Error('Kokoro checksum mismatch: '+file);
  console.log('Verified',file);
}
for (const name of ['onnxruntime-node','onnxruntime-common','phonemizer']) {
  const src = path.join(__dirname,'node_modules',name);
  const dest = path.join(dir,'node_modules',name);
  for (const item of ['package.json','dist','LICENSE',...(name==='onnxruntime-node'?['bin/napi-v3/win32/x64']:[])]) {
    if (fs.existsSync(path.join(src,item))) fs.cpSync(path.join(src,item),path.join(dest,item),{recursive:true});
  }
}
for (const file of fs.readdirSync(__dirname).filter(f=>f.endsWith('.txt') || f==='worker.cjs')) {
  fs.copyFileSync(path.join(__dirname,file),path.join(dir,file));
}
