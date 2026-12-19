package com.pft.terminal.ui.chart

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.terminal.core.OrderKind
import com.pft.terminal.core.canOpenExposure
import com.pft.terminal.core.formatLots
import com.pft.terminal.core.formatPrice
import com.pft.terminal.core.money
import com.pft.terminal.core.openLots
import com.pft.terminal.core.signedMoney
import com.pft.terminal.core.tradingAllowed
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.clickableNoRipple
import com.pft.terminal.ui.components.panel
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftShapes

/** Rounded top corners for the docked trading panels that sit above the tab bar. */
val PanelShape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp)

/** Title row with a close button, shared by every trading panel. */
@Composable
fun PanelHeader(
    title: String,
    subtitle: String?,
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(
                title,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold, fontSize = 15.sp),
                color = PftColors.Foreground,
            )
            if (subtitle != null) {
                Spacer(Modifier.height(2.dp))
                Text(
                    subtitle,
                    style = NumericStyle.copy(fontSize = 11.sp),
                    color = PftColors.Muted,
                )
            }
        }
        Spacer(Modifier.width(8.dp))
        SheetCloseButton(onClick = onClose)
    }
}

/** The sheet's close button: collapses the sheet back to the dock. */
@Composable
fun SheetCloseButton(onClick: () -> Unit) {
    Box(
        Modifier
            .size(30.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(PftColors.SurfaceHigh)
            .clickableNoRipple(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            Icons.Filled.Close,
            contentDescription = "Close",
            tint = PftColors.Muted,
            modifier = Modifier.size(15.dp),
        )
    }
}

/**
 * Text tabs for the order kind (Market / Limit / Stop / Stop Limit), as in a
 * classic trading terminal. A [selected] value of `null` is the idle dock state:
 * nothing is underlined and every tab reads as tappable.
 */
@Composable
fun OrderKindTabs(
    selected: OrderKind?,
    onSelect: (OrderKind) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    Row(
        modifier = modifier.horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(18.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        OrderKind.entries.forEach { kind ->
            val isSelected = kind == selected
            Column(
                modifier = Modifier
                    .clip(RoundedCornerShape(6.dp))
                    .clickableNoRipple(enabled = enabled) { onSelect(kind) },
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    kind.label,
                    style = NumericStyle.copy(
                        fontSize = 12.sp,
                        fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Medium,
                    ),
                    color = when {
                        !enabled -> PftColors.Dim
                        isSelected -> PftColors.Foreground
                        selected == null -> PftColors.Foreground.copy(alpha = 0.82f)
                        else -> PftColors.Muted
                    },
                )
                Spacer(Modifier.height(3.dp))
                Box(
                    Modifier
                        .width(18.dp)
                        .height(2.dp)
                        .clip(PftShapes.Pill)
                        .background(if (isSelected) PftColors.Primary else Color.Transparent),
                )
            }
        }
    }
}

/** Compact price field with − / + steppers, mirroring the MT5-style price row. */
@Composable
fun PriceStepper(
    value: String,
    onValueChange: (String) -> Unit,
    onBump: (Int) -> Unit,
    color: Color,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    placeholder: String = "0.00",
) {
    Row(
        modifier = modifier
            .height(42.dp)
            .clip(PftShapes.Field)
            .background(PftColors.SurfaceHigh)
            .border(1.dp, color.copy(alpha = 0.35f), PftShapes.Field),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        StepButton("−", enabled) { onBump(-1) }
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            enabled = enabled,
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            textStyle = NumericStyle.copy(
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                color = PftColors.Foreground,
                textAlign = TextAlign.Center,
            ),
            cursorBrush = SolidColor(color),
            modifier = Modifier.weight(1f),
            decorationBox = { inner ->
                Box(contentAlignment = Alignment.Center) {
                    if (value.isEmpty()) {
                        Text(
                            placeholder,
                            style = NumericStyle.copy(fontSize = 14.sp),
                            color = PftColors.Dim,
                        )
                    }
                    inner()
                }
            },
        )
        StepButton("+", enabled) { onBump(1) }
    }
}

@Composable
fun StepButton(symbol: String, enabled: Boolean = true, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .width(34.dp)
            .fillMaxHeight()
            .clickable(enabled = enabled, interactionSource = null, indication = null, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            symbol,
            style = NumericStyle.copy(fontSize = 17.sp),
            color = if (enabled) PftColors.Muted else PftColors.Dim,
        )
    }
}

