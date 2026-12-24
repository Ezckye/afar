// Packs the app: node build.mjs [linux|darwin|win32] [x64|arm64]   Without anything: for the computer it runs on.
// All three can be made on Linux. A Mac app then needs a signature of any kind, or Macs with Apple's own chips refuse to open it: see README.md.
import { packager } from '@electron/packager';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname,
  { version, devDependencies } = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8')),
  [platform = process.platform, arch = process.arch] = process.argv.slice(2),
  EXTENSION = { darwin: '.icns', win32: '.ico', linux: '' }[platform],
  WHY = 'To send your voice to the Moon and back. It never leaves your computer.',
  paths = await packager({
    dir: here,
    out: join(here, 'out'),
    overwrite: true,
    name: 'Afar',
    executableName: platform === 'linux' ? 'afar' : undefined,
    platform,
    arch,
    electronVersion: devDependencies.electron,
    appVersion: version,
    appBundleId: 'dev.ezcky.afar',
    appCategoryType: 'public.app-category.education',
    appCopyright: 'Ezcky. GPL-3.0-or-later',
    icon: EXTENSION && join(here, 'icons', `afar${EXTENSION}`),
    asar: true,
    darwinDarkModeSupport: true,
    usageDescription: { Microphone: WHY },
    ignore: [/^\/(out|pictures)($|\/)/, /^\/((build|try)\.mjs|make-icons\.py|README\.md|package-lock\.json)$/, /^\/icons\/afar\.(icns|ico)$/],
    win32metadata: { CompanyName: 'Ezcky', FileDescription: 'Afar', ProductName: 'Afar' },
  });
console.log(...paths);
