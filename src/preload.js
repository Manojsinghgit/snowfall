// The only bridge between the pages and the app.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('snowfall', {
  post: msg => ipcRenderer.send('wp', String(msg)),
  onCmd: cb => ipcRenderer.on('wp-cmd', (_e, name, args) => cb(String(name), Array.isArray(args) ? args : [])),
  getPrefs: () => ipcRenderer.invoke('get-prefs'),
  setPref: (key, value) => ipcRenderer.send('set-pref', key, value),
  action: (name, arg) => ipcRenderer.send('action', name, arg),
  onPrefs: cb => ipcRenderer.on('prefs', (_e, p) => cb(p)),
  resize: (phase, dx = 0, dy = 0) => ipcRenderer.send('tb-resize', phase, dx, dy),
  play: (kind, x = 0, y = 0) => ipcRenderer.send('play', kind, x, y),
});
