// Portfolio page: launchpad tokens held by a wallet, valued at each pool's price.
import { isAddress, getAddress } from 'viem';
import { PAD, SUPPLY, $, esc, short, eth, tok, report, link, errText, allLaunches, withMarket, balancesOf, avatar, fillLogos, ago,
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
    const held = launches.map((l, i) => ({ ...l, bal: bals[i], value: l.tRes > 0n ? (bals[i] * l.eRes) / l.tRes : 0n }))
      .filter((x) => x.bal > 0n).sort((a, b) => (b.value > a.value ? 1 : b.value < a.value ? -1 : 0));
    const total = held.reduce((s, x) => s + x.value, 0n);
    $('pval').textContent = eth(total) + ' ETH';
    $('pnum').textContent = held.length;
    $('phold').innerHTML = held.length
      ? '<div class="tblw"><table class="tbl ptbl"><thead><tr><th>Token</th><th>Balance</th><th>Share of supply</th><th>Value</th><th></th></tr></thead><tbody>' +
        held.map((x) => '<tr><td><span class="ptok">' + avatar(x, x.symbol, 32) + '<span><b>' + esc(x.name) + '</b> <em>$' + esc(x.symbol) + '</em></span></span></td>' +
          '<td>' + tok(x.bal) + '</td><td>' + (Number((x.bal * 1000000n) / SUPPLY) / 10000).toFixed(4) + '%</td><td>' + eth(x.value) + ' ETH</td>' +
          '<td><a href="' + report(x.token) + '">Avio report</a></td></tr>').join('') +
        '</tbody></table></div><p class="disc">Value is the balance times the pool\'s current price. Selling a large amount moves the price, so you would get less.</p>'
      : '<p class="st">No Avio Launchpad tokens in this wallet.</p>';
    const mine = launches.filter((l) => l.creator.toLowerCase() === addr.toLowerCase());
    $('pmade').textContent = mine.length;
    $('pmine').innerHTML = mine.length
      ? '<div class="lpcards">' + mine.map((x) => '<a class="lpcard" href="' + report(x.token) + '">' + avatar(x, x.symbol, 44) +
          '<span class="nm"><b>' + esc(x.name) + '</b><em>$' + esc(x.symbol) + '</em></span><span class="mc">' + eth(x.mcap) + ' ETH<small>mcap · ' + ago(x.launchedAt) + '</small></span></a>').join('') + '</div>'
      : '<p class="st">This wallet has not launched a token yet. <a href="launch.html">Launch one →</a></p>';
    fillLogos($('phold'), held);
    fillLogos($('pmine'), mine);
  } catch (err) {
    $('phold').innerHTML = '<p class="st e">Could not read the portfolio: ' + esc(errText(err)) + '</p>';
  }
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
