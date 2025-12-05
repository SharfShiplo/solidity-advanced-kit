// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Burnable} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Errors} from "../utils/Errors.sol";
import {Constants} from "../utils/Constants.sol";

/**
 * @title AdvancedERC20
 * @notice Gas-optimized ERC20 token with RBAC-controlled minting/burning
 * @dev Optimizations:
 *      - Packed storage variables
 *      - Immutable parameters
 *      - Custom errors instead of strings
 *      - Minimal inheritance
 *      - Efficient event emissions
 */
contract AdvancedERC20 is ERC20, ERC20Burnable, AccessControl {
    // Packed storage: uint128 + uint128 = single storage slot
    struct TokenLimits {
        uint128 maxSupply; // Maximum total supply
        uint128 mintedSupply; // Current minted supply (for tracking)
    }

    TokenLimits private _limits;

    // Immutable parameters (stored in bytecode, not storage)
    address public immutable rbacContract;

    // Events (optimized: indexed parameters where useful)
    event Mint(address indexed to, uint256 amount);
    event MaxSupplyUpdated(uint256 oldMax, uint256 newMax);

    /**
     * @notice Constructor
     * @param name Token name
     * @param symbol Token symbol
     * @param rbac Address of RBAC contract
     * @param initialSupply Initial supply to mint to deployer
     */
    constructor(
        string memory name,
        string memory symbol,
        address rbac,
        uint256 initialSupply
    ) ERC20(name, symbol) {
        if (rbac == address(0)) {
            revert Errors.ZeroAddress();
        }

        rbacContract = rbac;
        _limits.maxSupply = uint128(Constants.MAX_SUPPLY);
        _limits.mintedSupply = 0;

        // Grant minter and burner roles to RBAC contract
        _grantRole(Constants.MINTER_ROLE, rbac);
        _grantRole(Constants.BURNER_ROLE, rbac);

        // Mint initial supply if provided
        if (initialSupply > 0) {
            _mint(msg.sender, initialSupply);
            _limits.mintedSupply = uint128(initialSupply);
        }
    }

    /**
     * @notice Mint tokens (only RBAC-authorized roles)
     * @param to Address to mint to
     * @param amount Amount to mint
     */
    function mint(address to, uint256 amount) public onlyRole(Constants.MINTER_ROLE) {
        if (to == address(0)) {
            revert Errors.ZeroAddress();
        }
        if (amount == 0) {
            revert Errors.ZeroAmount();
        }

        uint256 newSupply = totalSupply() + amount;
        if (newSupply > _limits.maxSupply) {
            revert Errors.MintLimitExceeded(amount, _limits.maxSupply);
        }

        _mint(to, amount);
        _limits.mintedSupply = uint128(newSupply);
        emit Mint(to, amount);
    }

    /**
     * @notice Burn tokens (only RBAC-authorized roles)
     * @param from Address to burn from
     * @param amount Amount to burn
     */
    function burnFrom(address from, uint256 amount) public override onlyRole(Constants.BURNER_ROLE) {
        super.burnFrom(from, amount);
    }

    /**
     * @notice Update max supply (only admin)
     * @param newMaxSupply New maximum supply
     */
    function setMaxSupply(uint256 newMaxSupply) public onlyRole(Constants.ADMIN_ROLE) {
        uint256 oldMax = _limits.maxSupply;
        if (newMaxSupply < totalSupply()) {
            revert Errors.MintLimitExceeded(totalSupply(), newMaxSupply);
        }
        _limits.maxSupply = uint128(newMaxSupply);
        emit MaxSupplyUpdated(oldMax, newMaxSupply);
    }

    /**
     * @notice Get max supply
     * @return Maximum supply limit
     */
    function maxSupply() public view returns (uint256) {
        return _limits.maxSupply;
    }

    /**
     * @notice Get current minted supply
     * @return Current minted supply
     */
    function mintedSupply() public view returns (uint256) {
        return _limits.mintedSupply;
    }

    /**
     * @notice Override supportsInterface for AccessControl
     */
    function supportsInterface(
        bytes4 interfaceId
    ) public view virtual override(AccessControl) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}

