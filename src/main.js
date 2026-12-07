// Snowfall — live winter wallpaper for macOS, Windows and Linux.
const { app, BrowserWindow, screen, Tray, Menu, ipcMain, globalShortcut, powerMonitor, nativeImage, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const IS_MAC = process.platform === 'darwin';
const IS_WIN = process.platform === 'win32';
const IS_LINUX = process.platform === 'linux';

if (IS_LINUX) {
  // Wayland (Ubuntu's default session) does not let an app put its window behind the
  // desktop, so Snowfall runs through X11 (XWayland on a Wayland session).
  // The choice must be on the real command line: Chromium picks its window system before
  // this file runs, so appendSwitch here only reached the drawing process. The app then made
  // Wayland windows (ids 1, 2, 3) while the drawer looked for X11 windows with those ids:
  // "XGetWindowAttributes failed for window 1" and nothing was drawn. The launcher
  // (build/linux-no-sandbox.js) passes the flag; started any other way, restart with it.
  if (app.commandLine.getSwitchValue('ozone-platform') !== 'x11') {
    app.relaunch({ args: process.argv.slice(1).concat('--ozone-platform=x11') });
    app.exit(0);
  }
  // the play-mode layer and the toolbar are transparent windows
  app.commandLine.appendSwitch('enable-transparent-visuals');
}

// Every page is a local file, so Chromium's web caches only waste disk space.
app.commandLine.appendSwitch('disk-cache-size', String(1024 * 1024));

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

/* ---------------- graphics safety ----------------
   Some Linux GPU drivers crash Chromium's GPU process (exit code 139) and the app closes.
   The scene is plain 2D canvas, so software rendering is fast enough. Linux uses it by
   default (start with --enable-gpu to try the GPU). On any system, if the GPU process
   crashes, Snowfall remembers it and restarts itself without the GPU. */
const gpuOffFile = path.join(app.getPath('userData'), 'gpu-off');
const forceGpu = process.argv.includes('--enable-gpu');
const gpuOff = !forceGpu && (IS_LINUX || process.argv.includes('--disable-gpu') || fs.existsSync(gpuOffFile));
if (gpuOff) {
  app.disableHardwareAcceleration();
  app.commandLine.appendSwitch('disable-gpu');
  app.commandLine.appendSwitch('disable-gpu-compositing');
}
app.on('child-process-gone', (_e, d) => {
  if (d.type !== 'GPU' || gpuOff || d.reason === 'clean-exit') return;
  try { fs.mkdirSync(path.dirname(gpuOffFile), { recursive: true }); fs.writeFileSync(gpuOffFile, d.reason + '\n'); } catch {}
  app.relaunch({ args: process.argv.slice(1).concat('--disable-gpu') });
  app.exit(0);
});

/* ---------------- settings ---------------- */
const DEFAULTS = {
  density: 55, clock: true, h24: true, greet: true, aurora: true, shooting: true,
  quality: 'high', fps: 30, clockPos: 'tc',
  mode: 'ball', idleFire: true, wind: true, bar: true,
  pauseBattery: false, screens: 'all', launchAtLogin: false,
  toolbarBounds: null,
  systemWallpaper: true, // a still picture of the scene as the system wallpaper and lock screen
  oldWallpaper: null, stillKey: '',
};
const prefsFile = () => path.join(app.getPath('userData'), 'prefs.json');
let prefs = { ...DEFAULTS };
function loadPrefs() {
  try { prefs = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(prefsFile(), 'utf8')) }; } catch { prefs = { ...DEFAULTS }; }
}
let saveTimer;
function savePrefs() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.mkdirSync(path.dirname(prefsFile()), { recursive: true }); fs.writeFileSync(prefsFile(), JSON.stringify(prefs, null, 2)); } catch (e) { console.error(e); }
  }, 300);
}
function setPref(key, value) {
  if (!(key in DEFAULTS) || prefs[key] === value) return;
  prefs[key] = value;
  savePrefs();
  if (key === 'screens') buildWalls();
  if (key === 'bar') updateToolbar();
  if (key === 'launchAtLogin') applyLoginItem();
  if (key === 'systemWallpaper') value ? updateStill(true) : removeStill();
  if (key === 'aurora') setTimeout(() => updateStill(false), 1500);
  pushAll();
  broadcastPrefs();
  refreshTray();
}

