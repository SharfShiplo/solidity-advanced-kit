# RBAC Design Documentation

## Overview

The Role-Based Access Control (RBAC) system provides hierarchical role management with EIP-712 signature support for gas-efficient off-chain permission granting.

## Role Hierarchy

```
ADMIN
  └── MANAGER
        └── USER
```

### Role Definitions

- **ADMIN_ROLE**: Highest privilege, can grant/revoke all roles
- **MANAGER_ROLE**: Can grant USER_ROLE, inherits USER permissions
- **USER_ROLE**: Base role with standard permissions
- **MINTER_ROLE**: Can mint tokens (granted by ADMIN)
- **BURNER_ROLE**: Can burn tokens (granted by ADMIN)

## Hierarchical Permission Model

Higher roles automatically inherit permissions from lower roles:

```solidity
// ADMIN has all permissions
hasRole(ADMIN_ROLE, admin) → true
hasRole(MANAGER_ROLE, admin) → true  // Inherited
hasRole(USER_ROLE, admin) → true     // Inherited

// MANAGER has MANAGER and USER
hasRole(MANAGER_ROLE, manager) → true
hasRole(USER_ROLE, manager) → true  // Inherited
hasRole(ADMIN_ROLE, manager) → false

// USER only has USER
hasRole(USER_ROLE, user) → true
hasRole(MANAGER_ROLE, user) → false
hasRole(ADMIN_ROLE, user) → false
```

## Implementation

### Role Storage

```solidity
mapping(bytes32 => mapping(address => bool)) private _hasRole;
mapping(bytes32 => bytes32) private _roleHierarchy;
mapping(bytes32 => bytes32) private _roleAdmin;
```

### Role Checking with Hierarchy

```solidity
function hasRole(bytes32 role, address account) public view returns (bool) {
    if (_hasRole[role][account]) {
        return true;
    }
    
    // Check parent roles recursively
    bytes32 parent = _roleHierarchy[role];
    while (parent != bytes32(0)) {
        if (_hasRole[parent][account]) {
            return true;
        }
        parent = _roleHierarchy[parent];
    }
    
    return false;
}
```

## EIP-712 Signature Support

### Why EIP-712?

- **Gas Efficiency**: Signatures created off-chain
- **User Experience**: No gas required for role granting
- **Security**: Cryptographic verification of permissions

### Signature Structure

```solidity
struct Permission {
    address account;
    bytes32 role;
    uint256 nonce;
    uint256 deadline;
}
```

### Domain Separator

```solidity
EIP712Domain(
    name: "RBAC",
    version: "1",
    chainId: chainId,
    verifyingContract: rbacAddress
)
```

### Usage Example

**Off-chain (JavaScript):**

```javascript
const domain = {
    name: "RBAC",
    version: "1",
    chainId: chainId,
    verifyingContract: rbacAddress,
};

const types = {
    Permission: [
        { name: "account", type: "address" },
        { name: "role", type: "bytes32" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" },
    ],
};

const value = {
    account: userAddress,
    role: USER_ROLE,
    nonce: await rbac.nonces(userAddress),
    deadline: Math.floor(Date.now() / 1000) + 3600,
};

const signature = await signer.signTypedData(domain, types, value);
```

**On-chain (Solidity):**

```solidity
await rbac.grantRoleWithSignature(
    account,
    role,
    deadline,
    v,
    r,
    s
);
```

## Role Granting Flow

### Standard Grant

```solidity
// 1. Check caller has admin role for target role
_checkRole(_roleAdmin[role], msg.sender);

// 2. Grant role
_grantRole(role, account);
```

### Signature-Based Grant

```solidity
// 1. Verify signature not expired
require(block.timestamp <= deadline);

// 2. Recover signer from signature
address signer = ECDSA.recover(hash, v, r, s);

// 3. Check signer has admin role
_checkRole(_roleAdmin[role], signer);

// 4. Grant role
_grantRole(role, account);
```

## Batch Operations

Grant roles to multiple accounts efficiently:

```solidity
function grantRoleBatch(bytes32 role, address[] calldata accounts) public {
    _checkRole(_roleAdmin[role], msg.sender);
    for (uint256 i = 0; i < accounts.length; ) {
        _grantRole(role, accounts[i]);
        unchecked { ++i; }
    }
}
```

**Gas Savings**: Single transaction for multiple grants.

## Role Admin Configuration

Each role has an admin role that can grant/revoke it:

```solidity
_roleAdmin[ADMIN_ROLE] = ADMIN_ROLE;      // Self-administered
_roleAdmin[MANAGER_ROLE] = ADMIN_ROLE;     // Admin grants
_roleAdmin[USER_ROLE] = MANAGER_ROLE;     // Manager grants
_roleAdmin[MINTER_ROLE] = ADMIN_ROLE;     // Admin grants
_roleAdmin[BURNER_ROLE] = ADMIN_ROLE;     // Admin grants
```

## Events

```solidity
event RoleGranted(bytes32 indexed role, address indexed account, address indexed sender);
event RoleRevoked(bytes32 indexed role, address indexed account, address indexed sender);
event RoleHierarchySet(bytes32 indexed role, bytes32 indexed parent);
```

## Gas Optimization

### Custom Errors

```solidity
error UnauthorizedRole(bytes32 role);
error RoleAlreadyGranted(address account, bytes32 role);
error RoleNotGranted(address account, bytes32 role);
```

**Savings**: ~50% gas vs require strings.

### Packed Storage

Roles stored as `bytes32` (keccak256 hashes) for efficient comparison.

## Usage in Other Contracts

### ERC20 Minting

```solidity
contract AdvancedERC20 {
    function mint(address to, uint256 amount) 
        public 
        onlyRole(MINTER_ROLE) 
    {
        // RBAC checks MINTER_ROLE
    }
}
```

### Vault Withdrawals

```solidity
contract Vault {
    function withdraw(uint256 amount) external {
        require(rbac.hasRole(MANAGER_ROLE, msg.sender));
        // ...
    }
}
```

## Security Considerations

1. **Role Hierarchy**: Prevents privilege escalation
2. **Nonce Replay Protection**: Each signature uses unique nonce
3. **Deadline Enforcement**: Signatures expire
4. **Admin Role Protection**: Only owner can modify hierarchy

## Testing

### Test Cases

- ✅ Role hierarchy inheritance
- ✅ Grant/revoke permissions
- ✅ EIP-712 signature verification
- ✅ Signature expiration
- ✅ Batch operations
- ✅ Unauthorized access prevention

See `test/rbac.test.js` for comprehensive test suite.

## Best Practices

1. **Principle of Least Privilege**: Grant minimum required roles
2. **Regular Audits**: Review role assignments periodically
3. **Multi-sig for Admin**: Use multi-sig wallet for ADMIN role
4. **Role Documentation**: Document role permissions clearly
5. **Event Monitoring**: Monitor role changes via events

## Migration Path

If upgrading RBAC:

1. Deploy new RBAC contract
2. Migrate roles from old to new
3. Update dependent contracts
4. Verify all permissions preserved

## API Reference

### View Functions

- `hasRole(bytes32 role, address account) → bool`
- `nonces(address account) → uint256`

### State-Changing Functions

- `grantRole(bytes32 role, address account)`
- `revokeRole(bytes32 role, address account)`
- `grantRoleWithSignature(...)`
- `grantRoleBatch(bytes32 role, address[] accounts)`
- `setRoleHierarchy(bytes32 role, bytes32 parent)` (owner only)

