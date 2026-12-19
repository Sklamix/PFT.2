package com.pft.terminal.ui.chart

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.MoreHoriz
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShowChart
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.StarBorder
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.pft.terminal.core.CANDLE_SYMBOLS
import com.pft.terminal.core.CHART_TIMEFRAMES
import com.pft.terminal.core.OrderKind
import com.pft.terminal.core.Side
import com.pft.terminal.core.canOpenExposure
import com.pft.terminal.core.formatLots
import com.pft.terminal.core.formatPrice
import com.pft.terminal.core.instrument
import com.pft.terminal.core.openLots
import com.pft.terminal.core.pointSize
import com.pft.terminal.core.signedMoney
import com.pft.terminal.core.symbolCategory
import com.pft.terminal.core.timeframeSeconds
import com.pft.terminal.data.dto.PendingOrder
import com.pft.terminal.data.dto.Position
import com.pft.terminal.ui.SoundEffects
import com.pft.terminal.ui.components.Chip
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.clickableNoRipple
import com.pft.terminal.ui.components.panel
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftGradients
import com.pft.terminal.ui.theme.PftShapes
import kotlinx.coroutines.delay
import java.util.Locale

private enum class ChartPanel { Ticket, Protection, Pending, Position }

@Composable
fun ChartScreen(
    state: ChartUiState,
    viewModel: ChartViewModel,
    onOpenLogin: () -> Unit = {},
) {
    var pickerOpen by rememberSaveable { mutableStateOf(false) }
    var closeIntent by remember { mutableStateOf<CloseIntent?>(null) }
    var cancelOrder by remember { mutableStateOf<PendingOrder?>(null) }
    var bulkAction by remember { mutableStateOf<BulkAction?>(null) }
    val context = LocalContext.current

    // Calm cues for trade outcomes (opened, closed, pending, error).
    LaunchedEffect(Unit) {
        SoundEffects.warm(context)
        viewModel.cues.collect { SoundEffects.play(context, it) }
    }

    val levels = remember(
        state.symbol,
        state.ticket,
        state.protection,
        state.pendingEdit,
        state.positions,
        state.pendingOrders,
    ) {
        allChartLevels(state)
    }

    // The window is not resized by the keyboard (edge-to-edge), so the chart
    // and the trading sheet make room for the IME themselves.
    val keyboardOpen = WindowInsets.ime.getBottom(LocalDensity.current) > 0

    val activePosition = state.activePositionId?.let { id -> state.positions.firstOrNull { it.id == id } }
    val protection = state.protection
    val pendingEdit = state.pendingEdit
    val panel: ChartPanel? = when {
        state.ticket.open -> ChartPanel.Ticket
        protection != null && activePosition != null -> ChartPanel.Protection
        pendingEdit != null -> ChartPanel.Pending
        activePosition != null -> ChartPanel.Position
        else -> null
    }

    BoxWithConstraints(
        Modifier
            .fillMaxSize()
            .background(PftGradients.Backdrop)
            .imePadding(),
    ) {
        // With the keyboard open the sheet may use almost all of the reduced
        // height; otherwise it leaves the upper part of the chart visible.
        val maxSheetHeight = maxHeight * (if (keyboardOpen) 0.88f else 0.58f)
        var sheetHeightPx by remember { mutableIntStateOf(0) }
        var sheetOffsetPx by remember { mutableFloatStateOf(0f) }
        LaunchedEffect(panel == null) {
            if (panel == null) {
                sheetHeightPx = 0
                sheetOffsetPx = 0f
            }
        }
        // The chart draws above the sheet: its plot is squeezed into the
        // visible part, so candles and SL/TP lines never hide behind the sheet.
        val targetInset = if (panel != null) (sheetHeightPx - sheetOffsetPx).coerceAtLeast(0f) else 0f
        val animatedInset by animateFloatAsState(
            targetValue = targetInset,
            animationSpec = tween(180, easing = FastOutSlowInEasing),
            label = "chartInset",
        )
        // Once the sheet closes the dock returns and the chart regains its
        // full height at once; keeping the old inset for a frame would squash
        // the plot into the dock.
        val chartInset = if (panel != null) animatedInset else 0f

        Column(Modifier.fillMaxSize()) {
            ChartHeader(
                state = state,
                onOpenPicker = { pickerOpen = true },
                onToggleFavourite = viewModel::toggleFavourite,
            )

            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 2.dp),
            ) {
                items(CHART_TIMEFRAMES) { option ->
                    Chip(
                        text = option.id,
                        color = PftColors.Primary,
                        selected = state.timeframe == option.id,
                        modifier = Modifier.clickableNoRipple { viewModel.selectTimeframe(option.id) },
                    )
                }
            }

            Box(Modifier.fillMaxWidth().weight(1f).padding(top = 8.dp)) {
                val enough = state.candles.size >= 2
                when {
                    !enough && state.error != null -> ChartMessage(
                        title = "Chart unavailable",
                        detail = state.error,
                        action = "Retry",
                        onAction = viewModel::retry,
                    )
                    !enough && state.loading -> ChartMessage(
                        title = "Loading candles",
                        detail = null,
                        busy = true,
                    )
                    !enough -> ChartMessage(
                        title = if (state.collecting) "Building history" else "Not enough candles yet",
                        detail = "Candles are built from live ticks. Try 1m or check back in a few minutes.",
                    )
                    else -> key(state.symbol, state.timeframe) {
                        CandleChart(
                            candles = state.candles,
                            timeframeSeconds = timeframeSeconds(state.timeframe),
                            lastPrice = state.lastPrice,
                            symbol = state.symbol,
                            levels = levels,
                            onLevelDrag = viewModel::dragLevel,
                            bottomInsetPx = chartInset,
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(start = 10.dp),
                        )
                    }
                }

                NoticeBanner(
                    notice = state.notice,
                    onDismiss = viewModel::clearNotice,
                    modifier = Modifier.align(Alignment.TopCenter),
                )
            }

            // The compact dock is only shown while no trading sheet is open.
            if (panel == null) {
                Column(
                    Modifier
                        .fillMaxWidth()
                        .padding(bottom = if (keyboardOpen) 12.dp else 96.dp),
                ) {
                    TradeDock(
                        state = state,
                        onOpenTicket = { side, kind -> viewModel.openTicket(side, kind) },
                        onOpenPosition = viewModel::openPosition,
                        onOpenPending = viewModel::openPending,
                        onBulk = { bulkAction = it },
                        onOpenLogin = onOpenLogin,
                    )
                }
            }
        }

        if (panel != null) {
            TradingSheet(
                onCollapse = {
                    when (panel) {
                        ChartPanel.Ticket -> viewModel.dismissTicket()
                        else -> viewModel.closePanel()
                    }
                },
                onOffsetChange = { sheetOffsetPx = it },
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .heightIn(max = maxSheetHeight)
                    .onSizeChanged { sheetHeightPx = it.height },
            ) { dragModifier ->
                when (panel) {
                    ChartPanel.Ticket -> TicketPanel(
                        state = state,
                        viewModel = viewModel,
                        modifier = Modifier.weight(1f, fill = false),
                        dragModifier = dragModifier,
                    )
                    ChartPanel.Protection -> ProtectionPanel(
                        state = state,
                        draft = protection!!,
                        viewModel = viewModel,
                        modifier = Modifier.weight(1f, fill = false),
                        dragModifier = dragModifier,
                    )
                    ChartPanel.Pending -> PendingPanel(
                        state = state,
                        edit = pendingEdit!!,
                        viewModel = viewModel,
                        onRequestCancel = { cancelOrder = it },
                        modifier = Modifier.weight(1f, fill = false),
                        dragModifier = dragModifier,
                    )
                    ChartPanel.Position -> PositionPanel(
                        state = state,
                        position = activePosition!!,
                        viewModel = viewModel,
                        onRequestClose = { position, lots -> closeIntent = CloseIntent(position, lots) },
                        modifier = Modifier.weight(1f, fill = false),
                        dragModifier = dragModifier,
                    )
                }
            }
        }
    }

    closeIntent?.let { intent ->
        val position = intent.position
        val open = position.openLots()
        val full = intent.lots == null
        val closingLots = if (full) open else intent.lots ?: 0.0
        ConfirmDialog(
            title = if (full) "Close position?" else "Close ${formatLots(closingLots)} lots?",
            body = buildString {
                append("${position.side} ${formatLots(closingLots)} ${position.symbol}\n")
                append("Floating P&L ${signedMoney(position.floatingPnl)}")
                if (full) {
                    append("\nCloses at the current market price.")
                } else {
                    append("\nCloses part of ${formatLots(open)} lots at the current market price.")
                }
            },
            confirmLabel = if (full) "Close position" else "Close ${formatLots(closingLots)}",
            confirmColor = PftColors.Down,
            busy = state.busyPositionId == position.id,
            onConfirm = {
                viewModel.closePosition(position.id, intent.lots)
                closeIntent = null
            },
            onDismiss = { closeIntent = null },
        )
    }

    cancelOrder?.let { order ->
        ConfirmDialog(
            title = "Cancel pending order?",
            body = "${order.side} ${formatLots(order.sizeLots)} ${order.symbol} · ${pendingKind(order.type).label} @ " +
                formatPrice(
                    order.symbol,
                    if (pendingKind(order.type) == com.pft.terminal.core.OrderKind.STOP) {
                        order.stopPrice ?: order.limitPrice
                    } else {
                        order.limitPrice
                    },
                ),
            confirmLabel = "Cancel order",
            confirmColor = PftColors.Down,
            busy = state.busyPendingId == order.id,
            onConfirm = {
                viewModel.cancelPending(order.id)
                cancelOrder = null
            },
            onDismiss = { cancelOrder = null },
        )
    }

    bulkAction?.let { action ->
        when (action) {
            BulkAction.CloseAll -> ConfirmDialog(
                title = "Close all positions?",
                body = "Closes ${state.positions.size} open ${if (state.positions.size == 1) "position" else "positions"} at the current market price.",
                confirmLabel = "Close all",
                confirmColor = PftColors.Down,
                busy = state.bulkBusy,
                onConfirm = {
                    viewModel.closeAllPositions()
                    bulkAction = null
                },
                onDismiss = { bulkAction = null },
            )
            BulkAction.CancelAll -> ConfirmDialog(
                title = "Cancel all pending orders?",
                body = "Cancels ${state.pendingOrders.size} pending ${if (state.pendingOrders.size == 1) "order" else "orders"}.",
                confirmLabel = "Cancel all",
                confirmColor = PftColors.Down,
                busy = state.bulkBusy,
                onConfirm = {
                    viewModel.cancelAllPending()
                    bulkAction = null
                },
                onDismiss = { bulkAction = null },
            )
        }
    }

    if (pickerOpen) {
        SymbolPickerDialog(
            current = state.symbol,
            favourites = state.favourites,
            onPick = {
                viewModel.selectSymbol(it)
                pickerOpen = false
            },
            onDismiss = { pickerOpen = false },
        )
    }
}

