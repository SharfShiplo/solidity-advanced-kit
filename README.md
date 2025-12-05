# 🚀 Solidity Advanced Kit

> **A comprehensive showcase of advanced Solidity patterns and best practices**

[![Solidity](https://img.shields.io/badge/Solidity-0.8.20-blue.svg)](https://soliditylang.org/)
[![Hardhat](https://img.shields.io/badge/Hardhat-2.19.0-yellow.svg)](https://hardhat.org/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Coverage](https://img.shields.io/badge/Coverage-90%25-brightgreen.svg)]()

A professional-grade Solidity repository demonstrating mastery of advanced smart contract development patterns, including upgradeable contracts, role-based access control, gas optimizations, and Merkle tree distributions.

## ✨ Features

### 🔐 **RBAC (Role-Based Access Control)**
- Hierarchical role system (ADMIN → MANAGER → USER)
- EIP-712 signature-based permission granting
- Gas-optimized storage layout
- Batch role operations

### 🔄 **UUPS Upgradeable Contracts**
- Vault contract with UUPS proxy pattern
- Safe storage layout management
- Upgrade testing and verification
- State preservation across upgrades

### ⛽ **Gas-Optimized ERC20 Token**
- Packed storage variables
- Immutable parameters
- Custom errors instead of strings
- Minimal inheritance overhead

### 🌳 **Merkle Tree Airdrop**
- Bitmap-based claim tracking (1 bit per claim)
- Gas-efficient proof verification
- Configurable claim periods
- Batch distribution support

### 🏗️ **Modular Architecture**
- Clean separation of concerns
- Reusable utility libraries
- Facade pattern implementation
- Comprehensive error handling

## 📁 Project Structure

```
solidity-advanced-kit/
├── contracts/
│   ├── access/
│   │   └── RBAC.sol              # Hierarchical RBAC with EIP-712
│   ├── tokens/
│   │   └── AdvancedERC20.sol     # Gas-optimized ERC20
│   ├── upgradeable/
│   │   ├── Vault.sol             # UUPS V1 implementation
│   │   ├── VaultV2.sol           # UUPS V2 upgrade
│   │   └── ProxyAdmin.sol        # Proxy administration
│   ├── airdrop/
│   │   └── MerkleAirdrop.sol     # Merkle tree distributor
│   └── utils/
│       ├── BitMap.sol            # Gas-efficient bitmap library
│       ├── Errors.sol            # Custom error definitions
│       └── Constants.sol         # Centralized constants
├── test/
│   ├── rbac.test.js              # RBAC test suite
│   ├── vault-upgrade.test.js     # Upgrade tests
│   ├── erc20-gas.test.js         # Token & gas tests
│   ├── merkle-airdrop.test.js    # Airdrop tests
│   └── helpers/
│       └── merkle.js             # Merkle tree utilities
├── scripts/
│   ├── deploy.js                 # Deployment script
│   ├── upgrade.js                # Upgrade script
│   ├── generate-merkle-tree.js   # Merkle tree generator
│   └── verify.js                 # Contract verification
├── docs/
│   ├── ARCHITECTURE.md           # System architecture
│   ├── UPGRADE-SAFETY.md         # Upgrade guidelines
│   ├── RBAC-DESIGN.md            # RBAC documentation
│   ├── GAS-OPTIMIZATIONS.md      # Gas optimization guide
│   ├── MERKLE-AIRDROP.md         # Airdrop documentation
│   └── CI-CD-SETUP.md            # CI/CD setup guide
└── .github/
    └── workflows/
        └── test-and-lint.yml     # CI/CD pipeline (disabled by default)
```

## 🚀 Quick Start

### Prerequisites

- Node.js >= 18.0.0
- npm or yarn
- Git

### Installation

```bash
# Clone the repository
git clone git@github.com:SharfShiplo/solidity-advanced-kit.git
cd solidity-advanced-kit

# Install dependencies
npm install

# Compile contracts
npm run compile
```

### Running Tests

```bash
# Run all tests
npm test

# Run with gas reporting
npm run test:gas

# Run with coverage
npm run test:coverage
```

### Deployment

```bash
# Deploy to local network
npm run deploy:local

# Deploy to Sepolia testnet
npm run deploy:sepolia

# Upgrade vault to V2
npm run upgrade
```

### Generate Merkle Tree

```bash
# Create claims.json file with address-amount pairs
# Then generate merkle tree
npm run generate-merkle
```

## 📚 Documentation

### Architecture Overview

The repository follows a modular architecture with clear separation of concerns:

- **Access Control**: RBAC contract manages all role-based permissions
- **Tokens**: AdvancedERC20 provides gas-optimized token functionality
- **Vault**: Upgradeable vault for token management
- **Airdrop**: Merkle tree-based distribution system

See [ARCHITECTURE.md](docs/ARCHITECTURE.md) for detailed architecture documentation.

### Key Patterns

#### 1. UUPS Upgradeable Pattern

The Vault contract uses the UUPS (Universal Upgradeable Proxy Standard) pattern for upgradeability:

```solidity
// Deploy V1
const vault = await upgrades.deployProxy(Vault, [token, rbac, owner]);

// Upgrade to V2
const vaultV2 = await upgrades.upgradeProxy(vault.address, VaultV2);
await vaultV2.initializeV2(multiplier);
```

See [UPGRADE-SAFETY.md](docs/UPGRADE-SAFETY.md) for upgrade safety guidelines.

#### 2. RBAC with EIP-712

Grant roles using off-chain signatures:

```solidity
// Off-chain: Sign permission
const signature = await signer.signTypedData(domain, types, value);

// On-chain: Grant role with signature
await rbac.grantRoleWithSignature(account, role, deadline, v, r, s);
```

See [RBAC-DESIGN.md](docs/RBAC-DESIGN.md) for RBAC documentation.

#### 3. Gas Optimizations

- **Packed Storage**: Multiple uint128 values in single slot
- **Custom Errors**: Save gas vs require strings
- **Immutable Variables**: Stored in bytecode, not storage
- **Bitmap Tracking**: 1 bit per claim vs 1 storage slot

See [GAS-OPTIMIZATIONS.md](docs/GAS-OPTIMIZATIONS.md) for optimization details.

#### 4. Merkle Airdrop

Efficient distribution using Merkle trees:

```solidity
// Set merkle root
await airdrop.setMerkleRoot(root);

// Claim with proof
await airdrop.claim(amount, proof);
```

See [MERKLE-AIRDROP.md](docs/MERKLE-AIRDROP.md) for airdrop documentation.

## 🧪 Testing

The test suite includes:

- ✅ RBAC role assignment and hierarchy tests
- ✅ ERC20 gas cost benchmarks
- ✅ UUPS upgrade tests with state preservation
- ✅ Merkle airdrop claim verification
- ✅ Bitmap claim tracking tests
- ✅ Reentrancy and access control edge cases

Run tests:
```bash
npm test
```

## 🔄 CI/CD (Optional)

**Note**: CI/CD workflow is **disabled by default** to prevent automatic runs on forks.

The repository includes a complete GitHub Actions workflow for automated testing, linting, and coverage reporting. To enable it:

1. Uncomment the workflow file: `.github/workflows/test-and-lint.yml`
2. Commit and push the changes
3. CI/CD will run automatically on pushes and pull requests

For detailed setup instructions, see [CI-CD-SETUP.md](docs/CI-CD-SETUP.md).

**Why disabled?** Prevents forks from running CI/CD automatically, saving GitHub Actions minutes and avoiding potential failures without proper setup.

## 🔒 Security Considerations

- **Reentrancy Protection**: All external calls protected with `nonReentrant`
- **Access Control**: RBAC with hierarchical roles
- **Upgrade Safety**: Storage gaps prevent collisions
- **Input Validation**: Comprehensive checks on all inputs
- **Custom Errors**: Gas-efficient error handling

## 📊 Gas Optimization Results

| Operation | Gas Cost | Optimization |
|-----------|----------|--------------|
| RBAC Role Grant | ~45,000 | Custom errors, packed storage |
| ERC20 Transfer | ~51,000 | Minimal inheritance |
| Merkle Claim | ~85,000 | Bitmap tracking |
| Vault Deposit | ~65,000 | Optimized events |

## 🤝 Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [OpenZeppelin](https://openzeppelin.com/) for battle-tested contracts
- [Hardhat](https://hardhat.org/) for the development environment
- The Solidity community for best practices

## 📞 Contact

For questions or suggestions, please open an issue on GitHub.

---

**Built with ❤️ for the blockchain community**

