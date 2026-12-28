# Avio Launchpad

Launch a token on **Ink** and open its **Uniswap V4** pool in **one transaction**. The liquidity is locked forever,
the token has no owner, and the creator earns the pool's trading fee, paid in ETH, on every buy and sell.

> **Status:** the contracts are written and tested (22 tests on a fork of Ink mainnet with the live Uniswap V4) but **not audited and not
> deployed yet**. Until they are, [avioprotocol.xyz/launch](https://www.avioprotocol.xyz/launch) shows
> "Not deployed yet".

## Launch a token

1. Open [avioprotocol.xyz/launch](https://www.avioprotocol.xyz/launch) and press **Connect wallet**
   (any browser wallet, or open the site in your wallet app on a phone).
2. Fill in:
   - **Name** (1–32 characters) and **symbol** (1–12)
   - **Logo** (optional): PNG, JPEG, WebP or GIF; the page crops it to a square and shrinks it to 256×256
   - **Trading fee**: 1% to 10%
   - **Creator buy** (optional): ETH you spend buying from the new pool, at most 0.5 ETH

Every token starts at a **2 ETH market cap**, fixed in the contract. You deposit no ETH: the whole supply goes in as
single-sided liquidity.
3. Check the summary (starting price, market cap, your share of the fee, what you pay) and sign.

You pay: **launch fee + creator buy (if any) + gas**, all in ETH on Ink.

## What every token gets

| | |
|---|---|
| Supply | 1,000,000,000, 18 decimals, all placed in the pool |
| Liquidity | The whole supply as a Uniswap V4 position from the starting price upward, held by the launchpad, which has no function to remove it |
| Owner | None: a plain ERC-20 with no mint, pause, blacklist, tax or upgrade |
| Logo | Stored on Ink in the launch transaction; can never change |
| Trading fee | The pool's fee, fixed at launch, 1%–10% |
| Report | A live [Avio Search](https://www.avioprotocol.xyz/search) report |

## Creator fees

- Taken by the **Uniswap V4 pool** on every buy and sell. The token has no tax: wallet transfers are free and
  trading apps need no special settings.
- **0.4% of every trade goes to the platform**, the rest of the fee to the creator. Example: a 5% fee pays the
  creator 4.6% and the platform 0.4%.
- Fees build up in the pool. Anyone can press **Collect** on [Portfolio](https://www.avioprotocol.xyz/portfolio):
  the fees are collected, the token part is sold for ETH (at most 0.2% of supply at a time) and the ETH is sent to
  the creator and the platform.
- If a wallet refuses ETH, its share waits in the launchpad. Claim it on Portfolio.

## Description and links

The launch form takes an optional description (up to 500 characters) and Website, X and Telegram links (https only;
X on x.com, Telegram on t.me). They are emitted once as JSON in the `TokenInfo` event (max 1,000 bytes), not
stored, and shown on the token page and in Explore as plain text: the site never renders them as HTML.

## Token page

Every launch has a page at `token.html?t=<token address>` (Explore links to it):

- market cap, price, change since launch, ETH in the pool, 24h volume and trade count
- a **candle chart** of the market cap (1m to 1d), built from the pool's Uniswap V4 `Swap` events on Ink
- the latest **trades** with the trader, amounts and a link to each transaction
- a **Buy/Sell panel**: quotes from Uniswap's V4 Quoter, slippage 0.5–5%, and swaps through Uniswap's
  **Universal Router** (`0x1129…1fa0`) on Ink. Selling needs two one-time approvals (token → Permit2, Permit2 → router).

The public Ink RPC serves 1,000 blocks of logs per request, so the page reads history in steps; very long histories
load more slowly.

## Explore and Portfolio

- [**Explore**](https://www.avioprotocol.xyz/explore): every launch with its logo, market cap, ETH in the pool, fee and
  age; search by name, symbol or address.
- [**Portfolio**](https://www.avioprotocol.xyz/portfolio): a wallet's launchpad tokens valued at the pool price
  after the sell fee, the tokens it launched, fees paid out, **Collect** for each token and **Claim** for waiting ETH.

## What the launchpad owner can change

Only two settings: the launch fee (max 0.05 ETH, capped in the contract) and the fee recipient. The owner has no power over launched tokens or their pools.

## Safety

- **Not audited yet.** Read the contracts in [`launchpad/`](../launchpad/) and wait for an audit before using real funds.
- **New tokens are risky** and can lose all their value. An Avio report shows facts, not advice.
- **Never use a key that was ever shared or published.** On Ink, well-known test wallets carry EIP-7702 code that
  forwards any ETH they receive to someone else.

## For developers

Contracts, tests and the deploy script: [`launchpad/README.md`](../launchpad/README.md).

```solidity
function launch(
    string calldata name,
    string calldata symbol,
    uint256 feeBps,        // 100 (1%) to 1000 (10%)
    uint256 devBuyEth,     // optional first buy, max 0.5 ETH
    bytes calldata logo  // PNG, JPEG, WebP or GIF, max 24,000 bytes, or empty
) external payable returns (address token);
// msg.value = launch fee + devBuyEth
```
