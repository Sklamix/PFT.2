package com.pft.terminal.ui.chart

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
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.pft.terminal.core.MIN_LOTS
import com.pft.terminal.core.OrderKind
import com.pft.terminal.core.Side
import com.pft.terminal.core.calculatePnlUsd
import com.pft.terminal.core.floorLots
import com.pft.terminal.core.formatLots
import com.pft.terminal.core.formatPrice
import com.pft.terminal.core.money
import com.pft.terminal.core.normalizeLots
import com.pft.terminal.core.openLots
import com.pft.terminal.core.parseDecimal
import com.pft.terminal.core.riskReward
import com.pft.terminal.core.sanitizeDecimalInput
import com.pft.terminal.core.signedMoney
import com.pft.terminal.data.dto.PendingOrder
import com.pft.terminal.data.dto.Position
import com.pft.terminal.ui.components.Chip
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.clickableNoRipple
import com.pft.terminal.ui.components.panel
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftShapes
import java.util.Locale
import kotlin.math.abs

/** Bulk action waiting for confirmation. */
enum class BulkAction { CloseAll, CancelAll }

/** What the close dialog is about to do: the whole position or a slice of it. */
data class CloseIntent(val position: Position, val lots: Double?)

/**
 * Details and actions for one open position: close (full or partial), modify
 * SL/TP (with the preview drawn on the chart) or jump back to the ticket.
 */
@Composable
fun PositionPanel(
    state: ChartUiState,
    position: Position,
    viewModel: ChartViewModel,
    onRequestClose: (Position, Double?) -> Unit,
    modifier: Modifier = Modifier,
    dragModifier: Modifier = Modifier,
) {
    val buy = position.side == "BUY"
    val lots = position.openLots()
    val pnl = position.floatingPnl
    val pnlColor = if (pnl >= 0.0) PftColors.Up else PftColors.Down
    val busy = state.busyPositionId == position.id

    Column(modifier.fillMaxWidth()) {
        Column(
            Modifier
                .fillMaxWidth()
                .weight(1f, fill = false)
                .verticalScroll(rememberScrollState())
                .padding(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 12.dp),
        ) {
            PanelHeader(
                title = "${position.symbol} · ${position.side} ${formatLots(lots)}",
                subtitle = "Entry ${formatPrice(position.symbol, position.entryPrice)} → ${formatPrice(position.symbol, position.currentPrice)}",
                onClose = viewModel::closePanel,
                modifier = dragModifier,
            )

            Spacer(Modifier.height(8.dp))

            Row(verticalAlignment = Alignment.Bottom) {
                Column(Modifier.weight(1f)) {
                    Eyebrow("FLOATING P&L", PftColors.Dim)
                    Spacer(Modifier.height(2.dp))
                    Text(
                        signedMoney(pnl),
                        style = NumericStyle.copy(fontSize = 26.sp, fontWeight = FontWeight.Bold),
                        color = pnlColor,
                    )
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text(
                        "SL ${position.stopLoss?.let { formatPrice(position.symbol, it) } ?: "—"}",
                        style = NumericStyle.copy(fontSize = 11.sp, fontWeight = FontWeight.Medium),
                        color = if (position.stopLoss != null) LevelTone.StopLoss else PftColors.Dim,
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        "TP ${position.takeProfit?.let { formatPrice(position.symbol, it) } ?: "—"}",
                        style = NumericStyle.copy(fontSize = 11.sp, fontWeight = FontWeight.Medium),
                        color = if (position.takeProfit != null) LevelTone.TakeProfit else PftColors.Dim,
                    )
                }
            }

            Spacer(Modifier.height(10.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlineButton(
                    text = "Modify SL/TP",
                    onClick = { viewModel.beginProtectionEdit(position.id) },
                    enabled = !busy,
                    modifier = Modifier.weight(1f),
                )
                OutlineButton(
                    text = "Close position",
                    onClick = { onRequestClose(position, null) },
                    color = PftColors.Down,
                    border = PftColors.Down.copy(alpha = 0.5f),
                    enabled = !busy,
                    busy = busy,
                    modifier = Modifier.weight(1f),
                )
            }

            if (lots > MIN_LOTS + 1e-9) {
                Spacer(Modifier.height(10.dp))
                PanelDivider()
                Spacer(Modifier.height(10.dp))
                Eyebrow("PARTIAL CLOSE", PftColors.Dim)
                Spacer(Modifier.height(6.dp))

                var partialText by remember(position.id, lots) {
                    mutableStateOf(formatLots(floorLots(lots / 2.0).coerceAtLeast(MIN_LOTS)))
                }
                val partialLots = parseDecimal(partialText)?.let { normalizeLots(it) }
                val partialValid = partialLots != null && partialLots >= MIN_LOTS && partialLots <= lots + 1e-6

                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(0.25, 0.5, 0.75).forEach { fraction ->
                        val q = floorLots(lots * fraction).coerceAtLeast(MIN_LOTS)
                        val selected = partialLots != null && abs(partialLots - q) < 1e-6
                        Chip(
                            text = "${(fraction * 100).toInt()}%",
                            color = PftColors.Primary,
                            selected = selected,
                            modifier = Modifier.clickableNoRipple { partialText = formatLots(q) },
                        )
                    }
                }

                Spacer(Modifier.height(8.dp))

                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.Bottom,
                ) {
                    LabelledField(
                        value = partialText,
                        onValueChange = { partialText = sanitizeDecimalInput(it) },
                        label = "LOTS TO CLOSE",
                        suffix = "of ${formatLots(lots)}",
                        modifier = Modifier.weight(1f),
                    )
                    OutlineButton(
                        text = "Close ${partialLots?.let { formatLots(it) } ?: "…"}",
                        onClick = { partialLots?.let { onRequestClose(position, it) } },
                        color = PftColors.Down,
                        border = PftColors.Down.copy(alpha = 0.5f),
                        enabled = partialValid && !busy,
                        modifier = Modifier.weight(1f),
                    )
                }
            }
        }
    }
}

