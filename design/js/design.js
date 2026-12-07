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

  function render() {
    body.setAttribute('data-view', projectOpen ? 'project' : state.tab);
    tabButtons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-tab') === state.tab));
    });
    save(state);
  }

  function goIndex() {
    save(state);
    location.href = indexUrl;
  }

  tabButtons.forEach(function (b) {
    b.addEventListener('click', function () {
      state.tab = b.getAttribute('data-tab');
      if (isProject || projectOpen) return goIndex();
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
