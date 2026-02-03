// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

interface ICommodityOracle {
    function basketPrice() external view returns (uint256 price, uint8 decimals);
}

contract POIPOI is ERC20, Ownable {
    ICommodityOracle public oracle;

    mapping(address => uint256) public userCollateral; // RBTC (Wei)
    mapping(address => uint256) public userDebt;       // POIPOI (Wei)

    uint256 public constant MIN_COLLATERAL_RATIO = 150; // 150%

    event OracleUpdated(address indexed oracle);
    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event Minted(address indexed user, uint256 amount);
    event Burned(address indexed user, uint256 amount);

    constructor(string memory name_, string memory symbol_, address owner_) ERC20(name_, symbol_) Ownable(owner_) {}

    function setOracle(address _oracle) external onlyOwner {
        oracle = ICommodityOracle(_oracle);
        emit OracleUpdated(_oracle);
    }

    // --- Vault Core Logic ---

    function deposit() external payable {
        userCollateral[msg.sender] += msg.value;
        emit Deposited(msg.sender, msg.value);
    }

    function withdraw(uint256 amount) external {
        require(userCollateral[msg.sender] >= amount, "Insufficient collateral");
        userCollateral[msg.sender] -= amount;
        require(_isHealthy(msg.sender), "Unhealthy position");
        (bool sent, ) = msg.sender.call{value: amount}("");
        require(sent, "Failed to send RBTC");
        emit Withdrawn(msg.sender, amount);
    }

    // Public Mint (Borrow against collateral)
    function mint(uint256 amount) external {
        userDebt[msg.sender] += amount;
        require(_isHealthy(msg.sender), "Insufficient collateral for mint");
        _mint(msg.sender, amount);
        emit Minted(msg.sender, amount);
    }

    // Public Burn (Repay debt)
    function burn(uint256 amount) external {
        require(userDebt[msg.sender] >= amount, "No debt to repay");
        userDebt[msg.sender] -= amount;
        _burn(msg.sender, amount);
        emit Burned(msg.sender, amount);
    }

    function _isHealthy(address user) internal view returns (bool) {
        if (userDebt[user] == 0) return true;
        (uint256 price, uint8 decimals) = basketInfo();
        if (price == 0) return false; // Oracle error

        // Debt Value in RBTC = Debt * Price
        // Price is "RBTC per 1e18 POI" ? Or "Price of 1 POI"
        // Let's assume Price is scaled by `decimals`.
        // If decimals is 18, price is Wei per 1 POI.
        
        // debtValue = (userDebt[user] * price) / 10**decimals;
        // Logic: 
        // Collateral * 100 >= DebtValue * 150
        
        uint256 debtVal = (userDebt[user] * price) / (10 ** decimals);
        return (userCollateral[user] * 100) >= (debtVal * MIN_COLLATERAL_RATIO);
    }

    // --- Owner Overrides (Optional, keep for admin) ---

    function ownerMint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    function ownerBurn(address from, uint256 amount) external onlyOwner {
        _burn(from, amount);
    }

    function basketInfo() public view returns (uint256 price, uint8 decimals) {
        if (address(oracle) == address(0)) {
            return (0, 8);
        }
        return oracle.basketPrice();
    }
}