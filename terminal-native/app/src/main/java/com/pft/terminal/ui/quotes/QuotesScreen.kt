package com.pft.terminal.ui.quotes

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShowChart
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.terminal.core.clockTime
import com.pft.terminal.core.money
import com.pft.terminal.core.price
import com.pft.terminal.core.signedMoney
import com.pft.terminal.data.dto.AccountView
import com.pft.terminal.ui.components.Chip
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.GlassIconButton
import com.pft.terminal.ui.components.RiskMeter
import com.pft.terminal.ui.components.clickableNoRipple
import com.pft.terminal.ui.components.panel
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftGradients
import com.pft.terminal.ui.theme.PftShapes

private val CATEGORY_ORDER = listOf("FX", "Metals", "Indices", "Energy", "Crypto")

// Text styles are built once instead of per row and per recomposition: the
// list redraws every second, and every allocation on that path is scroll jank.
private val SymbolStyle: TextStyle = NumericStyle.copy(fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
private val SpreadStyle: TextStyle = NumericStyle.copy(fontSize = 9.sp, letterSpacing = 0.6.sp)
private val PriceLabelStyle: TextStyle = NumericStyle.copy(fontSize = 9.sp, letterSpacing = 0.6.sp)
private val PriceValueStyle: TextStyle = NumericStyle.copy(fontSize = 15.sp, fontWeight = FontWeight.SemiBold)

/** Coarse bucket for the filter chips — good enough to make the list navigable. */
private fun categoryOf(symbol: String): String {
    val s = symbol.uppercase()
    return when {
        s.startsWith("XAU") || s.startsWith("XAG") || s.startsWith("XPT") || s.startsWith("XPD") -> "Metals"
        s.startsWith("BTC") || s.startsWith("ETH") || s.startsWith("SOL") || s.startsWith("XRP") -> "Crypto"
        s.contains("OIL") || s.contains("WTI") || s.contains("BRENT") || s.contains("NGAS") -> "Energy"
        s.contains("US30") || s.contains("US500") || s.contains("NAS") || s.contains("SPX") ||
            s.contains("GER") || s.contains("UK100") || s.contains("JP225") || s.contains("USTEC") -> "Indices"
        else -> "FX"
    }
}

@Composable
fun QuotesScreen(
    state: QuotesUiState,
    traderName: String?,
    signedIn: Boolean,
    onSignOut: () -> Unit,
    onOpenLogin: () -> Unit,
    onOpenChart: () -> Unit,
) {
    if (!signedIn) {
        GuestTradeScreen(onOpenLogin = onOpenLogin, onOpenChart = onOpenChart)
        return
    }
    var query by rememberSaveable { mutableStateOf("") }
    var category by rememberSaveable { mutableStateOf("All") }

    val categories = remember(state.rows) {
        val present = state.rows.map { categoryOf(it.quote.symbol) }.toSet()
        listOf("All") + CATEGORY_ORDER.filter { it in present }
    }
    val visible = remember(state.rows, query, category) {
        val needle = query.trim()
        state.rows.filter { row ->
            (category == "All" || categoryOf(row.quote.symbol) == category) &&
                (needle.isEmpty() || row.quote.symbol.contains(needle, ignoreCase = true))
        }
    }

    Box(
        Modifier
            .fillMaxSize()
            .background(PftGradients.Backdrop),
    ) {
        Column(Modifier.fillMaxSize()) {
            TopBar(
                account = state.account,
                traderName = traderName,
                stale = state.stale,
                at = state.at,
                onSignOut = onSignOut,
            )

            LazyColumn(
                // Shrinks above the keyboard so search results stay reachable.
                modifier = Modifier.fillMaxSize().imePadding(),
                // Bottom inset clears the floating glass tab bar, which the
                // list scrolls underneath rather than stops above.
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 104.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                item(key = "equity") { EquityCard(state.account) }

                item(key = "header") {
                    Spacer(Modifier.height(8.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            "Markets",
                            style = MaterialTheme.typography.titleLarge,
                            color = PftColors.Foreground,
                            modifier = Modifier.weight(1f),
                        )
                        LiveDot(active = !state.stale && state.rows.isNotEmpty())
                        Spacer(Modifier.width(6.dp))
                        Eyebrow(
                            if (state.stale) "OFFLINE" else "${visible.size}",
                            if (state.stale) PftColors.Amber else PftColors.Dim,
                        )
                    }
                }

                item(key = "search") {
                    SearchField(query) { query = it }
                }

                if (categories.size > 1) {
                    item(key = "chips") {
                        LazyRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            contentPadding = PaddingValues(vertical = 2.dp),
                        ) {
                            items(categories) { name ->
                                Chip(
                                    text = name,
                                    color = PftColors.Primary,
                                    selected = category == name,
                                    modifier = Modifier.clickableNoRipple { category = name },
                                )
                            }
                        }
                    }
                }

                if (state.error != null) {
                    item(key = "error") {
                        Text(
                            state.error,
                            color = PftColors.Down,
                            style = MaterialTheme.typography.bodyMedium,
                            modifier = Modifier.padding(vertical = 4.dp),
                        )
                    }
                }

                if (visible.isEmpty()) {
                    item(key = "empty") { EmptyState(hasError = state.error != null, filtered = query.isNotBlank()) }
                } else {
                    items(visible, key = { it.quote.symbol }) { row ->
                        QuoteTile(row)
                    }
                }
            }
        }
    }
}

