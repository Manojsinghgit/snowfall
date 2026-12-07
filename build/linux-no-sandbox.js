// electron-builder afterPack hook, Linux only.
// Ubuntu 23.10+ blocks the Chromium sandbox for apps outside the Snap/apt sandbox profiles
// (AppArmor restricts unprivileged user namespaces), and an AppImage cannot carry the
// setuid chrome-sandbox helper either. Electron then exits right after it starts:
// the app "opens and closes". The fix every Electron app ships for this is to start with
// --no-sandbox, so the real binary is renamed and a small launcher passes the flag.
// --ozone-platform=x11 must be on the real command line (see src/main.js): it makes the
// wallpaper a desktop-type X11 window that sits behind the icons, also on a Wayland session.
// Started from a terminal, Snowfall goes to the background so the terminal is free again.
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
ARGS=(--no-sandbox --ozone-platform=x11)
if [ -t 1 ] && [ -z "$SNOWFALL_FOREGROUND" ]; then
  setsid "$HERE/${exe}-bin" "\${ARGS[@]}" "$@" >/dev/null 2>&1 < /dev/null &
  echo "Snowfall is running. Use the snowflake icon in the top bar for settings and quit."
  exit 0
fi
exec "$HERE/${exe}-bin" "\${ARGS[@]}" "$@"
`);
  fs.chmodSync(bin, 0o755);
};
