# Changelog

## Unreleased

### Removed
- Official token contract addresses, from the website, Search examples and README.

### Changed
- The starting market cap is now fixed at **2 ETH** for every launch (`START_MCAP` in the contract, no parameter); the creator buy is capped at 0.5 ETH. `launch(name, symbol, feeBps, devBuyEth, logo)`.
- Launches are now **single-sided**: the creator picks a starting market cap (0.1–10,000 ETH) and deposits no ETH; the whole supply goes in from that price upward, still locked forever. `launch(name, symbol, feeBps, startMcapEth, devBuyEth, logo)`, `msg.value = launch fee + creator buy`. The minimum-pool setting is gone. The earlier launchpad deployment (0xFa9B…E000) is retired; the site waits for the new deployment. 21 tests.
- Deploy page: same settings always give the same address, so it now reports an existing deployment instead of deploying a second copy, and it retries reading the new contract while public nodes catch up.
- Ink is now first in every network list: the MCP server (`list_networks`, tool descriptions), Search (auto-detect checks Ink first; Ink examples), the site, README, docs and the Claude skill.
- Launchpad moved to **Uniswap V4**: a plain ERC-20 token (no tax); the creator fee is the pool's LP fee; the whole supply and the pool ETH are a full-range position the launchpad holds and cannot withdraw; the launchpad is the pools' hook (beforeInitialize) so nobody can open a launch pool first; `collectFees` turns fees into ETH and pays 0.4% to the platform. Deploy script mines the hook address. 19 tests on an Ink mainnet fork. Website reads pool state from the launchpad and adds Collect on Portfolio.

### Added
- The launch page is open to everyone (`launchpad.locked: false`); status lines, the Build page, README and docs now say the launchpad is live on Ink and not audited.
- Official $AVIO on Ink: `0x05fFb35C32D69a69fC27F5b6D70F70f3cc5F9242`, launched from the Avio Launchpad (0xB19E…6000). Shown on the home page and in the footer with a copy button, a link to its token page and the Ink explorer.
- Connect wallet opens Privy with wallets first (detected browser wallets, MetaMask, OKX, Coinbase, Rainbow, Uniswap, Zerion, WalletConnect) and email below; if Privy cannot load, the built-in wallet list opens instead.
- Privy sign-in in the Connect wallet dialog ("Email or social login"): loaded only when chosen or when reconnecting, it hands the site an EIP-1193 provider (the person's own wallet, or an embedded wallet Privy creates for people without one) on Ink. Login methods are set in the Privy dashboard.
- Token description and links: the launch form takes a description and Website, X and Telegram links, emitted on-chain in a `TokenInfo` event and shown on the token page and in Explore as plain text. `launch()` gains an `info` argument, so the launchpad must be redeployed.
- Owner settings on `/deploy`: the launchpad owner can change the launch fee (0 = creators pay only gas) and the fee recipient from the browser wallet.
- Token page (`token.html?t=`): market cap, price and volume, a candle chart from Uniswap V4 `Swap` events, recent trades with traders, and a Buy/Sell panel (V4 Quoter quotes, slippage, swaps through Uniswap's Universal Router with Permit2 approvals). Explore, Launch and Portfolio link to it. Charts by TradingView Lightweight Charts (Apache-2.0).
- Launchpad deployed on Ink mainnet at `0xE4F252f6b349B58dfCEda769B49827d350B92000` (fixed 2 ETH start, owner and fee recipient `0x686E…FD97`); the website uses it, launching still locked except for early access.
- Launchpad deployed on Ink mainnet at `0xFa9B17426f7D1BEdE852D98cf76C9DCee4b7E000` (owner and fee recipient `0x686E…FD97`); the website uses it, launching still locked except for early access.
- Deploy page (`/deploy`, unlisted, noindex): an early-access wallet deploys the launchpad from the browser — the page finds the hook address (CREATE2 salt), dry-runs, sends one transaction through the standard CREATE2 deployer, then reads back owner, fee recipient, fees and PoolManager. Bytecode in `web/launchpad-bytecode.js` (`npm run build:bytecode`).
- `launchpad.earlyAccess` in `public/js/config.js`: wallets that still see the launch form while it is locked, so the official token can launch first (website only; the contract itself is open once deployed).
- `launchpad.locked` in `public/js/config.js` (on for now): the launch page shows a locked "Opening soon" panel instead of the form, even once a launchpad address is set.
- Site, README and docs now lead with the launchpad: Product (how a launch works, creator fees, what every token gets), Connect (wallet first, then AI clients), Security (launch safety, audit status, zero custody) and Build (status, roadmap, contract interface). New guide: docs/launchpad.md. New banner and screenshots.
- Home page now leads with the launchpad: launch on Ink, creator fees in ETH, LP burned and no owner, an Avio report for every launch, and a live/opening-soon status. Launch is first in the menu.
- Connect wallet in the header of every page, in place of the X and GitHub icons (still in the footer and phone menu): lists every installed browser wallet (EIP-6963: MetaMask, Rabby, Coinbase, OKX, Kraken and others), offers wallet-app links on phones, remembers the wallet between pages, and has an account menu with Portfolio and Disconnect. The launchpad pages use this wallet.
- Trading fee: creators pick 1% to 10% on buys and sells (fixed forever); 0.4% of it goes to the platform, the rest to the creator, paid in ETH. Shown on the launch page before signing, on Explore, and on Portfolio with fees earned and a Claim button for ETH that could not be sent.
- Explore page (`/explore`): every launch with its logo, market cap, pool ETH and age; search and sort.
- Portfolio page (`/portfolio`): a wallet's launchpad tokens, valued at each pool's price, and the tokens it launched.
- Token logos: chosen on the launch page, cropped to 256×256 in the browser and stored on-chain in a `TokenLogo` event (PNG, JPEG, WebP or GIF, max 24 KB).
- Launch page (`/launch`): connect a wallet, launch a token on Ink, see the cost and starting price before signing, and browse recent launches with links to their Avio reports. Shows "Not deployed yet" until the launchpad address is set.
- `launchpad/`: Avio Launchpad contracts for Ink (token + Uniswap V2 pool in one transaction, LP burned), with 27 tests on an Ink mainnet fork. Not audited, not deployed.
- `get_token_holders` tool: holder count and top holders, counted from the chain itself (explorer API on Ink).
- Search page: paste a contract, wallet or tx hash for a live report with an Avio Score and holders.

## 0.1.0 — 2026-12-20

First public release.

### Removed
- Official token contract addresses, from the website, Search examples and README.

### Added
- MCP endpoint (Streamable HTTP, stateless) with 13 read-only tools.
- Networks: Robinhood Chain, Base, BNB Chain, Ink, Solana.
- Transaction simulation with revert reasons and fee estimates (EVM and Solana).
- Admin-power check with proxy detection: EIP-1967, beacon, ZeppelinOS, EIP-1167.
- Log queries on Base and BNB through PublicNode, with automatic range narrowing for busy contracts.
- Website with a scroll-driven particle scene, setup guides for every major AI client.
- Vercel deployment, Dockerfile, documentation, Claude skill and offline test suite.
- MIT license.