/**
 * The Trade tab for a signed-out visitor. Quotes and orders need a trader
 * session, so the guest gets an honest preview card with the two things that
 * are actually available: the public live chart and the sign-in tab.
 */
@Composable
private fun GuestTradeScreen(
    onOpenLogin: () -> Unit,
    onOpenChart: () -> Unit,
) {
    Box(
        Modifier
            .fillMaxSize()
            .background(PftGradients.Backdrop),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 120.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Eyebrow("PFT TERMINAL", PftColors.Dim)
                    Spacer(Modifier.height(3.dp))
                    Text(
                        "Market terminal",
                        style = MaterialTheme.typography.titleMedium,
                        color = PftColors.Foreground,
                    )
                }
                Chip("GUEST", PftColors.Amber)
            }

            Spacer(Modifier.height(18.dp))

            Column(
                Modifier
                    .fillMaxWidth()
                    .panel(shape = PftShapes.Card, fill = PftColors.Surface, border = PftColors.BorderStrong)
                    .padding(20.dp),
            ) {
                Eyebrow("PREVIEW MODE", PftColors.Dim)
                Spacer(Modifier.height(8.dp))
                Text(
                    "The market is already open.",
                    style = MaterialTheme.typography.headlineSmall,
                    color = PftColors.Foreground,
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    "Browse the live chart without signing in. Sign in with your trading login to unlock live quotes, your account, positions and orders.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = PftColors.Muted,
                )
                Spacer(Modifier.height(18.dp))
                GuestButton(
                    text = "Sign in",
                    primary = true,
                    onClick = onOpenLogin,
                )
                Spacer(Modifier.height(8.dp))
                GuestButton(
                    text = "Open live chart",
                    primary = false,
                    onClick = onOpenChart,
                )
            }

            Spacer(Modifier.height(14.dp))

            Column(
                Modifier
                    .fillMaxWidth()
                    .panel(shape = PftShapes.Tile, fill = PftColors.Surface, border = PftColors.Border)
                    .padding(horizontal = 14.dp, vertical = 4.dp),
            ) {
                GuestFeature("Live chart", "44 symbols · 6 timeframes · pan & zoom")
                Box(
                    Modifier
                        .fillMaxWidth()
                        .height(1.dp)
                        .background(PftColors.Border),
                )
                GuestFeature("Order ticket", "Market and pending orders with SL/TP preview")
                Box(
                    Modifier
                        .fillMaxWidth()
                        .height(1.dp)
                        .background(PftColors.Border),
                )
                GuestFeature("Risk guards", "Daily loss and trailing drawdown at a glance")
            }
        }
    }
}

@Composable
private fun GuestFeature(title: String, detail: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier
                .size(6.dp)
                .clip(CircleShape)
                .background(PftColors.Primary.copy(alpha = 0.7f)),
        )
        Spacer(Modifier.width(10.dp))
        Column {
            Text(
                title,
                style = NumericStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.SemiBold),
                color = PftColors.Foreground,
            )
            Spacer(Modifier.height(2.dp))
            Text(
                detail,
                style = MaterialTheme.typography.bodyMedium.copy(fontSize = 11.sp),
                color = PftColors.Muted,
            )
        }
    }
}

@Composable
private fun GuestButton(
    text: String,
    primary: Boolean,
    onClick: () -> Unit,
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(48.dp)
            .clip(PftShapes.Field)
            .background(if (primary) PftColors.Primary else PftColors.SurfaceHigh)
            .border(1.dp, if (primary) Color.Transparent else PftColors.BorderStrong, PftShapes.Field)
            .clickableNoRipple(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text,
            style = MaterialTheme.typography.titleMedium.copy(
                fontWeight = FontWeight.SemiBold,
                fontSize = 14.sp,
            ),
            color = if (primary) PftColors.OnPrimary else PftColors.Foreground,
        )
    }
}

