const hre = require("hardhat");
const { upgrades } = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", (await hre.ethers.provider.getBalance(deployer.address)).toString());

  // 1. Deploy RBAC
  console.log("\n1. Deploying RBAC...");
  const RBAC = await hre.ethers.getContractFactory("RBAC");
  const rbac = await RBAC.deploy();
  await rbac.waitForDeployment();
  const rbacAddress = await rbac.getAddress();
  console.log("RBAC deployed to:", rbacAddress);

  // 2. Deploy AdvancedERC20
  console.log("\n2. Deploying AdvancedERC20...");
  const Token = await hre.ethers.getContractFactory("AdvancedERC20");
  const initialSupply = hre.ethers.parseEther("100000000"); // 100M tokens
  const token = await Token.deploy(
    "Advanced Token",
    "ADV",
    rbacAddress,
    initialSupply
  );
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log("AdvancedERC20 deployed to:", tokenAddress);

  // 3. Deploy Vault (UUPS)
  console.log("\n3. Deploying Vault (UUPS)...");
  const Vault = await hre.ethers.getContractFactory("Vault");
  const vault = await upgrades.deployProxy(
    Vault,
    [tokenAddress, rbacAddress, deployer.address],
    { initializer: "initialize" }
  );
  await vault.waitForDeployment();
  const vaultAddress = await vault.getAddress();
  console.log("Vault (proxy) deployed to:", vaultAddress);
  console.log("Vault (implementation) at:", await upgrades.erc1967.getImplementationAddress(vaultAddress));

  // 4. Deploy MerkleAirdrop
  console.log("\n4. Deploying MerkleAirdrop...");
  const Airdrop = await hre.ethers.getContractFactory("MerkleAirdrop");
  const airdrop = await Airdrop.deploy(tokenAddress, deployer.address);
  await airdrop.waitForDeployment();
  const airdropAddress = await airdrop.getAddress();
  console.log("MerkleAirdrop deployed to:", airdropAddress);

  // 5. Deploy ProxyAdmin (optional, for transparent proxy management)
  console.log("\n5. Deploying ProxyAdmin...");
  const ProxyAdmin = await hre.ethers.getContractFactory("ProxyAdmin");
  const proxyAdmin = await ProxyAdmin.deploy(deployer.address);
  await proxyAdmin.waitForDeployment();
  const proxyAdminAddress = await proxyAdmin.getAddress();
  console.log("ProxyAdmin deployed to:", proxyAdminAddress);

  // Print summary
  console.log("\n=== Deployment Summary ===");
  console.log("Network:", hre.network.name);
  console.log("Deployer:", deployer.address);
  console.log("\nContract Addresses:");
  console.log("  RBAC:", rbacAddress);
  console.log("  AdvancedERC20:", tokenAddress);
  console.log("  Vault (Proxy):", vaultAddress);
  console.log("  MerkleAirdrop:", airdropAddress);
  console.log("  ProxyAdmin:", proxyAdminAddress);

  // Save addresses to file (optional)
  const fs = require("fs");
  const addresses = {
    network: hre.network.name,
    deployer: deployer.address,
    rbac: rbacAddress,
    token: tokenAddress,
    vault: vaultAddress,
    airdrop: airdropAddress,
    proxyAdmin: proxyAdminAddress,
  };
  fs.writeFileSync(
    `deployments/${hre.network.name}.json`,
    JSON.stringify(addresses, null, 2)
  );
  console.log("\nAddresses saved to deployments/" + hre.network.name + ".json");

  // Verification instructions
  if (hre.network.name !== "hardhat" && hre.network.name !== "localhost") {
    console.log("\n=== Verification Instructions ===");
    console.log("Run the following to verify contracts:");
    console.log(`  npx hardhat verify --network ${hre.network.name} ${rbacAddress}`);
    console.log(`  npx hardhat verify --network ${hre.network.name} ${tokenAddress} "Advanced Token" "ADV" ${rbacAddress} ${initialSupply}`);
    console.log(`  npx hardhat verify --network ${hre.network.name} ${airdropAddress} ${tokenAddress} ${deployer.address}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

