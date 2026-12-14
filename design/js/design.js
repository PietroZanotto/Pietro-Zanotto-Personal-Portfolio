/* ----------------------------------------------------------------
   PietroZanotto* — design section state
   tab : 'work' | 'about'
   Kept for the visit (sessionStorage); can be forced from the URL:
   index.html?tab=about
---------------------------------------------------------------- */
(function () {
  var KEY = 'pz-design';
  var body = document.body;
  var isProject = body.classList.contains('is-project');
  var projectOpen = false;   // a project opened in place on the index page

  /* Make every relative link/src absolute once, so the page keeps working
     after the URL changes to a project (history.pushState). */
  function absolutize(root, baseUrl) {
    root.querySelectorAll('[href],[src]').forEach(function (el) {
      ['href', 'src'].forEach(function (a) {
        var v = el.getAttribute(a);
        if (v && !/^(#|mailto:|tel:|data:|https?:)/.test(v)) el.setAttribute(a, new URL(v, baseUrl).href);
      });
    });
  }
  absolutize(document, location.href);
  var indexUrl = new URL(isProject ? '../index.html' : 'index.html', location.href).href;

  function load() {
    try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save(s) {
    try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode: ignore */ }
  }

  var fromInside = document.referrer && new URL(document.referrer, location.href).pathname.indexOf('/design/') !== -1;
  var state = { tab: (fromInside && load().tab === 'about') ? 'about' : 'work' };
  var q = new URLSearchParams(location.search);
  if (q.has('tab')) state.tab = q.get('tab') === 'about' ? 'about' : 'work';
  if (isProject) state.tab = 'work';

  var tabs = document.querySelector('.pz-tabs');
  var tabButtons = tabs ? tabs.querySelectorAll('button') : [];

  // black highlight that slides under the active tab
  var tabInd = null;
  if (tabs) {
    tabInd = document.createElement('span');
    tabInd.className = 'pz-tabs__ind';
    tabInd.setAttribute('aria-hidden', 'true');
    tabs.insertBefore(tabInd, tabs.firstChild);
  }
  function placeInd() {
    if (!tabInd) return;
    var b = tabs.querySelector('button[aria-pressed="true"]');
    if (!b) return;
    // exact (sub-pixel) sizes; the first and last tab reach the pill's edge
    var box = tabs.getBoundingClientRect(), r = b.getBoundingClientRect();
    var left = b === tabButtons[0] ? 0 : r.left - box.left - tabs.clientLeft;
    var right = b === tabButtons[tabButtons.length - 1] ? box.width : r.right - box.left - tabs.clientLeft;
    tabInd.style.transform = 'translateX(' + left + 'px)';
    tabInd.style.width = (right - left) + 'px';
  }
  if (tabInd) {
    tabInd.style.transition = 'none';
    requestAnimationFrame(function () { requestAnimationFrame(function () { tabInd.style.transition = ''; }); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeInd);
    window.addEventListener('resize', placeInd);
  }

  function render() {
    body.setAttribute('data-view', projectOpen ? 'project' : state.tab);
    tabButtons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-tab') === state.tab));
    });
    placeInd();
    save(state);
  }

  function goIndex() {
    save(state);
    location.href = indexUrl;
  }

  tabButtons.forEach(function (b) {
    b.addEventListener('click', function () {
      state.tab = b.getAttribute('data-tab');
      if (isProject || projectOpen) {
        // slide the highlight first, then leave the project
        tabButtons.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        placeInd();
        var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        return setTimeout(goIndex, still ? 0 : 320);
      }
      render();
      window.scrollTo(0, 0);
    });
  });

  render();

  /* Summary <-> full case study.
     "Dive deeper": the summary fades out, the full version rises from below
     and starts right under the project title bar.
     "Shorter version": the full version fades out, the summary comes back. */
  var switching = false;
  function setFull(on, animate) {
    var main = document.querySelector('.pz-project');
    if (!main || switching || main.classList.contains('is-full') === on) return;
    var reduceNow = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var outgoing = main.querySelectorAll(on ? '.pz-ov, .pz-dive:not(.pz-shorter)' : '.pz-full, .pz-shorter');
    var incoming = main.querySelectorAll(on ? '.pz-full, .pz-shorter' : '.pz-ov, .pz-dive:not(.pz-shorter)');
    var dive = main.querySelector('a[data-full]');
    var outCls = on ? 'is-v-out-up' : 'is-v-out-down';
    var inCls = on ? 'is-v-up' : 'is-v-down';
    function swap() {
      main.classList.toggle('is-full', on);
      if (dive) dive.setAttribute('aria-expanded', String(on));
      history.replaceState(history.state, '', on ? '#full' : location.pathname + location.search);
      if (animate && !reduceNow) {
        incoming.forEach(function (el) {
          el.classList.add(inCls);   // starts invisible (fill: both), so the jump to the top is never seen
          el.addEventListener('animationend', function () { el.classList.remove(inCls); }, { once: true });
        });
      }
      outgoing.forEach(function (el) { el.classList.remove(outCls); });
      window.scrollTo({ top: 0, behavior: 'instant' });
      switching = false;
    }
    if (!animate || reduceNow) return swap();
    switching = true;
    outgoing.forEach(function (el) { el.classList.add(outCls); });
    setTimeout(function () { requestAnimationFrame(swap); }, 350);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-full], a[data-short]');
    if (!a) return;
    e.preventDefault();
    setFull(a.hasAttribute('data-full'), true);
  });
  if (location.hash === '#full') setFull(true, false);

  /* ---------- CV sticker: click downloads the PDF; drag peels it off and sticks it somewhere else ---------- */
  (function () {
    var st = document.querySelector('.pz-sticker');
    if (!st) return;
    // part of the page: it scrolls with the CV and sits over the sections
    var box = st.parentElement;   // .pz-cv
    var KEY = 'pz-sticker-page';
    var drag = null;

    function place(x, y) {
      x = Math.max(0, Math.min(box.clientWidth - st.offsetWidth, x));
      y = Math.max(0, Math.min(box.offsetHeight - st.offsetHeight, y));
      st.style.left = x + 'px'; st.style.top = y + 'px';
      st.style.right = 'auto'; st.style.bottom = 'auto';
    }
    // starting point on desktop: straight under the "CV" label of the index row, at the bottom of the CV.
    // On mobile the CSS puts it in the bottom right corner, under Contacts.
    function home() {
      st.style.left = st.style.top = st.style.right = st.style.bottom = '';
      if (window.innerWidth < 768) return;
      var cvLabel = document.querySelector('.pz-about-title .pz-row__cat');
      var rows = box.querySelectorAll('.pz-cv__row'), last = rows[rows.length - 1];
      if (!cvLabel || !last) return;
      var b = box.getBoundingClientRect();
      var x = cvLabel.getBoundingClientRect().left - b.left;
      var y = last.getBoundingClientRect().bottom - b.top - st.offsetHeight;   // bottom edge level with the last line
      place(x, y);
      // line up the drawn edge, not the transparent margin of the SVG
      var paths = st.querySelectorAll('svg path'), s0 = st.getBoundingClientRect(), minL = Infinity;
      for (var i = 0; i < paths.length; i++) { var pr = paths[i].getBoundingClientRect(); if (pr.width) minL = Math.min(minL, pr.left); }
      if (isFinite(minL)) place(x - (minL - s0.left), y);
    }
    function restore() {
      if (!box.clientWidth) return;   // About Me not open yet
      var p = null;
      try { p = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* ignore */ }
      if (p) place(p.fx * box.clientWidth, p.y); else home();
    }
    // inline the SVG so only the sticker's own shape is clickable and draggable
    var im = st.querySelector('img');
    if (im && window.fetch) {
      fetch(im.getAttribute('src')).then(function (r) { return r.ok ? r.text() : null; }).then(function (txt) {
        if (!txt || txt.indexOf('<svg') < 0) return;
        var tmp = document.createElement('div'); tmp.innerHTML = txt;
        var svg = tmp.querySelector('svg'); if (!svg) return;
        svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', im.alt);
        svg.removeAttribute('width'); svg.removeAttribute('height');
        st.replaceChild(svg, im); st.classList.add('is-shaped'); restore();
      }).catch(function () {});
    }
    restore();
    window.addEventListener('resize', restore);
    // the CV is hidden until the About Me tab opens: place it once it has a size
    new MutationObserver(restore).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });

    // a click downloads the CV; press and hold picks the sticker up, then it follows the pointer
    var HOLD = 220, holdTimer = null, held = false, block = false;
    function pickUp() {
      held = true;
      try { st.setPointerCapture(drag.id); } catch (err) { /* ignore */ }
      st.classList.remove('is-sticking'); st.classList.add('is-peeled');
    }
    st.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      var r = st.getBoundingClientRect();
      drag = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY };
      held = false; block = false;
      clearTimeout(holdTimer);
      holdTimer = setTimeout(pickUp, HOLD);
    });
    st.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (!held) {
        // moved away before the hold: not a click, not a pick-up
        if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) { clearTimeout(holdTimer); block = true; }
        return;
      }
      var b = box.getBoundingClientRect();
      place(e.clientX - b.left - drag.dx, e.clientY - b.top - drag.dy);
      e.preventDefault();
    });
    function drop(e) {
      if (!drag || e.pointerId !== drag.id) return;
      clearTimeout(holdTimer);
      drag = null;
      if (!held) return;
      held = false; block = true;   // a hold is never a download
      st.classList.remove('is-peeled');
      void st.offsetWidth;
      st.classList.add('is-sticking');
      st.addEventListener('animationend', function () { st.classList.remove('is-sticking'); }, { once: true });
      try { localStorage.setItem(KEY, JSON.stringify({ fx: parseFloat(st.style.left) / box.clientWidth, y: parseFloat(st.style.top) })); } catch (err) { /* ignore */ }
    }
    st.addEventListener('pointerup', drop);
    st.addEventListener('pointercancel', drop);
    st.addEventListener('click', function (e) { if (block) { e.preventDefault(); block = false; } });
    // no browser link-drag ghost and no long-press menu on phones
    st.addEventListener('dragstart', function (e) { e.preventDefault(); });
    st.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  })();

  /* ---------- Mobile: diagrams fit the screen, pictures open in a viewer ---------- */
  var mobile = window.matchMedia('(max-width: 767px)');

  // HTML diagrams (Moody) have a fixed size: scale them to the column width
  function fitDiagrams() {
    var avail = document.documentElement.clientWidth - 30;
    document.querySelectorAll('.pz-project .dg').forEach(function (dg) {
      var w = parseFloat(dg.style.width) || dg.offsetWidth;
      dg.style.zoom = mobile.matches && w ? String(Math.min(1.3, avail / w)) : '';
    });
  }
  fitDiagrams();
  window.addEventListener('resize', fitDiagrams);

  var viewer, stage, content, vs = { s: 1, x: 0, y: 0, fit: 1, max: 4, w: 1, h: 1 };
  var pts = new Map(), moved = 0, lastTap = 0;

  function clampView() {
    var r = stage.getBoundingClientRect();
    vs.s = Math.min(vs.max, Math.max(vs.fit, vs.s));
    var cw = vs.w * vs.s, ch = vs.h * vs.s;
    vs.x = cw <= r.width ? (r.width - cw) / 2 : Math.min(0, Math.max(r.width - cw, vs.x));
    vs.y = ch <= r.height ? (r.height - ch) / 2 : Math.min(0, Math.max(r.height - ch, vs.y));
    content.style.transform = 'translate(' + vs.x + 'px,' + vs.y + 'px) scale(' + vs.s + ')';
  }
  function zoomAt(px, py, factor) {
    var ns = Math.min(vs.max, Math.max(vs.fit, vs.s * factor));
    vs.x = px - (px - vs.x) * (ns / vs.s);
    vs.y = py - (py - vs.y) * (ns / vs.s);
    vs.s = ns;
  }
  function fitView() {
    var r = stage.getBoundingClientRect();
    vs.fit = Math.min(r.width / vs.w, r.height / vs.h);
    vs.s = vs.fit;
    clampView();
  }
  function local(e) { var r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function geom() {
    var a = Array.from(pts.values());
    if (a.length < 2) return { x: a[0].x, y: a[0].y, d: 0 };
    return { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) };
  }
  function buildViewer() {
    viewer = document.createElement('div');
    viewer.className = 'pz-viewer';
    viewer.setAttribute('role', 'dialog');
    viewer.setAttribute('aria-modal', 'true');
    viewer.setAttribute('aria-label', 'Image viewer');
    viewer.innerHTML = '<div class="pz-viewer__bar"><button type="button" class="pz-viewer__back" aria-label="Back to the project">←</button></div>' +
      '<div class="pz-viewer__stage"><div class="pz-viewer__content"></div></div>';
    document.body.appendChild(viewer);
    stage = viewer.querySelector('.pz-viewer__stage');
    content = viewer.querySelector('.pz-viewer__content');
    viewer.querySelector('.pz-viewer__back').addEventListener('click', closeViewer);

    stage.addEventListener('pointerdown', function (e) {
      stage.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, local(e));
      if (pts.size === 1) moved = 0;
    });
    stage.addEventListener('pointermove', function (e) {
      if (!pts.has(e.pointerId)) return;
      var before = geom();
      pts.set(e.pointerId, local(e));
      var after = geom();
      if (pts.size > 1 && before.d) zoomAt(after.x, after.y, after.d / before.d);
      vs.x += after.x - before.x;
      vs.y += after.y - before.y;
      moved += Math.abs(after.x - before.x) + Math.abs(after.y - before.y);
      clampView();
    });
    function up(e) {
      if (!pts.has(e.pointerId)) return;
      var p = pts.get(e.pointerId);
      pts.delete(e.pointerId);
      if (pts.size || moved > 10) return;
      var now = Date.now();
      if (now - lastTap < 300) {   // double tap: zoom in there, or back to fit
        if (vs.s > vs.fit * 1.05) vs.s = vs.fit; else zoomAt(p.x, p.y, 2.5);
        clampView();
        lastTap = 0;
      } else lastTap = now;
    }
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      var p = local(e);
      zoomAt(p.x, p.y, e.deltaY < 0 ? 1.15 : 1 / 1.15);
      clampView();
    }, { passive: false });
    // iOS: keep the page itself from zooming while the viewer is open
    document.addEventListener('gesturestart', function (e) { if (body.classList.contains('is-viewing')) e.preventDefault(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && viewer.classList.contains('is-open')) closeViewer(); });
    window.addEventListener('resize', function () { if (viewer.classList.contains('is-open')) fitView(); });
  }
  function openViewer(el) {
    if (!viewer) buildViewer();
    content.innerHTML = '';
    var node;
    if (el.tagName === 'IMG') {
      node = new Image();
      node.src = el.currentSrc || el.src;
      node.alt = el.alt;
      vs.w = el.naturalWidth || el.width;
      vs.h = el.naturalHeight || el.height;
    } else {
      node = el.cloneNode(true);
      vs.w = parseFloat(el.style.width) || el.offsetWidth;
      vs.h = parseFloat(el.style.height) || el.offsetHeight;
    }
    content.style.width = vs.w + 'px';
    content.style.height = vs.h + 'px';
    content.appendChild(node);
    pts.clear();
    viewer.classList.add('is-open');
    body.classList.add('is-viewing');
    fitView();
    vs.max = Math.max(vs.fit * 4, el.tagName === 'IMG' ? 1 : 0);
    viewer.querySelector('.pz-viewer__back').focus();
  }
  function closeViewer() {
    viewer.classList.remove('is-open');
    body.classList.remove('is-viewing');
    content.innerHTML = '';
  }
  document.addEventListener('click', function (e) {
    if (!mobile.matches || !e.target.closest) return;
    var el = e.target.closest('.pz-project .pz-block__vis .dg') || e.target.closest('.pz-project .pz-block__vis img');
    if (!el) return;
    e.preventDefault();
    openViewer(el);
  });

  /* ---------- Open a project like a window, on the same page ----------
     1. the picked row rises to the title-bar position, the other rows slide
        away (above: under the header, below: out of the window);
     2. meanwhile the project page is fetched;
     3. its title bar replaces the row in the very same spot, its content is
        inserted and drops in from above; the URL becomes the project's. */
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var indexRows = Array.prototype.slice.call(document.querySelectorAll('.pz-index a.pz-row'));
  var EASE = 'cubic-bezier(.65,0,.35,1)';
  var EXIT_MS = 700;   // 25% slower than before

  window.addEventListener('popstate', function () { location.reload(); });

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function openInPlace(html, url) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    absolutize(doc, url);
    var title = doc.querySelector('.pz-project-title');
    var content = doc.querySelector('.pz-project');
    var footer = doc.querySelector('.pz-footer');
    if (!title || !content) throw new Error('unexpected page');

    // the picked row's description rose with it: it stays in the title bar
    // for a moment, then folds away while the project drops in
    var picked = document.querySelector('.pz-index a.pz-row.is-picked .pz-row__desc');
    var titleRow = title.querySelector('.pz-row');
    if (picked && titleRow) {
      var d = picked.cloneNode(true);
      titleRow.appendChild(d);
      titleRow.classList.add('is-open');
    }

    var view = document.createElement('section');
    view.id = 'view-project';
    view.className = 'is-dropping';
    view.appendChild(title);
    titleRow = view.querySelector('.pz-project-title .pz-row');
    var main = document.createElement('div');
    main.className = content.className;
    main.innerHTML = content.innerHTML;
    view.appendChild(main);
    // drop the animation once done, so nothing transformed is left around the sticky labels
    main.addEventListener('animationend', function () { view.classList.remove('is-dropping'); }, { once: true });
    document.querySelector('main').after(view);

    var oldFooter = document.querySelector('.pz-footer');
    if (oldFooter && footer) {
      var f = document.importNode(footer, true);
      f.classList.add('is-entering');
      oldFooter.replaceWith(f);
    }
    document.title = doc.title;
    history.pushState({ pz: 'project' }, '', url);
    projectOpen = true;
    if (titleRow && titleRow.classList.contains('is-open')) {
      var live = titleRow;
      setTimeout(function () { live.classList.remove('is-open'); }, 350);
    }
    window.scrollTo(0, 0);
    render();
    fitDiagrams();
    body.classList.remove('is-leaving');
  }

  indexRows.forEach(function (row, i) {
    row.addEventListener('click', function (e) {
      if (reduce || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      var url = row.href;
      var page = fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); });

      body.classList.add('is-leaving');
      var header = parseFloat(getComputedStyle(body).getPropertyValue('--header-h')) || 52;
      var dy = (header + 8) - row.getBoundingClientRect().top;
      var T = (EXIT_MS / 1000) + 's ' + EASE;
      row.classList.add('is-picked');   // keeps both lines: it becomes the title bar
      row.style.transition = 'transform ' + T;
      row.style.transform = 'translateY(' + dy + 'px)';
      indexRows.forEach(function (r, j) {
        if (j === i) return;
        r.style.transition = 'transform ' + T;
        r.style.transform = 'translateY(' + (j < i ? dy : window.innerHeight) + 'px)';
      });

      Promise.all([page, wait(EXIT_MS)])
        .then(function (res) { openInPlace(res[0], url); })
        .catch(function () { location.href = url; });
    });
  });
}());
