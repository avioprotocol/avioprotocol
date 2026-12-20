// The five networks Avio Protocol serves. Robinhood Chain is the home network:
// it is listed first and used whenever a request names no network. Every RPC URL can be overridden with an
// environment variable (e.g. RPC_BASE=https://...) to use a private provider.

export const NETWORKS = {
  robinhood: {
    id: 'robinhood', name: 'Robinhood Chain', kind: 'evm', chainId: 4663,
    currency: { symbol: 'ETH', decimals: 18 },
    rpc: process.env.RPC_ROBINHOOD || 'https://rpc.mainnet.chain.robinhood.com',
    explorer: 'https://robinhoodchain.blockscout.com',
  },
  base: {
    id: 'base', name: 'Base', kind: 'evm', chainId: 8453,
    currency: { symbol: 'ETH', decimals: 18 },
    rpc: process.env.RPC_BASE || 'https://mainnet.base.org',
    // the official public node refuses eth_getLogs, so log queries use a node that allows them
    logsRpc: process.env.RPC_BASE || 'https://base-rpc.publicnode.com',
    explorer: 'https://basescan.org',
  },
  bnb: {
    id: 'bnb', name: 'BNB Chain', kind: 'evm', chainId: 56,
    currency: { symbol: 'BNB', decimals: 18 },
    rpc: process.env.RPC_BNB || 'https://bsc-dataseed.bnbchain.org',
    logsRpc: process.env.RPC_BNB || 'https://bsc-rpc.publicnode.com',
    explorer: 'https://bscscan.com',
  },
  ink: {
    id: 'ink', name: 'Ink', kind: 'evm', chainId: 57073,
    currency: { symbol: 'ETH', decimals: 18 },
    rpc: process.env.RPC_INK || 'https://rpc-gel.inkonchain.com',
    explorer: 'https://explorer.inkonchain.com',
  },
  solana: {
    id: 'solana', name: 'Solana', kind: 'solana', chainId: null,
    currency: { symbol: 'SOL', decimals: 9 },
    rpc: process.env.RPC_SOLANA || 'https://api.mainnet-beta.solana.com',
    explorer: 'https://solscan.io',
  },
};

export const DEFAULT_NETWORK = 'robinhood';
export const NETWORK_IDS = Object.keys(NETWORKS);
export const EVM_IDS = NETWORK_IDS.filter((k) => NETWORKS[k].kind === 'evm');

// accept a few common aliases so the AI does not have to be exact
const ALIASES = {
  bsc: 'bnb', 'bnb chain': 'bnb', binance: 'bnb', bnbchain: 'bnb',
  'robinhood chain': 'robinhood', rh: 'robinhood',
  sol: 'solana', 'base mainnet': 'base', 'ink mainnet': 'ink',
};

export function getNetwork(name) {
  const key = String(name || DEFAULT_NETWORK).trim().toLowerCase();
  const id = NETWORKS[key] ? key : ALIASES[key];
  if (!id) throw new Error(`Unknown network "${name}". Use one of: ${NETWORK_IDS.join(', ')}.`);
  return NETWORKS[id];
}

export function explorerLink(net, type, value) {
  if (net.id === 'solana') return `${net.explorer}/${type === 'address' ? 'account' : type}/${value}`;
  return `${net.explorer}/${type}/${value}`;
}
