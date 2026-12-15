package com.pft.terminal.ui.chart

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.terminal.core.OrderKind
import com.pft.terminal.core.Side
import com.pft.terminal.core.formatLots
import com.pft.terminal.core.formatPrice
import com.pft.terminal.core.instrument
import com.pft.terminal.core.money
import com.pft.terminal.ui.components.Chip
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.clickableNoRipple
import com.pft.terminal.ui.components.panel
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import java.util.Locale
import kotlin.math.abs

/**
 * The order ticket docked under the chart. The chart stays visible above it so
 * the SL/TP preview lines (draggable) can be tuned while the ticket is open.
 */
@Composable
fun TicketPanel(
    state: ChartUiState,
    viewModel: ChartViewModel,
    modifier: Modifier = Modifier,
) {
    val ticket = state.ticket
    val symbol = state.symbol
    val error = ticketValidationError(state)
    val risk = state.ticketRiskUsd()
    val reward = state.ticketRewardUsd()
    val rr = state.ticketRr()
    val riskPct = state.ticketRiskPercent()
    val lots = state.ticketLots()
    val free = state.account?.freeMargin ?: 0.0
    val submitEnabled = error == null && !state.submitting
    val hint = ticket.error ?: error

    val confirmLabel = when (ticket.kind) {
        OrderKind.MARKET -> buildString {
            append(if (ticket.side == Side.BUY) "Buy " else "Sell ")
            append(lots?.let { formatLots(it) } ?: "--")
            append(" $symbol")
        }
        else -> "Place ${if (ticket.side == Side.BUY) "Buy" else "Sell"} ${ticket.kind.label}"
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .panel(PanelShape, PftColors.Surface, PftColors.BorderStrong),
    ) {
        Column(
            Modifier
                .fillMaxWidth()
                .weight(1f, fill = false)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 14.dp)
                .padding(top = 10.dp),
        ) {
            PanelHeader(
                title = if (ticket.kind == OrderKind.MARKET) "New market order" else "${ticket.kind.label} order",
                subtitle = "$symbol · ${instrument(symbol).displayName}",
                onClose = viewModel::dismissTicket,
            )

            Spacer(Modifier.height(8.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                SideTab(
                    label = "SELL",
                    price = if (state.bid > 0.0) formatPrice(symbol, state.bid) else "—",
                    selected = ticket.side == Side.SELL,
                    color = PftColors.Sell,
                    onClick = { viewModel.setTicketSide(Side.SELL) },
                    modifier = Modifier.weight(1f),
                )
                SideTab(
                    label = "BUY",
                    price = if (state.ask > 0.0) formatPrice(symbol, state.ask) else "—",
                    selected = ticket.side == Side.BUY,
                    color = PftColors.Buy,
                    onClick = { viewModel.setTicketSide(Side.BUY) },
                    modifier = Modifier.weight(1f),
                )
            }

            Spacer(Modifier.height(8.dp))

            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                OrderKind.entries.forEach { kind ->
                    Chip(
                        text = kind.label,
                        color = PftColors.Primary,
                        selected = ticket.kind == kind,
                        modifier = Modifier.clickableNoRipple { viewModel.setOrderKind(kind) },
                    )
                }
            }

            when (ticket.kind) {
                OrderKind.MARKET -> Unit
                OrderKind.LIMIT -> {
                    Spacer(Modifier.height(8.dp))
                    PriceRow(
                        label = "Limit price",
                        value = ticket.limitText,
                        color = if (ticket.side == Side.BUY) LevelTone.BuyEntry else LevelTone.SellEntry,
                        onValueChange = { viewModel.setTicketPrice(PriceField.LIMIT, it) },
                        onBump = { viewModel.bumpTicketPrice(PriceField.LIMIT, it) },
                    )
                }
                OrderKind.STOP -> {
                    Spacer(Modifier.height(8.dp))
                    PriceRow(
                        label = "Stop price",
                        value = ticket.stopText,
                        color = LevelTone.StopEntry,
                        onValueChange = { viewModel.setTicketPrice(PriceField.STOP, it) },
                        onBump = { viewModel.bumpTicketPrice(PriceField.STOP, it) },
                    )
                }
                OrderKind.STOP_LIMIT -> {
                    Spacer(Modifier.height(8.dp))
                    PriceRow(
                        label = "Stop price",
                        value = ticket.stopText,
                        color = LevelTone.StopEntry,
                        onValueChange = { viewModel.setTicketPrice(PriceField.STOP, it) },
                        onBump = { viewModel.bumpTicketPrice(PriceField.STOP, it) },
                    )
                    Spacer(Modifier.height(6.dp))
                    PriceRow(
                        label = "Limit price",
                        value = ticket.limitText,
                        color = if (ticket.side == Side.BUY) LevelTone.BuyEntry else LevelTone.SellEntry,
                        onValueChange = { viewModel.setTicketPrice(PriceField.LIMIT, it) },
                        onBump = { viewModel.bumpTicketPrice(PriceField.LIMIT, it) },
                    )
                }
            }

            Spacer(Modifier.height(8.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                Eyebrow("ENTRY", PftColors.Dim)
                Spacer(Modifier.width(6.dp))
                Text(
                    formatPrice(symbol, state.ticketEntry()),
                    style = NumericStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.SemiBold),
                    color = PftColors.Foreground,
                )
                Spacer(Modifier.weight(1f))
                if (ticket.kind == OrderKind.MARKET) {
                    Text(
                        if (ticket.side == Side.BUY) "live ask" else "live bid",
                        style = NumericStyle.copy(fontSize = 10.sp),
                        color = PftColors.Dim,
                    )
                }
            }

            Spacer(Modifier.height(8.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Column(Modifier.weight(1f)) {
                    Eyebrow("LOTS", PftColors.Dim)
                    Spacer(Modifier.height(4.dp))
                    PriceStepper(
                        value = ticket.lotsText,
                        onValueChange = viewModel::setLots,
                        onBump = { direction -> viewModel.bumpLots(if (direction > 0) 0.01 else -0.01) },
                        color = PftColors.Primary,
                        placeholder = "0.10",
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                LabelledField(
                    value = ticket.marginText,
                    onValueChange = viewModel::setTicketMargin,
                    label = "MARGIN USD",
                    suffix = "USD",
                    modifier = Modifier.weight(1f),
                )
            }

            Spacer(Modifier.height(6.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                listOf(0.01, 0.1, 0.5, 1.0).forEach { preset ->
                    val selected = lots != null && abs(lots - preset) < 1e-6
                    Chip(
                        text = formatLots(preset),
                        color = PftColors.Primary,
                        selected = selected,
                        modifier = Modifier.clickableNoRipple { viewModel.setTicketLotsPreset(preset) },
                    )
                }
                Spacer(Modifier.weight(1f))
                Text(
                    "Free ${'$'}${money(free)}",
                    style = NumericStyle.copy(fontSize = 10.sp),
                    color = PftColors.Muted,
                )
            }

            Spacer(Modifier.height(8.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ProtectionCard(
                    label = "STOP LOSS",
                    color = LevelTone.StopLoss,
                    value = ticket.stopLossText,
                    onChange = { viewModel.setTicketPrice(PriceField.STOP_LOSS, it) },
                    onBump = { viewModel.bumpTicketPrice(PriceField.STOP_LOSS, it) },
                    onClear = { viewModel.setTicketPrice(PriceField.STOP_LOSS, "") },
                    projection = if (risk > 0.0) "-${'$'}${money(risk)}" else null,
                    modifier = Modifier.weight(1f),
                )
                ProtectionCard(
                    label = "TAKE PROFIT",
                    color = LevelTone.TakeProfit,
                    value = ticket.takeProfitText,
                    onChange = { viewModel.setTicketPrice(PriceField.TAKE_PROFIT, it) },
                    onBump = { viewModel.bumpTicketPrice(PriceField.TAKE_PROFIT, it) },
                    onClear = { viewModel.setTicketPrice(PriceField.TAKE_PROFIT, "") },
                    projection = if (reward > 0.0) "+${'$'}${money(reward)}" else null,
                    modifier = Modifier.weight(1f),
                )
            }

            Spacer(Modifier.height(6.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                Eyebrow("RISK", PftColors.Dim)
                Spacer(Modifier.width(5.dp))
                Text(
                    if (risk > 0.0) {
                        "${'$'}${money(risk)}" + if (riskPct > 0.0) " (${String.format(Locale.US, "%.1f", riskPct)}%)" else ""
                    } else {
                        "—"
                    },
                    style = NumericStyle.copy(fontSize = 11.sp, fontWeight = FontWeight.Medium),
                    color = PftColors.Foreground,
                )
                Spacer(Modifier.width(10.dp))
                Eyebrow("MARGIN", PftColors.Dim)
                Spacer(Modifier.width(5.dp))
                Text(
                    "${'$'}${money(state.ticketMargin())}",
                    style = NumericStyle.copy(fontSize = 11.sp, fontWeight = FontWeight.Medium),
                    color = PftColors.Foreground,
                )
                Spacer(Modifier.weight(1f))
                if (rr != null) {
                    Eyebrow("R:R", PftColors.Dim)
                    Spacer(Modifier.width(5.dp))
                    Text(
                        "1:${String.format(Locale.US, "%.1f", rr)}",
                        style = NumericStyle.copy(fontSize = 11.sp, fontWeight = FontWeight.Medium),
                        color = PftColors.Foreground,
                    )
                }
            }

            Spacer(Modifier.height(4.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                Eyebrow("PREVIEW SL/TP ON CHART", PftColors.Dim)
                Spacer(Modifier.weight(1f))
                Switch(
                    checked = ticket.preview,
                    onCheckedChange = viewModel::setTicketPreview,
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = PftColors.OnPrimary,
                        checkedTrackColor = PftColors.Primary,
                        checkedBorderColor = PftColors.Primary,
                        uncheckedThumbColor = PftColors.Muted,
                        uncheckedTrackColor = PftColors.SurfaceHigh,
                        uncheckedBorderColor = PftColors.BorderStrong,
                    ),
                )
            }
            if (ticket.preview) {
                Text(
                    "Drag the SL / TP lines on the chart to adjust them.",
                    style = NumericStyle.copy(fontSize = 10.sp),
                    color = PftColors.Dim,
                )
            }
        }

        // Confirm button stays pinned below the scroll area so it is always one
        // tap away, even on short screens or with the keyboard open.
        Column(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp)
                .padding(top = 2.dp, bottom = 10.dp),
        ) {
            if (hint != null) {
                Text(
                    hint,
                    style = MaterialTheme.typography.bodyMedium.copy(fontSize = 11.sp),
                    color = if (ticket.error != null) PftColors.Down else PftColors.Muted,
                )
                Spacer(Modifier.height(6.dp))
            }
            TradeButton(
                text = confirmLabel,
                color = if (ticket.side == Side.BUY) PftColors.Buy else PftColors.Sell,
                onClick = viewModel::submitTicket,
                enabled = submitEnabled,
                busy = state.submitting,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

/** Thin divider used inside panels. */
@Composable
fun PanelDivider(modifier: Modifier = Modifier) {
    Spacer(
        modifier
            .fillMaxWidth()
            .height(1.dp)
            .background(PftColors.Border),
    )
}
