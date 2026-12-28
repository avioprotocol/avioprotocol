// Token page: price and market cap, candles and trades read from the Uniswap V4 PoolManager on Ink, and a
// buy/sell panel that swaps through Uniswap's Universal Router. The wallet signs every trade.
import { encodeAbiParameters, encodePacked, keccak256, parseEther, formatEther, isAddress, getAddress, maxUint256, parseAbiItem } from 'viem';
import { createChart, CandlestickSeries, HistogramSeries } from 'lightweight-charts';
import { PAD, SUPPLY, POOL_MANAGER, UNIVERSAL_ROUTER, PERMIT2, V4_QUOTER, keyType, poolKeyOf, erc20, padAbi, pub, CHAIN,
  $, esc, short, eth, tok, pct, link, report, errText, ethValue, avatar, fillLogos, ago, tokenInfo, infoLinks,
  connect, getAccount, getWallet, onAccountChange, eagerConnect } from './lib.js';

const swapEvent = parseAbiItem('event Swap(bytes32 indexed id, address indexed sender, int128 amount0, int128 amount1, uint160 sqrtPriceX96, uint128 liquidity, int24 tick, uint24 fee)');
const quoterAbi = [{ type: 'function', name: 'quoteExactInputSingle', stateMutability: 'nonpayable', inputs: [{ type: 'tuple', components: [{ name: 'poolKey', ...keyType }, { name: 'zeroForOne', type: 'bool' }, { name: 'exactAmount', type: 'uint128' }, { name: 'hookData', type: 'bytes' }] }], outputs: [{ name: 'amountOut', type: 'uint256' }, { name: 'gasEstimate', type: 'uint256' }] }];
const urAbi = [{ type: 'function', name: 'execute', stateMutability: 'payable', inputs: [{ type: 'bytes' }, { type: 'bytes[]' }, { type: 'uint256' }], outputs: [] }];
const p2Abi = [
  { type: 'function', name: 'approve', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'address' }, { type: 'uint160' }, { type: 'uint48' }], outputs: [] },
  { type: 'function', name: 'allowance', stateMutability: 'view', inputs: [{ type: 'address' }, { type: 'address' }, { type: 'address' }], outputs: [{ type: 'uint160' }, { type: 'uint48' }, { type: 'uint48' }] },
];
const LOG_SPAN = 1000n; // the public Ink RPC allows 1,000 blocks per log query
const Q192 = 1n << 192n;
const mcapAt = (sqrtP) => ethValue(SUPPLY, sqrtP);
const num = (wei) => Number(formatEther(wei));

let scannedTo = 0n;
let L = null, key = null, poolId = null, info = {}, swaps = [], chart = null, candleS = null, volS = null, interval = 300, side = 'buy', slip = 200, quoteSeq = 0;

// ---------- data ----------
async function loadLaunch(token) {
  const idx = await pub.readContract({ address: PAD, abi: padAbi, functionName: 'launchIndexPlusOne', args: [token] });
  if (idx === 0n) throw new Error('This token was not launched on the Avio Launchpad.');
  L = await pub.readContract({ address: PAD, abi: padAbi, functionName: 'launchAt', args: [idx - 1n] });
  key = poolKeyOf(L);
  poolId = keccak256(encodeAbiParameters([keyType], [key]));
  const [name, symbol, st] = await Promise.all([
    pub.readContract({ address: token, abi: erc20, functionName: 'name' }),
    pub.readContract({ address: token, abi: erc20, functionName: 'symbol' }),
    pub.readContract({ address: PAD, abi: padAbi, functionName: 'poolState', args: [token] }),
  ]);
  info = { name, symbol, sqrtP: st[0], ethIn: st[2], tokensIn: st[3] };
}

/** Swap events for the pool, newest chunk first, in parallel batches; calls onChunk as data arrives. */
async function loadSwaps(onChunk, fromBlock) {
  const head = await pub.getBlockNumber();
  const start = fromBlock || BigInt(L.launchBlock);
  if (start > head) return [];
  const ranges = [];
  for (let to = head; to >= start; to -= LOG_SPAN) ranges.push([to - LOG_SPAN + 1n < start ? start : to - LOG_SPAN + 1n, to]);
  const all = [];
  for (let i = 0; i < ranges.length; i += 6) {
    const batch = ranges.slice(i, i + 6);
    const res = await Promise.all(batch.map(([from, to]) => pub.getLogs({ address: POOL_MANAGER, event: swapEvent, args: { id: poolId }, fromBlock: from, toBlock: to }).catch(() => [])));
    for (const logs of res) for (const lg of logs) all.push(lg);
    $('tload').textContent = ranges.length > 6 ? 'Reading trades… ' + Math.min(100, Math.round(((i + batch.length) / ranges.length) * 100)) + '%' : '';
    onChunk(all);
  }
  $('tload').textContent = '';
  scannedTo = head;
  return all;
}

