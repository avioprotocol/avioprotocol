// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {AvioLaunchpad} from "../src/AvioLaunchpad.sol";
import {LaunchToken} from "../src/LaunchToken.sol";
import {IUniswapV2Factory, IUniswapV2Pair, IWETH} from "../src/interfaces/IUniswapV2.sol";

/// A creator wallet that can refuse ETH, or try to re-enter the token when paid.
contract CreatorWallet {
    AvioLaunchpad public pad;
    bool public accept = true;
    bool public reenter;
    address public token;
    address public pair;
    constructor(AvioLaunchpad p) { pad = p; }
    function setAccept(bool a) external { accept = a; }
    function setReenter(bool r) external { reenter = r; }
    function launch(uint256 feeBps) external payable returns (address t, address p) {
        (t, p) = pad.launch{value: msg.value}("Creator", "CRT", feeBps, 0, "");
        token = t; pair = p;
    }
    function claim() external { LaunchToken(payable(token)).claimEth(); }
    receive() external payable {
        if (!accept) revert("no ETH");
        if (reenter) LaunchToken(payable(token)).transfer(pair, 1); // a tiny sell from inside the payout
    }
}

contract RejectEth {
    receive() external payable { revert("no"); }
}

/// Trading-fee tests, on a fork of Ink mainnet with its real Uniswap V2 factory.
contract LaunchTokenFeeTest is Test {
    IUniswapV2Factory constant FACTORY = IUniswapV2Factory(0xfe57A6BA1951F69aE2Ed4abe23e0f095DF500C04);
    IWETH constant WETH = IWETH(0x4200000000000000000000000000000000000006);

    AvioLaunchpad pad;
    address owner = makeAddr("owner");
    address treasury = makeAddr("treasury");
    address alice = makeAddr("alice"); // creator
    address bob = makeAddr("bob");     // trader
    address carol = makeAddr("carol");
    uint256 constant FEE = 0.001 ether;
    uint256 constant SUPPLY = 1_000_000_000 ether;

    function setUp() public {
        vm.createSelectFork(vm.envOr("INK_RPC_URL", string("https://rpc-gel.inkonchain.com")));
        // Well-known test addresses carry EIP-7702 "sweeper" code on Ink mainnet: clear it.
        address[5] memory actors = [owner, treasury, alice, bob, carol];
        for (uint256 i; i < actors.length; ++i) vm.etch(actors[i], "");
        pad = new AvioLaunchpad(FACTORY, WETH, owner, treasury, FEE, 0.01 ether);
        vm.deal(alice, 100 ether);
        vm.deal(bob, 100 ether);
    }

    function _launch(uint256 feeBps) internal returns (LaunchToken t, address pair) {
        vm.prank(alice);
        (address a, address p) = pad.launch{value: FEE + 1 ether}("Fee", "FEE", feeBps, 0, "");
        return (LaunchToken(payable(a)), p);
    }

    function _reserves(LaunchToken t, address pair) internal view returns (uint256 tRes, uint256 eRes) {
        (uint112 r0, uint112 r1,) = IUniswapV2Pair(pair).getReserves();
        (tRes, eRes) = IUniswapV2Pair(pair).token0() == address(t) ? (uint256(r0), uint256(r1)) : (uint256(r1), uint256(r0));
    }

    function _out(uint256 x, uint256 rIn, uint256 rOut) internal pure returns (uint256) {
        return (x * 997 * rOut) / (rIn * 1000 + x * 997);
    }

    function _buy(address who, LaunchToken t, address pair, uint256 ethIn) internal returns (uint256 gross, uint256 got) {
        (uint256 tRes, uint256 eRes) = _reserves(t, pair);
        gross = _out(ethIn, eRes, tRes);
        uint256 before = t.balanceOf(who);
        vm.startPrank(who);
        WETH.deposit{value: ethIn}();
        WETH.transfer(pair, ethIn);
        bool t0 = IUniswapV2Pair(pair).token0() == address(t);
        IUniswapV2Pair(pair).swap(t0 ? gross : 0, t0 ? 0 : gross, who, "");
        vm.stopPrank();
        got = t.balanceOf(who) - before;
    }

    function _sell(address who, LaunchToken t, address pair, uint256 amount) internal returns (uint256 ethOut) {
        vm.startPrank(who);
        t.transfer(pair, amount);
        (uint256 tRes, uint256 eRes) = _reserves(t, pair);
        ethOut = _out(t.balanceOf(pair) - tRes, tRes, eRes);
        bool t0 = IUniswapV2Pair(pair).token0() == address(t);
        IUniswapV2Pair(pair).swap(t0 ? 0 : ethOut, t0 ? ethOut : 0, who, "");
        vm.stopPrank();
    }

    // ---------- settings ----------

    function test_feeBounds() public {
        vm.startPrank(alice);
        vm.expectRevert(AvioLaunchpad.BadTradeFee.selector);
        pad.launch{value: FEE + 1 ether}("A", "A", 99, 0, "");
        vm.expectRevert(AvioLaunchpad.BadTradeFee.selector);
        pad.launch{value: FEE + 1 ether}("A", "A", 1001, 0, "");
        (address lo,) = pad.launch{value: FEE + 1 ether}("Lo", "LO", 100, 0, "");
        (address hi,) = pad.launch{value: FEE + 1 ether}("Hi", "HI", 1000, 0, "");
        vm.stopPrank();
        assertEq(LaunchToken(payable(lo)).feeBps(), 100);
        assertEq(LaunchToken(payable(hi)).feeBps(), 1000);
        assertEq(pad.launchAt(1).feeBps, 1000);
    }

    function test_setPair_onlyOnce_onlyLaunchpad() public {
        (LaunchToken t,) = _launch(500);
        vm.expectRevert(LaunchToken.OnlyLaunchpad.selector);
        t.setPair(bob);
        vm.prank(address(pad));
        vm.expectRevert(LaunchToken.PairAlreadySet.selector);
        t.setPair(bob);
    }

    // ---------- where the fee applies ----------

    function test_buy_takesFeeInTokens() public {
        (LaunchToken t, address pair) = _launch(500);
        (uint256 gross, uint256 got) = _buy(bob, t, pair, 0.1 ether);
        uint256 fee = gross * 500 / 10_000;
        assertEq(got, gross - fee);
        assertEq(t.balanceOf(address(t)), fee);
    }

    function test_walletTransfers_areFree() public {
        (LaunchToken t, address pair) = _launch(1000);
        (, uint256 got) = _buy(bob, t, pair, 0.1 ether);
        uint256 collected = t.balanceOf(address(t));
        vm.prank(bob);
        t.transfer(carol, got);
        assertEq(t.balanceOf(carol), got, "no fee between wallets");
        assertEq(t.balanceOf(address(t)), collected);
    }

    function test_sell_takesFee_andPaysEthSplit() public {
        uint256 feeBps = 500;
        (LaunchToken t, address pair) = _launch(feeBps);
        (, uint256 got) = _buy(bob, t, pair, 0.5 ether); // collects well over the swap threshold
        uint256 collected = t.balanceOf(address(t));
        assertGt(collected, SUPPLY / 2000);

        uint256 aliceBefore = alice.balance;
        uint256 treasuryBefore = treasury.balance;
        uint256 sold = got / 2;
        _sell(bob, t, pair, sold);

        uint256 creatorEth = alice.balance - aliceBefore;
        uint256 platformEth = treasury.balance - treasuryBefore;
        assertGt(creatorEth, 0, "creator paid in ETH");
        assertGt(platformEth, 0, "platform paid in ETH");
        // platform gets 0.4 of the 5 points, the creator 4.6
        assertApproxEqAbs(platformEth * feeBps, (creatorEth + platformEth) * 40, feeBps, "0.4% of the 5% goes to the platform");
        assertEq(t.creatorEthPaid(), creatorEth);
        assertEq(t.platformEthPaid(), platformEth);
        // at most 0.2% of supply swapped at once; the sell's own fee is collected too
        uint256 swapped = SUPPLY / 500 < collected ? SUPPLY / 500 : collected;
        assertEq(t.balanceOf(address(t)), collected - swapped + sold * feeBps / 10_000);
        assertEq(address(t).balance, 0, "no ETH left in the token");
    }

    function test_smallFees_waitForThreshold() public {
        (LaunchToken t, address pair) = _launch(100);
        (, uint256 got) = _buy(bob, t, pair, 0.0001 ether);
        assertLt(t.balanceOf(address(t)), SUPPLY / 2000);
        uint256 before = alice.balance;
        _sell(bob, t, pair, got);
        assertEq(alice.balance, before, "nothing swapped below the threshold");
    }

    // ---------- payouts can never block trading ----------

    function test_creatorRefusingEth_isKeptForClaim() public {
        CreatorWallet w = new CreatorWallet(pad);
        vm.deal(address(w), 10 ether);
        (address ta, address pair) = w.launch{value: FEE + 1 ether}(500);
        LaunchToken t = LaunchToken(payable(ta));
        w.setAccept(false);
        (, uint256 got) = _buy(bob, t, pair, 0.5 ether);
        _sell(bob, t, pair, got / 2); // must not revert
        uint256 pending = t.pendingEth(address(w));
        assertGt(pending, 0, "creator share kept");
        assertEq(address(t).balance, pending);
        vm.expectRevert(LaunchToken.ClaimFailed.selector);
        w.claim();
        w.setAccept(true);
        uint256 before = address(w).balance;
        w.claim();
        assertEq(address(w).balance - before, pending);
        assertEq(t.pendingEth(address(w)), 0);
        vm.expectRevert(LaunchToken.NothingToClaim.selector);
        w.claim();
    }

    function test_platformRefusingEth_doesNotBlockSells() public {
        (LaunchToken t, address pair) = _launch(500);
        RejectEth r = new RejectEth();
        vm.prank(owner);
        pad.setFeeRecipient(address(r));
        (, uint256 got) = _buy(bob, t, pair, 0.5 ether);
        _sell(bob, t, pair, got / 2);
        assertGt(t.pendingEth(address(r)), 0);
    }

    function test_creatorReentering_cannotBreakSells() public {
        CreatorWallet w = new CreatorWallet(pad);
        vm.deal(address(w), 10 ether);
        (address ta, address pair) = w.launch{value: FEE + 1 ether}(500);
        LaunchToken t = LaunchToken(payable(ta));
        // give the creator wallet a few tokens so its re-entrant transfer could run
        (, uint256 got) = _buy(bob, t, pair, 0.5 ether);
        vm.prank(bob);
        t.transfer(address(w), 1000);
        w.setReenter(true);
        uint256 before = bob.balance + WETH.balanceOf(bob);
        _sell(bob, t, pair, got / 2);
        assertGt(WETH.balanceOf(bob) + bob.balance, before, "the sell went through");
    }

    // ---------- conservation ----------

    function testFuzz_tradesConserveTokens(uint16 feeRaw, uint64 buy1, uint64 buy2, uint8 sellPct) public {
        uint256 feeBps = bound(uint256(feeRaw), 100, 1000);
        (LaunchToken t, address pair) = _launch(feeBps);
        _buy(bob, t, pair, bound(uint256(buy1), 1e12, 2 ether));
        _buy(carol == address(0) ? bob : bob, t, pair, bound(uint256(buy2), 1e12, 2 ether));
        uint256 sell = (t.balanceOf(bob) * bound(uint256(sellPct), 1, 100)) / 100;
        if (sell != 0) _sell(bob, t, pair, sell);
        assertEq(t.balanceOf(pair) + t.balanceOf(bob) + t.balanceOf(address(t)), SUPPLY, "every token accounted for");
        assertEq(address(t).balance, 0);
        assertEq(address(pad).balance, 0);
    }
}
