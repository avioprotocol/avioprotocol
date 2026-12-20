// Read-only helpers for EVM networks (Base, BNB Chain, Robinhood Chain, Ink).
// Nothing here can sign or send a transaction: there is no key anywhere in this server.
import {
  createPublicClient, http, defineChain, isAddress, getAddress, formatUnits, parseUnits,
  parseAbiItem, encodeFunctionData, decodeFunctionResult, toFunctionSelector, erc20Abi,
  decodeEventLog, BaseError, ContractFunctionRevertedError, hexToBigInt, isHex, keccak256, toHex,
} from 'viem';
import { explorerLink } from './networks.js';

const clients = new Map();
function makeClient(net, url) {
  const chain = defineChain({
    id: net.chainId, name: net.name,
    nativeCurrency: { name: net.currency.symbol, symbol: net.currency.symbol, decimals: net.currency.decimals },
    rpcUrls: { default: { http: [url] } },
  });
  return createPublicClient({ chain, transport: http(url, { timeout: 15_000, retryCount: 1 }) });
}
function client(net) {
  if (!clients.has(net.id)) clients.set(net.id, makeClient(net, net.rpc));
  return clients.get(net.id);
}
// some public nodes refuse eth_getLogs; those networks name a separate node for logs
function logsClient(net) {
  if (!net.logsRpc || net.logsRpc === net.rpc) return client(net);
  const key = net.id + ':logs';
  if (!clients.has(key)) clients.set(key, makeClient(net, net.logsRpc));
  return clients.get(key);
}

export function addr(a, label = 'address') {
  if (!isAddress(String(a || ''), { strict: false })) throw new Error(`Invalid ${label}: "${a}". Expected a 0x… 20-byte address.`);
  return getAddress(a);
}

const TRANSFER = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)');

async function tryRead(c, address, functionName, abi = erc20Abi) {
  try { return await c.readContract({ address, abi, functionName }); } catch { return null; }
}

export async function balance(net, address) {
  const a = addr(address);
  const wei = await client(net).getBalance({ address: a });
  return {
    network: net.id, address: a, balance: formatUnits(wei, net.currency.decimals),
    symbol: net.currency.symbol, raw: wei.toString(), explorer: explorerLink(net, 'address', a),
  };
}

export async function tokenBalance(net, token, holder) {
  const c = client(net), t = addr(token, 'token address'), h = addr(holder, 'holder address');
  const [raw, decimals, symbol] = await Promise.all([
    c.readContract({ address: t, abi: erc20Abi, functionName: 'balanceOf', args: [h] }),
    tryRead(c, t, 'decimals'), tryRead(c, t, 'symbol'),
  ]);
  const d = decimals ?? 18;
  return { network: net.id, token: t, holder: h, symbol, decimals: d, balance: formatUnits(raw, d), raw: raw.toString() };
}

const OWNER_ABI = [parseAbiItem('function owner() view returns (address)')];
const DEAD = ['0x000000000000000000000000000000000000dEaD', '0x0000000000000000000000000000000000000000'];

export async function tokenInfo(net, token) {
  const c = client(net), t = addr(token, 'token address');
  const code = await c.getCode({ address: t });
  if (!code || code === '0x') throw new Error(`${t} has no contract code on ${net.name}; it is not a token.`);
  const [name, symbol, decimals, totalSupply, owner] = await Promise.all([
    tryRead(c, t, 'name'), tryRead(c, t, 'symbol'), tryRead(c, t, 'decimals'), tryRead(c, t, 'totalSupply'),
    tryRead(c, t, 'owner', OWNER_ABI),
  ]);
  const d = decimals ?? 18;
  const burned = await Promise.all(DEAD.map((x) =>
    c.readContract({ address: t, abi: erc20Abi, functionName: 'balanceOf', args: [x] }).catch(() => 0n)));
  const burnedTotal = burned.reduce((s, v) => s + v, 0n);
  return {
    network: net.id, token: t, name, symbol, decimals: d,
    totalSupply: totalSupply == null ? null : formatUnits(totalSupply, d),
    burned: formatUnits(burnedTotal, d),
    owner, ownerRenounced: owner ? /^0x0{40}$/i.test(owner) : null,
    explorer: explorerLink(net, 'token', t),
  };
}

