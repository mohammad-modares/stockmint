# StockMint

A programmable stock-market demo on Base — built for the **Base Stocks Maxxing
Season** (Programmable Stock Markets track).

**Live demo:** https://mohammad-modares.github.io/stockmint/
**Contest:** https://www.base.org/stocksmaxxing
**Track:** Programmable Stock Markets

## What it is

StockMint has two panels:

1. **Real tokenized stocks on Base (mainnet, read-only).** Live on-chain data for
   three Coinbase-issued tokenized stocks — AAPLc, NVDAc, TSLAc. Supply is read
   from each B20 token contract and the reference value from its Chainlink NAV
   feed, via the Base public RPC. Token details were verified against the
   official [Coinbase Tokenized Stocks API](https://docs.base.org/sdks/tokenized-stocks/overview)
   on 30 Nov 2026. This demo does not sell, issue, or trade these tokens.
2. **Demo market on Base Sepolia (testnet).** Three synthetic demo tokens
   (`xAAPL`, `xNVDA`, `xTSLA`), one per stock, deployed as minimal ERC-20s.
   Anyone can mint 10 demo tokens per click (max 100 per address, ever) and
   burn them back. Every mint and burn is a real transaction on Base Sepolia.

## Honest limits — read this

- The demo tokens are **synthetic testnet tokens**. They are not shares, not
  backed by any asset, carry no rights in any company, and have no monetary value.
- A NAV is a **reference value, not a live bid/ask or execution price**.
- The demo market has **no real users yet** — on-chain usage is the deployer's
  own demo transactions plus anyone who tries the faucet. Nothing here is
  investment advice.
- Built solo in ~2 days by a JS/TS developer with no prior smart-contract
  experience; the contract is a minimal OpenZeppelin ERC-20 with a capped demo
  faucet. It has not been audited.

## Contracts

`contracts/DemoStockToken.sol` — minimal ERC-20 (OpenZeppelin) + `demoMint()`
(capped per address), `burn()`, `ownerMint()`. Deployed on Base Sepolia
(chain 84532). Addresses in [`deployments.json`](deployments.json) (filled after
deployment).

| Demo token | Underlying | ISIN | Address |
|---|---|---|---|
| xAAPL | AAPL | US0378331005 | _pending deployment_ |
| xNVDA | NVDA | US67066G1040 | _pending deployment_ |
| xTSLA | TSLA | US88160R1014 | _pending deployment_ |

Real reference tokens (Base mainnet, Coinbase-issued B20):

| Token | Contract | NAV feed (Chainlink) |
|---|---|---|
| AAPLc | `0xb200000000000000000000C2e324d24d7eEcd1fb` | `0x787f13dEa48Db0897CbCDD985de77809D837F988` |
| NVDAc | `0xb20000000000000000000078ee7ce2fE4908108C` | `0x04689a41629776563E6822F76f2e57D148d28513` |
| TSLAc | `0xb2000000000000000000001e800a7f5189430cD0` | `0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4` |

## Run it

```bash
npm install
node scripts/compile.js   # compile contracts/DemoStockToken.sol
node scripts/deploy.js    # deploy 3 demo tokens to Base Sepolia
```

Deployment needs Base Sepolia ETH on the throwaway dev deployer address
(`.deployer.key.json`, testnet-only key, never used for real funds) — claim it
from a public faucet, e.g. https://faucet.quicknode.com/base-sepolia
(no account, no mainnet balance; a bot check applies). The web app is static:
open `index.html` or serve the repo root; GitHub Pages serves it live.

## Stack

Solidity + OpenZeppelin (contracts) · ethers v6 (deploy script + vendored UMD
in the page) · plain HTML/CSS/JS, zero framework (web app) · Base Sepolia
public RPC for demo data, Base mainnet public RPC for reference data.

## Author

Mohammad Modares ([@0xmadirax](https://x.com/0xmadirax)) — solo entry.
License: MIT.
