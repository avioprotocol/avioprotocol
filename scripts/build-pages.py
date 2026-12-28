# Generates the four inner pages of the site (product, clients, security, build).
# Edit the content here, then run: python3 scripts/build-pages.py
import os
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public')
HEAD='''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title} — Avio Protocol</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#050407">
<link rel="canonical" href="https://www.avioprotocol.xyz/{slug}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Avio Protocol">
<meta property="og:title" content="{title} — Avio Protocol">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="https://www.avioprotocol.xyz/{slug}">
<meta property="og:image" content="https://www.avioprotocol.xyz/img/logo.png">
<meta name="twitter:card" content="summary">
<link rel="icon" type="image/svg+xml" href="img/logo.svg">
<link rel="apple-touch-icon" href="img/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500&family=JetBrains+Mono:wght@400;500&family=Space+Grotesk:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="css/style.css">
</head>
<body class="page">
<canvas id="scene" data-shape="{shape}" aria-hidden="true"></canvas>
<div class="noise" aria-hidden="true"></div>
<div class="shade" aria-hidden="true"></div>
<header id="nav"></header>
<main class="wrap">
<header class="hero rv">
  <p class="k">{kicker}</p>
  <h1 class="h">{h1}</h1>
  <p>{lead}</p>
</header>
'''
FOOT='''
<nav class="next rv">{next}</nav>
</main>
<footer id="foot"></footer>
<script src="js/config.js"></script>
<script src="js/scene.js"></script>
<script src="js/main.js"></script>
</body>
</html>
'''
def sec(id,num,label,h2,lead,body):
    return f'''
<section class="sec rv" id="{id}">
  <p class="k"><em>{num}</em> · {label}</p>
  <h2>{h2}</h2>
  <p>{lead}</p>
  {body}
</section>
'''
def cards(items):
    out='<div class="grid">'
    for tag,h,p in items:
        am=' am' if tag.lower() in ('planned','keep in mind','note') else ''
        out+=f'<article class="card"><span class="tag{am}">{tag}</span><h3>{h}</h3><p>{p}</p></article>'
    return out+'</div>'
def code(label,txt,copy='pre'):
    import html
    return f'<div class="code"><div class="bar"><span>{label}</span><button type="button" data-copy="{copy}"><i>Copy</i></button></div><pre>{html.escape(txt)}</pre></div>'
def page(fn,meta,sections,nxt):
    meta['slug']=fn[:-5]
    s=HEAD.format(**meta)+''.join(sections)+FOOT.format(next=nxt)
    open(os.path.join(ROOT,fn),'w').write(s)

TOOLS=[
('list_networks','Lists the five networks Avio can reach, with chain ID, native currency and explorer.','“Which networks can you reach?”'),
('get_balance','Native balance of any address: ETH, BNB or SOL.','“How much ETH is in this wallet on Base?”'),
('get_token_balance','ERC-20 or SPL token balance of a holder, with symbol and decimals.','“How much USDC does 0x9f…a21 hold on Base?”'),
('get_token_info','Name, symbol, supply, burned amount and owner; for Solana, mint and freeze authority.','“What is the total supply of this token?”'),
('get_block','Latest or given block (or Solana slot): hash, time, age, transactions.','“What is the latest block on Robinhood Chain?”'),
('get_transaction','A transaction with its status, fee and token transfers.','“Did this transaction succeed and what did it cost?”'),
('inspect_address','Wallet or contract? Bytecode size and proxy implementation; for Solana, account type.','“Is this address a wallet or a contract?”'),
('get_logs','Event logs from a contract over up to 2,000 blocks, decoded by event signature.','“Show the last Transfer events of this token on Ink.”'),
('read_storage','Reads a raw storage slot of a contract.','“What is in slot 0 of this contract?”'),
('call_contract','Calls a read-only contract function and decodes the result.','“What does balanceOf return for my address?”'),
('simulate_transaction','Dry-runs a transaction on current state: success or revert reason, gas and fee.','“Would sending 50 USDC from my wallet go through?”'),
('get_gas_price','Current gas price, or recent priority fees on Solana.','“How expensive is gas on BNB Chain right now?”'),
('audit_admin_powers','Flags mint, pause, blacklist, fee, limit and upgrade functions and reports the owner.','“Can the owner freeze or mint this token?”'),
('get_token_holders','Holder count and the largest holders, with burn addresses and contracts flagged.','“Who are the top holders of this token?”'),
]
rows=''.join(f'<tr><td><code>{a}</code></td><td>{b}</td><td>{c}</td></tr>' for a,b,c in TOOLS)
NETS=[('EVM','Robinhood Chain','Chain ID 4663 · ETH · robinhood'),('EVM','Base','Chain ID 8453 · ETH · base'),('EVM','BNB Chain','Chain ID 56 · BNB · bnb'),('EVM','Ink','Chain ID 57073 · ETH · ink'),('SVM','Solana','Mainnet · SOL · solana')]

