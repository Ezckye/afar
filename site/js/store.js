/** Remembered in this browser only. */
export const store = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem('afar:' + key));
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem('afar:' + key, JSON.stringify(value));
    } catch {
      // A private window. Nothing is lost but the convenience.
    }
  },
};
