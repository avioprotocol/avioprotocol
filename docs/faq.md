# FAQ

**Is it free?**
Yes. There is no account and no API key.

**Can Avio move my funds?**
No. The server has no keys and none of its tools can sign or send. See the [security model](security.md).

**Which AI apps work?**
Any app that supports remote MCP servers: Claude, Claude Code, Cursor, VS Code, ChatGPT, Zed and more.
See [Connect your AI client](connect-clients.md).

**Which chains?**
Robinhood Chain (the default), Base, BNB Chain, Ink and Solana. See [Networks](networks.md).

**Does it store my questions or addresses?**
No. The server is stateless and has no database.

**Is the admin-power check an audit?**
No. It is a quick heuristic that spots common risky functions. It can miss renamed ones.

**Why did a query fail with "refused" or "limit"?**
Public RPC nodes have quotas. Wait a little and try again.

**Can I run my own instance?**
Yes — deploy to Vercel or Docker in a few minutes. See [Deploy](deploy.md).
