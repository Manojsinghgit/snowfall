# Snowfall ❄

A live winter wallpaper for **macOS, Windows and Linux**: a snowy mountain village at night with northern lights, shooting stars, chimney smoke and snow that piles up on the ground. Move your mouse to make the wind blow, and play with it: throw snowballs, build snowmen, launch fireworks and switch the house lights on and off.

![Snowfall wallpaper](docs/screenshot.png)

## Download

| System | Download |
|---|---|
| macOS (Apple Silicon: M1, M2, M3, M4…) | [Snowfall-mac-arm64.dmg](https://github.com/Manojsinghgit/snowfall/releases/latest/download/Snowfall-mac-arm64.dmg) |
| macOS (Intel) | [Snowfall-mac-x64.dmg](https://github.com/Manojsinghgit/snowfall/releases/latest/download/Snowfall-mac-x64.dmg) |
| Windows 10 / 11 (installer) | [Snowfall-windows-setup.exe](https://github.com/Manojsinghgit/snowfall/releases/latest/download/Snowfall-windows-setup.exe) |
| Windows 10 / 11 (portable, no install) | [Snowfall-windows-portable.exe](https://github.com/Manojsinghgit/snowfall/releases/latest/download/Snowfall-windows-portable.exe) |
| Linux (any distro) | [Snowfall-linux-x86_64.AppImage](https://github.com/Manojsinghgit/snowfall/releases/latest/download/Snowfall-linux-x86_64.AppImage) |
| Linux (Debian / Ubuntu) | [Snowfall-linux-amd64.deb](https://github.com/Manojsinghgit/snowfall/releases/latest/download/Snowfall-linux-amd64.deb) |

All versions are on the [Releases page](https://github.com/Manojsinghgit/snowfall/releases).

**Which file do I need?**

- **Mac:** click the Apple menu  → **About This Mac**. If "Chip" says **Apple M1, M2, M3, M4…**, download **arm64**. If it says **Intel**, download **x64**.
- **Windows:** use the **installer** if you are not sure. The **portable** file runs without installing, for example from a USB stick.
- **Linux:** the **AppImage** works on almost every distribution. On Ubuntu, Debian, Linux Mint, Pop!_OS or elementary OS you can also use the **.deb**.

## Install and run

Snowfall is free and not signed with a paid Apple or Microsoft developer certificate, so your computer shows a warning the first time you open it. The steps below show how to get past it once. After that it opens normally.

### macOS

1. Download the `.dmg` for your Mac (see "Which file do I need?" above).
2. Double-click the downloaded file. A window opens with the Snowfall icon and an Applications folder.
3. Drag **Snowfall** onto the **Applications** folder.
4. Open **Finder → Applications**. **Right-click** (or Control-click) **Snowfall** and choose **Open**.
5. macOS asks whether you are sure. Click **Open**.
   - On newer macOS versions you may not see an Open button. Then go to **System Settings → Privacy & Security**, scroll down, and click **Open Anyway** next to the Snowfall message. Enter your password and click **Open**.
   - If macOS says **"Snowfall is damaged and can't be opened"**, open **Terminal** (press ⌘ Space and type Terminal), paste this line and press Return, then open Snowfall again:
     ```
     xattr -cr /Applications/Snowfall.app
     ```
6. The snowy wallpaper appears behind your desktop icons, and a **snowflake icon** appears in the menu bar at the top right. The Settings window opens the first time.
7. You can now eject the Snowfall disk in Finder and delete the `.dmg` file.

**Start automatically:** Settings → General → turn on **Start Snowfall when I log in**.

### Windows 10 and 11

**Installer (recommended)**

1. Download `Snowfall-windows-setup.exe`.
2. Double-click it.
3. If a blue **"Windows protected your PC"** box appears, click **More info**, then **Run anyway**.
4. Snowfall installs in a few seconds and starts by itself. You do not need administrator rights.
5. The wallpaper appears behind your desktop icons, and a **snowflake icon** appears in the system tray at the bottom right. If you do not see it, click the small **^** arrow next to the clock.
6. Next time, open Snowfall from the **Start menu** or the desktop shortcut.

**Portable (no install)**

1. Download `Snowfall-windows-portable.exe` and put it wherever you like, for example in Documents or on a USB stick.
2. Double-click it. If SmartScreen appears, click **More info → Run anyway**.

**Start automatically:** Settings → General → turn on **Start Snowfall when I log in**.

### Linux

**AppImage (any distribution)**

1. Download `Snowfall-linux-x86_64.AppImage`.
2. Make it executable, using one of these:
   - In your file manager: right-click the file → **Properties** → **Permissions** → tick **Allow executing file as program**.
   - Or in a terminal:
     ```
     chmod +x ~/Downloads/Snowfall-linux-x86_64.AppImage
     ```
3. Double-click the file, or run it from the terminal:
   ```
   ~/Downloads/Snowfall-linux-x86_64.AppImage
   ```
4. If it does not start and mentions **FUSE** or **libfuse.so.2**, install FUSE 2 once, then try again:
   - Ubuntu 24.04 and later: `sudo apt install libfuse2t64`
   - Ubuntu 22.04, Debian, Mint: `sudo apt install libfuse2`
   - Fedora: `sudo dnf install fuse fuse-libs`
   - Arch / Manjaro: `sudo pacman -S fuse2`

**.deb (Ubuntu, Debian, Mint, Pop!_OS)**

1. Download `Snowfall-linux-amd64.deb`.
2. Install it, either by double-clicking it (opens the Software app) or in a terminal:
   ```
   sudo apt install ~/Downloads/Snowfall-linux-amd64.deb
   ```
3. Open **Snowfall** from your applications menu.

The **snowflake icon** appears in the top bar or system tray. On GNOME, tray icons need the "AppIndicator and KStatusNotifierItem Support" extension, which Ubuntu includes by default.

**Start automatically:** Settings → General → turn on **Start Snowfall when I log in**.

**Wayland:** some desktops do not let apps place a window behind the desktop icons on Wayland. If Snowfall shows up as a normal window, log out, pick the **"Ubuntu on Xorg"** / **"Plasma (X11)"** session on the login screen (gear icon), and log in again.

## Uninstall

- **macOS:** quit Snowfall from the snowflake menu (**Quit Snowfall**), then drag **Snowfall** from Applications to the Trash. To remove its settings too, delete `~/Library/Application Support/Snowfall`.
- **Windows:** quit Snowfall from the tray icon, then go to **Settings → Apps → Installed apps**, find **Snowfall**, and click **Uninstall**. For the portable version, just delete the file. Settings are stored in `%APPDATA%\Snowfall`.
- **Linux:** quit Snowfall from the tray icon. Delete the AppImage file, or run `sudo apt remove snowfall` for the .deb. Settings are stored in `~/.config/Snowfall`, and the start-at-login entry in `~/.config/autostart/snowfall.desktop`.

Before uninstalling, turn off **Settings → General → Desktop and lock screen** if you want your old wallpaper back; otherwise the snowy picture stays as your wallpaper.

## Troubleshooting

| Problem | Fix |
|---|---|
| I can't see the wallpaper | Minimise your windows or show the desktop (macOS: ⌘ F3 or swipe with four fingers; Windows: Win + D). Snowfall draws behind everything else. |
| My desktop icons are gone | Snowfall never hides icons. Check that desktop icons are turned on in your system (Windows: right-click the desktop → View → Show desktop icons). |
| The snowflake icon is missing | macOS: the menu bar may be full; quit another menu-bar app or hold ⌘ and drag icons to make room. Windows: click the **^** arrow next to the clock. |
| It uses too much battery | Settings → Wallpaper → Graphics: **Balanced** and Frame rate: **30 FPS**. Or Settings → General → **Pause on battery power**. |
| Clicks don't throw snowballs | Click an activity on the toolbar first (or press ⌥ ⌘ P / Ctrl + Alt + P). That starts play mode; then click anywhere. |
| Linux: terminal shows `XGetWindowAttributes failed for window 1` and the wallpaper does not change | Fixed in version 1.0.5: install the latest .deb or AppImage. If `apt` says `snowfall is already the newest version (1.0.2)`, the file in Downloads is the old one: delete it and download again. |
| Linux: "Snowfall has closed unexpectedly" or `GPU process exited unexpectedly` | Update to the latest version, which draws without the GPU on Linux. On an older version, start it with `snowfall --disable-gpu` (or `./Snowfall-linux-x86_64.AppImage --disable-gpu`). |
| The toolbar is lost off-screen | Snowflake menu → **Reset toolbar position**. |
| I want to close it | Snowflake menu → **Quit Snowfall**. |

## How to use

- The wallpaper runs behind your desktop icons on every screen. Your files stay where they are.
- **Snowflake icon** in the menu bar (macOS) or system tray (Windows, Linux): play mode, activity, toolbar, pause, settings and quit.
- **Activity toolbar:** click Snowball, Snowman, Fireworks or Lights to start play mode, then click anywhere on the screen.
  - Drag the toolbar anywhere.
  - Drag its bottom-right corner to resize it. A tall toolbar is vertical, a wide one is horizontal.
  - Right-click it to reset or hide it.
- **Wallpaper and lock screen:** Snowfall also sets a still picture of the scene as your system wallpaper, so the lock screen shows the snowy village too (no app can animate the lock screen). Turn it off in **Settings → General → Desktop and lock screen** to get your old wallpaper back. On Windows the lock screen keeps the snow picture until you choose another one in Windows Settings.
- **Play mode** ends when you press any key, right-click, click **Done**, switch to another app, or after 15 seconds without a click (2 minutes at most).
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
