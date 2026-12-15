package com.pft.terminal.ui.chart

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.terminal.core.axisTime
import com.pft.terminal.core.price
import com.pft.terminal.data.dto.Candle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftFont
import kotlin.math.floor
import kotlin.math.roundToInt

private const val MIN_VISIBLE = 20
private const val MAX_VISIBLE = 220
private const val DEFAULT_VISIBLE = 60f

/**
 * Candlestick chart drawn on a plain Canvas — no WebView, no chart library.
 *
 * The viewport is described by two floats: how many bars fit (`visibleCount`)
 * and which bar sits at the right edge (`endIndex`). Both stay fractional so a
 * drag moves the chart smoothly instead of snapping bar by bar; only the
 * drawing step rounds to integers.
 *
 * Pinch zooms, horizontal drag pans, and the chart keeps following the live
 * edge until the user pans away from it.
 */
@Composable
fun CandleChart(
    candles: List<Candle>,
    timeframeSeconds: Int,
    lastPrice: Double,
    modifier: Modifier = Modifier,
) {
    val density = LocalDensity.current
    val axisWidthPx = with(density) { 58.dp.toPx() }
    val timeAxisPx = with(density) { 22.dp.toPx() }
    val topPadPx = with(density) { 10.dp.toPx() }
    val textMeasurer = rememberTextMeasurer()

    var visibleCount by remember { mutableFloatStateOf(DEFAULT_VISIBLE) }
    var endIndex by remember { mutableFloatStateOf(0f) }
    var lastSeen by remember { mutableFloatStateOf(0f) }
    var initialised by remember { mutableStateOf(false) }

    val lastIndex = (candles.size - 1).coerceAtLeast(0).toFloat()
    val latestLast by rememberUpdatedState(lastIndex)

    LaunchedEffect(candles.size, candles.lastOrNull()?.time) {
        if (candles.isEmpty()) return@LaunchedEffect
        val newLast = (candles.size - 1).toFloat()
        when {
            !initialised -> {
                endIndex = newLast
                initialised = true
            }
            // Was pinned to the right edge -> keep following new bars.
            endIndex >= lastSeen - 0.5f -> endIndex = newLast
            else -> endIndex = endIndex.coerceIn(0f, newLast)
        }
        lastSeen = newLast
        val maxVis = (newLast + 1f).coerceAtMost(MAX_VISIBLE.toFloat())
        val minVis = MIN_VISIBLE.toFloat().coerceAtMost(maxVis)
        visibleCount = visibleCount.coerceIn(minVis, maxVis)
        endIndex = endIndex.coerceIn((visibleCount - 1f).coerceAtMost(newLast), newLast)
    }

    val gridColor = PftColors.Border
    val labelStyle = TextStyle(
        color = PftColors.Dim,
        fontSize = 9.sp,
        fontFamily = PftFont,
        fontFeatureSettings = "tnum",
    )
    val tagStyle = TextStyle(
        color = PftColors.OnPrimary,
        fontSize = 9.sp,
        fontFamily = PftFont,
        fontFeatureSettings = "tnum",
    )

    Canvas(
        modifier = modifier
            .fillMaxSize()
            .pointerInput(Unit) {
                detectTransformGestures { _, pan, zoom, _ ->
                    val plotW = (size.width - axisWidthPx).coerceAtLeast(1f)
                    val slot = plotW / visibleCount.coerceAtLeast(1f)
                    val maxIdx = latestLast
                    val maxVis = (maxIdx + 1f).coerceAtMost(MAX_VISIBLE.toFloat()).coerceAtLeast(1f)
                    val minVis = MIN_VISIBLE.toFloat().coerceAtMost(maxVis)

                    if (zoom != 1f) {
                        visibleCount = (visibleCount / zoom).coerceIn(minVis, maxVis)
                    }
                    if (pan.x != 0f) {
                        endIndex -= pan.x / slot
                    }
                    val low = (visibleCount - 1f).coerceAtMost(maxIdx)
                    endIndex = endIndex.coerceIn(low, maxIdx)
                }
            },
    ) {
        if (candles.isEmpty()) return@Canvas

        val plotLeft = 0f
        val plotRight = size.width - axisWidthPx
        val plotTop = topPadPx
        val plotBottom = size.height - timeAxisPx
        val plotW = (plotRight - plotLeft).coerceAtLeast(1f)
        val plotH = (plotBottom - plotTop).coerceAtLeast(1f)

        val count = visibleCount.coerceIn(1f, candles.size.toFloat())
        val end = endIndex.coerceIn(0f, candles.lastIndex.toFloat())
        val startIdx = floor(end - count + 1f).toInt().coerceAtLeast(0)
        val endIdx = floor(end).toInt().coerceAtMost(candles.lastIndex)
        if (endIdx < startIdx) return@Canvas

        var hi = Double.NEGATIVE_INFINITY
        var lo = Double.POSITIVE_INFINITY
        for (i in startIdx..endIdx) {
            if (candles[i].high > hi) hi = candles[i].high
            if (candles[i].low < lo) lo = candles[i].low
        }
        val rawSpan = hi - lo
        val span = if (rawSpan > 0.0) rawSpan else (hi * 0.001).coerceAtLeast(0.0001)
        val pad = span * 0.08
        val top = hi + pad
        val bottom = lo - pad
        val range = (top - bottom).coerceAtLeast(0.0000001)

        fun yOf(priceValue: Double): Float =
            plotTop + ((top - priceValue) / range * plotH).toFloat()

        // Horizontal grid + price labels on the right axis.
        val levels = 4
        for (i in 0..levels) {
            val p = top - range * i / levels
            val y = yOf(p)
            drawLine(gridColor, Offset(plotLeft, y), Offset(plotRight, y), strokeWidth = 1f)
            val layout = textMeasurer.measure(price(p), labelStyle)
            val ty = (y - layout.size.height / 2f).coerceIn(plotTop, plotBottom - layout.size.height)
            drawText(layout, topLeft = Offset(plotRight + 6.dp.toPx(), ty))
        }
        drawLine(gridColor, Offset(plotRight, plotTop), Offset(plotRight, plotBottom), strokeWidth = 1f)
        drawLine(gridColor, Offset(plotLeft, plotBottom), Offset(plotRight, plotBottom), strokeWidth = 1f)

        val slot = plotW / count
        val bodyW = (slot * 0.62f).coerceIn(1.5f, 12.dp.toPx())
        val wickW = (slot * 0.12f).coerceIn(1f, 2.dp.toPx())

        for (i in startIdx..endIdx) {
            val c = candles[i]
            val x = plotRight - (end - i + 0.5f) * slot
            if (x < plotLeft - slot || x > plotRight + slot) continue
            val color = if (c.close >= c.open) PftColors.Up else PftColors.Down
            val yHigh = yOf(c.high)
            val yLow = yOf(c.low)
            val yOpen = yOf(c.open)
            val yClose = yOf(c.close)

            drawLine(color, Offset(x, yHigh), Offset(x, yLow), strokeWidth = wickW)
            val bodyTop = minOf(yOpen, yClose)
            val bodyH = (maxOf(yOpen, yClose) - bodyTop).coerceAtLeast(1f)
            drawRect(color, topLeft = Offset(x - bodyW / 2f, bodyTop), size = Size(bodyW, bodyH))
        }

        // Time labels under the plot. Candle timestamps arrive in Unix seconds.
        for (fraction in floatArrayOf(0.12f, 0.5f, 0.88f)) {
            val x = plotLeft + plotW * fraction
            val idx = (end - (plotRight - x) / slot).roundToInt().coerceIn(0, candles.lastIndex)
            val layout = textMeasurer.measure(
                axisTime(candles[idx].time * 1000L, timeframeSeconds),
                labelStyle,
            )
            val tx = (x - layout.size.width / 2f).coerceIn(plotLeft, plotRight - layout.size.width)
            drawText(layout, topLeft = Offset(tx, plotBottom + 5.dp.toPx()))
        }

        // Live price line + tag.
        if (lastPrice > 0.0 && lastPrice in bottom..top) {
            val y = yOf(lastPrice)
            drawLine(
                color = PftColors.Foreground.copy(alpha = 0.45f),
                start = Offset(plotLeft, y),
                end = Offset(plotRight, y),
                strokeWidth = 1f,
                pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 8f), 0f),
            )
            val layout = textMeasurer.measure(price(lastPrice), tagStyle)
            val tagLeft = plotRight + 2.dp.toPx()
            val tagW = axisWidthPx - 4.dp.toPx()
            val tagH = layout.size.height + 4.dp.toPx()
            val tagTop = (y - tagH / 2f).coerceIn(plotTop, plotBottom - tagH)
            drawRoundRect(
                color = PftColors.Primary,
                topLeft = Offset(tagLeft, tagTop),
                size = Size(tagW, tagH),
                cornerRadius = CornerRadius(3.dp.toPx()),
            )
            drawText(
                layout,
                topLeft = Offset(tagLeft + (tagW - layout.size.width) / 2f, tagTop + 2.dp.toPx()),
            )
        }
    }
}
