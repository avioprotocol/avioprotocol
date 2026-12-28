// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {LaunchToken} from "./LaunchToken.sol";
import {IUniswapV2Factory, IUniswapV2Pair, IWETH} from "./interfaces/IUniswapV2.sol";

/// @title AvioLaunchpad
/// @notice Launches a fixed-supply ERC-20 and, in the same transaction, opens a
///         Uniswap V2 pool against WETH with the creator's ETH. The LP tokens are
///         sent to the dead address, so the liquidity can never be withdrawn.
/// @dev The launchpad never holds funds between transactions: every wei it receives
///      goes to the pool, the optional creator buy or the launch fee. The owner can
///      only change the launch fee, the fee recipient and the minimum liquidity,
///      each within hard caps, and has no power over launched tokens or pools.
contract AvioLaunchpad is Ownable2Step, ReentrancyGuard {
    /// @notice Supply of every launched token: 1,000,000,000 with 18 decimals.
    uint256 public constant TOKEN_SUPPLY = 1_000_000_000 ether;
    /// @notice Highest launch fee the owner can ever set.
    uint256 public constant MAX_LAUNCH_FEE = 0.05 ether;
    /// @notice Highest minimum liquidity the owner can ever require.
    uint256 public constant MAX_MIN_LIQUIDITY = 10 ether;
    /// @notice The creator buy is capped at a quarter of the pool's ETH (about 20% of supply).
    uint256 public constant MAX_DEV_BUY_DIVISOR = 4;
    /// @notice Lowest and highest trading fee a creator can choose: 1% and 10%.
    uint256 public constant MIN_TRADE_FEE_BPS = 100;
    uint256 public constant MAX_TRADE_FEE_BPS = 1_000;
    /// @notice Largest logo accepted, in bytes. The page shrinks images to 256x256 first.
    uint256 public constant MAX_LOGO_BYTES = 24_000;
    /// @notice Where LP tokens go: nobody holds the key to this address.
    address public constant DEAD = 0x000000000000000000000000000000000000dEaD;

    IUniswapV2Factory public immutable dexFactory;
    IWETH public immutable weth;

    uint256 public launchFee;
    uint256 public minLiquidity;
    address public feeRecipient;

    struct Launch {
        address token;
        address pair;
        address creator;
        uint64 launchedAt;
        uint64 launchBlock;
        bool hasLogo;
        uint16 feeBps;
    }

    Launch[] private _launches;
    /// @notice Index + 1 of a token in the launch list; 0 means "not launched here".
    mapping(address token => uint256) public launchIndexPlusOne;

    event Launched(
        address indexed token,
        address indexed pair,
        address indexed creator,
        string name,
        string symbol,
        uint256 liquidityEth,
        uint256 lpBurned,
        uint256 devBuyEth,
        uint256 devBuyTokens
    );
    /// @notice The token's logo image (PNG, JPEG, WebP or GIF bytes), stored in the launch transaction's log.
    event TokenLogo(address indexed token, bytes logo);
    event LaunchFeeSet(uint256 fee);
    event MinLiquiditySet(uint256 minLiquidity);
    event FeeRecipientSet(address recipient);

    error BadName();
    error BadSymbol();
    error NotEnoughEth();
    error LiquidityTooLow();
    error DevBuyTooLarge();
    error FeeTooHigh();
    error MinLiquidityTooHigh();
    error ZeroAddress();
    error PoolNotEmpty();
    error FeeTransferFailed();
    error TransferFailed();
    error BadLogo();
    error BadTradeFee();

    constructor(
        IUniswapV2Factory dexFactory_,
        IWETH weth_,
        address owner_,
        address feeRecipient_,
        uint256 launchFee_,
        uint256 minLiquidity_
    ) Ownable(owner_) {
        if (address(dexFactory_) == address(0) || address(weth_) == address(0) || feeRecipient_ == address(0)) {
            revert ZeroAddress();
        }
        if (launchFee_ > MAX_LAUNCH_FEE) revert FeeTooHigh();
        if (minLiquidity_ > MAX_MIN_LIQUIDITY) revert MinLiquidityTooHigh();
        dexFactory = dexFactory_;
        weth = weth_;
        feeRecipient = feeRecipient_;
        launchFee = launchFee_;
        minLiquidity = minLiquidity_;
    }

    /// @notice Launch a token and its pool.
    /// @param name Token name, 1 to 32 bytes.
    /// @param symbol Token symbol, 1 to 12 bytes.
    /// @param feeBps Trading fee on buys and sells, 100 (1%) to 1000 (10%). 40 (0.4%) of it goes to the platform.
    /// @param devBuyEth ETH the creator spends buying from the new pool right after it opens (0 for none).
    /// @param logo Image bytes (PNG, JPEG, WebP or GIF, at most MAX_LOGO_BYTES), or empty for no logo.
    /// @dev msg.value = launchFee + pool ETH + devBuyEth. Everything above the fee and the buy goes to the pool.
    function launch(string calldata name, string calldata symbol, uint256 feeBps, uint256 devBuyEth, bytes calldata logo)
        external
        payable
        nonReentrant
        returns (address token, address pair)
    {
        uint256 liquidityEth = _checkLaunch(name, symbol, devBuyEth);
        _checkLogo(logo);
        if (feeBps < MIN_TRADE_FEE_BPS || feeBps > MAX_TRADE_FEE_BPS) revert BadTradeFee();

        // 1. The token: whole supply minted to this contract.
        token = address(new LaunchToken(name, symbol, TOKEN_SUPPLY, msg.sender, weth, feeBps));

        // 2-3. The pool, its liquidity, and the LP tokens burned.
        uint256 lpBurned;
        (pair, lpBurned) = _openPool(token, liquidityEth);
        // Fees start now: the pool holds the liquidity, so the token can find it.
        LaunchToken(payable(token)).setPair(pair);

        // 4. Optional creator buy, at the pool's own price (the trading fee applies to it too).
        uint256 devBuyTokens;
        if (devBuyEth != 0) devBuyTokens = _buy(token, pair, devBuyEth, msg.sender);

        // 5. Fee.
        _payFee();

        _launches.push(
            Launch(token, pair, msg.sender, uint64(block.timestamp), uint64(block.number), logo.length != 0, uint16(feeBps))
        );
        launchIndexPlusOne[token] = _launches.length;
        if (logo.length != 0) emit TokenLogo(token, logo);
        emit Launched(token, pair, msg.sender, name, symbol, liquidityEth, lpBurned, devBuyEth, devBuyTokens);
    }

    function _checkLaunch(string calldata name, string calldata symbol, uint256 devBuyEth)
        private
        view
        returns (uint256 liquidityEth)
    {
        uint256 nameLen = bytes(name).length;
        uint256 symbolLen = bytes(symbol).length;
        if (nameLen == 0 || nameLen > 32) revert BadName();
        if (symbolLen == 0 || symbolLen > 12) revert BadSymbol();
        uint256 fee = launchFee;
        if (msg.value < fee + devBuyEth) revert NotEnoughEth();
        liquidityEth = msg.value - fee - devBuyEth;
        if (liquidityEth == 0 || liquidityEth < minLiquidity) revert LiquidityTooLow();
        if (devBuyEth > liquidityEth / MAX_DEV_BUY_DIVISOR) revert DevBuyTooLarge();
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

    /// @dev Someone may have created the empty pair in advance (its address is predictable),
    ///      so reuse it: without tokens in it, it cannot have been priced.
    function _openPool(address token, uint256 liquidityEth) private returns (address pair, uint256 lpBurned) {
        pair = dexFactory.getPair(token, address(weth));
        if (pair == address(0)) pair = dexFactory.createPair(token, address(weth));
        if (IUniswapV2Pair(pair).totalSupply() != 0) revert PoolNotEmpty();
        if (!LaunchToken(payable(token)).transfer(pair, TOKEN_SUPPLY)) revert TransferFailed();
        weth.deposit{value: liquidityEth}();
        if (!weth.transfer(pair, liquidityEth)) revert TransferFailed();
        lpBurned = IUniswapV2Pair(pair).mint(DEAD);
    }

    function _payFee() private {
        uint256 fee = launchFee;
        if (fee == 0) return;
        (bool ok,) = feeRecipient.call{value: fee}("");
        if (!ok) revert FeeTransferFailed();
    }

    function _buy(address token, address pair, uint256 ethIn, address to) private returns (uint256 out) {
        (uint112 r0, uint112 r1,) = IUniswapV2Pair(pair).getReserves();
        bool tokenIs0 = IUniswapV2Pair(pair).token0() == token;
        (uint256 reserveIn, uint256 reserveOut) = tokenIs0 ? (uint256(r1), uint256(r0)) : (uint256(r0), uint256(r1));
        uint256 inWithFee = ethIn * 997;
        out = (inWithFee * reserveOut) / (reserveIn * 1000 + inWithFee);
        weth.deposit{value: ethIn}();
        if (!weth.transfer(pair, ethIn)) revert TransferFailed();
        uint256 before = LaunchToken(payable(token)).balanceOf(to);
        IUniswapV2Pair(pair).swap(tokenIs0 ? out : 0, tokenIs0 ? 0 : out, to, "");
        out = LaunchToken(payable(token)).balanceOf(to) - before;
    }

    // ---------- views ----------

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

    function setMinLiquidity(uint256 value) external onlyOwner {
        if (value > MAX_MIN_LIQUIDITY) revert MinLiquidityTooHigh();
        minLiquidity = value;
        emit MinLiquiditySet(value);
    }

    function setFeeRecipient(address recipient) external onlyOwner {
        if (recipient == address(0)) revert ZeroAddress();
        feeRecipient = recipient;
        emit FeeRecipientSet(recipient);
    }
}
