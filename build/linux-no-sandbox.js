// electron-builder afterPack hook, Linux only.
// Ubuntu 23.10+ blocks the Chromium sandbox for apps outside the Snap/apt sandbox profiles
// (AppArmor restricts unprivileged user namespaces), and an AppImage cannot carry the
// setuid chrome-sandbox helper either. Electron then exits right after it starts:
// the app "opens and closes". The fix every Electron app ships for this is to start with
// --no-sandbox, so the real binary is renamed and a small launcher passes the flag.
const fs = require('fs');
const path = require('path');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'linux') return;
  const exe = context.packager.executableName;
  const dir = context.appOutDir;
  const bin = path.join(dir, exe);
  const real = path.join(dir, `${exe}-bin`);
  if (fs.existsSync(real)) return;
  fs.renameSync(bin, real);
  fs.writeFileSync(bin, `#!/bin/bash
HERE="$(dirname "$(readlink -f "$0")")"
exec "$HERE/${exe}-bin" --no-sandbox "$@"
`);
  fs.chmodSync(bin, 0o755);
};
