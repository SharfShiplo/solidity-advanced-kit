// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

/**
 * @title BitMap
 * @notice Gas-efficient bitmap library for tracking boolean states
 * @dev Uses uint256 to store 256 boolean values, saving significant gas
 */
library BitMap {
    struct Map {
        mapping(uint256 => uint256) _data;
    }

    /**
     * @notice Get the value at a given index
     * @param map The bitmap map
     * @param index The index to check (0-indexed)
     * @return Whether the bit is set
     */
    function get(Map storage map, uint256 index) internal view returns (bool) {
        uint256 bucket = index >> 8; // index / 256
        uint256 mask = 1 << (index & 0xff); // index % 256
        return (map._data[bucket] & mask) != 0;
    }

    /**
     * @notice Set the value at a given index to true
     * @param map The bitmap map
     * @param index The index to set (0-indexed)
     */
    function set(Map storage map, uint256 index) internal {
        uint256 bucket = index >> 8; // index / 256
        uint256 mask = 1 << (index & 0xff); // index % 256
        map._data[bucket] |= mask;
    }

    /**
     * @notice Unset the value at a given index (set to false)
     * @param map The bitmap map
     * @param index The index to unset (0-indexed)
     */
    function unset(Map storage map, uint256 index) internal {
        uint256 bucket = index >> 8; // index / 256
        uint256 mask = 1 << (index & 0xff); // index % 256
        map._data[bucket] &= ~mask;
    }

    /**
     * @notice Toggle the value at a given index
     * @param map The bitmap map
     * @param index The index to toggle (0-indexed)
     */
    function toggle(Map storage map, uint256 index) internal {
        uint256 bucket = index >> 8; // index / 256
        uint256 mask = 1 << (index & 0xff); // index % 256
        map._data[bucket] ^= mask;
    }
}