@Composable
private fun TopBar(
    account: AccountView?,
    traderName: String?,
    stale: Boolean,
    at: Long,
    onSignOut: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Eyebrow(account?.displayId ?: "PFT TERMINAL", PftColors.Dim)
            Spacer(Modifier.height(3.dp))
            Text(
                traderName?.takeIf { it.isNotBlank() } ?: "Trader",
                style = MaterialTheme.typography.titleMedium,
                color = PftColors.Foreground,
            )
        }
        if (account?.isDemo == true) {
            Chip("DEMO", PftColors.Amber)
            Spacer(Modifier.width(8.dp))
        }
        if (stale && at > 0) {
            Chip("STALE ${clockTime(at)}", PftColors.Amber)
            Spacer(Modifier.width(8.dp))
        }
        GlassIconButton(Icons.Filled.Logout, "Sign out", onSignOut)
    }
}

@Composable
private fun EquityCard(account: AccountView?) {
    val pnl = account?.floatingPnl ?: 0.0
    val pnlColor = when {
        account == null -> PftColors.Muted
        pnl > 0 -> PftColors.Up
        pnl < 0 -> PftColors.Down
        else -> PftColors.Muted
    }

    Column(
        Modifier
            .fillMaxWidth()
            .panel(shape = PftShapes.Card, fill = PftColors.Surface, border = PftColors.BorderStrong)
            .padding(18.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Eyebrow(
                if (account?.isDemo == true) "EQUITY · DEMO" else "EQUITY",
                if (account?.isDemo == true) PftColors.Amber else PftColors.Muted,
                Modifier.weight(1f),
            )
            Box(
                Modifier
                    .clip(PftShapes.Pill)
                    .background(pnlColor.copy(alpha = 0.14f))
                    .padding(horizontal = 10.dp, vertical = 5.dp),
            ) {
                Text(
                    account?.let { signedMoney(it.floatingPnl) } ?: "—",
                    style = NumericStyle.copy(fontSize = 11.sp, fontWeight = FontWeight.SemiBold),
                    color = pnlColor,
                )
            }
        }

        Spacer(Modifier.height(8.dp))
        Text(
            account?.let { money(it.equity) } ?: "—",
            style = MaterialTheme.typography.displaySmall.copy(fontFamily = NumericStyle.fontFamily),
            color = PftColors.Foreground,
        )

        Spacer(Modifier.height(18.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            StatColumn("BALANCE", account?.let { money(it.balance) } ?: "—", Modifier.weight(1f))
            StatDivider()
            StatColumn("FREE", account?.let { money(it.freeMargin) } ?: "—", Modifier.weight(1f))
            StatDivider()
            StatColumn("MARGIN", account?.let { money(it.marginUsed) } ?: "—", Modifier.weight(1f))
        }

        Spacer(Modifier.height(18.dp))
        RiskMeter(
            label = "DAILY LOSS",
            ratio = account?.dailyUsedRatio ?: 0.0,
            caption = account?.let { "${money(it.dailyLossUsd)} / ${money(it.dailyLossLimitUsd)}" } ?: "—",
        )
        Spacer(Modifier.height(12.dp))
        RiskMeter(
            label = "TRAILING DRAWDOWN",
            ratio = account?.trailingUsedRatio ?: 0.0,
            caption = account?.let { "${money(it.trailingDrawdownUsd)} / ${money(it.trailingDrawdownLimitUsd)}" } ?: "—",
        )
    }
}

@Composable
private fun StatColumn(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier) {
        Eyebrow(label, PftColors.Dim)
        Spacer(Modifier.height(4.dp))
        Text(
            value,
            style = NumericStyle.copy(fontSize = 13.sp, fontWeight = FontWeight.SemiBold),
            color = PftColors.Foreground,
            maxLines = 1,
        )
    }
}

@Composable
private fun StatDivider() {
    Box(
        Modifier
            .padding(horizontal = 12.dp)
            .width(1.dp)
            .height(30.dp)
            .background(PftColors.Border),
    )
}