page('product.html',dict(title='Product',desc='How Avio Protocol turns plain-language questions into live blockchain queries.',shape=1,kicker='Product',h1='One gateway.<br><span class="g">Every answer from the chain.</span>',lead='Avio turns plain-language questions from your AI into live blockchain queries, and hands structured results straight back.'),[
 sec('how','01','How it works','A question goes in. Chain data comes out.','Avio is a small, stateless server that speaks MCP — the open standard AI apps use to call tools. It sits between your AI and public blockchain nodes.',
   cards([('Step 1','Connect','Add one URL to your AI client as an MCP server. No account, no API key, nothing to install.'),('Step 2','Ask','Ask in plain words. Your AI picks the right tool and Avio queries a live node on the network you named.'),('Step 3','Decide','Answers come back as structured data your AI can explain. Before you sign anything, a dry-run shows whether it would succeed — the signature stays with you.')])),
 sec('tools','02','Tools',f'{len(TOOLS)} tools. None of them can sign or send.','Your AI chooses among these on its own. The example prompts show the kind of question each one answers.',
   '<table class="tbl"><thead><tr><th>Tool</th><th>What it does</th><th>Try asking</th></tr></thead><tbody>'+rows+'</tbody></table>'),
 sec('networks','03','Networks','Five chains, one runway.','Every network is reached through the same endpoint. Name the chain in your question, or let your AI ask which ones are available.',
   cards([(a,b,c) for a,b,c in NETS])),
],'<a href="clients.html">→ Connect your AI</a><a href="index.html">← Back to home</a>')

page('clients.html',dict(title='Connect',desc='Connect Claude, ChatGPT, Cursor or VS Code to Avio Protocol in about a minute.',shape=2,kicker='Connect',h1='Plug in once.<br><span class="g">Ask from anywhere.</span>',lead='Setup takes about a minute in each app. Pick the client you use and follow its steps.'),[
 sec('endpoint','00','The endpoint','One URL for every client.','Everything below comes down to pasting this address into your AI app. No key to request and nothing to sign up for.','<div data-cp="endpoint"></div>'),
 sec('claude','01','Claude','Claude apps and Claude Code.','Use a custom connector in the Claude apps, or one terminal command in Claude Code.',
   '<div class="grid"><article class="card"><span class="tag">Web &amp; desktop</span><h3>Add a custom connector</h3><ol class="steps"><li>Open <b>Settings → Connectors</b>.</li><li>Choose <b>Add custom connector</b>.</li><li>Name it <b>Avio Protocol</b> and paste the endpoint URL.</li><li>Enable the connector in a chat.</li></ol></article>'
   '<article class="card"><span class="tag">Claude Code</span><h3>One command</h3><p>Run this in your terminal, then ask Claude Code a chain question.</p>'+code('terminal','claude mcp add --transport http avio {{ENDPOINT}}')+'</article></div>'),
 sec('editors','02','Editors','Cursor and VS Code.','Both read a small JSON file. Create it if it does not exist, then reload the editor.',
   '<div class="grid"><article class="card"><span class="tag">Cursor</span><h3>.cursor/mcp.json</h3>'+code('json','{\n  "mcpServers": {\n    "avio": {\n      "url": "{{ENDPOINT}}"\n    }\n  }\n}')+'</article>'
   '<article class="card"><span class="tag">VS Code</span><h3>.vscode/mcp.json</h3>'+code('json','{\n  "servers": {\n    "avio": {\n      "type": "http",\n      "url": "{{ENDPOINT}}"\n    }\n  }\n}')+'</article></div>'),
 sec('others','03','ChatGPT &amp; others','Any client that speaks MCP.','If your app lets you add a remote MCP server over HTTP, paste the endpoint and you are done.',
   cards([('ChatGPT','Custom connector','Turn on developer mode in settings, create a connector and paste the endpoint URL.'),('Zed','context_servers','Add an entry with the endpoint URL to the context_servers section of your settings.'),('Anything else','Streamable HTTP','Avio is MCP over plain JSON-RPC/HTTP, stateless. Any compliant client works.')])),
 sec('prompts','04','First prompts','Things to try once connected.','Paste one of these into a fresh chat to check that everything works.',
   cards([('Read','Which networks can you reach?','A quick test that the connector is live.'),('Read','What is the latest block on Robinhood Chain?','Fetched live from a node, not from memory.'),('Control','Simulate sending 10 USDC to 0x…','See success, revert reason and fee before signing.'),('Safety','Can the owner of this token freeze my balance?','Checks the contract for admin powers.')])),
],'<a href="security.html">→ How it stays safe</a><a href="index.html">← Back to home</a>')

