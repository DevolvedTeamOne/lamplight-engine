// Runs before the game in dist/bench.html: the scenes get a store of their own, so they never touch a real save, and the timer of the graphics card, which only one can use at a time.
window.manual = true;
(() => {
  const S = Storage.prototype, own = 'bench.'; for (const f of ['getItem', 'setItem', 'removeItem']) { const o = S[f]; S[f] = function (k, ...a) { return o.call(this, own + k, ...a); }; }
  if (window.indexedDB) { const o = IDBFactory.prototype.open; IDBFactory.prototype.open = function (n, ...a) { return o.call(this, own + n, ...a); }; }
  const G = WebGL2RenderingContext.prototype, get = G.getExtension; G.getExtension = function (n) { const x = get.call(this, n); if (n === 'EXT_disjoint_timer_query_webgl2') { window.cardTimer = x; return window.shareTimer ? x : null; } return x; };
})();
