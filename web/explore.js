// Explore page: every launch, with logo, market cap, pool and age.
import { PAD, pct, tokenUrl, tokenInfo, $, esc, short, eth, ago, report, link, errText, allLaunches, withMarket, avatar, fillLogos } from './lib.js';

let all = [];

function render() {
  const q = $('xq').value.trim().toLowerCase();
  const sort = $('xsort').value;
  let list = all.filter((x) => !q || x.name.toLowerCase().includes(q) || x.symbol.toLowerCase().includes(q) || x.token.toLowerCase().includes(q) || x.creator.toLowerCase().includes(q));
  if (sort === 'mcap') list = list.slice().sort((a, b) => (b.mcap > a.mcap ? 1 : b.mcap < a.mcap ? -1 : 0));
  else if (sort === 'fee') list = list.slice().sort((a, b) => a.feeBps - b.feeBps);
  else if (sort === 'pool') list = list.slice().sort((a, b) => (b.eRes > a.eRes ? 1 : b.eRes < a.eRes ? -1 : 0));
  const box = $('xlist');
  if (!list.length) { box.innerHTML = '<p class="st">' + (all.length ? 'No launch matches “' + esc(q) + '”.' : 'No launches yet. <a href="launch.html">Be the first →</a>') + '</p>'; return; }
  box.innerHTML = '<div class="xgrid">' + list.map((x) =>
    '<article class="xcard">' +
      '<div class="xtop">' + avatar(x, x.symbol, 52) + '<span class="nm"><b>' + esc(x.name) + '</b><em>$' + esc(x.symbol) + '</em></span><span class="age">' + ago(x.launchedAt) + '</span></div>' +
      '<p class="xdesc" data-desc="' + x.token + '"></p>' +
      '<div class="xnum"><div><span>Market cap</span><b>' + eth(x.mcap) + ' ETH</b></div><div><span>Pool</span><b>' + eth(x.eRes) + ' ETH</b></div><div><span>Fee</span><b>' + pct(x.feeBps) + '</b></div></div>' +
      '<div class="xmeta"><span>Creator ' + link('address', x.creator) + '</span><span>Token ' + link('token', x.token) + '</span></div>' +
      '<div class="xacts"><a class="xgo" href="' + tokenUrl(x.token) + '">→ Chart &amp; trade</a><a class="xrep" href="' + report(x.token) + '">Avio report</a></div>' +
    '</article>').join('') + '</div>';
  fillLogos(box, list);
  list.forEach((x) => tokenInfo(x).then((inf) => {
    const el = box.querySelector('[data-desc="' + x.token + '"]');
    if (el && inf && inf.description) el.textContent = inf.description;
  }));
}

async function init() {
  if (!PAD) {
    $('xlist').innerHTML = '<p class="st">Launches will appear here once the launchpad contract is live on Ink.</p>';
    ['xcount', 'xpool', 'xday'].forEach((id) => ($(id).textContent = '—'));
    return;
  }
  $('xlist').innerHTML = '<p class="st">Reading launches from Ink…</p>';
  try {
    all = await withMarket(await allLaunches());
    const now = Date.now() / 1000;
    $('xcount').textContent = all.length.toLocaleString('en-US');
    $('xpool').textContent = eth(all.reduce((s, x) => s + x.eRes, 0n)) + ' ETH';
    $('xday').textContent = all.filter((x) => now - Number(x.launchedAt) < 86400).length.toLocaleString('en-US');
    render();
  } catch (err) {
    $('xlist').innerHTML = '<p class="st e">Could not read launches: ' + esc(errText(err)) + '</p>';
  }
  $('xq').addEventListener('input', render);
  $('xsort').addEventListener('change', render);
  const q = new URLSearchParams(location.search).get('q');
  if (q) { $('xq').value = q; render(); }
}

init();