function toSwap(lg) {
  const a0 = lg.args.amount0, a1 = lg.args.amount1; // the swapper's side: negative = paid in, positive = received
  const buy = a0 < 0n;
  const block = lg.blockNumber;
  return { buy, eth: buy ? -a0 : a0, tokens: buy ? a1 : -a1, sqrtP: lg.args.sqrtPriceX96, mcap: mcapAt(lg.args.sqrtPriceX96),
    block, ts: Number(L.launchedAt) + Number(block - BigInt(L.launchBlock)), hash: lg.transactionHash, logIndex: lg.logIndex };
}

// ---------- header ----------
function renderHeader() {
  const startMcap = 2n * 10n ** 18n;
  const mcap = mcapAt(info.sqrtP);
  const change = Number((mcap * 10000n) / startMcap) / 100 - 100;
  const vol = swaps.reduce((s, x) => s + x.eth, 0n);
  const day = Date.now() / 1000 - 86400;
  const vol24 = swaps.filter((x) => x.ts > day).reduce((s, x) => s + x.eth, 0n);
  $('thead').innerHTML = avatar(L, info.symbol, 56) + '<div class="tnm"><h1>' + esc(info.name) + ' <em>$' + esc(info.symbol) + '</em></h1>' +
    '<p>' + link('token', L.token, short(L.token)) + ' · creator ' + link('address', L.creator, short(L.creator)) + ' · launched ' + ago(L.launchedAt) + ' · ' + pct(L.feeBps) + ' trading fee</p></div>';
  $('tstats').innerHTML = [
    ['Market cap', eth(mcap) + ' ETH'],
    ['Price', (num(mcap) / 1e9).toExponential(3) + ' ETH'],
    ['Since launch', (change >= 0 ? '+' : '') + change.toFixed(1) + '%', change >= 0 ? 'up' : 'down'],
    ['ETH in pool', eth(info.ethIn) + ' ETH'],
    ['Volume 24h', eth(vol24) + ' ETH'],
    ['Trades', swaps.length.toLocaleString('en-US') + ' · ' + eth(vol) + ' ETH'],
  ].map(([k, v, c]) => '<div><span>' + k + '</span><b class="' + (c || '') + '">' + v + '</b></div>').join('');
  fillLogos($('thead'), [L]);
}

// ---------- chart ----------
function initChart() {
  const el = $('tchart');
  chart = createChart(el, {
    autoSize: true,
    layout: { background: { color: 'transparent' }, textColor: '#b3aac9', fontFamily: 'JetBrains Mono, monospace', fontSize: 11 },
    grid: { vertLines: { color: 'rgba(46,38,69,.35)' }, horzLines: { color: 'rgba(46,38,69,.35)' } },
    rightPriceScale: { borderColor: '#2e2645' },
    timeScale: { borderColor: '#2e2645', timeVisible: true, secondsVisible: false },
    crosshair: { mode: 0 },
  });
  candleS = chart.addSeries(CandlestickSeries, {
    upColor: '#86efac', downColor: '#fca5a5', borderVisible: false, wickUpColor: '#86efac', wickDownColor: '#fca5a5',
    priceFormat: { type: 'custom', minMove: 0.0001, formatter: (v) => v.toFixed(v < 10 ? 3 : 1) + ' Ξ' },
  });
  volS = chart.addSeries(HistogramSeries, { priceScaleId: '', priceFormat: { type: 'volume' }, color: 'rgba(167,139,250,.35)' });
  volS.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
}

function renderChart() {
  const sorted = swaps.slice().sort((a, b) => (a.block === b.block ? a.logIndex - b.logIndex : Number(a.block - b.block)));
  const bars = new Map();
  let last = 2; // every launch opens at a 2 ETH market cap
  const t0 = Math.floor(Number(L.launchedAt) / interval) * interval;
  bars.set(t0, { time: t0, open: last, high: last, low: last, close: last, v: 0 });
  for (const s of sorted) {
    const t = Math.floor(s.ts / interval) * interval, m = num(s.mcap);
    const b = bars.get(t) || { time: t, open: last, high: last, low: last, close: last, v: 0 };
    b.high = Math.max(b.high, m); b.low = Math.min(b.low, m); b.close = m; b.v += num(s.eth);
    bars.set(t, b); last = m;
  }
  const list = [...bars.values()].sort((a, b) => a.time - b.time);
  candleS.setData(list.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })));
  volS.setData(list.map((b) => ({ time: b.time, value: b.v, color: b.close >= b.open ? 'rgba(134,239,172,.35)' : 'rgba(252,165,165,.35)' })));
}

