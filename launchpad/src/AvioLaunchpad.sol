// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {IUnlockCallback} from "@uniswap/v4-core/src/interfaces/callback/IUnlockCallback.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {PoolId} from "@uniswap/v4-core/src/types/PoolId.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {BalanceDelta} from "@uniswap/v4-core/src/types/BalanceDelta.sol";
import {ModifyLiquidityParams, SwapParams} from "@uniswap/v4-core/src/types/PoolOperation.sol";
import {TickMath} from "@uniswap/v4-core/src/libraries/TickMath.sol";
import {SqrtPriceMath} from "@uniswap/v4-core/src/libraries/SqrtPriceMath.sol";
import {LiquidityAmounts} from "@uniswap/v4-periphery/src/libraries/LiquidityAmounts.sol";
import {LaunchToken} from "./LaunchToken.sol";

/// @title AvioLaunchpad (Uniswap V4)
/// @notice Launches a fixed-supply ERC-20 and, in the same transaction, opens a Uniswap V4 ETH/token pool at a
///         fixed starting market cap of 2 ETH, the same for every launch. The whole supply goes in as single-sided token liquidity,
///         from the starting price up to the highest price, so no ETH is needed to launch. The launchpad owns that
///         liquidity and has no function to remove it, so it is locked forever.
/// @dev The creator's trading fee (1%-10%) is the pool's LP fee. Fees accrue to the locked position;
///      collectFees() (callable by anyone) turns them into ETH and pays 0.4 percentage points of the fee
///      to the platform and the rest to the creator. The launchpad is also the pools' hook, with only the
///      beforeInitialize permission: nobody else can create a pool with this hook, so nobody can open a
///      launch pool before the launch, at a price of their choosing.
contract AvioLaunchpad is Ownable2Step, ReentrancyGuard, IUnlockCallback {
    using Math for uint256;

    /// @notice Supply of every launched token: 1,000,000,000 with 18 decimals.
    uint256 public constant TOKEN_SUPPLY = 1_000_000_000 ether;
    uint256 public constant MAX_LAUNCH_FEE = 0.05 ether;
    /// @notice Starting market cap of every launch, in ETH. Fixed: nobody can change it.
    uint256 public constant START_MCAP = 2 ether;
    /// @notice The creator buy is capped at a quarter of the starting market cap (0.5 ETH, about 20% of supply).
    uint256 public constant MAX_DEV_BUY_DIVISOR = 4;
    uint256 public constant MAX_LOGO_BYTES = 24_000;
    /// @notice Largest token info (description and links, as JSON text) accepted, in bytes.
    uint256 public constant MAX_INFO_BYTES = 1_000;
    /// @notice Trading fee range, in basis points: 1% to 10%.
    uint256 public constant MIN_TRADE_FEE_BPS = 100;
    uint256 public constant MAX_TRADE_FEE_BPS = 1_000;
    /// @notice Platform share of every trade, in basis points (0.4%), taken out of the trading fee.
    uint256 public constant PLATFORM_FEE_BPS = 40;
    /// @notice At most 0.2% of supply in collected token fees is sold for ETH per collection.
    uint256 public constant FEE_SELL_MAX_DIVISOR = 500;
    int24 public constant TICK_SPACING = 200;
    /// @notice Lowest usable tick for a 200 spacing: the position reaches up to the highest token price.
    int24 public constant TICK_LOWER = -887_200;
    address public constant DEAD = 0x000000000000000000000000000000000000dEaD;
    uint256 private constant SEND_GAS = 30_000;
    bytes32 private constant POOLS_SLOT = bytes32(uint256(6)); // Uniswap V4 PoolManager storage layout

    IPoolManager public immutable poolManager;

    uint256 public launchFee;
    address public feeRecipient;

    struct Launch {
        address token;
        address creator;
        uint64 launchedAt;
        uint64 launchBlock;
        bool hasLogo;
        uint16 feeBps;
        int24 tickUpper;
        uint128 liquidity;
    }

    Launch[] private _launches;
    /// @notice Index + 1 of a token in the launch list; 0 means "not launched here".
    mapping(address token => uint256) public launchIndexPlusOne;
    /// @notice ETH paid out per token, for the website.
    mapping(address token => uint256) public creatorEthPaid;
    mapping(address token => uint256) public platformEthPaid;
    /// @notice Token fees collected but not yet sold for ETH (sales are capped per collection).
    mapping(address token => uint256) public heldTokenFees;
    /// @notice ETH a recipient refused to accept; claim it with claimEth().
    mapping(address => uint256) public pendingEth;

    event Launched(
        address indexed token,
        address indexed creator,
        uint256 feeBps,
        string name,
        string symbol,
        int24 startTick,
        uint256 devBuyEth,
        uint256 devBuyTokens
    );
    event TokenLogo(address indexed token, bytes logo);
    /// @notice The creator's description and links, as JSON text: {"description","website","x","telegram"}.
    event TokenInfo(address indexed token, string info);
    event FeesCollected(address indexed token, uint256 creatorEth, uint256 platformEth, uint256 tokensSold);
    event EthClaimed(address indexed to, uint256 amount);
    event LaunchFeeSet(uint256 fee);
    event FeeRecipientSet(address recipient);

    error BadName();
    error BadSymbol();
    error BadLogo();
    error InfoTooLong();
    error BadTradeFee();
    error WrongEth();
    error DevBuyTooLarge();
    error FeeTooHigh();
    error ZeroAddress();
    error FeeTransferFailed();
    error TransferFailed();
    error NotPoolManager();
    error OnlyLaunchpadPools();
    error UnknownToken();
    error NothingToClaim();
    error ClaimFailed();
    error EthRejected();

    enum Action {
        Launch,
        Collect
    }

    modifier onlyPoolManager() {
        if (msg.sender != address(poolManager)) revert NotPoolManager();
        _;
    }

    constructor(IPoolManager poolManager_, address owner_, address feeRecipient_, uint256 launchFee_) Ownable(owner_) {
        if (address(poolManager_) == address(0) || feeRecipient_ == address(0)) revert ZeroAddress();
        if (launchFee_ > MAX_LAUNCH_FEE) revert FeeTooHigh();
        poolManager = poolManager_;
        feeRecipient = feeRecipient_;
        launchFee = launchFee_;
    }

    /// @dev ETH only arrives from the PoolManager (takes of ETH).
    receive() external payable {
        if (msg.sender != address(poolManager)) revert EthRejected();
    }

    // ---------- launch ----------

    /// @notice Launch a token and its pool.
    /// @param feeBps Trading fee on buys and sells, 100 (1%) to 1000 (10%). 40 (0.4%) of it goes to the platform.
    /// @param devBuyEth ETH the creator spends buying from the new pool right after it opens (0 for none),
    ///        at most a quarter of START_MCAP.
    /// @param logo Image bytes (PNG, JPEG, WebP or GIF, at most MAX_LOGO_BYTES), or empty for no logo.
    /// @param info Description and links as JSON text (at most MAX_INFO_BYTES), or empty. Emitted, not stored;
    ///        the website treats it as untrusted text.
    /// @dev msg.value must equal launchFee + devBuyEth.
    function launch(
        string calldata name,
        string calldata symbol,
        uint256 feeBps,
        uint256 devBuyEth,
        bytes calldata logo,
        string calldata info
    ) external payable nonReentrant returns (address token) {
        _checkLaunch(name, symbol, feeBps, devBuyEth);
        _checkLogo(logo);
        if (bytes(info).length > MAX_INFO_BYTES) revert InfoTooLong();

        token = address(new LaunchToken(name, symbol, TOKEN_SUPPLY, msg.sender));
        (int24 tickUpper, uint128 liquidity, uint256 devBuyTokens) = abi.decode(
            poolManager.unlock(abi.encode(Action.Launch, abi.encode(token, feeBps, devBuyEth, msg.sender))),
            (int24, uint128, uint256)
        );

        _payLaunchFee();
        _launches.push(
            Launch(
                token,
                msg.sender,
                uint64(block.timestamp),
                uint64(block.number),
                logo.length != 0,
                uint16(feeBps),
                tickUpper,
                liquidity
            )
        );
        launchIndexPlusOne[token] = _launches.length;
        emit Launched(token, msg.sender, feeBps, name, symbol, tickUpper, devBuyEth, devBuyTokens);
        if (logo.length != 0) emit TokenLogo(token, logo);
        if (bytes(info).length != 0) emit TokenInfo(token, info);
    }

    // ---------- fees ----------

    /// @notice Collect a token's trading fees, turn them into ETH and pay the creator and the platform.
    ///         Anyone can call it; the ETH always goes to the creator and the fee recipient.
    function collectFees(address token) external nonReentrant returns (uint256 creatorEth, uint256 platformEth) {
        uint256 idx = launchIndexPlusOne[token];
        if (idx == 0) revert UnknownToken();
        Launch memory l = _launches[idx - 1];
        (uint256 ethOut, uint256 sold) = abi.decode(
            poolManager.unlock(abi.encode(Action.Collect, abi.encode(token, uint256(l.feeBps), l.tickUpper))), (uint256, uint256)
        );
        if (ethOut == 0) return (0, 0);
        platformEth = (ethOut * PLATFORM_FEE_BPS) / l.feeBps;
        creatorEth = ethOut - platformEth;
        platformEthPaid[token] += platformEth;
        creatorEthPaid[token] += creatorEth;
        _sendEth(feeRecipient, platformEth);
        _sendEth(l.creator, creatorEth);
        emit FeesCollected(token, creatorEth, platformEth, sold);
    }

    /// @notice Withdraw ETH that could not be sent to you automatically.
    function claimEth() external nonReentrant {
        uint256 amount = pendingEth[msg.sender];
        if (amount == 0) revert NothingToClaim();
        pendingEth[msg.sender] = 0;
        (bool ok,) = msg.sender.call{value: amount}("");
        if (!ok) revert ClaimFailed();
        emit EthClaimed(msg.sender, amount);
    }

    // ---------- Uniswap V4 ----------

    function unlockCallback(bytes calldata data) external onlyPoolManager returns (bytes memory) {
        (Action action, bytes memory args) = abi.decode(data, (Action, bytes));
        if (action == Action.Launch) {
            (address token, uint256 feeBps, uint256 devBuyEth, address creator) =
                abi.decode(args, (address, uint256, uint256, address));
            return _launchInPool(token, feeBps, devBuyEth, creator);
        }
        (address t, uint256 f, int24 tickUpper) = abi.decode(args, (address, uint256, int24));
        return _collectInPool(t, f, tickUpper);
    }

    /// @notice Hook: the only permission is beforeInitialize. The PoolManager skips the hook when the
    ///         launchpad itself initializes a pool, so every other caller ends up here and is refused.
    function beforeInitialize(address, PoolKey calldata, uint160) external view onlyPoolManager returns (bytes4) {
        revert OnlyLaunchpadPools();
    }

    /// @notice The pool's starting tick: the price in tokens per ETH is TOKEN_SUPPLY / START_MCAP, rounded down to
    ///         the tick spacing (so the start is at most ~2% above 2 ETH).
    function startTick() public pure returns (int24 tick) {
        uint160 sqrtPriceX96 = uint160(Math.sqrt(TOKEN_SUPPLY.mulDiv(uint256(1) << 192, START_MCAP)));
        tick = TickMath.getTickAtSqrtPrice(sqrtPriceX96);
        int24 r = tick % TICK_SPACING;
        tick -= r < 0 ? r + TICK_SPACING : r;
    }

    function _launchInPool(address token, uint256 feeBps, uint256 devBuyEth, address creator)
        private
        returns (bytes memory)
    {
        PoolKey memory key = poolKey(token, feeBps);
        int24 tickUpper = startTick();
        uint160 sqrtStart = TickMath.getSqrtPriceAtTick(tickUpper);
        // the pool opens exactly at the top of the position, so the position holds only tokens
        poolManager.initialize(key, sqrtStart);

        uint128 liquidity =
            LiquidityAmounts.getLiquidityForAmount1(TickMath.getSqrtPriceAtTick(TICK_LOWER), sqrtStart, TOKEN_SUPPLY);
        (BalanceDelta delta,) = poolManager.modifyLiquidity(
            key, ModifyLiquidityParams(TICK_LOWER, tickUpper, int256(uint256(liquidity)), bytes32(0)), ""
        );
        uint256 tokensIn = uint256(uint128(-delta.amount1()));
        _settleToken(token, tokensIn);

        // rounding dust that did not fit is burned
        uint256 tokenDust = TOKEN_SUPPLY - tokensIn;
        if (tokenDust != 0 && !LaunchToken(token).transfer(DEAD, tokenDust)) revert TransferFailed();

        uint256 devBuyTokens;
        if (devBuyEth != 0) {
            BalanceDelta d = poolManager.swap(
                key, SwapParams(true, -int256(devBuyEth), TickMath.MIN_SQRT_PRICE + 1), ""
            );
            uint256 ethIn = uint256(uint128(-d.amount0()));
            poolManager.settle{value: ethIn}();
            devBuyTokens = uint256(uint128(d.amount1()));
            poolManager.take(key.currency1, creator, devBuyTokens);
            if (devBuyEth > ethIn) _sendEth(creator, devBuyEth - ethIn);
        }
        return abi.encode(tickUpper, liquidity, devBuyTokens);
    }

    function _collectInPool(address token, uint256 feeBps, int24 tickUpper) private returns (bytes memory) {
        PoolKey memory key = poolKey(token, feeBps);
        // a zero-liquidity change on the locked position returns the fees it earned
        (BalanceDelta fees,) =
            poolManager.modifyLiquidity(key, ModifyLiquidityParams(TICK_LOWER, tickUpper, 0, bytes32(0)), "");
        uint256 ethFees = uint256(uint128(fees.amount0()));
        uint256 tokenFees = uint256(uint128(fees.amount1()));

        uint256 available = tokenFees + heldTokenFees[token];
        uint256 cap = TOKEN_SUPPLY / FEE_SELL_MAX_DIVISOR;
        uint256 sell = available < cap ? available : cap;
        uint256 ethOut;
        uint160 upper = TickMath.getSqrtPriceAtTick(tickUpper);
        // nothing to sell into while the price sits at the start: no one has bought yet
        if (_sqrtPrice(key) >= upper) sell = 0;
        if (sell != 0) {
            // limit the sale to the position's range: above the starting price there is no ETH to sell into
            BalanceDelta d =
                poolManager.swap(key, SwapParams(false, -int256(sell), upper), "");
            ethOut = uint256(uint128(d.amount0()));
            sell = uint256(uint128(-d.amount1())); // what was actually sold
        }
        // settle the token side: fees in, sale out
        if (tokenFees > sell) {
            poolManager.take(key.currency1, address(this), tokenFees - sell);
        } else if (sell > tokenFees) {
            _settleToken(token, sell - tokenFees);
        }
        heldTokenFees[token] = available - sell;
        uint256 ethTotal = ethFees + ethOut;
        if (ethTotal != 0) poolManager.take(key.currency0, address(this), ethTotal);
        return abi.encode(ethTotal, sell);
    }

    function _sqrtPrice(PoolKey memory key) private view returns (uint160) {
        bytes32 stateSlot = keccak256(abi.encodePacked(keccak256(abi.encode(key)), POOLS_SLOT));
        return uint160(uint256(poolManager.extsload(stateSlot)));
    }

    function _settleToken(address token, uint256 amount) private {
        Currency c = Currency.wrap(token);
        poolManager.sync(c);
        if (!LaunchToken(token).transfer(address(poolManager), amount)) revert TransferFailed();
        poolManager.settle();
    }

    // ---------- checks and payouts ----------

    function _checkLaunch(string calldata name, string calldata symbol, uint256 feeBps, uint256 devBuyEth)
        private
        view
    {
        uint256 nameLen = bytes(name).length;
        uint256 symbolLen = bytes(symbol).length;
        if (nameLen == 0 || nameLen > 32) revert BadName();
        if (symbolLen == 0 || symbolLen > 12) revert BadSymbol();
        if (feeBps < MIN_TRADE_FEE_BPS || feeBps > MAX_TRADE_FEE_BPS) revert BadTradeFee();
        if (msg.value != launchFee + devBuyEth) revert WrongEth();
        if (devBuyEth > START_MCAP / MAX_DEV_BUY_DIVISOR) revert DevBuyTooLarge();
    }

    /// @dev Accepts PNG, JPEG, GIF or WebP by their magic bytes; SVG and anything else is refused.
    function _checkLogo(bytes calldata logo) private pure {
        uint256 n = logo.length;
        if (n == 0) return;
        if (n > MAX_LOGO_BYTES || n < 12) revert BadLogo();
        bool png = logo[0] == 0x89 && logo[1] == 0x50 && logo[2] == 0x4E && logo[3] == 0x47;
        bool jpg = logo[0] == 0xFF && logo[1] == 0xD8 && logo[2] == 0xFF;
        bool gif = logo[0] == 0x47 && logo[1] == 0x49 && logo[2] == 0x46 && logo[3] == 0x38;
        bool webp = logo[0] == 0x52 && logo[1] == 0x49 && logo[2] == 0x46 && logo[3] == 0x46 && logo[8] == 0x57
            && logo[9] == 0x45 && logo[10] == 0x42 && logo[11] == 0x50;
        if (!(png || jpg || gif || webp)) revert BadLogo();
    }

    function _payLaunchFee() private {
        uint256 fee = launchFee;
        if (fee == 0) return;
        (bool ok,) = feeRecipient.call{value: fee}("");
        if (!ok) revert FeeTransferFailed();
    }

    function _sendEth(address to, uint256 amount) private {
        if (amount == 0) return;
        (bool ok,) = to.call{value: amount, gas: SEND_GAS}("");
        if (!ok) pendingEth[to] += amount;
    }

    // ---------- views ----------

    /// @notice The Uniswap V4 pool key of a launched token's pool.
    function poolKey(address token, uint256 feeBps) public view returns (PoolKey memory) {
        return PoolKey({
            currency0: Currency.wrap(address(0)),
            currency1: Currency.wrap(token),
            fee: uint24(feeBps * 100),
            tickSpacing: TICK_SPACING,
            hooks: IHooks(address(this))
        });
    }

    /// @notice Live pool state for the website: price, the launch position's liquidity, and the ETH and tokens
    ///         that position holds at the current price.
    function poolState(address token)
        external
        view
        returns (uint160 sqrtPriceX96, uint128 liquidity, uint256 ethInPool, uint256 tokensInPool)
    {
        uint256 idx = launchIndexPlusOne[token];
        if (idx == 0) revert UnknownToken();
        bytes32 id = PoolId.unwrap(poolIdOf(token));
        bytes32 stateSlot = keccak256(abi.encodePacked(id, POOLS_SLOT));
        sqrtPriceX96 = uint160(uint256(poolManager.extsload(stateSlot)));
        liquidity = _launches[idx - 1].liquidity;
        uint160 lower = TickMath.getSqrtPriceAtTick(TICK_LOWER);
        uint160 upper = TickMath.getSqrtPriceAtTick(_launches[idx - 1].tickUpper);
        uint160 p = sqrtPriceX96 < lower ? lower : sqrtPriceX96 > upper ? upper : sqrtPriceX96;
        ethInPool = SqrtPriceMath.getAmount0Delta(p, upper, liquidity, false);
        tokensInPool = SqrtPriceMath.getAmount1Delta(lower, p, liquidity, false);
    }

    function poolIdOf(address token) public view returns (PoolId) {
        uint256 idx = launchIndexPlusOne[token];
        if (idx == 0) revert UnknownToken();
        PoolKey memory key = poolKey(token, _launches[idx - 1].feeBps);
        return PoolId.wrap(keccak256(abi.encode(key)));
    }

    function launchCount() external view returns (uint256) {
        return _launches.length;
    }

    function launchAt(uint256 index) external view returns (Launch memory) {
        return _launches[index];
    }

    /// @notice Most recent launches first, for the website.
    function recentLaunches(uint256 offset, uint256 limit) external view returns (Launch[] memory page) {
        uint256 n = _launches.length;
        if (offset >= n) return new Launch[](0);
        uint256 count = n - offset < limit ? n - offset : limit;
        page = new Launch[](count);
        for (uint256 i; i < count; ++i) {
            page[i] = _launches[n - 1 - offset - i];
        }
    }

    // ---------- owner settings, all capped ----------

    function setLaunchFee(uint256 fee) external onlyOwner {
        if (fee > MAX_LAUNCH_FEE) revert FeeTooHigh();
        launchFee = fee;
        emit LaunchFeeSet(fee);
    }

    function setFeeRecipient(address recipient) external onlyOwner {
        if (recipient == address(0)) revert ZeroAddress();
        feeRecipient = recipient;
        emit FeeRecipientSet(recipient);
    }
}
