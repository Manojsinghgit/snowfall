# Snowfall ❄

A live winter wallpaper for **macOS, Windows and Linux**: a snowy mountain village at night with northern lights, shooting stars, chimney smoke and snow that piles up on the ground. Move your mouse to make the wind blow, and play with it: throw snowballs, build snowmen, launch fireworks and switch the house lights on and off.

![Snowfall wallpaper](docs/screenshot.png)

## Download

| System | Download |
|---|---|
| macOS (Apple Silicon: M1, M2, M3, M4…) | [Snowfall-mac-arm64.dmg](https://github.com/OWNER/REPO/releases/latest/download/Snowfall-mac-arm64.dmg) |
| macOS (Intel) | [Snowfall-mac-x64.dmg](https://github.com/OWNER/REPO/releases/latest/download/Snowfall-mac-x64.dmg) |
| Windows 10 / 11 (installer) | [Snowfall-windows-setup.exe](https://github.com/OWNER/REPO/releases/latest/download/Snowfall-windows-setup.exe) |
| Windows 10 / 11 (portable, no install) | [Snowfall-windows-portable.exe](https://github.com/OWNER/REPO/releases/latest/download/Snowfall-windows-portable.exe) |
| Linux (any distro) | [Snowfall-linux-x86_64.AppImage](https://github.com/OWNER/REPO/releases/latest/download/Snowfall-linux-x86_64.AppImage) |
| Linux (Debian / Ubuntu) | [Snowfall-linux-amd64.deb](https://github.com/OWNER/REPO/releases/latest/download/Snowfall-linux-amd64.deb) |

All versions are on the [Releases page](https://github.com/OWNER/REPO/releases).

### First launch

The app is not signed with a paid Apple or Microsoft certificate, so your system will warn you the first time.

- **macOS:** open the `.dmg` and drag **Snowfall** into **Applications**. The first time, right-click Snowfall in Applications and choose **Open**, then **Open** again. If macOS says the app "is damaged", run this once in Terminal:
  `xattr -cr /Applications/Snowfall.app`
- **Windows:** if SmartScreen appears, click **More info** and then **Run anyway**.
- **Linux (AppImage):** make it executable with `chmod +x Snowfall-linux-x86_64.AppImage`, then double-click it or run it.
- **Linux (.deb):** `sudo apt install ./Snowfall-linux-amd64.deb`

## How to use

- The wallpaper runs behind your desktop icons on every screen. Your files stay where they are.
- **Snowflake icon** in the menu bar (macOS) or system tray (Windows, Linux): play mode, activity, toolbar, pause, settings and quit.
- **Activity toolbar:** click Snowball, Snowman, Fireworks or Lights to start play mode, then click anywhere on the screen.
  - Drag the toolbar anywhere.
  - Drag its bottom-right corner to resize it. A tall toolbar is vertical, a wide one is horizontal.
  - Right-click it to reset or hide it.
- **Play mode** ends when you press **Esc**, click **Done**, or after 25 seconds without a click.
- **Shortcuts**

  | Action | macOS | Windows / Linux |
  |---|---|---|
  | Start or stop play mode | ⌥ ⌘ P | Ctrl + Alt + P |
  | Next activity | ⌥ ⌘ S | Ctrl + Alt + S |

### Settings

| Tab | What you can change |
|---|---|
| Wallpaper | Amount of snow, northern lights, shooting stars, clock (show, 24-hour, greeting, position), graphics quality, 30 or 60 FPS |
| Activities | Play mode, what a click does, toolbar, mouse wind, automatic fireworks, clear snowmen |
| General | Start at login, all screens or main screen only, pause on battery |
| About | Version, quit |

Snowfall pauses itself while the computer is asleep or locked. At 30 FPS (the default) it uses little CPU.

## Platform notes

- **macOS 12 or later.** The wallpaper sits at the desktop level, behind the icons.
- **Windows 10 and 11.** The wallpaper is placed in the desktop layer behind the icons, the same way other live-wallpaper apps do it.
- **Linux.** Works best on X11 desktops such as GNOME on Xorg, KDE Plasma (X11), XFCE, Cinnamon and MATE. On Wayland some desktops do not allow apps to place windows behind the icons, so the wallpaper may show as a normal window there. In that case, log in with an "Xorg" or "X11" session.

## Build it yourself

The same code builds for every system. You need [Node.js](https://nodejs.org) 20 or later.

```bash
npm install
npm start              # run it
npm run dist:mac       # build a .dmg      (on a Mac)
npm run dist:win       # build the .exe    (on Windows)
npm run dist:linux     # build AppImage and .deb (on Linux)
```

Installers appear in the `dist` folder.

### Publish a new version

The GitHub Actions workflow in `.github/workflows/release.yml` builds all three systems and attaches the files to a GitHub Release:

```bash
# change "version" in package.json first, then:
git tag v1.0.1
git push origin v1.0.1
```

The download links above always point to the latest release.

## Project layout

```
src/
  main.js            app: wallpaper windows, tray, toolbar, play mode, settings
  preload.js         safe bridge between pages and the app
  win-wallpaper.js   Windows: puts the wallpaper behind the desktop icons
  wallpaper/         the animated scene (also runs on its own in a browser)
  toolbar.html       draggable, resizable activity toolbar
  overlay.html       play mode layer
  settings.html      settings window
build/icon.png       app icon (installers' icons are made from it)
```

## License

MIT
