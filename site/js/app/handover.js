/** Give a file to whoever has asked for it. On a phone, the way to the photo album or to the calendar leads through the share sheet. Returns whether it lies with the downloads now, so that there is something to say. */
export async function handOver(file) {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    const shared = await navigator.share({ files: [file] }).then(
      () => true,
      e => e.name === 'AbortError',
    );
    if (shared) return false;
  }
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 6e4);
  return true;
}
