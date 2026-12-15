package com.pft.terminal.core

/**
 * Symbol metadata mirrored from `lib/constants/symbols.ts`.
 *
 * The server stays the source of truth for money; these specs only drive the
 * client-side previews (pip value, margin, projected SL/TP P&L) and price
 * formatting, so they must use the same lot sizes, pip sizes and decimals as
 * the web terminal.
 */
data class Instrument(
    val symbol: String,
    val displayName: String,
    val pipSize: Double,
    val lotSize: Double,
    val priceDecimals: Int,
    val category: String,
    val mockBasePrice: Double,
    val available: Boolean = true,
)

private fun fx(symbol: String, pipSize: Double, decimals: Int, base: Double) = Instrument(
    symbol = symbol,
    displayName = symbol.take(3) + "/" + symbol.drop(3),
    pipSize = pipSize,
    lotSize = 100_000.0,
    priceDecimals = decimals,
    category = "forex",
    mockBasePrice = base,
)

private fun index(symbol: String, decimals: Int, base: Double) = Instrument(
    symbol = symbol,
    displayName = symbol,
    pipSize = 1.0,
    lotSize = 1.0,
    priceDecimals = decimals,
    category = "index",
    mockBasePrice = base,
)

private val FOREX_INSTRUMENTS = listOf(
    fx("EURUSD", 0.0001, 5, 1.1214),
    fx("GBPUSD", 0.0001, 5, 1.3387),
    fx("USDJPY", 0.01, 3, 157.1),
    fx("USDCHF", 0.0001, 5, 0.8217),
    fx("AUDUSD", 0.0001, 5, 0.7023),
    fx("USDCAD", 0.0001, 5, 1.4005),
    fx("NZDUSD", 0.0001, 5, 0.5686),
    fx("EURGBP", 0.0001, 5, 0.8372),
    fx("EURJPY", 0.01, 3, 176.113),
    fx("EURCHF", 0.0001, 5, 0.922),
    fx("EURAUD", 0.0001, 5, 1.5979),
    fx("EURCAD", 0.0001, 5, 1.5715),
    fx("EURNZD", 0.0001, 5, 1.9737),
    fx("GBPJPY", 0.01, 3, 210.353),
    fx("GBPCHF", 0.0001, 5, 1.1013),
    fx("GBPAUD", 0.0001, 5, 1.9086),
    fx("GBPCAD", 0.0001, 5, 1.877),
    fx("GBPNZD", 0.0001, 5, 2.3574),
    fx("AUDJPY", 0.01, 3, 110.214),
    fx("AUDCHF", 0.0001, 5, 0.577),
    fx("AUDCAD", 0.0001, 5, 0.9835),
    fx("AUDNZD", 0.0001, 5, 1.2352),
    fx("NZDJPY", 0.01, 3, 89.224),
    fx("NZDCHF", 0.0001, 5, 0.4671),
    fx("NZDCAD", 0.0001, 5, 0.7962),
    fx("CADJPY", 0.01, 3, 112.067),
    fx("CHFJPY", 0.01, 3, 191.008),
    fx("CADCHF", 0.0001, 5, 0.5867),
)

private val INDEX_INSTRUMENTS = listOf(
    index("US500", 2, 7636.0),
    index("US100", 2, 29025.0),
    index("US30", 2, 52274.0),
    index("US2000", 2, 2779.0),
    index("GER40", 2, 25139.0),
    index("UK100", 2, 10696.0),
    index("FRA40", 2, 7782.0),
    index("EU50", 2, 6067.0),
    index("JPN225", 1, 62612.0),
    index("HK50", 2, 23098.0),
    index("AUS200", 2, 8736.0),
    index("CN50", 2, 13010.0),
)

private val METAL_AND_CRYPTO_INSTRUMENTS = listOf(
    Instrument("XAUUSD", "XAU/USD", 0.01, 100.0, 2, "metal", 4140.0),
    Instrument("XAGUSD", "XAG/USD", 0.01, 5000.0, 3, "metal", 54.8),
    Instrument("COPPER", "COPPER", 0.0005, 25_000.0, 4, "metal", 6.4024),
    Instrument("BTCUSD", "BTC/USD", 1.0, 1.0, 2, "crypto", 81_500.0),
)

val INSTRUMENTS: Map<String, Instrument> =
    (FOREX_INSTRUMENTS + INDEX_INSTRUMENTS + METAL_AND_CRYPTO_INSTRUMENTS).associateBy { it.symbol }

/** Unknown symbols fall back to EURUSD, same as `getSymbol` on the web. */
fun instrument(symbol: String): Instrument = INSTRUMENTS[symbol] ?: INSTRUMENTS.getValue("EURUSD")

/** Symbols with a live quote/candle provider (mirrors `AVAILABLE_SYMBOLS`). */
fun isTradableSymbol(symbol: String): Boolean = INSTRUMENTS[symbol]?.available == true