/* ---------------- state ---------------- */
let walls = [];          // { win, display, ready }
let toolbar = null, settingsWin = null, overlay = null, tray = null;
let userPaused = false, asleep = false, onBattery = false;
let playTimer = null, playEndTimer = null;

const MODES = [
  { key: 'ball', title: 'Snowball' },
  { key: 'man', title: 'Snowman' },
  { key: 'fire', title: 'Fireworks' },
  { key: 'lamp', title: 'House lights' },
];

const asset = (...p) => path.join(__dirname, ...p);
const preload = asset('preload.js');
// spellcheck off: Electron would otherwise download dictionary files on Windows and Linux
const webPrefs = (extra = {}) => ({ preload, contextIsolation: true, spellcheck: false, ...extra });

/* ---------------- wallpaper windows ---------------- */
function paused() { return userPaused || asleep || (prefs.pauseBattery && onBattery); }

function webConfig(d) {
  const b = d.bounds, w = d.workArea;
  return {
    density: prefs.density, clock: prefs.clock, h24: prefs.h24, greet: prefs.greet,
    aurora: prefs.aurora, shooting: prefs.shooting, dpr: prefs.quality === 'balanced' ? 1 : (gpuOff ? 1.5 : 2),
    fps: prefs.fps === 60 ? 60 : 30, clockPos: prefs.clockPos, mode: prefs.mode,
    idleFire: prefs.idleFire, wind: prefs.wind, bar: false,
    insets: { t: w.y - b.y, l: w.x - b.x, r: (b.x + b.width) - (w.x + w.width), b: (b.y + b.height) - (w.y + w.height) },
    paused: paused(),
  };
}

function cmd(wall, name, ...args) {
  if (wall && wall.ready && !wall.win.isDestroyed()) wall.win.webContents.send('wp-cmd', name, args);
}
function push(wall) { cmd(wall, 'apply', webConfig(wall.display)); }
function pushAll() { walls.forEach(push); }

function buildWalls() {
  walls.forEach(w => { w.closing = true; if (!w.win.isDestroyed()) w.win.destroy(); });
  walls = [];
  const displays = prefs.screens === 'main' ? [screen.getPrimaryDisplay()] : screen.getAllDisplays();
  for (const d of displays) {
    const b = d.bounds;
    const win = new BrowserWindow({
      x: b.x, y: b.y, width: b.width, height: b.height,
      frame: false, show: false, skipTaskbar: true, focusable: false, resizable: false,
      movable: false, minimizable: false, maximizable: false, hasShadow: false, enableLargerThanScreen: true,
      backgroundColor: '#050b1e',
      // macOS: desktop level, behind the icons. Linux (X11): a desktop-type window.
      type: (IS_MAC || IS_LINUX) ? 'desktop' : undefined,
      webPreferences: webPrefs({ backgroundThrottling: false }),
    });
    const wall = { win, display: d, ready: false, closing: false };
    // The wallpaper stays until the user turns it off: if its page crashes it is reloaded,
    // and if the window itself goes away (not closed by Snowfall) all are rebuilt.
    win.webContents.on('render-process-gone', () => { if (!win.isDestroyed()) { wall.ready = false; win.reload(); } });
    win.on('closed', () => { if (!wall.closing) displaysChangedNow(); });
    win.setIgnoreMouseEvents(true);
    if (IS_MAC) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
    if (IS_LINUX) win.setVisibleOnAllWorkspaces(true);
    win.loadFile(asset('wallpaper', 'index.html'));
    win.once('ready-to-show', () => {
      wall.shown = true;
      win.showInactive();
      if (IS_WIN) require('./win-wallpaper').attach(win, d, screen);
      // Linux: once shown, tell the window manager again that this is the desktop itself
      // (behind the files, on every workspace, never focused). Twice, for slow window managers.
      if (IS_LINUX) for (const ms of [200, 1500]) setTimeout(() => { if (!win.isDestroyed()) require('./linux-x11').makeDesktop(win); }, ms);
    });
    walls.push(wall);
  }
}

