# Avio Launchpad (Ink · Uniswap V4)

Launch a token on [Ink](https://inkonchain.com) and open its **Uniswap V4** pool in **one transaction**.
Every token starts at a fixed **2 ETH market cap** and the creator deposits no ETH: the whole supply goes in as single-sided liquidity
from that price upward, held by the launchpad, which has **no function to withdraw it**, so it is locked forever. The creator's trading fee is the pool's fee, paid out in ETH.

> **Status: not audited. Do not deploy to mainnet with real funds before an independent audit.**
> The contracts are tested against a fork of Ink mainnet and its live Uniswap V4 PoolManager, not yet deployed.

This is a separate product from the Avio MCP server: the server is read-only and holds nothing, while a launchpad
moves funds. Keep the two apart in how you describe them.

## How a launch works

`launch(name, symbol, feeBps, devBuyEth, logo)` with `msg.value = launch fee + devBuyEth` exactly:

1. Deploys a `LaunchToken`: a plain ERC-20, 1,000,000,000 tokens, 18 decimals, all minted to the launchpad.
2. Opens the ETH/token Uniswap V4 pool with the creator's fee (`feeBps`, 100 = 1% to 1000 = 10%) as its LP fee and
   tick spacing 200, at the tick for `START_MCAP` = 2 ETH (rounded down to the spacing, so the start is at most
   ~2% higher), the same for every launch. See `startTick()`.
3. Adds the whole supply as one position from the lowest usable tick up to that starting tick. The pool opens
   exactly at the top of the position, so it holds only tokens: no ETH is needed. Buys move the price into the
   range; the position is owned by the launchpad. Rounding dust in tokens is burned.
4. Optional creator buy: swaps `devBuyEth` into the new pool (it pays the pool fee like any buy), capped at a
   quarter of the starting market cap: 0.5 ETH (about 20% of supply).
5. Pays the launch fee to the fee recipient, records the launch, and emits the logo in a `TokenLogo(token, logo)`
   event if one was given (PNG, JPEG, WebP or GIF by their first bytes, max 24,000 bytes; SVG is refused).

## Locked liquidity and the hook

- Uniswap V4 has no LP tokens: positions belong to the address that created them. The launchpad owns every launch
  position and has **no code path that removes liquidity**; the only `modifyLiquidity` call with a non-zero change
  is the one that adds it at launch.
- The launchpad is also the pools' **hook**, with only the `beforeInitialize` permission. Uniswap skips a hook when
  the hook itself initializes a pool, so only the launchpad can open a pool with this hook; anyone else is refused.
  That stops anyone from opening a token's pool early at a price of their choosing.
- Because of that permission, the launchpad's address must end in specific bits. `script/Deploy.s.sol` mines a
  CREATE2 salt for it.

## Creator fees

- The fee is the pool's LP fee, taken by Uniswap on every buy and sell; it can never change. The token has no tax,
  so wallet-to-wallet transfers are free and trading apps need no special settings.
- Fees build up on the locked position. `collectFees(token)` — callable by anyone — collects them, sells the
  token part for ETH (at most 0.2% of supply per call; the rest waits in `heldTokenFees`) and pays
  **0.4 percentage points of the fee to the platform** and the rest to the creator, in ETH.
  Example: a 5% fee pays the creator 4.6% and the platform 0.4%.
- A recipient that refuses ETH never blocks a collection: its share waits in `pendingEth` for `claimEth()`.

## What nobody can do afterwards

| | Launched token | Pool | Launchpad owner |
|---|---|---|---|
| Mint more tokens | no | — | no |
| Pause, blacklist or tax transfers | no | — | no |
| Change the trading fee | — | no (fixed in the pool key) | no |
| Withdraw the liquidity | — | no (no function exists) | no |
| Change the launch fee | — | — | yes, max 0.05 ETH |
| Change the fee recipient | — | — | yes |

## Addresses used on Ink mainnet (chain 57073)

| Contract | Address | Source |
|---|---|---|
| Uniswap V4 PoolManager | `0x360E68faCcca8cA495c1B759Fd9EEe466db9FB32` | Uniswap's `sdk-core` address list, checked on-chain |
| CREATE2 deployer | `0x4e59b44847b379578588920cA78FbF26c0B4956C` | used by `forge script` to place the hook address |

## Website

The pages live on the main site: `/launch` (launch with a logo), `/explore` (every launch) and `/portfolio`
(a wallet's tokens valued at pool prices, fees earned, **Collect** and **Claim**). Sources are in `web/` in the
repo root, bundled into `public/js/lp/` with `npm run build:web`. After deploying, put the launchpad address in
`launchpad.address` and set `launchpad.locked` to `false` in `public/js/config.js`.

> Ink mainnet note: the well-known test wallets (Foundry/Anvil accounts and `makeAddr` names) carry EIP-7702
> "sweeper" code on Ink that forwards any ETH they receive. The tests clear that code on the fork. Never use a test
> key, or any key that has been shared, as the owner, fee recipient or creator.

## Develop

Requires [Foundry](https://book.getfoundry.sh/getting-started/installation) and Node.js.

```bash
npm ci
forge build
forge test            # runs against a fork of Ink mainnet via the public RPC (slow: it reads the live PoolManager)
```

`INK_RPC_URL` overrides the RPC used by the tests. `lib/` vendors forge-std and only the MIT-licensed Uniswap V4
interfaces, types and libraries the launchpad uses (see `lib/UNISWAP-V4-VENDORED.md`).

### Tests (21, all on an Ink mainnet fork with the real Uniswap V4)

- launch: single-sided, no ETH needed (the creator pays only the launch fee); every launch opens at the same
  2 ETH market cap; dust burned; the launchpad keeps no ETH or tokens
- the token is plain: no mint, owner, pause, burn, blacklist or upgrade; wallet transfers move the full amount
- creator buy stays under 20% of supply; collecting before any trade is harmless
- nobody can open a launch pool first (hook), and nobody can pull the liquidity
- exact-in buys and sells, exact-out buys
- `collectFees`: anyone can call it; ETH split 0.4% to the platform; token sales capped per call
- a creator or platform refusing ETH (kept for `claimEth`), and a creator re-entering `collectFees`
- input checks, fee bounds, logos, capped owner settings, two-step ownership, launch listing
- fuzzed trades then collection: every wei paid out, only waiting fee tokens held

## Try it locally (no real funds)

```bash
anvil --fork-url https://rpc-gel.inkonchain.com
```

```bash
OWNER=<your address> forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --account <cast keystore>
```

## Deploy

**From the browser:** open `/deploy` on the website with an early-access wallet (listed in
`launchpad.earlyAccess`). The page finds the hook address, dry-runs and sends one transaction from your wallet.

**From the terminal:**

```bash
OWNER=<owner address> FEE_RECIPIENT=<treasury> LAUNCH_FEE=1000000000000000 \
forge script script/Deploy.s.sol --rpc-url https://rpc-gel.inkonchain.com --broadcast --account <cast keystore>
```

Sign with your own wallet (`cast wallet import`), never with a private key pasted into a file or a chat.
Prefer a multisig as `OWNER`. Get an audit first.
