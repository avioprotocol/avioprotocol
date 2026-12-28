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
('get_block','Latest or given block (or Solana slot): hash, time, age, transactions.','“What is the latest block on Ink?”'),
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
NETS=[('EVM','Ink','Chain ID 57073 · ETH · ink'),('EVM','Robinhood Chain','Chain ID 4663 · ETH · robinhood'),('EVM','Base','Chain ID 8453 · ETH · base'),('EVM','BNB Chain','Chain ID 56 · BNB · bnb'),('SVM','Solana','Mainnet · SOL · solana')]

page('product.html',dict(title='Product',desc='Avio Launchpad: launch a token with a logo and its Uniswap V4 pool on Ink in one transaction, earn a 1–10% creator fee in ETH, and check any token with Avio.',shape=1,kicker='Product',h1='A launchpad on Ink.<br><span class="g">Checked by Avio.</span>',lead='Launch a token and its pool in one transaction, earn from every trade, and see every launch through a live Avio report.'),[
 sec('how','01','How a launch works','One form. One signature.','No code and no setup. The launchpad contract does everything in a single transaction that you sign in your own wallet.',
   cards([('Step 1','Connect a wallet','Any browser wallet, or open the site in your wallet app on a phone. The page adds the Ink network for you.'),('Step 2','Describe your token','Name, symbol, a logo, the starting market cap, your trading fee, and an optional first buy. No ETH to deposit.'),('Step 3','Sign once','The token, its Uniswap V4 pool and its logo are created together, and the liquidity is locked in the same transaction.'),('Step 4','Watch it trade','Your token shows up on Explore with an Avio report. Track fees and holdings in Portfolio.')])),
 sec('fees','02','Creator fees','Earn from every trade, in ETH.','Each token carries a trading fee chosen by its creator and fixed forever.',
   cards([('Fee','1% to 10%','The pool takes it on every buy and sell. The token itself has no tax, so wallet transfers are free.'),('Split','Creator keeps the rest','0.4% of every trade goes to the platform; everything else in the fee goes to the creator. A 5% fee pays the creator 4.6%.'),('Payout','Paid in ETH','Fees build up in the pool. Anyone can press Collect in Portfolio: the fees are turned into ETH and sent to the creator and the platform. ETH a wallet refuses waits for a claim.'),('Fixed','Never changes','Nobody can raise the fee after launch — not the creator, not the launchpad.')])),
 sec('token','03','Every token','What every launch gets.','The same guarantees for every token, written into the contracts.',
   cards([('Supply','1,000,000,000','Fixed supply, 18 decimals, all of it placed in the pool at launch, at the market cap the creator picks.'),('Liquidity','Locked forever','The Uniswap V4 position is held by the launchpad, which has no function to remove it.'),('Control','No owner','A plain ERC-20: no mint, pause, blacklist, tax or upgrade. The token has no admin at all.'),('Logo','On-chain','The logo is stored on Ink with the launch, in PNG, JPEG, WebP or GIF, and can never be swapped.'),('Report','Avio report','Supply, holders, admin powers and an Avio Score, read live from the chain.')])),
 sec('tools','04','Avio MCP',f'The checks behind every report: {len(TOOLS)} tools.','Avio reports come from the same read-only tools your AI can call through the Avio MCP endpoint. None of them can sign or send.',
   '<table class="tbl"><thead><tr><th>Tool</th><th>What it does</th><th>Try asking</th></tr></thead><tbody>'+rows+'</tbody></table>'),
 sec('networks','05','Networks','Launch on Ink. Check on five chains.','The launchpad runs on Ink. Search and the Avio MCP endpoint read all five networks.',
   cards([(a,b,c+(' · launchpad' if b=='Ink' else '')) for a,b,c in NETS])),
],'<a href="launch.html">→ Launch a token</a><a href="index.html">← Back to home</a>')

