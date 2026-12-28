// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {AvioLaunchpad} from "../src/AvioLaunchpad.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";

/// Deploys AvioLaunchpad (Uniswap V4). The launchpad is also its pools' hook, so its address must carry the
/// beforeInitialize permission in its lowest 14 bits; the script mines a CREATE2 salt for that.
/// Settings come from environment variables:
///   OWNER          (required) wallet that can change the fee settings (prefer a multisig)
///   FEE_RECIPIENT  (default: OWNER) where launch fees and the 0.4% platform share go
///   LAUNCH_FEE     (default: 0.001 ether, max 0.05 ether)
///   MIN_LIQUIDITY  (default: 0.01 ether, max 10 ether)
///   POOL_MANAGER   (default on Ink mainnet: Uniswap V4 PoolManager)
/// Sign with your own wallet, e.g. `--account deployer` (a cast keystore). Never put a private key in a file.
contract Deploy is Script {
    address constant INK_POOL_MANAGER = 0x360E68faCcca8cA495c1B759Fd9EEe466db9FB32;
    uint160 constant FLAG_MASK = (1 << 14) - 1;
    uint160 constant BEFORE_INITIALIZE_FLAG = 1 << 13;

    function run() external returns (AvioLaunchpad pad) {
        address owner = vm.envAddress("OWNER");
        address recipient = vm.envOr("FEE_RECIPIENT", owner);
        uint256 fee = vm.envOr("LAUNCH_FEE", uint256(0.001 ether));
        uint256 minLiq = vm.envOr("MIN_LIQUIDITY", uint256(0.01 ether));
        address pm = vm.envOr("POOL_MANAGER", block.chainid == 57073 ? INK_POOL_MANAGER : address(0));
        require(pm != address(0) && pm.code.length > 0, "Set POOL_MANAGER: no Uniswap V4 PoolManager known here");

        bytes memory args = abi.encode(IPoolManager(pm), owner, recipient, fee, minLiq);
        bytes32 initHash = keccak256(abi.encodePacked(type(AvioLaunchpad).creationCode, args));
        bytes32 salt;
        address predicted;
        for (uint256 i; i < 1_000_000; ++i) {
            salt = bytes32(i);
            predicted = vm.computeCreate2Address(salt, initHash);
            if (uint160(predicted) & FLAG_MASK == BEFORE_INITIALIZE_FLAG && predicted.code.length == 0) break;
        }
        require(uint160(predicted) & FLAG_MASK == BEFORE_INITIALIZE_FLAG, "no salt found");

        vm.startBroadcast();
        pad = new AvioLaunchpad{salt: salt}(IPoolManager(pm), owner, recipient, fee, minLiq);
        vm.stopBroadcast();
        require(address(pad) == predicted, "unexpected address");

        console2.log("AvioLaunchpad", address(pad));
        console2.log("salt", uint256(salt));
        console2.log("chain", block.chainid);
        console2.log("owner", owner);
    }
}
