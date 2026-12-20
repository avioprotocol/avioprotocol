/* Avio Protocol — shared header/footer, copy buttons, scroll story */
(function () {
  'use strict';
  var cfg = window.AVIO || {};
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var here = location.pathname.split('/').pop() || 'index.html';

  var MENU = [
    { t: 'Product', h: 'product.html', d: 'What the gateway does and what your AI can ask it.', l: [
      ['product.html#how', 'How it works', 'From a question to live chain data'],
      ['product.html#tools', 'Tools', 'Every tool, with example prompts'],
      ['product.html#networks', 'Networks', 'Five chains, one endpoint']] },
    { t: 'Connect', h: 'clients.html', d: 'Setup for the AI apps you already use.', l: [
      ['clients.html#claude', 'Claude', 'Claude apps and Claude Code'],
      ['clients.html#editors', 'Cursor & VS Code', 'One small config file'],
      ['clients.html#others', 'ChatGPT & others', 'Any client that speaks MCP']] },
    { t: 'Security', h: 'security.html', d: 'What Avio can and cannot do with your assets.', l: [
      ['security.html#keys', 'Zero custody', 'The server cannot sign or send'],
      ['security.html#simulate', 'Simulation', 'What a dry-run tells you'],
      ['security.html#data', 'Your data', 'What is stored: nothing']] },
    { t: 'Build', h: 'build.html', d: 'What is live, what is next, and the raw API.', l: [
      ['build.html#status', 'Status', 'What works today'],
      ['build.html#roadmap', 'Roadmap', 'What comes next'],
      ['build.html#developers', 'Developers', 'Call the endpoint from code']] }
  ];
  var X_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.3 4.7H5.5l11.2 14.5z"/></svg>';
  var MARK = '<a class="mark" href="index.html" aria-label="Avio Protocol home"><img src="img/logo.svg" alt=""><b>AVIO<span>·</span>PROTOCOL</b></a>';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- header ---------- */
  var head = document.getElementById('nav');
  if (head) {
    head.className = 'nav';
    head.innerHTML = '<div class="in">' + MARK + '<nav class="menu" aria-label="Main">' +
      MENU.map(function (m) {
        return '<div class="mi"><a href="' + m.h + '"' + (here === m.h ? ' aria-current="page"' : '') + '>' + m.t + '</a>' +
          '<div class="dd"><div class="ddi"><p>' + m.d + '</p>' +
          m.l.map(function (x) { return '<a href="' + x[0] + '"><b>' + x[1] + '</b><i>' + x[2] + '</i></a>'; }).join('') +
          '</div></div></div>';
      }).join('') +
      '<a class="xbtn fr" href="' + esc(cfg.x) + '" target="_blank" rel="noopener">' + X_ICON + '<span>' + esc(cfg.xHandle) + '</span></a>' +
      '<button type="button" class="mbtn fr" id="mbtn" aria-expanded="false" aria-controls="mob">Menu</button>' +
      '</nav></div>';
    var mob = document.createElement('div');
    mob.id = 'mob'; mob.hidden = true;
    mob.innerHTML = '<a href="index.html">Home</a>' + MENU.map(function (m) {
      return '<a href="' + m.h + '">' + m.t + '<small>' + m.d + '</small></a>';
    }).join('') + '<a href="' + esc(cfg.x) + '" target="_blank" rel="noopener">@' + esc(cfg.xHandle) + '</a>';
    document.body.appendChild(mob);
    var mb = document.getElementById('mbtn');
    mb.addEventListener('click', function () {
      var open = mob.hidden;
      mob.hidden = !open; mb.setAttribute('aria-expanded', open); mb.textContent = open ? 'Close' : 'Menu';
      document.body.style.overflow = open ? 'hidden' : '';
    });
    var onNav = function () { head.classList.toggle('solid', window.scrollY > 40 && !document.body.classList.contains('home')); };
    window.addEventListener('scroll', onNav, { passive: true }); onNav();
  }

  /* ---------- footer ---------- */
  var foot = document.getElementById('foot');
  if (foot) {
    foot.className = 'foot';
    foot.innerHTML = '<div class="in"><div class="about">' + MARK +
      '<p>One gateway between AI and every chain.</p>' +
      '<div data-cp="endpoint"></div><div data-cp="token"></div>' +
      '<a class="l" href="' + esc(cfg.x) + '" target="_blank" rel="noopener">@' + esc(cfg.xHandle) + ' on X</a>' +
      '<a class="l" href="mailto:' + esc(cfg.email) + '">' + esc(cfg.email) + '</a></div>' +
      '<div class="cols">' + MENU.map(function (m) {
        return '<div><span>' + m.t + '</span>' + m.l.map(function (x) { return '<a href="' + x[0] + '">' + x[1] + '</a>'; }).join('') + '</div>';
      }).join('') + '</div></div>' +
      '<div class="base"><span>© ' + new Date().getFullYear() + ' Avio Protocol</span><span>Read-only gateway · zero custody · you sign every transaction</span></div>';
  }

  /* ---------- copy fields: endpoint + token CA ---------- */
  [].forEach.call(document.querySelectorAll('[data-cp]'), function (el) {
    var kind = el.getAttribute('data-cp'), label, val, shown;
    if (kind === 'endpoint') { label = 'Endpoint · MCP'; val = cfg.endpoint; }
    else { label = '$AVIO · CA · ' + (cfg.tokenChain || ''); val = cfg.tokenCA; }
    shown = val || 'Coming soon';
    el.className = 'cp';
    el.innerHTML = '<span>' + esc(label) + '</span><button type="button"' + (val ? ' data-copy="' + esc(val) + '"' : ' disabled') +
      ' aria-label="Copy ' + esc(label) + '"><code>' + esc(shown) + '</code><i>' + (val ? 'Copy' : '—') + '</i></button>';
  });
  // put the configured endpoint into code samples
  [].forEach.call(document.querySelectorAll('pre, [data-copy]'), function (el) {
    if (el.tagName === 'PRE') el.textContent = el.textContent.replace(/\{\{ENDPOINT\}\}/g, cfg.endpoint);
    else el.setAttribute('data-copy', el.getAttribute('data-copy').replace(/\{\{ENDPOINT\}\}/g, cfg.endpoint));
  });

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]');
    if (!b || !navigator.clipboard) return;
    var txt = b.getAttribute('data-copy');
    if (txt === 'pre') txt = b.closest('.code').querySelector('pre').textContent;
    var lab = b.querySelector('i') || b, old = lab.textContent;
    navigator.clipboard.writeText(txt).then(function () {
      lab.textContent = 'Copied';
      setTimeout(function () { lab.textContent = old; }, 1500);
    }, function () {});
  });

  /* ---------- reveal on scroll (inner pages) ---------- */
  var rv = document.querySelectorAll('.rv');
  if (rv.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } });
    }, { rootMargin: '0px 0px -10% 0px' });
    [].forEach.call(rv, function (el) { io.observe(el); });
  } else [].forEach.call(rv, function (el) { el.classList.add('in'); });

  /* ---------- home: scroll-driven chapters ---------- */
  var story = document.getElementById('story');
  if (!story) return;
  var chs = [].slice.call(story.querySelectorAll('.ch'));
  var n = chs.length;
  var rail = document.getElementById('rail'), cue = document.getElementById('cue'), rnum = document.getElementById('rnum');
  rail.insertAdjacentHTML('beforeend', chs.map(function (c, i) {
    return '<button type="button" data-go="' + i + '" aria-label="' + esc(c.getAttribute('data-name')) + '">0' + i + '</button>';
  }).join(''));
  var btns = [].slice.call(rail.querySelectorAll('button'));
  function seg() { return (story.offsetHeight - window.innerHeight) / (n - 1); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function onScroll() {
    var t = clamp(window.scrollY / seg(), 0, n - 1), cur = Math.round(t);
    chs.forEach(function (el, i) {
      var o = clamp(1 - Math.abs(t - i) * 2.4, 0, 1);
      el.style.opacity = o;
      el.style.transform = 'translateY(calc(-50% + ' + ((t - i) * -40).toFixed(1) + 'px))';
      el.classList.toggle('on', o > 0);
      el.classList.toggle('cur', i === cur && o > 0.5);
    });
    btns.forEach(function (b, i) { b.classList.toggle('on', i === cur); });
    rnum.textContent = '0' + cur;
    cue.classList.toggle('off', t > 0.12);
    rail.classList.toggle('off', window.scrollY > story.offsetHeight - window.innerHeight * 0.9);
    if (window.AvioScene) window.AvioScene.set(t);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  document.addEventListener('click', function (e) {
    var go = e.target.closest('[data-go]');
    if (!go) return;
    e.preventDefault();
    window.scrollTo({ top: Math.round(+go.getAttribute('data-go') * seg()), behavior: reduce ? 'auto' : 'smooth' });
  });

  // hero: cycle example prompts in the prompt line
  var pl = document.getElementById('prompt');
  if (pl) {
    var P = JSON.parse(pl.getAttribute('data-prompts')), pi = 0, ci = 0, del = false;
    (function tick() {
      var s = P[pi];
      ci += del ? -1 : 1;
      pl.textContent = s.slice(0, ci);
      var wait = del ? 18 : 42;
      if (!del && ci === s.length) { del = true; wait = 2200; }
      else if (del && ci === 0) { del = false; pi = (pi + 1) % P.length; wait = 400; }
      if (reduce) { pl.textContent = P[0]; return; }
      setTimeout(tick, wait);
    })();
  }
})();