page('clients.html',dict(title='Connect',desc='Connect a wallet to launch on Ink, or connect Claude, ChatGPT, Cursor or VS Code to the Avio MCP endpoint.',shape=2,kicker='Connect',h1='Connect a wallet.<br><span class="g">Or connect your AI.</span>',lead='A wallet is all you need to launch and trade. Connecting your AI lets it check tokens and the chain for you.'),[
 sec('wallet','01','Wallet','Any wallet you already use.','Press Connect wallet at the top of any page.',
   cards([('Desktop','Browser wallets','Every installed wallet is listed: MetaMask, Rabby, Coinbase Wallet, OKX, Kraken Wallet and others.'),('Phone','Wallet apps','Open the site inside MetaMask, Coinbase Wallet, Trust Wallet or OKX Wallet from the wallet picker.'),('Network','Ink is added for you','When you launch, the page asks your wallet to switch to Ink (chain 57073) and adds it if needed.'),('Keep in mind','You need a little ETH on Ink','The launch fee, an optional first buy and gas are paid in ETH on Ink. Bridge it or withdraw it from an exchange that supports Ink.')])),
 sec('endpoint','02','Avio MCP','One URL for every AI client.','Paste this address into your AI app to let it read the chain. No key to request and nothing to sign up for.','<div data-cp="endpoint"></div>'),
 sec('claude','03','Claude','Claude apps and Claude Code.','Use a custom connector in the Claude apps, or one terminal command in Claude Code.',
   '<div class="grid"><article class="card"><span class="tag">Web &amp; desktop</span><h3>Add a custom connector</h3><ol class="steps"><li>Open <b>Settings → Connectors</b>.</li><li>Choose <b>Add custom connector</b>.</li><li>Name it <b>Avio Protocol</b> and paste the endpoint URL.</li><li>Enable the connector in a chat.</li></ol></article>'
   '<article class="card"><span class="tag">Claude Code</span><h3>One command</h3><p>Run this in your terminal, then ask Claude Code a chain question.</p>'+code('terminal','claude mcp add --transport http avio {{ENDPOINT}}')+'</article></div>'),
 sec('editors','04','Editors','Cursor and VS Code.','Both read a small JSON file. Create it if it does not exist, then reload the editor.',
   '<div class="grid"><article class="card"><span class="tag">Cursor</span><h3>.cursor/mcp.json</h3>'+code('json','{\n  "mcpServers": {\n    "avio": {\n      "url": "{{ENDPOINT}}"\n    }\n  }\n}')+'</article>'
   '<article class="card"><span class="tag">VS Code</span><h3>.vscode/mcp.json</h3>'+code('json','{\n  "servers": {\n    "avio": {\n      "type": "http",\n      "url": "{{ENDPOINT}}"\n    }\n  }\n}')+'</article></div>'),
 sec('others','05','ChatGPT &amp; others','Any client that speaks MCP.','If your app lets you add a remote MCP server over HTTP, paste the endpoint and you are done.',
   cards([('ChatGPT','Custom connector','Turn on developer mode in settings, create a connector and paste the endpoint URL.'),('Zed','context_servers','Add an entry with the endpoint URL to the context_servers section of your settings.'),('Anything else','Streamable HTTP','Avio is MCP over plain JSON-RPC/HTTP, stateless. Any compliant client works.')])),
 sec('prompts','06','First prompts','Things to ask your AI.','Paste one of these into a fresh chat to check that everything works.',
   cards([('Check','Who are the top holders of this token on Ink?','Holders counted from the chain.'),('Check','Can the owner of this token mint or freeze?','Reads the contract for admin powers.'),('Read','What is the latest block on Ink?','Fetched live from a node, not from memory.'),('Control','Simulate this transaction before I sign','Success, revert reason and fee.')])),
],'<a href="launch.html">→ Launch a token</a><a href="index.html">← Back to home</a>')

