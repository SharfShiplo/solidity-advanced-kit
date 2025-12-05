# Merkle Airdrop Documentation

## Overview

The Merkle Airdrop contract enables gas-efficient token distribution using Merkle tree proofs. Users can claim their allocated tokens by providing a Merkle proof, eliminating the need for on-chain storage of all recipients.

## How Merkle Trees Work

### Tree Structure

```
                    Root (Hash)
                   /            \
            Hash(AB)            Hash(CD)
           /        \          /        \
      Hash(A)    Hash(B)  Hash(C)    Hash(D)
        |          |        |          |
      Leaf A    Leaf B   Leaf C    Leaf D
    (addr+amt) (addr+amt)(addr+amt)(addr+amt)
```

### Leaf Generation

Each leaf is generated from:
```solidity
keccak256(abi.encodePacked(address, amount))
```

### Proof Generation

To prove a claim, provide sibling hashes up the tree:
```
Claim: Leaf A
Proof: [Hash(B), Hash(CD)]
```

## Gas Efficiency

### Traditional Approach

```solidity
mapping(address => uint256) public allocations;
// Gas: ~20,000 per allocation (SSTORE)
// For 10,000 recipients: 200,000,000 gas to set up
```

### Merkle Tree Approach

```solidity
bytes32 public merkleRoot;  // Single storage slot
// Gas: ~20,000 to set root (one-time)
// For 10,000 recipients: 20,000 gas to set up
```

**Savings**: 99.99% reduction in setup gas!

### Claim Tracking

**Standard Approach:**
```solidity
mapping(address => bool) private _claimed;
// Gas: ~20,000 per claim (SSTORE)
```

**Bitmap Approach:**
```solidity
using BitMap for BitMap.Map;
BitMap.Map private _claimed;
// Gas: ~2,900 per claim (bit manipulation)
```

**Savings**: ~85% per claim!

## Implementation Details

### Contract Structure

```solidity
contract MerkleAirdrop {
    bytes32 public merkleRoot;
    IERC20 public immutable token;
    uint256 public claimStartTime;
    uint256 public claimEndTime;
    BitMap.Map private _claimed;
    uint256 public totalClaimed;
}
```

### Claim Process

1. **Check Claim Period**
   ```solidity
   require(block.timestamp >= claimStartTime);
   require(block.timestamp <= claimEndTime);
   ```

2. **Check Not Already Claimed**
   ```solidity
   uint256 index = _getClaimIndex(msg.sender);
   require(!_claimed.get(index));
   ```

3. **Verify Merkle Proof**
   ```solidity
   bytes32 leaf = keccak256(abi.encodePacked(msg.sender, amount));
   require(MerkleProof.verify(proof, merkleRoot, leaf));
   ```

4. **Mark as Claimed**
   ```solidity
   _claimed.set(index);
   ```

5. **Transfer Tokens**
   ```solidity
   token.safeTransfer(msg.sender, amount);
   ```

## Generating Merkle Trees

### Using the Script

```bash
# 1. Create claims.json
[
  { "address": "0x1234...", "amount": "1000" },
  { "address": "0x5678...", "amount": "2000" }
]

# 2. Generate tree
npm run generate-merkle claims.json merkle-tree.json

# 3. Output includes:
# - merkleRoot
# - proofs for each address
```

### Manual Generation

```javascript
const { generateMerkleTree } = require("./test/helpers/merkle");

const claims = [
  { address: "0x...", amount: ethers.parseEther("1000").toString() },
  // ...
];

const tree = generateMerkleTree(claims);
console.log("Root:", tree.root);
```

## Example Usage

### Setup

```javascript
// 1. Deploy contract
const airdrop = await MerkleAirdrop.deploy(tokenAddress, ownerAddress);

// 2. Generate merkle tree
const tree = generateMerkleTree(claims);

// 3. Set merkle root
await airdrop.setMerkleRoot(tree.root);

// 4. Set claim period
const now = Math.floor(Date.now() / 1000);
await airdrop.setClaimPeriod(now, now + 86400 * 7); // 7 days

// 5. Fund contract
await token.transfer(airdrop.address, totalAmount);
```

