const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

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
    get('readerView').classList.remove('hidden');
    get('tocDrawer').classList.remove('hidden');
    const close = rect('btnTocClose');
    const hit = document.elementFromPoint(close.left + close.width / 2, close.top + close.height / 2);
    get('btnTocClose').click();
    return { reserve: getComputedStyle(document.documentElement).getPropertyValue('--caption-reserve'),
      controlsLeft: controls.left, planRight: plan.right, gearRight: gear.right,
      closeHit: hit?.id, drawerClosed: get('tocDrawer').classList.contains('hidden') };
  })()`);
  fs.writeFileSync(path.join(__dirname, 'check-current-ui-result.json'), JSON.stringify(result));
  app.exit(result.planRight <= result.controlsLeft && result.gearRight <= result.controlsLeft && result.closeHit === 'btnTocClose' && result.drawerClosed ? 0 : 1);
}).catch(error => { console.error(error); app.exit(1); });
