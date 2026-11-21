/* WAIMS dev live reload — auto-refresh dev pages when files change (localhost only).
   - CSS change      → stylesheets swap in place (no reload)
   - progress/state  → page calls window.onLiveState() if defined (live progress), else reloads
   - anything else   → full reload, keeping scroll position, open phases/tickets and current view
   Works with roadmap/server.mjs (/api/live, Server-Sent Events). Silently does nothing elsewhere. */
(function () {
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || !('EventSource' in window)) return;
  const KEY = 'waims-live-restore:' + location.pathname;
  const scroller = () => document.querySelector('.p-sheet') || document.scrollingElement;

  // restore after a live reload
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (saved) {
      sessionStorage.removeItem(KEY);
      window.__liveRestore = saved;
      const apply = () => {
        (saved.open || []).forEach(id => document.querySelector(`[data-id="${CSS.escape(id)}"]`)?.classList.add('open'));
        if (saved.view && window.__showView) window.__showView(saved.view);
        requestAnimationFrame(() => { const s = scroller(); if (s) s.scrollTop = saved.y || 0; });
      };
      addEventListener('load', () => setTimeout(apply, 60));
    }
  } catch (e) {}

  function snapshot() {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({
        y: scroller()?.scrollTop || 0,
        open: [...document.querySelectorAll('.open[data-id]')].map(e => e.dataset.id),
        view: window.__currentView || null
      }));
    } catch (e) {}
  }
  function swapCss() {
    document.querySelectorAll('link[rel="stylesheet"]').forEach(l => {
      if (!l.href.startsWith(location.origin)) return;
      const u = new URL(l.href); u.searchParams.set('v', Date.now());
      const n = l.cloneNode(); n.href = u.toString();
      n.onload = () => l.remove(); l.after(n);
    });
  }
  function badge(text) {
    let b = document.getElementById('live-badge');
    if (!b) {
      b = document.createElement('div'); b.id = 'live-badge';
      b.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:99;font:600 11px Inter,system-ui,sans-serif;padding:6px 10px;border-radius:99px;background:rgba(37,82,224,.94);color:#fff;box-shadow:0 6px 18px rgba(0,0,0,.2);opacity:0;transition:opacity .2s;pointer-events:none';
      document.body.appendChild(b);
    }
    b.textContent = text; b.style.opacity = '1'; clearTimeout(b._t); b._t = setTimeout(() => (b.style.opacity = '0'), 1400);
  }

  const es = new EventSource('/admin/dev/api/live');
  es.addEventListener('change', e => {
    let d = {}; try { d = JSON.parse(e.data); } catch (err) {}
    if (d.kind === 'css') { swapCss(); badge('Styles updated'); return; }
    if (d.kind === 'state' && typeof window.onLiveState === 'function') { window.onLiveState(d); badge('Progress updated'); return; }
    snapshot(); location.reload();
  });
})();
