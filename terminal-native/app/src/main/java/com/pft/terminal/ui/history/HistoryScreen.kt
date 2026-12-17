package com.pft.terminal.ui.history

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.History
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.terminal.core.clockTime
import com.pft.terminal.core.formatLots
import com.pft.terminal.core.formatPrice
import com.pft.terminal.core.money
import com.pft.terminal.core.tradeTime
import com.pft.terminal.data.dto.TradeHistory
import com.pft.terminal.ui.chart.OutlineButton
import com.pft.terminal.ui.chart.TradeButton
import com.pft.terminal.ui.components.Chip
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.clickableNoRipple
import com.pft.terminal.ui.components.panel
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftGradients
import com.pft.terminal.ui.theme.PftShapes

private const val FILTER_ALL = 0
private const val FILTER_WINS = 1
private const val FILTER_LOSSES = 2

/**
 * The History tab: closed trades for the live account with realised P&L, entry
 * and exit prices and the close reason. Rows come straight from the account
 * book the server returns (latest 50 trades) — the screen only formats them.
 */
@Composable
fun HistoryScreen(
    state: HistoryUiState,
    signedIn: Boolean,
    viewModel: HistoryViewModel,
    onOpenLogin: () -> Unit,
) {
    LaunchedEffect(signedIn) {
        if (signedIn) viewModel.start() else viewModel.stop()
    }
    // Leaving the tab stops the poller and drops the previous account's rows.
    DisposableEffect(Unit) {
        onDispose { viewModel.stop() }
    }

    if (!signedIn) {
        GuestHistoryScreen(onOpenLogin = onOpenLogin)
        return
    }

    var filter by rememberSaveable { mutableIntStateOf(FILTER_ALL) }
    val all = state.trades
    val wins = all.count { it.pnl > 0 }
    val losses = all.count { it.pnl < 0 }
    val netTotal = all.sumOf { it.pnl }
    val visible = when (filter) {
        FILTER_WINS -> all.filter { it.pnl > 0 }
        FILTER_LOSSES -> all.filter { it.pnl < 0 }
        else -> all
    }
    val winRate = if (all.isEmpty()) "—" else "${(wins * 100.0 / all.size).toInt()}%"

    Box(
        Modifier
            .fillMaxSize()
            .background(PftGradients.Backdrop),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            item(key = "header") {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Eyebrow(
                            state.account?.displayId?.takeIf { it.isNotBlank() } ?: "PFT TERMINAL",
                            PftColors.Dim,
                        )
                        Spacer(Modifier.height(3.dp))
                        Text(
                            "History",
                            style = MaterialTheme.typography.titleLarge,
                            color = PftColors.Foreground,
                        )
                    }
                    if (state.account?.isDemo == true) {
                        Chip("DEMO", PftColors.Amber)
                        Spacer(Modifier.width(8.dp))
                    }
                    if (state.stale && state.at > 0) {
                        Chip("STALE ${clockTime(state.at)}", PftColors.Amber)
                    }
                }
            }

            if (all.isNotEmpty()) {
                item(key = "summary") { HistorySummary(netTotal, winRate, all.size, wins, losses) }

                item(key = "filters") {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Chip(
                            text = "All ${all.size}",
                            color = PftColors.Primary,
                            selected = filter == FILTER_ALL,
                            modifier = Modifier.clickableNoRipple { filter = FILTER_ALL },
                        )
                        Chip(
                            text = "Wins $wins",
                            color = PftColors.Up,
                            selected = filter == FILTER_WINS,
                            modifier = Modifier.clickableNoRipple { filter = FILTER_WINS },
                        )
                        Chip(
                            text = "Losses $losses",
                            color = PftColors.Down,
                            selected = filter == FILTER_LOSSES,
                            modifier = Modifier.clickableNoRipple { filter = FILTER_LOSSES },
                        )
                    }
                }
            }

            if (state.error != null && all.isNotEmpty()) {
                item(key = "error") {
                    Text(
                        state.error,
                        style = MaterialTheme.typography.bodyMedium.copy(fontSize = 11.sp),
                        color = PftColors.Amber,
                    )
                }
            }

            when {
                all.isEmpty() && state.loading -> item(key = "loading") { LoadingHistory() }
                all.isEmpty() && state.error != null -> item(key = "failed") {
                    HistoryError(message = state.error, onRetry = viewModel::retry)
                }
                all.isEmpty() -> item(key = "empty") { EmptyHistory() }
                visible.isEmpty() -> item(key = "filtered-empty") {
                    Text(
                        if (filter == FILTER_WINS) "No winning trades in this list."
                        else "No losing trades in this list.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = PftColors.Muted,
                        modifier = Modifier.padding(vertical = 8.dp),
                    )
                }
                else -> items(visible, key = { it.id }) { trade ->
                    TradeRow(trade)
                }
            }
        }
    }
}

