// Separate process keeps model loading and CPU inference off the reader thread.
const ort = require('onnxruntime-node');
const { phonemize } = require('phonemizer');
const fs = require('node:fs');
const path = require('node:path');
const vocab = require('./tokenizer.json').model.vocab;
const session = ort.InferenceSession.create(path.join(__dirname,'model.onnx'), {
  executionProviders:['cpu'], intraOpNumThreads:3, interOpNumThreads:1
});
const styles = new Map();
async function phones(text) {
  const lines = await phonemize(text.replaceAll('’',"'"),'en-us');
  return lines.join(' ').replaceAll('ʲ','j').replaceAll('x','k').replaceAll('ɬ','l').replaceAll('r','ɹ').trim();
}
async function generate({words, voice, rate}) {
  const engine = await session;
  const ids = [0], offsets = [];
  const add = str => { for (const c of str) if (vocab[c]) ids.push(vocab[c]); };
  // Preserve contextual pronunciations. If a number expands into multiple
  // spoken words, map that entire expansion back to the original DOM range.
  for (let i=0; i<words.length;) {
    let j=i+1;
    while (j<words.length && !words[j-1].punct) j++;
    const group = words.slice(i,j);
    const ipa = (await phones(group.map(w=>w.text).join(' '))).split(/\s+/);
    for (let k=0;k<group.length;k++) {
      if (ids.length>1) add(' ');
      offsets.push(ids.length);
      add(ipa.length===group.length ? ipa[k] : await phones(group[k].text));
      add(group[k].punct);
    }
    i=j;
  }
  if (ids.length<2 || ids.length>511) throw Error('Text outside Kokoro token limits');
  if (!styles.has(voice)) {
    const bytes = fs.readFileSync(path.join(__dirname,voice+'.bin'));
    styles.set(voice,new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4));
  }
  const pos = Math.min(509,ids.length-2)*256;
  ids.push(0);
  const result = await engine.run({
    input_ids:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),
    style:new ort.Tensor('float32',styles.get(voice).slice(pos,pos+256),[1,256]),
    speed:new ort.Tensor('float32',Float32Array.of(rate),[1])
  });
  const samples = result.waveform.data;
  const frames = [0];
  for (const n of result.pred_dur.data) frames.push(frames.at(-1)+Number(n));
  if (!samples.every(Number.isFinite)) throw Error('Invalid Kokoro audio');
  if (!samples.length || frames.length!==ids.length+1 || !frames.at(-1)) throw Error('Invalid Kokoro output');
  const times = offsets.map(i=>frames[i]/frames.at(-1)*samples.length/24000);
  // Trim only quiet padding outside the spoken range, retaining a breath
  // at either edge and leaving all pauses within the passage untouched.
  let left=0, right=samples.length;
  while (left<times[0]*24000 && Math.abs(samples[left])<.002) left++;
  while (right>times.at(-1)*24000 && Math.abs(samples[right-1])<.002) right--;
  left=Math.max(0,left-1440);
  right=Math.min(samples.length,right+3360);
  return {samples:samples.slice(left,right),times:times.map(t=>Math.max(0,t-left/24000))};
}
if (process.parentPort) {
  process.parentPort.on('message',async ({data})=>{
    try { process.parentPort.postMessage({id:data.id,...await generate(data)}); }
    catch (error) { process.parentPort.postMessage({id:data.id,error:error.message}); }
  });
}
module.exports = generate;