@Composable
private fun ChartHeader(
    state: ChartUiState,
    onOpenPicker: () -> Unit,
    onToggleFavourite: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            modifier = Modifier
                .clip(PftShapes.Pill)
                .background(PftColors.Surface)
                .border(1.dp, PftColors.Border, PftShapes.Pill)
                .clickableNoRipple(onClick = onOpenPicker)
                .padding(start = 14.dp, end = 8.dp, top = 9.dp, bottom = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                state.symbol,
                style = NumericStyle.copy(fontSize = 15.sp, fontWeight = FontWeight.SemiBold),
                color = PftColors.Foreground,
            )
            Spacer(Modifier.width(4.dp))
            Icon(
                Icons.Filled.ExpandMore,
                contentDescription = "Choose symbol",
                tint = PftColors.Muted,
                modifier = Modifier.size(18.dp),
            )
        }

        Spacer(Modifier.width(8.dp))

        val favourite = state.symbol in state.favourites
        Box(
            modifier = Modifier
                .size(38.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(PftColors.Surface)
                .border(1.dp, PftColors.Border, RoundedCornerShape(12.dp))
                .clickableNoRipple(onClick = onToggleFavourite),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                if (favourite) Icons.Filled.Star else Icons.Filled.StarBorder,
                contentDescription = if (favourite) "Remove from favourites" else "Add to favourites",
                tint = if (favourite) PftColors.Amber else PftColors.Muted,
                modifier = Modifier.size(18.dp),
            )
        }

        Spacer(Modifier.weight(1f))

        if (state.lastPrice > 0.0) {
            Text(
                formatPrice(state.symbol, state.lastPrice),
                style = NumericStyle.copy(fontSize = 15.sp, fontWeight = FontWeight.SemiBold),
                color = PftColors.Foreground,
            )
        }
    }
}