@Composable
private fun HistorySummary(
    netTotal: Double,
    winRate: String,
    total: Int,
    wins: Int,
    losses: Int,
) {
    val tone = when {
        netTotal > 0 -> PftColors.Up
        netTotal < 0 -> PftColors.Down
        else -> PftColors.Foreground
    }
    Column(
        Modifier
            .fillMaxWidth()
            .panel(shape = PftShapes.Card, fill = PftColors.Surface, border = PftColors.BorderStrong)
            .padding(18.dp),
    ) {
        Eyebrow("REALISED P&L · LATEST $total", PftColors.Muted)
        Spacer(Modifier.height(8.dp))
        Text(
            signedUsd(netTotal),
            style = MaterialTheme.typography.headlineSmall.copy(
                fontFamily = NumericStyle.fontFamily,
                fontWeight = FontWeight.SemiBold,
            ),
            color = tone,
        )

        Spacer(Modifier.height(16.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            SummaryStat("WIN RATE", winRate, Modifier.weight(1f))
            SummaryStat("WINS", wins.toString(), Modifier.weight(1f), PftColors.Up)
            SummaryStat("LOSSES", losses.toString(), Modifier.weight(1f), PftColors.Down)
        }
        Spacer(Modifier.height(12.dp))
        Text(
            "Closed trades from the server · most recent ${total} kept per account",
            style = MaterialTheme.typography.bodyMedium.copy(fontSize = 10.sp),
            color = PftColors.Dim,
        )
    }
}

@Composable
private fun SummaryStat(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    color: Color = PftColors.Foreground,
) {
    Column(modifier) {
        Eyebrow(label, PftColors.Dim)
        Spacer(Modifier.height(4.dp))
        Text(
            value,
            style = NumericStyle.copy(fontSize = 14.sp, fontWeight = FontWeight.SemiBold),
            color = color,
            maxLines = 1,
        )
    }
}

@Composable
private fun TradeRow(trade: TradeHistory) {
    val buy = trade.side.equals("BUY", ignoreCase = true)
    val sideColor = if (buy) PftColors.Up else PftColors.Down
    val pnlColor = when {
        trade.pnl > 0 -> PftColors.Up
        trade.pnl < 0 -> PftColors.Down
        else -> PftColors.Muted
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .panel(shape = PftShapes.Tile, fill = PftColors.Surface, border = PftColors.Border)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier
                .width(3.dp)
                .height(36.dp)
                .clip(PftShapes.Pill)
                .background(sideColor.copy(alpha = 0.85f)),
        )
        Spacer(Modifier.width(11.dp))

        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    trade.symbol,
                    style = NumericStyle.copy(fontSize = 14.sp, fontWeight = FontWeight.SemiBold),
                    color = PftColors.Foreground,
                )
                Spacer(Modifier.width(8.dp))
                SideTag(if (buy) "BUY" else "SELL", sideColor)
                Spacer(Modifier.width(8.dp))
                Text(
                    "${formatLots(trade.sizeLots)} lots",
                    style = NumericStyle.copy(fontSize = 10.sp),
                    color = PftColors.Muted,
                )
            }
            Spacer(Modifier.height(4.dp))
            Text(
                "${formatPrice(trade.symbol, trade.entryPrice)}  →  ${formatPrice(trade.symbol, trade.exitPrice)}",
                style = NumericStyle.copy(fontSize = 11.sp),
                color = PftColors.Muted,
            )
            Spacer(Modifier.height(4.dp))
            Text(
                "${closeReasonLabel(trade.closeReason)} · ${tradeTime(trade.closedAt)}",
                style = MaterialTheme.typography.bodyMedium.copy(fontSize = 10.sp),
                color = PftColors.Dim,
            )
        }

        Spacer(Modifier.width(8.dp))
        Column(horizontalAlignment = Alignment.End) {
            Text(
                signedUsd(trade.pnl),
                style = NumericStyle.copy(fontSize = 14.sp, fontWeight = FontWeight.SemiBold),
                color = pnlColor,
                maxLines = 1,
            )
            Spacer(Modifier.height(4.dp))
            Text(
                when {
                    trade.pnl > 0 -> "PROFIT"
                    trade.pnl < 0 -> "LOSS"
                    else -> "FLAT"
                },
                style = NumericStyle.copy(fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp),
                color = pnlColor,
            )
        }
    }
}

