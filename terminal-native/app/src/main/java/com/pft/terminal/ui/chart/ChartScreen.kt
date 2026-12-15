package com.pft.terminal.ui.chart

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
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShowChart
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.StarBorder
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.pft.terminal.core.CANDLE_SYMBOLS
import com.pft.terminal.core.CHART_TIMEFRAMES
import com.pft.terminal.core.price
import com.pft.terminal.core.symbolCategory
import com.pft.terminal.core.timeframeSeconds
import com.pft.terminal.ui.components.Chip
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.clickableNoRipple
import com.pft.terminal.ui.components.panel
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftGradients
import com.pft.terminal.ui.theme.PftShapes

@Composable
fun ChartScreen(
    state: ChartUiState,
    onSelectSymbol: (String) -> Unit,
    onSelectTimeframe: (String) -> Unit,
    onToggleFavourite: () -> Unit,
    onRetry: () -> Unit,
) {
    var pickerOpen by rememberSaveable { mutableStateOf(false) }

    Box(
        Modifier
            .fillMaxSize()
            .background(PftGradients.Backdrop),
    ) {
        // Bottom inset keeps the time axis clear of the floating glass tab bar.
        Column(Modifier.fillMaxSize().padding(bottom = 96.dp)) {
            ChartHeader(
                state = state,
                onOpenPicker = { pickerOpen = true },
                onToggleFavourite = onToggleFavourite,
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
                        modifier = Modifier.clickableNoRipple { onSelectTimeframe(option.id) },
                    )
                }
            }

            Box(Modifier.fillMaxSize().padding(top = 8.dp)) {
                // One bar is not a chart: a fresh tick store returns a single
                // candle for a wide timeframe, and a lone rectangle reads as a
                // rendering bug. Show the explanation instead.
                val enough = state.candles.size >= 2
                when {
                    !enough && state.error != null -> ChartMessage(
                        title = "Chart unavailable",
                        detail = state.error,
                        action = "Retry",
                        onAction = onRetry,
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
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(start = 10.dp),
                        )
                    }
                }
            }
        }
    }

    if (pickerOpen) {
        SymbolPickerDialog(
            current = state.symbol,
            favourites = state.favourites,
            onPick = {
                onSelectSymbol(it)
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
                price(state.lastPrice),
                style = NumericStyle.copy(fontSize = 15.sp, fontWeight = FontWeight.SemiBold),
                color = PftColors.Foreground,
            )
        }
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
