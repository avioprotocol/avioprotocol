// Offline tests: no network access needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { NETWORKS, NETWORK_IDS, getNetwork } from '../src/networks.js';
import { addr } from '../src/evm.js';
import { units, pubkey } from '../src/solana.js';
import { registerTools } from '../src/tools.js';

async function connect() {
  const server = new McpServer({ name: 'test', version: '0' });
  registerTools(server);
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}

test('serves exactly five networks with the expected chain IDs', () => {
  assert.deepEqual(NETWORK_IDS, ['robinhood', 'base', 'bnb', 'ink', 'solana']);
  assert.equal(NETWORKS.base.chainId, 8453);
  assert.equal(NETWORKS.bnb.chainId, 56);
  assert.equal(NETWORKS.robinhood.chainId, 4663);
  assert.equal(NETWORKS.ink.chainId, 57073);
});

test('Robinhood Chain is the default network', () => {
  assert.equal(getNetwork().id, 'robinhood');
  assert.equal(getNetwork('').id, 'robinhood');
});

test('network names accept common aliases', () => {
  assert.equal(getNetwork('BSC').id, 'bnb');
  assert.equal(getNetwork('Robinhood Chain').id, 'robinhood');
  assert.equal(getNetwork('sol').id, 'solana');
  assert.throws(() => getNetwork('polygon'), /Unknown network/);
});

test('EVM addresses are validated and checksummed', () => {
  assert.equal(addr('0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'), '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913');
  assert.throws(() => addr('0x1234'), /Invalid address/);
});

test('Solana keys are validated', () => {
  assert.equal(pubkey('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'), '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM');
  assert.throws(() => pubkey('0xabc'), /Invalid Solana/);
});

test('token amounts are formatted exactly, without float rounding', () => {
  assert.equal(units(18410305469762396154n, 1), '1841030546976239615.4');
  assert.equal(units(1500000000n, 9), '1.5');
  assert.equal(units(0n, 6), '0');
  assert.equal(units(-25n, 2), '-0.25');
});

test('lists all 13 tools, all marked read-only', async () => {
  const c = await connect();
  const { tools } = await c.listTools();
  assert.equal(tools.length, 13);
  for (const t of tools) assert.equal(t.annotations?.readOnlyHint, true, t.name);
  await c.close();
});

test('list_networks works without touching the network', async () => {
  const c = await connect();
  const r = await c.callTool({ name: 'list_networks', arguments: {} });
  const nets = JSON.parse(r.content[0].text);
  assert.equal(nets.length, 5);
  assert.equal(nets[0].id, 'robinhood');
  assert.equal(nets[0].default, true);
  await c.close();
});

test('EVM-only tools refuse Solana with a clear message', async () => {
  const c = await connect();
  const r = await c.callTool({ name: 'get_logs', arguments: { network: 'solana', address: 'x' } });
  assert.equal(r.isError, true);
  assert.match(r.content[0].text, /not available on Solana/);
  await c.close();
});

test('bad input is reported as a tool error, not a crash', async () => {
  const c = await connect();
  const r = await c.callTool({ name: 'get_balance', arguments: { network: 'base', address: 'nope' } });
  assert.equal(r.isError, true);
  assert.match(r.content[0].text, /Invalid address/);
  await c.close();
});
