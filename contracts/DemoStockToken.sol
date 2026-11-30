// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title DemoStockToken
/// @notice TESTNET-ONLY demo token for the StockMint entry in the
///         Base "Stocks Maxxing Season" builder quest (Programmable Stock
///         Markets track).
/// @dev A synthetic, non-redeemable demo share for one listed stock.
///      It is NOT a real equity, NOT backed by any asset, carries no
///      rights in any company, and has no monetary value. It exists only
///      so the demo market has real on-chain state (supply, balances,
///      transfers) on Base Sepolia.
///      - demoMint(): any address may mint 10 demo tokens per call,
///        up to 100 per address, ever (demo faucet).
///      - burn(): any holder may burn (redeem) their demo tokens.
///      - ownerMint(): deployer top-up for demos / seeding.
contract DemoStockToken is ERC20, Ownable {
    string public underlyingTicker;
    string public isin;

    uint256 public constant DEMO_MINT_AMOUNT = 10 * 10 ** 18;
    uint256 public constant MAX_DEMO_PER_ADDRESS = 100 * 10 ** 18;

    mapping(address => uint256) public demoMinted;

    constructor(
        string memory name_,
        string memory symbol_,
        string memory underlyingTicker_,
        string memory isin_,
        address owner_
    ) ERC20(name_, symbol_) Ownable(owner_) {
        underlyingTicker = underlyingTicker_;
        isin = isin_;
    }

    /// @notice Mint 10 demo tokens to the caller (max 100 per address).
    function demoMint() external {
        require(
            demoMinted[msg.sender] + DEMO_MINT_AMOUNT <= MAX_DEMO_PER_ADDRESS,
            "StockMint: demo cap reached"
        );
        demoMinted[msg.sender] += DEMO_MINT_AMOUNT;
        _mint(msg.sender, DEMO_MINT_AMOUNT);
    }

    /// @notice Burn (redeem) the caller's demo tokens.
    function burn(uint256 amount) external {
        _burn(msg.sender, amount);
    }

    /// @notice Deployer top-up (seeding / demos). Testnet only.
    function ownerMint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
