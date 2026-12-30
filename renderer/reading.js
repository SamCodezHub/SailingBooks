const Reading = (() => {
  const prefix = 'sb-reading-1/';
  let account = '', online = [], transport, timer, busy = false, pending = false;
  const linked = b => b.cloudBookId && b.readingOwner && b.readingOwner === account;
  const key = b => prefix + (b.cloudBookId && b.readingOwner && (!account || account===b.readingOwner) ? b.readingOwner + '/' + b.cloudBookId : 'local/' + b.id);
  const get = b => JSON.parse(localStorage.getItem(key(b)) || '{}');
  const number = x => Number.isFinite(+x) ? Math.max(0,+x) : 0;
  const position = b => ({
    chapterName:typeof b.chapterName==='string'?b.chapterName.slice(0,90):'',
    lastOpened:number(b.lastOpened), progress:Math.min(1,number(b.progress)),
    epubChapter:Math.floor(number(b.epubChapter)), pdfPage:Math.floor(number(b.pdfPage)) || 1,
    progressSeconds:number(b.progressSeconds), total:number(b.total || chapterCount(b)),
    completed:b.type === 'audio' && chapterCount(b)
      ? Math.max(0,b.chapters.filter(c=>c.start <= b.progressSeconds).length-1) : number(b.completed)
  });
  function restore(b) {
    const entries=get(b);
    if(entries.position) Object.assign(b,position(entries.position.payload));
    b.finished=entries.finished?.payload.value === true;
    return b;
  }
  function write(b,entry,payload) {
    const data=get(b), old=data[entry];
    if(JSON.stringify(old?.payload)===JSON.stringify(payload)) return;
    data[entry]={entry,payload,changed:Math.max(Date.now(),(old?.changed||0)+1)};
    try { localStorage.setItem(key(b),JSON.stringify(data)); }
    catch { toast('Device storage is full. Free space to save your place.'); return; }
    if(linked(b)) schedule();
  }
  function remember(b) {
    if(!b || !b.lastOpened || WEB && !BROWSER_LOCAL) return;
    if(b.type==='epub' && epubState?.book===b) b.chapterName=epubState.chapters[b.epubChapter]?.label;
    if(b.type==='audio' && chapterCount(b)) b.chapterName=b.chapters[position(b).completed]?.title;
    write(b,'position',position(b));
  }
  function label(b) {
    const p=position(b);
    if(b.type==='pdf') return 'Page '+p.pdfPage+(p.total?' / '+p.total:'');
    if(!p.total) return b.type==='audio'?fmtTime(p.progressSeconds):'Chapter '+(p.epubChapter+1);
    const index=b.type==='epub'?p.epubChapter:p.completed;
    const chapter=Math.min(p.total,index+1);
    const title=b.type==='audio'?b.chapters?.[index]?.title || p.chapterName:p.chapterName;
    return title && title!=='Chapter '+chapter ? title+' · '+chapter+' / '+p.total : 'Chapter '+chapter+' / '+p.total;
  }
  function finish(b) {
    write(b,'finished',{value:!b.finished});
    restore(b);
    refresh();
    save();
  }
  function schedule() {
    if(!timer) timer=setTimeout(()=>{timer=null;sync()},3000);
  }
  async function sync() {
    if(!transport || !account || !navigator.onLine) return;
    if(busy){pending=true;return}
    busy=true;
    const owner=account, request=transport, list=online.slice();
    try {
      const rows=await request();
      if(owner!==account)return;
      const remote=new Map(rows.map(r=>[r.book_id+'/'+r.entry,r]));
      const push=[];
      let updated=false;
      for(const b of list){
        const data=get(b);
        for(const r of rows){
          if(r.book_id!==b.cloudBookId || r.changed<=(data[r.entry]?.changed||0)) continue;
          data[r.entry]=r;
          updated=true;
        }
        if(updated) localStorage.setItem(key(b),JSON.stringify(data));
        for(const {entry,payload,changed} of Object.values(data)){
          if(changed>(remote.get(b.cloudBookId+'/'+entry)?.changed||0))
            push.push({user_id:owner,book_id:b.cloudBookId,entry,payload,changed});
        }
      }
      if(updated) refresh();
      for(let i=0;i<push.length && owner===account;i+=50) await request(push.slice(i,i+50));
    } catch { }
    finally {busy=false;if(pending){pending=false;schedule()}}
  }
  function connect(owner,books,request) {
    account=owner||''; transport=request;
    online=books.map(x=>({cloudBookId:x.id, readingOwner:owner, title:x.title||x.file_name,type:typeOf(x.file_name),source:x}));
    for(const b of state.books){
      if(!b.cloudBookId || !online.some(x=>x.cloudBookId===b.cloudBookId))continue;
      const previous=get(b);
      b.readingOwner=owner;
      const data=get(b);
      for(const [id,r] of Object.entries(previous)){
        if(!data[id] || r.changed>data[id].changed)data[id]=r;
      }
      if(!data.position && b.lastOpened)data.position={entry:'position',changed:b.lastOpened,payload:position(b)};
      localStorage.setItem(key(b),JSON.stringify(data));
    }
    refresh(); if(owner && books.length){save(); sync();}
  }
  function refresh(){
    for(const b of state.books) if(b.id!==currentBookId)restore(b);
    online.forEach(restore);
    if(!currentBookId)render();
  }
  function button(host,name,fn){
    const el=document.createElement('button');el.type='button';el.className='btn ghost small';
    const action=String(name||'').toLowerCase();
    if(['close','cancel','clear','delete','remove'].includes(action)) Icons.setButton(el,'close',name);
    else if(['mark finished','mark as finished'].includes(action)) Icons.setButton(el,'tick','Mark as finished');
    else if(['undo finished','move back to reading'].includes(action)) Icons.setButton(el,'return','Move back to reading');
    else el.textContent=name;
    el.onclick=fn;host.append(el);return el;
  }
  const shelfOpen=new Map();
  function shelves(host,books,finishedHost=null){
    for(const el of host.querySelectorAll('details[data-reading-shelf]'))shelfOpen.set(el.dataset.readingShelf,el.open);
    host.replaceChildren();
    if(finishedHost){
      for(const el of finishedHost.querySelectorAll('details[data-reading-shelf]'))shelfOpen.set(el.dataset.readingShelf,el.open);
      finishedHost.replaceChildren();
    }
    if(state.currentFolderId || state.search)return;
    const sorted=books.slice().sort((a,b)=>(b.lastOpened||0)-(a.lastOpened||0));
    for(const finished of [false,true]){
      const list=finished?sorted.filter(b=>b.finished):sorted.filter(b=>b.lastOpened&&!b.finished).slice(0,5);
      if(!list.length)continue;
      const section=document.createElement('details');
      section.className='library-group';
      section.dataset.readingShelf=finished?'finished':'continue';
      const summary=document.createElement('summary');
      summary.className='section-title';
      const heading=finished?'Finished ('+list.length+')':'Continue Reading / Listening';
      Icons.setHeading(summary,finished?'finished':'continue',finished?'Finished Books':'Continue Reading / Listening',heading);
      section.append(summary);
      section.open=shelfOpen.has(section.dataset.readingShelf)?shelfOpen.get(section.dataset.readingShelf):!finished;
      section.addEventListener('toggle',()=>shelfOpen.set(section.dataset.readingShelf,section.open));
      const row=document.createElement('div');row.className='resume-row';
      for(const b of list){
        const card=document.createElement('div');card.className='resume-item';
        const open=button(card,'',()=>openBook(b));
        open.className='shelf-card';
        open.innerHTML=shelfContents(b);
        const action=button(card,'',()=>finish(b));
        action.className='shelf-action';
        Icons.setButton(action,finished?'return':'tick',finished?'Move back to reading':'Mark as finished');
        row.append(card);
      }
      section.append(row);
      if(finished&&finishedHost)finishedHost.append(section);else host.append(section);
    }
  }
  function notes(){
    const b=currentBook();if(!b)return;
    if(b.type==='epub'&&!epubState || b.type==='pdf'&&!pdfDoc)return toast('Book is loading');
    if(b.type==='audio')$('#audioEl').pause();
    if(b.type==='epub'){stopReading();captureEpubProgress()}
    const d=$('#readingDialog');
    d.innerHTML='<h2>Bookmarks & notes</h2><textarea maxlength="3000" placeholder="Optional note" aria-label="Note"></textarea>';
    const box=d.querySelector('textarea'),point=position(b);
    button(d,'Save bookmark',()=>{write(b,'mark-'+uid(),{...point,text:box.value});notes()});
    button(d,b.finished?'Undo finished':'Mark finished',()=>{finish(b);notes()});
    button(d,'Close',()=>d.close());
    for(const r of Object.values(get(b)).sort((a,b)=>b.changed-a.changed)){
      const p=r.payload;
      if(!r.entry.startsWith('mark-')||p.deleted)continue;
      const line=document.createElement('p'),loc=position(p);
      const title=b.type==='audio'?fmtTime(loc.progressSeconds):b.type==='pdf'?'Page '+loc.pdfPage:'Chapter '+(loc.epubChapter+1);
      button(line,title,()=>{
        d.close();
        if(b.type==='audio')seekAudio(loc.progressSeconds);
        else if(b.type==='pdf')gotoPdfPage(loc.pdfPage);
        else {
          epubState.idx=b.epubChapter=Math.min(loc.epubChapter,epubState.chapters.length-1);
          b.progress=loc.progress;renderEpubChapter();buildTocDrawer();save();
        }
      });
      line.append(document.createTextNode(' '+String(p.text||'')+' '));
      button(line,'Edit',()=>{box.value=p.text||'';box.focus();const btn=d.querySelector('button');btn.textContent='Update note';btn.onclick=()=>{write(b,r.entry,{...loc,text:box.value});notes()}});
      button(line,'Delete',()=>{write(b,r.entry,{deleted:true});notes()});
      d.append(line);
    }
    if(!d.open)d.showModal();document.getElementById('notesBtn').classList.add('active');
  }
  document.getElementById('notesBtn').onclick=notes;
  document.getElementById('readingDialog').addEventListener('close',()=>document.getElementById('notesBtn').classList.remove('active'));
  window.addEventListener('online',sync);
  window.addEventListener('focus',sync);
  setInterval(sync,60000);
  async function exportLibrary(files){
    const zip=new JSZip(), books=[];
    for(const b of state.books){
      const {id,title,author,fileName,folderId,cloudBookId,readingOwner,addedAt}=b;
      const item={id,title,author,fileName,folderId,cloudBookId,readingOwner,addedAt,
        entries:get(b),position:position(b)};
      const n=books.length;
      if(b.coverPath){
        const bytes=await window.api.readFileBytes(b.coverPath);
        if(bytes.length)zip.file('covers/'+n,bytes);
      } else if(/^data:image\/[\w+-]+;base64,/.test(b.cover||''))zip.file('covers/'+n,b.cover.split(',')[1],{base64:true});
      if(files && b.storedPath)zip.file('files/'+n,await window.api.readFileBytes(b.storedPath));
      books.push(item);
    }
    zip.file('library.json',JSON.stringify({version:1,books,folders:state.folders}));
    const blob=await zip.generateAsync({type:'blob',streamFiles:true});
    const native=window.Capacitor?.Plugins?.Listening;
    if(native){
      await native.createBackup();
      try {
        for(let i=0;i<blob.size;i+=262144){
          const bytes=new Uint8Array(await blob.slice(i,i+262144).arrayBuffer());
          let binary='';
          for(let j=0;j<bytes.length;j+=8192)binary+=String.fromCharCode(...bytes.subarray(j,j+8192));
          await native.writeBackup({data:btoa(binary)});
        }
      } finally {await native.writeBackup({done:true})}
      toast('Backup saved');return;
    }
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='Sailing-Books-'+new Date().toISOString().slice(0,10)+'.zip';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  }
  async function importLibrary(file){
    const zip=await JSZip.loadAsync(file);
    const data=JSON.parse(await zip.file('library.json').async('string'));
    if(data.version!==1 || !Array.isArray(data.books)||!Array.isArray(data.folders))throw Error('Invalid backup');
    const ids=new Map(),folders=new Map(), staged=[];
    const colour=s=>/^#[0-9a-f]{6}$/i.test(s)?s:PALETTE[0];
    for(const f of data.folders)folders.set(f.id,state.folders.find(x=>x.id===f.id)?.id||uid());
    for(const [i,x] of data.books.entries()){
      const type=typeOf(x.fileName);
      if(!type || /[\\/:\x00]/.test(x.fileName))throw Error('Invalid book name');
      const old=state.books.find(b=>b.id===x.id && b.fileName===x.fileName || x.cloudBookId && b.cloudBookId===x.cloudBookId)
        ||state.books.find(b=>b.fileName===x.fileName && !b.cloudBookId && !x.cloudBookId);
      const b={...old,id:old?.id||uid(),title:String(x.title),author:String(x.author||''),type,
        fileName:x.fileName,folderId:folders.get(x.folderId)||null,addedAt:number(x.addedAt)};
      if(!old && /^[a-f0-9-]{36}$/i.test(x.cloudBookId) && x.readingOwner===account && account){
        b.cloudBookId=x.cloudBookId;b.readingOwner=account;
      }
      const source=zip.file('files/'+i);
      if(source && (!b.storedPath || !await window.api.fileExists(b.storedPath))){
        const saved=await window.api.saveCloudBook(x.fileName,await source.async('uint8array'),null);
        if(!saved.storedPath)throw Error(saved.error||'Cannot save book');
        b.storedPath=saved.storedPath;b.fileName=saved.fileName;
      }
      const image=zip.file('covers/'+i);
      if(image){
        const base=await image.async('base64');
        const mime=base.startsWith('iVBOR')?'png':base.startsWith('UklG')?'webp':base.startsWith('R0lG')?'gif':'jpeg';
        b.coverPath=await window.api.saveCover(b.id,'data:image/'+mime+';base64,'+base);
      }
      ids.set(x.id,b.id); staged.push({b,x,old});
    }
    const restored=data.folders.map(f=>{
      const nodes=new Map((f.nodes||[]).map(n=>[n.id,uid()]));
      return {id:folders.get(f.id),name:String(f.name),color:colour(f.color),createdAt:number(f.createdAt),
        nodes:(f.nodes||[]).map(n=>({id:nodes.get(n.id),label:String(n.label),fx:clamp01(n.fx),fy:clamp01(n.fy),bookId:ids.get(n.bookId)||null})),
        edges:(f.edges||[]).map(e=>({from:nodes.get(e.from),to:nodes.get(e.to)})).filter(e=>e.from&&e.to),
        sections:(f.sections||[]).map(s=>({id:uid(),name:String(s.name),color:colour(s.color),nodeIds:s.nodeIds.map(id=>nodes.get(id)).filter(Boolean)}))};
    });
    for(const f of restored){
      const existing=folderById(f.id);
      if(existing)Object.assign(existing,f);else state.folders.push(f);
    }
    for(const {b,x,old} of staged){
      Object.assign(b,position(x.position));
      const entries=get(b);
      for(const [id,r] of Object.entries(x.entries||{})){
        if(!/^(position|finished|mark-[a-zA-Z0-9-]{1,64})$/.test(id) || !r.payload || entries[id]?.changed>=r.changed)continue;
        entries[id]={entry:id,changed:Math.min(Date.now(),number(r.changed)),payload:id==='finished'?{value:r.payload.value===true}:
          {...position(r.payload),text:String(r.payload.text||'').slice(0,3000),deleted:!!r.payload.deleted}};
      }
      localStorage.setItem(key(b),JSON.stringify(entries));restore(b);
      if(old)Object.assign(old,b);else state.books.push(b);
    }
    save();render();schedule();
    toast('Restored '+staged.length+' books · '+staged.filter(x=>!x.b.storedPath).length+' need files',6000);
  }
  function showBackupDialog(){
    const d=$('#readingDialog');
    d.innerHTML='<h2>Library backup</h2><p>Includes local folders, reading charts, covers, saved places and notes. Keep the ZIP private.</p><label><input type="checkbox"> Include book files (uses more memory)</label><p>Restore merges books and keeps newer progress. Matching folder layouts are replaced.</p>';
    async function run(job){
      try{d.querySelectorAll('button').forEach(x=>x.disabled=true);await job();d.close()}
      catch(e){toast(e.message);d.close()}
    }
    button(d,'Export ZIP',()=>run(()=>exportLibrary(d.querySelector('input').checked)));
    button(d,'Restore ZIP',()=>{
      const picker=document.createElement('input');picker.type='file';picker.accept='.zip';
      picker.onchange=()=>{if(picker.files[0])run(()=>importLibrary(picker.files[0]))};picker.click();
    });
    button(d,'Cancel',()=>d.close());d.showModal();
  };
  function attach(b){
    const remote=online.find(x=>x.cloudBookId===b.cloudBookId);
    if(remote)return openOnline(remote.source);
    const input=document.createElement('input');
    input.type='file'; input.accept='.'+extOf(b.fileName);
    input.onchange=async()=>{
      const file=input.files[0];if(!file)return;
      if(file.name!==b.fileName)return toast('Choose '+b.fileName);
      const saved=await window.api.saveCloudBook(file.name,new Uint8Array(await file.arrayBuffer()),null);
      if(!saved.storedPath)return toast('Could not import file');
      b.storedPath=saved.storedPath;save();openBook(b);
    };
    toast('Choose '+b.fileName+' to reconnect this book');input.click();
  }
  return {attach,remember,restore,connect,shelves,finish,label,get,write,refresh,sync,
    onlineBook:id=>online.find(x=>x.cloudBookId===id),
    owner:()=>account};
})();

