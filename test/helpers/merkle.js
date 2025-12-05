const { ethers } = require("ethers");
const { MerkleTree } = require("merkletreejs");

/**
 * Generate Merkle tree from address-amount pairs
 * @param {Array<{address: string, amount: string}>} claims - Array of claim objects
 * @returns {Object} - Merkle tree with root and proofs
 */
function generateMerkleTree(claims) {
  // Create leaves: keccak256(abi.encodePacked(address, amount))
  const leaves = claims.map((claim) => {
    // Convert address and amount to proper format
    const address = ethers.getAddress(claim.address);
    const amount = BigInt(claim.amount);
    
    // Create leaf: keccak256(abi.encodePacked(address, amount))
    // Note: abi.encodePacked(address, uint256) in Solidity
    const leaf = ethers.solidityPackedKeccak256(
      ["address", "uint256"],
      [address, amount]
    );
    return { leaf, address, amount: claim.amount };
  });

  // Build Merkle tree
  const tree = new MerkleTree(
    leaves.map((l) => l.leaf),
    ethers.keccak256,
    { sortPairs: true }
  );

  const root = tree.getHexRoot();

  // Generate proofs for each claim
  const proofs = {};
  leaves.forEach((leafData, index) => {
    const leaf = leafData.leaf;
    const proof = tree.getHexProof(leaf);
    
    proofs[ethers.getAddress(leafData.address).toLowerCase()] = {
      amount: leafData.amount.toString(),
      proof: proof,
    };
  });

  return {
    root,
    proofs,
    tree,
  };
}

/**
 * Get proof for a specific address
 * @param {Object} merkleTree - Merkle tree object from generateMerkleTree
 * @param {string} address - Address to get proof for
 * @returns {Object} - Proof object with amount and proof array
 */
function getProof(merkleTree, address) {
  return merkleTree.proofs[address.toLowerCase()] || null;
}

module.exports = {
  generateMerkleTree,
  getProof,
};

