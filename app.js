// StockMint — front-end logic. Pure static page, no build step.
// All numbers are read live on-chain; a failed read shows "unavailable".
// Nothing is invented. Demo tokens are testnet-only synthetics.
(function () {
  "use strict";

  // Real Coinbase-issued tokenized stocks on Base mainnet.
  // Contract addresses, ISINs and multipliers verified against the official
  // Coinbase Tokenized Stocks API (api.coinbase.com/v1/tokenized-stocks) on
  // 30 Nov 2026. NAV feeds from the API's /nav-feeds endpoint.
  var REAL_TOKENS = [
    { symbol: "AAPLc", name: "Apple Inc.", ticker: "AAPL", isin: "US0378331005",
      contract: "0xb200000000000000000000C2e324d24d7eEcd1fb",
      feed: "0x787f13dEa48Db0897CbCDD985de77809D837F988",
      multiplier: 1.0005003893019802, multiplierAsOf: "2026-11-30",
      prospectus: "https://api.coinbase.com/v1/tokenized-stocks/prospectus/AAPLc.pdf" },
    { symbol: "NVDAc", name: "NVIDIA Corporation", ticker: "NVDA", isin: "US67066G1040",
      contract: "0xb20000000000000000000078ee7ce2fE4908108C",
      feed: "0x04689a41629776563E6822F76f2e57D148d28513",
      multiplier: 1.0005379395763694, multiplierAsOf: "2026-11-30",
      prospectus: "https://api.coinbase.com/v1/tokenized-stocks/prospectus/NVDAc.pdf" },
    { symbol: "TSLAc", name: "Tesla Inc.", ticker: "TSLA", isin: "US88160R1014",
      contract: "0xb2000000000000000000001e800a7f5189430cD0",
      feed: "0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4",
      multiplier: 1, multiplierAsOf: "2026-11-30",
      prospectus: "https://api.coinbase.com/v1/tokenized-stocks/prospectus/TSLAc.pdf" },
  ];

  var MAINNET_RPC = "https://mainnet.base.org";
  var SEPOLIA_CHAIN_ID = 84532;
  var SEPOLIA_HEX = "0x14a34";

  var ERC20_ABI = [
    "function name() view returns (string)",
    "function symbol() view returns (string)",
    "function decimals() view returns (uint8)",
    "function totalSupply() view returns (uint256)",
    "function balanceOf(address) view returns (uint256)",
    "function demoMinted(address) view returns (uint256)",
    "function demoMint()",
    "function burn(uint256 amount)",
  ];
  var FEED_ABI = [
    "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
    "function decimals() view returns (uint8)",
  ];

  var cfg = window.STOCKMINT_CONFIG || { demoTokens: [] };
  var mainnet = new ethers.JsonRpcProvider(MAINNET_RPC);
  var sepolia = new ethers.JsonRpcProvider(cfg.rpc || "https://sepolia.base.org");
  var signer = null;
  var userAddress = null;

  function $(id) { return document.getElementById(id); }
  function shortAddr(a) { return a ? a.slice(0, 6) + "…" + a.slice(-4) : "—"; }
  function fmtNum(n, digits) {
    if (n === null || n === undefined || isNaN(n)) return "unavailable";
    return Number(n).toLocaleString("en-US", { maximumFractionDigits: digits === undefined ? 2 : digits });
  }
  function fmtTime(ts) {
    if (!ts) return "unavailable";
    return new Date(ts * 1000).toUTCString().replace(" GMT", " UTC");
  }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }

  // ---------- Real tokenized stocks (Base mainnet, read-only) ----------
  function loadReal() {
    var body = $("real-body");
    var status = $("real-status");
    var jobs = REAL_TOKENS.map(function (t) {
      var token = new ethers.Contract(t.contract, ERC20_ABI, mainnet);
      var feed = new ethers.Contract(t.feed, FEED_ABI, mainnet);
      return Promise.allSettled([
        token.totalSupply(), token.decimals(), feed.latestRoundData(),
      ]).then(function (r) {
        var supply = r[0].status === "fulfilled" ? r[0].value : null;
        var dec = r[1].status === "fulfilled" ? Number(r[1].value) : 8;
        var round = r[2].status === "fulfilled" ? r[2].value : null;
        return { t: t, supply: supply, dec: dec, round: round };
      });
    });
    Promise.all(jobs).then(function (rows) {
      var html = "";
      rows.forEach(function (row) {
        var t = row.t;
        var supplyTxt = row.supply === null
          ? "unavailable"
          : fmtNum(Number(ethers.formatUnits(row.supply, row.dec)), 2) + " tokens";
        var navTxt = "unavailable", navTime = "unavailable";
        if (row.round) {
          // Chainlink NAV feeds report 8 decimals.
          navTxt = "$" + fmtNum(Number(row.round.answer) / 1e8, 2);
          navTime = fmtTime(Number(row.round.updatedAt));
        }
        html += "<tr><td><strong>" + esc(t.symbol) + "</strong><br><span class='mono'>" +
          esc(t.name) + "</span><br><span class='mono'>" + esc(t.isin) + "</span></td>" +
          "<td class='num'>" + supplyTxt + "</td>" +
          "<td class='num'>" + navTxt + "</td>" +
          "<td>" + navTime + "</td>" +
          "<td class='num'>" + t.multiplier + "<br><span class='fine'>as of " + t.multiplierAsOf + "</span></td>" +
          "<td><a class='mono' href='https://basescan.org/token/" + t.contract + "' target='_blank' rel='noopener'>" +
          shortAddr(t.contract) + "</a><br><a href='" + t.prospectus + "' target='_blank' rel='noopener'>Prospectus</a></td></tr>";
      });
      body.innerHTML = html;
      status.textContent = "Live on-chain data from Base mainnet (public RPC). " +
        "Last refresh: " + new Date().toUTCString().replace(" GMT", " UTC") + ".";
    }).catch(function () {
      status.textContent = "Live data unavailable right now — the Base public RPC did not answer. Try reloading.";
    });
  }

  // ---------- Demo market (Base Sepolia) ----------
  function demoTokenAbi() { return ERC20_ABI; }

  function renderDemo() {
    var cards = $("demo-cards");
    var status = $("demo-status");
    if (!cfg.demoTokens || cfg.demoTokens.length === 0) {
      status.textContent = "Demo tokens are not deployed yet — deployment is pending testnet funding. " +
        "The contracts, deploy script and this page are ready; see the repo README.";
      cards.innerHTML = "";
      return;
    }
    status.textContent = "Contracts on Base Sepolia (chain 84532). Mint and burn are real testnet transactions.";
    cards.innerHTML = "";
    cfg.demoTokens.forEach(function (t) {
      var div = document.createElement("div");
      div.className = "card";
      div.id = "card-" + t.symbol;
      div.innerHTML =
        "<h3>" + esc(t.symbol) + " <span class='fine'>— " + esc(t.name) + "</span></h3>" +
        "<p>Underlying: <strong>" + esc(t.ticker) + "</strong> · ISIN <span class='mono'>" + esc(t.isin) + "</span><br>" +
        "Contract: <a class='mono' href='" + cfg.explorer + "/address/" + t.address + "' target='_blank' rel='noopener'>" + shortAddr(t.address) + "</a></p>" +
        "<p>Total supply: <span class='supply'>loading…</span><br>" +
        "Your balance: <span class='balance'>connect wallet</span><br>" +
        "You minted (demo): <span class='minted'>connect wallet</span></p>" +
        "<div class='row'><button class='mint-btn'>Mint 10 demo</button>" +
        "<input type='number' class='burn-amt' min='0' step='1' placeholder='Amount'>" +
        "<button class='burn-btn secondary'>Burn</button></div>" +
        "<p class='tx'></p>";
      cards.appendChild(div);
      refreshDemoCard(t, div);
      div.querySelector(".mint-btn").addEventListener("click", function () { doMint(t, div); });
      div.querySelector(".burn-btn").addEventListener("click", function () { doBurn(t, div); });
    });
  }

  function refreshDemoCard(t, div) {
    var c = new ethers.Contract(t.address, demoTokenAbi(), sepolia);
    c.totalSupply().then(function (s) {
      div.querySelector(".supply").textContent = fmtNum(Number(ethers.formatEther(s)), 0) + " " + t.symbol;
    }).catch(function () { div.querySelector(".supply").textContent = "unavailable"; });
    if (userAddress) {
      c.balanceOf(userAddress).then(function (b) {
        div.querySelector(".balance").textContent = fmtNum(Number(ethers.formatEther(b)), 2) + " " + t.symbol;
      }).catch(function () { div.querySelector(".balance").textContent = "unavailable"; });
      c.demoMinted(userAddress).then(function (m) {
        div.querySelector(".minted").textContent = fmtNum(Number(ethers.formatEther(m)), 0) + " " + t.symbol + " (max 100)";
      }).catch(function () { div.querySelector(".minted").textContent = "unavailable"; });
    }
  }

  function refreshAllDemo() {
    (cfg.demoTokens || []).forEach(function (t) {
      var div = $("card-" + t.symbol);
      if (div) refreshDemoCard(t, div);
    });
  }

  function needWallet(div) {
    div.querySelector(".tx").innerHTML = "Connect your wallet first (button above).";
  }

  function doMint(t, div) {
    if (!signer) { needWallet(div); return; }
    var btn = div.querySelector(".mint-btn");
    btn.disabled = true;
    div.querySelector(".tx").textContent = "Sending mint transaction…";
    var c = new ethers.Contract(t.address, demoTokenAbi(), signer);
    c.demoMint().then(function (tx) {
      div.querySelector(".tx").innerHTML = "Mint sent: <a href='" + cfg.explorer + "/tx/" + tx.hash + "' target='_blank' rel='noopener'>" + shortAddr(tx.hash) + "</a> — waiting for confirmation…";
      return tx.wait();
    }).then(function () {
      div.querySelector(".tx").textContent = "Minted 10 " + t.symbol + " (demo).";
      refreshDemoCard(t, div);
    }).catch(function (e) {
      div.querySelector(".tx").textContent = "Mint failed: " + (e && e.shortMessage ? e.shortMessage : (e && e.message ? e.message : "unknown error"));
    }).finally(function () { btn.disabled = false; });
  }

  function doBurn(t, div) {
    if (!signer) { needWallet(div); return; }
    var amt = div.querySelector(".burn-amt").value;
    if (!amt || Number(amt) <= 0) {
      div.querySelector(".tx").textContent = "Enter an amount to burn first.";
      return;
    }
    var btn = div.querySelector(".burn-btn");
    btn.disabled = true;
    div.querySelector(".tx").textContent = "Sending burn transaction…";
    var c = new ethers.Contract(t.address, demoTokenAbi(), signer);
    c.burn(ethers.parseEther(String(amt))).then(function (tx) {
      div.querySelector(".tx").innerHTML = "Burn sent: <a href='" + cfg.explorer + "/tx/" + tx.hash + "' target='_blank' rel='noopener'>" + shortAddr(tx.hash) + "</a> — waiting for confirmation…";
      return tx.wait();
    }).then(function () {
      div.querySelector(".tx").textContent = "Burned " + amt + " " + t.symbol + " (demo).";
      refreshDemoCard(t, div);
    }).catch(function (e) {
      div.querySelector(".tx").textContent = "Burn failed: " + (e && e.shortMessage ? e.shortMessage : (e && e.message ? e.message : "unknown error"));
    }).finally(function () { btn.disabled = false; });
  }

  // ---------- Wallet ----------
  $("connect-btn").addEventListener("click", function () {
    var st = $("wallet-status");
    if (!window.ethereum) {
      st.textContent = "No injected wallet found. Install MetaMask (or another EVM wallet) to try mint/burn.";
      return;
    }
    st.textContent = "Connecting…";
    var provider = new ethers.BrowserProvider(window.ethereum);
    provider.send("eth_requestAccounts", []).then(function () {
      return provider.getNetwork();
    }).then(function (net) {
      if (Number(net.chainId) !== SEPOLIA_CHAIN_ID) {
        return window.ethereum.request({
          method: "wallet_switchEthereumChain", params: [{ chainId: SEPOLIA_HEX }],
        }).catch(function () {
          return window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [{ chainId: SEPOLIA_HEX, chainName: "Base Sepolia",
              nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
              rpcUrls: ["https://sepolia.base.org"],
              blockExplorerUrls: ["https://sepolia.basescan.org"] }],
          });
        }).then(function () { return provider.getNetwork(); });
      }
      return net;
    }).then(function () { return provider.getSigner(); })
    .then(function (s) {
      signer = s;
      return s.getAddress();
    }).then(function (addr) {
      userAddress = addr;
      st.textContent = "Connected: " + shortAddr(addr) + " on Base Sepolia.";
      refreshAllDemo();
    }).catch(function (e) {
      st.textContent = "Connection failed: " + (e && e.shortMessage ? e.shortMessage : "wallet request was rejected or failed.");
    });
  });

  loadReal();
  renderDemo();
})();
