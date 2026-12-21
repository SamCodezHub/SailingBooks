'use strict';

const fs = require('node:fs');

const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'tref']);

function atoms(data, start, end) {
  const out = [];
  for (let pos = start; pos + 8 <= end;) {
    let size = data.readUInt32BE(pos);
    const type = data.toString('latin1', pos + 4, pos + 8);
    let header = 8;
    if (size === 1) {
      if (pos + 16 > end) break;
      const extended = data.readBigUInt64BE(pos + 8);
      if (extended > BigInt(Number.MAX_SAFE_INTEGER)) break;
      size = Number(extended);
      header = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (size < header || pos + size > end) break;
    out.push({ type, start: pos, payload: pos + header, end: pos + size });
    pos += size;
  }
  return out;
}

function children(data, atom) {
  return atoms(data, atom.payload, atom.end);
}

function child(data, atom, type) {
  return children(data, atom).find(box => box.type === type);
}

function readTable(data, atom, width, readEntry) {
  if (!atom || atom.payload + 8 > atom.end) return [];
  const count = data.readUInt32BE(atom.payload + 4);
  if (count > 100000 || atom.payload + 8 + count * width > atom.end) return [];
  return Array.from({ length: count }, (_, index) =>
    readEntry(data, atom.payload + 8 + index * width));
}

function trackInfo(data, atom) {
  const boxes = children(data, atom);
  const tkhd = boxes.find(box => box.type === 'tkhd');
  if (!tkhd || tkhd.payload + 4 > tkhd.end) return null;
  const version = data[tkhd.payload];
  const idOffset = version === 1 ? 20 : 12;
  if (version > 1 || tkhd.payload + idOffset + 4 > tkhd.end) return null;
  const id = data.readUInt32BE(tkhd.payload + idOffset);

  const tref = boxes.find(box => box.type === 'tref');
  const chap = tref && child(data, tref, 'chap');
  const chapterRefs = [];
  if (chap) {
    for (let pos = chap.payload; pos + 4 <= chap.end; pos += 4) {
      chapterRefs.push(data.readUInt32BE(pos));
    }
  }

  const mdia = boxes.find(box => box.type === 'mdia');
  if (!mdia) return { id, chapterRefs };
  const mediaBoxes = children(data, mdia);
  const handler = mediaBoxes.find(box => box.type === 'hdlr');
  const mdhd = mediaBoxes.find(box => box.type === 'mdhd');
  const minf = mediaBoxes.find(box => box.type === 'minf');
  if (!mdhd || !minf || mdhd.payload + 4 > mdhd.end) return { id, chapterRefs };
  const mediaVersion = data[mdhd.payload];
  const timeScaleOffset = mediaVersion === 1 ? 20 : 12;
  if (mediaVersion > 1 || mdhd.payload + timeScaleOffset + 4 > mdhd.end) return { id, chapterRefs };

  const stbl = child(data, minf, 'stbl');
  if (!stbl) return { id, chapterRefs };
  const sampleSizeBox = child(data, stbl, 'stsz');
  const sttsBox = child(data, stbl, 'stts');
  const stscBox = child(data, stbl, 'stsc');
  const chunkBox = child(data, stbl, 'stco') || child(data, stbl, 'co64');
  if (!sampleSizeBox || sampleSizeBox.payload + 12 > sampleSizeBox.end) return { id, chapterRefs };

  const sampleSize = data.readUInt32BE(sampleSizeBox.payload + 4);
  const sampleCount = data.readUInt32BE(sampleSizeBox.payload + 8);
  if (sampleCount > 100000 || (!sampleSize && sampleSizeBox.payload + 12 + sampleCount * 4 > sampleSizeBox.end)) {
    return { id, chapterRefs };
  }
  const sampleSizes = sampleSize
    ? null
    : Array.from({ length: sampleCount }, (_, index) => data.readUInt32BE(sampleSizeBox.payload + 12 + index * 4));
  const timeEntries = readTable(data, sttsBox, 8, (buffer, offset) => [
    buffer.readUInt32BE(offset), buffer.readUInt32BE(offset + 4)
  ]);
  const chunkMap = readTable(data, stscBox, 12, (buffer, offset) => [
    buffer.readUInt32BE(offset), buffer.readUInt32BE(offset + 4)
  ]);
  const offsets = chunkBox && chunkBox.type === 'co64'
    ? readTable(data, chunkBox, 8, (buffer, offset) => {
      const value = buffer.readBigUInt64BE(offset);
      return value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : NaN;
    })
    : readTable(data, chunkBox, 4, (buffer, offset) => buffer.readUInt32BE(offset));

  return {
    id,
    chapterRefs,
    handler: handler && handler.payload + 12 <= handler.end
      ? data.toString('latin1', handler.payload + 8, handler.payload + 12) : '',
    timeScale: data.readUInt32BE(mdhd.payload + timeScaleOffset),
    sampleCount,
    sampleSize,
    sampleSizes,
    timeEntries,
    chunkMap,
    offsets
  };
}

function readM4bChapters(filePath, duration = null) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const fileSize = fs.fstatSync(fd).size;
    let moov;
    for (let pos = 0; pos + 8 <= fileSize;) {
      const header = Buffer.alloc(16);
      const bytes = fs.readSync(fd, header, 0, 16, pos);
      if (bytes < 8) break;
      let size = header.readUInt32BE(0);
      const type = header.toString('latin1', 4, 8);
      let headSize = 8;
      if (size === 1) {
        if (bytes < 16) break;
        const extended = header.readBigUInt64BE(8);
        if (extended > BigInt(Number.MAX_SAFE_INTEGER)) break;
        size = Number(extended);
        headSize = 16;
      } else if (size === 0) {
        size = fileSize - pos;
      }
      if (size < headSize || pos + size > fileSize) break;
      if (type === 'moov') {
        if (size > 64 * 1024 * 1024) return [];
        moov = Buffer.alloc(size);
        let read = 0;
        while (read < size) {
          const n = fs.readSync(fd, moov, read, size - read, pos + read);
          if (!n) return [];
          read += n;
        }
        break;
      }
      pos += size;
    }
    if (!moov) return [];

    const root = atoms(moov, 0, moov.length).find(box => box.type === 'moov');
    if (!root) return [];
    const tracks = children(moov, root)
      .filter(box => box.type === 'trak')
      .map(box => trackInfo(moov, box))
      .filter(Boolean);
    const refs = [...new Set(tracks.flatMap(track => track.chapterRefs))];
    if (refs.length !== 1) return [];
    const chapterTracks = tracks.filter(track => refs.includes(track.id) && track.handler === 'text');
    if (chapterTracks.length !== 1) return [];
    const track = chapterTracks[0];
    if (!track.timeScale || !track.sampleCount || !track.timeEntries.length ||
        !track.chunkMap.length || !track.offsets.length) return [];

    const starts = [];
    let ticks = 0;
    for (const [count, delta] of track.timeEntries) {
      for (let i = 0; i < count && starts.length < track.sampleCount; i++) {
        starts.push(ticks / track.timeScale);
        ticks += delta;
      }
    }
    if (starts.length !== track.sampleCount) return [];

    const chapters = [];
    let sample = 0;
    for (let chunk = 1; chunk <= track.offsets.length && sample < track.sampleCount; chunk++) {
      let mapping;
      for (const entry of track.chunkMap) {
        if (entry[0] > chunk) break;
        mapping = entry;
      }
      if (!mapping || mapping[1] < 1) return [];
      let offset = track.offsets[chunk - 1];
      if (!Number.isSafeInteger(offset) || offset < 0 || offset >= fileSize) return [];
      for (let inChunk = 0; inChunk < mapping[1] && sample < track.sampleCount; inChunk++, sample++) {
        const size = track.sampleSize || track.sampleSizes[sample];
        if (!size || size > 65536 || offset + size > fileSize) return [];
        const contents = Buffer.alloc(size);
        const count = fs.readSync(fd, contents, 0, size, offset);
        if (count !== size) return [];
        const bytes = contents.length >= 2 && contents.readUInt16BE(0) <= contents.length - 2
          ? contents.subarray(2, 2 + contents.readUInt16BE(0))
          : contents;
        const title = bytes.toString('utf8').replace(/^\uFEFF/, '').replace(/\0/g, '').trim().slice(0, 120);
        chapters.push({ title: title || `Chapter ${sample + 1}`, start: starts[sample] });
        offset += size;
      }
    }
    if (chapters.length !== track.sampleCount || chapters[0].start > 0.25) return [];
    return chapters.map((chapter, index) => ({
      ...chapter,
      end: chapters[index + 1]?.start ?? (Number.isFinite(duration) ? duration : null)
    }));
  } catch (error) {
    console.warn('Could not read embedded M4B chapter track', error.message);
    return [];
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

module.exports = { readM4bChapters };
