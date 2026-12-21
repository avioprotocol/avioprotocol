// Read-only helpers for Solana over plain JSON-RPC (no SDK needed).
import { explorerLink } from './networks.js';

const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const SIG = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;
const TOKEN_PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PQnRmV8BNZrhVpj'];

let rpcId = 0;
async function rpc(net, method, params = [], retried = false) {
  const res = await fetch(net.rpc, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method, params }),
    signal: AbortSignal.timeout(15_000),
  });
  // public nodes rate-limit bursts: wait a moment and try once more
  if (res.status === 429 && !retried) {
    await new Promise((r) => setTimeout(r, 800));
    return rpc(net, method, params, true);
  }
  if (res.status === 429) throw new Error(`Solana RPC ${method}: the public node is rate-limiting requests. Try again in a few seconds, or set RPC_SOLANA to a provider URL.`);
  if (!res.ok) throw new Error(`Solana RPC ${method} failed: HTTP ${res.status}`);
  const j = await res.json();
  if (j.error) throw new Error(`Solana RPC ${method}: ${j.error.message}`);
  return j.result;
}

export function pubkey(v, label = 'address') {
  if (!B58.test(String(v || ''))) throw new Error(`Invalid Solana ${label}: "${v}". Expected a base58 public key.`);
  return v;
}
// exact decimal formatting of an integer amount (no float rounding)
export function units(raw, decimals) {
  const neg = BigInt(raw) < 0n, v = (neg ? -BigInt(raw) : BigInt(raw)).toString().padStart(decimals + 1, '0');
  const out = decimals ? `${v.slice(0, -decimals)}.${v.slice(-decimals)}`.replace(/\.?0+$/, '') : v;
  return (neg ? '-' : '') + (out || '0');
}
const sol = (lamports) => units(lamports, 9);

export async function balance(net, address) {
  const a = pubkey(address);
  const r = await rpc(net, 'getBalance', [a, { commitment: 'confirmed' }]);
  return { network: net.id, address: a, balance: sol(r.value), symbol: 'SOL', raw: String(r.value), explorer: explorerLink(net, 'address', a) };
}

export async function tokenBalance(net, mint, owner) {
  const m = pubkey(mint, 'mint'), o = pubkey(owner, 'owner');
  const r = await rpc(net, 'getTokenAccountsByOwner', [o, { mint: m }, { encoding: 'jsonParsed', commitment: 'confirmed' }]);
  let raw = 0n, decimals = null;
  for (const acc of r.value) {
    const t = acc.account.data.parsed.info.tokenAmount;
    raw += BigInt(t.amount); decimals = t.decimals;
  }
  if (decimals == null) decimals = (await mintInfo(net, m)).decimals;
  return { network: net.id, mint: m, owner: o, decimals, balance: units(raw, decimals), raw: raw.toString(), tokenAccounts: r.value.length };
}

async function mintInfo(net, m) {
  const r = await rpc(net, 'getAccountInfo', [m, { encoding: 'jsonParsed', commitment: 'confirmed' }]);
  if (!r.value) throw new Error(`Account ${m} does not exist on Solana.`);
  if (!TOKEN_PROGRAMS.includes(r.value.owner) || r.value.data?.parsed?.type !== 'mint') throw new Error(`${m} is not an SPL token mint.`);
  return { ...r.value.data.parsed.info, program: r.value.owner };
}

export async function tokenInfo(net, mint) {
  const m = pubkey(mint, 'mint'), i = await mintInfo(net, m);
  const sup = BigInt(i.supply), d = i.decimals;
  return {
    network: net.id, mint: m, decimals: d,
    totalSupply: units(sup, d),
    mintAuthority: i.mintAuthority ?? null, freezeAuthority: i.freezeAuthority ?? null,
    canMintMore: !!i.mintAuthority, canFreezeAccounts: !!i.freezeAuthority,
    program: i.program === TOKEN_PROGRAMS[1] ? 'Token-2022' : 'SPL Token',
    explorer: explorerLink(net, 'token', m),
  };
}

export async function block(net, slot) {
  const latest = slot == null || slot === 'latest';
  let s = latest ? await rpc(net, 'getSlot', [{ commitment: 'confirmed' }]) : Number(slot);
  const opts = { transactionDetails: 'none', rewards: false, maxSupportedTransactionVersion: 0, commitment: 'confirmed' };
  let b;
  // the newest slot may not be served yet, and some slots are skipped: for "latest", step back a few slots
  for (let tries = 0; ; tries++) {
    try { b = await rpc(net, 'getBlock', [s, opts]); break; } catch (e) {
      if (latest && tries < 8 && /not yet available|skipped|not available/i.test(e.message)) { s -= 1; continue; }
      throw e;
    }
  }
  const t = b.blockTime;
  return {
    network: net.id, slot: String(s), blockHeight: b.blockHeight, hash: b.blockhash,
    time: t ? new Date(t * 1000).toISOString() : null,
    ageSeconds: t ? Math.max(0, Math.round(Date.now() / 1000 - t)) : null,
    explorer: explorerLink(net, 'block', s),
  };
}

