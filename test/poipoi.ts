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

    await (await token.mint(user.address, 1000n * 10n ** 18n)).wait();

    const bal = await token.balanceOf(user.address);
    expect(bal).to.equal(1000n * 10n ** 18n);

    const [price, decimals] = await token.basketInfo();
    expect(decimals).to.equal(18);
    expect(price).to.be.gt(0n);
  });
});