// Shared code for the launchpad pages (launch, explore, portfolio).
import { createPublicClient, createWalletClient, custom, http, formatEther, isAddress, parseAbiItem } from 'viem';
import { ink } from 'viem/chains';

export const cfg = window.AVIO || {};
const L = cfg.launchpad || {};
export const PAD = L.address && isAddress(L.address) ? L.address : null;
export const CHAIN = { ...ink, id: L.chainId || ink.id, rpcUrls: { default: { http: [L.rpc || ink.rpcUrls.default.http[0]] } } };
export const EXPLORER = (L.explorer || 'https://explorer.inkonchain.com').replace(/\/$/, '');
export const SUPPLY = 1_000_000_000n * 10n ** 18n;
export const MAX_LOGO = 24_000;
export const PLATFORM_FEE_BPS = 40;
export const pct = (bps) => (Number(bps) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }) + '%';

const launchTuple = { type: 'tuple[]', components: [
  { name: 'token', type: 'address' }, { name: 'creator', type: 'address' },
  { name: 'launchedAt', type: 'uint64' }, { name: 'launchBlock', type: 'uint64' }, { name: 'hasLogo', type: 'bool' }, { name: 'feeBps', type: 'uint16' },
  { name: 'tickUpper', type: 'int24' }, { name: 'liquidity', type: 'uint128' }] };
