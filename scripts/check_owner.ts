
import { ethers } from "hardhat";

const ADDR = '0x981083Dd49cF83e5Cb83228F22305d9b53f04Eda';

async function main() {
  console.log(`Checking owner at ${ADDR}...`);
  const contract = await ethers.getContractAt("POIPOI", ADDR);
  try {
      const owner = await contract.owner();
      console.log(`Contract Owner: ${owner}`);
  } catch (e) {
      console.log("Could not read owner:", e);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
