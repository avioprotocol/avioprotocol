// Privy sign-in (email, Google, X, WalletConnect and more), loaded only when someone picks it in the wallet dialog
// or reconnects to it. It hands the header wallet (main.js) a standard EIP-1193 provider, so every page keeps
// working the same way.
import { createElement as h, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { PrivyProvider, usePrivy, useWallets, useLogin } from '@privy-io/react-auth';
import { ink } from 'viem/chains';

let api = null;
const waiters = [];
const ready = new Promise((r) => waiters.push(r));

function Bridge({ onWallet, onClosed }) {
  const { ready: pReady, authenticated, logout } = usePrivy();
  // closing the modal or a failed login is reported so the page stops waiting
  const { login } = useLogin({ onError: (e) => onClosed(e) });
  const { wallets, ready: wReady } = useWallets();
  const last = useRef('');
  useEffect(() => {
    if (!pReady) return;
    api = { login, logout, authenticated };
    waiters.splice(0).forEach((r) => r());
  }, [pReady, authenticated, login, logout]);
  useEffect(() => {
    if (!pReady || !wReady) return;
    // prefer a wallet the person brought; else the embedded wallet Privy made for them
    const w = authenticated ? (wallets.find((x) => x.walletClientType !== 'privy') || wallets[0]) : null;
    const key = w ? w.address + ':' + w.walletClientType : '';
    if (key === last.current) return;
    last.current = key;
    if (!w) { onWallet(null); return; }
    w.getEthereumProvider().then((provider) => onWallet({
      address: w.address,
      provider,
      name: w.walletClientType === 'privy' ? 'Privy wallet' : (w.meta && w.meta.name) || w.walletClientType,
      icon: (w.meta && w.meta.icon) || '',
    })).catch(() => onWallet(null));
  }, [pReady, wReady, authenticated, wallets]);
  return null;
}

/** Mount Privy once. onWallet(null | {address, provider, name, icon}) runs whenever the signed-in wallet changes. */
export function start(appId, onWallet, onClosed = () => {}) {
  if (document.getElementById('privy-root')) return ready;
  const el = document.createElement('div');
  el.id = 'privy-root';
  document.body.appendChild(el);
  createRoot(el).render(h(PrivyProvider, {
    appId,
    config: {
      loginMethods: ['wallet', 'email'],
      appearance: {
        theme: 'dark', accentColor: '#7c3aed', logo: location.origin + '/img/logo.png', walletChainType: 'ethereum-only',
        showWalletLoginFirst: true,
        walletList: ['detected_ethereum_wallets', 'metamask', 'okx_wallet', 'coinbase_wallet', 'rainbow', 'uniswap', 'zerion', 'wallet_connect'],
      },
      defaultChain: ink,
      supportedChains: [ink],
      embeddedWallets: { ethereum: { createOnLogin: 'users-without-wallets' } },
    },
  }, h(Bridge, { onWallet, onClosed })));
  return ready;
}
export async function login() { await ready; api.login(); }
export async function logout() { await ready; try { await api.logout(); } catch { /* already out */ } }
