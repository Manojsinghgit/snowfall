// Make a still picture of the scene the system's own desktop wallpaper and lock-screen picture.
// No app can draw live on the lock screen (the system does not allow it), so the live
// wallpaper shows the animation and this picture sits underneath: it is what the lock screen
// shows, and what is seen if the live window is ever not running.
//   macOS: desktop picture of every screen (the lock screen shows the desktop picture).
//   Windows: desktop wallpaper, and the lock-screen picture.
//   Linux: GNOME / Ubuntu / Budgie / Pantheon, Cinnamon, MATE, KDE Plasma, XFCE.
const { execFile } = require('child_process');
const fs = require('fs');

const run = (cmd, args, opts = {}) => new Promise(resolve => {
  execFile(cmd, args, { timeout: 20000, windowsHide: true, ...opts }, (err, stdout) => resolve(err ? null : String(stdout).trim()));
});
const unquote = s => (s || '').replace(/^'(.*)'$/, '$1');
const fileUri = p => 'file://' + encodeURI(p);

/* ---------------- macOS ---------------- */
const MAC_GET = `ObjC.import('AppKit');
const s = $.NSScreen.screens; const out = [];
for (let i = 0; i < s.count; i++) { const u = $.NSWorkspace.sharedWorkspace.desktopImageURLForScreen(s.objectAtIndex(i)); out.push(u.isNil() ? '' : u.path.js); }
JSON.stringify(out);`;
const macSet = file => `ObjC.import('AppKit');
const url = $.NSURL.fileURLWithPath(${JSON.stringify(file)}); const s = $.NSScreen.screens;
for (let i = 0; i < s.count; i++) $.NSWorkspace.sharedWorkspace.setDesktopImageURLForScreenOptionsError(url, s.objectAtIndex(i), $({}), null);
'ok';`;

/* ---------------- Windows ---------------- */
let spi = null;
function winSetDesktop(file) {
  if (!spi) {
    const koffi = require('koffi');
    spi = koffi.load('user32.dll').func('bool __stdcall SystemParametersInfoW(uint32_t action, uint32_t param, str16 pv, uint32_t winini)');
  }
  return spi(0x0014 /* SPI_SETDESKWALLPAPER */, 0, file, 0x01 | 0x02 /* update ini + broadcast */);
}
function winSetLock(file) {
  const ps = `$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$m = [System.WindowsRuntimeSystemExtensions].GetMethods()
$asOp = ($m | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
$asAct = ($m | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' })[0]
[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime] | Out-Null
[Windows.System.UserProfile.LockScreen,Windows.System.UserProfile,ContentType=WindowsRuntime] | Out-Null
$f = $asOp.MakeGenericMethod([Windows.Storage.StorageFile]).Invoke($null, @([Windows.Storage.StorageFile]::GetFileFromPathAsync('${file.replace(/'/g, "''")}'))).Result
$asAct.Invoke($null, @([Windows.System.UserProfile.LockScreen]::SetImageFileAsync($f))).Wait()
'ok'`;
  return run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')]);
}

/* ---------------- Linux ---------------- */
function linuxDesktop() {
  const d = (process.env.XDG_CURRENT_DESKTOP || process.env.DESKTOP_SESSION || '').toLowerCase();
  if (d.includes('cinnamon')) return 'cinnamon';
  if (d.includes('mate')) return 'mate';
  if (d.includes('kde') || d.includes('plasma')) return 'kde';
  if (d.includes('xfce')) return 'xfce';
  return 'gnome'; // GNOME, Ubuntu, Unity, Budgie, Pantheon and most others use these keys
}
async function xfceKeys() {
  const out = await run('xfconf-query', ['-c', 'xfce4-desktop', '-l']);
  return (out || '').split('\n').filter(k => /last-image$/.test(k));
}