// Screen changes: rebuild the windows only when a screen was added, removed, resized or
// rescaled. A dock, taskbar or panel moving only changes the work area: just tell the pages,
// so the snow and snowmen stay and no new page has to load.
const screenKey = list => list.map(d => [d.id, d.bounds.x, d.bounds.y, d.bounds.width, d.bounds.height, d.scaleFactor].join(',')).join(';');
let rebuildTimer;
function displaysChangedNow() { clearTimeout(rebuildTimer); rebuildTimer = setTimeout(() => { buildWalls(); fitToolbar(); }, 500); }
function displaysChanged() {
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => {
    const now = prefs.screens === 'main' ? [screen.getPrimaryDisplay()] : screen.getAllDisplays();
    if (screenKey(now) === screenKey(walls.map(w => w.display))) {
      walls.forEach(w => { w.display = now.find(d => d.id === w.display.id) || w.display; });
      pushAll();
    } else buildWalls();
    fitToolbar();
  }, 800);
}

/* ---------------- system wallpaper and lock screen ----------------
   The lock screen cannot run an app, so a still picture of the scene is set as the system's
   own wallpaper and lock-screen picture. It is taken again only when the main screen's size or
   the look changes. Turning the option off puts the old wallpaper back. */
const sysWall = () => require('./system-wallpaper');
const stillDir = () => path.join(app.getPath('userData'), 'still');
const sleep = ms => new Promise(r => setTimeout(r, ms));
function stillKeyNow() {
  const d = screen.getPrimaryDisplay();
  return [d.size.width, d.size.height, d.scaleFactor, prefs.aurora ? 'a' : ''].join('x');
}
let stillBusy = false;
async function updateStill(force) {
  if (!prefs.systemWallpaper || stillBusy) return;
  const key = stillKeyNow();
  const dir = stillDir();
  const have = fs.existsSync(dir) && fs.readdirSync(dir).some(f => f.startsWith(sysWall().PREFIX));
  if (!force && have && prefs.stillKey === key) return;
  const wall = walls.find(w => w.display.id === screen.getPrimaryDisplay().id) || walls[0];
  if (!wall || !wall.ready || wall.win.isDestroyed()) return;
  stillBusy = true;
  try {
    // remember the user's own wallpaper once, before it is replaced
    if (!prefs.oldWallpaper) {
      const old = await sysWall().current();
      if (old && !sysWall().isOurs(old)) { prefs.oldWallpaper = old; savePrefs(); }
    }
    // the picture has no clock: a frozen time would be wrong on the lock screen
    cmd(wall, 'apply', { ...webConfig(wall.display), clock: false, paused: false });
    await sleep(700);
    const img = wall.win.isDestroyed() ? null : await wall.win.webContents.capturePage();
    push(wall);
    if (!img || img.isEmpty()) return;
    fs.mkdirSync(dir, { recursive: true });
    // a new name each time (macOS keeps showing a cached picture for a reused name);
    // older pictures are deleted, so only one small file is ever kept
    const file = path.join(dir, `${sysWall().PREFIX}${Date.now()}.jpg`);
    fs.writeFileSync(file, img.toJPEG(90));
    if (await sysWall().set(file)) {
      for (const f of fs.readdirSync(dir)) if (path.join(dir, f) !== file) fs.rmSync(path.join(dir, f), { force: true });
      prefs.stillKey = key; savePrefs();
    }
  } catch (e) { console.error('Snowfall: still picture failed', e); }
  finally { stillBusy = false; }
}
async function removeStill() {
  await sysWall().restore(prefs.oldWallpaper);
  prefs.oldWallpaper = null; prefs.stillKey = ''; savePrefs();
  fs.rmSync(stillDir(), { recursive: true, force: true });
}

/* Watchdog: keep the wallpaper on screen until the user turns it off. */
function watchWalls() {
  if (walls.some(w => w.win.isDestroyed())) { displaysChangedNow(); return; }
  for (const w of walls) {
    if (!w.shown) continue;
    if (IS_WIN) require('./win-wallpaper').check(w.win, w.display, screen);
    else if (!w.win.isVisible()) {
      w.win.showInactive();
      if (IS_LINUX) setTimeout(() => { if (!w.win.isDestroyed()) require('./linux-x11').makeDesktop(w.win); }, 200);
    }
  }
}

/* mouse wind: follow the cursor everywhere, cheaply */
let lastCursor = null;
function pollCursor() {
  const p = screen.getCursorScreenPoint();
  if (lastCursor && p.x === lastCursor.x && p.y === lastCursor.y) return;
  lastCursor = p;
  if (paused() || !prefs.wind) return;
  for (const w of walls) cmd(w, 'mouse', p.x - w.display.bounds.x);
}

