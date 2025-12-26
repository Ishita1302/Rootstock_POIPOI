import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const Oracle = await ethers.getContractFactory("CommodityOracle");
  const oracle = await Oracle.deploy(deployer.address);
  await oracle.waitForDeployment();
  console.log("Oracle:", await oracle.getAddress());

  const GOLD = ethers.id("GOLD");
  const AGRI = ethers.id("AGRI");
  await (await oracle.setFeed(GOLD, 2000n * 10n ** 8n, 8, 6000)).wait();
  await (await oracle.setFeed(AGRI, 500n * 10n ** 8n, 8, 4000)).wait();

  const Token = await ethers.getContractFactory("POIPOI");
  const token = await Token.deploy("POIPOI", "POI", deployer.address);
  await token.waitForDeployment();
  console.log("Token:", await token.getAddress());

  await (await token.setOracle(await oracle.getAddress())).wait();
  await (await token.mint(deployer.address, 1_000_000n * 10n ** 18n)).wait();

  const [price, decimals] = await token.basketInfo();
  console.log("Basket price:", price.toString(), "decimals:", decimals);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});