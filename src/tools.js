// Registers every Avio tool on an MCP server. All tools are read-only.
import { z } from 'zod';
import { NETWORKS, NETWORK_IDS, EVM_IDS, getNetwork } from './networks.js';
import * as evm from './evm.js';
import * as solana from './solana.js';

const json = (v) => JSON.stringify(v, (_, x) => (typeof x === 'bigint' ? x.toString() : x), 2);

const network = z.string().describe(`Network id: ${NETWORK_IDS.join(', ')}.`);
const evmNetwork = z.string().describe(`EVM network id: ${EVM_IDS.join(', ')}.`);
const blockNum = z.union([z.number().int().nonnegative(), z.string()]);

function pick(name, kinds = ['evm', 'solana']) {
  const net = getNetwork(name);
  if (!kinds.includes(net.kind)) throw new Error(`This tool is not available on ${net.name}. Use one of: ${EVM_IDS.join(', ')}.`);
  return net;
}

export function registerTools(server) {
  const tool = (name, title, description, inputSchema, run) =>
    server.registerTool(name, {
      title, description, inputSchema,
      annotations: { readOnlyHint: true, openWorldHint: true, destructiveHint: false },
    }, async (args) => {
      try {
        return { content: [{ type: 'text', text: json(await run(args)) }] };
      } catch (e) {
        return { isError: true, content: [{ type: 'text', text: `Error: ${[e?.shortMessage || e?.message || String(e), e?.details].filter((x, i, a) => x && a.indexOf(x) === i).join(' — ')}` }] };
      }
    });

  tool('list_networks', 'List networks',
    'Lists the blockchains Avio Protocol can query, with chain IDs, native currency and explorer.',
    {}, async () => Object.values(NETWORKS).map((n) => ({
      id: n.id, name: n.name, type: n.kind, chainId: n.chainId, currency: n.currency.symbol, explorer: n.explorer,
    })));

  tool('get_balance', 'Native balance',
    'Native coin balance of an address (ETH on Robinhood Chain, Base and Ink; BNB on BNB Chain; SOL on Solana).',
    { network, address: z.string().describe('Wallet or contract address (0x… for EVM, base58 for Solana).') },
    ({ network: n, address }) => { const net = pick(n); return (net.kind === 'evm' ? evm : solana).balance(net, address); });

  tool('get_token_balance', 'Token balance',
    'Balance of an ERC-20 token (EVM) or SPL token (Solana) held by an address, with symbol and decimals.',
    { network, token: z.string().describe('Token contract address (EVM) or mint address (Solana).'), holder: z.string().describe('Holder wallet address.') },
    ({ network: n, token, holder }) => { const net = pick(n); return (net.kind === 'evm' ? evm : solana).tokenBalance(net, token, holder); });

  tool('get_token_info', 'Token info',
    'Name, symbol, decimals, total supply, burned amount and owner of an ERC-20 token; or supply, decimals and mint/freeze authorities of an SPL token.',
    { network, token: z.string().describe('Token contract or mint address.') },
    ({ network: n, token }) => { const net = pick(n); return (net.kind === 'evm' ? evm : solana).tokenInfo(net, token); });

  tool('get_token_holders', 'Token holders',
    'Holder count and the largest holders of a token, with each share of the supply, burn addresses and contracts flagged, and concentration figures. ' +
    'EVM: counted from the chain itself (or the explorer API on Ink); tokens with very long histories may be refused. Solana: the largest token accounts.',
    { network, token: z.string().describe('Token contract or mint address.'), limit: z.number().int().min(1).max(25).optional().describe('How many top holders to return (default 10).') },
    ({ network: n, token, limit }) => { const net = pick(n); return (net.kind === 'evm' ? evm : solana).tokenHolders(net, token, limit || 10); });

  tool('get_block', 'Block',
    'A block (or Solana slot): number, hash, time, age and transaction count. Omit number for the latest.',
    { network, number: blockNum.optional().describe('Block number or Solana slot. Omit for latest.') },
    ({ network: n, number }) => { const net = pick(n); return (net.kind === 'evm' ? evm : solana).block(net, number); });

  tool('get_transaction', 'Transaction',
    'A transaction with its status, fee and token transfers. EVM: 0x hash. Solana: base58 signature.',
    { network, hash: z.string().describe('Transaction hash or Solana signature.') },
    ({ network: n, hash }) => { const net = pick(n); return (net.kind === 'evm' ? evm : solana).transaction(net, hash); });

  tool('inspect_address', 'Inspect address',
    'Whether an address is a wallet or a contract/program. EVM: bytecode size and EIP-1967 proxy implementation. Solana: owner program and account type.',
    { network, address: z.string() },
    ({ network: n, address }) => { const net = pick(n); return (net.kind === 'evm' ? evm : solana).code(net, address); });

  tool('get_logs', 'Event logs',
    'Event logs emitted by a contract over a block range (at most 2,000 blocks; default the last 1,000). Pass an event signature to decode, e.g. "Transfer(address indexed from, address indexed to, uint256 value)". EVM only.',
    {
      network: evmNetwork, address: z.string().describe('Contract address.'),
      fromBlock: blockNum.optional(), toBlock: blockNum.optional(),
      event: z.string().optional().describe('Event signature to filter and decode.'),
    },
    ({ network: n, ...rest }) => evm.logs(pick(n, ['evm']), rest));

  tool('read_storage', 'Read storage slot',
    'Reads a raw 32-byte storage slot of a contract. EVM only.',
    { network: evmNetwork, address: z.string(), slot: z.string().describe('Slot as a number or 0x hex.') },
    ({ network: n, address, slot }) => evm.storage(pick(n, ['evm']), address, slot));

  tool('call_contract', 'Call contract (read-only)',
    'Calls a view/pure function and decodes the result. Signature example: "balanceOf(address) view returns (uint256)". EVM only.',
    {
      network: evmNetwork, address: z.string().describe('Contract address.'),
      signature: z.string().describe('Function signature with return types.'),
      args: z.array(z.any()).optional().describe('Arguments in order. Big numbers as strings.'),
      from: z.string().optional(), blockNumber: blockNum.optional(),
    },
    ({ network: n, ...rest }) => evm.callContract(pick(n, ['evm']), rest));

  tool('simulate_transaction', 'Simulate transaction',
    'Dry-runs a transaction on current state without signing or sending it. Returns success or the revert reason, plus gas and fee. ' +
    'EVM: give from, to, and either data or signature+args, and optional value in whole native units (e.g. "0.1"). Solana: give an unsigned transaction as base64 in "transaction".',
    {
      network, from: z.string().optional(), to: z.string().optional(),
      value: z.string().optional().describe('Native amount in whole units, e.g. "0.05".'),
      data: z.string().optional().describe('Raw calldata (0x…).'),
      signature: z.string().optional().describe('Function signature to encode instead of data, e.g. "transfer(address,uint256)".'),
      args: z.array(z.any()).optional(),
      transaction: z.string().optional().describe('Solana only: base64 serialized transaction.'),
    },
    ({ network: n, transaction, ...rest }) => {
      const net = pick(n);
      return net.kind === 'evm' ? evm.simulate(net, rest) : solana.simulate(net, transaction);
    });

  tool('get_gas_price', 'Gas price',
    'Current gas price (EVM, in gwei) or recent priority fees (Solana).',
    { network },
    ({ network: n }) => { const net = pick(n); return net.kind === 'evm' ? evm.gasPrice(net) : solana.fees(net); });

  tool('audit_admin_powers', 'Check admin powers',
    'Quick risk check of a token or contract: looks for mint, pause, blacklist, fee, trading-limit and upgrade functions and reports the owner. ' +
    'On Solana, reports mint and freeze authority. A heuristic, not an audit.',
    { network, address: z.string().describe('Contract or mint address.') },
    async ({ network: n, address }) => {
      const net = pick(n);
      if (net.kind === 'evm') return evm.auditAdminPowers(net, address);
      const i = await solana.tokenInfo(net, address);
      return { network: net.id, mint: i.mint, mintAuthority: i.mintAuthority, freezeAuthority: i.freezeAuthority,
        canMintMore: i.canMintMore, canFreezeAccounts: i.canFreezeAccounts, program: i.program };
    });
}
