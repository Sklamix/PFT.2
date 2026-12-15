package com.pft.terminal.core

/**
 * Symbols the candle endpoint accepts (`CANDLE_SYMBOLS` in `lib/market/yahoo.ts`).
 * Kept in the same order as the server so the picker reads the same as the web.
 */
val CANDLE_SYMBOLS = listOf(
    "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD",
    "EURGBP", "EURJPY", "EURCHF", "EURAUD", "EURCAD", "EURNZD",
    "GBPJPY", "GBPCHF", "GBPAUD", "GBPCAD", "GBPNZD",
    "AUDJPY", "AUDCHF", "AUDCAD", "AUDNZD", "NZDJPY", "NZDCHF", "NZDCAD",
    "CADJPY", "CHFJPY", "CADCHF",
    "XAGUSD", "COPPER", "XAUUSD", "BTCUSD",
    "US500", "US100", "US30", "US2000", "GER40", "UK100", "FRA40", "EU50",
    "JPN225", "HK50", "AUS200", "CN50",
)

/** Timeframes offered on the phone; the server accepts more. */
val CHART_TIMEFRAMES = listOf(
    TimeframeOption("1m", 60),
    TimeframeOption("5m", 300),
    TimeframeOption("15m", 900),
    TimeframeOption("1h", 3600),
    TimeframeOption("4h", 14400),
    TimeframeOption("1d", 86400),
)

data class TimeframeOption(val id: String, val seconds: Int)

fun timeframeSeconds(id: String): Int =
    CHART_TIMEFRAMES.firstOrNull { it.id == id }?.seconds ?: 900

/** Coarse bucket used by the symbol picker, same rule as the trade tab. */
fun symbolCategory(symbol: String): String {
    val s = symbol.uppercase()
    return when {
        s.startsWith("XAU") || s.startsWith("XAG") || s.startsWith("XPT") || s.startsWith("XPD") -> "Metals"
        s.startsWith("BTC") || s.startsWith("ETH") || s.startsWith("SOL") || s.startsWith("XRP") -> "Crypto"
        s == "COPPER" -> "Metals"
        s.contains("OIL") || s.contains("WTI") || s.contains("BRENT") || s.contains("NGAS") -> "Energy"
        s == "US500" || s == "US100" || s == "US30" || s == "US2000" || s == "GER40" || s == "UK100" ||
            s == "FRA40" || s == "EU50" || s == "JPN225" || s == "HK50" || s == "AUS200" || s == "CN50" -> "Indices"
        else -> "FX"
    }
}
