// Deploy page: deploys the Avio Launchpad (Uniswap V4) from the connected wallet, through the standard CREATE2
// deployer, at an address that carries the hook permission. The wallet signs; no key ever touches this page.
import { encodeAbiParameters, encodeDeployData, getCreate2Address, keccak256, concat, pad as padHex, numberToHex, parseEther, formatEther, isAddress, getAddress } from 'viem';
import { cfg, PAD, CHAIN, pub, $, esc, short, link, row, errText, connect, getAccount, getWallet, onAccountChange, eagerConnect } from './lib.js';
import { LAUNCHPAD_BYTECODE } from './launchpad-bytecode.js';

const POOL_MANAGER = '0x360E68faCcca8cA495c1B759Fd9EEe466db9FB32'; // Uniswap V4 on Ink
const CREATE2_DEPLOYER = '0x4e59b44847b379578588920cA78FbF26c0B4956C';
const FLAG_MASK = (1n << 14n) - 1n, BEFORE_INITIALIZE = 1n << 13n;
const EARLY = ((cfg.launchpad && cfg.launchpad.earlyAccess) || []).map((x) => x.toLowerCase());
const padAbi = [
  { type: 'function', name: 'owner', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { type: 'function', name: 'feeRecipient', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { type: 'function', name: 'launchFee', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'poolManager', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
];

let mined = null;

function readForm() {
  const errs = [];
  const owner = $('downer').value.trim(), recipient = $('drecip').value.trim();
  if (!isAddress(owner)) errs.push('Owner must be a wallet address (0x…).');
  if (!isAddress(recipient)) errs.push('Fee recipient must be a wallet address (0x…).');
  let fee = null;
  try { fee = parseEther($('dfee').value.trim() || '0'); } catch { errs.push('Launch fee must be a number.'); }
  if (fee !== null && fee > parseEther('0.05')) errs.push('Launch fee can be at most 0.05 ETH.');
  return { owner: isAddress(owner) ? getAddress(owner) : owner, recipient: isAddress(recipient) ? getAddress(recipient) : recipient, fee, errs };
}

function initCode(f) {
  const args = encodeAbiParameters(
    [{ type: 'address' }, { type: 'address' }, { type: 'address' }, { type: 'uint256' }],
    [POOL_MANAGER, f.owner, f.recipient, f.fee]);
  return concat([LAUNCHPAD_BYTECODE, args]);
}

/** Find the first salt whose CREATE2 address has exactly the beforeInitialize hook bit in its lowest 14 bits.
 *  The address depends only on the settings, so the same settings always give the same address: if a launchpad
 *  is already there, it is this exact contract, deployed before. */
async function mine(code) {
  const hash = keccak256(code);
  for (let i = 0n; i < 2_000_000n; i++) {
    const salt = padHex(numberToHex(i), { size: 32 });
    const addr = getCreate2Address({ from: CREATE2_DEPLOYER, salt, bytecodeHash: hash });
    if ((BigInt(addr) & FLAG_MASK) === BEFORE_INITIALIZE) {
      const codeThere = await pub.getCode({ address: addr });
      return { salt, addr, tries: Number(i) + 1, exists: !!codeThere && codeThere !== '0x' };
    }
    if (i % 20000n === 0n) { $('dstep').textContent = 'Searching for the launchpad address… ' + i.toLocaleString('en-US') + ' tried'; await new Promise((r) => setTimeout(r)); }
  }
  throw new Error('No address found. Try again.');
}

function refresh() {
  const f = readForm();
  const a = getAccount();
  const allowed = a && EARLY.includes(a.toLowerCase());
  $('derr').textContent = f.errs[0] || '';
  $('dgo').disabled = !allowed || !$('dack').checked || f.errs.length > 0;
  $('dgo').textContent = !a ? '→ Connect wallet' : !allowed ? 'This wallet cannot deploy here' : '→ Deploy the launchpad';
}

async function deploy(e) {
  e.preventDefault();
  if (!getAccount()) { try { await connect(); } catch (err) { $('derr').textContent = errText(err); } refresh(); return; }
  const f = readForm();
  if (f.errs.length) return;
  $('dgo').disabled = true;
  const out = $('dout');
  try {
    const wallet = getWallet();
    if ((await wallet.getChainId()) !== CHAIN.id) await wallet.switchChain({ id: CHAIN.id });
    const code = initCode(f);
    $('dstep').textContent = 'Searching for the launchpad address…';
    mined = await mine(code);
    $('dstep').innerHTML = 'Address found after ' + mined.tries.toLocaleString('en-US') + ' tries: <code>' + mined.addr + '</code>';
    if (mined.exists) { await showDeployed(mined.addr, null); return; }
    const data = concat([mined.salt, code]);
    // dry-run first: the deployer returns the new address
    const sim = await pub.call({ account: getAccount(), to: CREATE2_DEPLOYER, data });
    if (!sim.data || getAddress('0x' + sim.data.slice(-40)) !== getAddress(mined.addr)) throw new Error('The dry-run did not deploy to the expected address.');
    out.innerHTML = '<p class="st">Confirm the transaction in your wallet…</p>';
    const hash = await wallet.sendTransaction({ account: getAccount(), to: CREATE2_DEPLOYER, data, chain: CHAIN });
    out.innerHTML = '<p class="st">Sent. Waiting for Ink to confirm ' + link('tx', hash, short(hash)) + '…</p>';
    const rc = await pub.waitForTransactionReceipt({ hash });
    if (rc.status !== 'success') throw new Error('The deployment reverted.');
    await showDeployed(mined.addr, hash);
  } catch (err) {
    out.innerHTML = '<p class="st e">' + esc(errText(err)) + '</p>';
  } finally { refresh(); }
}

/** Read the launchpad back. Public nodes can lag a block behind the receipt, so retry for a while. */
async function showDeployed(addr, hash) {
  const out = $('dout');
  out.innerHTML = '<p class="st">Reading the launchpad back from Ink…</p>';
  let vals = null;
  for (let i = 0; i < 15 && !vals; i++) {
    try {
      vals = await Promise.all(['owner', 'feeRecipient', 'launchFee', 'poolManager']
        .map((fn) => pub.readContract({ address: addr, abi: padAbi, functionName: fn })));
    } catch { await new Promise((r) => setTimeout(r, 2000)); }
  }
  if (!vals) { out.innerHTML = '<p class="st">Deployed at <b>' + esc(addr) + '</b>, but Ink has not shown it yet. Reload this page in a minute — do not deploy again.</p>'; return; }
  const [owner, recipient, fee, pm] = vals;
  {
    out.innerHTML = '<div class="lres"><span class="tag">' + (hash ? 'Deployed' : 'Already deployed') + '</span><h3>Avio Launchpad is on Ink</h3>' +
      row('Launchpad address', '<b>' + esc(addr) + '</b>') +
      row('Owner', esc(owner)) + row('Fee recipient', esc(recipient)) +
      row('Launch fee', formatEther(fee) + ' ETH') +
      row('Uniswap V4 PoolManager', pm.toLowerCase() === POOL_MANAGER.toLowerCase() ? 'correct' : '<span class="e">unexpected</span>') +
      (hash ? row('Transaction', link('tx', hash, short(hash))) : row('Note', 'These settings were deployed before; nothing new was sent.')) +
      '<p class="act"><button type="button" class="btn p" id="dcopy">Copy launchpad address</button></p>' +
      '<p class="disc">Next: send this address to the Avio team to switch the website to it. Launch your official token right after, before you announce the address.</p></div>';
    $('dcopy').addEventListener('click', () => { navigator.clipboard && navigator.clipboard.writeText(addr); $('dcopy').textContent = 'Copied'; });
  }
}

// ---------- owner settings for the launchpad the site uses ----------
const ownerAbi = [
  { type: 'function', name: 'setLaunchFee', stateMutability: 'nonpayable', inputs: [{ type: 'uint256' }], outputs: [] },
  { type: 'function', name: 'setFeeRecipient', stateMutability: 'nonpayable', inputs: [{ type: 'address' }], outputs: [] },
];
async function ownerPanel() {
  const a = getAccount();
  if (!PAD || !a) { $('lown').hidden = true; return; }
  try {
    const [owner, recipient, fee] = await Promise.all(['owner', 'feeRecipient', 'launchFee'].map((fn) => pub.readContract({ address: PAD, abi: padAbi, functionName: fn })));
    if (owner.toLowerCase() !== a.toLowerCase()) { $('lown').hidden = true; $('dform').hidden = false; return; }
    $('lown').hidden = false;
    $('dform').hidden = true; // this wallet already owns the launchpad the site uses: no second deployment
    $('ocur').innerHTML = row('Launchpad', link('address', PAD, PAD)) + row('Launch fee now', formatEther(fee) + ' ETH') + row('Fee recipient now', esc(recipient));
    if (!$('ofee').value) $('ofee').value = formatEther(fee);
    if (!$('orecip').value) $('orecip').value = recipient;
  } catch (err) { $('oout').textContent = 'Could not read the launchpad: ' + errText(err); }
}
async function ownerSend(fn, arg, btn) {
  const out = $('oout');
  btn.disabled = true;
  try {
    const w = getWallet();
    if ((await w.getChainId()) !== CHAIN.id) await w.switchChain({ id: CHAIN.id });
    const { request } = await pub.simulateContract({ account: getAccount(), address: PAD, abi: ownerAbi, functionName: fn, args: [arg] });
    out.textContent = 'Confirm in your wallet…';
    const hash = await w.writeContract(request);
    out.innerHTML = 'Waiting for Ink… ' + link('tx', hash, short(hash));
    const rc = await pub.waitForTransactionReceipt({ hash });
    if (rc.status !== 'success') throw new Error('The transaction reverted.');
    out.innerHTML = 'Saved ' + link('tx', hash, short(hash));
    for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 1500)); await ownerPanel(); }
  } catch (err) { out.innerHTML = '<span class="e">' + esc(errText(err)) + '</span>'; }
  btn.disabled = false;
}

async function init() {
  $('ofeego').addEventListener('click', () => {
    let v; try { v = parseEther($('ofee').value.trim() || '0'); } catch { $('oout').textContent = 'Launch fee must be a number.'; return; }
    if (v > parseEther('0.05')) { $('oout').textContent = 'Launch fee can be at most 0.05 ETH.'; return; }
    ownerSend('setLaunchFee', v, $('ofeego'));
  });
  $('orecipgo').addEventListener('click', () => {
    const v = $('orecip').value.trim();
    if (!isAddress(v)) { $('oout').textContent = 'Fee recipient must be a wallet address.'; return; }
    ownerSend('setFeeRecipient', getAddress(v), $('orecipgo'));
  });
  ['downer', 'drecip', 'dfee'].forEach((id) => $(id).addEventListener('input', refresh));
  $('dack').addEventListener('change', refresh);
  $('df').addEventListener('submit', deploy);
  const fill = (a) => {
    if (a && !$('downer').value) $('downer').value = getAddress(a);
    if (a && !$('drecip').value) $('drecip').value = getAddress(a);
    refresh();
    ownerPanel();
  };
  onAccountChange(fill);
  fill(await eagerConnect());
}

init();
