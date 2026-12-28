# Avio Launchpad (Ink)

Launch a token on [Ink](https://inkonchain.com) and open its Uniswap V2 pool in **one transaction**.
The pool's LP tokens are sent to the dead address, so the liquidity can never be pulled.

> **Status: not audited. Do not deploy to mainnet with real funds before an independent audit.**
> The contracts are tested against a fork of Ink mainnet (see below), not yet deployed anywhere.

This is a separate product from the Avio MCP server: the server is read-only and holds nothing,
while a launchpad moves funds. Keep the two apart in how you describe them.

## How a launch works

`launch(name, symbol, feeBps, devBuyEth, logo)` with `msg.value = launch fee + pool ETH + devBuyEth`:

1. Deploys a `LaunchToken`: 1,000,000,000 tokens, 18 decimals, all minted to the launchpad, with the
   creator's trading fee (`feeBps`, 100 = 1% to 1000 = 10%) fixed forever.
2. Creates the token/WETH pair on Uniswap V2 (or reuses an empty pair someone created in advance).
3. Puts **the whole supply** and the pool ETH into the pair; the LP tokens go to `0x…dEaD`.
4. Tells the token where its pool is, which switches the trading fee on.
5. Optional creator buy: spends `devBuyEth` buying from the new pool at its own price, capped at a
   quarter of the pool ETH (just under 20% of supply).
6. Pays the launch fee to the fee recipient.
7. If a logo was given, emits it in a `TokenLogo(token, logo)` event. Logos are PNG, JPEG, WebP or GIF
   (checked by their first bytes; SVG is refused), at most 24,000 bytes. The website crops and shrinks
   images to 256×256 before sending, and reads them back from the event at the launch's block.

The launchpad keeps no tokens, ETH or WETH between transactions.

## Trading fee

- Taken on **buys and sells through the launch pool** only; wallet-to-wallet transfers are free.
- The creator picks 1% to 10% at launch; it can never change. **0.4 percentage points go to the platform**
  (the launchpad's fee recipient), the rest to the creator. Example: 5% → creator 4.6%, platform 0.4%.
- Fees are collected as tokens in the token contract. On a sell, once they reach 0.05% of supply, up to
  0.2% of supply is swapped to ETH in the pool (via a small `FeeReceiver`, because Uniswap V2 will not
  send swap output to the token itself) and the ETH is sent to the creator and the platform.
- A recipient that refuses ETH never blocks trading: its share waits in `pendingEth` for `claimEth()`.
- Routers must use their fee-on-transfer swap functions (the pair receives the amount minus the fee).

## What nobody can do afterwards

| | Launched token | Pool | Launchpad owner |
|---|---|---|---|
| Mint more tokens | no | — | no |
| Pause or blacklist | no | — | no |
| Change the trading fee | no (fixed at launch) | — | no |
| Upgrade the code | no | — | no |
| Withdraw the liquidity | — | no (LP burned) | no |
| Change the launch fee | — | — | yes, max 0.05 ETH |
| Change the minimum pool ETH | — | — | yes, max 10 ETH |
| Change the fee recipient | — | — | yes |

The token has no owner. Paste any launched token into [Avio Search](https://www.avioprotocol.xyz/search) to check it yourself.

## Addresses used on Ink mainnet (chain 57073)

| Contract | Address | Source |
|---|---|---|
| Uniswap V2 factory | `0xfe57A6BA1951F69aE2Ed4abe23e0f095DF500C04` | Uniswap's `sdk-core` address list, checked on-chain (90 pairs, `UNI-V2`) |
| WETH | `0x4200000000000000000000000000000000000006` | OP Stack predeploy |

Uniswap lists no V2 router on Ink, so the launchpad talks to the factory and pair directly.
No Uniswap V2 deployment is known on Ink Sepolia: test on a local fork of Ink mainnet instead (below).

## Website

The pages live on the main site: `/launch` (launch with a logo), `/explore` (every launch) and
`/portfolio` (a wallet's launchpad tokens, valued at pool prices). Sources are in `web/` in the repo root,
bundled into `public/js/lp/` with `npm run build:web`. After deploying, put the launchpad address in `launchpad.address` in
`public/js/config.js`; until then the page shows "Not deployed yet" and the form stays closed.

> Ink mainnet note: the well-known test wallets (Foundry/Anvil accounts and `makeAddr` names) carry EIP-7702
> "sweeper" code on Ink that forwards any ETH they receive. The tests clear that code on the fork. Never use
> a test key, or any key that has been shared, as the owner, fee recipient or creator.

## Develop

Requires [Foundry](https://book.getfoundry.sh/getting-started/installation) and Node.js.

```bash
npm ci
forge build
forge test            # runs against a fork of Ink mainnet via the public RPC
```

`INK_RPC_URL` overrides the RPC used by the tests.

### Tests (27, all on an Ink mainnet fork)

- the pool holds the whole supply and the pool ETH; all LP is burned; the launchpad keeps nothing
- creator buy gets the pool price and stays under 20% of supply
- traders can buy and sell through the real pair
- the token has no `mint`, `owner`, `pause`, `burn`, `blacklist` or `upgradeTo`
- a pre-created pair with a WETH donation is reused; the attacker gets no LP
- the fee recipient cannot re-enter; a recipient that rejects ETH makes the launch revert
- input checks, capped owner settings, two-step ownership transfer, launch listing
- logos: emitted and flagged; PNG, JPEG, GIF and WebP accepted; SVG, junk and oversize refused
- fuzzed accounting: every wei ends up in the pool or with the creator
- fees: 1%–10% bounds; buy and sell fees; free wallet transfers; ETH split 0.4% to the platform;
  the swap threshold and cap; a creator or platform refusing ETH (kept for `claimEth`); a re-entering
  creator; fuzzed trades conserve every token

## Try it locally (no real funds)

```bash
anvil --fork-url https://rpc-gel.inkonchain.com
```

```bash
OWNER=<your address> forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --account <cast keystore>
```

## Deploy

```bash
OWNER=<owner address> FEE_RECIPIENT=<treasury> LAUNCH_FEE=1000000000000000 \
forge script script/Deploy.s.sol --rpc-url https://rpc-gel.inkonchain.com --broadcast --account <cast keystore>
```

Sign with your own wallet (`cast wallet import`), never with a private key pasted into a file or a chat.
Prefer a multisig as `OWNER`. Get an audit first.
