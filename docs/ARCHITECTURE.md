# Architecture Documentation

## System Overview

The Solidity Advanced Kit demonstrates a modular, upgradeable smart contract architecture with clear separation of concerns. The system consists of four main components:

1. **RBAC (Role-Based Access Control)** - Permission management
2. **AdvancedERC20** - Gas-optimized token implementation
3. **Vault** - Upgradeable token storage and management
4. **MerkleAirdrop** - Efficient token distribution

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      Application Layer                       │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │   Vault      │    │ MerkleAirdrop│    │ AdvancedERC20│  │
│  │ (Upgradeable)│    │              │    │              │  │
│  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘  │
│         │                   │                    │          │
│         └───────────────────┼────────────────────┘          │
│                             │                               │
├─────────────────────────────┼───────────────────────────────┤
│                      Access Control Layer                    │
│                             │                               │
│                    ┌────────▼────────┐                       │
│                    │      RBAC       │                       │
│                    │  (Hierarchical) │                       │
│                    └─────────────────┘                       │
│                                                               │
├─────────────────────────────────────────────────────────────┤
│                        Utility Layer                         │
│                                                               │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                   │
│  │  BitMap  │  │  Errors  │  │Constants │                   │
│  └──────────┘  └──────────┘  └──────────┘                   │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

## Component Relationships

### 1. RBAC System

The RBAC contract serves as the central access control mechanism:

- **Hierarchical Roles**: ADMIN > MANAGER > USER
- **EIP-712 Signatures**: Off-chain permission granting
- **Role Inheritance**: Higher roles inherit lower role permissions

**Dependencies**: None (standalone)

**Used By**:
- AdvancedERC20 (for minter/burner roles)
- Vault (for withdrawal permissions)

### 2. AdvancedERC20 Token

Gas-optimized ERC20 implementation:

- **Packed Storage**: uint128 + uint128 in single slot
- **Immutable Parameters**: RBAC address stored in bytecode
- **Role-Based Minting**: Only RBAC-authorized roles can mint/burn

**Dependencies**: RBAC

**Used By**:
- Vault (stores token balances)
- MerkleAirdrop (distributes tokens)

### 3. Vault (UUPS Upgradeable)

Upgradeable token vault:

- **UUPS Pattern**: Universal Upgradeable Proxy Standard
- **Storage Gaps**: Reserved slots for future upgrades
- **RBAC Protection**: Manager role required for withdrawals

**Dependencies**: RBAC, AdvancedERC20

**Upgrade Path**: V1 → V2 (adds reward multipliers)

### 4. MerkleAirdrop

Efficient token distribution:

- **Merkle Tree**: Proof-based claiming
- **Bitmap Tracking**: Gas-efficient claim status
- **Time Windows**: Configurable claim periods

**Dependencies**: AdvancedERC20

## Data Flow

### Deposit Flow

```
User → Vault.deposit()
  → ERC20.transferFrom(user, vault, amount)
  → Vault.balances[user] += amount
  → Event: Deposited
```

### Withdrawal Flow

```
Manager → Vault.withdraw()
  → RBAC.hasRole(MANAGER_ROLE) ✓
  → Vault.balances[manager] -= amount
  → ERC20.transfer(manager, amount)
  → Event: Withdrawn
```

### Airdrop Claim Flow

```
User → MerkleAirdrop.claim(amount, proof)
  → Check claim period ✓
  → BitMap.get(index) → not claimed ✓
  → MerkleProof.verify(proof, root, leaf) ✓
  → BitMap.set(index)
  → ERC20.transfer(user, amount)
  → Event: Claimed
```

### Upgrade Flow

```
Owner → VaultV2.upgradeProxy()
  → Deploy new implementation
  → Update proxy to point to new implementation
  → VaultV2.initializeV2()
  → State preserved ✓
```

## Storage Layout

### Vault Storage (V1)

```solidity
Slot 0:   token (address, 20 bytes) + padding
Slot 1:   rbac (address, 20 bytes) + padding
Slot 2:   balances mapping (keccak256(key, slot))
Slot 3-52: __gap[50] (reserved for upgrades)
```

### Vault Storage (V2)

```solidity
Slot 0:   token (address)
Slot 1:   rbac (address)
Slot 2:   balances mapping
Slot 3-52: __gap[50]
Slot 53:  rewardMultiplier mapping (NEW)
Slot 54:  globalRewardMultiplier (NEW)
Slot 55-104: __gap[50] (extended gap)
```

**Key Principle**: New variables added AFTER existing ones, maintaining storage layout compatibility.

## Cross-Contract Interactions

### Role-Based Access

```solidity
// ERC20 checks RBAC for minting
function mint(address to, uint256 amount) public onlyRole(MINTER_ROLE) {
    // RBAC contract validates role
}

// Vault checks RBAC for withdrawals
function withdraw(uint256 amount) external {
    require(rbac.hasRole(MANAGER_ROLE, msg.sender));
    // ...
}
```

### Token Transfers

```solidity
// Vault manages token balances
token.safeTransferFrom(user, address(this), amount);

// Airdrop distributes tokens
token.safeTransfer(claimer, amount);
```

## Security Patterns

1. **Reentrancy Protection**: `nonReentrant` modifier on all external calls
2. **Access Control**: RBAC checks before sensitive operations
3. **Input Validation**: Zero address and amount checks
4. **Safe Math**: Solidity 0.8+ built-in overflow protection
5. **Storage Gaps**: Prevent storage collisions during upgrades

## Upgrade Safety

- **Storage Layout**: New variables added sequentially
- **Initialization**: Separate initialization functions for upgrades
- **Testing**: Comprehensive upgrade tests verify state preservation
- **Proxy Pattern**: UUPS ensures upgrade authorization

See [UPGRADE-SAFETY.md](UPGRADE-SAFETY.md) for detailed upgrade guidelines.

## Gas Optimization Strategies

1. **Packed Storage**: Multiple small values in single slot
2. **Custom Errors**: Replace require strings
3. **Immutable Variables**: Store in bytecode
4. **Bitmap Tracking**: 1 bit vs 1 storage slot
5. **Event Optimization**: Index only necessary parameters

See [GAS-OPTIMIZATIONS.md](GAS-OPTIMIZATIONS.md) for optimization details.

