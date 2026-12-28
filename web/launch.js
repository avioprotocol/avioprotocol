// Avio Launchpad page. Bundled into public/js/launch.js with `npm run build:web`.
import { createPublicClient, createWalletClient, custom, http, parseEther, formatEther, decodeEventLog, isAddress } from 'viem';
import { ink } from 'viem/chains';

const cfg = window.AVIO || {};
const L = cfg.launchpad || {};
const PAD = L.address && isAddress(L.address) ? L.address : null;
const CHAIN = { ...ink, id: L.chainId || ink.id, rpcUrls: { default: { http: [L.rpc || ink.rpcUrls.default.http[0]] } } };
const EXPLORER = (L.explorer || 'https://explorer.inkonchain.com').replace(/\/$/, '');
const SUPPLY = 1_000_000_000n * 10n ** 18n;

const padAbi = [
  { type: 'function', name: 'launch', stateMutability: 'payable', inputs: [{ name: 'name', type: 'string' }, { name: 'symbol', type: 'string' }, { name: 'devBuyEth', type: 'uint256' }], outputs: [{ name: 'token', type: 'address' }, { name: 'pair', type: 'address' }] },
  { type: 'function', name: 'launchFee', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'minLiquidity', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'launchCount', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'recentLaunches', stateMutability: 'view', inputs: [{ name: 'offset', type: 'uint256' }, { name: 'limit', type: 'uint256' }], outputs: [{ type: 'tuple[]', components: [{ name: 'token', type: 'address' }, { name: 'pair', type: 'address' }, { name: 'creator', type: 'address' }, { name: 'launchedAt', type: 'uint64' }] }] },
  { type: 'event', name: 'Launched', inputs: [{ name: 'token', type: 'address', indexed: true }, { name: 'pair', type: 'address', indexed: true }, { name: 'creator', type: 'address', indexed: true }, { name: 'name', type: 'string' }, { name: 'symbol', type: 'string' }, { name: 'liquidityEth', type: 'uint256' }, { name: 'lpBurned', type: 'uint256' }, { name: 'devBuyEth', type: 'uint256' }, { name: 'devBuyTokens', type: 'uint256' }] },
];
const erc20Abi = [
  { type: 'function', name: 'name', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
];
const pairAbi = [
  { type: 'function', name: 'getReserves', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint112' }, { type: 'uint112' }, { type: 'uint32' }] },
  { type: 'function', name: 'token0', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
];

const pub = createPublicClient({ chain: CHAIN, transport: http() });
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = (a) => a.slice(0, 6) + '…' + a.slice(-4);
const eth = (wei, dp = 4) => { const n = Number(formatEther(wei)); return n === 0 ? '0' : n < 10 ** -dp ? '<' + 10 ** -dp : n.toLocaleString('en-US', { maximumFractionDigits: dp }); };
const tok = (wei) => Number(formatEther(wei)).toLocaleString('en-US', { maximumFractionDigits: 0 });
const ago = (ts) => { const s = Math.max(0, Math.floor(Date.now() / 1000) - Number(ts)); return s < 60 ? s + 's ago' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'; };
const report = (a) => 'search.html?q=' + a + '&network=ink';
const link = (path, a, text) => '<a href="' + EXPLORER + '/' + path + '/' + a + '" target="_blank" rel="noopener">' + esc(text || short(a)) + ' ↗</a>';

let fee = 0n, minLiq = 0n, account = null, wallet = null;

function toWei(v) { try { return v.trim() === '' ? 0n : parseEther(v.trim()); } catch { return null; } }

function readForm() {
  const name = $('lname').value.trim(), symbol = $('lsym').value.trim().toUpperCase();
  const pool = toWei($('lpool').value), dev = toWei($('ldev').value);
  const errs = [];
  if (!name || new TextEncoder().encode(name).length > 32) errs.push('Name: 1 to 32 characters.');
  if (!symbol || new TextEncoder().encode(symbol).length > 12) errs.push('Symbol: 1 to 12 characters.');
  if (pool === null || dev === null) errs.push('Amounts must be numbers, like 0.5.');
  else {
    if (pool === 0n || pool < minLiq) errs.push('Pool ETH must be at least ' + eth(minLiq || 1n, 6) + ' ETH.');
    if (dev > pool / 4n) errs.push('Creator buy can be at most a quarter of the pool ETH.');
  }
  return { name, symbol, pool: pool || 0n, dev: dev || 0n, errs };
}

function updateSummary() {
  const f = readForm();
  const devTokens = f.dev > 0n && f.pool > 0n ? (f.dev * 997n * SUPPLY) / (f.pool * 1000n + f.dev * 997n) : 0n;
  const pct = devTokens > 0n ? Number((devTokens * 10000n) / SUPPLY) / 100 : 0;
  const total = fee + f.pool + f.dev;
  $('lsum').innerHTML =
    row('Supply', '1,000,000,000 ' + esc(f.symbol || 'tokens') + ' — all of it goes into the pool') +
    row('Starting market cap', f.pool > 0n ? eth(f.pool) + ' ETH' : '—') +
    row('Starting price', f.pool > 0n ? (Number(formatEther(f.pool)) / 1e9).toExponential(3) + ' ETH per token' : '—') +
    row('Creator buy', f.dev > 0n ? '≈ ' + tok(devTokens) + ' tokens (' + pct.toFixed(2) + '% of supply)' : 'none') +
    row('Launch fee', eth(fee, 6) + ' ETH') +
    row('You pay', '<b>' + eth(total, 6) + ' ETH</b> + gas');
  $('lerr').textContent = f.errs.length && ($('lname').value || $('lpool').value) ? f.errs[0] : '';
  $('lgo').disabled = !PAD || !$('lack').checked || f.errs.length > 0;
}
function row(k, v) { return '<div class="r"><span>' + k + '</span><span>' + v + '</span></div>'; }

async function connect() {
  if (!window.ethereum) { $('lmsg').innerHTML = 'No wallet found. Install a browser wallet such as MetaMask, Rabby or Kraken Wallet.'; return; }
  wallet = createWalletClient({ chain: CHAIN, transport: custom(window.ethereum) });
  const accs = await wallet.requestAddresses();
  account = accs[0];
  try { await wallet.switchChain({ id: CHAIN.id }); }
  catch (e) {
    if (e.code === 4902 || /Unrecognized chain|not been added/i.test(e.message || '')) await wallet.addChain({ chain: CHAIN });
    else throw e;
  }
  $('lconn').textContent = short(account);
  $('lconn').classList.add('on');
  $('lgo').textContent = '→ Launch token';
  updateSummary();
}

async function launchToken(e) {
  e.preventDefault();
  if (!account) { try { await connect(); } catch (err) { $('lmsg').textContent = err.shortMessage || err.message; } return; }
  const f = readForm();
  if (f.errs.length) { $('lerr').textContent = f.errs[0]; return; }
  const btn = $('lgo'); btn.disabled = true;
  const out = $('lout');
  out.innerHTML = '<p class="st">Confirm the transaction in your wallet…</p>';
  try {
    const chainId = await wallet.getChainId();
    if (chainId !== CHAIN.id) await wallet.switchChain({ id: CHAIN.id });
    const value = fee + f.pool + f.dev;
    const { request } = await pub.simulateContract({ address: PAD, abi: padAbi, functionName: 'launch', args: [f.name, f.symbol, f.dev], value, account });
    const hash = await wallet.writeContract(request);
    out.innerHTML = '<p class="st">Sent. Waiting for Ink to confirm ' + link('tx', hash, short(hash)) + '…</p>';
    const rc = await pub.waitForTransactionReceipt({ hash });
    if (rc.status !== 'success') throw new Error('The transaction reverted.');
    let ev = null;
    for (const log of rc.logs) {
      if (log.address.toLowerCase() !== PAD.toLowerCase()) continue;
      try { ev = decodeEventLog({ abi: padAbi, data: log.data, topics: log.topics }); break; } catch { /* other event */ }
    }
    if (!ev) throw new Error('Launched, but the Launched event was not found in the receipt.');
    const a = ev.args;
    out.innerHTML = '<div class="lres"><span class="tag">Launched</span><h3>' + esc(a.name) + ' <em>$' + esc(a.symbol) + '</em></h3>' +
      row('Token', link('token', a.token, a.token)) + row('Pool', link('address', a.pair, a.pair)) +
      row('Pool ETH', eth(a.liquidityEth) + ' ETH') + row('LP tokens', 'burned to 0x…dEaD') +
      (a.devBuyTokens > 0n ? row('You bought', tok(a.devBuyTokens) + ' $' + esc(a.symbol)) : '') +
      row('Transaction', link('tx', hash, short(hash))) +
      '<p class="act"><a class="btn" href="' + report(a.token) + '">→ Avio report for your token</a></p></div>';
    loadRecent();
  } catch (err) {
    out.innerHTML = '<p class="st e">' + esc(err.shortMessage || err.message) + '</p>';
  } finally {
    updateSummary();
  }
}

async function loadRecent() {
  const box = $('lrecent');
  if (!PAD) { box.innerHTML = '<p class="st">Launches will appear here once the launchpad contract is live on Ink.</p>'; return; }
  box.innerHTML = '<p class="st">Reading recent launches from Ink…</p>';
  try {
    const list = await pub.readContract({ address: PAD, abi: padAbi, functionName: 'recentLaunches', args: [0n, 20n] });
    if (!list.length) { box.innerHTML = '<p class="st">No launches yet. Be the first.</p>'; return; }
    const rows = await Promise.all(list.map(async (x) => {
      const [name, symbol, res, t0] = await Promise.all([
        pub.readContract({ address: x.token, abi: erc20Abi, functionName: 'name' }),
        pub.readContract({ address: x.token, abi: erc20Abi, functionName: 'symbol' }),
        pub.readContract({ address: x.pair, abi: pairAbi, functionName: 'getReserves' }),
        pub.readContract({ address: x.pair, abi: pairAbi, functionName: 'token0' }),
      ]);
      const tokenIs0 = t0.toLowerCase() === x.token.toLowerCase();
      const tRes = tokenIs0 ? res[0] : res[1], eRes = tokenIs0 ? res[1] : res[0];
      const mcap = tRes > 0n ? (eRes * SUPPLY) / tRes : 0n;
      return '<tr><td><b>' + esc(name) + '</b> <em>$' + esc(symbol) + '</em></td><td>' + ago(x.launchedAt) + '</td><td>' + eth(eRes) + ' ETH</td><td>' + eth(mcap) + ' ETH</td>' +
        '<td><a href="' + report(x.token) + '">Avio report</a></td><td>' + link('token', x.token) + '</td></tr>';
    }));
    box.innerHTML = '<div class="tblw"><table class="tbl"><thead><tr><th>Token</th><th>Launched</th><th>Pool ETH</th><th>Market cap</th><th>Score</th><th>Explorer</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  } catch (err) {
    box.innerHTML = '<p class="st e">Could not read launches: ' + esc(err.shortMessage || err.message) + '</p>';
  }
}

async function init() {
  $('lpad').innerHTML = PAD ? link('address', PAD, PAD) : '<span class="soon">Not deployed yet</span>';
  if (PAD) {
    try {
      [fee, minLiq] = await Promise.all([
        pub.readContract({ address: PAD, abi: padAbi, functionName: 'launchFee' }),
        pub.readContract({ address: PAD, abi: padAbi, functionName: 'minLiquidity' }),
      ]);
      $('lfee').textContent = eth(fee, 6) + ' ETH';
      $('lmin').textContent = eth(minLiq, 6) + ' ETH';
    } catch (err) { $('lmsg').textContent = 'Could not read the launchpad: ' + (err.shortMessage || err.message); }
  } else {
    $('lfee').textContent = '—'; $('lmin').textContent = '—';
    $('lmsg').textContent = 'The launchpad contract is not deployed yet. The form opens when it goes live.';
  }
  ['lname', 'lsym', 'lpool', 'ldev', 'lack'].forEach((id) => $(id).addEventListener('input', updateSummary));
  $('lack').addEventListener('change', updateSummary);
  $('lconn').addEventListener('click', () => connect().catch((err) => { $('lmsg').textContent = err.shortMessage || err.message; }));
  $('lf').addEventListener('submit', launchToken);
  if (window.ethereum && window.ethereum.on) window.ethereum.on('accountsChanged', (a) => { account = a[0] || null; $('lconn').textContent = account ? short(account) : 'Connect wallet'; });
  updateSummary();
  loadRecent();
}

init();
