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
  };
  return api;
}

function findWorkerW(a) {
  const progman = a.FindWindowW('Progman', null);
  if (!progman) return 0;
  const out = [0];
  // ask Explorer to create the WorkerW layer that sits between the wallpaper and the icons
  a.SendMessageTimeoutW(progman, 0x052C, 0xD, 0x1, 0, 1000, out);
  a.SendMessageTimeoutW(progman, 0x052C, 0, 0, 0, 1000, out);
  let worker = 0;
  const cb = a.koffi.register((top) => {
    if (a.FindWindowExW(top, 0, 'SHELLDLL_DefView', null)) worker = a.FindWindowExW(0, top, 'WorkerW', null);
    return true;
  }, a.koffi.pointer(a.EnumProc));
  a.EnumWindows(cb, 0);
  a.koffi.unregister(cb);
  // Windows 11 24H2 and later: the WorkerW lives inside Progman
  if (!worker) worker = a.FindWindowExW(progman, 0, 'WorkerW', null);
  return worker || progman;
}

function attach(win, display, screen) {
  try {
    const a = load();
    const buf = win.getNativeWindowHandle();
    const hwnd = buf.length >= 8 ? Number(buf.readBigUInt64LE(0)) : buf.readUInt32LE(0);
    const parent = findWorkerW(a);
    if (!parent) return false;
    a.SetParent(hwnd, parent);
    // child coordinates are physical pixels relative to the virtual screen's top-left
    const all = screen.getAllDisplays().map(d => screen.dipToScreenRect(null, d.bounds));
    const left = Math.min(...all.map(r => r.x)), top = Math.min(...all.map(r => r.y));
    const r = screen.dipToScreenRect(null, display.bounds);
    a.SetWindowPos(hwnd, 0, r.x - left, r.y - top, r.width, r.height, 0x0014 /* NOZORDER|NOACTIVATE */);
    return true;
  } catch (e) {
    console.error('Snowfall: could not attach behind desktop icons', e);
    return false;
  }
}

module.exports = { attach };
