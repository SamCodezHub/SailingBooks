const assert = require('node:assert/strict');
const path = require('node:path');
const generate = require(path.resolve(process.argv[2] || 'release/kokoro','worker.cjs'));
(async()=>{
  for (const voice of ['af_heart','am_michael']) {
    // Exercise connected speech, number expansion and dialogue punctuation.
    const words = 'Did you see the light she asked There are 42 boats in the bay'.split(' ')
      .map((text,i)=>({text,opening:i===0 || i===7 ? '“':'',punct:({4:'?”',6:'.',13:'.”'})[i] || ''}));
    const {samples,times}=await generate({voice,words,rate:voice==='af_heart'?1:1.25});
    assert(samples.length>4800 && samples.every(Number.isFinite));
    assert(samples.some(v=>Math.abs(v)>.02));
    assert.equal(times.length,words.length);
    assert(times.every((t,i)=>t>=0 && t<samples.length/24000 && (!i || t>times[i-1])));
    console.log(voice,samples.length/24000,'seconds',times);
  }
})().catch(error=>{console.error(error);process.exitCode=1});