// ---------- trades ----------
const traderCache = new Map();
async function renderTrades() {
  const rows = swaps.slice().sort((a, b) => (a.block === b.block ? b.logIndex - a.logIndex : Number(b.block - a.block))).slice(0, 40);
  const box = $('ttrades');
  if (!rows.length) { box.innerHTML = '<p class="st">No trades yet. Be the first to buy.</p>'; return; }
  box.innerHTML = '<div class="tblw"><table class="tbl ttbl"><thead><tr><th>Type</th><th>ETH</th><th>' + esc(info.symbol) + '</th><th>Market cap</th><th>Trader</th><th>When</th><th></th></tr></thead><tbody>' +
    rows.map((s) => '<tr><td class="' + (s.buy ? 'up' : 'down') + '">' + (s.buy ? 'Buy' : 'Sell') + '</td><td>' + eth(s.eth) + '</td><td>' + tok(s.tokens) + '</td><td>' + eth(s.mcap, 3) + ' ETH</td>' +
      '<td data-tx="' + s.hash + '">' + (traderCache.get(s.hash) ? link('address', traderCache.get(s.hash), short(traderCache.get(s.hash))) : '…') + '</td><td>' + ago(s.ts) + '</td><td>' + link('tx', s.hash, '↗').replace('↗ ↗', '↗') + '</td></tr>').join('') +
    '</tbody></table></div>';
  // the Swap event names the router as sender; the trader is the transaction's sender
  for (const s of rows) {
    if (traderCache.has(s.hash)) continue;
    pub.getTransaction({ hash: s.hash }).then((tx) => {
      traderCache.set(s.hash, tx.from);
      const cell = box.querySelector('[data-tx="' + s.hash + '"]');
      if (cell) cell.innerHTML = link('address', tx.from, short(tx.from));
    }).catch(() => {});
  }
}

// ---------- trade panel ----------
function v4SwapInput(zeroForOne, amountIn, minOut) {
  const comps = [{ name: 'poolKey', ...keyType }, { name: 'zeroForOne', type: 'bool' }, { name: 'amountIn', type: 'uint128' }, { name: 'amountOutMinimum', type: 'uint128' }, { name: 'hookData', type: 'bytes' }];
  const p0 = encodeAbiParameters([{ type: 'tuple', components: comps }], [{ poolKey: key, zeroForOne, amountIn, amountOutMinimum: minOut, hookData: '0x' }]);
  const [cin, cout] = zeroForOne ? [key.currency0, key.currency1] : [key.currency1, key.currency0];
  const p1 = encodeAbiParameters([{ type: 'address' }, { type: 'uint256' }], [cin, amountIn]);
  const p2 = encodeAbiParameters([{ type: 'address' }, { type: 'uint256' }], [cout, minOut]);
  return encodeAbiParameters([{ type: 'bytes' }, { type: 'bytes[]' }], [encodePacked(['uint8', 'uint8', 'uint8'], [0x06, 0x0c, 0x0f]), [p0, p1, p2]]);
}

function amountIn() { try { const v = $('tamt').value.trim(); return v ? parseEther(v) : 0n; } catch { return null; } }

async function refreshBalances() {
  const a = getAccount();
  if (!a) { $('tbal').textContent = 'Connect a wallet to trade.'; return; }
  const [ethBal, tokBal] = await Promise.all([pub.getBalance({ address: a }), pub.readContract({ address: L.token, abi: erc20, functionName: 'balanceOf', args: [a] })]);
  $('tbal').innerHTML = 'Balance: <b>' + eth(ethBal) + ' ETH</b> · <b>' + tok(tokBal) + ' ' + esc(info.symbol) + '</b>';
  $('tbal').dataset.eth = ethBal.toString(); $('tbal').dataset.tok = tokBal.toString();
}