page('security.html',dict(title='Security',desc='How the Avio Launchpad keeps launches safe: liquidity locked, no owner, fixed fees, capped admin powers, and you sign every transaction.',shape=3,kicker='Security',h1='Locked by code.<br><span class="g">Signed by you.</span>',lead='The guarantees live in the contracts, not in promises. And nothing moves unless you sign it in your own wallet.'),[
 sec('launch','01','Launch safety','What nobody can do after a launch.','These limits are written into the launchpad and token contracts. They apply to every token.',
   cards([('Liquidity','No rug pull','The whole supply goes into a Uniswap V4 position that the launchpad holds and has no function to withdraw.'),('Pool','Nobody opens it first','The launchpad is also the pools\' hook and refuses any pool it did not create itself, so nobody can open a launch pool early at a price of their choosing.'),('Token','No owner','No mint, pause, blacklist or upgrade. The trading fee is fixed at launch and can never change.'),('Creator','Fair start','No free allocation. An optional first buy pays the pool price and is capped at about 20% of supply.'),('Launchpad','Cannot take funds','It holds the locked liquidity, with no function to withdraw it, and fees waiting to be collected for their creators. The owner can only change the launch fee (max 0.05 ETH) and the fee recipient.'),('Logos','Images only','Logos are PNG, JPEG, WebP or GIF, checked by the contract. SVG, which can carry scripts, is refused.')])),
 sec('audit','02','Status','Read this before you launch.','Honest about what is done and what is not.',
   cards([('Keep in mind','Not audited yet','The contracts are open source and pass 21 tests on a fork of Ink mainnet with the real Uniswap V4, but no independent audit has been done.'),('Keep in mind','Fees are collected, not streamed','Creator fees build up in the pool until someone presses Collect. Turning the token part into ETH sells it in the pool, a little at a time.'),('Keep in mind','New tokens are risky','A launch can lose all its value. The Avio report shows facts, not advice.'),('Keep in mind','Guard your keys','Never use a key that was ever shared or published. On Ink, well-known test wallets carry code that drains any ETH sent to them.')])),
 sec('keys','03','Zero custody','We never hold your keys.','The website and the Avio MCP endpoint are built so they cannot move funds.',
   cards([('By design','You sign in your wallet','Every launch, buy, sell and claim is signed in your own wallet. The site only prepares the transaction.'),('By design','Read-only MCP','The Avio MCP tools read the chain and simulate. None of them can sign or submit a transaction.'),('By design','Simulated first','Before your wallet opens, the launch page dry-runs the transaction and shows any error.')])),
 sec('data','04','Your data','What is stored: nothing.','No sign-up, no sessions, no database.',
   cards([('Stateless','No accounts','Each request is answered and forgotten. Your wallet choice is remembered only in your own browser.'),('Transparent','Where requests go','Pages read Ink directly through a public node; Avio checks go through standard RPC calls.'),('Minimal','Logs','Only server errors are logged to keep the service healthy — never prompts or addresses.')])),
],'<a href="build.html">→ What is live today</a><a href="index.html">← Back to home</a>')

page('build.html',dict(title='Build',desc='What the Avio Launchpad and Avio MCP ship today, the roadmap, and how to call the contracts and the endpoint from code.',shape=4,kicker='Build',h1='Built in the open.<br><span class="g">Shipping step by step.</span>',lead='A clear line between what works now and what is still being built — plus how to use the launchpad and Avio from your own code.'),[
 sec('status','01','Status','Where things stand.','Only shipped features are marked Live.',
   cards([('Ready','Launchpad contracts','Token, Uniswap V4 pool and logo in one transaction, liquidity locked, 1–10% creator fees in ETH. 21 tests on an Ink mainnet fork.'),('Ready','Launch, Explore, Portfolio','The launchpad pages, with wallet connect, logo upload and fee claims, tested end to end on a fork of Ink.'),('Planned','Audit, then Ink mainnet','The launchpad opens after an independent audit and deployment. Until then the pages show “Not deployed yet”.'),('Live','Avio Search & MCP','Token reports with holders and an Avio Score, and 14 read-only tools on five networks.')])),
 sec('roadmap','02','Roadmap','What comes next.','These are planned, not shipped. They move to Status only once they work.',
   cards([('Planned','Audit and mainnet launch','Independent audit of the launchpad contracts, then deployment on Ink.'),('Planned','Buy and sell on token pages','Trade any launch straight from its page, with the fee shown before you sign.'),('Planned','WalletConnect','Scan a QR code with a wallet on another device.'),('Planned','Price charts','Price and volume history for every launch.')])),
 sec('developers','03','Developers','Use it from code.','The launchpad is a plain contract on Ink; Avio is JSON-RPC over HTTP.',
   code('Launch a token (Solidity interface)','function launch(\n    string calldata name,\n    string calldata symbol,\n    uint256 feeBps,        // 100 (1%) to 1000 (10%)\n    uint256 startMcapEth,  // starting market cap: 0.1 to 10,000 ETH, nothing deposited\n    uint256 devBuyEth,     // optional first buy, max a quarter of the starting market cap\n    bytes calldata logo  // PNG, JPEG, WebP or GIF, max 24,000 bytes, or empty\n) external payable returns (address token);\n// msg.value = launch fee + devBuyEth')+
   code('Call an Avio tool',"curl -s {{ENDPOINT}} \\\n  -H 'Content-Type: application/json' \\\n  -H 'Accept: application/json, text/event-stream' \\\n  -d '{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"tools/call\",\n       \"params\":{\"name\":\"get_token_holders\",\"arguments\":{\"network\":\"ink\",\"token\":\"0x…\"}}}'")+
   '<p class="disc">Source, tests and deploy script: <a href="https://github.com/avioprotocol/avioprotocol/tree/claude/fervent-ptolemy-zzdknh/launchpad" target="_blank" rel="noopener">launchpad/ on GitHub ↗</a></p>'),
],'<a href="launch.html">→ Launch a token</a><a href="index.html">← Back to home</a>')
print('ok')