/* ---------------- public ---------------- */
// What the wallpaper is now, so it can be put back when the user turns this off.
async function current() {
  try {
    if (process.platform === 'darwin') { const o = await run('osascript', ['-l', 'JavaScript', '-e', MAC_GET]); return o ? { mac: JSON.parse(o) } : null; }
    if (process.platform === 'win32') {
      const o = await run('reg', ['query', 'HKCU\\Control Panel\\Desktop', '/v', 'WallPaper']);
      const m = o && o.match(/WallPaper\s+REG_SZ\s+(.*)/i);
      return { win: m ? m[1].trim() : '' };
    }
    const de = linuxDesktop();
    if (de === 'gnome') return { gnome: unquote(await run('gsettings', ['get', 'org.gnome.desktop.background', 'picture-uri'])), gnomeDark: unquote(await run('gsettings', ['get', 'org.gnome.desktop.background', 'picture-uri-dark'])) };
    if (de === 'cinnamon') return { cinnamon: unquote(await run('gsettings', ['get', 'org.cinnamon.desktop.background', 'picture-uri'])) };
    if (de === 'mate') return { mate: unquote(await run('gsettings', ['get', 'org.mate.background', 'picture-filename'])) };
    if (de === 'xfce') { const keys = await xfceKeys(); const v = {}; for (const k of keys) v[k] = await run('xfconf-query', ['-c', 'xfce4-desktop', '-p', k]); return { xfce: v }; }
    return { kde: null }; // Plasma has no simple way to read it back
  } catch { return null; }
}

// Set a picture as desktop and lock-screen wallpaper. Returns true if the desktop was set.
async function set(file) {
  try {
    if (process.platform === 'darwin') return (await run('osascript', ['-l', 'JavaScript', '-e', macSet(file)])) === 'ok';
    if (process.platform === 'win32') { const ok = winSetDesktop(file); await winSetLock(file); return !!ok; }
    const de = linuxDesktop(), uri = fileUri(file);
    if (de === 'gnome') {
      const ok = await run('gsettings', ['set', 'org.gnome.desktop.background', 'picture-uri', uri]);
      await run('gsettings', ['set', 'org.gnome.desktop.background', 'picture-uri-dark', uri]);
      await run('gsettings', ['set', 'org.gnome.desktop.background', 'picture-options', 'zoom']);
      await run('gsettings', ['set', 'org.gnome.desktop.screensaver', 'picture-uri', uri]); // older GNOME lock screens
      return ok !== null;
    }
    if (de === 'cinnamon') return (await run('gsettings', ['set', 'org.cinnamon.desktop.background', 'picture-uri', uri])) !== null;
    if (de === 'mate') return (await run('gsettings', ['set', 'org.mate.background', 'picture-filename', file])) !== null;
    if (de === 'kde') return (await run('plasma-apply-wallpaperimage', [file])) !== null;
    if (de === 'xfce') { const keys = await xfceKeys(); for (const k of keys) await run('xfconf-query', ['-c', 'xfce4-desktop', '-p', k, '-s', file]); return keys.length > 0; }
    return false;
  } catch (e) { console.error('Snowfall: could not set the system wallpaper', e); return false; }
}

// Put back what current() saw. The Windows lock screen keeps the snow picture: Windows does
// not let apps read the old one back, so the user picks it again in Settings if they want.
async function restore(old) {
  if (!old) return;
  try {
    if (old.mac) {
      const p = old.mac.find(x => x && fs.existsSync(x));
      if (p) await run('osascript', ['-l', 'JavaScript', '-e', macSet(p)]);
    } else if ('win' in old) winSetDesktop(old.win || '');
    else if ('gnome' in old) {
      if (old.gnome) await run('gsettings', ['set', 'org.gnome.desktop.background', 'picture-uri', old.gnome]);
      if (old.gnomeDark) await run('gsettings', ['set', 'org.gnome.desktop.background', 'picture-uri-dark', old.gnomeDark]);
      await run('gsettings', ['reset', 'org.gnome.desktop.screensaver', 'picture-uri']);
    } else if (old.cinnamon) await run('gsettings', ['set', 'org.cinnamon.desktop.background', 'picture-uri', old.cinnamon]);
    else if (old.mate) await run('gsettings', ['set', 'org.mate.background', 'picture-filename', old.mate]);
    else if (old.xfce) for (const [k, v] of Object.entries(old.xfce)) if (v) await run('xfconf-query', ['-c', 'xfce4-desktop', '-p', k, '-s', v]);
  } catch (e) { console.error('Snowfall: could not restore the wallpaper', e); }
}

// Snowfall's pictures are named snowfall-still-<time>.jpg
const PREFIX = 'snowfall-still-';
const isOurs = old => JSON.stringify(old || '').includes(PREFIX);

module.exports = { current, set, restore, isOurs, PREFIX };
