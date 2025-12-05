const hre = require("hardhat");
const { ethers } = require("ethers");
const { MerkleTree } = require("merkletreejs");
const fs = require("fs");
const { generateMerkleTree, getProof } = require("../test/helpers/merkle");

/**
 * Generate Merkle tree from a JSON file of claims
 * Usage: node scripts/generate-merkle-tree.js <claims-file.json>
 *
 * Claims file format:
 * [
 *   { "address": "0x...", "amount": "1000000000000000000" },
 *   ...
 * ]
 */
async function main() {
  const claimsFile = process.argv[2] || "claims.json";
  const outputFile = process.argv[3] || "merkle-tree.json";

  console.log("Reading claims from:", claimsFile);

  if (!fs.existsSync(claimsFile)) {
    console.error(`Error: Claims file not found: ${claimsFile}`);
    console.log("\nExample claims.json format:");
    console.log(JSON.stringify([
      { address: "0x1234567890123456789012345678901234567890", amount: "1000000000000000000" },
      { address: "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd", amount: "2000000000000000000" },
    ], null, 2));
    process.exit(1);
  }

  const claims = JSON.parse(fs.readFileSync(claimsFile, "utf8"));

  if (!Array.isArray(claims) || claims.length === 0) {
    console.error("Error: Claims must be a non-empty array");
    process.exit(1);
  }

  console.log(`Processing ${claims.length} claims...`);

  // Validate and format claims
  const formattedClaims = claims.map((claim, index) => {
    if (!claim.address || !claim.amount) {
      throw new Error(`Invalid claim at index ${index}: missing address or amount`);
    }
    return {
      address: claim.address,
      amount: hre.ethers.parseEther(claim.amount.toString()).toString(),
    };
  });

  // Generate merkle tree
  console.log("Generating Merkle tree...");
  const merkleTree = generateMerkleTree(formattedClaims);

  // Prepare output
  const output = {
    merkleRoot: merkleTree.root,
    totalClaims: claims.length,
    claims: formattedClaims.map((claim) => {
      const proof = getProof(merkleTree, claim.address);
      return {
        address: claim.address,
        amount: claim.amount,
        proof: proof.proof,
      };
    }),
  };

  // Save to file
  fs.writeFileSync(outputFile, JSON.stringify(output, null, 2));
  console.log(`\nMerkle tree generated and saved to: ${outputFile}`);
  console.log("\nMerkle Root:", merkleTree.root);
  console.log("Total Claims:", claims.length);

  // Print sample claim
  if (output.claims.length > 0) {
    console.log("\nSample claim (first entry):");
    console.log(JSON.stringify(output.claims[0], null, 2));
  }

  console.log("\nTo use in your contract:");
  console.log(`  await airdrop.setMerkleRoot("${merkleTree.root}");`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