export const padAbi = [
  { type: 'function', name: 'launch', stateMutability: 'payable', inputs: [{ name: 'name', type: 'string' }, { name: 'symbol', type: 'string' }, { name: 'feeBps', type: 'uint256' }, { name: 'devBuyEth', type: 'uint256' }, { name: 'logo', type: 'bytes' }, { name: 'info', type: 'string' }], outputs: [{ name: 'token', type: 'address' }] },
  { type: 'function', name: 'launchFee', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'launchCount', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'recentLaunches', stateMutability: 'view', inputs: [{ name: 'offset', type: 'uint256' }, { name: 'limit', type: 'uint256' }], outputs: [launchTuple] },
  { type: 'function', name: 'poolState', stateMutability: 'view', inputs: [{ name: 'token', type: 'address' }], outputs: [{ name: 'sqrtPriceX96', type: 'uint160' }, { name: 'liquidity', type: 'uint128' }, { name: 'ethInPool', type: 'uint256' }, { name: 'tokensInPool', type: 'uint256' }] },
  { type: 'function', name: 'creatorEthPaid', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'pendingEth', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'heldTokenFees', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'launchIndexPlusOne', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'launchAt', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'tuple', components: launchTuple.components }] },
  { type: 'function', name: 'collectFees', stateMutability: 'nonpayable', inputs: [{ name: 'token', type: 'address' }], outputs: [{ type: 'uint256' }, { type: 'uint256' }] },
  { type: 'function', name: 'claimEth', stateMutability: 'nonpayable', inputs: [], outputs: [] },
  { type: 'event', name: 'Launched', inputs: [{ name: 'token', type: 'address', indexed: true }, { name: 'creator', type: 'address', indexed: true }, { name: 'feeBps', type: 'uint256' }, { name: 'name', type: 'string' }, { name: 'symbol', type: 'string' }, { name: 'startTick', type: 'int24' }, { name: 'devBuyEth', type: 'uint256' }, { name: 'devBuyTokens', type: 'uint256' }] },
];
const logoEvent = parseAbiItem('event TokenLogo(address indexed token, bytes logo)');
const infoEvent = parseAbiItem('event TokenInfo(address indexed token, string info)');
const erc20Abi = [
  { type: 'function', name: 'name', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
];
const Q192 = 1n << 192n;
/** ETH value of `amount` tokens at the pool price (sqrtPriceX96 = tokens per ETH, as a Q64.96 root). */
export const ethValue = (amount, sqrtP) => (sqrtP > 0n ? (amount * Q192) / (sqrtP * sqrtP) : 0n);

export const POOL_MANAGER = '0x360E68faCcca8cA495c1B759Fd9EEe466db9FB32';
export const UNIVERSAL_ROUTER = '0x112908dac86e20e7241b0927479ea3bf935d1fa0'; // Uniswap Universal Router v2.0 on Ink
export const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
export const V4_QUOTER = '0x8928074ca1b241d8ec02815881c1af11e8bc5219';
export const keyType = { type: 'tuple', components: [{ name: 'currency0', type: 'address' }, { name: 'currency1', type: 'address' }, { name: 'fee', type: 'uint24' }, { name: 'tickSpacing', type: 'int24' }, { name: 'hooks', type: 'address' }] };
/** The Uniswap V4 pool key of a launch. */
export const poolKeyOf = (l) => ({ currency0: '0x0000000000000000000000000000000000000000', currency1: l.token, fee: Number(l.feeBps) * 100, tickSpacing: 200, hooks: PAD });
export const erc20 = [
  { type: 'function', name: 'name', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'allowance', stateMutability: 'view', inputs: [{ type: 'address' }, { type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'approve', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'uint256' }], outputs: [{ type: 'bool' }] },
];
export const tokenUrl = (a) => 'token.html?t=' + a;

export const pub = createPublicClient({ chain: CHAIN, transport: http(), batch: { multicall: true } });

// ---------- formatting ----------
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const short = (a) => a.slice(0, 6) + '…' + a.slice(-4);
export const eth = (wei, dp = 4) => { const n = Number(formatEther(wei)); return n === 0 ? '0' : n < 10 ** -dp ? '<' + 10 ** -dp : n.toLocaleString('en-US', { maximumFractionDigits: dp }); };
export const tok = (wei) => { const n = Number(formatEther(wei)); return n < 1 && n > 0 ? n.toPrecision(3) : n.toLocaleString('en-US', { maximumFractionDigits: 0 }); };
export const ago = (ts) => { const s = Math.max(0, Math.floor(Date.now() / 1000) - Number(ts)); return s < 60 ? s + 's ago' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'; };
export const report = (a) => 'search.html?q=' + a + '&network=ink';
export const link = (path, a, text) => '<a href="' + EXPLORER + '/' + path + '/' + a + '" target="_blank" rel="noopener">' + esc(text || short(a)) + ' ↗</a>';
export const row = (k, v) => '<div class="r"><span>' + k + '</span><span>' + v + '</span></div>';
export const errText = (err) => err.shortMessage || err.message || String(err);

// ---------- logos ----------
export function logoMime(b) {
  if (!b || b.length < 12) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'image/gif';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return null;
}
const logoCache = new Map();
/** Object URL for a token's on-chain logo, or null. Reads the TokenLogo event at the launch block. */
export function logoUrl(l) {
  if (!l.hasLogo || !PAD) return Promise.resolve(null);
  const key = l.token.toLowerCase();
  if (!logoCache.has(key)) {
    logoCache.set(key, pub.getLogs({ address: PAD, event: logoEvent, args: { token: l.token }, fromBlock: l.launchBlock, toBlock: l.launchBlock })
      .then((logs) => {
        if (!logs.length) return null;
        const hex = logs[0].args.logo.slice(2);
        const b = new Uint8Array(hex.length / 2);
        for (let i = 0; i < b.length; i++) b[i] = parseInt(hex.substr(i * 2, 2), 16);
        const mime = logoMime(b); // only the four raster types the contract accepts
        return mime ? URL.createObjectURL(new Blob([b], { type: mime })) : null;
      }).catch(() => null));
  }
  return logoCache.get(key);
}
// ---------- description and links (creator-written, untrusted) ----------
const safeUrl = (u, hosts) => {
  if (typeof u !== 'string' || u.length > 200) return '';
  try { const x = new URL(u); if (x.protocol !== 'https:') return ''; if (hosts && !hosts.includes(x.hostname.replace(/^www\./, ''))) return ''; return x.href; } catch { return ''; }
};
/** Parse the TokenInfo JSON into plain, checked fields. */
export function parseInfo(text) {
  let j = {};
  try { j = JSON.parse(text); } catch { return { description: String(text || '').slice(0, 600) }; }
  return {
    description: typeof j.description === 'string' ? j.description.slice(0, 600) : '',
    website: safeUrl(j.website),
    x: safeUrl(j.x, ['x.com', 'twitter.com']),
    telegram: safeUrl(j.telegram, ['t.me', 'telegram.me']),
  };
}
const infoCache = new Map();
/** The launch's description and links, read from the TokenInfo event at its launch block. */
export function tokenInfo(l) {
  if (!PAD) return Promise.resolve(null);
  const k = l.token.toLowerCase();
  if (!infoCache.has(k)) {
    infoCache.set(k, pub.getLogs({ address: PAD, event: infoEvent, args: { token: l.token }, fromBlock: l.launchBlock, toBlock: l.launchBlock })
      .then((logs) => (logs.length ? parseInfo(logs[0].args.info) : null)).catch(() => null));
  }
  return infoCache.get(k);
}
/** Link chips for a parsed info. */
export function infoLinks(info) {
  if (!info) return '';
  return [['website', 'Website'], ['x', 'X'], ['telegram', 'Telegram']].filter(([k]) => info[k])
    .map(([k, t]) => '<a class="tlink" href="' + esc(info[k]) + '" target="_blank" rel="noopener nofollow ugc">' + t + ' ↗</a>').join('');
}

/** Placeholder avatar markup; fill it later with fillLogos(). */
export function avatar(l, symbol, size = 40) {
  const hue = parseInt(l.token.slice(2, 6), 16) % 360;
  return '<span class="lpav" data-logo="' + l.token + '" style="width:' + size + 'px;height:' + size + 'px;background:hsl(' + hue + ' 55% 30%)">' + esc((symbol || '?').slice(0, 1)) + '</span>';
}
export function fillLogos(root, launches) {
  const by = new Map(launches.map((l) => [l.token.toLowerCase(), l]));
  root.querySelectorAll('[data-logo]').forEach((el) => {
    const l = by.get(el.getAttribute('data-logo').toLowerCase());
    if (!l) return;
    logoUrl(l).then((url) => { if (url) { el.textContent = ''; el.style.background = 'none'; const img = new Image(); img.alt = ''; img.src = url; el.appendChild(img); } });
  });
}

// ---------- reads ----------
/** Every launch, newest first (up to `max`). */
export async function allLaunches(max = 500) {
  if (!PAD) return [];
  const n = Number(await pub.readContract({ address: PAD, abi: padAbi, functionName: 'launchCount' }));
  const out = [];
  for (let off = 0; off < Math.min(n, max); off += 100) {
    out.push(...(await pub.readContract({ address: PAD, abi: padAbi, functionName: 'recentLaunches', args: [BigInt(off), 100n] })));
  }
  return out;
}

/** Adds name, symbol, pool ETH, price and market cap to each launch (multicall). */
export async function withMarket(launches) {
  const calls = launches.flatMap((l) => [
    { address: l.token, abi: erc20Abi, functionName: 'name' },
    { address: l.token, abi: erc20Abi, functionName: 'symbol' },
    { address: PAD, abi: padAbi, functionName: 'poolState', args: [l.token] },
  ]);
  const res = calls.length ? await pub.multicall({ contracts: calls, allowFailure: true }) : [];
  return launches.map((l, i) => {
    const [n, s, st] = res.slice(i * 3, i * 3 + 3).map((x) => (x.status === 'success' ? x.result : null));
    const sqrtP = st ? st[0] : 0n;
    return { ...l, name: n || '?', symbol: s || '?', sqrtP, eRes: st ? st[2] : 0n, tRes: st ? st[3] : 0n, mcap: ethValue(SUPPLY, sqrtP) };
  });
}

export async function balancesOf(launches, owner) {
  const res = launches.length ? await pub.multicall({ contracts: launches.map((l) => ({ address: l.token, abi: erc20Abi, functionName: 'balanceOf', args: [owner] })), allowFailure: true }) : [];
  return res.map((x) => (x.status === 'success' ? x.result : 0n));
}

// ---------- wallet: the header's Connect wallet (main.js, EIP-6963) ----------
let wallet = null;
const W = () => window.AvioWallet;
export const getAccount = () => (W() ? W().getAccount() : null);
export const getWallet = () => {
  const p = W() && W().getProvider();
  if (!p) return null;
  if (!wallet || wallet._p !== p) { wallet = createWalletClient({ chain: CHAIN, transport: custom(p) }); wallet._p = p; }
  return wallet;
};
/** Opens the wallet picker if needed, then makes sure the wallet is on Ink. */
export async function connect() {
  if (!W()) throw new Error('Wallet support did not load. Refresh the page.');
  const account = await W().connect();
  const w = getWallet();
  try { await w.switchChain({ id: CHAIN.id }); }
  catch (e) {
    if (e.code === 4902 || /Unrecognized chain|not been added|wallet_addEthereumChain/i.test(e.message || '')) await w.addChain({ chain: CHAIN });
    else throw e;
  }
  return account;
}
export function onAccountChange(fn) { if (W()) W().onChange(fn); }
/** The account restored from the last visit, if the wallet still trusts the site. */
export async function eagerConnect() { return W() ? W().ready : null; }
