# FAQ

## Launchpad

**Which chain does the launchpad use?**
Ink (chain 57073), with Uniswap V4 pools. You need a little ETH on Ink for the launch fee, an optional first buy and gas — no ETH goes into the pool.

**Can the creator pull the liquidity?**
No. The liquidity is a Uniswap V4 position held by the launchpad, which has no function to remove it, and the token
has no owner.

**How do creator fees work?**
The creator picks 1%–10% on buys and sells. 0.4% goes to the platform, the rest to the creator, paid in ETH.
See [Launchpad](launchpad.md#creator-fees).

**Is it live?**
Yes. The launchpad is live on Ink at `0xB19Ef1a7Da2892452dC769FE27742e5814B46000` and open to everyone at
[avioprotocol.xyz/launch](https://www.avioprotocol.xyz/launch). The contracts are tested but not audited yet.

## Avio MCP

**Is it free?**
Yes. There is no account and no API key.

**Can Avio move my funds?**
No. The server has no keys and none of its tools can sign or send. See the [security model](security.md).

**Which AI apps work?**
Any app that supports remote MCP servers: Claude, Claude Code, Cursor, VS Code, ChatGPT, Zed and more.
See [Connect your AI client](connect-clients.md).

**Which chains?**
Ink, Robinhood Chain, Base, BNB Chain and Solana. See [Networks](networks.md).

**Does it store my questions or addresses?**
No. The server is stateless and has no database.

**Is the admin-power check an audit?**
No. It is a quick heuristic that spots common risky functions. It can miss renamed ones.

**Why did a query fail with "refused" or "limit"?**
Public RPC nodes have quotas. Wait a little and try again.

**Can I run my own instance?**
Yes — deploy to Vercel or Docker in a few minutes. See [Deploy](deploy.md).