/** Bottom trading area when no panel is open: account strip, book strip and BUY/SELL bar. */
@Composable
private fun TradeDock(
    state: ChartUiState,
    onOpenTicket: (Side, OrderKind) -> Unit,
    onOpenPosition: (String) -> Unit,
    onOpenPending: (String) -> Unit,
    onBulk: (BulkAction) -> Unit,
    onOpenLogin: () -> Unit,
) {
    Column(Modifier.fillMaxWidth()) {
        if (!state.signedIn) {
            // Guests get the live chart; quotes and orders need a trader session.
            GuestTradeDock(onOpenLogin = onOpenLogin)
        } else {
            AccountStrip(state)
            val positions = state.positions.filter { it.symbol == state.symbol }
            val pendings = state.pendingOrders.filter { it.symbol == state.symbol }
            if (positions.isNotEmpty() || pendings.isNotEmpty()) {
                BookStrip(
                    state = state,
                    positions = positions,
                    pendings = pendings,
                    onOpenPosition = onOpenPosition,
                    onOpenPending = onOpenPending,
                    onBulk = onBulk,
                )
            }
            // Quick order-kind tabs: one tap opens the sheet already set to that
            // kind, the same way a terminal's order dock works.
            OrderKindTabs(
                selected = null,
                onSelect = { kind -> onOpenTicket(state.ticket.side, kind) },
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .padding(top = 2.dp, bottom = 2.dp),
            )
            TradeBar(state = state, onOpenTicket = { side -> onOpenTicket(side, OrderKind.MARKET) })
        }
    }
}