/* ---------------- play mode ----------------
   The wallpaper always stays behind the desktop icons, so it never gets clicks itself.
   Play mode puts a clear, click-catching layer over the screen under the mouse for a
   short while; clicks there are passed to the wallpaper. Esc or 25 s of no clicks ends it. */
function startPlay() {
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  if (overlay && !overlay.isDestroyed()) { bumpPlay(); return; }
  const b = d.bounds;
  overlay = new BrowserWindow({
    x: b.x, y: b.y, width: b.width, height: b.height,
    frame: false, transparent: true, resizable: false, movable: false, hasShadow: false,
    skipTaskbar: true, alwaysOnTop: true, enableLargerThanScreen: true, backgroundColor: '#00000000',
    webPreferences: webPrefs(),
  });
  overlay.display = d;
  overlay.setAlwaysOnTop(true, 'screen-saver');
  if (IS_MAC) overlay.setVisibleOnAllWorkspaces(true);
  overlay.loadFile(asset('overlay.html'), { query: { mode: prefs.mode, insetTop: String(d.workArea.y - b.y) } });
  overlay.on('closed', () => { overlay = null; clearTimeout(playTimer); clearTimeout(playEndTimer); broadcastPrefs(); refreshTray(); });
  // Play mode must never trap the user: switching to another app (Alt+Tab, Super, a click
  // that reaches another window) ends it, and it never lasts longer than 2 minutes.
  const ov = overlay;
  ov.once('focus', () => ov.on('blur', () => { if (overlay === ov) stopPlay(); }));
  playEndTimer = setTimeout(stopPlay, 120000);
  bumpPlay();
  broadcastPrefs();
  refreshTray();
}
function bumpPlay() { clearTimeout(playTimer); playTimer = setTimeout(stopPlay, 15000); }
function stopPlay() { if (overlay && !overlay.isDestroyed()) overlay.close(); }
function wallFor(display) { return walls.find(w => w.display.id === display.id) || walls[0]; }

/* ---------------- toolbar ---------------- */
function defaultToolbarBounds() {
  const wa = screen.getPrimaryDisplay().workArea;
  const w = 78, h = 440;
  return { x: wa.x + wa.width - w - 16, y: Math.round(wa.y + (wa.height - h) / 2), width: w, height: h };
}
function boundsVisible(b) {
  return b && screen.getAllDisplays().some(d => {
    const a = d.workArea;
    return b.x + 30 < a.x + a.width && b.x + b.width - 30 > a.x && b.y + 20 < a.y + a.height && b.y + b.height - 20 > a.y;
  });
}
function createToolbar() {
  const b = boundsVisible(prefs.toolbarBounds) ? prefs.toolbarBounds : defaultToolbarBounds();
  toolbar = new BrowserWindow({
    ...b, frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false,
    fullscreenable: false, skipTaskbar: true, hasShadow: true, show: false, backgroundColor: '#00000000',
    webPreferences: webPrefs(),
  });
  if (IS_MAC) toolbar.setVisibleOnAllWorkspaces(true);
  toolbar.loadFile(asset('toolbar.html'));
  toolbar.once('ready-to-show', () => {
    if (!toolbar || !prefs.bar) return;
    toolbar.showInactive();
    // Linux: on every workspace and out of Alt+Tab, so it never pulls the user back
    const t = toolbar;
    if (IS_LINUX) setTimeout(() => { if (!t.isDestroyed()) require('./linux-x11').makeSticky(t); }, 200);
  });
  const remember = () => { if (toolbar && !toolbar.isDestroyed()) { prefs.toolbarBounds = toolbar.getBounds(); savePrefs(); } };
  // 'moved' and 'resized' only exist on macOS and Windows; Linux has 'move' and 'resize'
  toolbar.on(IS_LINUX ? 'move' : 'moved', remember);
  toolbar.on(IS_LINUX ? 'resize' : 'resized', remember);
  const me = toolbar;
  toolbar.on('closed', () => { if (toolbar === me) toolbar = null; });
}
// A hidden toolbar is closed, not just hidden, so it does not keep a page in memory.
function updateToolbar() {
  if (prefs.bar && !toolbar) createToolbar();
  else if (!prefs.bar && toolbar) { const t = toolbar; toolbar = null; t.destroy(); }
}
function fitToolbar() { if (toolbar && !boundsVisible(toolbar.getBounds())) resetToolbar(); }
function resetToolbar() {
  const b = defaultToolbarBounds();
  if (toolbar) toolbar.setBounds(b);
  prefs.toolbarBounds = b; savePrefs();
  if (!prefs.bar) setPref('bar', true);
}

