/* Avio Protocol — site config. Change these in one place. */
window.AVIO = {
  // public MCP endpoint your users paste into their AI client
  endpoint: 'https://www.avioprotocol.xyz/mcp',
  // social + contact
  x: 'https://x.com/avioprotocol',
  xHandle: 'avioprotocol',
  github: 'https://github.com/avioprotocol/avioprotocol',
  email: 'hello@avioprotocol.xyz',
  // official token contract addresses; leave empty to hide the token fields on the site
  tokenCA: '',
  tokenChain: '',
  tokenExplorer: '',
  tokenBaseCA: '',
  tokenBaseExplorer: ''
};
// on a local preview, point at the local server instead
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.AVIO.endpoint = location.origin + '/mcp';
