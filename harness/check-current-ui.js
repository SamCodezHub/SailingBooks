const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
require('../kokoro.cjs');
const kokoro = process.argv.includes('--kokoro');
const selectedVoice = process.argv.includes('--michael') ? 'kokoro:am_michael' : 'kokoro:af_heart';

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'sb-ui-')));
for (const [name, value] of Object.entries({
  'get-cloud-session': null, 'save-cloud-session': true,
  'list-library-files': [], 'save-library-index': true,
  'get-library-index': { books: [], folders: [] },
  'get-window-state': { focused: true, maximized: false },
  'set-title-bar-overlay': true
})) ipcMain.handle(name, () => value);
ipcMain.handle('get-library-dir', () => app.getPath('userData'));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 860, height: 600, minWidth: 860, show: false,
    titleBarStyle: 'hidden',
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, nodeIntegration: false, webSecurity: false }
  });
  win.setPosition(-4000, 0);
  win.showInactive();
  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  await new Promise(resolve => setTimeout(resolve, 1000));
  const result = await win.webContents.executeJavaScript(`(() => {
    const get = id => document.getElementById(id);
    get('btnAccount').textContent = 'samruddhgamez';
    get('accountPlanPill').textContent = 'Borrower';
    get('accountPlanPill').classList.remove('hidden');
    get('libraryNav').classList.remove('hidden');
    const rect = id => get(id).getBoundingClientRect();
    const controls = rect('windowControls');
    const plan = rect('accountPlanPill');
    const gear = rect('btnSettings');
    get('libraryView').classList.add('hidden');
    get('cloudLanding').classList.add('hidden');
    get('readerView').classList.remove('hidden');
    const book = { id: 'example', type: 'epub', title: 'Example', progress: 0 };
    state.books = [book];
    currentBookId = book.id;
    state.settings.readMode = 'pages';
    epubState = { book, chapters: [{html:'<p>Skip this page.</p><p style="break-before:column">Hello <em>dear</em> reader</p><p style="break-before:column">welcome back.</p>'},{html:'<p>Next chapter.</p>'}], toc:[], idx:0, page:0, pages:1 };
    renderEpubChapter();
    return {controlsLeft:controls.left,planRight:plan.right,gearRight:gear.right};
  })()`);
  const wc = win.webContents;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const evaluate = code => wc.executeJavaScript(code);
  async function click(id) {
    await wait(350);
    const point = await evaluate(`(() => {
      const r = document.getElementById('${id}').getBoundingClientRect();
      const x = Math.round(r.x+r.width/2), y = Math.round(r.y+r.height/2);
      if(document.elementFromPoint(x,y)?.id !== '${id}') throw Error('Blocked: ${id}');
      return {x,y};
    })()`);
    for (const type of ['mouseDown','mouseUp']) wc.sendInputEvent({type,...point,button:'left',clickCount:1});
    await wait(100);
  }
  await click('btnToc');
  result.drag = await evaluate("getComputedStyle(document.querySelector('#readerBar')).webkitAppRegion");
  await click('btnTocClose');
  result.closed = await evaluate("document.querySelector('#tocDrawer').classList.contains('hidden')");
  result.voices = await evaluate("speechSynthesis.getVoices().map(v=>v.name)");
  await click('btnPageNext');
  await evaluate(`window.trace = []; const originalFollow = followWord;
    followWord = (run,i) => {
      originalFollow(run,i);
      const range = [...CSS.highlights.get('spoken-word')][0];
      trace.push([range.toString(),epubState.page,epubState.idx]);
    }; 1`);
  await evaluate("voiceMenu.value = " + JSON.stringify(kokoro?selectedVoice:''));
  await click('speechToggle');
  await wait(350);
  result.speaking = await evaluate(kokoro ? '!!narration && !!window.api.kokoro' : 'speechSynthesis.speaking');
  for (let i=0;i<240 && await evaluate('!!narration');i++) await wait(250);
  if (kokoro) result.speaking &&= await evaluate("voiceMenu.value")===selectedVoice;
  result.trace = await evaluate('window.trace');
  result.followed = result.trace[0]?.[0] === 'Hello' && result.trace.some(([word,page])=>word === 'dear' && page === 1) && result.trace.some(([word,page])=>word === 'back' && page === 2);
  result.finished = await evaluate('epubState.idx === 1 && narration === null');
  await evaluate(`epubState.chapters[1].html = '<p style="height:700px">Earlier.</p><p style="height:800px">Visible words are spoken here.</p>';
    setViewMode('scroll'); window.trace = []; 1`);
  await wait(300);
  await evaluate("document.querySelector('#epubContent p:last-child').scrollIntoView(); 1");
  await click('speechToggle');
  for(let i=0;i<100 && !await evaluate('trace.length');i++) await wait(150);
  result.scrollStart = await evaluate('window.trace[0]?.[0]');
  await click('speechStop');
  await evaluate("setViewMode('pages'); gotoEpubChapter(0); 1");
  await click('speechToggle');
  await click('btnPageNext');
  result.manual = await evaluate("narration === null && !CSS.highlights.has('spoken-word') && epubState.page === 1");
  if (kokoro) {
    await evaluate(`window.clips=[]; window.trace=[];
      const play=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(at,...args){
        clips.push({at,end:at+this.buffer.duration,queuedAt:this.context.currentTime});
        return play.call(this,at,...args);
      };
      epubState.chapters=[{html:'<p>“Did you see the light?” she asked. “Wait… there it is!” The wind rose behind us.</p>'+
        '<p>There were 42 boats in the bay, and the light on the far side of the island moved slowly across the water until it reached the old lighthouse.</p>'+
        '<p>“Turn the ship around,” said Dr. Lane. “We can still make it home before dark.”</p>'+
        '<p>The clouds drifted away. As the sun went down, we sailed into the harbour. Home at last.</p>'}];
      gotoEpubChapter(0); 1`);
    await click('speechToggle');
    for(let i=0;i<480 && await evaluate('!!narration');i++) await wait(250);
    result.playback = await evaluate(`({
      gaps:clips.slice(1).map((c,i)=>Math.round(1000*(c.at-clips[i].end))),
      highlights:trace.length, last:trace.at(-1)?.[0], voice:voiceMenu.value,
      matched:trace.map(t=>t[0]).join(' ')===epubState.chapters[0].html.replace(/<[^>]+>/g,' ').match(/[A-Za-z0-9]+/g).join(' '),
      queuedAhead:clips.slice(1).map(c=>Math.round(1000*(c.at-c.queuedAt)))
    })`);
    result.finished &&= result.playback.gaps.length>=3 && result.playback.gaps.every(ms=>ms===0)
      && result.playback.matched && result.playback.last==='last' && result.playback.voice===selectedVoice;
  }
  console.log(JSON.stringify(result));
  app.exit(result.planRight <= result.controlsLeft && result.gearRight <= result.controlsLeft && result.drag === 'no-drag' && result.closed && result.followed && result.speaking && result.finished && result.scrollStart === 'Visible' && result.manual ? 0 : 1);
}).catch(error => { console.error(error); app.exit(1); });