/* ---------------- settings window ---------------- */
function openSettings(tab) {
  if (settingsWin && !settingsWin.isDestroyed()) { settingsWin.show(); settingsWin.focus(); return; }
  settingsWin = new BrowserWindow({
    width: 600, height: 600, minWidth: 520, minHeight: 480, title: 'Snowfall Settings',
    backgroundColor: '#0b1530', autoHideMenuBar: true, show: false,
    icon: asset('icon.png'),
    webPreferences: webPrefs(),
  });
  settingsWin.loadFile(asset('settings.html'), tab ? { hash: tab } : undefined);
  settingsWin.once('ready-to-show', () => settingsWin.show());
  settingsWin.on('closed', () => { settingsWin = null; });
  if (IS_MAC) app.dock?.show();
  settingsWin.on('closed', () => { if (IS_MAC) app.dock?.hide(); });
}

function broadcastPrefs() {
  const state = { ...prefs, playing: !!overlay, paused: userPaused, platform: process.platform, version: app.getVersion() };
  for (const w of [toolbar, settingsWin, overlay]) if (w && !w.isDestroyed()) w.webContents.send('prefs', state);
}

/* ---------------- tray ---------------- */
function trayIcon() {
  if (IS_MAC) { const i = nativeImage.createFromPath(asset('trayTemplate.png')); i.setTemplateImage(true); return i; }
  return nativeImage.createFromPath(asset('tray.png'));
}
function refreshTray() {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    { label: overlay ? 'Stop play mode' : 'Play mode', accelerator: 'Alt+CommandOrControl+P', click: () => overlay ? stopPlay() : startPlay() },
    { label: 'Activity', submenu: MODES.map(m => ({ label: m.title, type: 'radio', checked: prefs.mode === m.key, click: () => setPref('mode', m.key) })) },
    { label: 'Next activity', accelerator: 'Alt+CommandOrControl+S', click: cycleMode },
    { type: 'separator' },
    { label: 'Show toolbar', type: 'checkbox', checked: prefs.bar, click: () => setPref('bar', !prefs.bar) },
    { label: 'Reset toolbar position', click: resetToolbar },
    { label: 'Pause', type: 'checkbox', checked: userPaused, click: () => { userPaused = !userPaused; pushAll(); broadcastPrefs(); refreshTray(); } },
    { label: 'Clear snowmen and snow', click: clearScene },
    { type: 'separator' },
    { label: 'Settings…', accelerator: 'CommandOrControl+,', click: () => openSettings() },
    { label: 'Quit Snowfall', role: 'quit' },
  ]);
  tray.setContextMenu(menu);
  tray.setToolTip('Snowfall');
}

function cycleMode() {
  const i = MODES.findIndex(m => m.key === prefs.mode);
  setPref('mode', MODES[(i + 1) % MODES.length].key);
}
function clearScene() { walls.forEach(w => cmd(w, 'clear')); }

