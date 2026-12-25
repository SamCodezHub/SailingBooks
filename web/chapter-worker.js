// Run the same bounded MP4 parser against slices of the IndexedDB blob.
class Buffer extends Uint8Array {
  static alloc(n){return new Buffer(n)}
  view(){return new DataView(this.buffer,this.byteOffset,this.byteLength)}
  readUInt32BE(i){return this.view().getUint32(i)}
  readUInt16BE(i){return this.view().getUint16(i)}
  readBigUInt64BE(i){return this.view().getBigUint64(i)}
  toString(enc,start,end){return new TextDecoder(enc).decode(this.subarray(start,end))}
}
const reader=new FileReaderSync();
const module={exports:{}};
function require(){
  return {openSync:file=>file,fstatSync:file=>file,closeSync(){},
    readSync(file,dest,start,len,offset){
      const data=new Uint8Array(reader.readAsArrayBuffer(file.slice(offset,offset+len)));
      dest.set(data,start);return data.length;
    }};
}
importScripts('mp4-chapters.js');
onmessage=e=>postMessage(module.exports.readM4bChapters(e.data));
