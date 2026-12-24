// Afar as an app: a window of its own, a wallpaper that is alive, and a view for when you are away.
// What is inside is always the live page, so the app never gets old: a new part of Afar is in it the moment it is published.
import { app, BrowserWindow, Menu, Tray, nativeImage, nativeTheme, powerMonitor, screen, session, shell } from 'electron';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const HOME = process.env.AFAR_AT ?? 'https://afar.ezcky.dev/', // somewhere else only while working on it
  { origin } = new URL(HOME),
  MAC = process.platform === 'darwin',
  /** Windows has no place for a window behind the icons that Electron could ask for. */
  BEHIND = process.platform !== 'win32',
  AWAY = [0, 5, 10, 20], // minutes without a touch until the view fills the screen; 0 is never
  here = import.meta.dirname,
  PICTURE = MAC ? undefined : join(here, 'icons', 'afar.png'), // a Mac takes it from the app itself
  /** Some window managers treat a window of exactly the size of the screen as one that wants to be alone, so Chromium takes a pixel off. */
  MORE = process.platform === 'linux' ? 1 : 0;

// --- What the app remembers ---------------------------------------------------------------------------------------------

const notes = () => join(app.getPath('userData'), 'afar.json');
const kept = { bounds: null, full: false, wallpaper: null, away: 0 };
function remember(what) {
  Object.assign(kept, what);
  try {
    mkdirSync(app.getPath('userData'), { recursive: true });
    writeFileSync(notes(), JSON.stringify(kept));
  } catch (e) {
    console.warn('afar: nothing was remembered:', e.message);
  }
}
function recall() {
  try {
    Object.assign(kept, JSON.parse(readFileSync(notes(), 'utf8')));
  } catch {} // the first start
}

// --- What the page may do -----------------------------------------------------------------------------------------------

/** The page gets nothing but what a browser gives it. */
const PAGE = { sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false };
const MAY = new Set(['fullscreen', 'screen-wake-lock', 'clipboard-sanitized-write', 'geolocation']);
const ours = address => URL.canParse(address) && new URL(address).origin === origin;

function guard() {
  const allowed = (permission, { mediaTypes, mediaType, requestingUrl, securityOrigin } = {}, from = requestingUrl ?? securityOrigin) =>
    ours(from ?? '') && (MAY.has(permission) || (permission === 'media' && (mediaTypes?.every(t => t === 'audio') ?? mediaType === 'audio'))); // the microphone, for calling the Moon
  session.defaultSession.setPermissionRequestHandler((_, permission, answer, details) => answer(allowed(permission, details)));
  session.defaultSession.setPermissionCheckHandler((_, permission, from, details) => allowed(permission, details, from));
  app.on('web-contents-created', (_, contents) => {
    const outside = address => {
      if (URL.canParse(address) && ['https:', 'mailto:'].includes(new URL(address).protocol)) shell.openExternal(address);
    };
    contents.setWindowOpenHandler(({ url }) => {
      outside(url);
      return { action: 'deny' };
    });
    contents.on('will-navigate', e => {
      if (ours(e.url)) return;
      e.preventDefault();
      outside(e.url);
    });
  });
}

// --- The window ---------------------------------------------------------------------------------------------------------

let main = null;

/** Where the window was, if that place is still on a screen. */
function lastPlace() {
  const { bounds } = kept;
  if (!bounds) return { width: 1280, height: 800 };
  const { x, y, width, height } = screen.getDisplayMatching(bounds).workArea,
    seen = bounds.x < x + width - 60 && bounds.x + bounds.width > x + 60 && bounds.y >= y - 10 && bounds.y < y + height - 60;
  return seen ? bounds : { width: Math.min(bounds.width, width), height: Math.min(bounds.height, height) };
}
function openWindow(hash = '') {
  if (main) {
    if (hash) main.webContents.executeJavaScript(`location.hash = ${JSON.stringify(hash)}`);
    if (main.isMinimized()) main.restore();
    main.show();
    main.focus();
    return;
  }
  main = new BrowserWindow({ ...lastPlace(), minWidth: 360, minHeight: 480, title: 'Afar', icon: PICTURE, backgroundColor: '#000000', autoHideMenuBar: true, show: false, webPreferences: PAGE });
  main.once('ready-to-show', () => main?.show());
  main.on('close', () => remember({ bounds: main.getNormalBounds() }));
  main.on('closed', () => {
    main = null;
    menus();
  });
  main.webContents.on('did-fail-load', (_, code, why, address, top) => {
    if (top && code !== -3) main?.loadFile(join(here, 'offline.html'), { query: { home: HOME, why } }); // -3: something else was opened meanwhile
  });
  main.loadURL(HOME + hash);
  menus();
}

