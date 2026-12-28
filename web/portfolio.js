// Portfolio page: launchpad tokens held by a wallet, valued at each pool's price.
import { isAddress, getAddress } from 'viem';
import { getWallet } from './lib.js';
import { PAD, SUPPLY, pct, padAbi, ethValue, tokenUrl, pub, $, esc, short, eth, tok, report, link, errText, allLaunches, withMarket, balancesOf, avatar, fillLogos, ago,
  connect, getAccount, onAccountChange, eagerConnect } from './lib.js';

let launches = null;

async function show(addr) {
  if (!isAddress(addr)) { $('phold').innerHTML = '<p class="st e">That is not a valid address.</p>'; return; }
  addr = getAddress(addr);
  $('pq').value = addr;
  history.replaceState(null, '', '?address=' + addr);
  $('pwho').innerHTML = link('address', addr, short(addr));
  if (!PAD) { $('phold').innerHTML = '<p class="st">The launchpad contract is not deployed yet.</p>'; $('pmine').innerHTML = '<p class="st">—</p>'; return; }
  $('phold').innerHTML = '<p class="st">Reading balances on Ink…</p>';
  try {
    if (!launches) launches = await withMarket(await allLaunches());
    const bals = await balancesOf(launches, addr);
    // value at the pool price, after the token's sell fee
    const held = launches.map((l, i) => ({ ...l, bal: bals[i], value: (ethValue(bals[i], l.sqrtP) * BigInt(10000 - l.feeBps)) / 10000n }))
      .filter((x) => x.bal > 0n).sort((a, b) => (b.value > a.value ? 1 : b.value < a.value ? -1 : 0));
    const total = held.reduce((s, x) => s + x.value, 0n);
    $('pval').textContent = eth(total) + ' ETH';
    $('pnum').textContent = held.length;
    $('phold').innerHTML = held.length
      ? '<div class="tblw"><table class="tbl ptbl"><thead><tr><th>Token</th><th>Balance</th><th>Share of supply</th><th>Value</th><th></th></tr></thead><tbody>' +
        held.map((x) => '<tr><td><span class="ptok">' + avatar(x, x.symbol, 32) + '<span><b>' + esc(x.name) + '</b> <em>$' + esc(x.symbol) + '</em></span></span></td>' +
          '<td>' + tok(x.bal) + '</td><td>' + (Number((x.bal * 1000000n) / SUPPLY) / 10000).toFixed(4) + '%</td><td>' + pct(x.feeBps) + '</td><td>' + eth(x.value) + ' ETH</td>' +
          '<td><a href="' + tokenUrl(x.token) + '">Trade</a> · <a href="' + report(x.token) + '">Report</a></td></tr>').join('') +
        '</tbody></table></div><p class="disc">Value is the balance at the pool\'s current price, minus the token\'s sell fee. Selling a large amount moves the price, so you would get less.</p>'
      : '<p class="st">No Avio Launchpad tokens in this wallet.</p>';
    const mine = launches.filter((l) => l.creator.toLowerCase() === addr.toLowerCase());
    $('pmade').textContent = mine.length;
    // fee earnings: ETH paid out per token, plus any ETH waiting for this wallet to claim
    const fees = mine.length ? await pub.multicall({ allowFailure: true, contracts: mine.map((l) => ({ address: PAD, abi: padAbi, functionName: 'creatorEthPaid', args: [l.token] })) }) : [];
    const pending = await pub.readContract({ address: PAD, abi: padAbi, functionName: 'pendingEth', args: [addr] }).catch(() => 0n);
    const me = getAccount() && getAccount().toLowerCase() === addr.toLowerCase();
    let earned = 0n;
    $('pmine').innerHTML = (pending > 0n ? '<p class="pend1">' + eth(pending) + ' ETH is waiting for this wallet' + (me ? ' <button type="button" class="lconn" data-claim="1">Claim</button>' : ' — connect it to claim') + '</p>' : '') + (mine.length
      ? '<div class="lpcards">' + mine.map((x, i) => {
          const paid = fees[i].status === 'success' ? fees[i].result : 0n;
          earned += paid;
          return '<div class="lpcard pcard">' + avatar(x, x.symbol, 44) +
            '<span class="nm"><b>' + esc(x.name) + '</b><em>$' + esc(x.symbol) + ' · ' + pct(x.feeBps) + ' fee</em></span>' +
            '<span class="mc">' + eth(paid) + ' ETH<small>fees paid · <a href="' + tokenUrl(x.token) + '">token page</a></small></span>' +
            '<span class="pend">Fees build up in the pool <button type="button" class="lconn" data-collect="' + x.token + '">Collect to ETH</button></span>' +
            '</div>';
        }).join('') + '</div>'
      : '<p class="st">This wallet has not launched a token yet. <a href="launch.html">Launch one →</a></p>');
    $('pearn').textContent = mine.length ? eth(earned) + ' ETH' : '—';
    $('pmine').querySelectorAll('[data-collect]').forEach((b) => b.addEventListener('click', () => send(b, 'collectFees', [b.dataset.collect], addr)));
    $('pmine').querySelectorAll('[data-claim]').forEach((b) => b.addEventListener('click', () => send(b, 'claimEth', [], addr)));
    fillLogos($('phold'), held);
    fillLogos($('pmine'), mine);
  } catch (err) {
    $('phold').innerHTML = '<p class="st e">Could not read the portfolio: ' + esc(errText(err)) + '</p>';
  }
}

async function send(btn, fn, args, addr) {
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Confirm in wallet…';
  try {
    if (!getAccount()) await connect();
    const wallet = getWallet();
    const { request } = await pub.simulateContract({ address: PAD, abi: padAbi, functionName: fn, args, account: getAccount() });
    const hash = await wallet.writeContract(request);
    btn.textContent = 'Waiting for Ink…';
    await pub.waitForTransactionReceipt({ hash });
    show(addr);
  } catch (err) { btn.disabled = false; btn.textContent = label; alert(errText(err)); }
}

async function init() {
  $('pgo').addEventListener('click', () => show($('pq').value.trim()));
  $('pq').addEventListener('keydown', (e) => { if (e.key === 'Enter') show($('pq').value.trim()); });
  $('pconn').addEventListener('click', async () => {
    try { const a = await connect(); $('pconn').textContent = short(a); $('pconn').classList.add('on'); show(a); }
    catch (err) { $('phold').innerHTML = '<p class="st e">' + esc(errText(err)) + '</p>'; }
  });
  onAccountChange((a) => { if (a) { $('pconn').textContent = short(a); show(a); } });
  const fromUrl = new URLSearchParams(location.search).get('address');
  if (fromUrl) return show(fromUrl);
  const a = await eagerConnect();
  if (a) { $('pconn').textContent = short(a); $('pconn').classList.add('on'); show(a); }
}

init();
