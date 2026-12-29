(() => {
  const trigger = document.querySelector('.service-trigger');
  const toggle = trigger.querySelector('.catalog-toggle');
  const panel = trigger.querySelector('.catalog-panel');
  const desktop = matchMedia('(min-width:701px)');
  let closeTimer;
  function show(open) {
    clearTimeout(closeTimer);
    toggle.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
  }
  trigger.addEventListener('pointerenter', e => {
    clearTimeout(closeTimer);
    if (desktop.matches && e.pointerType === 'mouse' && e.clientX < toggle.getBoundingClientRect().left) show(true);
  });
  trigger.querySelector('a').addEventListener('pointerenter', e => {
    if (desktop.matches && e.pointerType === 'mouse') show(true);
  });
  trigger.addEventListener('pointerleave', () => {
    if (desktop.matches && !trigger.contains(document.activeElement)) {
      closeTimer = setTimeout(() => show(false), 180);
    }
  });
  toggle.addEventListener('click', () => show(panel.hidden));
  document.addEventListener('pointerdown', e => {
    if (!trigger.contains(e.target)) show(false);
  });
  document.addEventListener('focusin', e => {
    if (!trigger.contains(e.target)) show(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !panel.hidden) {
      e.stopImmediatePropagation();
      show(false);
      toggle.focus();
    }
  }, true);
  trigger.addEventListener('click', e => {
    if (e.target.closest('a')) show(false);
  });
  desktop.addEventListener('change', () => {
    show(false);
    setMenuOpen(false);
  });
  const current = document.querySelector('.directory');
  if (current) {
    function reveal() {
      const item = document.getElementById(location.hash.slice(1));
      if (!item || !current.contains(item)) return;
      if (item.tagName === 'DETAILS') item.open = true;
      item.scrollIntoView({block:'start',behavior:'instant'});
    }
    window.addEventListener('hashchange', reveal);
    window.addEventListener('pageshow', reveal);
    document.addEventListener('click', e => {
      const link = e.target.closest('a');
      if (link && link.href === location.href && location.hash) reveal();
    });
  }
})();
