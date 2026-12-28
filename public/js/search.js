/* Avio Protocol — Search: paste an address or tx hash, the agent picks the network,
   runs read-only MCP tools through the public endpoint and renders a report.
   It follows fixed rules; it never guesses, signs or sends anything. */
(function () {
  'use strict';
  var cfg = window.AVIO || {};
  var EVM = [['robinhood', 'Robinhood Chain'], ['base', 'Base'], ['bnb', 'BNB Chain'], ['ink', 'Ink']];
  var NAME = { robinhood: 'Robinhood Chain', base: 'Base', bnb: 'BNB Chain', ink: 'Ink', solana: 'Solana' };
  var form = document.getElementById('agf'), q = document.getElementById('agq'), net = document.getElementById('agn');
  var log = document.getElementById('log'), hint = document.getElementById('hint');
  var busy = false, rpcId = 0;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function short(a) { a = String(a || ''); return a.length > 18 ? a.slice(0, 8) + '…' + a.slice(-6) : a; }
  function num(s) {
    if (s == null) return '—';
    var p = String(s).split('.'), i = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var d = p[1] ? p[1].slice(0, 4).replace(/0+$/, '') : '';
    return d ? i + '.' + d : i;
  }

  /* ---------- MCP call through the public endpoint ---------- */
  function call(name, args) {
    var t0 = performance.now();
    return fetch(cfg.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name: name, arguments: args } })
    }).then(function (r) {
      if (r.status === 429) throw new Error('Too many requests — wait a few seconds and try again.');
      return r.json();
    }).then(function (j) {
      var ms = Math.round(performance.now() - t0);
      if (j.error) throw new Error(j.error.message);
      var text = j.result.content[0].text;
      var rec = { tool: name, args: args, ms: ms, ok: !j.result.isError, text: text };
      if (!rec.ok) { rec.error = text.replace(/^Error:\s*/, ''); return rec; }
      rec.data = JSON.parse(text);
      return rec;
    });
  }

  /* ---------- rendering ---------- */
  function entry(query) {
    var el = document.createElement('article');
    el.className = 'run';
    el.innerHTML = '<div class="qline"><span>›</span><code>' + esc(query) + '</code></div><ol class="steps2"></ol><div class="out"></div><div class="calls"></div>';
    log.insertBefore(el, log.firstChild);
    return el;
  }
  function step(el, text) {
    var li = document.createElement('li'); li.innerHTML = text; el.querySelector('.steps2').appendChild(li); return li;
  }
  function done(li, ok) { li.classList.add(ok === false ? 'bad' : 'ok'); }
  function addCalls(el, recs) {
    var box = el.querySelector('.calls');
    recs.forEach(function (r) {
      var d = document.createElement('details');
      d.innerHTML = '<summary><b>' + esc(r.tool) + '</b> · ' + esc(NAME[r.args.network] || r.args.network) +
        ' · ' + r.ms + ' ms' + (r.ok ? '' : ' · <span class="e">error</span>') + '</summary><pre>' +
        esc(r.ok ? JSON.stringify(r.data, null, 2) : r.text) + '</pre>';
      box.appendChild(d);
    });
  }
  function row(k, v, cls) { return '<div class="rr"><span>' + esc(k) + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + v + '</b></div>'; }
  function link(url, text) { return url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(text || 'View on explorer') + ' ↗</a>' : ''; }
  function card(title, sub, body, foot) {
    return '<div class="rep"><div class="rh"><h3>' + title + '</h3><span>' + sub + '</span></div>' + body + (foot ? '<div class="rf">' + foot + '</div>' : '') + '</div>';
  }

  /* fixed rules that turn tool output into plain-language findings */
  function evmFindings(info, audit) {
    var f = [], p = (audit && audit.functionsFound) || {}, proxy = (audit && audit.proxy) || null;
    if (p.mint) f.push(['warn', 'The owner can mint new tokens', p.mint.join(', ')]);
    if (p.pause) f.push(['warn', 'Transfers can be paused', p.pause.join(', ')]);
    if (p.blacklist) f.push(['warn', 'Wallets can be blacklisted', p.blacklist.join(', ')]);
    if (p.fees) f.push(['warn', 'Fees can be changed', p.fees.join(', ')]);
    if (p.limits) f.push(['warn', 'Trading or wallet limits can be changed', p.limits.join(', ')]);
    if (p.upgrade || proxy) f.push(['warn', 'The contract is upgradeable — its code can change', proxy ? proxy.standard + ' proxy' : p.upgrade.join(', ')]);
    var owner = info ? info.owner : audit && audit.owner;
    var renounced = info ? info.ownerRenounced : audit && audit.ownerRenounced;
    if (renounced === true) f.push(['good', 'Ownership is renounced', 'owner() returns the zero address']);
    else if (owner) f.push(['info', 'The contract has an owner', short(owner)]);
    if (!f.some(function (x) { return x[0] === 'warn'; })) f.push(['good', 'No common admin functions found', 'mint, pause, blacklist, fees, limits, upgrade']);
    return f;
  }
  function findingsHtml(f) {
    return '<ul class="fd">' + f.map(function (x) {
      return '<li class="' + x[0] + '"><i>' + (x[0] === 'warn' ? '!' : x[0] === 'good' ? '✓' : 'i') + '</i><div><b>' + esc(x[1]) + '</b><small>' + esc(x[2]) + '</small></div></li>';
    }).join('') + '</ul><p class="disc">Heuristic from contract bytecode, not an audit. Always do your own research.</p>';
  }

  /* ---------- flows ---------- */
  function evmAddress(el, addr, only) {
    var nets = only ? EVM.filter(function (n) { return n[0] === only; }) : EVM;
    var s1 = step(el, 'Looking for <code>' + esc(short(addr)) + '</code> on ' + nets.map(function (n) { return n[1]; }).join(', ') + '…');
    return Promise.all(nets.map(function (n) { return call('inspect_address', { network: n[0], address: addr }).catch(function (e) { return { tool: 'inspect_address', args: { network: n[0] }, ms: 0, ok: false, text: e.message, error: e.message }; }); }))
      .then(function (recs) {
        addCalls(el, recs);
        var contracts = recs.filter(function (r) { return r.ok && r.data.isContract; });
        var errors = recs.filter(function (r) { return !r.ok; });
        if (!contracts.length) {
          if (errors.length === recs.length) { done(s1, false); throw new Error(errors[0].error); }
          s1.innerHTML += ' no contract code found — this is a wallet.'; done(s1);
          return walletEvm(el, addr, recs.filter(function (r) { return r.ok; }).map(function (r) { return r.args.network; }));
        }
        s1.innerHTML += ' contract found on ' + contracts.map(function (r) { return NAME[r.args.network]; }).join(', ') + '.'; done(s1);
        return contracts.reduce(function (p, r) { return p.then(function () { return tokenReport(el, addr, r.args.network, r.data); }); }, Promise.resolve());
      });
  }

  /* ---------- Avio Score: fixed, transparent rules; every deduction is listed ---------- */
  function score(kind, audit, sol, h) {
    var pts = 100, why = [];
    function minus(n, text) { pts -= n; why.push([-n, text]); }
    if (kind === 'evm') {
      var p = (audit && audit.functionsFound) || {};
      if (p.mint) minus(25, 'Owner can mint new tokens');
      if (p.blacklist) minus(15, 'Wallets can be blacklisted');
      if (p.pause) minus(10, 'Transfers can be paused');
      if (p.fees) minus(10, 'Fees can be changed');
      if (p.limits) minus(10, 'Trading or wallet limits can be changed');
      if (p.upgrade || (audit && audit.proxy)) minus(15, 'Contract is upgradeable');
      if (audit && audit.owner && !audit.ownerRenounced) minus(5, 'Has an active owner');
    } else if (sol) {
      if (sol.canMintMore) minus(25, 'Mint authority can create more tokens');
      if (sol.canFreezeAccounts) minus(20, 'Freeze authority can freeze accounts');
    }
    if (h) {
      var lw = h.largestWalletPercent || 0, tw = h.top10WalletsPercent || 0;
      if (lw > 20) minus(20, 'Largest wallet holds ' + lw.toFixed(1) + '% of supply');
      else if (lw > 10) minus(10, 'Largest wallet holds ' + lw.toFixed(1) + '% of supply');
      else if (lw > 5) minus(5, 'Largest wallet holds ' + lw.toFixed(1) + '% of supply');
      if (tw > 60) minus(15, 'Top 10 wallets hold ' + tw.toFixed(1) + '%');
      else if (tw > 40) minus(8, 'Top 10 wallets hold ' + tw.toFixed(1) + '%');
      if (h.holderCount != null) {
        if (h.holderCount < 50) minus(10, 'Only ' + h.holderCount + ' holders');
        else if (h.holderCount < 200) minus(5, h.holderCount + ' holders — still early');
      }
    }
    pts = Math.max(0, Math.min(100, pts));
    return { pts: pts, why: why, grade: pts >= 80 ? ['g', 'Few risk signals'] : pts >= 50 ? ['w', 'Some risk signals'] : ['e', 'Many risk signals'] };
  }
  function scoreHtml(sc, holdersIncluded) {
    return '<div class="score ' + sc.grade[0] + '"><div class="sn"><b>' + sc.pts + '</b><span>/100</span></div>' +
      '<div class="sd"><small>Avio Score</small><strong>' + sc.grade[1] + '</strong><div class="sb"><i style="width:' + sc.pts + '%"></i></div>' +
      (sc.why.length ? '<ul>' + sc.why.map(function (w) { return '<li><em>' + w[0] + '</em>' + esc(w[1]) + '</li>'; }).join('') + '</ul>' : '<ul><li><em>0</em>No deductions</li></ul>') +
      '<p>Rule-based from on-chain data' + (holdersIncluded ? '' : ' — holder data unavailable, not included') + '. Not financial advice.</p></div></div>';
  }
  function holdersHtml(h, explorerBase) {
    if (!h) return '';
    var rows = h.topHolders.map(function (x) {
      var tag = x.isBurn ? '<span class="tg b">burn</span>' : x.isContract ? '<span class="tg c">contract</span>' : '';
      var a = x.address ? (explorerBase ? '<a href="' + esc(explorerBase + x.address) + '" target="_blank" rel="noopener">' + esc(short(x.address)) + '</a>' : '<small>' + esc(short(x.address)) + '</small>') : '<small>' + esc(short(x.tokenAccount)) + '</small>';
      return '<div class="hr"><span class="hn">' + x.rank + '</span><span class="ha">' + a + (x.label ? ' <small>' + esc(x.label) + '</small>' : '') + tag + '</span>' +
        '<span class="hp"><i style="width:' + Math.min(100, x.percent || 0) + '%"></i><b>' + (x.percent != null ? x.percent.toFixed(2) + '%' : '—') + '</b></span></div>';
    }).join('');
    return '<div class="hold"><div class="hh"><span>Holders</span>' +
      '<div class="hs"><div><b>' + (h.holderCount != null ? num(h.holderCount) : '—') + '</b><small>holders</small></div>' +
      '<div><b>' + (h.largestWalletPercent != null ? h.largestWalletPercent.toFixed(2) + '%' : '—') + '</b><small>largest wallet</small></div>' +
      '<div><b>' + (h.top10WalletsPercent != null ? h.top10WalletsPercent.toFixed(2) + '%' : '—') + '</b><small>top 10 wallets</small></div>' +
      (h.burnedPercent != null ? '<div><b>' + h.burnedPercent.toFixed(2) + '%</b><small>burned</small></div>' : '') + '</div></div>' +
      '<div class="ht">' + rows + '</div><p class="disc">Source: ' + esc(h.source) + '. Wallet figures exclude burn addresses and contracts (pools, vaults).' +
      (h.note ? ' ' + esc(h.note) : '') + '</p></div>';
  }

  function tokenReport(el, addr, n, inspect) {
    var s = step(el, 'Reading the token, its holders and admin powers on ' + esc(NAME[n]) + '…');
    return Promise.all([call('get_token_info', { network: n, token: addr }), call('audit_admin_powers', { network: n, address: addr }),
      call('get_token_holders', { network: n, token: addr, limit: 10 })])
      .then(function (r) {
        addCalls(el, r); done(s);
        var info = r[0].ok ? r[0].data : null, audit = r[1].ok ? r[1].data : null, h = r[2].ok ? r[2].data : null;
        var title = info && (info.name || info.symbol) ? esc(info.name || '') + (info.symbol ? ' <em>$' + esc(info.symbol) + '</em>' : '') : 'Contract';
        var body = info ? scoreHtml(score('evm', audit, null, h), !!h) : '';
        if (info) {
          body += row('Total supply', num(info.totalSupply) + (info.symbol ? ' ' + esc(info.symbol) : ''));
          body += row('Holders', h && h.holderCount != null ? num(h.holderCount) : '<span class="m">' + esc(r[2].ok ? '—' : r[2].error) + '</span>');
          body += row('Burned (dead + zero address)', num(info.burned));
          body += row('Decimals', esc(info.decimals));
        } else {
          body += row('Token', 'Not an ERC-20 token (no standard token functions)');
        }
        body += row('Owner', info && info.owner ? esc(short(info.owner)) : audit && audit.owner ? esc(short(audit.owner)) : 'none exposed');
        body += row('Proxy', inspect.proxy ? esc(inspect.proxy.standard) + ' → ' + esc(short(inspect.proxy.implementation)) : 'No — code cannot be swapped', inspect.proxy ? 'w' : 'g');
        body += row('Bytecode', num(inspect.bytecodeBytes) + ' bytes');
        body += row('Address', '<code>' + esc(addr) + '</code>');
        body += findingsHtml(evmFindings(info, audit));
        var exp = info && info.explorer ? new URL(info.explorer).origin + '/address/' : null;
        body += holdersHtml(h, exp);
        el.querySelector('.out').insertAdjacentHTML('beforeend',
          card(title, esc(NAME[n]), body, link(info ? info.explorer : inspect.explorer)));
      });
  }


  function walletEvm(el, addr, nets) {
    // if official token addresses are configured, show the wallet's balance of them too
    var avioNets = [['robinhood', cfg.tokenCA], ['base', cfg.tokenBaseCA]].filter(function (a) { return a[1] && nets.indexOf(a[0]) >= 0; });
    var s = step(el, 'Reading native balances' + (avioNets.length ? ' and the $AVIO balance' : '') + '…');
    var jobs = nets.map(function (n) { return call('get_balance', { network: n, address: addr }); });
    avioNets.forEach(function (a) { jobs.push(call('get_token_balance', { network: a[0], token: a[1], holder: addr })); });
    return Promise.all(jobs).then(function (recs) {
      addCalls(el, recs); done(s);
      var avio = recs.splice(nets.length);
      var body = avio.map(function (r) {
        return row('$AVIO · ' + NAME[r.args.network], r.ok ? num(r.data.balance) + ' AVIO' : '<span class="e">' + esc(r.error) + '</span>');
      }).join('');
      body += recs.map(function (r) {
        return r.ok ? row(NAME[r.args.network], num(r.data.balance) + ' ' + esc(r.data.symbol)) : row(NAME[r.args.network], '<span class="e">' + esc(r.error) + '</span>');
      }).join('');
      body += row('Address', '<code>' + esc(addr) + '</code>');
      body += '<p class="disc">Token balances need the token address: paste a token contract to read its details.</p>';
      el.querySelector('.out').insertAdjacentHTML('beforeend', card('Wallet', 'Balances', body));
    });
  }

  function evmTx(el, hash, only) {
    var nets = only ? EVM.filter(function (n) { return n[0] === only; }) : EVM;
    var s = step(el, 'Looking for the transaction on ' + nets.map(function (n) { return n[1]; }).join(', ') + '…');
    return Promise.all(nets.map(function (n) { return call('get_transaction', { network: n[0], hash: hash }).catch(function (e) { return { tool: 'get_transaction', args: { network: n[0] }, ms: 0, ok: false, text: e.message, error: e.message }; }); }))
      .then(function (recs) {
        addCalls(el, recs);
        var hit = recs.filter(function (r) { return r.ok; })[0];
        if (!hit) { done(s, false); throw new Error('Transaction not found on ' + nets.map(function (n) { return n[1]; }).join(', ') + '.'); }
        s.innerHTML += ' found on ' + esc(NAME[hit.args.network]) + '.'; done(s);
        txCard(el, hit.data, NAME[hit.args.network]);
      });
  }

  function txCard(el, t, netName) {
    var st = t.status === 'success' ? '<span class="g">✓ success</span>' : t.status === 'pending' ? 'pending' : '<span class="e">✕ ' + esc(t.status) + '</span>';
    var body = row('Status', st) + row('Block / slot', esc(t.block || t.slot || '—'));
    if (t.from) body += row('From', '<code>' + esc(short(t.from)) + '</code>');
    if (t.to) body += row('To', '<code>' + esc(short(t.to)) + '</code>');
    if (t.feePayer) body += row('Fee payer', '<code>' + esc(short(t.feePayer)) + '</code>');
    if (t.value) body += row('Value', esc(t.value));
    if (t.fee) body += row('Fee', esc(t.fee));
    var tr = t.tokenTransfers || t.tokenChanges || [];
    if (tr.length) {
      body += '<div class="tt"><span>Token movements</span>' + tr.slice(0, 8).map(function (x) {
        return x.amount != null
          ? '<div><b>' + num(x.amount) + ' ' + esc(x.symbol || short(x.token)) + '</b><small>' + esc(short(x.from)) + ' → ' + esc(short(x.to)) + '</small></div>'
          : '<div><b>' + esc(x.change) + '</b><small>' + esc(short(x.mint)) + ' · ' + esc(short(x.owner)) + '</small></div>';
      }).join('') + (tr.length > 8 ? '<small>+' + (tr.length - 8) + ' more</small>' : '') + '</div>';
    }
    el.querySelector('.out').insertAdjacentHTML('beforeend', card('Transaction', esc(netName), body, link(t.explorer)));
  }

  function solAddress(el, addr) {
    var s = step(el, 'Inspecting the account on Solana…');
    return call('inspect_address', { network: 'solana', address: addr }).then(function (r) {
      addCalls(el, [r]);
      if (!r.ok) { done(s, false); throw new Error(r.error); }
      if (!r.data.exists) { done(s, false); throw new Error('This account does not exist on Solana.'); }
      s.innerHTML += ' ' + esc(r.data.kind) + '.'; done(s);
      if (r.data.kind === 'data account') {
        var s2 = step(el, 'Reading it as an SPL token mint…');
        return Promise.all([call('get_token_info', { network: 'solana', token: addr }), call('get_token_holders', { network: 'solana', token: addr, limit: 10 })]).then(function (rr) {
          addCalls(el, rr);
          if (!rr[0].ok) { done(s2, false); return solWallet(el, addr); }
          done(s2);
          var i = rr[0].data, h = rr[1].ok ? rr[1].data : null, f = [];
          f.push(i.canMintMore ? ['warn', 'The mint authority can create more tokens', short(i.mintAuthority)] : ['good', 'Mint authority is revoked', 'supply is fixed']);
          f.push(i.canFreezeAccounts ? ['warn', 'Accounts can be frozen', short(i.freezeAuthority)] : ['good', 'Freeze authority is revoked', 'no account can be frozen']);
          var body = scoreHtml(score('sol', null, i, h), !!h) + row('Total supply', num(i.totalSupply)) +
            row('Holders', h ? 'top accounts below' : '<span class="m">' + esc(rr[1].error) + '</span>') +
            row('Decimals', esc(i.decimals)) + row('Program', esc(i.program)) + row('Mint', '<code>' + esc(addr) + '</code>') + findingsHtml(f) +
            holdersHtml(h, 'https://solscan.io/account/');
          el.querySelector('.out').insertAdjacentHTML('beforeend', card('SPL token', 'Solana', body, link(i.explorer)));
        });
      }
      return solWallet(el, addr);
    });
  }
  function solWallet(el, addr) {
    var s = step(el, 'Reading the SOL balance…');
    return call('get_balance', { network: 'solana', address: addr }).then(function (r) {
      addCalls(el, [r]); done(s, r.ok);
      if (!r.ok) throw new Error(r.error);
      el.querySelector('.out').insertAdjacentHTML('beforeend', card('Wallet', 'Solana',
        row('Balance', num(r.data.balance) + ' SOL') + row('Address', '<code>' + esc(addr) + '</code>'), link(r.data.explorer)));
    });
  }
  function solTx(el, sig) {
    var s = step(el, 'Looking up the transaction on Solana…');
    return call('get_transaction', { network: 'solana', hash: sig }).then(function (r) {
      addCalls(el, [r]); done(s, r.ok);
      if (!r.ok) throw new Error(r.error);
      txCard(el, r.data, 'Solana');
    });
  }

  /* ---------- input → flow ---------- */
  function run(raw, only) {
    raw = String(raw || '').trim();
    if (!raw || busy) return;
    var m, flow;
    if (/^\$?avio$/i.test(raw) && cfg.tokenCA) { raw = cfg.tokenCA; only = only || 'robinhood'; }
    if ((m = raw.match(/0x[0-9a-fA-F]{64}/))) flow = function (el) { return evmTx(el, m[0], only && only !== 'solana' ? only : null); };
    else if ((m = raw.match(/0x[0-9a-fA-F]{40}/))) flow = function (el) { return evmAddress(el, m[0], only && only !== 'solana' ? only : null); };
    else if ((m = raw.match(/\b[1-9A-HJ-NP-Za-km-z]{64,90}\b/))) flow = function (el) { return solTx(el, m[0]); };
    else if ((m = raw.match(/\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/))) flow = function (el) { return solAddress(el, m[0]); };
    else { hint.textContent = 'That does not look like an address or a transaction hash. EVM addresses start with 0x and have 40 hex characters.'; hint.className = 'hint e'; return; }
    hint.className = 'hint'; hint.textContent = 'Running read-only tools through ' + cfg.endpoint;
    busy = true; form.classList.add('busy');
    var el = entry(raw);
    try { history.replaceState(null, '', '?q=' + encodeURIComponent(m[0]) + (only ? '&network=' + only : '')); } catch (e) { /* file:// */ }
    flow(el).catch(function (e) {
      el.querySelector('.out').insertAdjacentHTML('beforeend', '<div class="rep err"><b>Could not finish</b><p>' + esc(e.message || e) + '</p></div>');
    }).then(function () {
      busy = false; form.classList.remove('busy');
      hint.textContent = 'Done. Every tool call and its raw JSON is listed under the report.';
    });
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); run(q.value, net.value || null); });
  document.getElementById('try').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-q]'); if (!b) return;
    q.value = b.getAttribute('data-q'); net.value = b.getAttribute('data-n') || '';
    run(q.value, net.value || null);
  });
  // deep link: search.html?q=0x…&network=robinhood
  var u = new URLSearchParams(location.search);
  if (u.get('q')) { q.value = u.get('q'); if (u.get('network')) net.value = u.get('network'); run(q.value, net.value || null); }
})();
