# Upgrade Safety Guide

## UUPS Pattern Overview

The Universal Upgradeable Proxy Standard (UUPS) allows smart contracts to be upgraded while maintaining their storage and address. Our Vault contract implements this pattern.

## How UUPS Works

```
┌─────────────┐
│   Proxy     │  ← User interacts with this (immutable address)
│  (Storage)  │
└──────┬──────┘
       │ delegates to
       ▼
┌─────────────┐
│Implementation│  ← Logic contract (upgradeable)
│   (Vault)   │
└─────────────┘
```

### Key Components

1. **Proxy Contract**: Stores state, delegates calls to implementation
2. **Implementation Contract**: Contains logic, can be upgraded
3. **Storage**: Lives in proxy, persists across upgrades

## Storage Layout Rules

### Critical Rule: Never Reorder Variables

```solidity
// ❌ WRONG - Reordering breaks storage
contract VaultV2 {
    uint256 newVariable;  // Added at top
    address token;        // Moved down
    // BREAKS: token now in wrong slot!
}

// ✅ CORRECT - Append new variables
contract VaultV2 is Vault {
    // All V1 variables remain in same slots
    mapping(address => uint256) rewardMultiplier;  // New, after existing
}
```

### Storage Layout Example

**Vault V1:**
```solidity
contract Vault {
    IERC20 public token;           // Slot 0
    RBAC public rbac;              // Slot 1
    mapping(address => uint256) balances;  // Slot 2 (mapping)
    uint256[50] private __gap;    // Slots 3-52 (reserved)
}
```

**Vault V2:**
```solidity
contract VaultV2 is Vault {
    // V1 variables remain in slots 0-52
    mapping(address => uint256) rewardMultiplier;  // Slot 53 (new)
    uint256 globalRewardMultiplier;              // Slot 54 (new)
    uint256[50] private __gap;                   // Slots 55-104 (extended gap)
}
```

## Upgrade Process

### Step 1: Deploy New Implementation

```javascript
const VaultV2 = await ethers.getContractFactory("VaultV2");
const vaultV2 = await upgrades.upgradeProxy(vaultAddress, VaultV2);
```

### Step 2: Initialize New Version

```javascript
await vaultV2.initializeV2(ethers.parseEther("1"));
```

### Step 3: Verify State Preservation

```javascript
// Check that existing state is preserved
const balance = await vaultV2.getBalance(userAddress);
expect(balance).to.equal(previousBalance);
```

## Storage Gap Pattern

Always include storage gaps in upgradeable contracts:

```solidity
contract Vault {
    // State variables
    IERC20 public token;
    RBAC public rbac;
    
    // Storage gap for future upgrades
    uint256[50] private __gap;  // 50 slots = ~1600 bytes
}
```

**Why?** Prevents storage collisions when adding new variables in upgrades.

## Common Pitfalls

### ❌ Pitfall 1: Reordering Variables

```solidity
// DON'T DO THIS
contract VaultV2 {
    uint256 newVar;  // Added at top
    address token;   // Moved from V1
}
```

### ❌ Pitfall 2: Changing Variable Types

```solidity
// DON'T DO THIS
contract VaultV2 {
    uint128 token;  // Changed from address
}
```

### ❌ Pitfall 3: Removing Variables

```solidity
// DON'T DO THIS
contract VaultV2 {
    // Removed 'token' variable
    // Breaks storage layout!
}
```

### ✅ Correct Approach

```solidity
contract VaultV2 is Vault {
    // Keep all V1 variables
    // Add new variables at the end
    mapping(address => uint256) rewardMultiplier;
    uint256 globalRewardMultiplier;
    uint256[50] private __gap;  // Extend gap
}
```

## Testing Upgrades

### Test State Preservation

```javascript
describe("Upgrade State Preservation", function() {
    it("Should preserve balances after upgrade", async function() {
        // Deposit before upgrade
        await vault.deposit(amount);
        const balanceBefore = await vault.getBalance(user.address);
        
        // Upgrade
        const vaultV2 = await upgrades.upgradeProxy(vault.address, VaultV2);
        await vaultV2.initializeV2(multiplier);
        
        // Verify state preserved
        const balanceAfter = await vaultV2.getBalance(user.address);
        expect(balanceAfter).to.equal(balanceBefore);
    });
});
```

### Test New Functionality

```javascript
it("Should have V2 functionality", async function() {
    const vaultV2 = await upgrades.upgradeProxy(vault.address, VaultV2);
    await vaultV2.initializeV2(multiplier);
    
    // Test new functions
    await vaultV2.setRewardMultiplier(user.address, ethers.parseEther("2"));
    const effectiveBalance = await vaultV2.getEffectiveBalance(user.address);
    expect(effectiveBalance).to.be.gt(0);
});
```

## Upgrade Authorization

UUPS requires `_authorizeUpgrade` to be implemented:

```solidity
function _authorizeUpgrade(address newImplementation) 
    internal 
    override 
    onlyOwner 
{}
```

**Security**: Only owner can authorize upgrades.

## Storage Layout Documentation

Always document storage layout:

```markdown
## Storage Layout

Slot 0: token (address)
Slot 1: rbac (address)
Slot 2: balances (mapping)
Slot 3-52: __gap[50]
```

See `contracts/utils/StorageLayout.md` for detailed documentation.

## Best Practices

1. ✅ **Always extend, never modify** existing storage
2. ✅ **Use storage gaps** for future-proofing
3. ✅ **Test upgrades thoroughly** before mainnet
4. ✅ **Document storage layout** changes
5. ✅ **Use `reinitializer`** for upgrade initialization
6. ✅ **Verify state preservation** in tests

## Migration Checklist

Before upgrading on mainnet:

- [ ] Review storage layout changes
- [ ] Run upgrade tests
- [ ] Verify state preservation
- [ ] Test new functionality
- [ ] Update documentation
- [ ] Prepare rollback plan
- [ ] Deploy to testnet first
- [ ] Monitor upgrade transaction

## Emergency Procedures

If upgrade fails:

1. **Don't panic** - Proxy still points to old implementation
2. **Analyze error** - Check storage layout, initialization
3. **Fix implementation** - Correct issues in new contract
4. **Redeploy** - Deploy fixed version
5. **Retry upgrade** - Upgrade again with fixed contract

## Resources

- [OpenZeppelin Upgrades Guide](https://docs.openzeppelin.com/upgrades-plugins/1.x/)
- [UUPS EIP-1822](https://eips.ethereum.org/EIPS/eip-1822)
- [Storage Layout Documentation](https://docs.soliditylang.org/en/latest/internals/layout_in_storage.html)