/** SL/TP editor for an open position; lines are mirrored and draggable on the chart. */
@Composable
fun ProtectionPanel(
    state: ChartUiState,
    draft: ProtectionDraft,
    viewModel: ChartViewModel,
    modifier: Modifier = Modifier,
    dragModifier: Modifier = Modifier,
) {
    val stop = parseDecimal(draft.stopLossText)
    val take = parseDecimal(draft.takeProfitText)
    val risk = stop?.let { abs(calculatePnlUsd(draft.symbol, draft.side, draft.lots, draft.entryPrice, it)) } ?: 0.0
    val reward = take?.let { abs(calculatePnlUsd(draft.symbol, draft.side, draft.lots, draft.entryPrice, it)) } ?: 0.0
    val rr = riskReward(draft.entryPrice, stop, take)
    val error = protectionValidationError(draft)
    val busy = state.busyPositionId == draft.positionId
    val hint = draft.error ?: error

    Column(modifier.fillMaxWidth()) {
        Column(
            Modifier
                .fillMaxWidth()
                .weight(1f, fill = false)
                .verticalScroll(rememberScrollState())
                .padding(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 12.dp),
        ) {
            PanelHeader(
                title = "Modify SL/TP",
                subtitle = "${draft.symbol} · ${draft.side.name} ${formatLots(draft.lots)} @ ${formatPrice(draft.symbol, draft.entryPrice)}",
                onClose = viewModel::closePanel,
                modifier = dragModifier,
            )

            Spacer(Modifier.height(8.dp))

            Text(
                "Drag the SL / TP lines on the chart or type a price.",
                style = MaterialTheme.typography.bodyMedium.copy(fontSize = 11.sp),
                color = PftColors.Muted,
            )

            Spacer(Modifier.height(8.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ProtectionCard(
                    label = "STOP LOSS",
                    color = LevelTone.StopLoss,
                    value = draft.stopLossText,
                    onChange = { viewModel.setProtectionPrice(PriceField.STOP_LOSS, it) },
                    onBump = { viewModel.bumpProtectionPrice(PriceField.STOP_LOSS, it) },
                    onClear = { viewModel.setProtectionPrice(PriceField.STOP_LOSS, "") },
                    projection = if (risk > 0.0) "-${'$'}${money(risk)}" else null,
                    enabled = !busy,
                    modifier = Modifier.weight(1f),
                )
                ProtectionCard(
                    label = "TAKE PROFIT",
                    color = LevelTone.TakeProfit,
                    value = draft.takeProfitText,
                    onChange = { viewModel.setProtectionPrice(PriceField.TAKE_PROFIT, it) },
                    onBump = { viewModel.bumpProtectionPrice(PriceField.TAKE_PROFIT, it) },
                    onClear = { viewModel.setProtectionPrice(PriceField.TAKE_PROFIT, "") },
                    projection = if (reward > 0.0) "+${'$'}${money(reward)}" else null,
                    enabled = !busy,
                    modifier = Modifier.weight(1f),
                )
            }

            Spacer(Modifier.height(6.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                Eyebrow("RISK", PftColors.Dim)
                Spacer(Modifier.width(5.dp))
                Text(
                    if (risk > 0.0) "${'$'}${money(risk)}" else "—",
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

            if (hint != null) {
                Spacer(Modifier.height(6.dp))
                Text(
                    hint,
                    style = MaterialTheme.typography.bodyMedium.copy(fontSize = 11.sp),
                    color = if (draft.error != null) PftColors.Down else PftColors.Muted,
                )
            }

            Spacer(Modifier.height(10.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlineButton(
                    text = "Remove",
                    onClick = viewModel::removeProtection,
                    color = PftColors.Down,
                    border = PftColors.Down.copy(alpha = 0.5f),
                    enabled = !busy,
                    modifier = Modifier.weight(1f),
                )
                TradeButton(
                    text = "Save protection",
                    color = PftColors.Primary,
                    onClick = viewModel::saveProtection,
                    enabled = error == null && !busy,
                    busy = busy,
                    modifier = Modifier.weight(1.5f),
                )
            }
        }
    }
}

/** Price editor for a resting pending order; the entry line is draggable on the chart. */
@Composable
fun PendingPanel(
    state: ChartUiState,
    edit: PendingEdit,
    viewModel: ChartViewModel,
    onRequestCancel: (PendingOrder) -> Unit,
    modifier: Modifier = Modifier,
    dragModifier: Modifier = Modifier,
) {
    val error = pendingEditValidationError(edit, state.bid, state.ask)
    val busy = state.busyPendingId == edit.orderId
    val hint = edit.error ?: error
    val order = state.pendingOrders.firstOrNull { it.id == edit.orderId }

    Column(modifier.fillMaxWidth()) {
        Column(
            Modifier
                .fillMaxWidth()
                .weight(1f, fill = false)
                .verticalScroll(rememberScrollState())
                .padding(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 12.dp),
        ) {
            PanelHeader(
                title = "${edit.kind.label} order",
                subtitle = "${edit.symbol} · ${edit.side.name} ${formatLots(edit.lots)}",
                onClose = viewModel::closePanel,
                modifier = dragModifier,
            )

            Spacer(Modifier.height(8.dp))

            if (edit.kind == OrderKind.LIMIT || edit.kind == OrderKind.STOP_LIMIT) {
                PriceRow(
                    label = "Limit price",
                    value = edit.limitText,
                    color = if (edit.side == Side.BUY) LevelTone.BuyEntry else LevelTone.SellEntry,
                    onValueChange = { viewModel.setPendingPrice(PriceField.LIMIT, it) },
                    onBump = { viewModel.bumpPendingPrice(PriceField.LIMIT, it) },
                )
                Spacer(Modifier.height(6.dp))
            }
            if (edit.kind == OrderKind.STOP || edit.kind == OrderKind.STOP_LIMIT) {
                PriceRow(
                    label = "Stop price",
                    value = edit.stopText,
                    color = LevelTone.StopEntry,
                    onValueChange = { viewModel.setPendingPrice(PriceField.STOP, it) },
                    onBump = { viewModel.bumpPendingPrice(PriceField.STOP, it) },
                )
                Spacer(Modifier.height(6.dp))
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                Eyebrow("LIVE", PftColors.Dim)
                Spacer(Modifier.width(6.dp))
                Text(
                    "bid ${formatPrice(edit.symbol, state.bid)} · ask ${formatPrice(edit.symbol, state.ask)}",
                    style = NumericStyle.copy(fontSize = 11.sp),
                    color = PftColors.Muted,
                )
            }

            if (hint != null) {
                Spacer(Modifier.height(6.dp))
                Text(
                    hint,
                    style = MaterialTheme.typography.bodyMedium.copy(fontSize = 11.sp),
                    color = if (edit.error != null) PftColors.Down else PftColors.Muted,
                )
            }

            Spacer(Modifier.height(10.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlineButton(
                    text = "Cancel order",
                    onClick = { order?.let(onRequestCancel) },
                    color = PftColors.Down,
                    border = PftColors.Down.copy(alpha = 0.5f),
                    enabled = order != null && !busy,
                    modifier = Modifier.weight(1f),
                )
                TradeButton(
                    text = "Update price",
                    color = PftColors.Primary,
                    onClick = viewModel::savePendingEdit,
                    enabled = error == null && !busy,
                    busy = busy,
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}

/** Styled confirmation dialog for closes, cancels and bulk actions. */
@Composable
fun ConfirmDialog(
    title: String,
    body: String,
    confirmLabel: String,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
    confirmColor: Color = PftColors.Primary,
    busy: Boolean = false,
) {
    Dialog(onDismissRequest = { if (!busy) onDismiss() }) {
        Column(
            modifier = modifier
                .fillMaxWidth()
                .panel(PftShapes.Card, PftColors.Surface, PftColors.BorderStrong)
                .padding(18.dp),
        ) {
            Text(
                title,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                color = PftColors.Foreground,
            )
            Spacer(Modifier.height(8.dp))
            Text(
                body,
                style = MaterialTheme.typography.bodyMedium,
                color = PftColors.Muted,
            )
            Spacer(Modifier.height(16.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlineButton(
                    text = "Cancel",
                    onClick = onDismiss,
                    enabled = !busy,
                    modifier = Modifier.weight(1f),
                )
                TradeButton(
                    text = confirmLabel,
                    color = confirmColor,
                    onClick = onConfirm,
                    enabled = !busy,
                    busy = busy,
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}
