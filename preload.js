const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  platform: process.platform,
  cancelKokoro: () => ipcRenderer.send('kokoro-stop'),
  kokoro: process.platform === 'win32' && ipcRenderer.sendSync('kokoro-available')
    ? request => ipcRenderer.invoke('kokoro-generate', request) : null,
  windowControl: (action) => ipcRenderer.invoke('window-control', action),
  getWindowState: () => ipcRenderer.invoke('get-window-state'),
  onWindowState: (callback) => ipcRenderer.on('window-state', (_event, state) => callback(state)),
  getLibraryDir: () => ipcRenderer.invoke('get-library-dir'),
  saveCloudBook: (fileName, bytes, cloudBookId) => ipcRenderer.invoke('save-cloud-book', { fileName, bytes, cloudBookId }),
  getCloudSession: () => ipcRenderer.invoke('get-cloud-session'),
  saveCloudSession: (value) => ipcRenderer.invoke('save-cloud-session', value),
  configureCloudAgent: (config) => ipcRenderer.invoke('configure-cloud-agent', config),
  onCloudInstanceAdded: (callback) => ipcRenderer.on('cloud-instance-added', (_event, book) => callback(book)),
  // Mirror of the library for the web/phone client served by server/server.js
  saveLibraryIndex: (index) => ipcRenderer.invoke('save-library-index', index),
  // Lets the app read the mirrored index back (e.g. after files are changed
  // outside the app)
  getLibraryIndex: () => ipcRenderer.invoke('get-library-index'),
  // Windows draws its window buttons over the app's own bar; they have to be
  // told which colour to be, or they disappear into a dark theme.
  setTitleBarOverlay: (options) => ipcRenderer.invoke('set-title-bar-overlay', options),
  importFiles: (paths) => ipcRenderer.invoke('import-files', paths),
  onOpenEpubs: callback => ipcRenderer.on('open-epubs', (_event, paths) => callback(paths)),
  pickFiles: () => ipcRenderer.invoke('pick-files'),
  deleteFile: (p) => ipcRenderer.invoke('delete-file', p),
  fileExists: (p) => ipcRenderer.invoke('file-exists', p),
  listLibraryFiles: () => ipcRenderer.invoke('list-library-files'),
  saveCover: (bookId, dataUrl) => ipcRenderer.invoke('save-cover', { bookId, dataUrl }),
  getAudioMeta: (p) => ipcRenderer.invoke('get-audio-meta', p),
  readFileBase64: (p) => ipcRenderer.invoke('read-file-buffer', p),
  readFileBytes: (p) => ipcRenderer.invoke('read-file-bytes', p),
  // In Electron, dropped File objects expose .path — this helper normalizes them
  getPathForFile: (file) => {
    try {
      if (file && file.path) return file.path;
      if (webUtils && webUtils.getPathForFile) return webUtils.getPathForFile(file);
    } catch {}
    return null;
  },
  fileUrl: (p) => {
    if (!p) return '';
    let norm = String(p).replace(/\\/g, '/');
    if (!norm.startsWith('/')) norm = '/' + norm;
    // encode each segment to keep spaces/unicode working
    const encoded = norm.split('/').map(s => encodeURIComponent(s)).join('/');
    return 'file://' + encoded.replace(/%3A/g, ':');
  },
  // Covers are files on this machine, so the app points straight at them. The
  // browser has no file paths, so its shim builds an API URL instead — which is
  // why covers are asked for by book rather than by path.
  coverUrl: (book) => {
    if (!book || !book.coverPath) return '';
    let norm = String(book.coverPath).replace(/\\/g, '/');
    if (!norm.startsWith('/')) norm = '/' + norm;
    const encoded = norm.split('/').map(s => encodeURIComponent(s)).join('/');
    return 'file://' + encoded.replace(/%3A/g, ':');
  }
});
