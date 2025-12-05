# Storage Layout Documentation

## Vault Contract Storage

### Vault V1

| Slot | Variable | Type | Size | Description |
|------|----------|------|------|-------------|
| 0 | token | address | 20 bytes | ERC20 token address |
| 1 | rbac | address | 20 bytes | RBAC contract address |
| 2 | balances | mapping | 32 bytes | User balances mapping |
| 3-52 | __gap[50] | uint256[50] | 1600 bytes | Storage gap for upgrades |

**Total Storage**: 53 slots (1,696 bytes)

### Vault V2

| Slot | Variable | Type | Size | Description |
|------|----------|------|------|-------------|
| 0 | token | address | 20 bytes | Inherited from V1 |
| 1 | rbac | address | 20 bytes | Inherited from V1 |
| 2 | balances | mapping | 32 bytes | Inherited from V1 |
| 3-52 | __gap[50] | uint256[50] | 1600 bytes | Inherited from V1 |
| 53 | rewardMultiplier | mapping | 32 bytes | User reward multipliers |
| 54 | globalRewardMultiplier | uint256 | 32 bytes | Global multiplier |
| 55-104 | __gap[50] | uint256[50] | 1600 bytes | Extended storage gap |

**Total Storage**: 105 slots (3,360 bytes)

## AdvancedERC20 Storage

| Slot | Variable | Type | Size | Description |
|------|----------|------|------|-------------|
| 0 | _limits | struct | 32 bytes | Packed: maxSupply (uint128) + mintedSupply (uint128) |
| 1+ | ERC20 mappings | mapping | 32 bytes each | Standard ERC20 storage |

**Note**: `rbacContract` is `immutable`, stored in bytecode, not storage.

## MerkleAirdrop Storage

| Slot | Variable | Type | Size | Description |
|------|----------|------|------|-------------|
| 0 | merkleRoot | bytes32 | 32 bytes | Merkle tree root |
| 1 | token | address | 20 bytes | Token address (immutable) |
| 2 | claimStartTime | uint256 | 32 bytes | Claim period start |
| 3 | claimEndTime | uint256 | 32 bytes | Claim period end |
| 4 | totalClaimed | uint256 | 32 bytes | Total tokens claimed |
| 5+ | _claimed | BitMap.Map | mapping | Bitmap for claim tracking |

## Storage Layout Rules

### Critical Rules

1. **Never reorder variables** in upgradeable contracts
2. **Always append** new variables at the end
3. **Use storage gaps** to reserve space for future upgrades
4. **Document changes** when upgrading

### Safe Upgrade Pattern

```solidity
// V1
contract V1 {
    uint256 a;      // Slot 0
    uint256 b;      // Slot 1
    uint256[50] __gap;  // Slots 2-51
}

// V2 (Safe)
contract V2 is V1 {
    uint256 c;      // Slot 52 (after gap)
    uint256[50] __gap;  // Slots 53-102 (extended gap)
}
```

### Unsafe Patterns

```solidity
// ❌ DON'T: Reorder
contract V2 {
    uint256 b;      // Slot 0 (was Slot 1 in V1)
    uint256 a;      // Slot 1 (was Slot 0 in V1)
    // BREAKS storage layout!
}

// ❌ DON'T: Change types
contract V2 {
    uint128 a;      // Slot 0 (was uint256)
    // BREAKS storage layout!
}

// ❌ DON'T: Remove variables
contract V2 {
    // Removed 'a' variable
    uint256 b;      // Slot 0 (was Slot 1 in V1)
    // BREAKS storage layout!
}
```

## Mapping Storage

Mappings don't occupy storage slots directly. Their values are stored at:
```
keccak256(abi.encode(key, slot))
```

Example:
```solidity
mapping(address => uint256) balances;  // Slot 2
// balances[0x123...] stored at:
// keccak256(abi.encode(0x123..., 2))
```

## Packed Storage

Multiple small values can share a storage slot:

```solidity
struct Packed {
    uint128 a;  // Slot 0, bytes 0-15
    uint128 b;  // Slot 0, bytes 16-31
}
```

**Gas Savings**: ~20,000 gas per write (SSTORE operation)

## Immutable Variables

Immutable variables are stored in bytecode, not storage:

```solidity
address public immutable rbacContract;
```

**Benefits**:
- No storage slot used
- Lower gas to read (~100 vs ~2,100)
- Cannot be changed after deployment

## Storage Gap Pattern

Always include storage gaps in upgradeable contracts:

```solidity
uint256[50] private __gap;
```

**Purpose**: Reserve slots for future variables without breaking layout.

**Size**: 50 slots = 1,600 bytes (enough for ~50 uint256 variables)

## Verification

Use `hardhat-storage-layout` to verify storage layout:

```bash
npx hardhat storage-layout
```

This generates a report showing actual storage layout.