async function updateQuote() {
  const seq = ++quoteSeq, amt = amountIn();
  $('tq').textContent = ''; $('terr').textContent = '';
  if (amt === null) { $('terr').textContent = 'Enter a number.'; return refreshTradeBtn(); }
  if (amt === 0n) return refreshTradeBtn();
  try {
    const r = await pub.simulateContract({ address: V4_QUOTER, abi: quoterAbi, functionName: 'quoteExactInputSingle', args: [{ poolKey: key, zeroForOne: side === 'buy', exactAmount: amt, hookData: '0x' }] });
    if (seq !== quoteSeq) return;
    const out = r.result[0], min = (out * BigInt(10000 - slip)) / 10000n;
    $('tq').innerHTML = 'You get ≈ <b>' + (side === 'buy' ? tok(out) + ' ' + esc(info.symbol) : eth(out, 6) + ' ETH') + '</b><br><small>at least ' + (side === 'buy' ? tok(min) + ' ' + esc(info.symbol) : eth(min, 6) + ' ETH') + ' with ' + (slip / 100) + '% slippage · includes the ' + pct(L.feeBps) + ' fee</small>';
    $('tq').dataset.min = min.toString();
  } catch (err) { if (seq === quoteSeq) $('terr').textContent = 'No quote: ' + errText(err); }
  refreshTradeBtn();
}

async function refreshTradeBtn() {
  const btn = $('tgo'), a = getAccount(), amt = amountIn();
  btn.dataset.step = '';
  if (!a) { btn.textContent = 'Connect wallet'; btn.disabled = false; return; }
  if (!amt) { btn.textContent = side === 'buy' ? 'Buy' : 'Sell'; btn.disabled = true; return; }
  const bal = BigInt($('tbal').dataset[side === 'buy' ? 'eth' : 'tok'] || '0');
  if (amt > bal) { btn.textContent = 'Not enough ' + (side === 'buy' ? 'ETH' : info.symbol); btn.disabled = true; return; }
  if (side === 'sell') {
    const [a1, a2] = await Promise.all([
      pub.readContract({ address: L.token, abi: erc20, functionName: 'allowance', args: [a, PERMIT2] }),
      pub.readContract({ address: PERMIT2, abi: p2Abi, functionName: 'allowance', args: [a, L.token, UNIVERSAL_ROUTER] }),
    ]);
    const now = BigInt(Math.floor(Date.now() / 1000));
    if (a1 < amt) { btn.textContent = 'Approve ' + info.symbol + ' (1/2)'; btn.dataset.step = 'approve'; btn.disabled = false; return; }
    if (a2[0] < amt || a2[1] < now) { btn.textContent = 'Allow the Uniswap router (2/2)'; btn.dataset.step = 'permit'; btn.disabled = false; return; }
  }
  btn.textContent = side === 'buy' ? 'Buy ' + info.symbol : 'Sell ' + info.symbol;
  btn.disabled = !$('tq').dataset.min;
}

async function trade() {
  const btn = $('tgo');
  if (!getAccount()) { try { await connect(); await refreshBalances(); } catch (err) { $('terr').textContent = errText(err); } return refreshTradeBtn(); }
  const w = getWallet(), a = getAccount(), amt = amountIn();
  btn.disabled = true;
  const out = $('tout');
  try {
    if ((await w.getChainId()) !== CHAIN.id) await w.switchChain({ id: CHAIN.id });
    let hash;
    if (btn.dataset.step === 'approve') {
      out.textContent = 'Confirm the approval in your wallet…';
      hash = await w.writeContract({ account: a, chain: CHAIN, address: L.token, abi: erc20, functionName: 'approve', args: [PERMIT2, maxUint256] });
    } else if (btn.dataset.step === 'permit') {
      out.textContent = 'Confirm the router allowance in your wallet…';
      hash = await w.writeContract({ account: a, chain: CHAIN, address: PERMIT2, abi: p2Abi, functionName: 'approve', args: [L.token, UNIVERSAL_ROUTER, (1n << 160n) - 1n, BigInt(Math.floor(Date.now() / 1000) + 30 * 86400)] });
    } else {
      const min = BigInt($('tq').dataset.min || '0');
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 600);
      const args = ['0x10', [v4SwapInput(side === 'buy', amt, min)], deadline];
      const { request } = await pub.simulateContract({ account: a, address: UNIVERSAL_ROUTER, abi: urAbi, functionName: 'execute', args, value: side === 'buy' ? amt : 0n });
      out.textContent = 'Confirm the trade in your wallet…';
      hash = await w.writeContract(request);
    }
    out.innerHTML = 'Waiting for Ink… ' + link('tx', hash, short(hash));
    const rc = await pub.waitForTransactionReceipt({ hash });
    if (rc.status !== 'success') throw new Error('The transaction reverted.');
    out.innerHTML = 'Done ' + link('tx', hash, short(hash));
    if (!btn.dataset.step) { $('tamt').value = ''; $('tq').textContent = ''; delete $('tq').dataset.min; await refreshAll(); }
  } catch (err) {
    out.innerHTML = '<span class="e">' + esc(errText(err)) + '</span>';
  }
  await refreshBalances();
  await updateQuote();
}

