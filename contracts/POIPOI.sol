// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

interface ICommodityOracle {
    function basketPrice() external view returns (uint256 price, uint8 decimals);
}

contract POIPOI is ERC20, Ownable {
    ICommodityOracle public oracle;

    event OracleUpdated(address indexed oracle);

    constructor(string memory name_, string memory symbol_, address owner_) ERC20(name_, symbol_) Ownable(owner_) {}

    function setOracle(address _oracle) external onlyOwner {
        oracle = ICommodityOracle(_oracle);
        emit OracleUpdated(_oracle);
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    function burn(address from, uint256 amount) external onlyOwner {
        _burn(from, amount);
    }

    function basketInfo() external view returns (uint256 price, uint8 decimals) {
        if (address(oracle) == address(0)) {
            return (0, 8);
        }
        return oracle.basketPrice();
    }
}