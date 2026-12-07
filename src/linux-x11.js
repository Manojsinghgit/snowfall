// Linux (X11 / XWayland): make the wallpaper window behave like the desktop itself.
// Electron sets the window type when it creates the window, but some window managers
// (GNOME's Mutter on Ubuntu among them) ignore hints that arrive before the window is shown.
// The window then acts like a normal app window: it covers the desktop files, shows up in
// the window list, takes focus, and pulls the user back to its workspace. After the window
// is shown, this tells the window manager again, through Xlib, that the window:
//   - is the desktop (_NET_WM_WINDOW_TYPE_DESKTOP), kept below everything else,
//   - is on every workspace (sticky, _NET_WM_DESKTOP = all),
//   - is not in the taskbar, Alt+Tab or the workspace overview,
//   - never takes keyboard focus (WM_HINTS input = false), so it is never "activated",
//   - lets every click through (empty X input shape), so it can never block anything.
// Uses koffi (prebuilt FFI, already shipped for Windows) so nothing needs compiling.
let x = null;

function load() {
  if (x) return x;
  const koffi = require('koffi');
  const lib = koffi.load('libX11.so.6');
  const ClientMessage = koffi.struct('SnowXClientMessageEvent', {
    type: 'int', serial: 'unsigned long', send_event: 'int', display: 'void *',
    window: 'unsigned long', message_type: 'unsigned long', format: 'int',
    data: koffi.array('long', 5), pad: koffi.array('long', 12), // XEvent is 24 longs
  });
  const WMHints = koffi.struct('SnowXWMHints', {
    flags: 'long', input: 'int', initial_state: 'int', icon_pixmap: 'unsigned long',
    icon_window: 'unsigned long', icon_x: 'int', icon_y: 'int', icon_mask: 'unsigned long',
    window_group: 'unsigned long',
  });
  const f = {
    XOpenDisplay: lib.func('void *XOpenDisplay(const char *name)'),
    XDefaultRootWindow: lib.func('unsigned long XDefaultRootWindow(void *dpy)'),
    XInternAtom: lib.func('unsigned long XInternAtom(void *dpy, const char *name, int onlyIfExists)'),
    XChangeProperty: lib.func('int XChangeProperty(void *dpy, unsigned long w, unsigned long prop, unsigned long type, int format, int mode, unsigned long *data, int n)'),
    XSendEvent: lib.func('int XSendEvent(void *dpy, unsigned long w, int propagate, long mask, SnowXClientMessageEvent *ev)'),
    XSetWMHints: lib.func('int XSetWMHints(void *dpy, unsigned long w, SnowXWMHints *hints)'),
    XLowerWindow: lib.func('int XLowerWindow(void *dpy, unsigned long w)'),
    XFlush: lib.func('int XFlush(void *dpy)'),
  };
  // libXext: input shape, so clicks always go through the wallpaper to whatever is under it
  try {
    const ext = koffi.load('libXext.so.6');
    f.XShapeCombineRectangles = ext.func('void XShapeCombineRectangles(void *dpy, unsigned long w, int kind, int x, int y, void *rects, int n, int op, int ordering)');
  } catch {}
  const dpy = f.XOpenDisplay(null);
  if (!dpy) throw new Error('cannot open the X display');
  const atoms = {};
  const atom = name => atoms[name] || (atoms[name] = f.XInternAtom(dpy, name, 0));
  x = { f, dpy, root: f.XDefaultRootWindow(dpy), atom };
  return x;
}

function xid(win) {
  const b = win.getNativeWindowHandle();
  return b.length >= 8 ? Number(b.readBigUInt64LE(0)) : b.readUInt32LE(0);
}

// ask the window manager to change a mapped window (EWMH client message to the root window)
function send(a, w, type, data) {
  const d = data.concat([0, 0, 0, 0, 0]).slice(0, 5);
  a.f.XSendEvent(a.dpy, a.root, 0, (1 << 19) | (1 << 20) /* SubstructureNotify|Redirect */, {
    type: 33 /* ClientMessage */, serial: 0, send_event: 1, display: a.dpy, window: w,
    message_type: a.atom(type), format: 32, data: d, pad: new Array(12).fill(0),
  });
}

function makeDesktop(win) {
  try {
    const a = load(), w = xid(win), XA_ATOM = 4, XA_CARDINAL = 6, REPLACE = 0, ADD = 1;
    a.f.XChangeProperty(a.dpy, w, a.atom('_NET_WM_WINDOW_TYPE'), XA_ATOM, 32, REPLACE, [a.atom('_NET_WM_WINDOW_TYPE_DESKTOP')], 1);
    a.f.XSetWMHints(a.dpy, w, { flags: 1 /* InputHint */, input: 0, initial_state: 0, icon_pixmap: 0, icon_window: 0, icon_x: 0, icon_y: 0, icon_mask: 0, window_group: 0 });
    a.f.XChangeProperty(a.dpy, w, a.atom('_NET_WM_DESKTOP'), XA_CARDINAL, 32, REPLACE, [0xFFFFFFFF], 1);
    send(a, w, '_NET_WM_DESKTOP', [0xFFFFFFFF, 1]);
    send(a, w, '_NET_WM_STATE', [ADD, a.atom('_NET_WM_STATE_STICKY'), a.atom('_NET_WM_STATE_BELOW'), 1]);
    send(a, w, '_NET_WM_STATE', [ADD, a.atom('_NET_WM_STATE_SKIP_TASKBAR'), a.atom('_NET_WM_STATE_SKIP_PAGER'), 1]);
    // empty input region (ShapeInput = 2, ShapeSet = 0): the wallpaper can never catch a
    // click or block the desktop, the terminal or any app, even if a window manager
    // stacks it above them
    if (a.f.XShapeCombineRectangles) a.f.XShapeCombineRectangles(a.dpy, w, 2, 0, 0, null, 0, 0, 0);
    a.f.XLowerWindow(a.dpy, w);
    a.f.XFlush(a.dpy);
    return true;
  } catch (e) {
    console.error('Snowfall: could not set desktop hints', e);
    return false;
  }
}

// keep a small always-visible helper window (the toolbar) on every workspace and out of Alt+Tab
function makeSticky(win) {
  try {
    const a = load(), w = xid(win);
    send(a, w, '_NET_WM_DESKTOP', [0xFFFFFFFF, 1]);
    send(a, w, '_NET_WM_STATE', [1, a.atom('_NET_WM_STATE_STICKY'), a.atom('_NET_WM_STATE_SKIP_PAGER'), 1]);
    send(a, w, '_NET_WM_STATE', [1, a.atom('_NET_WM_STATE_SKIP_TASKBAR'), 0, 1]);
    a.f.XFlush(a.dpy);
    return true;
  } catch (e) {
    console.error('Snowfall: could not make the toolbar sticky', e);
    return false;
  }
}

module.exports = { makeDesktop, makeSticky };
