import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserProvider, Contract, ContractFactory, ethers } from 'ethers';
import POIPOI_ARTIFACT from './POIPOI.json';

const TOKEN_ABI = POIPOI_ARTIFACT.abi;

const DEFAULT_TOKEN_ADDR = '0x981083Dd49cF83e5Cb83228F22305d9b53f04Eda';

function App() {
  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [signer, setSigner] = useState<any>(null);
  const [account, setAccount] = useState<string>('');
  const [network, setNetwork] = useState<string>('');
  const [tokenAddr, setTokenAddr] = useState<string>(() => localStorage.getItem('tokenAddress') || DEFAULT_TOKEN_ADDR);
  const [contract, setContract] = useState<Contract | null>(null);
  const [decimals, setDecimals] = useState<number>(18);
  const [balance, setBalance] = useState<string>('0');
  const [basket, setBasket] = useState<string>('-');
  const [status, setStatus] = useState<string>('');
  const [tokenName, setTokenName] = useState<string>('POIPOI');
  const [tokenSymbol, setTokenSymbol] = useState<string>('POI');
  const [owner, setOwner] = useState<string>('');
  const [isOwner, setIsOwner] = useState<boolean>(false);

  const isRSKTestnet = useMemo(() => network.includes('31') || network.toLowerCase().includes('test'), [network]);

  const isAddress = (addr: string) => {
    try { return ethers.isAddress(addr); } catch { return false; }
  };

  const isContractAddress = async (addr: string) => {
    if (!provider || !isAddress(addr)) return false;
    const code = await provider.getCode(addr);
    return code && code !== '0x';
  };

  const loadContract = async (addr: string) => {
    if (!provider || !signer) return false;
    const ok = await isContractAddress(addr);
    if (!ok) {
      setStatus('Invalid token address. Using default deployed token.');
      setTokenAddr(DEFAULT_TOKEN_ADDR);
      localStorage.setItem('tokenAddress', DEFAULT_TOKEN_ADDR);
      setContract(new Contract(DEFAULT_TOKEN_ADDR, TOKEN_ABI, signer));
      return false;
    }
    setContract(new Contract(addr, TOKEN_ABI, signer));
    return true;
  };

  const connect = useCallback(async () => {
    setStatus('');
    try {
      if (!(window as any).ethereum) {
        setStatus('MetaMask not found. Install and refresh.');
        return;
      }
      const prov = new BrowserProvider((window as any).ethereum);
      await prov.send('eth_requestAccounts', []);
      const s = await prov.getSigner();
      const addr = await s.getAddress();
      const net = await prov.getNetwork();
      setProvider(prov);
      setSigner(s);
      setAccount(addr);
      setNetwork(`${net.name} (${net.chainId})`);
      await loadContract(tokenAddr);
    } catch (e: any) {
      setStatus(`Connect error: ${e.message || e}`);
    }
  }, []);

  const saveAddress = useCallback(() => {
    if (!provider || !signer) { setStatus('Connect wallet first.'); return; }
    localStorage.setItem('tokenAddress', tokenAddr);
    loadContract(tokenAddr);
  }, [provider, signer, tokenAddr]);

  const [userCollateral, setUserCollateral] = useState<string>('0');
  const [userDebt, setUserDebt] = useState<string>('0');

  const refresh = useCallback(async () => {
    if (!contract || !signer) return;
    try {
      const me = await signer.getAddress();
      const d: number = await contract.decimals();
      setDecimals(Number(d));
      try { const n = await contract.name(); setTokenName(String(n)); } catch {}
      try { const s = await contract.symbol(); setTokenSymbol(String(s)); } catch {}
      try { const o = await contract.owner(); setOwner(String(o)); setIsOwner(String(o).toLowerCase() === me.toLowerCase()); } catch {}
      const bal = await contract.balanceOf(me);
      const human = Number(bal) / 10 ** Number(d);
      setBalance(human.toLocaleString());

      const basketInfo = await contract.basketInfo();
      const price = Number(basketInfo.price) / 10 ** Number(basketInfo.decimals);
      setBasket(new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 }).format(price));

      try {
        const uc = await contract.userCollateral(me);
        setUserCollateral(ethers.formatEther(uc));
        const ud = await contract.userDebt(me);
        setUserDebt(ethers.formatUnits(ud, d));
      } catch (e) {
        console.log("Not a vault contract yet?", e);
      }

    } catch (e: any) {
      setStatus(`Refresh error: ${e.message || e}`);
    }
  }, [contract, signer]);

  // Vault Actions
  const deposit = useCallback(async () => {
    if (!contract) return;
    try {
      const input = document.getElementById('vault-input') as HTMLInputElement;
      const val = input.value;
      if (!val) return;
      setStatus('Depositing RBTC...');
      const tx = await contract.deposit({ value: ethers.parseEther(val) });
      await tx.wait();
      setStatus('Deposited.');
      refresh();
    } catch (e: any) { setStatus(`Deposit error: ${e.message}`); }
  }, [contract, refresh]);

  const withdraw = useCallback(async () => {
    if (!contract) return;
    try {
      const input = document.getElementById('vault-input') as HTMLInputElement;
      const val = input.value;
      if (!val) return;
      setStatus('Withdrawing RBTC...');
      const tx = await contract.withdraw(ethers.parseEther(val));
      await tx.wait();
      setStatus('Withdrawn.');
      refresh();
    } catch (e: any) { setStatus(`Withdraw error: ${e.message}`); }
  }, [contract, refresh]);

  const borrow = useCallback(async () => {
    if (!contract) return;
    try {
      const input = document.getElementById('vault-input') as HTMLInputElement;
      const val = input.value;
      if (!val) return;
      setStatus('Borrowing POI...');
      const tx = await contract.mint(ethers.parseUnits(val, decimals));
      await tx.wait();
      setStatus('Borrowed.');
      refresh();
    } catch (e: any) { setStatus(`Borrow error: ${e.message}`); }
  }, [contract, decimals, refresh]);

  const repay = useCallback(async () => {
    if (!contract) return;
    try {
      const input = document.getElementById('vault-input') as HTMLInputElement;
      const val = input.value;
      if (!val) return;
      setStatus('Repaying POI...');
      const tx = await contract.burn(ethers.parseUnits(val, decimals));
      await tx.wait();
      setStatus('Repaid.');
      refresh();
    } catch (e: any) { setStatus(`Repay error: ${e.message}`); }
  }, [contract, decimals, refresh]);

  const mint = useCallback(async () => {
    if (!contract || !signer) return;
    try {
      const input = document.getElementById('mint-input') as HTMLInputElement;
      const amt = Number(input.value || '0');
      const wei = BigInt(Math.floor(amt * 10 ** Number(decimals)));
      const me = await signer.getAddress();
      const tx = await contract.mint(me, wei);
      setStatus('Minting...');
      await tx.wait();
      setStatus('Minted.');
      await refresh();
    } catch (e: any) {
      setStatus(`Mint error: ${e.message || e}`);
    }
  }, [contract, signer, decimals, refresh]);

  const switchToRSKTestnet = useCallback(async () => {
    try {
      const eth = (window as any).ethereum;
      if (!eth) { setStatus('MetaMask not found.'); return; }
      await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x1f' }] });
      setStatus('Switched to RSK Testnet.');
    } catch (err: any) {
      if (err?.code === 4902) {
        try {
          const eth = (window as any).ethereum;
          await eth.request({
            method: 'wallet_addEthereumChain',
            params: [{
              chainId: '0x1f',
              chainName: 'RSK Testnet',
              nativeCurrency: { name: 'tRBTC', symbol: 'tRBTC', decimals: 18 },
              rpcUrls: ['https://public-node.testnet.rsk.co'],
              blockExplorerUrls: ['https://explorer.testnet.rsk.co']
            }]
          });
          setStatus('Added and switched to RSK Testnet.');
        } catch (e: any) {
          setStatus(`Add chain error: ${e.message || e}`);
        }
      } else {
        setStatus(`Switch chain error: ${err.message || err}`);
      }
    }
  }, []);

  const deploy = useCallback(async () => {
    if (!signer) return;
    try {
      setStatus('Deploying new token...');
      const factory = new ContractFactory(TOKEN_ABI, POIPOI_ARTIFACT.bytecode, signer);
      const me = await signer.getAddress();
      const contract = await factory.deploy("My POI", "MPOI", me);
      await contract.waitForDeployment();
      const addr = await contract.getAddress();
      setTokenAddr(addr);
      // We don't call saveAddress() directly to avoid closure stale state issues, 
      // but setting tokenAddr will trigger effect if we used one, but here we just rely on state.
      // Better to manually trigger load.
      localStorage.setItem('tokenAddress', addr);
      setContract(contract as any);
      setStatus(`Deployed at ${addr}`);
      await refresh();
    } catch (e: any) {
      setStatus(`Deploy error: ${e.message || e}`);
    }
  }, [signer, refresh]);

  useEffect(() => {
    if (provider && signer && tokenAddr && !contract) {
      setContract(new Contract(tokenAddr, TOKEN_ABI, signer));
    }
  }, [provider, signer, tokenAddr, contract]);

  useEffect(() => {
    if (contract && signer) {
      refresh();
    }
  }, [contract, signer, refresh]);

  return (
    <div>
      <div className="header">
        <div>
          <div className="title">{tokenName} Rootstock Stablecoin</div>
          {/* <div className="subtitle">{tokenSymbol} on Rootstock Testnet</div> */}
        </div>
        <div className="toolbar">
          <button className="btn primary" onClick={connect}>
            {account ? `${account.substring(0, 6)}...${account.substring(38)}` : 'Connect Wallet'}
          </button>
          <button className="btn secondary" onClick={switchToRSKTestnet}>RSK Testnet</button>
          <span className="mono">{status}</span>
        </div>
      </div>

      <div className="grid">
        <div className="card">
        <div className="row">
          <label>Token Address</label>
          <input className="input" value={tokenAddr} onChange={(e) => setTokenAddr(e.target.value)} placeholder="0x..." />
          <button className="btn" onClick={saveAddress}>Load</button>
          <button className="btn accent" onClick={deploy}>Deploy New</button>
        </div>
        <div className="row">
          <span className="mono">Default: {DEFAULT_TOKEN_ADDR}</span>
        </div>
        <div className="row">
          <div>Loaded Token: <span className="mono">{tokenAddr}</span></div>
        </div>
        <div className="row">
          <div className="badge">Account</div>
          <div className="mono">{account || '-'}</div>
          <div className="badge">Network</div>
          <div className="mono">{network || '-'}</div>
          {!isRSKTestnet && <div className="mono">Switch to RSK Testnet (chainId 31)</div>}
        </div>
        </div>

        <div className="card">
          <div className="row">
            <div className="stat">
              <div className="stat-title">Balance</div>
              <div className="stat-value">{balance} {tokenSymbol}</div>
            </div>
            <div className="stat">
              <div className="stat-title">Basket Index</div>
              <div className="stat-value">{basket}</div>
            </div>
            <button className="btn accent" onClick={refresh}>Refresh</button>
          </div>
          
          <div className="row" style={{ marginTop: '20px', borderTop: '1px solid #333', paddingTop: '10px' }}>
             <h3>Vault Management</h3>
             <div style={{ display: 'flex', gap: '20px', marginBottom: '10px' }}>
                <div className="stat">
                   <div className="stat-title">My Collateral</div>
                   <div className="stat-value">{userCollateral} RBTC</div>
                </div>
                <div className="stat">
                   <div className="stat-title">My Debt</div>
                   <div className="stat-value">{userDebt} {tokenSymbol}</div>
                </div>
             </div>
             <input className="input" id="vault-input" type="number" placeholder="Amount (RBTC or POI)" />
             <div style={{ marginTop: '10px', display: 'flex', gap: '10px' }}>
                <button className="btn primary" onClick={deposit}>Deposit RBTC</button>
                <button className="btn warning" onClick={withdraw}>Withdraw RBTC</button>
                <button className="btn accent" onClick={borrow}>Borrow POI</button>
                <button className="btn" onClick={repay}>Repay POI</button>
             </div>
          </div>

          <div className="row" style={{ marginTop: '20px', borderTop: '1px solid #333', paddingTop: '10px' }}>
            <h4>Admin / Legacy Mint</h4>
            <input className="input" id="mint-input" type="number" placeholder="Amount" />
            <button className="btn warning" onClick={mint} disabled={!isOwner}>Mint (owner)</button>
            <div className="mono">Owner: {owner || '-'}</div>
          </div>
          <div className="row">
            <div>RSK Testnet RPC: <span className="mono">https://public-node.testnet.rsk.co</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;