export async function block(net, number) {
  const c = client(net);
  const b = number == null || number === 'latest'
    ? await c.getBlock({ blockTag: 'latest' })
    : await c.getBlock({ blockNumber: BigInt(number) });
  return {
    network: net.id, number: b.number.toString(), hash: b.hash,
    time: new Date(Number(b.timestamp) * 1000).toISOString(),
    ageSeconds: Math.max(0, Math.round(Date.now() / 1000 - Number(b.timestamp))),
    transactions: b.transactions.length, gasUsed: b.gasUsed.toString(), gasLimit: b.gasLimit.toString(),
    baseFeeGwei: b.baseFeePerGas != null ? formatUnits(b.baseFeePerGas, 9) : null,
    explorer: explorerLink(net, 'block', b.number.toString()),
  };
}

export async function transaction(net, hash) {
  if (!isHex(hash) || hash.length !== 66) throw new Error(`Invalid transaction hash "${hash}". Expected 0x followed by 64 hex characters.`);
  const c = client(net);
  const [tx, rc] = await Promise.all([
    c.getTransaction({ hash }),
    c.getTransactionReceipt({ hash }).catch(() => null),
  ]);
  const out = {
    network: net.id, hash, from: tx.from, to: tx.to, contractCreated: rc?.contractAddress ?? null,
    value: formatUnits(tx.value, net.currency.decimals) + ' ' + net.currency.symbol,
    status: rc ? rc.status : 'pending', block: tx.blockNumber?.toString() ?? null,
    method: tx.input && tx.input.length >= 10 ? tx.input.slice(0, 10) : null,
    explorer: explorerLink(net, 'tx', hash),
  };
  if (rc) {
    const fee = rc.gasUsed * (rc.effectiveGasPrice ?? tx.gasPrice ?? 0n);
    out.gasUsed = rc.gasUsed.toString();
    out.fee = formatUnits(fee, net.currency.decimals) + ' ' + net.currency.symbol;
    out.logCount = rc.logs.length;
    // decode ERC-20 transfers with the token's symbol and decimals
    const transfers = [];
    for (const log of rc.logs) {
      if (log.topics.length !== 3) continue; // ERC-721 has 4 topics
      try {
        const ev = decodeEventLog({ abi: [TRANSFER], data: log.data, topics: log.topics });
        transfers.push({ token: log.address, from: ev.args.from, to: ev.args.to, raw: ev.args.value });
      } catch { /* not a Transfer */ }
    }
    const meta = {};
    await Promise.all([...new Set(transfers.map((x) => x.token))].slice(0, 10).map(async (t) => {
      const [s, d] = await Promise.all([tryRead(c, t, 'symbol'), tryRead(c, t, 'decimals')]);
      meta[t] = { s, d: d ?? 18 };
    }));
    out.tokenTransfers = transfers.slice(0, 50).map((x) => ({
      token: x.token, symbol: meta[x.token]?.s ?? null, from: x.from, to: x.to,
      amount: formatUnits(x.raw, meta[x.token]?.d ?? 18),
    }));
  }
  return out;
}

export async function logs(net, { address, fromBlock, toBlock, event }) {
  const c = logsClient(net), a = addr(address, 'contract address');
  // leave a small margin under the head: load-balanced public nodes can lag a block or two behind each other
  const latest = await c.getBlockNumber();
  const to = toBlock == null ? (latest > 2n ? latest - 2n : latest) : BigInt(toBlock);
  let from = fromBlock == null ? (to > 1000n ? to - 1000n : 0n) : BigInt(fromBlock);
  if (to < from) throw new Error('toBlock must be greater than or equal to fromBlock.');
  if (to - from > 2000n) throw new Error('Block range too large: query at most 2,000 blocks per call.');
  const ev = event ? parseAbiItem(event.startsWith('event ') ? event : `event ${event}`) : undefined;
  const asked = from;
  let items;
  // busy contracts can exceed a node's result cap: keep the newest blocks and shrink the range
  for (let tries = 0; ; tries++) {
    try {
      items = await c.getLogs({ address: a, event: ev, fromBlock: from, toBlock: to });
      break;
    } catch (e) {
      const why = String(e?.details || e?.shortMessage || e?.message || e);
      if (/max results|too many|exceed.*(range|results|logs)|response size|limit.*results/i.test(why) && to > from && tries < 5) {
        from = to - (to - from) / 4n;
        continue;
      }
      if (/limit|not (supported|allowed)|forbidden|exceed/i.test(why)) {
        throw new Error(`The RPC node for ${net.name} refused the log query (${why}). ` +
          `Set RPC_${net.id.toUpperCase()} to a provider URL (Alchemy, QuickNode, Ankr…) to enable it.`);
      }
      throw e;
    }
  }
  return {
    network: net.id, address: a, fromBlock: from.toString(), toBlock: to.toString(),
    ...(from !== asked ? { narrowed: `Too many logs in the requested range; showing blocks ${from}-${to} only.` } : {}),
    count: items.length, truncated: items.length > 100,
    logs: items.slice(-100).map((l) => ({
      block: l.blockNumber?.toString(), tx: l.transactionHash, event: l.eventName ?? null,
      args: l.args ?? null, topics: ev ? undefined : l.topics, data: ev ? undefined : l.data,
    })),
  };
}