### Claiming

```javascript
// 1. Get proof for user
const proof = getProof(tree, userAddress);

// 2. User claims
await airdrop.connect(user).claim(proof.amount, proof.proof);

// 3. Verify claim
expect(await airdrop.hasClaimed(userAddress)).to.be.true;
```

## Bitmap Implementation

### Index Calculation

```solidity
function _getClaimIndex(address account) internal pure returns (uint256) {
    return uint256(keccak256(abi.encodePacked(account)));
}
```

### Bitmap Operations

```solidity
library BitMap {
    struct Map {
        mapping(uint256 => uint256) _data;
    }
    
    function get(Map storage map, uint256 index) internal view returns (bool) {
        uint256 bucket = index >> 8;  // index / 256
        uint256 mask = 1 << (index & 0xff);  // index % 256
        return (map._data[bucket] & mask) != 0;
    }
    
    function set(Map storage map, uint256 index) internal {
        uint256 bucket = index >> 8;
        uint256 mask = 1 << (index & 0xff);
        map._data[bucket] |= mask;
    }
}
```

**Efficiency**: 256 claims per storage slot vs 1 claim per slot.

## Security Considerations

### 1. Merkle Root Security

- **Off-chain Generation**: Root generated off-chain, must be trusted
- **Verification**: Always verify root before setting
- **Immutable**: Once set, root should not change (unless intended)

### 2. Claim Period

- **Time Windows**: Prevents claims outside intended period
- **Flexibility**: Can be updated by owner if needed

### 3. Reentrancy Protection

```solidity
function claim(...) external nonReentrant {
    // Protected against reentrancy
}
```

### 4. Proof Validation

- **OpenZeppelin Library**: Uses battle-tested MerkleProof.verify
- **Leaf Format**: Consistent encoding (address + amount)

## Gas Cost Breakdown

### Claim Transaction

```
Operation                    Gas Cost
---------------------------------------
SLOAD (check claimed)        ~2,100
SLOAD (merkle root)          ~2,100
Merkle proof verification    ~15,000
SSTORE (mark claimed)        ~2,900
ERC20 transfer               ~65,000
Event emission               ~1,500
---------------------------------------
Total                        ~88,600
```

### Comparison

| Method | Setup Gas | Claim Gas |
|--------|-----------|-----------|
| Mapping | 200M (10k users) | ~105,000 |
| Merkle | 20,000 | ~88,600 |
| **Savings** | **99.99%** | **15.6%** |

## Testing

### Test Cases

- ✅ Valid claim with correct proof
- ✅ Invalid proof rejection
- ✅ Double claim prevention
- ✅ Claim period enforcement
- ✅ Bitmap tracking accuracy
- ✅ Multiple user claims

See `test/merkle-airdrop.test.js` for comprehensive tests.

## Best Practices

1. **Generate Tree Securely**: Use trusted tooling
2. **Verify Root**: Double-check merkle root before deployment
3. **Test Proofs**: Verify all proofs before mainnet
4. **Monitor Claims**: Track totalClaimed vs expected
5. **Recovery Mechanism**: Include token recovery for emergencies

## Troubleshooting

### Invalid Proof

**Cause**: Proof doesn't match merkle root
**Solution**: Regenerate tree, verify leaf format

### Already Claimed

**Cause**: User already claimed
**Solution**: Check `hasClaimed(address)` before claiming

### Claim Period

**Cause**: Outside claim window
**Solution**: Check `claimStartTime` and `claimEndTime`

## Advanced Features

### Multi-Token Airdrop

Extend contract to support multiple tokens:
```solidity
mapping(address => bytes32) public merkleRoots;
```

### Tiered Distribution

Use different merkle roots for different tiers:
```solidity
mapping(uint256 => bytes32) public tierRoots;
```

## Resources

- [Merkle Tree Wikipedia](https://en.wikipedia.org/wiki/Merkle_tree)
- [OpenZeppelin MerkleProof](https://docs.openzeppelin.com/contracts/4.x/utilities#merkle_proof)
- [Ethereum Merkle Trees](https://ethereum.org/en/developers/tutorials/merkle-proofs-for-offline-data-integrity/)

