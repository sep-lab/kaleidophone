// AUTUMN LEAF: pure function of time; the whole pack goes to __init (events + the vox / inst arrays).
export default {
  keys: ['bass', 'lowmid', 'mid', 'high', 'air', 'rms', 'flux', 'bflux', 'hflux', 'cent', 'voc'],
  query({ w, h }) { return { render: 1, w, h }; },
  coverQuery({ size }) { return { cover: 1, size }; },
  async init(page, pack) { await page.evaluate(p => window.__init(p), pack); },
  async cover(page, name) { await page.evaluate(v => window.__cover(v), name); },
};
