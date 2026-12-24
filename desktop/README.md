# Afar as an app

An experiment. Afar in a window of its own on Mac, Windows and Linux, with what a page in a browser can't do:

- **A living wallpaper.** Turn the view however you like and choose "Use this view as wallpaper". It stays behind your icons and goes on: the Earth turns, night falls, satellites pass. Not on Windows yet.
- **What comes next, in the menu bar.** The next Space Station over your city, and the next rocket.
- **A view for when you are away.** After five, ten or twenty minutes without a touch, Afar fills the screen and drifts by. Any key or movement brings you back.

What is inside is always the live page at [afar.ezcky.dev](https://afar.ezcky.dev). So the app never gets old, and a new part of Afar is in it the moment it is published. After the first start it also opens without a connection.

## Try it

    cd desktop
    npm install
    npm start

`node build.mjs darwin arm64` packs it for a Mac with one of Apple's own chips, `darwin x64` for one from Intel, `win32 x64` for Windows and `linux x64` for Linux. All of that works on any of the three systems. A Mac app made elsewhere then needs a signature, if only one that says nothing about who made it, or it won't open: `codesign --force --deep --sign - Afar.app` on a Mac, or [`rcodesign sign Afar.app`](https://github.com/indygreg/apple-platform-rs) anywhere.

`npm run try -- <the packed program> <folder>` opens it, takes pictures of the window, the wallpaper and the screen, and writes down what it found. [GitHub does that](../.github/workflows/desktop.yml) on all three systems.

## Opening it for the first time

Nobody has paid Apple or Microsoft to vouch for this app, so both warn you.

- **Mac:** open it, and click Done on the warning. Then go to System Settings, Privacy & Security, scroll down and press "Open Anyway". Here is [Apple's own page](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unidentified-developer-mh40616/mac) about that.
- **Windows:** press "More info", then "Run anyway".

## What it may do

The page inside gets nothing that a browser wouldn't give it: no files, no programs, no Node. It may use the microphone, which calling the Moon needs, and that asks you first on a Mac. Links to other places open in your own browser. What the app remembers, the size of its window and your wallpaper, is one small file on your computer.
