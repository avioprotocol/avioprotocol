// Launch page: create a token and its pool, with an optional on-chain logo.
import { parseEther, formatEther, decodeEventLog, toHex } from 'viem';
import { cfg, tokenUrl, PAD, SUPPLY, MAX_LOGO, PLATFORM_FEE_BPS, pct, padAbi, pub, $, esc, short, eth, tok, report, link, row, errText,
  allLaunches, withMarket, avatar, fillLogos, ago, connect, getAccount, getWallet, onAccountChange, eagerConnect } from './lib.js';

let fee = 0n, logoBytes = null;
const START_MCAP = 2n * 10n ** 18n; // fixed in the contract

function toWei(v) { try { return v.trim() === '' ? 0n : parseEther(v.trim()); } catch { return null; } }

function readForm() {
  const name = $('lname').value.trim(), symbol = $('lsym').value.trim().toUpperCase();
  const pool = START_MCAP, dev = toWei($('ldev').value);
  const feeBps = Math.round(Number($('lfeepct').value) * 100);
  const errs = [];
  if (!(feeBps >= 100 && feeBps <= 1000)) errs.push('Trading fee: 1% to 10%.');
  const desc = $('ldesc').value.trim();
  const links = { website: $('lweb').value.trim(), x: $('lx').value.trim(), telegram: $('ltg').value.trim() };
  const hostOk = { website: null, x: ['x.com', 'twitter.com'], telegram: ['t.me', 'telegram.me'] };
  for (const [k, v] of Object.entries(links)) {
    if (!v) continue;
    let ok = false;
    try { const u = new URL(v); ok = u.protocol === 'https:' && (!hostOk[k] || hostOk[k].includes(u.hostname.replace(/^www\./, ''))); } catch { /* bad url */ }
    if (!ok) errs.push((k === 'x' ? 'X' : k[0].toUpperCase() + k.slice(1)) + ' link must be an https:// address' + (hostOk[k] ? ' on ' + hostOk[k][0] : '') + '.');
  }
  const infoObj = {};
  if (desc) infoObj.description = desc;
  for (const [k, v] of Object.entries(links)) if (v) infoObj[k] = v;
  const info = Object.keys(infoObj).length ? JSON.stringify(infoObj) : '';
  if (new TextEncoder().encode(info).length > 1000) errs.push('Description and links are too long together (max 1,000 bytes).');
  if (!name || new TextEncoder().encode(name).length > 32) errs.push('Name: 1 to 32 characters.');
  if (!symbol || new TextEncoder().encode(symbol).length > 12) errs.push('Symbol: 1 to 12 characters.');
  if (dev === null) errs.push('Creator buy must be a number, like 0.1.');
  else {
    if (dev > pool / 4n) errs.push('Creator buy can be at most 0.5 ETH.');
  }
  return { name, symbol, pool: pool || 0n, dev: dev || 0n, feeBps, info, desc, errs };
}

function updateSummary() {
  const f = readForm();
  const feeOk = f.feeBps >= 100 && f.feeBps <= 1000;
  // full-range liquidity prices like x*y=k; the pool fee comes off the ETH going in
  const net = feeOk ? f.dev - (f.dev * BigInt(f.feeBps)) / 10000n : f.dev;
  const devTokens = net > 0n && f.pool > 0n ? (net * SUPPLY) / (f.pool + net) : 0n;
  $('lfeeval').textContent = feeOk ? pct(f.feeBps) : '—';
  $('lfeesplit').textContent = feeOk ? 'You get ' + pct(f.feeBps - PLATFORM_FEE_BPS) + ' of every buy and sell, platform ' + pct(PLATFORM_FEE_BPS) + '. Paid in ETH.' : '';
  const devPct = devTokens > 0n ? Number((devTokens * 10000n) / SUPPLY) / 100 : 0;
  const total = fee + f.dev;
  $('lsum').innerHTML =
    row('Supply', '1,000,000,000 ' + esc(f.symbol || 'tokens') + ' — all of it goes into the pool') +
    row('Pool', 'Uniswap V4 · whole supply, single-sided · locked forever') +
    row('Starting market cap', '2 ETH (fixed for every launch)') +
    row('Starting price', f.pool > 0n ? (Number(formatEther(f.pool)) / 1e9).toExponential(3) + ' ETH per token' : '—') +
    row('ETH you deposit', 'none') +
    row('Trading fee', feeOk ? pct(f.feeBps) + ' per buy and sell · you ' + pct(f.feeBps - PLATFORM_FEE_BPS) + ', platform ' + pct(PLATFORM_FEE_BPS) : '—') +
    row('Creator buy', f.dev > 0n ? '≈ ' + tok(devTokens) + ' tokens (' + devPct.toFixed(2) + '% of supply)' : 'none') +
    row('Description', f.desc ? f.desc.length + ' characters, stored on-chain' : 'none') +
    row('Logo', logoBytes ? (logoBytes.length / 1000).toFixed(1) + ' KB, stored on-chain' : 'none') +
    row('Launch fee', PAD ? eth(fee, 6) + ' ETH' : 'set at deployment') +
    row('You pay', '<b>' + eth(total, 6) + ' ETH</b>' + (PAD ? '' : ' + launch fee') + ' + gas');
  $('lerr').textContent = f.errs.length && ($('lname').value || $('ldev').value) ? f.errs[0] : '';
  $('lgo').disabled = !PAD || !$('lack').checked || f.errs.length > 0;
  $('lgo').textContent = getAccount() ? '→ Launch token' : '→ Connect wallet';
}

