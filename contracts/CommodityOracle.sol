// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract CommodityOracle is Ownable {
    struct Feed {
        uint256 price;
        uint8 decimals;
        uint256 weightBps;
        bool exists;
    }

    mapping(bytes32 => Feed) public feeds;
    bytes32[] public assetIds;

    event FeedUpdated(bytes32 indexed assetId, uint256 price, uint8 decimals, uint256 weightBps);

    constructor(address owner_) Ownable(owner_) {}

    function setFeed(bytes32 assetId, uint256 price, uint8 decimals, uint256 weightBps) external onlyOwner {
        require(decimals <= 18, "decimals too high");
        require(weightBps <= 10000, "weight too high");
        if (!feeds[assetId].exists) {
            assetIds.push(assetId);
        }
        feeds[assetId] = Feed(price, decimals, weightBps, true);
        emit FeedUpdated(assetId, price, decimals, weightBps);
    }

    function basketPrice() external view returns (uint256 price, uint8 decimals) {
        uint256 totalWeight;
        uint256 sum;
        for (uint256 i = 0; i < assetIds.length; i++) {
            Feed memory f = feeds[assetIds[i]];
            if (!f.exists || f.weightBps == 0) continue;
            totalWeight += f.weightBps;
            uint256 normalized = f.decimals < 18 ? f.price * (10 ** (18 - f.decimals)) : f.price;
            sum += (normalized * f.weightBps) / 10000;
        }
        if (totalWeight == 0) {
            return (0, 18);
        }
        return (sum, 18);
    }

    function assets() external view returns (bytes32[] memory) {
        return assetIds;
    }
}