// --- Behind the icons, and while you are away -------------------------------------------------------------------------------

/** Runs in the page: wait until Afar has opened, then show nothing but the picture. See site/js/app/frame.js. */
const bare = async how => {
  while (!window.afar?.hang || document.body.classList.contains('opening')) await new Promise(done => setTimeout(done, 200));
  await new Promise(done => setTimeout(done, 1500)); // the address turns the view first
  window.afar.hang(how);
};
/** Ask the page something. `null` if it can't answer yet. */
const ask = (window, what) => window?.webContents.executeJavaScript(`window.afar?.${what}?.() ?? null`).catch(() => null) ?? null;

/** Afar in a window without anything around it, on one screen, looking where `look` says. `rest`: ms between two pictures. */
function fill(display, look, { rest = 0, drift = false, ...options }) {
  const { x, y, width, height } = display.bounds,
    window = new BrowserWindow({
      ...{ x, y, width: width + MORE, height: height + MORE, frame: false, hasShadow: false, roundedCorners: false, resizable: false, movable: false, skipTaskbar: true },
      ...{ enableLargerThanScreen: true, backgroundColor: '#000000', show: false, title: 'Afar', webPreferences: PAGE },
      ...options,
    }),
    { webContents } = window,
    how = { view: look?.view, rest, drift };
  webContents.setAudioMuted(true);
  webContents.on('did-finish-load', () => webContents.insertCSS('body > :not(#view) { visibility: hidden !important; }')); // not even while it opens
  webContents.on('did-finish-load', () => webContents.executeJavaScript(`(${bare})(${JSON.stringify(how)})`).catch(e => console.warn('afar:', e.message)));
  window.once('ready-to-show', () => window.showInactive());
  window.loadURL(HOME + (look?.hash ?? '')).catch(() => window.destroy()); // without a connection, before there is a copy
  return window;
}

let behind = [];
function hang() {
  for (const w of behind) if (!w.isDestroyed()) w.destroy();
  behind = [];
  if (!kept.wallpaper || !BEHIND) return;
  behind = screen.getAllDisplays().map(display => {
    // On Linux a window that can't have the focus lies above all others, whatever its type.
    const window = fill(display, kept.wallpaper, { type: 'desktop', focusable: !MAC, rest: 1000 });
    window.setIgnoreMouseEvents(true);
    window.setVisibleOnAllWorkspaces(true);
    return window;
  });
}

let covers = [];
function cover() {
  if (covers.length) return;
  covers = screen.getAllDisplays().map(display => {
    const window = fill(display, kept.wallpaper, { alwaysOnTop: true, drift: true });
    window.setAlwaysOnTop(true, 'screen-saver');
    return window;
  });
}
function uncover() {
  for (const w of covers) if (!w.isDestroyed()) w.destroy();
  covers = [];
}
/** Every two seconds: has anyone touched anything? */
function watchAway() {
  const idle = powerMonitor.getSystemIdleTime();
  if (covers.length) {
    if (idle < 3) uncover();
  } else if (kept.away && idle >= kept.away * 60 && powerMonitor.getSystemIdleState(60) !== 'locked') cover();
}

// --- What comes next, for the menu bar --------------------------------------------------------------------------------------

const MIN = 6e4,
  SOON = 60 * MIN;
