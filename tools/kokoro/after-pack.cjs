const fs = require('node:fs');
const path = require('node:path');

// Electron Builder prunes nested node_modules in extraResources. Copy the
// isolated inference runtime intact, outside app.asar, before NSIS runs.
module.exports = async function afterPack({electronPlatformName,appOutDir}) {
  if (electronPlatformName !== 'win32') return;
  const src = path.resolve(__dirname,'../../release/kokoro');
  const dest = path.join(appOutDir,'resources','kokoro');
  fs.mkdirSync(dest,{recursive:true});
  for (const file of ['worker.cjs','tokenizer.json','model_quantized.onnx','af_heart.bin','am_michael.bin',
      'LICENSE-Apache-2.0.txt','LICENSE-ONNX.txt','ONNX-ThirdPartyNotices.txt','NOTICE.txt',
      'node_modules/onnxruntime-node','node_modules/onnxruntime-common','node_modules/phonemizer']) {
    fs.cpSync(path.join(src,file),path.join(dest,file),{recursive:true});
  }
};
