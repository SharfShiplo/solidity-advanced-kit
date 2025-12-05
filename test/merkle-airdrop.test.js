const { expect } = require("chai");
const { ethers } = require("hardhat");
const { generateMerkleTree, getProof } = require("./helpers/merkle");

describe("MerkleAirdrop", function () {
  let airdrop, token;
  let owner, user1, user2, user3, user4;
  let merkleTree;

  beforeEach(async function () {
    [owner, user1, user2, user3, user4] = await ethers.getSigners();

    // Deploy RBAC first (token needs it)
    const RBAC = await ethers.getContractFactory("RBAC");
    const rbac = await RBAC.deploy();
    await rbac.waitForDeployment();

    // Deploy token
    const Token = await ethers.getContractFactory("AdvancedERC20");
    const initialSupply = ethers.parseEther("10000000");
    token = await Token.deploy("Airdrop Token", "AIR", await rbac.getAddress(), initialSupply);
    await token.waitForDeployment();

    // Deploy airdrop
    const Airdrop = await ethers.getContractFactory("MerkleAirdrop");
    airdrop = await Airdrop.deploy(await token.getAddress(), owner.address);
    await airdrop.waitForDeployment();

    // Generate merkle tree
    const claims = [
      { address: user1.address, amount: ethers.parseEther("1000") },
      { address: user2.address, amount: ethers.parseEther("2000") },
      { address: user3.address, amount: ethers.parseEther("3000") },
      { address: user4.address, amount: ethers.parseEther("4000") },
    ];

    merkleTree = generateMerkleTree(claims);

    // Set merkle root
    await airdrop.setMerkleRoot(merkleTree.root);

    // Set claim period
    const now = Math.floor(Date.now() / 1000);
    await airdrop.setClaimPeriod(now - 3600, now + 86400); // Started 1 hour ago, ends in 24 hours

    // Transfer tokens to airdrop contract
    await token.transfer(await airdrop.getAddress(), ethers.parseEther("10000"));
  });

  describe("Claiming", function () {
    it("Should allow valid claim", async function () {
      const proof = getProof(merkleTree, user1.address);
      const amount = BigInt(proof.amount);

      await airdrop.connect(user1).claim(amount, proof.proof);
      expect(await token.balanceOf(user1.address)).to.equal(amount);
      expect(await airdrop.hasClaimed(user1.address)).to.be.true;
    });

    it("Should prevent double claiming", async function () {
      const proof = getProof(merkleTree, user1.address);
      const amount = BigInt(proof.amount);

      await airdrop.connect(user1).claim(amount, proof.proof);
      await expect(
        airdrop.connect(user1).claim(amount, proof.proof)
      ).to.be.revertedWithCustomError(airdrop, "AlreadyClaimed");
    });

    it("Should revert with invalid proof", async function () {
      const proof = getProof(merkleTree, user1.address);
      const wrongAmount = ethers.parseEther("9999");

      await expect(
        airdrop.connect(user1).claim(BigInt(wrongAmount), proof.proof)
      ).to.be.revertedWithCustomError(airdrop, "InvalidProof");
    });

    it("Should revert if claim period hasn't started", async function () {
      const now = Math.floor(Date.now() / 1000);
      await airdrop.setClaimPeriod(now + 3600, now + 86400); // Starts in 1 hour

      const proof = getProof(merkleTree, user1.address);
      await expect(
        airdrop.connect(user1).claim(BigInt(proof.amount), proof.proof)
      ).to.be.revertedWithCustomError(airdrop, "ClaimPeriodNotStarted");
    });

    it("Should revert if claim period has ended", async function () {
      const now = Math.floor(Date.now() / 1000);
      await airdrop.setClaimPeriod(now - 86400, now - 3600); // Ended 1 hour ago

      const proof = getProof(merkleTree, user1.address);
      await expect(
        airdrop.connect(user1).claim(BigInt(proof.amount), proof.proof)
      ).to.be.revertedWithCustomError(airdrop, "ClaimPeriodEnded");
    });
  });

  describe("Multiple Claims", function () {
    it("Should allow multiple users to claim", async function () {
      const users = [user1, user2, user3, user4];

      for (const user of users) {
        const proof = getProof(merkleTree, user.address);
        await airdrop.connect(user).claim(BigInt(proof.amount), proof.proof);
        expect(await airdrop.hasClaimed(user.address)).to.be.true;
      }

      const totalClaimed = await airdrop.totalClaimed();
      expect(totalClaimed).to.equal(ethers.parseEther("10000"));
    });
  });

  describe("Bitmap Tracking", function () {
    it("Should track claims using bitmap efficiently", async function () {
      const proof = getProof(merkleTree, user1.address);
      const amount = BigInt(proof.amount);
      await airdrop.connect(user1).claim(amount, proof.proof);

      // Verify bitmap tracking
      expect(await airdrop.hasClaimed(user1.address)).to.be.true;
      expect(await airdrop.hasClaimed(user2.address)).to.be.false;
    });
  });

  describe("Admin Functions", function () {
    it("Should allow owner to set merkle root", async function () {
      const newRoot = ethers.keccak256(ethers.toUtf8Bytes("new root"));
      await airdrop.setMerkleRoot(newRoot);
      expect(await airdrop.merkleRoot()).to.equal(newRoot);
    });

    it("Should allow owner to recover tokens", async function () {
      const balanceBefore = await token.balanceOf(owner.address);
      const contractBalance = await token.balanceOf(await airdrop.getAddress());

      await airdrop.recoverTokens(await token.getAddress(), contractBalance);
      expect(await token.balanceOf(owner.address)).to.equal(balanceBefore + contractBalance);
    });

    it("Should revert if non-owner tries to set merkle root", async function () {
      const newRoot = ethers.keccak256(ethers.toUtf8Bytes("new root"));
      await expect(airdrop.connect(user1).setMerkleRoot(newRoot)).to.be.reverted;
    });
  });
});

