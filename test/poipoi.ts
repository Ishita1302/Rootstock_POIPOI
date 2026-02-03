import { expect } from "chai";
import { ethers } from "hardhat";

describe("POIPOI", function () {
  it("deploys and mints", async function () {
    const [deployer, user] = await ethers.getSigners();

    const Oracle = await ethers.getContractFactory("CommodityOracle");
    const oracle = await Oracle.deploy(deployer.address);
    await oracle.waitForDeployment();

    const GOLD = ethers.id("GOLD");
    const AGRI = ethers.id("AGRI");
    await (await oracle.setFeed(GOLD, 2000n * 10n ** 8n, 8, 6000)).wait();
    await (await oracle.setFeed(AGRI, 500n * 10n ** 8n, 8, 4000)).wait();

    const Token = await ethers.getContractFactory("POIPOI");
    const token = await Token.deploy("POIPOI", "POI", deployer.address);
    await token.waitForDeployment();

    await (await token.setOracle(await oracle.getAddress())).wait();

    await (await token.ownerMint(user.address, 1000n * 10n ** 18n)).wait();

    const bal = await token.balanceOf(user.address);
    expect(bal).to.equal(1000n * 10n ** 18n);

    const [price, decimals] = await token.basketInfo();
    expect(decimals).to.equal(18);
    expect(price).to.be.gt(0n);

    // --- Vault Tests ---
    // Price is roughly (2000*0.6 + 500*0.4) = 1400 (if generic units)
    // If we treat 1400 as "Wei per POI", it's very small.
    // Let's assume price is 1400.
    // User deposits 10000 Wei.
    // Collateral = 10000.
    // Max Debt: 10000 * 100 / 150 = 6666 value.
    // Tokens = 6666 / 1400 = ~4.7.

    // Let's deposit enough to borrow 1 POI (1e18 units).
    // Cost = price * 1 = 1400.
    // Required Collateral = 1400 * 1.5 = 2100.
    
    // Deposit 3000 Wei.
    await token.connect(user).deposit({ value: 3000n });
    expect(await token.userCollateral(user.address)).to.equal(3000n);

    // Borrow 1 POI (1e18? No, price is scaled. If price is 1400 Wei per 1 POI).
    // Wait, the oracle mock sets price 2000 * 10^8.
    // Normalized: 2000 * 10^18.
    // Weighted Sum: (2000*0.6 + 500*0.4) * 10^18 = 1400 * 10^18.
    // So Price = 1400 * 10^18 Wei per 1 POI (1e18 units).
    // So 1 POI costs 1400 ETH. (Expensive!)
    
    // Let's deposit 2000 ETH (2000 * 10^18 Wei).
    const depositAmount = ethers.parseEther("2500");
    await token.connect(user).deposit({ value: depositAmount });

    // Try to mint 1 POI.
    await token.connect(user).mint(ethers.parseEther("1"));
    expect(await token.balanceOf(user.address)).to.equal(ethers.parseEther("1001")); // 1000 initial + 1 minted

    // Try to withdraw collateral (should fail if unhealthy)
    // Debt = 1 POI. Value = 1400 ETH. Required Collat = 2100 ETH.
    // We have 2500 ETH.
    // Can withdraw 400 ETH.
    await expect(token.connect(user).withdraw(ethers.parseEther("500"))).to.be.revertedWith("Unhealthy position");
    
    // Repay debt
    await token.connect(user).burn(ethers.parseEther("1"));
    // Now debt is 0.
    // Withdraw all
    await token.connect(user).withdraw(depositAmount);
    await token.connect(user).withdraw(3000n);
    expect(await token.userCollateral(user.address)).to.equal(0n);
  });
});