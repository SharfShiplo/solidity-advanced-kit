const hre = require("hardhat");
const { upgrades } = require("hardhat");
const fs = require("fs");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Upgrading contracts with account:", deployer.address);

  // Load deployment addresses
  const network = hre.network.name;
  const deploymentFile = `deployments/${network}.json`;

  if (!fs.existsSync(deploymentFile)) {
    throw new Error(`Deployment file not found: ${deploymentFile}`);
  }

  const addresses = JSON.parse(fs.readFileSync(deploymentFile, "utf8"));
  const vaultAddress = addresses.vault;

  if (!vaultAddress) {
    throw new Error("Vault address not found in deployment file");
  }

  console.log("Upgrading Vault at:", vaultAddress);

  // Deploy VaultV2
  console.log("\n1. Deploying VaultV2 implementation...");
  const VaultV2 = await hre.ethers.getContractFactory("VaultV2");
  const vaultV2 = await upgrades.upgradeProxy(vaultAddress, VaultV2);
  await vaultV2.waitForDeployment();

  console.log("Vault upgraded to V2 at:", await vaultV2.getAddress());

  // Initialize V2
  console.log("\n2. Initializing VaultV2...");
  const globalMultiplier = hre.ethers.parseEther("1"); // 1x multiplier
  const tx = await vaultV2.initializeV2(globalMultiplier);
  await tx.wait();
  console.log("VaultV2 initialized with global multiplier:", globalMultiplier.toString());

  // Verify upgrade
  console.log("\n3. Verifying upgrade...");
  const implementationAddress = await upgrades.erc1967.getImplementationAddress(await vaultV2.getAddress());
  console.log("New implementation address:", implementationAddress);

  // Test V2 functionality
  console.log("\n4. Testing V2 functionality...");
  const globalMultiplierValue = await vaultV2.globalRewardMultiplier();
  console.log("Global reward multiplier:", globalMultiplierValue.toString());

  // Update deployment file
  addresses.vaultV2Implementation = implementationAddress;
  addresses.upgradedAt = new Date().toISOString();
  fs.writeFileSync(deploymentFile, JSON.stringify(addresses, null, 2));
  console.log("\nDeployment file updated");

  // Verification instructions
  if (network !== "hardhat" && network !== "localhost") {
    console.log("\n=== Verification Instructions ===");
    console.log("To verify the new implementation:");
    console.log(`  npx hardhat verify --network ${network} ${implementationAddress}`);
  }

  console.log("\n=== Upgrade Complete ===");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

