/* WAIMS Panel UI behaviours — custom glass dropdown (DESIGN.md §15.4).
   Enhances every <select class="p-select">: the native select stays in the DOM (value, form submit and
   'input'/'change' listeners keep working); a styled trigger + glass listbox replace its look.
   Keyboard: Enter/Space/ArrowDown open · ↑/↓ move · Enter select · Esc close · type-ahead · Tab leaves. */
(function () {
  // Dropdown styles live in panel.css (.p-dd*) so React components share them.
  const css = "";
  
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