// where common proxies keep their implementation address
const slotOf = (label, minusOne) => {
  const h = hexToBigInt(keccak256(toHex(label)));
  return '0x' + (minusOne ? h - 1n : h).toString(16).padStart(64, '0');
};
const IMPL_SLOTS = [
  ['EIP-1967', slotOf('eip1967.proxy.implementation', true)],
  ['ZeppelinOS (legacy)', slotOf('org.zeppelinos.proxy.implementation', false)],
];

const BEACON_SLOT = slotOf('eip1967.proxy.beacon', true);
const IMPL_ABI = [parseAbiItem('function implementation() view returns (address)')];
const nonZero = (v) => v && hexToBigInt(v) !== 0n;
const slotAddr = (v) => getAddress('0x' + v.slice(-40));

// recognise the common proxy patterns so audits look at the code that actually runs
async function findProxy(c, a, bytecode) {
  const m = /^0x363d3d373d3d3d363d73([0-9a-f]{40})5af43d82803e903d91602b57fd5bf3/i.exec(bytecode);
  if (m) return { standard: 'EIP-1167 minimal proxy', implementation: getAddress('0x' + m[1]) };
  const vals = await Promise.all(IMPL_SLOTS.map(([, slot]) => c.getStorageAt({ address: a, slot }).catch(() => null)));
  const i = vals.findIndex(nonZero);
  if (i >= 0) return { standard: IMPL_SLOTS[i][0], implementation: slotAddr(vals[i]) };
  const b = await c.getStorageAt({ address: a, slot: BEACON_SLOT }).catch(() => null);
  if (nonZero(b)) {
    const beacon = slotAddr(b);
    const impl = await c.readContract({ address: beacon, abi: IMPL_ABI, functionName: 'implementation' }).catch(() => null);
    return { standard: 'EIP-1967 beacon', beacon, implementation: impl ? getAddress(impl) : null };
  }
  return null;
}

export async function code(net, address) {
  const c = client(net), a = addr(address);
  const bytecode = await c.getCode({ address: a });
  const size = bytecode && bytecode !== '0x' ? (bytecode.length - 2) / 2 : 0;
  let proxy = null;
  if (size) proxy = await findProxy(c, a, bytecode);
  return {
    network: net.id, address: a, isContract: size > 0, bytecodeBytes: size,
    proxy,
    explorer: explorerLink(net, 'address', a),
  };
}

export async function storage(net, address, slot) {
  const a = addr(address);
  const s = isHex(String(slot)) ? slot : '0x' + BigInt(slot).toString(16);
  const value = await client(net).getStorageAt({ address: a, slot: s });
  return { network: net.id, address: a, slot: s, value };
}

function fnItem(signature) {
  const sig = signature.trim().startsWith('function ') ? signature.trim() : `function ${signature.trim()}`;
  const item = parseAbiItem(sig);
  if (item.type !== 'function') throw new Error('signature must describe a function.');
  return item;
}

// convert JSON args to what viem expects: big numbers as BigInt, nested arrays kept
function coerce(inputs, args) {
  return inputs.map((p, i) => {
    const v = args[i];
    if (/^u?int\d*$/.test(p.type)) return BigInt(v);
    if (p.type.endsWith('[]') && Array.isArray(v) && /^u?int/.test(p.type)) return v.map(BigInt);
    return v;
  });
}

