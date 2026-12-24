// Opens the packed app and looks at it: node try.mjs <program> <folder for the pictures> [address]
// On a computer without a graphics card everything is drawn by the processor, so the numbers say little about real ones.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { _electron } from 'playwright-core';

const [program, folder = 'pictures', address] = process.argv.slice(2),
  data = join(tmpdir(), 'afar-try'),
  start = Date.now(),
  took = {},
  since = () => +((Date.now() - start) / 1000).toFixed(1),
  wait = seconds => new Promise(done => setTimeout(done, seconds * 1000));
mkdirSync(folder, { recursive: true });
rmSync(data, { recursive: true, force: true });

const app = await _electron.launch({
    executablePath: resolve(program),
    args: [`--user-data-dir=${data}`, ...(process.platform === 'linux' ? ['--no-sandbox'] : []), ...(process.env.FLAGS?.split(' ') ?? [])],
    env: { ...process.env, ...(address && { AFAR_AT: address }) },
    timeout: 60000,
  }),
  errors = [];
app.on('console', m => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
const page = await app.firstWindow();
took.window = since();
page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
page.on('console', m => m.type() === 'error' && errors.push(`page: ${m.text().slice(0, 300)}`));
const opened = await page.waitForFunction(() => window.afar && !document.body.classList.contains('opening'), null, { timeout: 90000, polling: 250 }).then(() => true, () => false);
took.open = since();
if (!opened) {
  // Say what was there instead, so that the reason can be found.
  const there = page.evaluate(() => {
    const files = performance.getEntriesByType('resource');
    return { address: location.href, title: document.title, classes: document.body.className, shown: document.visibilityState, files: files.length, last: files.slice(-5).map(f => [f.name, Math.round(f.responseEnd)]), says: document.body.innerText.trim().slice(0, 400) };
  });
  console.log('Afar did not open.', JSON.stringify(await Promise.race([there.catch(e => e.message), wait(10)]), null, 2), errors);
  const graphics = app.evaluate(async ({ app }) => ({ may: app.getGPUFeatureStatus(), has: await app.getGPUInfo('basic').catch(e => e.message) }));
  console.log('Graphics:', JSON.stringify(await Promise.race([graphics.catch(e => e.message), wait(10)])));
  console.log('Asked again:', await Promise.race([page.evaluate(() => !!document.createElement('canvas').getContext('webgl2')).catch(e => e.message), wait(10)]));
  await page.screenshot({ path: join(folder, 'not-open.png'), timeout: 10000 }).catch(() => {});
  process.exit(1);
}

/** The whole screen, as somebody in front of it would see it. */
async function screen(name) {
  const path = join(folder, `${name}.png`);
  try {
    if (process.platform === 'darwin') return void execFileSync('screencapture', ['-x', path]);
    const png = await app.evaluate(async ({ desktopCapturer, screen }) => {
      const { size, scaleFactor } = screen.getPrimaryDisplay(),
        [source] = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: size.width * scaleFactor, height: size.height * scaleFactor } });
      return source?.thumbnail.toPNG().toString('base64') ?? '';
    });
    if (png) writeFileSync(path, Buffer.from(png, 'base64'));
    else errors.push(`no picture of the screen for ${name}`);
  } catch (e) {
    errors.push(`${name}: ${e.message.slice(0, 200)}`);
  }
}
const windows = async name => {
  for (const [i, w] of app.windows().entries()) await w.screenshot({ path: join(folder, `${name}-${i + 1}.png`), timeout: 20000 }).catch(e => errors.push(`${name}-${i + 1}: ${e.message.slice(0, 200)}`));
};
/** Presses an entry of the menu, wherever it is. */
const press = label =>
  app.evaluate(({ Menu }, label) => {
    const all = menu => menu.items.flatMap(i => [i, ...(i.submenu ? all(i.submenu) : [])]),
      entry = all(Menu.getApplicationMenu()).find(i => i.label === label);
    if (!entry?.enabled) return false;
    entry.click();
    return true;
  }, label);

await wait(6);
const about = await page.evaluate(async () => {
  const gl = document.createElement('canvas').getContext('webgl2'),
    named = gl?.getExtension('WEBGL_debug_renderer_info'),
    { scene } = window.afar,
    { render } = scene;
  let pictures = 0;
  scene.render = (...now) => (pictures++, render(...now));
  await new Promise(done => setTimeout(done, 5000));
  scene.render = render;
  return { webgl2: !!gl, drawnBy: named && gl.getParameter(named.UNMASKED_RENDERER_WEBGL), size: [innerWidth, innerHeight, devicePixelRatio], picturesPerSecond: pictures / 5, resolution: scene.look, says: document.querySelector('#says').textContent.trim() };
});
await windows('window');
await screen('screen');
await page.evaluate(() => void (location.hash = '#world/saturn'));
await wait(6);
const hung = await press('Use this view as wallpaper');
await wait(hung ? 14 : 1);
if (hung) {
  await windows('wallpaper');
  await screen('screen-with-wallpaper');
}
const inside = await app.evaluate(({ app, BrowserWindow }) => ({
  versions: { afar: app.getVersion(), electron: process.versions.electron, chromium: process.versions.chrome, system: process.getSystemVersion(), arch: process.arch },
  windows: BrowserWindow.getAllWindows().map(w => ({ ...w.getBounds(), shown: w.isVisible(), title: w.getTitle() })),
  megabytes: Math.round(app.getAppMetrics().reduce((sum, p) => sum + p.memory.workingSetSize, 0) / 1024),
}));
const report = { took, about, wallpaper: hung, ...inside, errors };
writeFileSync(join(folder, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await Promise.race([app.close().catch(() => {}), wait(8)]);
process.exit(about.webgl2 ? 0 : 1);
