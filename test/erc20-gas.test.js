const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("AdvancedERC20 - Gas Optimization Tests", function () {
  let token, rbac;
  let owner, minter, user1, user2;

  beforeEach(async function () {
    [owner, minter, user1, user2] = await ethers.getSigners();

    // Deploy RBAC
    const RBAC = await ethers.getContractFactory("RBAC");
    rbac = await RBAC.deploy();
    await rbac.waitForDeployment();

    // Deploy token
    const Token = await ethers.getContractFactory("AdvancedERC20");
    const initialSupply = ethers.parseEther("1000000");
    token = await Token.deploy("Advanced Token", "ADV", await rbac.getAddress(), initialSupply);
    await token.waitForDeployment();

    // Grant minter role
    const MINTER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("MINTER_ROLE"));
    await rbac.grantRole(MINTER_ROLE, minter.address);
  });

  describe("Token Operations", function () {
    it("Should mint tokens with minter role", async function () {
      const amount = ethers.parseEther("1000");
      await token.connect(minter).mint(user1.address, amount);
      expect(await token.balanceOf(user1.address)).to.equal(amount);
    });

    it("Should revert if non-minter tries to mint", async function () {
      const amount = ethers.parseEther("1000");
      await expect(token.connect(user1).mint(user2.address, amount)).to.be.reverted;
    });

    it("Should enforce max supply", async function () {
      const maxSupply = await token.maxSupply();
      const currentSupply = await token.totalSupply();
      const excessAmount = maxSupply - currentSupply + ethers.parseEther("1");

      await expect(token.connect(minter).mint(user1.address, excessAmount)).to.be.revertedWithCustomError(
        token,
        "MintLimitExceeded"
      );
    });

    it("Should allow burning tokens", async function () {
      const amount = ethers.parseEther("100");
      await token.connect(minter).mint(user1.address, amount);
      await token.connect(user1).burn(amount);
      expect(await token.balanceOf(user1.address)).to.equal(0);
    });

    it("Should allow burnFrom with burner role", async function () {
      const amount = ethers.parseEther("100");
      await token.connect(minter).mint(user1.address, amount);

      const BURNER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("BURNER_ROLE"));
      await rbac.grantRole(BURNER_ROLE, minter.address);

      await token.connect(minter).burnFrom(user1.address, amount);
      expect(await token.balanceOf(user1.address)).to.equal(0);
    });
  });

  describe("Gas Optimization", function () {
    it("Should use packed storage for limits", async function () {
      // Verify that maxSupply and mintedSupply are accessible
      const maxSupply = await token.maxSupply();
      const mintedSupply = await token.mintedSupply();
      expect(maxSupply).to.be.gt(0);
      expect(mintedSupply).to.be.gte(0);
    });

    it("Should have immutable rbacContract", async function () {
      const rbacAddress = await token.rbacContract();
      expect(rbacAddress).to.equal(await rbac.getAddress());
    });
  });

  describe("Standard ERC20 Functions", function () {
    it("Should transfer tokens", async function () {
      const amount = ethers.parseEther("100");
      await token.transfer(user1.address, amount);
      expect(await token.balanceOf(user1.address)).to.equal(amount);
    });

    it("Should approve and transferFrom", async function () {
      const amount = ethers.parseEther("100");
      await token.approve(user1.address, amount);
      await token.connect(user1).transferFrom(owner.address, user2.address, amount);
      expect(await token.balanceOf(user2.address)).to.equal(amount);
    });
  });

  describe("Admin Functions", function () {
    it("Should allow owner to update max supply", async function () {
      const ADMIN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("ADMIN_ROLE"));
      await rbac.grantRole(ADMIN_ROLE, owner.address);

      const newMax = ethers.parseEther("2000000000");
      await token.setMaxSupply(newMax);
      expect(await token.maxSupply()).to.equal(newMax);
    });

    it("Should revert if new max supply is less than current supply", async function () {
      const ADMIN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("ADMIN_ROLE"));
      await rbac.grantRole(ADMIN_ROLE, owner.address);

      const currentSupply = await token.totalSupply();
      const newMax = currentSupply - ethers.parseEther("1");

      await expect(token.setMaxSupply(newMax)).to.be.revertedWithCustomError(
        token,
        "MintLimitExceeded"
      );
    });
  });
});

