// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {AvioLaunchpad} from "../src/AvioLaunchpad.sol";
import {IUniswapV2Factory, IWETH} from "../src/interfaces/IUniswapV2.sol";

/// Deploys AvioLaunchpad. Settings come from environment variables:
///   OWNER          (required) wallet that can change the fee settings
///   FEE_RECIPIENT  (default: OWNER) where launch fees go
///   LAUNCH_FEE     (default: 0.001 ether, max 0.05 ether)
///   MIN_LIQUIDITY  (default: 0.01 ether, max 10 ether)
///   DEX_FACTORY    (default on Ink mainnet: Uniswap V2 factory)
///   WETH           (default: 0x4200…0006, WETH on Ink)
/// Sign with your own wallet, e.g. `--account deployer` (a cast keystore). Never put a private key in a file.
contract Deploy is Script {
    address constant INK_UNISWAP_V2_FACTORY = 0xfe57A6BA1951F69aE2Ed4abe23e0f095DF500C04;
    address constant INK_WETH = 0x4200000000000000000000000000000000000006;

    function run() external returns (AvioLaunchpad pad) {
        address owner = vm.envAddress("OWNER");
        address recipient = vm.envOr("FEE_RECIPIENT", owner);
        uint256 fee = vm.envOr("LAUNCH_FEE", uint256(0.001 ether));
        uint256 minLiq = vm.envOr("MIN_LIQUIDITY", uint256(0.01 ether));
        address factory = vm.envOr("DEX_FACTORY", block.chainid == 57073 ? INK_UNISWAP_V2_FACTORY : address(0));
        address weth = vm.envOr("WETH", INK_WETH);
        require(factory != address(0), "Set DEX_FACTORY: no Uniswap V2 factory is known for this chain");
        require(factory.code.length > 0 && weth.code.length > 0, "DEX_FACTORY or WETH has no code on this chain");

        vm.startBroadcast();
        pad = new AvioLaunchpad(IUniswapV2Factory(factory), IWETH(weth), owner, recipient, fee, minLiq);
        vm.stopBroadcast();

        console2.log("AvioLaunchpad", address(pad));
        console2.log("chain", block.chainid);
        console2.log("owner", owner);
        console2.log("launch fee (wei)", fee);
    }
}
