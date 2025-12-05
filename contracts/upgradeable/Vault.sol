// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {OwnableUpgradeable} from "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import {ReentrancyGuardUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {RBAC} from "../access/RBAC.sol";
import {Errors} from "../utils/Errors.sol";
import {Constants} from "../utils/Constants.sol";

/**
 * @title Vault
 * @notice UUPS upgradeable vault for storing and managing ERC20 tokens
 * @dev V1 implementation with basic deposit/withdraw functionality
 *      Includes storage gap for future upgrades
 */
contract Vault is UUPSUpgradeable, OwnableUpgradeable, ReentrancyGuardUpgradeable {
    using SafeERC20 for IERC20;

    // State variables
    IERC20 public token;
    RBAC public rbac;
    mapping(address => uint256) public balances;

    // Events
    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event TokenSet(address indexed token);
    event RBACSet(address indexed rbac);

    // Storage gap for future upgrades (50 slots = ~1600 bytes)
    uint256[50] private __gap;

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initialize the vault (replaces constructor for upgradeable contracts)
     * @param _token The ERC20 token address
     * @param _rbac The RBAC contract address
     * @param _owner The owner address
     */
    function initialize(address _token, address _rbac, address _owner) public initializer {
        if (_token == address(0) || _rbac == address(0) || _owner == address(0)) {
            revert Errors.ZeroAddress();
        }

        __UUPSUpgradeable_init();
        __Ownable_init(_owner);
        __ReentrancyGuard_init();

        token = IERC20(_token);
        rbac = RBAC(_rbac);
    }

    /**
     * @notice Deposit tokens into the vault
     * @param amount Amount of tokens to deposit
     */
    function deposit(uint256 amount) external nonReentrant {
        if (amount == 0) {
            revert Errors.ZeroAmount();
        }

        token.safeTransferFrom(msg.sender, address(this), amount);
        balances[msg.sender] += amount;

        emit Deposited(msg.sender, amount);
    }

    /**
     * @notice Withdraw tokens from the vault (requires MANAGER_ROLE or higher)
     * @param amount Amount of tokens to withdraw
     */
    function withdraw(uint256 amount) external nonReentrant {
        if (amount == 0) {
            revert Errors.ZeroAmount();
        }

        // Check RBAC permission
        if (!rbac.hasRole(Constants.MANAGER_ROLE, msg.sender)) {
            revert Errors.UnauthorizedRole(Constants.MANAGER_ROLE);
        }

        if (balances[msg.sender] < amount) {
            revert Errors.InsufficientVaultBalance(amount, balances[msg.sender]);
        }

        balances[msg.sender] -= amount;
        token.safeTransfer(msg.sender, amount);

        emit Withdrawn(msg.sender, amount);
    }

    /**
     * @notice Get balance of a user
     * @param user Address of the user
     * @return Balance amount
     */
    function getBalance(address user) external view returns (uint256) {
        return balances[user];
    }

    /**
     * @notice Update token address (only owner)
     * @param _token New token address
     */
    function setToken(address _token) external onlyOwner {
        if (_token == address(0)) {
            revert Errors.ZeroAddress();
        }
        token = IERC20(_token);
        emit TokenSet(_token);
    }

    /**
     * @notice Update RBAC address (only owner)
     * @param _rbac New RBAC address
     */
    function setRBAC(address _rbac) external onlyOwner {
        if (_rbac == address(0)) {
            revert Errors.ZeroAddress();
        }
        rbac = RBAC(_rbac);
        emit RBACSet(_rbac);
    }

    /**
     * @notice Authorize upgrade (only owner)
     * @param newImplementation Address of new implementation
     */
    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}
}