// ---------- logo: crop to a square, shrink, re-encode, keep it under MAX_LOGO bytes ----------
function encode(canvas, type, q) { return new Promise((res) => canvas.toBlob(res, type, q)); }
async function prepareLogo(file) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error('Use a PNG, JPEG, WebP or GIF image.');
  if (file.size > 10_000_000) throw new Error('That image is over 10 MB.');
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  for (const size of [256, 192, 128, 96]) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#0b0912';
    g.fillRect(0, 0, size, size);
    g.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
    for (const [type, q] of [['image/webp', 0.86], ['image/webp', 0.7], ['image/jpeg', 0.85], ['image/jpeg', 0.7]]) {
      const blob = await encode(c, type, q);
      if (!blob || blob.type !== type) continue; // browser cannot encode this type
      if (blob.size <= MAX_LOGO) return new Uint8Array(await blob.arrayBuffer());
    }
  }
  throw new Error('Could not shrink that image under 24 KB. Try a simpler logo.');
}

async function onLogo() {
  const f = $('llogo').files[0];
  $('llogoerr').textContent = '';
  logoBytes = null;
  $('llogoprev').innerHTML = '';
  if (f) {
    try {
      logoBytes = await prepareLogo(f);
      const url = URL.createObjectURL(new Blob([logoBytes]));
      $('llogoprev').innerHTML = '<img src="' + url + '" alt="Logo preview"><span>' + (logoBytes.length / 1000).toFixed(1) + ' KB · 256×256 max</span><button type="button" id="llogox">Remove</button>';
      $('llogox').addEventListener('click', () => { $('llogo').value = ''; onLogo(); });
    } catch (err) { $('llogoerr').textContent = errText(err); $('llogo').value = ''; }
  }
  updateSummary();
}

async function doConnect() {
  try {
    const a = await connect();
    $('lconn').textContent = short(a);
    $('lconn').classList.add('on');
  } catch (err) { $('lmsg').textContent = errText(err); }
  updateSummary();
}

async function launchToken(e) {
  e.preventDefault();
  if (!getAccount()) return doConnect();
  if (cfg.launchpad && cfg.launchpad.locked && !isEarly(getAccount())) { $('lerr').textContent = 'Launching is not open yet.'; return; }
  const f = readForm();
  if (f.errs.length) { $('lerr').textContent = f.errs[0]; return; }
  $('lgo').disabled = true;
  const out = $('lout');
  out.innerHTML = '<p class="st">Confirm the transaction in your wallet…</p>';
  try {
    const wallet = getWallet();
    if ((await wallet.getChainId()) !== pub.chain.id) await wallet.switchChain({ id: pub.chain.id });
    const value = fee + f.dev;
    const { request } = await pub.simulateContract({ address: PAD, abi: padAbi, functionName: 'launch', args: [f.name, f.symbol, BigInt(f.feeBps), f.dev, logoBytes ? toHex(logoBytes) : '0x', f.info], value, account: getAccount() });
    const hash = await wallet.writeContract(request);
    out.innerHTML = '<p class="st">Sent. Waiting for Ink to confirm ' + link('tx', hash, short(hash)) + '…</p>';
    const rc = await pub.waitForTransactionReceipt({ hash });
    if (rc.status !== 'success') throw new Error('The transaction reverted.');
    let ev = null;
    for (const log of rc.logs) {
      if (log.address.toLowerCase() !== PAD.toLowerCase()) continue;
      try { const d = decodeEventLog({ abi: padAbi, data: log.data, topics: log.topics }); if (d.eventName === 'Launched') { ev = d; break; } } catch { /* other event */ }
    }
    if (!ev) throw new Error('Launched, but the Launched event was not found in the receipt.');
    const a = ev.args;
    const logoImg = logoBytes ? '<img class="lpimg" src="' + URL.createObjectURL(new Blob([logoBytes])) + '" alt="">' : '';
    out.innerHTML = '<div class="lres"><span class="tag">Launched</span><h3>' + logoImg + esc(a.name) + ' <em>$' + esc(a.symbol) + '</em></h3>' +
      row('Token', link('token', a.token, a.token)) +
      row('Starting market cap', '2 ETH') + row('Liquidity', 'whole supply, locked forever in Uniswap V4') +
      row('Trading fee', pct(f.feeBps) + ' · you earn ' + pct(f.feeBps - PLATFORM_FEE_BPS) + ' in ETH') +
      (a.devBuyTokens > 0n ? row('You bought', tok(a.devBuyTokens) + ' $' + esc(a.symbol)) : '') +
      row('Transaction', link('tx', hash, short(hash))) +
      '<p class="act"><a class="btn p" href="' + tokenUrl(a.token) + '">→ Open the token page</a> <a class="btn" href="' + report(a.token) + '">Avio report</a></p></div>';
    loadRecent();
  } catch (err) {
    out.innerHTML = '<p class="st e">' + esc(errText(err)) + '</p>';
  } finally {
    updateSummary();
  }
}