/** Labelled decimal field (lots, margin budget) with an optional trailing unit. */
@Composable
fun LabelledField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    suffix: String? = null,
    placeholder: String = "",
    leading: (@Composable () -> Unit)? = null,
    trailing: (@Composable () -> Unit)? = null,
) {
    Column(modifier) {
        Eyebrow(label, PftColors.Dim)
        Spacer(Modifier.height(4.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(42.dp)
                .clip(PftShapes.Field)
                .background(PftColors.SurfaceHigh)
                .border(1.dp, PftColors.Border, PftShapes.Field)
                .padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (leading != null) {
                leading()
            }
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                enabled = enabled,
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                textStyle = NumericStyle.copy(
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = PftColors.Foreground,
                    textAlign = if (leading != null) TextAlign.Center else TextAlign.Start,
                ),
                cursorBrush = SolidColor(PftColors.Primary),
                modifier = Modifier.weight(1f),
                decorationBox = { inner ->
                    Box(contentAlignment = if (leading != null) Alignment.Center else Alignment.CenterStart) {
                        if (value.isEmpty() && placeholder.isNotEmpty()) {
                            Text(
                                placeholder,
                                style = NumericStyle.copy(fontSize = 14.sp),
                                color = PftColors.Dim,
                            )
                        }
                        inner()
                    }
                },
            )
            if (trailing != null) {
                trailing()
            }
            if (suffix != null) {
                Text(
                    suffix,
                    style = NumericStyle.copy(fontSize = 10.sp),
                    color = PftColors.Dim,
                )
            }
        }
    }
}

/** Solid semantic button (BUY green / SELL red / primary white). */
@Composable
fun TradeButton(
    text: String,
    color: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    busy: Boolean = false,
) {
    Row(
        modifier = modifier
            .height(46.dp)
            .clip(PftShapes.Field)
            .background(if (enabled) color else PftColors.SurfaceHigh)
            .clickableNoRipple(enabled = enabled && !busy, onClick = onClick)
            .padding(horizontal = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
    ) {
        if (busy) {
            CircularProgressIndicator(
                color = if (enabled) PftColors.OnPrimary else PftColors.Muted,
                modifier = Modifier.size(14.dp),
                strokeWidth = 2.dp,
            )
            Spacer(Modifier.width(8.dp))
        }
        Text(
            text,
            style = NumericStyle.copy(fontSize = 13.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.2.sp),
            color = if (enabled) PftColors.OnPrimary else PftColors.Dim,
        )
    }
}

/** Quiet outline button for secondary actions. */
@Composable
fun OutlineButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    color: Color = PftColors.Foreground,
    border: Color = PftColors.BorderStrong,
    enabled: Boolean = true,
    busy: Boolean = false,
) {
    Row(
        modifier = modifier
            .height(46.dp)
            .clip(PftShapes.Field)
            .background(PftColors.SurfaceHigh)
            .border(1.dp, if (enabled) border else PftColors.Border, PftShapes.Field)
            .clickableNoRipple(enabled = enabled && !busy, onClick = onClick)
            .padding(horizontal = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
    ) {
        if (busy) {
            CircularProgressIndicator(
                color = color,
                modifier = Modifier.size(14.dp),
                strokeWidth = 2.dp,
            )
            Spacer(Modifier.width(8.dp))
        }
        Text(
            text,
            style = NumericStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.SemiBold),
            color = if (enabled) color else PftColors.Dim,
        )
    }
}

/** BUY/SELL switch inside the ticket, with the live price on the right. */
@Composable
fun SideTab(
    label: String,
    price: String,
    selected: Boolean,
    color: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .height(40.dp)
            .clip(PftShapes.Field)
            .background(if (selected) color.copy(alpha = 0.16f) else PftColors.SurfaceHigh)
            .border(1.dp, if (selected) color.copy(alpha = 0.6f) else PftColors.Border, PftShapes.Field)
            .clickableNoRipple(onClick = onClick)
            .padding(horizontal = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            label,
            style = NumericStyle.copy(fontSize = 11.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp),
            color = if (selected) color else PftColors.Muted,
        )
        Spacer(Modifier.weight(1f))
        Text(
            price,
            style = NumericStyle.copy(fontSize = 13.sp, fontWeight = FontWeight.SemiBold),
            color = if (selected) PftColors.Foreground else PftColors.Muted,
        )
    }
}

/**
 * One SL/TP card: coloured frame, stepper, a clear button and the projected
 * dollar result at the current size.
 */
@Composable
fun ProtectionCard(
    label: String,
    color: Color,
    value: String,
    onChange: (String) -> Unit,
    onBump: (Int) -> Unit,
    onClear: () -> Unit,
    projection: String?,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    Column(
        modifier = modifier
            .clip(PftShapes.Field)
            .background(color.copy(alpha = 0.06f))
            .border(1.dp, color.copy(alpha = 0.38f), PftShapes.Field)
            .padding(8.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Eyebrow(label, color, Modifier.weight(1f))
            if (value.isNotEmpty()) {
                Box(
                    Modifier
                        .size(18.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .clickableNoRipple(enabled = enabled, onClick = onClear),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        Icons.Filled.Close,
                        contentDescription = "Clear $label",
                        tint = color.copy(alpha = 0.85f),
                        modifier = Modifier.size(11.dp),
                    )
                }
            }
        }
        Spacer(Modifier.height(4.dp))
        PriceStepper(
            value = value,
            onValueChange = onChange,
            onBump = onBump,
            color = color,
            enabled = enabled,
            placeholder = "None",
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(4.dp))
        Text(
            projection ?: "—",
            style = NumericStyle.copy(fontSize = 10.sp, fontWeight = FontWeight.Medium),
            color = if (projection != null) color else PftColors.Dim,
        )
    }
}

