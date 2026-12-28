// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test, Vm} from "forge-std/Test.sol";
import {AvioLaunchpad} from "../src/AvioLaunchpad.sol";
import {LaunchToken} from "../src/LaunchToken.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {IUnlockCallback} from "@uniswap/v4-core/src/interfaces/callback/IUnlockCallback.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {BalanceDelta} from "@uniswap/v4-core/src/types/BalanceDelta.sol";
import {SwapParams, ModifyLiquidityParams} from "@uniswap/v4-core/src/types/PoolOperation.sol";
import {TickMath} from "@uniswap/v4-core/src/libraries/TickMath.sol";

/// Minimal swap router for tests: exact-in and exact-out swaps through the real PoolManager.
contract Swapper is IUnlockCallback {
    IPoolManager immutable pm;
    constructor(IPoolManager p) { pm = p; }

    struct Job { PoolKey key; bool buy; int256 amount; address user; }

    function buy(PoolKey memory key, uint256 ethIn) external payable returns (uint256 out) {
        out = abi.decode(pm.unlock(abi.encode(Job(key, true, -int256(ethIn), msg.sender))), (uint256));
    }
    function buyExactOut(PoolKey memory key, uint256 tokensOut) external payable returns (uint256 ethPaid) {
        ethPaid = abi.decode(pm.unlock(abi.encode(Job(key, true, int256(tokensOut), msg.sender))), (uint256));
        if (address(this).balance > 0) payable(msg.sender).transfer(address(this).balance);
    }
    function sell(PoolKey memory key, uint256 tokensIn) external returns (uint256 out) {
        out = abi.decode(pm.unlock(abi.encode(Job(key, false, -int256(tokensIn), msg.sender))), (uint256));
    }

    function unlockCallback(bytes calldata data) external returns (bytes memory) {
        require(msg.sender == address(pm));
        Job memory j = abi.decode(data, (Job));
        BalanceDelta d = pm.swap(
            j.key, SwapParams(j.buy, j.amount, j.buy ? TickMath.MIN_SQRT_PRICE + 1 : TickMath.MAX_SQRT_PRICE - 1), ""
        );
        if (j.buy) {
            uint256 ethIn = uint256(uint128(-d.amount0()));
            uint256 out = uint256(uint128(d.amount1()));
            pm.settle{value: ethIn}();
            pm.take(j.key.currency1, j.user, out);
            return abi.encode(j.amount < 0 ? out : ethIn);
        }
        uint256 tokensIn = uint256(uint128(-d.amount1()));
        uint256 ethOut = uint256(uint128(d.amount0()));
        pm.sync(j.key.currency1);
        LaunchToken(Currency.unwrap(j.key.currency1)).transferFrom(j.user, address(pm), tokensIn);
        pm.settle();
        pm.take(j.key.currency0, j.user, ethOut);
        return abi.encode(ethOut);
    }
    receive() external payable {}
}

/// Tries to open a launch pool itself, or to pull liquidity.
contract Attacker is IUnlockCallback {
    IPoolManager immutable pm;
    PoolKey key;
    constructor(IPoolManager p) { pm = p; }
    function pull(PoolKey memory k) external { key = k; pm.unlock(""); }
    function unlockCallback(bytes calldata) external returns (bytes memory) {
        pm.modifyLiquidity(key, ModifyLiquidityParams(-887_200, 887_200, -1e18, bytes32(0)), "");
        return "";
    }
}

contract CreatorWallet {
    AvioLaunchpad public pad;
    bool public accept = true;
    bool public reenter;
    address public token;
    constructor(AvioLaunchpad p) { pad = p; }
    function setAccept(bool a) external { accept = a; }
    function setReenter(bool r) external { reenter = r; }
    function launch() external payable { token = pad.launch{value: msg.value}("Creator", "CRT", 500, 0, "", ""); }
    function claim() external { pad.claimEth(); }
    receive() external payable {
        if (!accept) revert("no ETH");
        if (reenter) pad.collectFees(token);
    }
}

contract RejectEth {
    receive() external payable { revert("no"); }
}

