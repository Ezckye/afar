// Webb and Hubble pictures live on ESA's servers. These are their addresses.
const site = p => `esa${p.tel === 'w' ? 'webb' : 'hubble'}.org`;
export const photoUrl = (p, size) =>
  `https://cdn.${site(p)}/archives/images/${size}/${encodeURIComponent(p.id)}.jpg`;
export const photoPage = p => `https://${site(p)}/images/${encodeURIComponent(p.id)}/`;
/** Several crops of one picture are often published together (potm2611a, potm2611b). They share this. */
export const family = p => p.tel + p.id.replace(/(\d)[a-z]$/, '$1');
