// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import {BitMap} from "../utils/BitMap.sol";
import {Errors} from "../utils/Errors.sol";

/**
 * @title MerkleAirdrop
 * @notice Gas-optimized Merkle tree airdrop distributor with bitmap claim tracking
 * @dev Uses bitmap library for efficient claim status tracking (1 bit per claim)
 *      Supports claim periods and merkle root updates
 */
contract MerkleAirdrop is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    using BitMap for BitMap.Map;

    // Merkle root for the airdrop
    bytes32 public merkleRoot;

    // Token to distribute
    IERC20 public immutable token;

    // Claim period
    uint256 public claimStartTime;
    uint256 public claimEndTime;

    // Bitmap for tracking claimed addresses (gas-efficient)
    BitMap.Map private _claimed;

    // Total amount claimed
    uint256 public totalClaimed;

    // Events
    event Claimed(address indexed account, uint256 amount);
    event MerkleRootSet(bytes32 indexed merkleRoot);
    event ClaimPeriodSet(uint256 startTime, uint256 endTime);
    event TokensRecovered(address indexed token, uint256 amount);

    /**
     * @notice Constructor
     * @param _token ERC20 token address to distribute
     * @param _owner Owner address
     */
    constructor(address _token, address _owner) Ownable(_owner) {
        if (_token == address(0)) {
            revert Errors.ZeroAddress();
        }
        token = IERC20(_token);
    }

    /**
     * @notice Set merkle root (only owner)
     * @param _merkleRoot New merkle root
     */
    function setMerkleRoot(bytes32 _merkleRoot) external onlyOwner {
        if (_merkleRoot == bytes32(0)) {
            revert Errors.InvalidMerkleRoot();
        }
        merkleRoot = _merkleRoot;
        emit MerkleRootSet(_merkleRoot);
    }

    /**
     * @notice Set claim period (only owner)
     * @param _startTime Claim start timestamp
     * @param _endTime Claim end timestamp
     */
    function setClaimPeriod(uint256 _startTime, uint256 _endTime) external onlyOwner {
        if (_endTime <= _startTime) {
            revert Errors.ClaimPeriodEnded();
        }
        claimStartTime = _startTime;
        claimEndTime = _endTime;
        emit ClaimPeriodSet(_startTime, _endTime);
    }

    /**
     * @notice Claim airdrop tokens
     * @param amount Amount of tokens to claim
     * @param proof Merkle proof for the claim
     */
    function claim(uint256 amount, bytes32[] calldata proof) external nonReentrant {
        // Check claim period
        if (block.timestamp < claimStartTime) {
            revert Errors.ClaimPeriodNotStarted();
        }
        if (block.timestamp > claimEndTime) {
            revert Errors.ClaimPeriodEnded();
        }

        // Check if already claimed using bitmap
        uint256 index = _getClaimIndex(msg.sender);
        if (_claimed.get(index)) {
            revert Errors.AlreadyClaimed(msg.sender);
        }

        // Verify merkle proof
        bytes32 leaf = keccak256(abi.encodePacked(msg.sender, amount));
        if (!MerkleProof.verify(proof, merkleRoot, leaf)) {
            revert Errors.InvalidProof();
        }

        // Mark as claimed (bitmap)
        _claimed.set(index);

        // Transfer tokens
        totalClaimed += amount;
        token.safeTransfer(msg.sender, amount);

        emit Claimed(msg.sender, amount);
    }

    /**
     * @notice Check if an address has claimed
     * @param account Address to check
     * @return Whether the address has claimed
     */
    function hasClaimed(address account) external view returns (bool) {
        uint256 index = _getClaimIndex(account);
        return _claimed.get(index);
    }

    /**
     * @notice Recover tokens (only owner, for emergency)
     * @param _token Token address (0x0 for native)
     * @param amount Amount to recover
     */
    function recoverTokens(address _token, uint256 amount) external onlyOwner {
        if (_token == address(0)) {
            // Recover native tokens if needed
            payable(owner()).transfer(amount);
        } else {
            IERC20(_token).safeTransfer(owner(), amount);
        }
        emit TokensRecovered(_token, amount);
    }

    /**
     * @notice Get claim index for bitmap (address to uint256)
     * @param account Address to get index for
     * @return Index in bitmap
     */
    function _getClaimIndex(address account) internal pure returns (uint256) {
        return uint256(keccak256(abi.encodePacked(account)));
    }
}

