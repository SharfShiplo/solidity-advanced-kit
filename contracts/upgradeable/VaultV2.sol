// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {Vault} from "./Vault.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Errors} from "../utils/Errors.sol";

/**
 * @title VaultV2
 * @notice Upgraded vault with reward multiplier functionality
 * @dev Demonstrates safe storage extension following storage layout rules
 *      Adds rewardMultiplier without breaking existing storage
 */
contract VaultV2 is Vault {
    // Ensure SafeERC20 is available (inherited from Vault, but explicitly stated for clarity)
    using SafeERC20 for IERC20;
    // New state variables (must be added after existing ones)
    mapping(address => uint256) public rewardMultiplier; // 1e18 = 1x, 2e18 = 2x, etc.
    uint256 public globalRewardMultiplier; // Global multiplier applied to all users

    // Events
    event RewardMultiplierSet(address indexed user, uint256 multiplier);
    event GlobalRewardMultiplierSet(uint256 multiplier);

    /**
     * @notice Initialize V2 (can be called after upgrade)
     * @param _globalMultiplier Initial global reward multiplier (1e18 = 1x)
     */
    function initializeV2(uint256 _globalMultiplier) public reinitializer(2) {
        globalRewardMultiplier = _globalMultiplier;
        emit GlobalRewardMultiplierSet(_globalMultiplier);
    }

    /**
     * @notice Set reward multiplier for a specific user (only owner)
     * @param user Address of the user
     * @param multiplier Multiplier value (1e18 = 1x)
     */
    function setRewardMultiplier(address user, uint256 multiplier) external onlyOwner {
        if (user == address(0)) {
            revert Errors.ZeroAddress();
        }
        rewardMultiplier[user] = multiplier;
        emit RewardMultiplierSet(user, multiplier);
    }

    /**
     * @notice Set global reward multiplier (only owner)
     * @param multiplier Global multiplier value (1e18 = 1x)
     */
    function setGlobalRewardMultiplier(uint256 multiplier) external onlyOwner {
        globalRewardMultiplier = multiplier;
        emit GlobalRewardMultiplierSet(multiplier);
    }

    /**
     * @notice Calculate effective balance with multipliers
     * @param user Address of the user
     * @return Effective balance after applying multipliers
     */
    function getEffectiveBalance(address user) external view returns (uint256) {
        uint256 baseBalance = balances[user];
        uint256 userMultiplier = rewardMultiplier[user] > 0
            ? rewardMultiplier[user]
            : 1e18; // Default to 1x if not set
        uint256 globalMultiplier = globalRewardMultiplier > 0
            ? globalRewardMultiplier
            : 1e18; // Default to 1x if not set

        return (baseBalance * userMultiplier * globalMultiplier) / (1e18 * 1e18);
    }

    /**
     * @notice Emergency withdraw function (only owner, bypasses RBAC)
     * @param amount Amount to withdraw
     */
    function emergencyWithdraw(uint256 amount) external onlyOwner nonReentrant {
        if (amount == 0) {
            revert Errors.ZeroAmount();
        }

        uint256 contractBalance = token.balanceOf(address(this));
        if (contractBalance < amount) {
            revert Errors.InsufficientVaultBalance(amount, contractBalance);
        }

        token.safeTransfer(owner(), amount);
        emit Withdrawn(owner(), amount);
    }
}