@Composable
private fun GuestTradeDock(onOpenLogin: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 8.dp)
            .panel(PftShapes.Tile, PftColors.Surface, PftColors.BorderStrong)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Eyebrow("VIEW-ONLY MODE", PftColors.Dim)
            Spacer(Modifier.height(3.dp))
            Text(
                "Sign in to see quotes and trade",
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
                color = PftColors.Foreground,
            )
        }
        Spacer(Modifier.width(10.dp))
        TradeButton(
            text = "Sign in",
            color = PftColors.Primary,
            onClick = onOpenLogin,
        )
    }
}

@Composable
private fun BookStrip(
    state: ChartUiState,
    positions: List<Position>,
    pendings: List<PendingOrder>,
    onOpenPosition: (String) -> Unit,
    onOpenPending: (String) -> Unit,
    onBulk: (BulkAction) -> Unit,
) {
    var menuOpen by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxWidth().padding(top = 6.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Eyebrow("OPEN BOOK · ${state.symbol}", PftColors.Dim)
            Spacer(Modifier.weight(1f))
            Box {
                Box(
                    modifier = Modifier
                        .size(26.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(PftColors.SurfaceHigh)
                        .clickableNoRipple { menuOpen = true },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        Icons.Filled.MoreHoriz,
                        contentDescription = "Book actions",
                        tint = PftColors.Muted,
                        modifier = Modifier.size(16.dp),
                    )
                }
                DropdownMenu(
                    expanded = menuOpen,
                    onDismissRequest = { menuOpen = false },
                ) {
                    DropdownMenuItem(
                        text = {
                            Text(
                                "Close all positions (${state.positions.size})",
                                style = MaterialTheme.typography.bodyMedium,
                                color = if (state.positions.isNotEmpty()) PftColors.Down else PftColors.Dim,
                            )
                        },
                        enabled = state.positions.isNotEmpty() && !state.bulkBusy,
                        onClick = {
                            menuOpen = false
                            onBulk(BulkAction.CloseAll)
                        },
                    )
                    DropdownMenuItem(
                        text = {
                            Text(
                                "Cancel all pending (${state.pendingOrders.size})",
                                style = MaterialTheme.typography.bodyMedium,
                                color = if (state.pendingOrders.isNotEmpty()) PftColors.Foreground else PftColors.Dim,
                            )
                        },
                        enabled = state.pendingOrders.isNotEmpty() && !state.bulkBusy,
                        onClick = {
                            menuOpen = false
                            onBulk(BulkAction.CancelAll)
                        },
                    )
                }
            }
        }
        Spacer(Modifier.height(6.dp))
        LazyRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            contentPadding = PaddingValues(horizontal = 16.dp),
        ) {
            items(positions, key = { "pos-${it.id}" }) { position ->
                PositionChip(position) { onOpenPosition(position.id) }
            }
            items(pendings, key = { "pend-${it.id}" }) { order ->
                PendingChip(order) { onOpenPending(order.id) }
            }
        }
    }
}

