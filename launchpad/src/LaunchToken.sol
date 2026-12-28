// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title LaunchToken
/// @notice A plain, fixed-supply ERC-20 created by the Avio Launchpad.
/// @dev The whole supply is minted once, to the launchpad, in the constructor. There is no owner, no mint,
///      no burn function, no pause, no blacklist, no transfer fee and no upgrade path. The creator's trading
///      fee lives in the Uniswap V4 pool, not in the token.
contract LaunchToken is ERC20 {
    /// @notice The wallet that launched this token through the launchpad.
    address public immutable creator;

    constructor(string memory name_, string memory symbol_, uint256 supply_, address creator_) ERC20(name_, symbol_) {
        creator = creator_;
        _mint(msg.sender, supply_);
    }
}