@Composable
private fun SideTag(text: String, color: Color) {
    Box(
        Modifier
            .clip(PftShapes.Pill)
            .background(color.copy(alpha = 0.14f))
            .padding(horizontal = 6.dp, vertical = 2.dp),
    ) {
        Text(
            text,
            style = NumericStyle.copy(fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp),
            color = color,
        )
    }
}

@Composable
private fun LoadingHistory() {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .panel()
            .padding(horizontal = 18.dp, vertical = 26.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        CircularProgressIndicator(
            color = PftColors.Primary,
            modifier = Modifier.size(20.dp),
            strokeWidth = 2.dp,
        )
        Spacer(Modifier.height(12.dp))
        Text(
            "Loading trade history",
            style = MaterialTheme.typography.bodyMedium,
            color = PftColors.Muted,
        )
    }
}

@Composable
private fun EmptyHistory() {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .panel()
            .padding(horizontal = 18.dp, vertical = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Icon(
            Icons.Filled.History,
            contentDescription = null,
            tint = PftColors.Dim,
            modifier = Modifier.size(26.dp),
        )
        Spacer(Modifier.height(10.dp))
        Text(
            "No closed trades yet",
            style = MaterialTheme.typography.titleMedium,
            color = PftColors.Foreground,
        )
        Spacer(Modifier.height(6.dp))
        Text(
            "Closed positions will appear here with realised P&L, entry and exit prices and the close reason.",
            style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp),
            color = PftColors.Muted,
        )
    }
}

@Composable
private fun HistoryError(message: String, onRetry: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .panel()
            .padding(horizontal = 18.dp, vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            "History unavailable",
            style = MaterialTheme.typography.titleMedium,
            color = PftColors.Foreground,
        )
        Spacer(Modifier.height(6.dp))
        Text(
            message,
            style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp),
            color = PftColors.Down,
        )
        Spacer(Modifier.height(14.dp))
        OutlineButton(text = "Retry", onClick = onRetry, modifier = Modifier.fillMaxWidth())
    }
}

/**
 * History tab for a signed-out visitor: closed trades need a trader session, so
 * the guest gets an honest pointer to the sign-in form in the Account tab.
 */
@Composable
private fun GuestHistoryScreen(onOpenLogin: () -> Unit) {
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
                        "History",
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
                Eyebrow("SIGN IN REQUIRED", PftColors.Dim)
                Spacer(Modifier.height(8.dp))
                Text(
                    "Your closed trades live here.",
                    style = MaterialTheme.typography.headlineSmall,
                    color = PftColors.Foreground,
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    "Sign in with your trading login to see realised P&L, entry and exit prices and the close reason for every closed position.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = PftColors.Muted,
                )
                Spacer(Modifier.height(18.dp))
                TradeButton(
                    text = "Sign in",
                    color = PftColors.Primary,
                    onClick = onOpenLogin,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
    }
}

private fun signedUsd(value: Double): String = when {
    value > 0 -> "+\$" + money(value)
    value < 0 -> "-\$" + money(-value)
    else -> "\$" + money(0.0)
}

private fun closeReasonLabel(reason: String): String = when (reason.uppercase()) {
    "TAKE_PROFIT" -> "Take profit"
    "STOP_LOSS" -> "Stop loss"
    "MANUAL" -> "Manual close"
    "LIQUIDATION_BREACH" -> "Liquidation"
    else -> reason
        .replace('_', ' ')
        .lowercase()
        .replaceFirstChar { it.uppercase() }
        .ifBlank { "Closed" }
}
