const hre = require("hardhat");
const fs = require("fs");

async function main() {
  const network = hre.network.name;
  const deploymentFile = `deployments/${network}.json`;

  if (!fs.existsSync(deploymentFile)) {
    throw new Error(`Deployment file not found: ${deploymentFile}`);
  }

  const addresses = JSON.parse(fs.readFileSync(deploymentFile, "utf8"));

  console.log("Verifying contracts on", network, "...\n");

  try {
    // Verify RBAC
    if (addresses.rbac) {
      console.log("Verifying RBAC...");
      await hre.run("verify:verify", {
        address: addresses.rbac,
        constructorArguments: [],
      });
      console.log("✓ RBAC verified\n");
    }

    // Verify Token
    if (addresses.token) {
      console.log("Verifying AdvancedERC20...");
      // Note: Constructor args need to be provided
      // This is a template - adjust based on actual deployment
      console.log("⚠ Token verification requires constructor arguments");
      console.log("   Run manually with: npx hardhat verify --network", network, addresses.token, '"Advanced Token" "ADV"', addresses.rbac, "100000000000000000000000000");
    }

    // Verify Airdrop
    if (addresses.airdrop) {
      console.log("Verifying MerkleAirdrop...");
      await hre.run("verify:verify", {
        address: addresses.airdrop,
        constructorArguments: [addresses.token, addresses.deployer],
      });
      console.log("✓ MerkleAirdrop verified\n");
    }

    // Verify Vault implementation (if upgraded)
    if (addresses.vaultV2Implementation) {
      console.log("Verifying VaultV2 implementation...");
      await hre.run("verify:verify", {
        address: addresses.vaultV2Implementation,
        constructorArguments: [],
      });
      console.log("✓ VaultV2 verified\n");
    }

    console.log("=== Verification Complete ===");
  } catch (error) {
    console.error("Verification error:", error.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