async function loadRecent() {
  const box = $('lrecent');
  if (!PAD) { box.innerHTML = '<p class="st">Launches will appear here once the launchpad contract is live on Ink.</p>'; return; }
  box.innerHTML = '<p class="st">Reading recent launches from Ink…</p>';
  try {
    const list = await withMarket((await allLaunches(6)).slice(0, 6));
    if (!list.length) { box.innerHTML = '<p class="st">No launches yet. Be the first.</p>'; return; }
    box.innerHTML = '<div class="lpcards">' + list.map((x) =>
      '<a class="lpcard" href="' + tokenUrl(x.token) + '">' + avatar(x, x.symbol, 44) +
      '<span class="nm"><b>' + esc(x.name) + '</b><em>$' + esc(x.symbol) + '</em></span>' +
      '<span class="mc">' + eth(x.mcap) + ' ETH<small>' + pct(x.feeBps) + ' fee · ' + ago(x.launchedAt) + '</small></span></a>').join('') + '</div>' +
      '<p class="act"><a class="btn" href="explore.html">→ Explore all launches</a></p>';
    fillLogos(box, list);
  } catch (err) {
    box.innerHTML = '<p class="st e">Could not read launches: ' + esc(errText(err)) + '</p>';
  }
}

// while launching is locked, only these wallets see the form (a website-only lock: the contract itself is open)
const EARLY = ((cfg.launchpad && cfg.launchpad.earlyAccess) || []).map((x) => x.toLowerCase());
const isEarly = (a) => !!a && EARLY.includes(a.toLowerCase());
let started = false;

async function init() {
  if (cfg.launchpad && cfg.launchpad.locked) {
    // launching is closed for now: show the lock panel instead of the form
    const grid = document.querySelector('.lgrid');
    $('llock').hidden = false;
    grid.hidden = true;
    $('lpad').innerHTML = '<span class="soon">Locked · opening soon</span>';
    $('lfee').textContent = '—';
    loadRecent();
    const openFor = (a) => {
      if (started || !isEarly(a)) return;
      $('llock').hidden = true;
      grid.hidden = false;
      $('lmsg').innerHTML = '<b class="early">Early access</b> — launching is still closed to everyone else.';
      start();
    };
    onAccountChange(openFor);
    openFor(await eagerConnect());
    return;
  }
  start();
}

async function start() {
  if (started) return;
  started = true;
  $('lpad').innerHTML = PAD ? link('address', PAD, PAD) : '<span class="soon">Not deployed yet</span>';
  const early = $('lmsg').innerHTML;
  if (PAD) {
    try {
      fee = await pub.readContract({ address: PAD, abi: padAbi, functionName: 'launchFee' });
      $('lfee').textContent = eth(fee, 6) + ' ETH';
    } catch (err) { $('lmsg').textContent = 'Could not read the launchpad: ' + errText(err); }
  } else {
    $('lfee').textContent = '—';
    $('lmsg').innerHTML = (early ? early + '<br>' : '') + 'The launchpad contract is not deployed yet. The form opens when it goes live.';
  }
  $('ldesc').addEventListener('input', () => { $('ldesccount').textContent = $('ldesc').value.length + ' / 500 characters. Stored on-chain with the launch.'; });
  ['lname', 'lsym', 'ldev', 'lfeepct', 'ldesc', 'lweb', 'lx', 'ltg'].forEach((id) => $(id).addEventListener('input', updateSummary));
  $('lack').addEventListener('change', updateSummary);
  $('llogo').addEventListener('change', onLogo);
  $('lconn').addEventListener('click', doConnect);
  $('lf').addEventListener('submit', launchToken);
  onAccountChange((a) => { $('lconn').textContent = a ? short(a) : 'Connect wallet'; $('lconn').classList.toggle('on', !!a); updateSummary(); });
  const a = await eagerConnect();
  if (a) { $('lconn').textContent = short(a); $('lconn').classList.add('on'); }
  updateSummary();
  if (!(cfg.launchpad && cfg.launchpad.locked)) loadRecent();
}

init();
