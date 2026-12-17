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
// Keep the connected pronunciation even when eSpeak merges short words
// or expands numbers. Align an isolated reference to that pronunciation
// solely for highlighting. Only the contextual phones reach the model.
async function wordOffsets(group,ipa) {
  const starts=Array.from(ipa.matchAll(/\S+/g),m=>m.index);
  if (starts.length===group.length && !group.some(w=>/\d/.test(w.text))) return starts;
  const boundaries=[];
  let ref='';
  for (const w of group) {
    boundaries.push(ref.length);
    ref+=(await phones(w.text)).replace(/\s/g,'');
  }
  const positions=[];
  const actual=ipa.replace(/\S/g,(c,i)=>{ positions.push(i); return c; }).replace(/\s/g,'');
  if (!actual || !ref || actual.length>510 || ref.length>1024) throw Error('Invalid pronunciation');
  const rows=[Uint16Array.from({length:actual.length+1},(_,j)=>j)];
  for (let i=1;i<=ref.length;i++) {
    const prev=rows[i-1], row=new Uint16Array(actual.length+1);
    row[0]=i;
    for (let j=1;j<=actual.length;j++) {
      row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+Number(ref[i-1]!==actual[j-1]));
    }
    rows.push(row);
  }
  const map=[];
  let i=ref.length, j=actual.length;
  while (i>0) {
    if (j && rows[i][j]===rows[i-1][j-1]+Number(ref[i-1]!==actual[j-1])) { i--; j--; }
    else if (rows[i][j]===rows[i-1][j]+1) i--;
    else { j--; continue; }
    map[i]=positions[j] ?? positions.at(-1);
  }
  return boundaries.map((b,k)=>k ? (map[b] ?? positions.at(-1)) : 0);
}
async function generate({words,voice,rate,paragraph=false}) {
  const engine=await session;
  const ids=[0], offsets=[];
  const add=str=>{for (const c of str) if (vocab[c]) ids.push(vocab[c]);};
  for (let i=0;i<words.length;) {
    let j=i+1;
    while (j<words.length && !words[j-1].punct && !words[j].opening) j++;
    const group=words.slice(i,j);
    const ipa=await phones(group.map(w=>w.text).join(' '));
    const starts=await wordOffsets(group,ipa);
    if (ids.length>1) add(' ');
    add(group[0].opening || '');
    let k=0;
    for (let p=0;p<ipa.length;p++) {
      while (k<starts.length && starts[k]<=p) { offsets.push(ids.length); k++; }
      add(ipa[p]);
    }
    add(group.at(-1).punct);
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
  // Include breathing room in the audio itself, so the next buffer can
  // still be scheduled sample-to-sample without a timer or a playback gap.
  const punctuation=words.at(-1).punct;
  const pause=paragraph ? .44 : /…/.test(punctuation) ? .36 :
    /[.!?]/.test(punctuation) ? .24 : /[,;:—]/.test(punctuation) ? .11 : .025;
  const length=right-left+Math.round(24000*pause/Math.sqrt(rate));
  const audio=new Float32Array(length);
  audio.set(samples.subarray(left,left+length));
  return {samples:audio,times:times.map(t=>Math.max(0,t-left/24000))};
}
if (process.parentPort) {
  process.parentPort.on('message',async ({data})=>{
    try { process.parentPort.postMessage({id:data.id,...await generate(data)}); }
    catch (error) { process.parentPort.postMessage({id:data.id,error:error.message}); }
  });
}
module.exports = generate;
