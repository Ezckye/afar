// What to do when the graphics fail. They can do that for a moment: right after a computer has started, when a laptop changes from one
// graphics card to the other, or when a phone needs the memory for something else. Then the page starts over by itself, right where it was.
const NOTE = 'afar:again',
  PAUSE = 6e4; // if it fails again that soon, it is not for a moment

/** Load the page again, but not over and over. Returns whether it will. */
export function startOver(after = 1500) {
  try {
    if (Date.now() - sessionStorage.getItem(NOTE) < PAUSE) return false;
    sessionStorage.setItem(NOTE, Date.now());
  } catch {
    return false; // it couldn't tell how often it has tried
  }
  setTimeout(() => location.reload(), after);
  return true;
}
/** If the browser takes the graphics away from this picture, start over as soon as somebody looks at it. Otherwise, `giveUp`. */
export function guard(picture, giveUp) {
  picture.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    const look = () => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', look);
      if (!startOver(300)) giveUp();
    };
    document.addEventListener('visibilitychange', look);
    look();
  });
}
