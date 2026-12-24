/** Remembered in this browser only. */
export const store = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem('afar:' + key));
    } catch {
      return null;
    }
  },
  /** Returns whether it worked. */
  set(key, value) {
    try {
      localStorage.setItem('afar:' + key, JSON.stringify(value));
      return true;
    } catch {
      return false; // A private window. Mostly, nothing is lost but the convenience.
    }
  },
};
