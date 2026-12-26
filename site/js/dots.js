// A square of random dots, the same ones every time. Much of what looks grown rather than built comes from them: gas, waves, and where the clouds are.
export const SIDE = 256;
export const DOTS = (() => {
  let seed = 7;
  return Uint8Array.from({ length: SIDE * SIDE }, () => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed >> 16;
  });
})();