@Composable
private fun TradeBar(
    state: ChartUiState,
    onOpenTicket: (Side) -> Unit,
) {
    val symbol = state.symbol
    val ready = state.quoteReady()
    val enabled = ready && canOpenExposure(state.account)
    val spreadPoints = if (ready) (state.ask - state.bid).coerceAtLeast(0.0) / pointSize(symbol) else 0.0
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        TradeSideButton(
            label = "SELL",
            price = if (state.bid > 0.0) formatPrice(symbol, state.bid) else "—",
            color = PftColors.Sell,
            enabled = enabled,
            onClick = { onOpenTicket(Side.SELL) },
            modifier = Modifier.weight(1f),
        )
        Column(Modifier.width(56.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Eyebrow("SPREAD", PftColors.Dim)
            Spacer(Modifier.height(2.dp))
            Text(
                if (ready) String.format(Locale.US, if (spreadPoints >= 10.0) "%.0f" else "%.1f", spreadPoints) else "—",
                style = NumericStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.SemiBold),
                color = PftColors.Muted,
            )
        }
        TradeSideButton(
            label = "BUY",
            price = if (state.ask > 0.0) formatPrice(symbol, state.ask) else "—",
            color = PftColors.Buy,
            enabled = enabled,
            onClick = { onOpenTicket(Side.BUY) },
            modifier = Modifier.weight(1f),
        )
    }
}

@Composable
private fun TradeSideButton(
    label: String,
    price: String,
    color: Color,
    enabled: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .height(54.dp)
            .clip(PftShapes.Field)
            .background(if (enabled) color else PftColors.SurfaceHigh)
            .border(1.dp, if (enabled) Color.Transparent else PftColors.Border, PftShapes.Field)
            .clickableNoRipple(enabled = enabled, onClick = onClick)
            .padding(horizontal = 14.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Text(
            label,
            style = NumericStyle.copy(fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.7.sp),
            color = if (enabled) PftColors.OnPrimary.copy(alpha = 0.75f) else PftColors.Dim,
        )
        Spacer(Modifier.height(1.dp))
        Text(
            price,
            style = NumericStyle.copy(fontSize = 16.sp, fontWeight = FontWeight.Bold),
            color = if (enabled) PftColors.OnPrimary else PftColors.Dim,
        )
    }
}

/** Short-lived pill at the top of the chart for trade results and errors. */
@Composable
private fun NoticeBanner(
    notice: TradeNotice?,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
) {
    if (notice == null) return
    LaunchedEffect(notice.id) {
        delay(3200)
        onDismiss()
    }
    Box(
        modifier = modifier
            .padding(top = 6.dp, start = 16.dp, end = 16.dp)
            .clip(PftShapes.Pill)
            .background(if (notice.error) PftColors.Down.copy(alpha = 0.94f) else PftColors.SurfaceHigh)
            .border(
                1.dp,
                if (notice.error) Color.Transparent else PftColors.BorderStrong,
                PftShapes.Pill,
            )
            .clickableNoRipple(onClick = onDismiss)
            .padding(horizontal = 14.dp, vertical = 9.dp),
    ) {
        Text(
            notice.message,
            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
            color = if (notice.error) Color.White else PftColors.Foreground,
        )
    }
}

@Composable
private fun ChartMessage(
    title: String,
    detail: String?,
    busy: Boolean = false,
    action: String? = null,
    onAction: (() -> Unit)? = null,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 24.dp, vertical = 24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        if (busy) {
            CircularProgressIndicator(
                color = PftColors.Primary,
                modifier = Modifier.size(20.dp),
                strokeWidth = 2.dp,
            )
            Spacer(Modifier.height(14.dp))
        } else {
            Icon(
                Icons.Filled.ShowChart,
                contentDescription = null,
                tint = PftColors.Dim,
                modifier = Modifier.size(26.dp),
            )
            Spacer(Modifier.height(12.dp))
        }
        Text(title, style = MaterialTheme.typography.titleMedium, color = PftColors.Foreground)
        if (detail != null) {
            Spacer(Modifier.height(6.dp))
            Text(
                detail,
                style = MaterialTheme.typography.bodyMedium,
                color = PftColors.Muted,
            )
        }
        if (action != null && onAction != null) {
            Spacer(Modifier.height(16.dp))
            Box(
                modifier = Modifier
                    .clip(PftShapes.Pill)
                    .background(PftColors.Primary)
                    .clickableNoRipple(onClick = onAction)
                    .padding(horizontal = 18.dp, vertical = 9.dp),
            ) {
                Text(
                    action,
                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                    color = PftColors.OnPrimary,
                )
            }
        }
    }
}

