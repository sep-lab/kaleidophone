// The shader template is a pure function of time, like the template: the default driver's linear 100 Hz
// sampling is exact. The pack goes to __init once, for its events (the kicks and snares the street
// keeps time with: EV); a variant (--variant ending=lightsout) reaches the page as p.variant.
export default {
  keys: ['bass', 'lowmid', 'mid', 'high', 'air', 'rms', 'flux', 'bflux', 'hflux', 'cent'],
  query({ w, h }) { return { render: 1, w, h }; },
  coverQuery({ size }) { return { cover: 1, size }; },
  async init(page, pack) { await page.evaluate(p => window.__init(p), pack); },
  async cover(page, name) { await page.evaluate(v => window.__cover(v), name); },
};