function setSide(s) {
  side = s;
  document.querySelectorAll('#tside button').forEach((b) => b.classList.toggle('on', b.dataset.side === s));
  $('tunit').textContent = s === 'buy' ? 'ETH' : info.symbol;
  $('tamt').value = '';
  $('tq').textContent = ''; delete $('tq').dataset.min;
  $('tquick').innerHTML = (s === 'buy' ? ['0.01', '0.05', '0.1', '0.5'] : ['25%', '50%', '100%']).map((x) => '<button type="button">' + x + '</button>').join('');
  $('tquick').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    if (s === 'buy') $('tamt').value = b.textContent;
    else { const bal = BigInt($('tbal').dataset.tok || '0'); $('tamt').value = formatEther((bal * BigInt(parseInt(b.textContent))) / 100n); }
    updateQuote();
  }));
  refreshTradeBtn();
}

// ---------- page ----------
async function refreshAll() {
  const st = await pub.readContract({ address: PAD, abi: padAbi, functionName: 'poolState', args: [L.token] });
  info.sqrtP = st[0]; info.ethIn = st[2]; info.tokensIn = st[3];
  // only the blocks since the last scan
  const logs = await loadSwaps(() => {}, scannedTo + 1n);
  const seen = new Set(swaps.map((x) => x.hash + ':' + x.logIndex));
  for (const lg of logs) { const s = toSwap(lg); if (!seen.has(s.hash + ':' + s.logIndex)) swaps.push(s); }
  renderHeader(); renderChart(); renderTrades();
}

async function init() {
  const t = new URLSearchParams(location.search).get('t');
  if (!PAD) { $('tmain').innerHTML = '<p class="st">The launchpad is not live yet.</p>'; return; }
  if (!t || !isAddress(t)) { $('tmain').innerHTML = '<p class="st">No token given. <a href="explore.html">Pick one on Explore →</a></p>'; return; }
  try { await loadLaunch(getAddress(t)); } catch (err) { $('tmain').innerHTML = '<p class="st e">' + esc(errText(err)) + '</p>'; return; }
  document.title = info.name + ' ($' + info.symbol + ') — Avio Protocol';
  $('treport').href = report(L.token);
  renderHeader();
  tokenInfo(L).then((inf) => {
    if (!inf || (!inf.description && !infoLinks(inf))) return;
    $('tdesc').hidden = false;
    $('tdesc').innerHTML = (inf.description ? '<p>' + esc(inf.description) + '</p>' : '') + '<div class="tlinks">' + infoLinks(inf) + '</div>';
  });
  initChart();
  renderChart();
  $('ttrades').innerHTML = '<p class="st">Reading trades from Ink…</p>';
  const logs = await loadSwaps((all) => { swaps = all.map(toSwap); renderChart(); });
  swaps = logs.map(toSwap);
  renderHeader(); renderChart(); renderTrades();

  document.querySelectorAll('#tint button').forEach((b) => b.addEventListener('click', () => {
    interval = Number(b.dataset.s);
    document.querySelectorAll('#tint button').forEach((x) => x.classList.toggle('on', x === b));
    renderChart(); chart.timeScale().fitContent();
  }));
  document.querySelectorAll('#tside button').forEach((b) => b.addEventListener('click', () => setSide(b.dataset.side)));
  document.querySelectorAll('#tslip button').forEach((b) => b.addEventListener('click', () => {
    slip = Number(b.dataset.bps);
    document.querySelectorAll('#tslip button').forEach((x) => x.classList.toggle('on', x === b));
    updateQuote();
  }));
  let qt = null;
  $('tamt').addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(updateQuote, 300); });
  $('tgo').addEventListener('click', trade);
  onAccountChange(async () => { await refreshBalances(); refreshTradeBtn(); });
  setSide('buy');
  if (await eagerConnect()) await refreshBalances(); else refreshBalances();
  refreshTradeBtn();
  setInterval(() => { if (!document.hidden) refreshAll().catch(() => {}); }, 30000);
}

init();