@Composable
private fun SearchField(query: String, onQuery: (String) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(44.dp)
            .clip(PftShapes.Pill)
            .background(PftColors.Surface)
            .border(1.dp, PftColors.Border, PftShapes.Pill)
            .padding(horizontal = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            Icons.Filled.Search,
            contentDescription = null,
            tint = PftColors.Dim,
            modifier = Modifier.size(16.dp),
        )
        Spacer(Modifier.width(10.dp))
        BasicTextField(
            value = query,
            onValueChange = onQuery,
            singleLine = true,
            textStyle = MaterialTheme.typography.bodyMedium.copy(color = PftColors.Foreground),
            cursorBrush = SolidColor(PftColors.Primary),
            modifier = Modifier.weight(1f),
            decorationBox = { inner ->
                Box {
                    if (query.isEmpty()) {
                        Text(
                            "Search a symbol",
                            style = MaterialTheme.typography.bodyMedium,
                            color = PftColors.Dim,
                        )
                    }
                    inner()
                }
            },
        )
    }
}

@Composable
private fun QuoteTile(row: QuoteRow, modifier: Modifier = Modifier) {
    val quote = row.quote
    val tint = when (row.direction) {
        1 -> PftColors.Up
        -1 -> PftColors.Down
        else -> PftColors.Muted
    }

    // A short flash on tick: the eye catches the change without reading numbers.
    val flash = remember { Animatable(0f) }
    LaunchedEffect(quote.bid) {
        if (row.direction != 0) {
            flash.snapTo(0.16f)
            flash.animateTo(0f, tween(700))
        }
    }
    val flashColor = when (row.direction) {
        1 -> PftColors.Up
        -1 -> PftColors.Down
        else -> Color.Transparent
    }

    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(PftShapes.Tile)
            .background(PftColors.Surface)
            // The flash alpha is read in the draw phase, so the 700 ms fade
            // only invalidates drawing — it never recomposes the tile, which
            // is what kept the list janky while scrolling.
            .drawBehind {
                val alpha = flash.value
                if (alpha > 0f) drawRect(flashColor.copy(alpha = alpha))
            }
            .border(1.dp, PftColors.Border, PftShapes.Tile)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier
                .width(3.dp)
                .height(26.dp)
                .clip(PftShapes.Pill)
                .background(tint.copy(alpha = if (row.direction == 0) 0.35f else 0.9f)),
        )
        Spacer(Modifier.width(12.dp))

        Column(Modifier.weight(1f)) {
            Text(
                quote.symbol,
                style = SymbolStyle,
                color = PftColors.Foreground,
            )
            Spacer(Modifier.height(3.dp))
            Text(
                "SPREAD ${money(quote.spread, if (quote.bid >= 100.0) 2 else 5)}",
                style = SpreadStyle,
                color = PftColors.Dim,
            )
        }

        Column(horizontalAlignment = Alignment.End) {
            PriceLine("BID", price(quote.bid), tint)
            Spacer(Modifier.height(3.dp))
            PriceLine("ASK", price(quote.ask), PftColors.Muted)
        }
    }
}

@Composable
private fun PriceLine(label: String, value: String, color: Color) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(
            label,
            style = PriceLabelStyle,
            color = PftColors.Dim,
        )
        Spacer(Modifier.width(8.dp))
        Text(
            value,
            style = PriceValueStyle,
            color = color,
        )
    }
}

@Composable
private fun LiveDot(active: Boolean) {
    val transition = rememberInfiniteTransition(label = "live")
    val alpha by transition.animateFloat(
        initialValue = 0.25f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(900), RepeatMode.Reverse),
        label = "liveAlpha",
    )
    Box(
        Modifier
            .size(6.dp)
            // Alpha is applied on the layer, not read during composition: the
            // pulsing dot no longer recomposes 60 times a second.
            .graphicsLayer { this.alpha = if (active) alpha else 1f }
            .clip(CircleShape)
            .background(if (active) PftColors.Up else PftColors.Dim),
    )
}

@Composable
private fun EmptyState(hasError: Boolean, filtered: Boolean) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .panel()
            .padding(horizontal = 18.dp, vertical = 26.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        if (!hasError && !filtered) {
            CircularProgressIndicator(
                color = PftColors.Primary,
                modifier = Modifier.size(20.dp),
                strokeWidth = 2.dp,
            )
            Spacer(Modifier.height(12.dp))
            Text(
                "Connecting to the price feed",
                style = MaterialTheme.typography.bodyMedium,
                color = PftColors.Muted,
            )
        } else {
            Icon(
                Icons.Filled.ShowChart,
                contentDescription = null,
                tint = PftColors.Dim,
                modifier = Modifier.size(24.dp),
            )
            Spacer(Modifier.height(10.dp))
            Text(
                if (filtered) "No symbol matches that search" else "No prices right now",
                style = MaterialTheme.typography.bodyMedium,
                color = PftColors.Muted,
            )
        }
    }
}
