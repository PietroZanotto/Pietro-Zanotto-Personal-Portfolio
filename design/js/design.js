/* ----------------------------------------------------------------
   PietroZanotto* — design section state
   web    : false = printed scan (Print switch on), true = web version (Print off)
   tab    : 'work' | 'about'   (only clickable when web is on)
   The state is kept for the visit (sessionStorage) and can be forced
   from the URL: index.html?web=1&tab=about (web=0 = Print on).
   Project pages: overview + "see the full project" (initMore, #full).
   Arriving in the design section from outside, Print always starts off.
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
  var state = Object.assign({ web: true, tab: 'work' }, fromInside ? load() : {});
  delete state.short;   // the old Summarize toggle is gone
  var q = new URLSearchParams(location.search);
  if (q.has('web')) state.web = q.get('web') === '1';
  if (q.has('tab')) state.tab = q.get('tab') === 'about' ? 'about' : 'work';
  if (isProject) { state.web = true; state.tab = 'work'; }

  var printSwitch = document.querySelector('[data-switch="print"]');
  var tabs = document.querySelector('.pz-tabs');
  var tabButtons = tabs ? tabs.querySelectorAll('button') : [];

  function render() {
    body.setAttribute('data-view', projectOpen ? 'project' : (state.web ? state.tab : 'printed'));
    body.classList.toggle('is-print-cv', !state.web && state.tab === 'about');
    printSwitch.setAttribute('aria-checked', String(!state.web));
    tabs.classList.toggle('is-disabled', !state.web);
    tabButtons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(state.web && b.getAttribute('data-tab') === state.tab));
    });
    save(state);
  }

  function goIndex() {
    save(state);
    location.href = indexUrl;
  }

  printSwitch.addEventListener('click', function () {
    state.web = !state.web;
    if (isProject || projectOpen) return goIndex();
    render();
    window.scrollTo(0, 0);
  });

  tabButtons.forEach(function (b) {
    b.addEventListener('click', function () {
      if (!state.web) return;
      state.tab = b.getAttribute('data-tab');
      if (isProject || projectOpen) return goIndex();
      render();
      window.scrollTo(0, 0);
    });
  });

  render();

  /* ---------- Overview + deep dive (project pages) ----------
     The full case study is in the DOM but hidden. The "→ see the full project ↓"
     button expands it inline (height/opacity, 300ms), keeps #full in the URL,
     moves focus to its first heading; closing scrolls back to the button. */
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SCRAMBLE = '!£$%&/()=?*+[]{}';

  /* Text Link hover: the label scrambles for 0.5s, then comes back */
  function scramble(el) {
    if (reduce || el.dataset.scrambling) return;
    var text = el.textContent, start = performance.now();
    el.dataset.scrambling = '1';
    (function step(now) {
      var p = Math.min(1, (now - start) / 500);
      el.textContent = p >= 1 ? text : text.split('').map(function (c, i) {
        return /[\s↓↑]/.test(c) || i / text.length < p ? c : SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0];
      }).join('');
      if (p < 1) requestAnimationFrame(step); else delete el.dataset.scrambling;
    })(start);
  }

  function initMore(root) {
    var btn = root.querySelector('.pz-more');
    if (!btn) return;
    var full = document.getElementById(btn.getAttribute('aria-controls'));
    var label = btn.querySelector('.pz-more__label');
    var timer;

    function finish() {
      clearTimeout(timer);
      full.classList.remove('is-animating');
      full.style.height = ''; full.style.opacity = '';
      if (btn.getAttribute('aria-expanded') !== 'true') full.hidden = true;
    }
    function set(open, animate) {
      btn.setAttribute('aria-expanded', String(open));
      label.textContent = open ? label.dataset.close : label.dataset.open;
      delete label.dataset.scrambling;
      history.replaceState(history.state, '', location.pathname + location.search + (open ? '#full' : ''));
      if (!animate || reduce) { full.hidden = !open; return; }
      full.classList.remove('is-animating');
      full.hidden = false;
      var h = full.scrollHeight;
      full.style.height = (open ? 0 : h) + 'px'; full.style.opacity = open ? '0' : '1';
      void full.offsetHeight;   // start the transition from here
      full.classList.add('is-animating');
      full.style.height = (open ? h : 0) + 'px'; full.style.opacity = open ? '1' : '0';
      full.addEventListener('transitionend', function end(e) {
        if (e.target !== full) return;
        full.removeEventListener('transitionend', end); finish();
      });
      clearTimeout(timer); timer = setTimeout(finish, 450);
    }

    btn.addEventListener('mouseenter', function () { scramble(label); });
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      if (!open) {
        var r = btn.getBoundingClientRect();
        if (r.top < 80 || r.bottom > window.innerHeight) {
          window.scrollTo({ top: window.scrollY + r.top - window.innerHeight * 0.4, behavior: reduce ? 'auto' : 'smooth' });
        }
      }
      set(open, true);
      if (open) {
        var h = full.querySelector('h2');
        if (h) h.focus({ preventScroll: true });
      }
    });
    if (location.hash === '#full') set(true, false);
  }
  initMore(document);

  /* ---------- Open a project like a window, on the same page ----------
     1. the picked row rises to the title-bar position, the other rows slide
        away (above: under the header, below: out of the window);
     2. meanwhile the project page is fetched;
     3. its title bar replaces the row in the very same spot, its content is
        inserted and drops in from above; the URL becomes the project's. */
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
    if (!content) throw new Error('unexpected page');

    var view = document.createElement('section');
    view.id = 'view-project';
    view.className = 'is-dropping';
    if (title) view.appendChild(document.importNode(title, true));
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
    window.scrollTo(0, 0);
    render();
    initMore(view);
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
