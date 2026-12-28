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
  tokenCA: '0x05fFb35C32D69a69fC27F5b6D70F70f3cc5F9242',
  tokenChain: 'Ink',
  tokenExplorer: 'https://explorer.inkonchain.com/token/0x05fFb35C32D69a69fC27F5b6D70F70f3cc5F9242',
  tokenBaseCA: '',
  tokenBaseExplorer: '',
  // Avio Launchpad on Ink: set the contract address once it is deployed
  // Privy app id (public; safe in the page). Adds email, Google, X and WalletConnect sign-in to Connect wallet.
  privyAppId: 'cmy7077j300fo0hl6n9dl1o8t',

  launchpad: {
    // true = the launch form is closed on the website (set to false to open it)
    locked: false,
    // wallets that still see the launch form while it is locked (website only: the contract itself is open)
    earlyAccess: ['0x686EF0DEBABF3B273C79793437da49D7D529FD97'],
    address: '0xB19Ef1a7Da2892452dC769FE27742e5814B46000',
    chainId: 57073,
    rpc: 'https://rpc-gel.inkonchain.com',
    explorer: 'https://explorer.inkonchain.com'
  }
};
// on a local preview, point at the local server instead
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.AVIO.endpoint = location.origin + '/mcp';
