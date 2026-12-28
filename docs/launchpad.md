# Avio Launchpad

Launch a token on **Ink** and open its Uniswap V2 pool in **one transaction**. The LP tokens are burned on the spot,
the token has no owner, and the creator earns a trading fee in ETH on every buy and sell.

> **Status:** the contracts are written and tested (27 tests on a fork of Ink mainnet) but **not audited and not
> deployed yet**. Until they are, [avioprotocol.xyz/launch](https://www.avioprotocol.xyz/launch) shows
> "Not deployed yet".

## Launch a token

1. Open [avioprotocol.xyz/launch](https://www.avioprotocol.xyz/launch) and press **Connect wallet**
   (any browser wallet, or open the site in your wallet app on a phone).
2. Fill in:
   - **Name** (1–32 characters) and **symbol** (1–12)
   - **Logo** (optional): PNG, JPEG, WebP or GIF; the page crops it to a square and shrinks it to 256×256
   - **Trading fee**: 1% to 10%
   - **Pool ETH**: the ETH that pairs with the whole supply; it sets the starting price
   - **Creator buy** (optional): bought from the new pool at its price, at most a quarter of the pool ETH
3. Check the summary (starting price, market cap, your share of the fee, what you pay) and sign.

You pay: **launch fee + pool ETH + creator buy + gas**, all in ETH on Ink.

## What every token gets

| | |
|---|---|
| Supply | 1,000,000,000, 18 decimals, all placed in the pool |
| Liquidity | Uniswap V2 pool; every LP token sent to `0x…dEaD` |
| Owner | None: no mint, pause, blacklist or upgrade |
| Logo | Stored on Ink in the launch transaction; can never change |
| Trading fee | Fixed at launch, 1%–10% |
| Report | A live [Avio Search](https://www.avioprotocol.xyz/search) report |

## Creator fees

- Taken on **buys and sells through the launch pool**; wallet-to-wallet transfers are free.
- **0.4% of every trade goes to the platform**, the rest of the fee to the creator. Example: a 5% fee pays the
  creator 4.6% and the platform 0.4%.
- Fees collect as tokens in the token contract. On sells, once they reach 0.05% of supply, up to 0.2% of supply is
  swapped to ETH and sent to the creator and the platform.
- If a wallet refuses ETH, its share waits in the token contract. Claim it on
  [Portfolio](https://www.avioprotocol.xyz/portfolio).
- Trading apps must support fee-on-transfer tokens (the pool receives the amount minus the fee).

## Explore and Portfolio

- [**Explore**](https://www.avioprotocol.xyz/explore): every launch with its logo, market cap, pool ETH, fee and
  age; search by name, symbol or address.
- [**Portfolio**](https://www.avioprotocol.xyz/portfolio): a wallet's launchpad tokens valued at the pool price
  after the sell fee, the tokens it launched, fees earned and a **Claim** button for waiting ETH.

## What the launchpad owner can change

Only three settings, each capped in the contract: the launch fee (max 0.05 ETH), the minimum pool ETH
(max 10 ETH) and the fee recipient. The owner has no power over launched tokens or their pools.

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
    uint256 feeBps,      // 100 (1%) to 1000 (10%)
    uint256 devBuyEth,   // optional first buy
    bytes calldata logo  // PNG, JPEG, WebP or GIF, max 24,000 bytes, or empty
) external payable returns (address token, address pair);
// msg.value = launch fee + pool ETH + devBuyEth
```
