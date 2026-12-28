/* Avio Protocol — shared header/footer, copy buttons, scroll story */
(function () {
  'use strict';
  var cfg = window.AVIO || {};
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var here = location.pathname.split('/').pop() || 'index.html';

  var MENU = [
    { t: 'Launch', h: 'launch.html', d: 'Launch a token on Ink with its Uniswap V4 pool in one transaction, liquidity locked.', l: [
      ['launch.html', 'Launch a token', 'Token, logo and pool in one transaction'],
      ['explore.html', 'Explore', 'Every launch, with market cap and Avio report'],
      ['portfolio.html', 'Portfolio', 'Your launchpad tokens, valued live']] },
    { t: 'Search', h: 'search.html', d: 'Look up any token, wallet or transaction on five chains, live through the MCP endpoint.', l: [
      ['search.html', 'Search a token', 'Supply, owner, admin powers, risks'],
      ['search.html#wallet', 'Inspect a wallet', 'Balances across five chains'],
      ['search.html#tx', 'Look up a transaction', 'Status, fee and token transfers']] },
    { t: 'Product', h: 'product.html', d: 'How a launch works, what creators earn, and the checks behind every report.', l: [
      ['product.html#how', 'How it works', 'One form, one signature'],
      ['product.html#fees', 'Creator fees', '1% to 10%, paid in ETH'],
      ['product.html#tools', 'Avio checks', 'The tools behind every report']] },
    { t: 'Connect', h: 'clients.html', d: 'Connect a wallet to launch, or your AI to check tokens.', l: [
      ['clients.html#wallet', 'Wallet', 'Browser wallets and wallet apps'],
      ['clients.html#claude', 'Claude', 'Claude apps and Claude Code'],
      ['clients.html#editors', 'Cursor, VS Code & more', 'Any client that speaks MCP']] },
    { t: 'Security', h: 'security.html', d: 'What nobody can do after a launch, and what is still to come.', l: [
      ['security.html#launch', 'Launch safety', 'Liquidity locked, no owner, fixed fee'],
      ['security.html#audit', 'Status', 'Not audited yet: read this first'],
      ['security.html#keys', 'Zero custody', 'You sign every transaction']] },
    { t: 'Build', h: 'build.html', d: 'What is live, what is next, and the raw API.', l: [
      ['build.html#status', 'Status', 'Where the launchpad stands'],
      ['build.html#roadmap', 'Roadmap', 'What comes next'],
      ['build.html#developers', 'Developers', 'Call the endpoint from code']] }
  ];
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
      '<button type="button" class="wbtn fr" id="wbtn" aria-haspopup="dialog" aria-label="Connect wallet"><span class="wlong">Connect wallet</span><span class="wshort">Wallet</span></button>' +
      '<button type="button" class="mbtn fr" id="mbtn" aria-expanded="false" aria-controls="mob">Menu</button>' +
      '</nav></div>';
    var mob = document.createElement('div');
    mob.id = 'mob'; mob.hidden = true;
    mob.innerHTML = '<a href="index.html">Home</a>' + MENU.map(function (m) {
      return '<a href="' + m.h + '">' + m.t + '<small>' + m.d + '</small></a>';
    }).join('') + '<a href="' + esc(cfg.x) + '" target="_blank" rel="noopener">X<small>@' + esc(cfg.xHandle) + '</small></a>' +
      '<a href="' + esc(cfg.github) + '" target="_blank" rel="noopener">GitHub<small>avioprotocol/avioprotocol</small></a>';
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

  /* ---------- wallet: every installed wallet via EIP-6963, plus app links on phones ---------- */
  var CONNECT_LABEL = '<span class="wlong">Connect wallet</span><span class="wshort">Wallet</span>';
  var W = (function () {
    var wallets = [], provider = null, account = null, info = null, listeners = [];
    var KEY = 'avio.wallet';
    var short = function (a) { return a.slice(0, 6) + '…' + a.slice(-4); };
    var safeIcon = function (u) { return typeof u === 'string' && /^data:image\/(png|jpeg|webp|gif|svg\+xml)[;,]/i.test(u) ? u : ''; };
    window.addEventListener('eip6963:announceProvider', function (e) {
      var d = e.detail;
      if (!d || !d.info || !d.provider) return;
      if (wallets.some(function (w) { return w.info.uuid === d.info.uuid; })) return;
      wallets.push({ info: d.info, provider: d.provider });
      var d = document.getElementById('wdlg');
      if (d && !d.hidden) renderList();
    });
    window.dispatchEvent(new Event('eip6963:requestProvider'));

    function all() {
      var list = wallets.slice();
      // older wallets only inject window.ethereum
      if (!list.length && window.ethereum) list.push({ info: { uuid: 'injected', rdns: 'injected', name: window.ethereum.isMetaMask ? 'MetaMask' : window.ethereum.isCoinbaseWallet ? 'Coinbase Wallet' : 'Browser wallet', icon: '' }, provider: window.ethereum });
      return list;
    }
    function emit() {
      var b = document.getElementById('wbtn');
      if (b) { b.innerHTML = account ? '<i class="wdot"></i>' + short(account) : CONNECT_LABEL; b.classList.toggle('on', !!account); }
      listeners.forEach(function (fn) { try { fn(account); } catch (e) {} });
      window.dispatchEvent(new CustomEvent('avio:wallet', { detail: { account: account } }));
    }
    function watch(p) {
      if (!p || !p.on) return;
      p.on('accountsChanged', function (a) { account = a && a[0] ? a[0] : null; if (!account) localStorage.removeItem(KEY); emit(); });
    }
    function use(w, accs) {
      provider = w.provider; info = w.info; account = accs[0];
      localStorage.setItem(KEY, w.info.rdns || w.info.uuid);
      watch(provider); emit();
      return account;
    }

    var dlg = document.createElement('div');
    dlg.id = 'wdlg'; dlg.hidden = true; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-label', 'Connect a wallet');
    dlg.innerHTML = '<div class="wbox"><div class="wh"><b>Connect a wallet</b><button type="button" class="wx" aria-label="Close">×</button></div>' +
      '<div class="wl" id="wl"></div><p class="werr" id="werr" role="alert"></p>' +
      '<div class="wapp" id="wapp"></div>' +
      '<p class="wnote">Avio never sees your keys. You approve every connection and every transaction in your wallet.</p></div>';
    document.body.appendChild(dlg);
    var pending = null;
    function close(err) { dlg.hidden = true; if (pending) { pending.reject(err || new Error('No wallet was chosen.')); pending = null; } }
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('.wx')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !dlg.hidden) close(); });

    // ---------- Privy (email, social, WalletConnect), loaded on demand ----------
    var PRIVY = (window.AVIO || {}).privyAppId || '';
    var privyMod = null;
    function loadPrivy() {
      if (!privyMod) {
        privyMod = import('/js/lp/privy.js').then(function (m) {
          return m.start(PRIVY, function (w) {
            if (w) {
              use({ provider: w.provider, info: { uuid: 'privy', rdns: 'privy', name: w.name || 'Privy', icon: w.icon || '' } }, [w.address]);
              dlg.hidden = true;
              if (pending) { pending.resolve(account); pending = null; }
            } else if (info && info.rdns === 'privy') {
              account = null; provider = null; info = null; localStorage.removeItem(KEY); emit();
            }
          }, function (err) {
            if (pending && !account) { pending.reject(err || new Error('Login closed.')); pending = null; }
          }).then(function () { return m; });
        });
        privyMod.catch(function () { privyMod = null; });
      }
      return privyMod;
    }

    function renderList() {
      var list = all(), here = location.host + location.pathname + location.search;
      document.getElementById('werr').textContent = '';
      document.getElementById('wl').innerHTML = (PRIVY ? '<button type="button" class="wopt wprivy" id="wprivy"><span class="wph">@</span><span>Email or social login</span><i>Privy</i></button>' : '') + (list.length ? list.map(function (w, i) {
        var ic = safeIcon(w.info.icon);
        return '<button type="button" class="wopt" data-i="' + i + '">' + (ic ? '<img src="' + esc(ic) + '" alt="">' : '<span class="wph">' + esc((w.info.name || '?').slice(0, 1)) + '</span>') + '<span>' + esc(w.info.name || 'Wallet') + '</span><i>Detected</i></button>';
      }).join('') : '<p class="wnone">No browser wallet found on this device.</p>');
      var pb = document.getElementById('wprivy');
      if (pb) pb.addEventListener('click', function () {
        pb.classList.add('busy');
        loadPrivy().then(function (m) { dlg.hidden = true; pb.classList.remove('busy'); return m.login(); }).catch(function (err) {
          pb.classList.remove('busy'); dlg.hidden = false;
          document.getElementById('werr').textContent = 'Could not open Privy: ' + ((err && err.message) || 'unknown error');
        });
      });
      // open this page inside a wallet app (phones), or install one
      var mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      var links = mobile ? [
        ['MetaMask', 'https://metamask.app.link/dapp/' + here],
        ['Coinbase Wallet', 'https://go.cb-w.com/dapp?cb_url=' + encodeURIComponent(location.href)],
        ['Trust Wallet', 'https://link.trustwallet.com/open_url?coin_id=60&url=' + encodeURIComponent(location.href)],
        ['OKX Wallet', 'okx://wallet/dapp/url?dappUrl=' + encodeURIComponent(location.href)]
      ] : [
        ['MetaMask', 'https://metamask.io/download/'],
        ['Rabby', 'https://rabby.io/'],
        ['Coinbase Wallet', 'https://www.coinbase.com/wallet/downloads'],
        ['Kraken Wallet', 'https://www.kraken.com/wallet']
      ];
      document.getElementById('wapp').innerHTML = '<span>' + (mobile ? 'Open this page in a wallet app' : (list.length ? 'Other wallets' : 'Get a wallet')) + '</span><div>' +
        links.map(function (l) { return '<a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + ' ↗</a>'; }).join('') + '</div>';
      [].forEach.call(document.querySelectorAll('#wl .wopt[data-i]'), function (b) {
        b.addEventListener('click', function () {
          var w = list[+b.getAttribute('data-i')];
          b.classList.add('busy');
          w.provider.request({ method: 'eth_requestAccounts' }).then(function (accs) {
            if (!accs || !accs[0]) throw new Error('The wallet returned no account.');
            use(w, accs); dlg.hidden = true;
            if (pending) { pending.resolve(account); pending = null; }
          }).catch(function (err) {
            b.classList.remove('busy');
            document.getElementById('werr').textContent = err && err.code === 4001 ? 'Connection request rejected in the wallet.' : (err && err.message) || 'Could not connect.';
          });
        });
      });
    }

    // account menu once connected
    var menu = document.createElement('div');
    menu.id = 'wmenu'; menu.hidden = true;
    document.body.appendChild(menu);
    function openMenu() {
      menu.innerHTML = '<div class="wmh">' + (safeIcon(info && info.icon) ? '<img src="' + esc(safeIcon(info.icon)) + '" alt="">' : '') + '<b>' + short(account) + '</b><small>' + esc((info && info.name) || 'Wallet') + '</small></div>' +
        '<button type="button" data-a="copy">Copy address</button><a href="portfolio.html">Portfolio</a><a href="search.html?q=' + account + '">Look up in Search</a><button type="button" data-a="off">Disconnect</button>';
      menu.hidden = false;
      menu.querySelector('[data-a=copy]').addEventListener('click', function (e) { navigator.clipboard && navigator.clipboard.writeText(account); e.target.textContent = 'Copied'; });
      menu.querySelector('[data-a=off]').addEventListener('click', function () { api.disconnect(); menu.hidden = true; });
    }
    document.addEventListener('click', function (e) { if (!menu.hidden && !e.target.closest('#wmenu') && !e.target.closest('#wbtn')) menu.hidden = true; });

    var api = {
      connect: function () {
        if (account) return Promise.resolve(account);
        return new Promise(function (resolve, reject) {
          if (pending) pending.reject(new Error('Replaced by a new request.'));
          pending = { resolve: resolve, reject: reject };
          window.dispatchEvent(new Event('eip6963:requestProvider'));
          var picker = function () { renderList(); dlg.hidden = false; };
          if (!PRIVY) return picker();
          // Privy shows wallets (browser, mobile via WalletConnect) and email in one window
          var b = document.getElementById('wbtn'); if (b) b.classList.add('busy');
          loadPrivy().then(function (m) { if (b) b.classList.remove('busy'); return m.login(); })
            .catch(function () { if (b) b.classList.remove('busy'); picker(); }); // Privy unavailable: our own wallet list
        });
      },
      disconnect: function () {
        if (info && info.rdns === 'privy' && privyMod) privyMod.then(function (m) { m.logout(); }).catch(function () {});
        try { provider && provider.request && provider.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] }).catch(function () {}); } catch (e) {}
        account = null; provider = null; info = null; localStorage.removeItem(KEY); emit();
      },
      getProvider: function () { return provider; },
      getAccount: function () { return account; },
      onChange: function (fn) { listeners.push(fn); },
      // reconnect silently to the wallet used last time, if it still trusts this site
      ready: new Promise(function (resolve) {
        var want = localStorage.getItem(KEY);
        if (!want) return resolve(null);
        if (want === 'privy') {
          if (!PRIVY) return resolve(null);
          // Privy restores its own session; wait briefly for it to hand over the wallet
          var t = setTimeout(function () { resolve(account); }, 8000);
          loadPrivy().then(function () {
            var n = 0, iv = setInterval(function () { if (account || ++n > 30) { clearInterval(iv); clearTimeout(t); resolve(account); } }, 200);
          }).catch(function () { clearTimeout(t); resolve(null); });
          return;
        }
        setTimeout(function () {
          var w = all().filter(function (x) { return (x.info.rdns || x.info.uuid) === want || (want === 'injected' && x.info.uuid === 'injected'); })[0];
          if (!w) return resolve(null);
          w.provider.request({ method: 'eth_accounts' }).then(function (accs) { if (accs && accs[0]) use(w, accs); resolve(account); }).catch(function () { resolve(null); });
        }, 250);
      })
    };
    var wb = document.getElementById('wbtn');
    if (wb) wb.addEventListener('click', function () { if (account) { menu.hidden ? openMenu() : (menu.hidden = true); } else api.connect().catch(function () {}); });
    return api;
  })();
  window.AvioWallet = W;

  /* ---------- footer ---------- */
  var foot = document.getElementById('foot');
  if (foot) {
    foot.className = 'foot';
    foot.innerHTML = '<div class="in"><div class="about">' + MARK +
      '<p>Launch on Ink with liquidity locked for good. Check anything on-chain with Avio.</p>' +
      '<div data-cp="endpoint"></div><div data-cp="token"></div><div data-cp="tokenbase"></div>' +
      '<a class="l" href="' + esc(cfg.x) + '" target="_blank" rel="noopener">@' + esc(cfg.xHandle) + ' on X</a>' +
      '<a class="l" href="' + esc(cfg.github) + '" target="_blank" rel="noopener">Source code on GitHub</a>' +
      '<a class="l" href="mailto:' + esc(cfg.email) + '">' + esc(cfg.email) + '</a></div>' +
      '<div class="cols">' + MENU.map(function (m) {
        return '<div><span>' + m.t + '</span>' + m.l.map(function (x) { return '<a href="' + x[0] + '">' + x[1] + '</a>'; }).join('') + '</div>';
      }).join('') + '</div></div>' +
      '<div class="base"><span>© ' + new Date().getFullYear() + ' Avio Protocol</span><span>Launch on Ink · liquidity locked · you sign every transaction</span></div>';
  }

  /* ---------- copy fields: endpoint + token CA ---------- */
  [].forEach.call(document.querySelectorAll('[data-cp]'), function (el) {
    var kind = el.getAttribute('data-cp'), label, val, shown;
    // no contract address yet: hide the token field entirely
    if ((kind === 'token' && !cfg.tokenCA) || (kind === 'tokenbase' && !cfg.tokenBaseCA)) { el.remove(); return; }
    var explorer = '';
    if (kind === 'endpoint') { label = 'Endpoint · MCP'; val = cfg.endpoint; }
    else if (kind === 'tokenbase') { label = '$AVIO · CA · Base'; val = cfg.tokenBaseCA; explorer = val ? cfg.tokenBaseExplorer : ''; }
    else { label = '$AVIO · CA · ' + (cfg.tokenChain || ''); val = cfg.tokenCA; explorer = cfg.tokenExplorer; }
    shown = val || 'Coming soon';
    el.className = 'cp';
    el.innerHTML = '<span>' + esc(label) + '</span><button type="button"' + (val ? ' data-copy="' + esc(val) + '"' : ' disabled') +
      ' aria-label="Copy ' + esc(label) + '"><code>' + esc(shown) + '</code><i>' + (val ? 'Copy' : '—') + '</i></button>' +
      (kind === 'token' && val ? '<a class="cpx" href="token.html?t=' + esc(val) + '">Chart &amp; trade →</a> ' : '') +
      (explorer ? '<a class="cpx" href="' + esc(explorer) + '" target="_blank" rel="noopener">View on explorer ↗</a>' : '');
    if (!val) el.className += ' soon';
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

  // launchpad status lines on the home page
  [].forEach.call(document.querySelectorAll('[data-lp-status]'), function (el) {
    var live = cfg.launchpad && !cfg.launchpad.locked && /^0x[0-9a-fA-F]{40}$/.test(cfg.launchpad.address || '');
    el.className = 'lpstat ' + (live ? 'live' : 'soon');
    el.innerHTML = live ? '<i></i>Live on Ink · <a href="launch.html">launch now</a>' : '<i></i>Opening soon on Ink · <a href="launch.html">see how it works</a>';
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
