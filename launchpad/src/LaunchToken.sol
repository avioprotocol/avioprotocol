// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IUniswapV2Pair, IWETH} from "./interfaces/IUniswapV2.sol";

interface IFeeRecipientSource {
    function feeRecipient() external view returns (address);
}

/// @notice Receives the WETH from fee swaps: Uniswap V2 refuses to send swap output to the token itself.
///         Only its token can pull the WETH back out.
contract FeeReceiver {
    address public immutable token;

    constructor() {
        token = msg.sender;
    }

    function pull(IWETH weth, uint256 amount) external {
        require(msg.sender == token, "only token");
        require(weth.transfer(token, amount), "transfer failed");
    }
}

/// @title LaunchToken
/// @notice A fixed-supply ERC-20 created by the Avio Launchpad, with a trading fee chosen at launch.
/// @dev The whole supply is minted once, to the launchpad. There is no owner, no mint, no pause, no
///      blacklist and no upgrade path. The trading fee (1% to 10%) is fixed forever at launch and is only
///      taken on buys and sells through the launch pool, never on wallet-to-wallet transfers.
///      0.4 percentage points of it go to the platform, the rest to the creator. Fee tokens collect in this
///      contract; on sells, once enough has collected, a capped amount is swapped to ETH in the pool and the
///      ETH is sent to the creator and the platform. If a recipient refuses ETH it is kept for claimEth().
contract LaunchToken is ERC20 {
    uint256 public constant BPS = 10_000;
    /// @notice Platform share of every trade, in basis points (0.4%), taken out of the total fee.
    uint256 public constant PLATFORM_FEE_BPS = 40;
    /// @notice Collected fee tokens are swapped once they reach 0.05% of supply...
    uint256 public constant SWAP_THRESHOLD_DIVISOR = 2_000;
    /// @notice ...and at most 0.2% of supply is swapped at a time, to limit the price impact.
    uint256 public constant SWAP_MAX_DIVISOR = 500;
    uint256 private constant SEND_GAS = 30_000;

    address public immutable creator;
    address public immutable launchpad;
    IWETH public immutable weth;
    /// @notice Where fee swaps send their WETH before it is unwrapped here.
    FeeReceiver public immutable feeReceiver;
    /// @notice Total trading fee on buys and sells, in basis points (100 = 1%).
    uint256 public immutable feeBps;

    /// @notice The launch pool. Set once by the launchpad, after the liquidity is in.
    address public pair;
    /// @notice ETH paid out so far, for the website.
    uint256 public creatorEthPaid;
    uint256 public platformEthPaid;
    /// @notice ETH a recipient refused to accept; claim it with claimEth().
    mapping(address => uint256) public pendingEth;

    bool private _swapping;

    event FeesPaid(uint256 tokensSwapped, uint256 creatorEth, uint256 platformEth);
    event EthClaimed(address indexed to, uint256 amount);

    error OnlyLaunchpad();
    error PairAlreadySet();
    error NothingToClaim();
    error ClaimFailed();

    constructor(
        string memory name_,
        string memory symbol_,
        uint256 supply_,
        address creator_,
        IWETH weth_,
        uint256 feeBps_
    ) ERC20(name_, symbol_) {
        creator = creator_;
        launchpad = msg.sender;
        weth = weth_;
        feeBps = feeBps_;
        feeReceiver = new FeeReceiver();
        _mint(msg.sender, supply_);
    }

    /// @notice Called once by the launchpad, after the pool holds the liquidity. Fees start from here.
    function setPair(address pair_) external {
        if (msg.sender != launchpad) revert OnlyLaunchpad();
        if (pair != address(0)) revert PairAlreadySet();
        pair = pair_;
    }

    /// @notice Withdraw ETH that could not be sent to you automatically.
    function claimEth() external {
        uint256 amount = pendingEth[msg.sender];
        if (amount == 0) revert NothingToClaim();
        pendingEth[msg.sender] = 0;
        (bool ok,) = msg.sender.call{value: amount}("");
        if (!ok) revert ClaimFailed();
        emit EthClaimed(msg.sender, amount);
    }

    /// @dev WETH.withdraw sends ETH here during a fee swap.
    receive() external payable {}

    function _update(address from, address to, uint256 value) internal override {
        address p = pair;
        if (p != address(0) && !_swapping && value != 0 && (from == p || to == p)) {
            if (to == p) _swapFees(p); // a sell: turn collected fees into ETH first
            uint256 fee = (value * feeBps) / BPS;
            super._update(from, address(this), fee);
            value -= fee;
        }
        super._update(from, to, value);
    }

    function _swapFees(address p) private {
        uint256 collected = balanceOf(address(this));
        uint256 supply = totalSupply();
        if (collected < supply / SWAP_THRESHOLD_DIVISOR) return;
        uint256 amount = collected < supply / SWAP_MAX_DIVISOR ? collected : supply / SWAP_MAX_DIVISOR;

        _swapping = true;
        (uint112 r0, uint112 r1,) = IUniswapV2Pair(p).getReserves();
        bool tokenIs0 = IUniswapV2Pair(p).token0() == address(this);
        (uint256 rToken, uint256 rEth) = tokenIs0 ? (uint256(r0), uint256(r1)) : (uint256(r1), uint256(r0));
        super._update(address(this), p, amount);
        uint256 amountIn = balanceOf(p) - rToken;
        uint256 inWithFee = amountIn * 997;
        uint256 ethOut = (inWithFee * rEth) / (rToken * 1000 + inWithFee);
        if (ethOut != 0) {
            try IUniswapV2Pair(p).swap(tokenIs0 ? 0 : ethOut, tokenIs0 ? ethOut : 0, address(feeReceiver), "") {
                feeReceiver.pull(weth, ethOut);
                weth.withdraw(ethOut);
                uint256 platformEth = (ethOut * PLATFORM_FEE_BPS) / feeBps;
                uint256 creatorEth = ethOut - platformEth;
                platformEthPaid += platformEth;
                creatorEthPaid += creatorEth;
                _sendEth(IFeeRecipientSource(launchpad).feeRecipient(), platformEth);
                _sendEth(creator, creatorEth);
                emit FeesPaid(amountIn, creatorEth, platformEth);
            } catch {}
        }
        _swapping = false;
    }

    function _sendEth(address to, uint256 amount) private {
        if (amount == 0) return;
        (bool ok,) = to.call{value: amount, gas: SEND_GAS}("");
        if (!ok) pendingEth[to] += amount;
    }
}
