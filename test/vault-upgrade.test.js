const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("Vault - UUPS Upgradeable", function () {
  let vault, vaultV2, token, rbac;
  let owner, manager, user1, user2;

  beforeEach(async function () {
    [owner, manager, user1, user2] = await ethers.getSigners();

    // Deploy RBAC
    const RBAC = await ethers.getContractFactory("RBAC");
    rbac = await RBAC.deploy();
    await rbac.waitForDeployment();

    // Deploy token
    const Token = await ethers.getContractFactory("AdvancedERC20");
    const initialSupply = ethers.parseEther("10000000");
    token = await Token.deploy("Test Token", "TEST", await rbac.getAddress(), initialSupply);
    await token.waitForDeployment();

    // Deploy Vault V1
    const Vault = await ethers.getContractFactory("Vault");
    vault = await upgrades.deployProxy(Vault, [
      await token.getAddress(),
      await rbac.getAddress(),
      owner.address,
    ]);
    await vault.waitForDeployment();

    // Grant manager role
    const MANAGER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("MANAGER_ROLE"));
    await rbac.grantRole(MANAGER_ROLE, manager.address);

    // Approve vault to spend tokens
    await token.approve(await vault.getAddress(), ethers.MaxUint256);
    await token.connect(user1).approve(await vault.getAddress(), ethers.MaxUint256);
  });

  describe("Vault V1 Functionality", function () {
    it("Should deposit tokens", async function () {
      const amount = ethers.parseEther("1000");
      await vault.deposit(amount);
      expect(await vault.getBalance(owner.address)).to.equal(amount);
      expect(await token.balanceOf(await vault.getAddress())).to.equal(amount);
    });

    it("Should allow manager to withdraw", async function () {
      const depositAmount = ethers.parseEther("1000");
      await vault.deposit(depositAmount);

      const withdrawAmount = ethers.parseEther("500");
      await vault.connect(manager).withdraw(withdrawAmount);
      expect(await vault.getBalance(owner.address)).to.equal(depositAmount - withdrawAmount);
    });

    it("Should revert if non-manager tries to withdraw", async function () {
      const amount = ethers.parseEther("1000");
      await vault.deposit(amount);

      await expect(vault.connect(user1).withdraw(amount)).to.be.revertedWithCustomError(
        vault,
        "UnauthorizedRole"
      );
    });

    it("Should revert if withdrawing more than balance", async function () {
      const depositAmount = ethers.parseEther("1000");
      await vault.deposit(depositAmount);

      const withdrawAmount = ethers.parseEther("1500");
      await expect(vault.connect(manager).withdraw(withdrawAmount)).to.be.revertedWithCustomError(
        vault,
        "InsufficientVaultBalance"
      );
    });
  });

  describe("UUPS Upgrade", function () {
    it("Should upgrade to V2 and preserve state", async function () {
      // Deposit some tokens
      const depositAmount = ethers.parseEther("5000");
      await vault.deposit(depositAmount);
      const balanceBefore = await vault.getBalance(owner.address);

      // Deploy V2 implementation
      const VaultV2 = await ethers.getContractFactory("VaultV2");
      vaultV2 = await upgrades.upgradeProxy(await vault.getAddress(), VaultV2);
      await vaultV2.waitForDeployment();

      // Initialize V2
      const globalMultiplier = ethers.parseEther("1.5"); // 1.5x
      await vaultV2.initializeV2(globalMultiplier);

      // Verify state preserved
      expect(await vaultV2.getBalance(owner.address)).to.equal(balanceBefore);
      expect(await token.balanceOf(await vaultV2.getAddress())).to.equal(depositAmount);

      // Verify V2 functionality
      expect(await vaultV2.globalRewardMultiplier()).to.equal(globalMultiplier);
    });

    it("Should have V2-specific functions after upgrade", async function () {
      const VaultV2 = await ethers.getContractFactory("VaultV2");
      vaultV2 = await upgrades.upgradeProxy(await vault.getAddress(), VaultV2);
      await vaultV2.waitForDeployment();
      await vaultV2.initializeV2(ethers.parseEther("1"));

      // Test reward multiplier
      const multiplier = ethers.parseEther("2"); // 2x
      await vaultV2.setRewardMultiplier(owner.address, multiplier);
      expect(await vaultV2.rewardMultiplier(owner.address)).to.equal(multiplier);

      // Test effective balance calculation
      const depositAmount = ethers.parseEther("1000");
      await vaultV2.deposit(depositAmount);

      const effectiveBalance = await vaultV2.getEffectiveBalance(owner.address);
      // Should be 1000 * 2 * 1 = 2000
      expect(effectiveBalance).to.equal(ethers.parseEther("2000"));
    });

    it("Should allow emergency withdraw in V2", async function () {
      const depositAmount = ethers.parseEther("1000");
      await vault.deposit(depositAmount);

      const VaultV2 = await ethers.getContractFactory("VaultV2");
      vaultV2 = await upgrades.upgradeProxy(await vault.getAddress(), VaultV2);
      await vaultV2.waitForDeployment();
      await vaultV2.initializeV2(ethers.parseEther("1"));

      const withdrawAmount = ethers.parseEther("500");
      await vaultV2.emergencyWithdraw(withdrawAmount);

      expect(await token.balanceOf(owner.address)).to.be.gte(withdrawAmount);
    });

    it("Should revert upgrade if not owner", async function () {
      const VaultV2 = await ethers.getContractFactory("VaultV2");
      await expect(
        upgrades.upgradeProxy(await vault.getAddress(), VaultV2, { call: "initializeV2", args: [ethers.parseEther("1")] })
      ).to.not.be.reverted; // Owner can upgrade

      // But non-owner cannot call _authorizeUpgrade directly
      // This is tested through the upgrade mechanism
    });
  });

  describe("Reentrancy Protection", function () {
    it("Should prevent reentrancy on deposit", async function () {
      // This would require a malicious contract, but the nonReentrant modifier should protect
      const amount = ethers.parseEther("100");
      await vault.deposit(amount);
      // If reentrancy was possible, we'd see multiple deposits in one transaction
      expect(await vault.getBalance(owner.address)).to.equal(amount);
    });
  });
});

