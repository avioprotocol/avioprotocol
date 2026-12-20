# Connect your AI client

Everything comes down to one URL:

```
https://www.avioprotocol.xyz/mcp
```

Transport: **Streamable HTTP** (stateless). No authentication.

<p align="center"><img src="images/site-connect-claude.jpg" alt="Connect page on the Avio website" width="820"></p>

## Claude (web and desktop)

1. Open **Settings → Connectors**.
2. Choose **Add custom connector**.
3. Name it **Avio Protocol** and paste the endpoint URL.
4. Start a chat and enable the connector from the tools menu.

Custom connectors depend on your Claude plan.

## Claude Code

```bash
claude mcp add --transport http avio https://www.avioprotocol.xyz/mcp
```

Check it with `claude mcp list`, then ask a chain question.
For better answers, also install the [Avio skill](../skills/avio-protocol/SKILL.md).

## Cursor

Create `.cursor/mcp.json` in your project (or `~/.cursor/mcp.json` for all projects):

```json
{
  "mcpServers": {
    "avio": {
      "url": "https://www.avioprotocol.xyz/mcp"
    }
  }
}
```

## VS Code

Create `.vscode/mcp.json`:

```json
{
  "servers": {
    "avio": {
      "type": "http",
      "url": "https://www.avioprotocol.xyz/mcp"
    }
  }
}
```

## ChatGPT

Turn on developer mode in settings, create a connector and paste the endpoint URL.
Availability depends on your ChatGPT plan.

## Zed

Add an entry to `context_servers` in your settings that points at the endpoint URL.

## Anything else

Any client that supports remote MCP servers over HTTP works. If your client only supports local (stdio) servers,
use a bridge such as `mcp-remote`:

```json
{
  "mcpServers": {
    "avio": { "command": "npx", "args": ["-y", "mcp-remote", "https://www.avioprotocol.xyz/mcp"] }
  }
}
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| `405 Method Not Allowed` | The endpoint is stateless and only accepts `POST`. Make sure the client uses Streamable HTTP, not the old SSE transport. |
| `429 Too many requests` | You hit the rate limit. Wait a minute. |
| A tool says the node refused the request | Public RPC nodes have quotas. Try again shortly; self-hosters can set `RPC_*` variables ([Deploy](deploy.md)). |