/* ---------------- start at login ---------------- */
function applyLoginItem() {
  const on = !!prefs.launchAtLogin;
  if (IS_LINUX) {
    const dir = path.join(os.homedir(), '.config', 'autostart');
    const file = path.join(dir, 'snowfall.desktop');
    try {
      if (on) {
        fs.mkdirSync(dir, { recursive: true });
        // The .deb's real binary is "snowfall-bin"; start the "snowfall" launcher next to it,
        // which adds --no-sandbox, or the app closes at login on Ubuntu 23.10 and later.
        let exec = process.env.APPIMAGE || process.execPath;
        if (!process.env.APPIMAGE && exec.endsWith('-bin') && fs.existsSync(exec.slice(0, -4))) exec = exec.slice(0, -4);
        fs.writeFileSync(file, `[Desktop Entry]\nType=Application\nName=Snowfall\nExec="${exec}"\nX-GNOME-Autostart-enabled=true\n`);
      } else if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch (e) { console.error(e); }
  } else {
    app.setLoginItemSettings({ openAtLogin: on, openAsHidden: true });
  }
}

/* ---------------- messages from pages ---------------- */
ipcMain.on('wp', (e, msg) => {
  const wall = walls.find(w => w.win.webContents === e.sender);
  if (!wall || typeof msg !== 'string') return;
  if (msg === 'ready') {
    wall.ready = true; push(wall);
    // let snow fall and settle for a few seconds before taking the still picture
    if (wall.display.id === screen.getPrimaryDisplay().id) setTimeout(() => updateStill(false), 8000);
  }
  else if (msg.startsWith('mode:')) setPref('mode', msg.slice(5));
  else if (msg.startsWith('density:')) setPref('density', Number(msg.slice(8)));
});
ipcMain.handle('get-prefs', () => ({ ...prefs, playing: !!overlay, paused: userPaused, platform: process.platform, version: app.getVersion() }));
ipcMain.on('set-pref', (e, key, value) => setPref(key, value));
ipcMain.on('action', (e, name, arg) => {
  switch (name) {
    case 'play': if (arg) setPref('mode', arg); startPlay(); break;
    case 'stop-play': stopPlay(); break;
    case 'clear': clearScene(); break;
    case 'reset-toolbar': resetToolbar(); break;
    case 'hide-toolbar': setPref('bar', false); break;
    case 'settings': openSettings(arg); break;
    case 'quit': app.quit(); break;
    case 'open-url': if (/^https:\/\//.test(arg)) shell.openExternal(arg); break;
    case 'toolbar-menu':
      Menu.buildFromTemplate([
        { label: 'Reset size and position', click: resetToolbar },
        { label: 'Hide toolbar', click: () => setPref('bar', false) },
        { type: 'separator' },
        { label: 'Settings…', click: () => openSettings() },
      ]).popup({ window: toolbar });
      break;
  }
});
// toolbar resize grip: the page sends how far the pointer moved since the drag started
let resizeStart = null;
ipcMain.on('tb-resize', (e, phase, dx, dy) => {
  if (!toolbar) return;
  if (phase === 'start') resizeStart = toolbar.getBounds();
  else if (phase === 'move' && resizeStart) {
    toolbar.setBounds({ x: resizeStart.x, y: resizeStart.y,
      width: Math.max(44, Math.min(1400, Math.round(resizeStart.width + dx))),
      height: Math.max(44, Math.min(1400, Math.round(resizeStart.height + dy))) });
  } else if (phase === 'end') { resizeStart = null; prefs.toolbarBounds = toolbar.getBounds(); savePrefs(); }
});
// play-mode layer
ipcMain.on('play', (e, kind, x, y) => {
  if (!overlay || e.sender !== overlay.webContents) return;
  const wall = wallFor(overlay.display);
  if (kind === 'click') { cmd(wall, 'click', Math.round(x), Math.round(y)); bumpPlay(); }
  else if (kind === 'move') cmd(wall, 'mouse', Math.round(x), Math.round(y));
  else if (kind === 'exit') stopPlay();
});

/* ---------------- app lifecycle ---------------- */
app.on('second-instance', () => openSettings());
app.on('window-all-closed', e => e.preventDefault?.());

app.whenReady().then(() => {
  loadPrefs();
  if (IS_MAC) app.dock?.hide();
  buildWalls();
  if (prefs.bar) createToolbar();

  tray = new Tray(trayIcon());
  refreshTray();
  if (!IS_MAC) tray.on('click', () => tray.popUpContextMenu());

  globalShortcut.register('Alt+CommandOrControl+S', cycleMode);
  globalShortcut.register('Alt+CommandOrControl+P', () => overlay ? stopPlay() : startPlay());

  screen.on('display-added', displaysChanged);
  screen.on('display-removed', displaysChanged);
  screen.on('display-metrics-changed', displaysChanged);

  onBattery = powerMonitor.isOnBatteryPower?.() || false;
  powerMonitor.on('on-battery', () => { onBattery = true; pushAll(); });
  powerMonitor.on('on-ac', () => { onBattery = false; pushAll(); });
  for (const ev of ['suspend', 'lock-screen']) powerMonitor.on(ev, () => { asleep = true; pushAll(); });
  for (const ev of ['resume', 'unlock-screen']) powerMonitor.on(ev, () => { asleep = false; pushAll(); });

  setInterval(pollCursor, 50);
  setInterval(watchWalls, 3000);

  const first = !fs.existsSync(prefsFile());
  savePrefs();
  if (first) openSettings();
});

app.on('will-quit', () => globalShortcut.unregisterAll());
