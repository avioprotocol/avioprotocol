// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test, Vm} from "forge-std/Test.sol";
import {AvioLaunchpad} from "../src/AvioLaunchpad.sol";
import {LaunchToken} from "../src/LaunchToken.sol";
import {IUniswapV2Factory, IUniswapV2Pair, IWETH} from "../src/interfaces/IUniswapV2.sol";

/// Tries to re-enter the launchpad when it receives the launch fee.
contract ReentrantRecipient {
    AvioLaunchpad public pad;
    bool public tried;
    function setPad(AvioLaunchpad p) external { pad = p; }
    receive() external payable {
        if (!tried) {
            tried = true;
            pad.launch{value: 1 ether}("Again", "AGN", 500, 0, "");
        }
    }
}

contract RejectingRecipient {
    receive() external payable { revert("no"); }
}

/// Runs against a fork of Ink mainnet and its real Uniswap V2 factory.
contract AvioLaunchpadForkTest is Test {
    IUniswapV2Factory constant FACTORY = IUniswapV2Factory(0xfe57A6BA1951F69aE2Ed4abe23e0f095DF500C04);
    IWETH constant WETH = IWETH(0x4200000000000000000000000000000000000006);
    address constant DEAD = 0x000000000000000000000000000000000000dEaD;

    AvioLaunchpad pad;
    address owner = makeAddr("owner");
    address treasury = makeAddr("treasury");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");

    uint256 constant FEE = 0.001 ether;
    uint256 constant MIN_LIQ = 0.01 ether;
    uint256 constant TF = 500; // 5% trading fee in most tests

    function setUp() public {
        vm.createSelectFork(vm.envOr("INK_RPC_URL", string("https://rpc-gel.inkonchain.com")));
        // Well-known test addresses carry EIP-7702 "sweeper" code on Ink mainnet: clear it.
        address[4] memory actors = [owner, treasury, alice, bob];
        for (uint256 i; i < actors.length; ++i) vm.etch(actors[i], "");
        pad = new AvioLaunchpad(FACTORY, WETH, owner, treasury, FEE, MIN_LIQ);
        vm.deal(alice, 100 ether);
        vm.deal(bob, 100 ether);
    }

    // ---------- helpers ----------

    function _reserves(address token, address pair) internal view returns (uint256 tokenRes, uint256 ethRes) {
        (uint112 r0, uint112 r1,) = IUniswapV2Pair(pair).getReserves();
        (tokenRes, ethRes) = IUniswapV2Pair(pair).token0() == token ? (uint256(r0), uint256(r1)) : (uint256(r1), uint256(r0));
    }

    function _out(uint256 amountIn, uint256 resIn, uint256 resOut) internal pure returns (uint256) {
        uint256 x = amountIn * 997;
        return (x * resOut) / (resIn * 1000 + x);
    }

    /// Buy through the pair directly, like any router would. Returns what the buyer actually received.
    function _buy(address who, address token, address pair, uint256 ethIn) internal returns (uint256 got) {
        (uint256 tRes, uint256 eRes) = _reserves(token, pair);
        uint256 out = _out(ethIn, eRes, tRes);
        uint256 before = LaunchToken(payable(token)).balanceOf(who);
        vm.startPrank(who);
        WETH.deposit{value: ethIn}();
        WETH.transfer(pair, ethIn);
        bool t0 = IUniswapV2Pair(pair).token0() == token;
        IUniswapV2Pair(pair).swap(t0 ? out : 0, t0 ? 0 : out, who, "");
        vm.stopPrank();
        got = LaunchToken(payable(token)).balanceOf(who) - before;
    }

    /// Sell the way fee-on-transfer-aware routers do: send, then price what the pair actually got.
    function _sell(address who, address token, address pair, uint256 tokensIn) internal returns (uint256 out) {
        vm.startPrank(who);
        LaunchToken(payable(token)).transfer(pair, tokensIn);
        (uint256 tRes, uint256 eRes) = _reserves(token, pair);
        uint256 inPair = LaunchToken(payable(token)).balanceOf(pair) - tRes;
        out = _out(inPair, tRes, eRes);
        bool t0 = IUniswapV2Pair(pair).token0() == token;
        IUniswapV2Pair(pair).swap(t0 ? 0 : out, t0 ? out : 0, who, "");
        vm.stopPrank();
    }

    // ---------- the happy path ----------

    function test_launch_opensPoolWithAllSupplyAndBurnsLp() public {
        uint256 liq = 1 ether;
        uint256 treasuryBefore = treasury.balance;
        vm.prank(alice);
        (address token, address pair) = pad.launch{value: FEE + liq}("Rocket", "RKT", TF, 0, "");

        assertEq(FACTORY.getPair(token, address(WETH)), pair, "pair registered on the real factory");
        LaunchToken t = LaunchToken(payable(token));
        assertEq(t.name(), "Rocket");
        assertEq(t.symbol(), "RKT");
        assertEq(t.totalSupply(), pad.TOKEN_SUPPLY());
        assertEq(t.creator(), alice);

        (uint256 tRes, uint256 eRes) = _reserves(token, pair);
        assertEq(tRes, pad.TOKEN_SUPPLY(), "whole supply in the pool");
        assertEq(eRes, liq, "all pool ETH in the pool");
        assertEq(t.balanceOf(address(pad)), 0, "launchpad keeps no tokens");
        assertEq(address(pad).balance, 0, "launchpad keeps no ETH");
        assertEq(WETH.balanceOf(address(pad)), 0, "launchpad keeps no WETH");

        uint256 lpTotal = IUniswapV2Pair(pair).totalSupply();
        assertEq(IUniswapV2Pair(pair).balanceOf(DEAD), lpTotal - 1000, "all LP burned (minus Uniswap's own 1000 locked at 0x0)");
        assertEq(IUniswapV2Pair(pair).balanceOf(address(pad)), 0);
        assertEq(IUniswapV2Pair(pair).balanceOf(alice), 0);
        assertEq(treasury.balance - treasuryBefore, FEE, "fee paid");

        assertEq(pad.launchCount(), 1);
        AvioLaunchpad.Launch memory l = pad.launchAt(0);
        assertEq(l.token, token);
        assertEq(l.pair, pair);
        assertEq(l.creator, alice);
        assertEq(pad.launchIndexPlusOne(token), 1);
    }

    function test_launch_withDevBuy_sendsTokensToCreator() public {
        uint256 liq = 2 ether;
        uint256 dev = 0.5 ether; // the maximum: a quarter of the pool ETH
        vm.prank(alice);
        (address token, address pair) = pad.launch{value: FEE + liq + dev}("Dev", "DEV", TF, dev, "");
        uint256 gross = _out(dev, liq, pad.TOKEN_SUPPLY());
        uint256 fee = gross * TF / 10_000;
        assertEq(LaunchToken(payable(token)).balanceOf(alice), gross - fee, "creator got the pool price, minus the trading fee");
        assertEq(LaunchToken(payable(token)).balanceOf(token), fee, "fee collected in the token contract");
        assertLt(gross, pad.TOKEN_SUPPLY() / 5, "under 20% of supply");
        (uint256 tRes, uint256 eRes) = _reserves(token, pair);
        assertEq(eRes, liq + dev);
        assertEq(tRes, pad.TOKEN_SUPPLY() - gross);
        assertEq(address(pad).balance, 0);
    }

    function test_tradersCanBuyAndSell() public {
        vm.prank(alice);
        (address token, address pair) = pad.launch{value: FEE + 1 ether}("Trade", "TRD", TF, 0, "");
        uint256 got = _buy(bob, token, pair, 0.1 ether);
        assertGt(got, 0);
        assertEq(LaunchToken(payable(token)).balanceOf(bob), got);
        uint256 ethBefore = WETH.balanceOf(bob);
        uint256 back = _sell(bob, token, pair, got);
        assertEq(WETH.balanceOf(bob) - ethBefore, back);
        assertLt(back, 0.1 ether);
        assertGt(back, 0.088 ether, "round trip loses about 2 x (5% fee + 0.3% pool fee)");
    }

    function test_launchedTokenHasNoAdminSurface() public {
        vm.prank(alice);
        (address token,) = pad.launch{value: FEE + 1 ether}("Plain", "PLN", TF, 0, "");
        // none of the usual admin selectors exist on the token
        bytes4[6] memory sels = [bytes4(keccak256("mint(address,uint256)")), bytes4(keccak256("owner()")),
            bytes4(keccak256("pause()")), bytes4(keccak256("burn(uint256)")),
            bytes4(keccak256("blacklist(address)")), bytes4(keccak256("upgradeTo(address)"))];
        for (uint256 i; i < sels.length; ++i) {
            (bool ok,) = token.call(abi.encodeWithSelector(sels[i], alice, 1));
            assertFalse(ok);
        }
    }

    // ---------- logos ----------

    function _png(uint256 n) internal pure returns (bytes memory b) {
        b = new bytes(n);
        b[0] = 0x89; b[1] = 0x50; b[2] = 0x4E; b[3] = 0x47;
        for (uint256 i = 4; i < n; ++i) b[i] = bytes1(uint8(i));
    }

    function test_logo_isEmittedAndFlagged() public {
        bytes memory logo = _png(5000);
        vm.recordLogs();
        vm.prank(alice);
        (address token,) = pad.launch{value: FEE + 1 ether}("Logo", "LGO", TF, 0, logo);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        bytes32 sig = keccak256("TokenLogo(address,bytes)");
        bool found;
        for (uint256 i; i < logs.length; ++i) {
            if (logs[i].emitter == address(pad) && logs[i].topics[0] == sig) {
                assertEq(address(uint160(uint256(logs[i].topics[1]))), token);
                assertEq(abi.decode(logs[i].data, (bytes)), logo);
                found = true;
            }
        }
        assertTrue(found, "TokenLogo emitted");
        AvioLaunchpad.Launch memory l = pad.launchAt(0);
        assertTrue(l.hasLogo);
        assertEq(l.launchBlock, block.number);
    }

    function test_logo_acceptsJpegGifWebp() public {
        bytes memory jpg = _png(100); jpg[0] = 0xFF; jpg[1] = 0xD8; jpg[2] = 0xFF; jpg[3] = 0xE0;
        bytes memory gif = _png(100); gif[0] = 0x47; gif[1] = 0x49; gif[2] = 0x46; gif[3] = 0x38;
        bytes memory webp = _png(100);
        webp[0] = 0x52; webp[1] = 0x49; webp[2] = 0x46; webp[3] = 0x46; webp[8] = 0x57; webp[9] = 0x45; webp[10] = 0x42; webp[11] = 0x50;
        vm.startPrank(alice);
        pad.launch{value: FEE + 0.1 ether}("J", "J", TF, 0, jpg);
        pad.launch{value: FEE + 0.1 ether}("G", "G", TF, 0, gif);
        pad.launch{value: FEE + 0.1 ether}("W", "W", TF, 0, webp);
        vm.stopPrank();
        assertEq(pad.launchCount(), 3);
    }

    function test_logo_rejectsSvgOversizeAndJunk() public {
        vm.startPrank(alice);
        vm.expectRevert(AvioLaunchpad.BadLogo.selector);
        pad.launch{value: FEE + 1 ether}("S", "S", TF, 0, bytes("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"));
        vm.expectRevert(AvioLaunchpad.BadLogo.selector);
        pad.launch{value: FEE + 1 ether}("S", "S", TF, 0, _png(24_001));
        vm.expectRevert(AvioLaunchpad.BadLogo.selector);
        pad.launch{value: FEE + 1 ether}("S", "S", TF, 0, hex"89504e47");
        vm.stopPrank();
        // the maximum size is fine
        vm.prank(alice);
        pad.launch{value: FEE + 1 ether}("Max", "MAX", TF, 0, _png(24_000));
        assertTrue(pad.launchAt(0).hasLogo);
    }

    function test_noLogo_isFine() public {
        vm.prank(alice);
        pad.launch{value: FEE + 1 ether}("Bare", "BARE", TF, 0, "");
        assertFalse(pad.launchAt(0).hasLogo);
    }

    // ---------- attacks ----------

    function test_precreatedEmptyPair_isReused() public {
        // An attacker predicts the next token address and creates its pair first.
        address predicted = vm.computeCreateAddress(address(pad), vm.getNonce(address(pad)));
        address early = FACTORY.createPair(predicted, address(WETH));
        // ...and donates WETH to skew the opening price.
        vm.startPrank(bob);
        WETH.deposit{value: 1 ether}();
        WETH.transfer(early, 1 ether);
        vm.stopPrank();

        vm.prank(alice);
        (address token, address pair) = pad.launch{value: FEE + 1 ether}("Front", "FRN", TF, 0, "");
        assertEq(token, predicted);
        assertEq(pair, early, "the pre-created pair is used");
        (uint256 tRes, uint256 eRes) = _reserves(token, pair);
        assertEq(tRes, pad.TOKEN_SUPPLY());
        assertEq(eRes, 2 ether, "the donation only deepens the pool, and its LP share is burned too");
        assertEq(IUniswapV2Pair(pair).balanceOf(bob), 0, "the attacker gets no LP");
    }

    function test_feeRecipientCannotReenter() public {
        ReentrantRecipient r = new ReentrantRecipient();
        r.setPad(pad);
        vm.deal(address(r), 10 ether);
        vm.prank(owner);
        pad.setFeeRecipient(address(r));
        vm.prank(alice);
        vm.expectRevert(AvioLaunchpad.FeeTransferFailed.selector);
        pad.launch{value: FEE + 1 ether}("Re", "RE", TF, 0, "");
    }

    function test_rejectingFeeRecipient_revertsLaunch() public {
        RejectingRecipient r = new RejectingRecipient();
        vm.prank(owner);
        pad.setFeeRecipient(address(r));
        vm.prank(alice);
        vm.expectRevert(AvioLaunchpad.FeeTransferFailed.selector);
        pad.launch{value: FEE + 1 ether}("X", "X", TF, 0, "");
    }

    // ---------- input checks ----------

    function test_rejects_badInput() public {
        vm.startPrank(alice);
        vm.expectRevert(AvioLaunchpad.BadName.selector);
        pad.launch{value: 1 ether}("", "A", TF, 0, "");
        vm.expectRevert(AvioLaunchpad.BadName.selector);
        pad.launch{value: 1 ether}("123456789012345678901234567890123", "A", TF, 0, "");
        vm.expectRevert(AvioLaunchpad.BadSymbol.selector);
        pad.launch{value: 1 ether}("A", "", TF, 0, "");
        vm.expectRevert(AvioLaunchpad.BadSymbol.selector);
        pad.launch{value: 1 ether}("A", "1234567890123", TF, 0, "");
        vm.expectRevert(AvioLaunchpad.NotEnoughEth.selector);
        pad.launch{value: FEE - 1}("A", "A", TF, 0, "");
        vm.expectRevert(AvioLaunchpad.LiquidityTooLow.selector);
        pad.launch{value: FEE}("A", "A", TF, 0, "");
        vm.expectRevert(AvioLaunchpad.LiquidityTooLow.selector);
        pad.launch{value: FEE + MIN_LIQ - 1}("A", "A", TF, 0, "");
        vm.expectRevert(AvioLaunchpad.DevBuyTooLarge.selector);
        pad.launch{value: FEE + 1 ether + 0.26 ether}("A", "A", TF, 0.26 ether, "");
        vm.stopPrank();
    }

    function test_cannotSendEthDirectly() public {
        vm.prank(alice);
        (bool ok,) = address(pad).call{value: 1 ether}("");
        assertFalse(ok);
    }

    // ---------- owner powers are capped ----------

    function test_ownerSettings_capped_andOnlyOwner() public {
        vm.prank(alice);
        vm.expectRevert();
        pad.setLaunchFee(0);

        vm.startPrank(owner);
        vm.expectRevert(AvioLaunchpad.FeeTooHigh.selector);
        pad.setLaunchFee(0.05 ether + 1);
        vm.expectRevert(AvioLaunchpad.MinLiquidityTooHigh.selector);
        pad.setMinLiquidity(10 ether + 1);
        vm.expectRevert(AvioLaunchpad.ZeroAddress.selector);
        pad.setFeeRecipient(address(0));
        pad.setLaunchFee(0);
        vm.stopPrank();

        // with no fee, every wei goes to the pool
        vm.prank(alice);
        (address token, address pair) = pad.launch{value: 1 ether}("Free", "FRE", TF, 0, "");
        (, uint256 eRes) = _reserves(token, pair);
        assertEq(eRes, 1 ether);
    }

    function test_ownershipTransferIsTwoStep() public {
        vm.prank(owner);
        pad.transferOwnership(bob);
        assertEq(pad.owner(), owner);
        vm.prank(bob);
        pad.acceptOwnership();
        assertEq(pad.owner(), bob);
    }

    function test_recentLaunches_newestFirst() public {
        vm.startPrank(alice);
        (address a,) = pad.launch{value: FEE + 0.1 ether}("A", "A", TF, 0, "");
        (address b,) = pad.launch{value: FEE + 0.1 ether}("B", "B", TF, 0, "");
        (address c,) = pad.launch{value: FEE + 0.1 ether}("C", "C", TF, 0, "");
        vm.stopPrank();
        AvioLaunchpad.Launch[] memory page = pad.recentLaunches(0, 2);
        assertEq(page.length, 2);
        assertEq(page[0].token, c);
        assertEq(page[1].token, b);
        page = pad.recentLaunches(2, 10);
        assertEq(page.length, 1);
        assertEq(page[0].token, a);
        assertEq(pad.recentLaunches(5, 10).length, 0);
    }

    function testFuzz_launch_accounting(uint96 liqRaw, uint96 devRaw) public {
        uint256 liq = bound(uint256(liqRaw), MIN_LIQ, 50 ether);
        uint256 dev = bound(uint256(devRaw), 0, liq / 4);
        vm.deal(alice, liq + dev + FEE);
        vm.prank(alice);
        (address token, address pair) = pad.launch{value: FEE + liq + dev}("Fuzz", "FZZ", TF, dev, "");
        (uint256 tRes, uint256 eRes) = _reserves(token, pair);
        assertEq(eRes, liq + dev);
        assertEq(tRes + LaunchToken(payable(token)).balanceOf(alice) + LaunchToken(payable(token)).balanceOf(token), pad.TOKEN_SUPPLY());
        assertEq(address(pad).balance, 0);
        assertEq(alice.balance, 0);
    }
}