contract AvioLaunchpadV4ForkTest is Test {
    IPoolManager constant PM = IPoolManager(0x360E68faCcca8cA495c1B759Fd9EEe466db9FB32);
    address constant DEAD = 0x000000000000000000000000000000000000dEaD;
    // an address whose low 14 bits are exactly BEFORE_INITIALIZE_FLAG (1 << 13)
    address constant PAD_ADDR = address(uint160(0xA710) << 144 | uint160(1 << 13));

    AvioLaunchpad pad;
    Swapper swapper;
    address owner = makeAddr("owner");
    address treasury = makeAddr("treasury");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    uint256 constant FEE = 0.001 ether;
    uint256 constant MCAP = 2 ether; // fixed in the contract
    uint256 constant SUPPLY = 1_000_000_000 ether;

    function setUp() public {
        // a pinned block lets Foundry cache what it reads from the public RPC (it rate-limits)
        vm.createSelectFork(
            vm.envOr("INK_RPC_URL", string("https://rpc-gel.inkonchain.com")), vm.envOr("INK_FORK_BLOCK", uint256(64_926_478))
        );
        // well-known test addresses carry EIP-7702 "sweeper" code on Ink mainnet: clear it
        address[4] memory actors = [owner, treasury, alice, bob];
        for (uint256 i; i < actors.length; ++i) vm.etch(actors[i], "");
        deployCodeTo("AvioLaunchpad.sol:AvioLaunchpad", abi.encode(PM, owner, treasury, FEE), PAD_ADDR);
        pad = AvioLaunchpad(payable(PAD_ADDR));
        swapper = new Swapper(PM);
        vm.deal(alice, 100 ether);
        vm.deal(bob, 100 ether);
    }

    function _launch(uint256 feeBps, uint256, uint256 dev) internal returns (LaunchToken t, PoolKey memory key) {
        vm.prank(alice);
        address a = pad.launch{value: FEE + dev}("Rocket", "RKT", feeBps, dev, "", "");
        t = LaunchToken(a);
        key = pad.poolKey(a, feeBps);
    }

    function _buy(address who, PoolKey memory key, uint256 eth) internal returns (uint256 out) {
        vm.prank(who);
        out = swapper.buy{value: eth}(key, eth);
    }

    function _sell(address who, LaunchToken t, PoolKey memory key, uint256 amount) internal returns (uint256 out) {
        vm.startPrank(who);
        t.approve(address(swapper), amount);
        out = swapper.sell(key, amount);
        vm.stopPrank();
    }

    // ---------- launch ----------

    function _mcap(address t) internal view returns (uint256) {
        (uint160 sqrtP,,,) = pad.poolState(t);
        return (SUPPLY << 96) / sqrtP * (1 << 96) / sqrtP; // SUPPLY * 2^192 / sqrtP^2
    }

    function test_launch_singleSided_noEthNeeded() public {
        uint256 aliceBefore = alice.balance;
        uint256 treasuryBefore = treasury.balance;
        (LaunchToken t,) = _launch(500, MCAP, 0);
        assertEq(aliceBefore - alice.balance, FEE, "the creator pays only the launch fee");
        assertEq(t.totalSupply(), SUPPLY);
        assertEq(t.creator(), alice);
        (, uint128 liq, uint256 ethIn, uint256 tokIn) = pad.poolState(address(t));
        assertGt(liq, 0);
        assertEq(ethIn, 0, "no ETH in the pool until someone buys");
        assertApproxEqAbs(tokIn + t.balanceOf(DEAD), SUPPLY, 2, "whole supply in the pool, dust burned");
        assertApproxEqRel(_mcap(address(t)), MCAP, 0.021e18, "opens at the chosen market cap (within one tick step)");
        assertGe(_mcap(address(t)), MCAP, "rounding only ever starts a little higher");
        assertEq(t.balanceOf(address(pad)), 0);
        assertEq(address(pad).balance, 0);
        assertEq(treasury.balance - treasuryBefore, FEE);
        AvioLaunchpad.Launch memory l = pad.launchAt(0);
        assertEq(l.tickUpper, pad.startTick());
        assertEq(l.feeBps, 500);
    }

    function test_startMcapIsAlwaysTwoEth() public {
        assertEq(pad.START_MCAP(), 2 ether);
        vm.startPrank(alice);
        address a = pad.launch{value: FEE}("A", "A", 100, 0, "", "");
        address b = pad.launch{value: FEE}("B", "B", 1000, 0, "", "");
        vm.stopPrank();
        assertApproxEqRel(_mcap(a), 2 ether, 0.021e18);
        assertEq(_mcap(a), _mcap(b), "every launch starts at the same price");
    }

    function test_tokenIsPlain() public {
        (LaunchToken t,) = _launch(500, MCAP, 0);
        bytes4[6] memory sels = [bytes4(keccak256("mint(address,uint256)")), bytes4(keccak256("owner()")),
            bytes4(keccak256("pause()")), bytes4(keccak256("burn(uint256)")),
            bytes4(keccak256("blacklist(address)")), bytes4(keccak256("upgradeTo(address)"))];
        for (uint256 i; i < sels.length; ++i) {
            (bool ok,) = address(t).call(abi.encodeWithSelector(sels[i], alice, 1));
            assertFalse(ok);
        }
        // wallet transfers move the full amount: no fee in the token
        (LaunchToken t2, PoolKey memory key) = (t, pad.poolKey(address(t), 500));
        uint256 got = _buy(bob, key, 0.1 ether);
        vm.prank(bob);
        t2.transfer(alice, got);
        assertEq(t2.balanceOf(alice), got);
    }

    function test_devBuy() public {
        uint256 before = alice.balance;
        (LaunchToken t,) = _launch(500, MCAP, 0.5 ether);
        uint256 got = t.balanceOf(alice);
        assertGt(got, 0);
        assertLt(got, SUPPLY / 5, "under 20% of supply");
        assertEq(before - alice.balance, FEE + 0.5 ether);
        (, , uint256 ethIn,) = pad.poolState(address(t));
        assertApproxEqRel(ethIn, 0.5 ether * 95 / 100, 1e12, "the buy's ETH, minus the 5% fee kept apart");
        assertEq(address(pad).balance, 0);
    }

    function test_collect_beforeAnyTrade_isHarmless() public {
        (LaunchToken t,) = _launch(500, MCAP, 0);
        (uint256 c, uint256 p) = pad.collectFees(address(t));
        assertEq(c + p, 0);
    }

    // ---------- locked liquidity and the hook ----------

    function test_nobodyCanOpenALaunchPool() public {
        // predict the next token and try to open its pool first, at a silly price
        address next = vm.computeCreateAddress(address(pad), vm.getNonce(address(pad)));
        PoolKey memory key = pad.poolKey(next, 500);
        vm.expectRevert();
        PM.initialize(key, TickMath.getSqrtPriceAtTick(0));
        // the launch then works normally
        (LaunchToken t,) = _launch(500, MCAP, 0);
        assertEq(address(t), next);
    }

    function test_liquidityCannotBePulled() public {
        (LaunchToken t, PoolKey memory key) = _launch(500, MCAP, 0);
        (, uint128 before,,) = pad.poolState(address(t));
        Attacker a = new Attacker(PM);
        vm.expectRevert(); // the position belongs to the launchpad, not to the attacker
        a.pull(key);
        vm.expectRevert(AvioLaunchpad.NotPoolManager.selector);
        pad.unlockCallback(abi.encode(AvioLaunchpad.Action.Collect, abi.encode(address(t), uint256(500))));
        (, uint128 afterL,,) = pad.poolState(address(t));
        assertEq(afterL, before);
    }

    // ---------- trading and fees ----------

    function test_buySell_andExactOut() public {
        (LaunchToken t, PoolKey memory key) = _launch(500, MCAP, 0);
        uint256 got = _buy(bob, key, 0.1 ether);
        assertGt(got, 0);
        vm.prank(bob);
        uint256 paid = swapper.buyExactOut{value: 1 ether}(key, 1_000_000 ether);
        assertGt(paid, 0);
        assertEq(t.balanceOf(bob), got + 1_000_000 ether, "exact-out buys work");
        uint256 back = _sell(bob, t, key, got);
        assertGt(back, 0);
    }

    function test_collectFees_paysEthSplit() public {
        uint256 feeBps = 500;
        (LaunchToken t, PoolKey memory key) = _launch(feeBps, MCAP, 0);
        uint256 got = _buy(bob, key, 0.5 ether);
        _sell(bob, t, key, got / 2);
        uint256 a0 = alice.balance;
        uint256 t0 = treasury.balance;
        vm.prank(bob); // anyone can trigger it; the money goes to the creator and the platform
        (uint256 c, uint256 p) = pad.collectFees(address(t));
        assertGt(c, 0);
        assertGt(p, 0);
        assertEq(alice.balance - a0, c);
        assertEq(treasury.balance - t0, p);
        assertEq(p, ((c + p) * 40) / feeBps, "0.4% of the 5% goes to the platform");
        assertGt(c + p, 0.5 ether * 5 / 100, "at least the ETH fee from the buy");
        assertEq(pad.creatorEthPaid(address(t)), c);
        assertEq(pad.platformEthPaid(address(t)), p);
        assertEq(address(pad).balance, 0);
        assertEq(t.balanceOf(address(pad)), pad.heldTokenFees(address(t)));
        // the next collection sells what was held back and pays out again
        uint256 held = pad.heldTokenFees(address(t));
        pad.collectFees(address(t));
        assertLe(pad.heldTokenFees(address(t)), held);
    }

    function test_collect_capsTokenSales() public {
        (LaunchToken t, PoolKey memory key) = _launch(1000, MCAP, 0);
        uint256 got = _buy(bob, key, 1 ether);
        _sell(bob, t, key, got);       // a big sale: 10% of it is collected as token fees
        pad.collectFees(address(t));
        assertGt(pad.heldTokenFees(address(t)), 0, "the rest waits for the next collection");
        assertEq(t.balanceOf(address(pad)), pad.heldTokenFees(address(t)));
        uint256 held = pad.heldTokenFees(address(t));
        pad.collectFees(address(t));
        assertLt(pad.heldTokenFees(address(t)), held);
    }

    function test_unknownToken() public {
        vm.expectRevert(AvioLaunchpad.UnknownToken.selector);
        pad.collectFees(bob);
    }

    function test_creatorRefusingEth_isKeptForClaim() public {
        CreatorWallet w = new CreatorWallet(pad);
        vm.deal(address(w), 10 ether);
        w.launch{value: FEE}();
        LaunchToken t = LaunchToken(w.token());
        PoolKey memory key = pad.poolKey(address(t), 500);
        w.setAccept(false);
        _buy(bob, key, 0.5 ether);
        pad.collectFees(address(t));
        uint256 pending = pad.pendingEth(address(w));
        assertGt(pending, 0);
        assertEq(address(pad).balance, pending);
        vm.expectRevert(AvioLaunchpad.ClaimFailed.selector);
        w.claim();
        w.setAccept(true);
        uint256 before = address(w).balance;
        w.claim();
        assertEq(address(w).balance - before, pending);
        vm.expectRevert(AvioLaunchpad.NothingToClaim.selector);
        w.claim();
    }

    function test_reenteringCreator_cannotBreakCollection() public {
        CreatorWallet w = new CreatorWallet(pad);
        vm.deal(address(w), 10 ether);
        w.launch{value: FEE}();
        LaunchToken t = LaunchToken(w.token());
        _buy(bob, pad.poolKey(address(t), 500), 0.5 ether);
        w.setReenter(true);
        (uint256 c,) = pad.collectFees(address(t)); // must not revert
        assertEq(pad.pendingEth(address(w)), c, "re-entry failed, so the share waits for a claim");
    }

    function test_rejectingPlatform_doesNotBlock() public {
        (LaunchToken t, PoolKey memory key) = _launch(500, MCAP, 0);
        RejectEth r = new RejectEth();
        vm.prank(owner);
        pad.setFeeRecipient(address(r));
        _buy(bob, key, 0.5 ether);
        pad.collectFees(address(t));
        assertGt(pad.pendingEth(address(r)), 0);
    }

    // ---------- inputs, logos, owner ----------

    function test_rejects_badInput() public {
        vm.startPrank(alice);
        vm.expectRevert(AvioLaunchpad.BadName.selector);
        pad.launch{value: FEE}("", "A", 500, 0, "", "");
        vm.expectRevert(AvioLaunchpad.BadSymbol.selector);
        pad.launch{value: FEE}("A", "1234567890123", 500, 0, "", "");
        vm.expectRevert(AvioLaunchpad.BadTradeFee.selector);
        pad.launch{value: FEE}("A", "A", 99, 0, "", "");
        vm.expectRevert(AvioLaunchpad.BadTradeFee.selector);
        pad.launch{value: FEE}("A", "A", 1001, 0, "", "");
        vm.expectRevert(AvioLaunchpad.WrongEth.selector);
        pad.launch{value: FEE - 1}("A", "A", 500, 0, "", "");
        vm.expectRevert(AvioLaunchpad.WrongEth.selector);
        pad.launch{value: FEE + 1}("A", "A", 500, 0, "", "");
        vm.expectRevert(AvioLaunchpad.DevBuyTooLarge.selector);
        pad.launch{value: FEE + 0.51 ether}("A", "A", 500, 0.51 ether, "", "");
        vm.expectRevert(AvioLaunchpad.BadLogo.selector);
        pad.launch{value: FEE}("S", "S", 500, 0, bytes("<svg xmlns='http://www.w3.org/2000/svg'></svg>"), "");
        vm.stopPrank();
    }

    function test_feeBoundsAccepted() public {
        vm.startPrank(alice);
        address lo = pad.launch{value: FEE}("Lo", "LO", 100, 0, "", "");
        address hi = pad.launch{value: FEE}("Hi", "HI", 1000, 0, "", "");
        vm.stopPrank();
        assertEq(pad.poolKey(lo, 100).fee, 10_000);
        assertEq(pad.poolKey(hi, 1000).fee, 100_000);
    }

    function test_info_emitted_andCapped() public {
        string memory info = '{"description":"The token of Avio Protocol.","website":"https://www.avioprotocol.xyz","x":"https://x.com/avioprotocol"}';
        vm.recordLogs();
        vm.prank(alice);
        address t = pad.launch{value: FEE}("Info", "INF", 500, 0, "", info);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        bool found;
        for (uint256 i; i < logs.length; ++i) {
            if (logs[i].emitter == address(pad) && logs[i].topics[0] == keccak256("TokenInfo(address,string)")) {
                assertEq(address(uint160(uint256(logs[i].topics[1]))), t);
                assertEq(abi.decode(logs[i].data, (string)), info);
                found = true;
            }
        }
        assertTrue(found);
        bytes memory big = new bytes(1001);
        vm.prank(alice);
        vm.expectRevert(AvioLaunchpad.InfoTooLong.selector);
        pad.launch{value: FEE}("Big", "BIG", 500, 0, "", string(big));
    }

    function test_logo_emitted() public {
        bytes memory logo = new bytes(3000);
        logo[0] = 0x89; logo[1] = 0x50; logo[2] = 0x4E; logo[3] = 0x47;
        vm.recordLogs();
        vm.prank(alice);
        address t = pad.launch{value: FEE}("Logo", "LGO", 500, 0, logo, "");
        Vm.Log[] memory logs = vm.getRecordedLogs();
        bool found;
        for (uint256 i; i < logs.length; ++i) {
            if (logs[i].emitter == address(pad) && logs[i].topics[0] == keccak256("TokenLogo(address,bytes)")) {
                assertEq(address(uint160(uint256(logs[i].topics[1]))), t);
                assertEq(abi.decode(logs[i].data, (bytes)), logo);
                found = true;
            }
        }
        assertTrue(found);
        assertTrue(pad.launchAt(0).hasLogo);
    }

    function test_ownerSettings() public {
        vm.prank(alice);
        vm.expectRevert();
        pad.setLaunchFee(0);
        vm.startPrank(owner);
        vm.expectRevert(AvioLaunchpad.FeeTooHigh.selector);
        pad.setLaunchFee(0.05 ether + 1);
        vm.expectRevert(AvioLaunchpad.ZeroAddress.selector);
        pad.setFeeRecipient(address(0));
        pad.transferOwnership(bob);
        vm.stopPrank();
        assertEq(pad.owner(), owner);
        vm.prank(bob);
        pad.acceptOwnership();
        assertEq(pad.owner(), bob);
    }

    function test_cannotSendEthDirectly() public {
        vm.prank(alice);
        (bool ok,) = address(pad).call{value: 1 ether}("");
        assertFalse(ok);
    }

    function test_recentLaunches() public {
        vm.startPrank(alice);
        address a = pad.launch{value: FEE}("A", "A", 500, 0, "", "");
        address b = pad.launch{value: FEE}("B", "B", 500, 0, "", "");
        vm.stopPrank();
        AvioLaunchpad.Launch[] memory page = pad.recentLaunches(0, 5);
        assertEq(page.length, 2);
        assertEq(page[0].token, b);
        assertEq(page[1].token, a);
    }

    // ---------- conservation ----------

    function testFuzz_tradesThenCollect(uint16 feeRaw, uint64 b1, uint64 b2, uint8 sellPct, uint96 mcapRaw) public {
        uint256 feeBps = bound(uint256(feeRaw), 100, 1000);
        mcapRaw;
        (LaunchToken t, PoolKey memory key) = _launch(feeBps, MCAP, 0);
        _buy(bob, key, bound(uint256(b1), 1e12, 3 ether));
        _buy(bob, key, bound(uint256(b2), 1e12, 3 ether));
        uint256 s = (t.balanceOf(bob) * bound(uint256(sellPct), 1, 100)) / 100;
        if (s != 0) _sell(bob, t, key, s);
        (uint256 c, uint256 p) = pad.collectFees(address(t));
        assertEq(p, ((c + p) * 40) / feeBps);
        assertEq(address(pad).balance, 0, "every wei paid out");
        assertEq(t.balanceOf(address(pad)), pad.heldTokenFees(address(t)), "only waiting fee tokens held");
    }
}
