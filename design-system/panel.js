/* WAIMS Panel UI behaviours — custom glass dropdown (DESIGN.md §15.4).
   Enhances every <select class="p-select">: the native select stays in the DOM (value, form submit and
   'input'/'change' listeners keep working); a styled trigger + glass listbox replace its look.
   Keyboard: Enter/Space/ArrowDown open · ↑/↓ move · Enter select · Esc close · type-ahead · Tab leaves. */
(function () {
  const css = `
  .p-dd{position:relative;display:inline-block;min-width:150px}
  .p-dd select{position:absolute;inset:0;opacity:0;pointer-events:none;width:100%;height:100%}
  /* trigger: Shopify-style select */
  .p-dd-btn{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;height:32px;padding:0 8px 0 12px;border-radius:8px;border:.66px solid #8A8A8A;background:#FDFDFD;color:#303030;font:450 13px var(--font-ui);cursor:pointer;text-align:left;transition:background-color .1s,border-color .1s}
  .p-dd-btn:hover{background:#FAFAFA;border-color:#616161}
  .p-dd-btn:focus-visible{outline:2px solid var(--p-focus,#2552E0);outline-offset:1px}
  .p-dd.open .p-dd-btn{border-color:#616161;background:#FAFAFA}
  .p-dd-btn .v{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .p-dd-btn .wi{color:#616161;flex:none}
  [data-theme="dark"] .p-dd-btn{background:#1B1B1C;border-color:#4A4A4D;color:#EDEDED}
  [data-theme="dark"] .p-dd-btn:hover,[data-theme="dark"] .p-dd.open .p-dd-btn{background:#1F1F21;border-color:#6B6B6E}
  [data-theme="dark"] .p-dd-btn .wi{color:#A3A3A3}
  /* menu: Shopify-style popover */
  .p-dd-menu{position:absolute;left:0;top:calc(100% + 4px);z-index:60;min-width:100%;max-width:min(420px,90vw);max-height:300px;overflow:auto;padding:6px;border-radius:12px;background:#FFFFFF;box-shadow:0 4px 6px -2px rgba(26,26,26,.20),0 0 0 1px rgba(0,0,0,.08),0 12px 24px -8px rgba(26,26,26,.18);opacity:0;transform:translateY(-2px);pointer-events:none;transition:opacity .1s ease,transform .1s ease}
  [data-theme="dark"] .p-dd-menu{background:#1F1F21;box-shadow:0 0 0 1px rgba(255,255,255,.08),0 16px 32px -8px rgba(0,0,0,.7)}
  .p-dd.open .p-dd-menu{opacity:1;transform:none;pointer-events:auto}
  .p-dd-opt{display:flex;align-items:center;gap:8px;min-height:32px;padding:0 8px;border-radius:8px;font:450 13px var(--font-ui);color:#303030;cursor:pointer;white-space:nowrap}
  [data-theme="dark"] .p-dd-opt{color:#EDEDED}
  .p-dd-opt .txt{flex:1}
  .p-dd-opt .chk{width:16px;height:16px;flex:none;display:grid;place-items:center;color:#303030}
  [data-theme="dark"] .p-dd-opt .chk{color:#EDEDED}
  .p-dd-opt.active{background:#F1F1F1}
  [data-theme="dark"] .p-dd-opt.active{background:#2A2A2C}
  .p-dd-opt[aria-selected="true"]{background:#F1F1F1;font-weight:550}
  [data-theme="dark"] .p-dd-opt[aria-selected="true"]{background:#2A2A2C}
  @media (prefers-reduced-motion:reduce){.p-dd-menu{transition:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const icon = (n, s) => (window.WIcon ? WIcon(n, s) : '');
  let uid = 0;

  function enhance(sel) {
    if (sel.closest('.p-dd')) return sel._pdd && sel._pdd.refresh();
    const id = 'pdd' + (++uid);
    const wrap = document.createElement('div'); wrap.className = 'p-dd';
    if (sel.style.maxWidth) wrap.style.maxWidth = sel.style.maxWidth;
    if (sel.style.width) { wrap.style.width = sel.style.width; wrap.style.display = 'block'; }
    if (sel.closest('.p-field')) { wrap.style.display = 'block'; wrap.style.width = '100%'; }
    sel.parentNode.insertBefore(wrap, sel); wrap.appendChild(sel);
    sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'p-dd-btn';
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', id);
    if (sel.getAttribute('aria-label') || sel.title) btn.setAttribute('aria-label', sel.getAttribute('aria-label') || sel.title);
    const menu = document.createElement('div'); menu.className = 'p-dd-menu'; menu.id = id; menu.setAttribute('role', 'listbox');
    wrap.append(btn, menu);
    let active = -1, typed = '', typedT;

    const opts = () => [...sel.options];
    function refresh() {
      const o = sel.options[sel.selectedIndex];
      btn.innerHTML = `<span class="v">${o ? escapeHtml(o.textContent.trim()) : ''}</span>${icon('chevron-updown', 16)}`;
      menu.innerHTML = opts().map((op, i) => `<div class="p-dd-opt" role="option" id="${id}-${i}" data-i="${i}" aria-selected="${i === sel.selectedIndex}">
        <span class="txt">${escapeHtml(op.textContent.trim())}</span><span class="chk">${i === sel.selectedIndex ? icon('check', 16) : ''}</span></div>`).join('');
    }
    function setActive(i) {
      const items = menu.querySelectorAll('.p-dd-opt'); if (!items.length) return;
      active = Math.max(0, Math.min(items.length - 1, i));
      items.forEach((el, j) => el.classList.toggle('active', j === active));
      btn.setAttribute('aria-activedescendant', `${id}-${active}`);
      items[active].scrollIntoView({ block: 'nearest' });
    }
    function open() { closeAll(wrap); refresh(); wrap.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); setActive(sel.selectedIndex); }
    function close(focus) { wrap.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.removeAttribute('aria-activedescendant'); if (focus) btn.focus(); }
    function choose(i) {
      if (i !== sel.selectedIndex) { sel.selectedIndex = i; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
      refresh(); close(true);
    }
    btn.addEventListener('click', () => (wrap.classList.contains('open') ? close() : open()));
    menu.addEventListener('mousedown', e => e.preventDefault());
    menu.addEventListener('click', e => { const o = e.target.closest('.p-dd-opt'); if (o) choose(+o.dataset.i); });
    menu.addEventListener('mousemove', e => { const o = e.target.closest('.p-dd-opt'); if (o && +o.dataset.i !== active) setActive(+o.dataset.i); });
    btn.addEventListener('keydown', e => {
      const isOpen = wrap.classList.contains('open');
      if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); if (!isOpen) open(); else setActive(active + (e.key === 'ArrowDown' ? 1 : -1)); }
      else if (e.key === 'Home' && isOpen) { e.preventDefault(); setActive(0); }
      else if (e.key === 'End' && isOpen) { e.preventDefault(); setActive(sel.options.length - 1); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); isOpen ? choose(active) : open(); }
      else if (e.key === 'Escape' && isOpen) { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') close();
      else if (e.key.length === 1 && /\S/.test(e.key)) {
        typed += e.key.toLowerCase(); clearTimeout(typedT); typedT = setTimeout(() => (typed = ''), 600);
        const i = opts().findIndex(o => o.textContent.trim().toLowerCase().startsWith(typed));
        if (i >= 0) { if (!isOpen) open(); setActive(i); }
      }
    });
    sel.addEventListener('change', refresh);
    sel._pdd = { refresh, close };
    refresh();
  }
  function closeAll(except) { document.querySelectorAll('.p-dd.open').forEach(d => { if (d !== except) d.querySelector('select')._pdd.close(); }); }
  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  document.addEventListener('mousedown', e => { if (!e.target.closest('.p-dd')) closeAll(); });

  window.PanelUI = { enhanceSelects: (root = document) => root.querySelectorAll('select.p-select').forEach(enhance) };
})();
