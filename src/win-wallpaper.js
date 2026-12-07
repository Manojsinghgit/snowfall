// Windows: put a window behind the desktop icons by parenting it to the shell's WorkerW layer.
// Uses koffi (prebuilt FFI) so nothing needs compiling.
let api = null;
function load() {
  if (api) return api;
  const koffi = require('koffi');
  const user32 = koffi.load('user32.dll');
  const EnumProc = koffi.proto('bool __stdcall SnowEnumProc(intptr_t hwnd, intptr_t lparam)');
  api = {
    koffi, EnumProc,
    FindWindowW: user32.func('intptr_t __stdcall FindWindowW(str16 cls, str16 name)'),
    FindWindowExW: user32.func('intptr_t __stdcall FindWindowExW(intptr_t parent, intptr_t after, str16 cls, str16 name)'),
    SendMessageTimeoutW: user32.func('intptr_t __stdcall SendMessageTimeoutW(intptr_t hwnd, uint32_t msg, uintptr_t w, intptr_t l, uint32_t flags, uint32_t timeout, _Out_ uintptr_t *result)'),
    EnumWindows: user32.func('bool __stdcall EnumWindows(SnowEnumProc *cb, intptr_t lparam)'),
    SetParent: user32.func('intptr_t __stdcall SetParent(intptr_t child, intptr_t parent)'),
    SetWindowPos: user32.func('bool __stdcall SetWindowPos(intptr_t hwnd, intptr_t after, int x, int y, int cx, int cy, uint32_t flags)'),
    GetParent: user32.func('intptr_t __stdcall GetParent(intptr_t hwnd)'),
    IsWindow: user32.func('bool __stdcall IsWindow(intptr_t hwnd)'),
    IsWindowVisible: user32.func('bool __stdcall IsWindowVisible(intptr_t hwnd)'),
    ShowWindow: user32.func('bool __stdcall ShowWindow(intptr_t hwnd, int cmd)'),
  };
  return api;
}

// The layer between Explorer's own wallpaper and the icons. With create = false this only
// looks (cheap, safe to call every few seconds); with create = true it first asks Explorer
// to make the layer.
function findWorkerW(a, create = true) {
  const progman = a.FindWindowW('Progman', null);
  if (!progman) return 0;
  if (create) {
    const out = [0];
    a.SendMessageTimeoutW(progman, 0x052C, 0xD, 0x1, 0, 1000, out);
    a.SendMessageTimeoutW(progman, 0x052C, 0, 0, 0, 1000, out);
  }
  // Windows 11 24H2 and later: the icons and the WorkerW both live inside Progman. Check
  // this first: the old search below would then pick some unrelated hidden WorkerW.
  if (a.FindWindowExW(progman, 0, 'SHELLDLL_DefView', null)) {
    const inner = a.FindWindowExW(progman, 0, 'WorkerW', null);
    if (inner) return inner;
  }
  let worker = 0;
  const cb = a.koffi.register((top) => {
    if (a.FindWindowExW(top, 0, 'SHELLDLL_DefView', null)) worker = a.FindWindowExW(0, top, 'WorkerW', null);
    return true;
  }, a.koffi.pointer(a.EnumProc));
  a.EnumWindows(cb, 0);
  a.koffi.unregister(cb);
  return worker || (create ? progman : 0);
}

const hwndOf = win => { const buf = win.getNativeWindowHandle(); return buf.length >= 8 ? Number(buf.readBigUInt64LE(0)) : buf.readUInt32LE(0); };

function attach(win, display, screen) {
  try {
    const a = load();
    const hwnd = hwndOf(win);
    const parent = findWorkerW(a);
    // Explorer not there (restarting): hide rather than cover the apps; check() retries
    if (!parent) { a.ShowWindow(hwnd, 0 /* SW_HIDE */); return false; }
    a.SetParent(hwnd, parent);
    // child coordinates are physical pixels relative to the virtual screen's top-left
    const all = screen.getAllDisplays().map(d => screen.dipToScreenRect(null, d.bounds));
    const left = Math.min(...all.map(r => r.x)), top = Math.min(...all.map(r => r.y));
    const r = screen.dipToScreenRect(null, display.bounds);
    a.SetWindowPos(hwnd, 0, r.x - left, r.y - top, r.width, r.height, 0x0014 /* NOZORDER|NOACTIVATE */);
    a.ShowWindow(hwnd, 8 /* SW_SHOWNA */);
    return true;
  } catch (e) {
    console.error('Snowfall: could not attach behind desktop icons', e);
    return false;
  }
}

/* Explorer throws its WorkerW layer away and makes a new one when it restarts, when the
   Windows wallpaper or slideshow changes, after sleep, on theme or screen changes, and
   sometimes for no visible reason. The wallpaper window went with the old layer: it
   disappeared after a while. check() runs every few seconds: if the window is no longer
   inside the current layer, or got hidden, it is put back. */
function check(win, display, screen) {
  try {
    const a = load();
    const hwnd = hwndOf(win);
    const parent = a.GetParent(hwnd);
    const current = findWorkerW(a, false);
    const progman = a.FindWindowW('Progman', null);
    // fine while it sits in the current layer, or in Progman when there is no layer at all
    const inPlace = parent && a.IsWindow(parent) && (parent === current || (!current && parent === progman));
    if (!inPlace) return attach(win, display, screen) ? 'reattached' : 'failed';
    if (!a.IsWindowVisible(hwnd)) { a.ShowWindow(hwnd, 8 /* SW_SHOWNA */); return 'shown'; }
    return 'ok';
  } catch (e) {
    console.error('Snowfall: wallpaper check failed', e);
    return 'failed';
  }
}

module.exports = { attach, check };
