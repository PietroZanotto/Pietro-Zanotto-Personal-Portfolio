/* Reportage / Weddings / Studio: one pill, the black highlight slides to the
   picked section, then the page changes */
(function () {
  var nav = document.querySelector('.navbar__nav');
  if (!nav) return;
  document.documentElement.classList.add('js-nav');
  var links = Array.from(nav.querySelectorAll('a'));
  var ind = document.createElement('span');
  ind.className = 'seg-ind';
  ind.setAttribute('aria-hidden', 'true');
  nav.insertBefore(ind, nav.firstChild);

  function place(a) {
    if (!a) { ind.style.opacity = '0'; return; }
    ind.style.opacity = '1';
    // exact (sub-pixel) sizes; the first and last item reach the pill's edge
    var box = nav.getBoundingClientRect(), r = a.getBoundingClientRect();
    var left = a === links[0] ? 0 : r.left - box.left - nav.clientLeft;
    var right = a === links[links.length - 1] ? box.width : r.right - box.left - nav.clientLeft;
    ind.style.transform = 'translateX(' + left + 'px)';
    ind.style.width = (right - left) + 'px';
  }
  function active() { return nav.querySelector('a.active'); }

  // first paint: no slide
  ind.style.transition = 'none';
  place(active());
  requestAnimationFrame(function () { requestAnimationFrame(function () { ind.style.transition = ''; }); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { place(active()); });
  window.addEventListener('resize', function () { place(active()); });

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  links.forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      var cur = active();
      if (cur) cur.classList.remove('active');
      a.classList.add('active');
      place(a);
      setTimeout(function () { location.href = a.href; }, reduce ? 0 : 320);
    });
  });
})();