/** Label + stepper row used for pending entry prices. */
@Composable
fun PriceRow(
    label: String,
    value: String,
    color: Color,
    onValueChange: (String) -> Unit,
    onBump: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Eyebrow(label.uppercase(), color, Modifier.width(82.dp))
        PriceStepper(
            value = value,
            onValueChange = onValueChange,
            onBump = onBump,
            color = color,
            modifier = Modifier.weight(1f),
        )
    }
}

/** Small pill that summarises an open position on the chart strip. */
@Composable
fun PositionChip(
    position: com.pft.terminal.data.dto.Position,
    onClick: () -> Unit,
) {
    val buy = position.side == "BUY"
    val pnl = position.floatingPnl
    val pnlColor = if (pnl >= 0) PftColors.Up else PftColors.Down
    val lots = position.openLots()
    Column(
        modifier = Modifier
            .width(176.dp)
            .panel(PftShapes.Tile, PftColors.Surface, PftColors.BorderStrong)
            .clickableNoRipple(onClick = onClick)
            .padding(horizontal = 11.dp, vertical = 9.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                position.symbol,
                style = NumericStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                color = PftColors.Foreground,
            )
            Spacer(Modifier.width(6.dp))
            Text(
                "${position.side} ${formatLots(lots)}",
                style = NumericStyle.copy(fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.4.sp),
                color = if (buy) PftColors.Up else PftColors.Down,
            )
            Spacer(Modifier.weight(1f))
            Text(
                signedMoney(pnl),
                style = NumericStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                color = pnlColor,
            )
        }
        Spacer(Modifier.height(4.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                "SL ${position.stopLoss?.let { formatPrice(position.symbol, it) } ?: "—"}",
                style = NumericStyle.copy(fontSize = 9.sp),
                color = if (position.stopLoss != null) LevelTone.StopLoss else PftColors.Dim,
            )
            Spacer(Modifier.width(8.dp))
            Text(
                "TP ${position.takeProfit?.let { formatPrice(position.symbol, it) } ?: "—"}",
                style = NumericStyle.copy(fontSize = 9.sp),
                color = if (position.takeProfit != null) LevelTone.TakeProfit else PftColors.Dim,
            )
        }
        Spacer(Modifier.height(2.dp))
        Text(
            "${formatPrice(position.symbol, position.entryPrice)} → ${formatPrice(position.symbol, position.currentPrice)}",
            style = NumericStyle.copy(fontSize = 9.sp),
            color = PftColors.Dim,
        )
    }
}

/** Small card for a resting pending order on the chart strip. */
@Composable
fun PendingChip(
    order: com.pft.terminal.data.dto.PendingOrder,
    onClick: () -> Unit,
) {
    val buy = order.side == "BUY"
    val kind = pendingKind(order.type)
    val price = if (kind == OrderKind.STOP) (order.stopPrice ?: order.limitPrice) else order.limitPrice
    Column(
        modifier = Modifier
            .width(150.dp)
            .panel(PftShapes.Tile, PftColors.Surface, PftColors.BorderStrong)
            .clickableNoRipple(onClick = onClick)
            .padding(horizontal = 11.dp, vertical = 9.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                order.symbol,
                style = NumericStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                color = PftColors.Foreground,
            )
            Spacer(Modifier.width(6.dp))
            Text(
                kind.label.uppercase(),
                style = NumericStyle.copy(fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.4.sp),
                color = LevelTone.StopEntry,
            )
        }
        Spacer(Modifier.height(4.dp))
        Text(
            "${order.side} ${formatLots(order.sizeLots)} @ ${formatPrice(order.symbol, price)}",
            style = NumericStyle.copy(fontSize = 10.sp),
            color = if (buy) PftColors.Up else PftColors.Down,
        )
    }
}

/** Slim status line: equity and free margin above the trade bar. */
@Composable
fun AccountStrip(state: ChartUiState, modifier: Modifier = Modifier) {
    val account = state.account
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Eyebrow("EQUITY", PftColors.Dim)
        Spacer(Modifier.width(5.dp))
        Text(
            account?.let { "$" + money(it.equity) } ?: "—",
            style = NumericStyle.copy(fontSize = 11.sp, fontWeight = FontWeight.SemiBold),
            color = PftColors.Foreground,
        )
        Spacer(Modifier.width(12.dp))
        Eyebrow("FREE", PftColors.Dim)
        Spacer(Modifier.width(5.dp))
        Text(
            account?.let { "$" + money(it.freeMargin) } ?: "—",
            style = NumericStyle.copy(fontSize = 11.sp, fontWeight = FontWeight.SemiBold),
            color = PftColors.Foreground,
        )
        if (account?.isDemo == true) {
            Spacer(Modifier.width(10.dp))
            Text(
                "DEMO",
                style = NumericStyle.copy(fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp),
                color = PftColors.Amber,
            )
        }
        Spacer(Modifier.weight(1f))
        if (account != null && !canOpenExposure(account)) {
            Text(
                if (tradingAllowed(account)) "VALUATION HOLD" else "TRADING OFF",
                style = NumericStyle.copy(fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp),
                color = PftColors.Amber,
            )
        }
    }
}