const BookStats = (() => {
  const dialog = document.getElementById('statisticsDialog');
  const timeKey = book => 'sb-time/' + book.id;
  const wordsKey = book => 'sb-words-v1/' + book.id + '/' + book.addedAt;
  const elapsed = book => Number(localStorage.getItem(timeKey(book))) || 0;
  let active = null, since = null;
  let statsFolderId = null;

  function tick(pause = false) {
    const now = performance.now();
    if (active && since !== null) {
      const delta = now - since;
      // Discard long gaps when the device slept without a visibility event.
      if (delta > 0 && delta < 15000) {
        try { localStorage.setItem(timeKey(active), String(elapsed(active) + delta)); }
        catch { /* A full device must not block the reader. */ }
      }
    }
    since = !pause && active && active.id === currentBookId && !document.hidden &&
      document.hasFocus() && !$('#readerView').classList.contains('hidden') &&
      !document.body.classList.contains('window-inactive') ? now : null;
  }
  function stop() { tick(true); active = null; }
  function start(book) { stop(); active = book; tick(); }
  for (const name of ['blur','pagehide']) window.addEventListener(name, () => tick(true));
  for (const name of ['focus','pageshow']) window.addEventListener(name, () => tick());
  document.addEventListener('visibilitychange', () => tick(document.hidden));
  setInterval(() => tick(), 3000);

  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined,{granularity:'word'}) : null;
  function words(text) {
    if (!segmenter) return (text.match(/[\p{L}\p{N}]+/gu) || []).length;
    let total = 0;
    for (const part of segmenter.segment(text)) if (part.isWordLike) total++;
    return total;
  }
  function count(root) {
    root.querySelectorAll('script,style,nav,svg,template,[hidden],[aria-hidden="true"]').forEach(n => n.remove());
    for (const n of root.querySelectorAll('p,div,br,li,h1,h2,h3,h4,h5,h6,section,td,blockquote')) n.after(' ');
    return words(root.textContent);
  }
  async function pdfCounts(book) {
    await pdfReady();
    const pdf = await window.pdfjsLib.getDocument({url:pdfFileUrl(book.storedPath)}).promise;
    // Keep partial page counts separate so a restart cannot turn them into a total.
    const checkpoint = 'sb-pdf-partial/' + wordsKey(book);
    let counts = [];
    try {
      try {
        const saved = JSON.parse(localStorage.getItem(checkpoint));
        if (saved?.pages===pdf.numPages && Array.isArray(saved.counts) && saved.counts.length<pdf.numPages &&
            saved.counts.every(n=>Number.isSafeInteger(n) && n>=0)) counts = saved.counts;
      } catch { /* Start at page one. */ }
      for (let i=counts.length+1; i<=pdf.numPages; i++) {
        if (!library.has(wordsKey(book))) throw Error('Removed book');
        const page = await pdf.getPage(i);
        const text = await page.getTextContent();
        counts.push(words(text.items.map(item => item.str).join(' ')));
        page.cleanup();
        if (i%40===0 && i<pdf.numPages) {
          try { localStorage.setItem(checkpoint,JSON.stringify({pages:pdf.numPages,counts})); } catch {}
        }
        if (i%5===0) await new Promise(resolve=>setTimeout(resolve,0));
      }
      try { localStorage.removeItem(checkpoint); } catch {}
      return counts;
    } finally { await pdf.destroy(); }
  }
  function duration(ms) {
    const seconds = Math.floor(ms/1000), minutes = Math.floor(seconds/60);
    return minutes >= 60 ? Math.floor(minutes/60)+'h '+minutes%60+'m' :
      minutes+'m '+seconds%60+'s';
  }
  function estimate(b, counts) {
    if (!b.lastOpened && !b.epubChapter && !b.progress && !b.progressSeconds && !(b.pdfPage>1)) return 0;
    const pdf = b.type === 'pdf';
    const index = Math.min(counts.length, Math.max(0, pdf ? (b.pdfPage||1)-1 : b.epubChapter||0));
    const before = counts.slice(0,index).reduce((sum,n)=>sum+n,0);
    const fraction = pdf ? 0 : Math.min(1, Math.max(0,b.progress||0));
    return before + Math.floor((counts[index]||0)*fraction);
  }
  // Keep the v1 chapter/page arrays so existing libraries need no recount.
  // The library owns the queue. Opening or closing a dialog never cancels it.
  const library = new Map();
  const number = n => n.toLocaleString();
  const sum = counts => counts.reduce((total,n)=>total+n,0);
  const manualKey = b => 'sb-manual/' + wordsKey(b);
  let running = false;
  let remoteRequested = false;

  function loadEntry(book) {
    let counts, manual;
    try {
      counts = JSON.parse(localStorage.getItem(wordsKey(book)));
      manual = Number(localStorage.getItem(manualKey(book)));
    } catch { /* Invalid cache entries can be rebuilt. */ }
    if (!Array.isArray(counts) || !counts.length ||
        !counts.every(n=>Number.isSafeInteger(n) && n>=0)) counts = null;
    const size = counts ? sum(counts) : 0;
    return {book, counts, size, path:book.storedPath,
      manual:Number.isSafeInteger(manual) && manual>0 ? manual : 0,
      pending:book.type!=='audio' && !counts && !!book.storedPath};
  }
  function indexLibrary(books) {
    const current = new Set(books.map(wordsKey));
    for (const key of library.keys()) if (!current.has(key)) library.delete(key);
    for (const book of books) {
      const key = wordsKey(book);
      const entry = library.get(key);
      if (!entry || entry.path!==book.storedPath) library.set(key,loadEntry(book));
      else entry.book = book;
    }
    updateSummary();
    if (dialog.open) drawStats();
    // Connected readers should not fetch a remote library on startup.
    if (!WEB || BROWSER_LOCAL || remoteRequested) runQueue();
  }
  async function runQueue() {
    if (running) return;
    running = true;
    try {
      while (true) {
        const queue = [...library.values()].filter(e=>e.pending);
        // Avoid holding up many short EPUBs behind a large textbook.
        const entry = queue.find(e=>e.book.type==='epub') || queue[0];
        if (!entry) break;
        const {book} = entry;
        await new Promise(resolve=>setTimeout(resolve,60));
        if (library.get(wordsKey(book))!==entry) continue;
        try {
          const counts = book.type==='pdf' ? await pdfCounts(book) : await loadEpubChapters(entry.path,true);
          if (!counts.length) throw Error('Empty document');
          if (library.get(wordsKey(book))!==entry) continue;
          entry.counts = counts;
          entry.size = sum(counts);
          try { localStorage.setItem(wordsKey(book),JSON.stringify(counts)); }
          catch { entry.unsaved = true; }
        } catch { entry.failed = true; }
        entry.pending = false;
        refresh(entry);
      }
    } finally { running = false; }
  }
  function updateSummary() {
    const books = state.currentFolderId ? booksInFolder(state.currentFolderId) : state.books;
    let total = 0, known = 0;
    for (const b of books) {
      const entry = library.get(wordsKey(b));
      if (!entry) continue;
      const size = entry.size || entry.manual;
      if (size) { known++; total+=size; }
    }
    $('#librarySummary').textContent = number(books.length)+(books.length===1?' book':' books')+
      (known?' · '+number(total)+' words'+(known<books.length?' ('+known+' counted)':''):'');
  }
  function detailText(b) {
    const entry = library.get(wordsKey(b));
    const size = entry.size || entry.manual;
    const position = Reading.label({...b,total:b.total || entry.counts?.length});
    const text = size ? number(size)+(size===1?' word':' words') : entry.pending ? 'Counting…' : '';
    return '<span class="book-position" title="'+escapeHtml(position)+'">'+escapeHtml(position)+'</span>'+
      '<span class="book-facts"><span>'+kindLabel(b.type)+'</span>'+text+'</span>';
  }
  function details(b) {
    return '<span class="book-details" data-stats-id="'+escapeHtml(b.id)+'">'+detailText(b)+'</span>';
  }
  function refresh(entry) {
    for (const el of document.querySelectorAll('[data-stats-id]')) {
      if (el.dataset.statsId===String(entry.book.id)) el.innerHTML = detailText(entry.book);
    }
    updateSummary();
    if (dialog.open) drawStats(entry);
  }

  const wordDialog = document.getElementById('wordDialog');
  function editWords(entry) {
    $('#wordBook').textContent = entry.book.title;
    $('#wordInput').value = entry.manual || '';
    $('#wordCancel').onclick = ()=>wordDialog.close();
    function saveManual(value) {
      try {
        if (value) localStorage.setItem(manualKey(entry.book),String(value));
        else localStorage.removeItem(manualKey(entry.book));
        entry.manual = value;
        wordDialog.close();
        refresh(entry);
      } catch { $('#wordBook').textContent = 'Free device storage to save this count.'; }
    }
    $('#wordClear').hidden = !entry.manual;
    $('#wordClear').onclick = ()=>saveManual(0);
    $('#wordForm').onsubmit = event => {
      event.preventDefault();
      saveManual($('#wordInput').valueAsNumber);
    };
    wordDialog.showModal();
    $('#wordInput').focus();
  }

  function makeRow({entry,size,read,time}) {
    const b = entry.book;
    const row = document.createElement('tr');
    const bookCell = row.insertCell();
    const info = document.createElement('div');
    info.className = 'stats-book';
    const cover = coverSrc(b);
    if (cover) {
      const img = new Image();
      img.loading = 'lazy';
      img.alt = '';
      img.src = cover;
      img.onerror = ()=>img.remove();
      info.append(img);
    }
    const meta = document.createElement('div');
    meta.innerHTML = '<b>'+escapeHtml(b.title)+'</b><small>'+
      escapeHtml([kindLabel(b.type),b.author].filter(Boolean).join(' · '))+'</small>';
    info.append(meta);
    bookCell.append(info);
    const countCell = row.insertCell();
    if (entry.size) countCell.textContent = number(size);
    else if (entry.pending && !entry.manual) countCell.textContent = 'Counting…';
    else {
      const button = document.createElement('button');
      button.className = 'manual-count';
      button.textContent = size ? number(size) : 'Add count';
      button.title = (size?'Edit manual count':'Enter word count')+' for '+b.title;
      button.onclick = ()=>editWords(entry);
      countCell.append(button);
    }
    const readCell = row.insertCell();
    readCell.textContent = read === null ? '—' : number(read);
    if (read !== null) {
      const progress = document.createElement('progress');
      progress.max = size;
      progress.value = read;
      progress.setAttribute('aria-label','Words read in '+b.title);
      readCell.append(progress);
    }
    row.insertCell().textContent = duration(time);
    return row;
  }
  function drawStats(changed) {
    let total = 0, readTotal = 0, ms = 0, pending = 0, counted = 0, failed = 0, unsaved = 0;
    const rows = [];
    const query = $('#statsSearch').value.trim().toLowerCase();
    const sort = $('#statsSort').value;
    const entries = [...library.values()].filter(entry =>
      !statsFolderId || (entry.book.folderId || null) === statsFolderId);
    for (const entry of entries) {
      const b = entry.book;
      const size = entry.size || entry.manual;
      // Completion affects statistics only. Undo uses the original saved place.
      let read = null;
      if (b.finished && size) read = size;
      else if (entry.size) read = estimate(b,entry.counts);
      const time = elapsed(b);
      total+=size; readTotal+=(read ?? 0); ms+=time;
      if (size) counted++;
      if (entry.pending) pending++;
      if (entry.failed) failed++;
      if (entry.unsaved && entry.size) unsaved++;
      if (!query || [b.title,b.author,kindLabel(b.type)].join(' ').toLowerCase().includes(query)) {
        rows.push({entry,size,read,time,recent:b.lastOpened||0,title:b.title || ''});
      }
    }
    $('#statsCount').textContent = number(entries.length);
    $('#wordTotal').textContent = number(total);
    $('#wordsRead').textContent = number(readTotal);
    $('#readerTime').textContent = duration(ms);
    const status = ['Word counts saved for '+(counted-unsaved)+' of '+entries.length+' books'];
    if (pending) status.push(pending+' queued or counting');
    if (failed) status.push(failed+' failed');
    if (unsaved) status.push('Storage full');
    $('#statsStatus').textContent = entries.length ? status.join(' · ') :
      (statsFolderId ? 'This folder has no books.' : 'Your library is empty.');
    $('#statsRetry').hidden = !failed;
    rows.sort((a,b)=>(sort==='title'?0:b[sort]-a[sort]) || a.title.localeCompare(b.title));
    const body = $('#statsBooks');
    if (changed && sort!=='size' && sort!=='read') {
      // Preserve focus, scroll and loaded cover images while indexing.
      const i = rows.findIndex(row=>row.entry===changed);
      if (i!==-1) body.rows[i].replaceWith(makeRow(rows[i]));
    } else {
      body.replaceChildren(...rows.map(makeRow));
    }
    $('#statsEmpty').textContent = entries.length ? 'No matching books' :
      (statsFolderId ? 'This folder has no books.' : 'Your library is empty.');
    $('#statsEmpty').hidden = !!rows.length;
  }
  document.getElementById('statsRetry').onclick = () => {
    for (const e of library.values()) if (e.failed &&
      (!statsFolderId || (e.book.folderId || null) === statsFolderId)) {
      e.failed = false;
      e.pending = true;
    }
    drawStats();
    runQueue();
  };
  document.getElementById('statsSearch').oninput = ()=>drawStats();
  document.getElementById('statsSort').onchange = ()=>drawStats();
  document.getElementById('statisticsBtn').onclick = () => {
    remoteRequested = true;
    statsFolderId = state.currentFolderId || null;
    const folder = statsFolderId && state.folders.find(item => item.id === statsFolderId);
    $('#statisticsTitle').textContent = folder ? 'Statistics · ' + folder.name : 'Reading statistics';
    $('#statsSearch').value = '';
    indexLibrary(state.books);
    drawStats();
    dialog.showModal();
    dialog.querySelector('.stats-table').scrollTop = 0;
  };
  return {start, stop, tick, count, indexLibrary, details};
})();
