# POIPOI - Commodity‑Backed Stablecoin on Rootstock

POIPOI is a decentralized, commodity‑backed stablecoin deployed on Rootstock (RSK). It reduces volatility without fiat exposure by referencing a weighted basket of real‑world assets (e.g., gold, agriculture). The project includes:

- Solidity smart contracts (ERC20 token + weighted basket oracle)
- Hardhat tooling for development, testing, and deployment
- A styled React frontend that connects via MetaMask using Ethers.js

---

## Features

- ERC20 stablecoin with owner‑controlled mint/burn
- On‑chain commodity basket oracle with basis‑point weights
- Rootstock Testnet and Mainnet network configs
- React UI: wallet connect, RSK network switch, balance, basket index, owner‑gated mint

---

## Stack

- Contracts: Solidity `0.8.24`, OpenZeppelin `ERC20`, `Ownable`
- Tooling: Hardhat, TypeScript, Ethers v6
- Frontend: React 18, Vite
- Wallet: MetaMask
- Networks: RSK Testnet (`chainId 31`), RSK Mainnet (`chainId 30`)

---

## Project Structure

```
poipoi/
├─ contracts/
│  ├─ POIPOI.sol
│  └─ CommodityOracle.sol
├─ scripts/
│  └─ deploy.ts
├─ test/
│  └─ poipoi.ts
├─ web/
│  ├─ index.html
│  ├─ vite.config.ts
│  └─ src/
│     ├─ App.tsx
│     └─ main.tsx
├─ hardhat.config.ts
├─ tsconfig.json
├─ package.json
├─ .gitignore
└─ README.md
```

---

## Prerequisites

- Node.js 18+ and npm
- MetaMask installed in your system browser
- An RSK Testnet account funded with tRBTC (Rootstock Faucet: https://dev.rootstock.io/tools/faucet/)

---

## Install & Build

```bash
npm install
npx hardhat compile
npx hardhat test
npm run typecheck
```

---

## Configure Networks

- Networks are defined in `hardhat.config.ts`:
  - RSK Testnet: `https://public-node.testnet.rsk.co` (`chainId 31`)
  - RSK Mainnet: `https://public-node.rsk.co` (`chainId 30`)
- Contracts compile under Solidity `0.8.24` with optimizer enabled.

---

## Environment Variables

Create a `.env` file (kept out of Git by `.gitignore`):

```
PRIVATE_KEY= 0xYOUR_TESTNET_PRIVATE_KEY
```

Alternatively, set it per‑session in PowerShell:

```powershell
$env:PRIVATE_KEY = '0xYOUR_TESTNET_PRIVATE_KEY'
```

Never commit private keys.

---

## Deploy

Deploy to RSK Testnet:

```bash
npm run deploy:testnet
```

Deploy to RSK Mainnet:

```bash
npm run deploy:mainnet
```

The script `scripts/deploy.ts`:
- Deploys the `CommodityOracle`
- Sets example feeds: `GOLD` 60%, `AGRI` 40%
- Deploys `POIPOI` and wires the oracle
- Mints initial supply to the deployer
- Logs the token/oracle addresses and basket price

Example Testnet output:

```
Deployer: 0x58E1B9F8120Feb347E5A43Cea34bc33A51E59249
Oracle:   0x05F16fD2aCD30c01294b6330D4Ffe9DE306DD553
Token:    0x981083Dd49cF83e5Cb83228F22305d9b53f04Eda
Basket price: 1400000000000000000000 decimals: 18
```

Verify deployments on the explorer:

- RSK Testnet Explorer: https://explorer.testnet.rsk.co

---

## Frontend (React + Vite)

Start the dev server:

```bash
npm run dev:web
```

Open `http://localhost:5175/` in your system browser (with MetaMask). The app provides:

- Connect Wallet (Ethers v6 `BrowserProvider`)
- Switch to RSK Testnet button (`wallet_switchEthereumChain` and `wallet_addEthereumChain` fallback)
- Token address field pre‑filled with the deployed token
- Validates the token address by checking on‑chain bytecode before interacting
- Displays account, network, token name/symbol, owner address, user balance
- Displays the basket index from the oracle (`basketInfo()`)
- Owner‑gated `Mint` button (disabled for non‑owners)

---

## Contracts Overview

### POIPOI.sol (ERC20 with Oracle Hook)
- Owner‑only `mint(address to, uint256 amount)` and `burn(address from, uint256 amount)`
- `setOracle(address)` to assign the oracle
- `basketInfo()` to read the aggregated commodity basket price and decimals

### CommodityOracle.sol (Weighted Basket)
- `setFeed(bytes32 assetId, uint256 price, uint8 decimals, uint256 weightBps)`
- `basketPrice()` returns a weighted sum normalized to 18 decimals
- Designed to be updated by governance with authenticated data sources

---

## Testing

- Unit test `test/poipoi.ts` deploys oracle and token, wires feeds and oracle, mints to a user, and asserts balance and basket info.

Run tests:

```bash
npx hardhat test
```

---

## Security & Governance

- Use a multisig for `owner()` in production
- Introduce roles (`minter`, `operator`) and add pausability and mint limits
- Harden the oracle with authenticated signed updates or an attestation service
- Keep secrets out of version control; `.env` is git‑ignored
