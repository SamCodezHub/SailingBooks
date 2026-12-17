const { app, BrowserWindow } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const dir = process.env.SB_LAUNCH_FIXTURE || fs.mkdtempSync(path.join(app.getPath('temp'), 'sb-launch-'));
app.setPath('userData', dir);
const cold = path.join(dir, 'First book.epub');
const warm = path.join(dir, 'Second book.EPUB');
if (process.env.SB_LAUNCH_FIXTURE) {
  require('../main.js');
} else {
  (async () => {
    const zip = new (require('jszip'))();
    zip.file('mimetype', 'application/epub+zip');
    zip.file('META-INF/container.xml','<container><rootfiles><rootfile full-path="book.opf"/></rootfiles></container>');
    zip.file('book.opf','<package><metadata><title>Example</title></metadata><manifest><item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="chapter"/></spine></package>');
    zip.file('chapter.xhtml','<html><body><p>Test chapter.</p></body></html>');
    const bytes = await zip.generateAsync({type:'nodebuffer'});
    for (const file of [cold,warm]) fs.writeFileSync(file,bytes);
    process.argv.push(cold);
    app.on('browser-window-created', (_,win) => win.setPosition(-4000,0));
    require('../main.js');
    await app.whenReady();
    const [win] = BrowserWindow.getAllWindows();
    const js = code => win.webContents.executeJavaScript(code);
    async function until(fn) {
      for(let i=0;i<100;i++) { if(await fn()) return; await wait(100); }
      throw Error('Timed out: ' + fn);
    }
    async function launch(...files) {
      const child = spawn(process.execPath, [__filename, ...files], {
        env:{...process.env,SB_LAUNCH_FIXTURE:dir}, windowsHide:true
      });
      try { await until(() => child.exitCode !== null); assert.equal(child.exitCode,0); }
      finally { if (child.exitCode === null) child.kill(); }
      assert.deepEqual(BrowserWindow.getAllWindows().map(w=>w.id),[win.id]);
    }
    await until(() => !win.webContents.isLoading() && js('typeof state !== "undefined" && state.books.length === 1'));
    await js('shellImports');
    await js('window.launchMarker = 42; state.folders.push({id:"folder",name:"Example",nodes:[],edges:[]}); state.currentFolderId = "folder"; state.search = "invisible"; render(); 1');
    win.hide();
    await launch();
    await until(() => win.isVisible());
    assert.equal(await js('window.launchMarker === 42 && state.currentFolderId === "folder"'),true);
    win.minimize();
    await launch(warm);
    await until(() => !win.isMinimized() && js('state.books.length === 2 && !state.currentFolderId && !state.search'));
    await launch(warm);
    await until(() => js('document.querySelectorAll("#looseGrid [data-book-id]").length === 3'));
    const books = await js('state.books.map(b=>[b.folderId,b.storedPath])');
    assert.equal(new Set(books.map(b=>b[1])).size,3);
    for(const [folder,file] of books) {
      assert.equal(folder,null);
      assert.equal(path.dirname(file),path.join(dir,'Library'));
      assert.deepEqual(fs.readFileSync(file),bytes);
    }
    for (const file of [cold,warm]) assert.deepEqual(fs.readFileSync(file),bytes);
    console.log('PASS: cold start, tray restore, minimized launch, same window, three copies in Unsorted, originals intact');
    app.quit();
  })().catch(error=>{console.error(error);app.exit(1)});
}