export async function callContract(net, { address, signature, args = [], from, blockNumber }) {
  const a = addr(address, 'contract address'), item = fnItem(signature);
  const data = encodeFunctionData({ abi: [item], args: coerce(item.inputs, args) });
  const res = await client(net).call({
    to: a, data, account: from ? addr(from, 'from') : undefined,
    blockNumber: blockNumber != null ? BigInt(blockNumber) : undefined,
  });
  const decoded = item.outputs.length ? decodeFunctionResult({ abi: [item], data: res.data ?? '0x' }) : null;
  return { network: net.id, address: a, function: item.name, result: decoded, raw: res.data ?? '0x' };
}

function buildTx(net, { from, to, value, data, signature, args = [] }) {
  const tx = { account: from ? addr(from, 'from') : undefined, to: to ? addr(to, 'to') : undefined };
  if (value != null && value !== '') tx.value = parseUnits(String(value), net.currency.decimals);
  if (signature) { const item = fnItem(signature); tx.data = encodeFunctionData({ abi: [item], args: coerce(item.inputs, args) }); }
  else if (data) tx.data = data;
  return tx;
}

function revertReason(err) {
  if (err instanceof BaseError) {
    const r = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (r?.reason) return r.reason;
    const raw = err.walk((e) => e?.data && typeof e.data === 'string');
    return err.details || err.shortMessage || raw?.data || err.message;
  }
  return err?.message || String(err);
}

export async function simulate(net, input) {
  const c = client(net), tx = buildTx(net, input);
  const out = { network: net.id, from: tx.account ?? null, to: tx.to ?? null, value: input.value ?? '0' };
  try {
    const res = await c.call(tx);
    out.success = true;
    out.returnData = res.data ?? '0x';
  } catch (e) {
    out.success = false;
    out.revertReason = revertReason(e);
    return out;
  }
  try {
    const [gas, price] = await Promise.all([c.estimateGas(tx), c.getGasPrice()]);
    out.gas = gas.toString();
    out.gasPriceGwei = formatUnits(price, 9);
    out.estimatedFee = formatUnits(gas * price, net.currency.decimals) + ' ' + net.currency.symbol;
  } catch (e) {
    out.gasNote = 'Call succeeded but gas could not be estimated: ' + revertReason(e);
  }
  out.note = 'Snapshot of current state. Nothing was signed or sent; check details again in your wallet.';
  return out;
}

// common admin functions that can affect token holders
const RISKY = {
  mint: ['mint(address,uint256)', 'mint(uint256)', 'mintTo(address,uint256)'],
  pause: ['pause()', 'unpause()'],
  blacklist: ['blacklist(address)', 'addToBlacklist(address)', 'setBlacklist(address,bool)', 'blockAddress(address)', 'addBlacklist(address)'],
  fees: ['setFee(uint256)', 'setFees(uint256,uint256)', 'setTaxFee(uint256)', 'setBuyFee(uint256)', 'setSellFee(uint256)', 'updateFees(uint256,uint256)'],
  limits: ['setMaxTxAmount(uint256)', 'setMaxWallet(uint256)', 'setMaxWalletSize(uint256)', 'setTradingEnabled(bool)', 'enableTrading()'],
  upgrade: ['upgradeTo(address)', 'upgradeToAndCall(address,bytes)'],
  ownership: ['transferOwnership(address)', 'renounceOwnership()'],
};

export async function auditAdminPowers(net, address) {
  const info = await code(net, address);
  if (!info.isContract) throw new Error(`${info.address} is not a contract on ${net.name}.`);
  const c = client(net);
  const targets = [info.address];
  if (info.proxy?.implementation) targets.push(info.proxy.implementation);
  const codes = await Promise.all(targets.map((a) => c.getCode({ address: a })));
  const hay = codes.join('').toLowerCase();
  const found = {};
  for (const [group, sigs] of Object.entries(RISKY)) {
    const hits = sigs.filter((s) => hay.includes('63' + toFunctionSelector(`function ${s}`).slice(2)));
    if (hits.length) found[group] = hits;
  }
  const owner = await tryRead(c, info.address, 'owner', OWNER_ABI);
  return {
    network: net.id, address: info.address, proxy: info.proxy, owner,
    ownerRenounced: owner ? /^0x0{40}$/i.test(owner) : null,
    functionsFound: found,
    note: 'Heuristic: looks for known function selectors in the bytecode. It can miss renamed functions and is not an audit.',
  };
}

export async function gasPrice(net) {
  const p = await client(net).getGasPrice();
  return { network: net.id, gasPriceGwei: formatUnits(p, 9) };
}