export async function transaction(net, signature) {
  if (!SIG.test(String(signature || ''))) throw new Error(`Invalid Solana transaction signature "${signature}".`);
  const tx = await rpc(net, 'getTransaction', [signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }]);
  if (!tx) throw new Error('Transaction not found (it may be too old for this RPC node, or not confirmed yet).');
  const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey);
  const pre = tx.meta.preTokenBalances || [], post = tx.meta.postTokenBalances || [];
  const changes = post.map((p) => {
    const before = pre.find((q) => q.accountIndex === p.accountIndex);
    const delta = Number(p.uiTokenAmount.uiAmountString) - Number(before?.uiTokenAmount.uiAmountString ?? 0);
    return { mint: p.mint, owner: p.owner, change: delta.toString() };
  }).filter((x) => x.change !== '0');
  return {
    network: net.id, signature, slot: String(tx.slot),
    time: tx.blockTime ? new Date(tx.blockTime * 1000).toISOString() : null,
    status: tx.meta.err ? 'failed' : 'success', error: tx.meta.err ?? null,
    feePayer: keys[0], fee: sol(tx.meta.fee) + ' SOL',
    solChanges: keys.map((k, i) => ({ account: k, change: sol(tx.meta.postBalances[i] - tx.meta.preBalances[i]) }))
      .filter((x) => x.change !== '0').slice(0, 20),
    tokenChanges: changes.slice(0, 30),
    programs: [...new Set(tx.transaction.message.instructions.map((i) => i.program || i.programId))],
    explorer: explorerLink(net, 'tx', signature),
  };
}

export async function code(net, address) {
  const a = pubkey(address);
  const r = await rpc(net, 'getAccountInfo', [a, { encoding: 'base64', dataSlice: { offset: 0, length: 0 }, commitment: 'confirmed' }]);
  if (!r.value) return { network: net.id, address: a, exists: false };
  return {
    network: net.id, address: a, exists: true, executable: r.value.executable,
    owner: r.value.owner, lamports: String(r.value.lamports), space: r.value.space ?? null,
    kind: r.value.executable ? 'program' : r.value.owner === '11111111111111111111111111111111' ? 'wallet' : 'data account',
    explorer: explorerLink(net, 'address', a),
  };
}

// simulate a base64-encoded transaction (as produced by a wallet or dApp) without signing it
export async function simulate(net, txBase64) {
  if (!txBase64) throw new Error('For Solana, pass the unsigned transaction as base64 in "transaction".');
  let r;
  try {
    r = await rpc(net, 'simulateTransaction', [txBase64, {
      encoding: 'base64', sigVerify: false, replaceRecentBlockhash: true, commitment: 'confirmed',
    }]);
  } catch (e) {
    if (/deserialize|invalid.*(base64|transaction)/i.test(e.message)) {
      throw new Error('That is not a valid Solana transaction. Pass the full serialized transaction (unsigned is fine) as base64.');
    }
    throw e;
  }
  const v = r.value;
  return {
    network: net.id, success: !v.err, error: v.err ?? null, computeUnits: v.unitsConsumed ?? null,
    logs: (v.logs || []).slice(-30),
    note: 'Snapshot of current state. Nothing was signed or sent.',
  };
}

export async function fees(net) {
  const r = await rpc(net, 'getRecentPrioritizationFees', []);
  const vals = r.map((x) => x.prioritizationFee).sort((a, b) => a - b);
  const med = vals.length ? vals[Math.floor(vals.length / 2)] : 0;
  return { network: net.id, baseFeePerSignature: '0.000005 SOL', medianPriorityFeeMicroLamportsPerCU: med };
}

// largest token accounts of a mint, resolved to their owner wallets (the public RPC has no full holder count)
export async function tokenHolders(net, mint, limit = 10) {
  const m = pubkey(mint, 'mint'), info = await mintInfo(net, m);
  const supply = BigInt(info.supply), d = info.decimals;
  let largest;
  try {
    largest = (await rpc(net, 'getTokenLargestAccounts', [m, { commitment: 'confirmed' }])).value.slice(0, limit);
  } catch (e) {
    if (/rate-limit|429|too many/i.test(e.message)) {
      throw new Error('The public Solana RPC does not serve top-holder queries. Set RPC_SOLANA to a provider URL (Helius, QuickNode…) to enable holders on Solana.');
    }
    throw e;
  }
  const accs = largest.length
    ? (await rpc(net, 'getMultipleAccounts', [largest.map((a) => a.address), { encoding: 'jsonParsed', commitment: 'confirmed' }])).value
    : [];
  const pct = (v) => (supply > 0n ? Number((BigInt(v) * 1000000n) / supply) / 10000 : null);
  const top = largest.map((a, i) => ({
    rank: i + 1, tokenAccount: a.address, address: accs[i]?.data?.parsed?.info?.owner ?? null,
    balance: units(a.amount, d), percent: pct(a.amount), isBurn: false,
    isContract: null,
  }));
  const top10 = largest.slice(0, 10).reduce((s, a) => s + BigInt(a.amount), 0n);
  return {
    network: net.id, token: m, decimals: d, totalSupply: units(supply, d), holderCount: null, complete: false,
    top10Percent: pct(top10), largestWalletPercent: largest.length ? pct(largest[0].amount) : 0, top10WalletsPercent: pct(top10), burnedPercent: null,
    topHolders: top, source: 'largest token accounts (Solana RPC)',
    note: 'The public Solana RPC does not report a total holder count; this lists the largest token accounts.',
  };
}