@Composable
private fun SymbolPickerDialog(
    current: String,
    favourites: Set<String>,
    onPick: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    var query by remember { mutableStateOf("") }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .height(560.dp)
                .panel(shape = PftShapes.Card, fill = PftColors.Surface, border = PftColors.BorderStrong)
                .padding(16.dp),
        ) {
            Text("Symbol", style = MaterialTheme.typography.titleLarge, color = PftColors.Foreground)
            Spacer(Modifier.height(12.dp))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(42.dp)
                    .clip(PftShapes.Pill)
                    .background(PftColors.SurfaceHigh)
                    .border(1.dp, PftColors.Border, PftShapes.Pill)
                    .padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(
                    Icons.Filled.Search,
                    contentDescription = null,
                    tint = PftColors.Dim,
                    modifier = Modifier.size(16.dp),
                )
                Spacer(Modifier.width(8.dp))
                BasicTextField(
                    value = query,
                    onValueChange = { query = it },
                    singleLine = true,
                    textStyle = MaterialTheme.typography.bodyMedium.copy(color = PftColors.Foreground),
                    cursorBrush = SolidColor(PftColors.Primary),
                    modifier = Modifier.weight(1f),
                    decorationBox = { inner ->
                        Box {
                            if (query.isEmpty()) {
                                Text(
                                    "Search symbol",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = PftColors.Dim,
                                )
                            }
                            inner()
                        }
                    },
                )
            }

            Spacer(Modifier.height(10.dp))

            val needle = query.trim().uppercase()
            val filtered = CANDLE_SYMBOLS.filter { needle.isEmpty() || it.contains(needle) }
            val starred = filtered.filter { it in favourites }
            val rest = filtered.filterNot { it in favourites }

            LazyColumn(Modifier.fillMaxSize()) {
                if (starred.isNotEmpty()) {
                    item(key = "fav-header") {
                        Eyebrow("FAVOURITES", PftColors.Dim, Modifier.padding(vertical = 6.dp))
                    }
                    items(starred, key = { "fav-$it" }) { symbol ->
                        SymbolRow(symbol, current == symbol, starred = true, onPick = onPick)
                    }
                    item(key = "all-header") {
                        Eyebrow("ALL SYMBOLS", PftColors.Dim, Modifier.padding(top = 12.dp, bottom = 6.dp))
                    }
                }
                items(rest, key = { "all-$it" }) { symbol ->
                    SymbolRow(symbol, current == symbol, starred = symbol in favourites, onPick = onPick)
                }
            }
        }
    }
}

@Composable
private fun SymbolRow(
    symbol: String,
    selected: Boolean,
    starred: Boolean,
    onPick: (String) -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(PftShapes.Field)
            .clickableNoRipple { onPick(symbol) }
            .padding(horizontal = 10.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            symbol,
            style = NumericStyle.copy(
                fontSize = 14.sp,
                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            ),
            color = if (selected) PftColors.Foreground else PftColors.Foreground.copy(alpha = 0.86f),
        )
        Spacer(Modifier.width(10.dp))
        Eyebrow(symbolCategory(symbol), PftColors.Dim)
        Spacer(Modifier.weight(1f))
        if (starred) {
            Icon(
                Icons.Filled.Star,
                contentDescription = null,
                tint = PftColors.Amber,
                modifier = Modifier.size(14.dp),
            )
        }
        if (selected) {
            Spacer(Modifier.width(8.dp))
            Text(
                "ACTIVE",
                style = NumericStyle.copy(fontSize = 9.sp, letterSpacing = 0.8.sp),
                color = PftColors.Primary,
            )
        }
    }
}
