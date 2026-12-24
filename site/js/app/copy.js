// Has the browser keep a copy of the site, so that the next visit opens at once, and most of it even without a connection. The work is done in sw.js.
const release = import.meta.url.match(/\/js-([0-9a-f]{10})\//)?.[1];

/** Call it when the page has loaded and has nothing better to do. */
export async function keepCopy() {
  const { serviceWorker } = navigator;
  if (!release || !serviceWorker) return; // on the computer of someone who works on it, a copy would only be in the way
  try {
    await serviceWorker.register('sw.js');
    const { active } = await serviceWorker.ready,
      ours = new URL('./', location.href).href,
      files = performance.getEntriesByType('resource').map(({ name }) => name);
    active.postMessage({ release, files: [ours, ...new Set(files.filter(f => f.startsWith(ours)))] });
  } catch (e) {
    console.warn('afar: no copy for the next visit:', e.message);
  }
}