let next = null; // passes and launches of the next days, as the page last told them
/** "in 12 min", "at 6:14 PM", "Sat, 6:14 PM" */
function when(at, now = Date.now()) {
  if (at - now < SOON) return at > now ? `in ${Math.max(1, Math.round((at - now) / MIN))} min` : 'now';
  const time = new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return at - now < 20 * SOON ? `at ${time}` : `${new Date(at).toLocaleDateString([], { weekday: 'short' })}, ${time}`;
}
async function lookAhead() {
  next = (await ask([main, ...behind].find(w => w && !w.isDestroyed()), 'coming')) ?? next;
  menus();
}
/** The next bright satellite over the visitor and the next rocket, each with the page that tells more. */
function ahead(now = Date.now()) {
  const pass = next?.passes.find(p => p.to > now),
    launch = next?.launches.find(l => l.at > now - 5 * MIN);
  return [
    pass && { at: pass.from, short: pass.name, label: `${pass.name} over ${next.place ?? 'you'} ${when(pass.from, now)}`, hash: '#tonight' },
    launch && { at: launch.at, short: 'Launch', label: `${launch.name} takes off ${when(launch.at, now)}`, hash: launch.hash },
  ].filter(Boolean);
}

// --- The menus ------------------------------------------------------------------------------------------------------------

let tray = null;
const places = [
  ['Your sky tonight', '#tonight'],
  ['Next rocket launches', '#launches'],
  ['Space news', '#news'],
  ['Explore', '#explore'],
];
function menus() {
  const go = places.map(([label, hash]) => ({ label, click: () => openWindow(hash) })),
    wallpaper = BEHIND
      ? [
          {
            label: 'Use this view as wallpaper',
            enabled: !!main,
            click: async () => {
              const look = await ask(main, 'looking');
              if (!look) return;
              remember({ wallpaper: look });
              hang();
              menus();
            },
          },
          { label: 'Take the wallpaper down', enabled: !!kept.wallpaper, click: () => (remember({ wallpaper: null }), hang(), menus()) },
        ]
      : [{ label: 'Wallpaper: not on Windows yet', enabled: false }],
    away = {
      label: 'When you are away',
      submenu: AWAY.map(minutes => ({
        label: minutes ? `Fill the screen after ${minutes} minutes` : 'Do nothing',
        type: 'radio',
        checked: kept.away === minutes,
        click: () => remember({ away: minutes }),
      })),
    },
    extras = [...wallpaper, away];
  const coming = ahead(),
    soon = coming.filter(c => c.at - Date.now() < SOON).sort((a, b) => a.at - b.at)[0];
  tray?.setContextMenu(
    Menu.buildFromTemplate([
      ...coming.map(({ label, hash }) => ({ label, click: () => openWindow(hash) })),
      ...(coming.length ? [{ type: 'separator' }] : []),
      ...[{ label: 'Open Afar', click: () => openWindow() }, ...go, { type: 'separator' }, ...extras, { type: 'separator' }, { label: 'Quit Afar', role: 'quit' }],
    ]),
  );
  tray?.setToolTip(soon?.label ?? 'Afar');
  if (MAC) tray?.setTitle(soon ? `${soon.short} ${when(soon.at)}` : '');
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(MAC ? [{ role: 'appMenu' }] : []),
      { label: 'Go', submenu: [...go, { type: 'separator' }, ...(MAC ? [{ role: 'close' }] : [{ role: 'quit' }])] },
      { role: 'editMenu' },
      { label: 'View', submenu: [...extras, { type: 'separator' }, { role: 'reload' }, { role: 'togglefullscreen' }, { role: 'toggleDevTools' }] },
      { role: 'windowMenu' },
    ]),
  );
}

// --- Start ------------------------------------------------------------------------------------------------------------------

function start() {
  recall();
  nativeTheme.themeSource = 'dark'; // the page is black, so its frame and the menus are too
  guard();
  const icon = nativeImage.createFromPath(join(here, 'icons', MAC ? 'menuTemplate.png' : 'tray.png'));
  if (MAC) icon.setTemplateImage(true);
  try {
    tray = new Tray(icon);
    tray.setToolTip('Afar');
  } catch (e) {
    console.warn('afar: no place in the menu bar:', e.message);
  }
  openWindow();
  hang();
  menus();
  for (const change of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(change, () => hang());
  setInterval(watchAway, 2000);
  setInterval(lookAhead, MIN);
  setTimeout(lookAhead, 15000);
}

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => openWindow());
  app.on('activate', () => openWindow());
  app.on('window-all-closed', () => {}); // it stays in the menu bar, and so does the wallpaper
  app.whenReady().then(start); // no `await` out here: Electron only gets ready once this file has run to its end
} else app.quit();