page('security.html',dict(title='Security',desc='Avio Protocol never holds keys. Simulate first, sign in your own wallet.',shape=3,kicker='Security',h1='Preview first.<br><span class="g">Sign it yourself.</span>',lead='Avio reads the chain and previews transactions. It never holds keys, and nothing is sent unless you sign it in your own wallet.'),[
 sec('keys','01','Zero custody','The server cannot sign or send.','The safest way to protect a key is never to hold it. Avio is built so it cannot move funds, even if it wanted to.',
   cards([('By design','No wallet on the server','No private key, no seed phrase, no signing code. It never asks for yours.'),('By design','Tools that cannot send','Tools read the chain, compile code and estimate fees. None of them submits a transaction.'),('By design','You sign in your wallet','Avio only previews. When you decide to go ahead, your own wallet signs and sends; the transaction never passes through our server.')])),
 sec('simulate','02','Simulation','What a dry-run tells you.','Before you sign anything, your AI can run the transaction against the chain as it is right now.',
   cards([('You learn','Will it go through?','Success, or the exact revert reason — an insufficient balance, a blocked address, a slippage limit.'),('You learn','What will it cost?','A gas estimate and the fee at the current gas price, in the native currency.'),('Keep in mind','A snapshot, not a promise','The chain keeps moving. Check the details in your wallet before you sign.')])),
 sec('data','03','Your data','What is stored: nothing.','No sign-up, no sessions, no database.',
   cards([('Stateless','No accounts','Each request is answered and forgotten.'),('Transparent','Where requests go','Your question becomes a standard RPC call to a public node for the network you named.'),('Minimal','Logs','Only server errors are logged to keep the service healthy — never prompts.')])),
 sec('limits','04','Known limits','Read this before relying on it.','Avio is a tool, not financial advice. AI models can misread data or pick the wrong tool.',
   cards([('Note','AI can be wrong','Always confirm amounts and addresses in your wallet before signing.'),('Note','Public nodes','Rate limits or a stuck node can delay or fail a request. Some public nodes do not allow log queries.'),('Note','Audit flags are hints','The admin-power check spots common patterns, not every risk. It is not an audit.')])),
],'<a href="build.html">→ What is live today</a><a href="index.html">← Back to home</a>')

page('build.html',dict(title='Build',desc='What Avio Protocol ships today, the roadmap, and how to call the endpoint from code.',shape=4,kicker='Build',h1='Live today.<br><span class="g">More on the way.</span>',lead='A clear line between what works now and what is still being built — plus how to call the gateway from your own code.'),[
 sec('status','01','Status','What is live today.','Only shipped features are listed here.',
   cards([('Live','Read the chain','Balances, tokens, blocks, transactions, logs, bytecode, storage and contract calls.'),('Live','Simulate transactions','Dry-run any transaction and see whether it succeeds, why it reverts and what it costs.'),('Live','Admin-power check','Spot mint, pause, blacklist, fee and upgrade powers in a token before you buy.'),('Live','Search page','Paste any contract, wallet or transaction hash on the Search page for a live report.'),('Live','Five networks','Robinhood Chain, Base, BNB Chain, Ink and Solana.')])),
 sec('roadmap','02','Roadmap','What comes next.','These are planned, not shipped. They move to Status only once they work.',
   cards([('Planned','Deploy from a prompt','Describe a token or paste Solidity; review the source and fee, then sign in your own wallet.'),('Planned','Network status','A live page showing whether every chain is answering.'),('Planned','Agent wallets with limits','Session keys with spend caps, allow-listed contracts and an expiry for autonomous agents.')])),
 sec('developers','03','Developers','Call the endpoint directly.','The endpoint is plain JSON-RPC over HTTP (MCP Streamable HTTP, stateless). Use it from any language without an MCP library.',
   code('List the tools',"curl -s {{ENDPOINT}} \\\n  -H 'Content-Type: application/json' \\\n  -H 'Accept: application/json, text/event-stream' \\\n  -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/list\"}'")+
   code('Call a tool',"curl -s {{ENDPOINT}} \\\n  -H 'Content-Type: application/json' \\\n  -H 'Accept: application/json, text/event-stream' \\\n  -d '{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"tools/call\",\n       \"params\":{\"name\":\"get_block\",\"arguments\":{\"network\":\"base\"}}}'")),
],'<a href="clients.html">→ Connect your AI</a><a href="index.html">← Back to home</a>')
print('ok')
