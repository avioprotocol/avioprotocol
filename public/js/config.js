/* Avio Protocol — site config. Change these in one place. */
window.AVIO = {
  // public MCP endpoint your users paste into their AI client
  endpoint: 'https://www.avioprotocol.xyz/mcp',
  // social + contact
  x: 'https://x.com/avioprotocol',
  xHandle: 'avioprotocol',
  github: 'https://github.com/avioprotocol/avioprotocol',
  email: 'hello@avioprotocol.xyz',
  // token contract address; leave empty to hide the token field on the site
  tokenCA: '0x7EABA7B21691b590153501C838f73eD5cCa675aa',
  tokenChain: 'Robinhood Chain',
  tokenExplorer: 'https://robinhoodchain.blockscout.com/token/0x7EABA7B21691b590153501C838f73eD5cCa675aa',
  // $AVIO on Base: shows "Coming soon" until a contract address is set here
  tokenBaseCA: '0x33d681Af5C464A0327837BDe718035444dA5cCCc',
  tokenBaseExplorer: 'https://basescan.org/token/0x33d681Af5C464A0327837BDe718035444dA5cCCc'
};
// on a local preview, point at the local server instead
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.AVIO.endpoint = location.origin + '/mcp';
