package com.pft.terminal.ui.chart

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.terminal.core.axisTime
import com.pft.terminal.core.formatPrice
import com.pft.terminal.core.instrument
import com.pft.terminal.core.roundPrice
import com.pft.terminal.data.dto.Candle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftFont
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.roundToInt

private const val MIN_VISIBLE = 20
private const val MAX_VISIBLE = 220
private const val DEFAULT_VISIBLE = 60f

/** Vertical price scale limits: 4x zoomed in to 4x zoomed out. */
private const val MIN_PRICE_ZOOM = 0.25f
private const val MAX_PRICE_ZOOM = 4f

/** How strongly a vertical drag on the price axis changes the scale. */
private const val PRICE_ZOOM_SPEED = 1.3f

/** Two taps closer than this reset the manual price scale back to auto-fit. */
private const val DOUBLE_TAP_NANOS = 320_000_000L

/**
 * Coerces into [min, max] but never throws when the range is empty — the plot
 * can be squeezed to almost nothing while the trading sheet or the keyboard
 * covers the chart, and labels still have to be drawn (or hidden) safely.
 */
private fun Float.clampTo(min: Float, max: Float): Float = if (max <= min) min else coerceIn(min, max)

/** Snapshot of the plot mapping, shared between the draw pass and the gesture detector. */
private class ChartGeometry(
    val top: Double,
    val bottom: Double,
    val plotLeft: Float,
    val plotRight: Float,
    val plotTop: Float,
    val plotBottom: Float,
    val plotH: Float,
) {
    val range: Double get() = (top - bottom).coerceAtLeast(1e-9)

    fun yOf(price: Double): Float = plotTop + ((top - price) / range * plotH).toFloat()

    fun priceAt(y: Float): Double = top - ((y - plotTop) / plotH).toDouble() * range
}

private class GeometryHolder(var value: ChartGeometry? = null)

/**
 * Candlestick chart drawn on a plain Canvas — no WebView, no chart library.
 *
 * The viewport is described by two floats: how many bars fit (`visibleCount`)
 * and which bar sits at the right edge (`endIndex`). Both stay fractional so a
 * drag moves the chart smoothly instead of snapping bar by bar; only the
 * drawing step rounds to integers.
 *
 * Pinch zooms, horizontal drag pans, and the chart keeps following the live
 * edge until the user pans away from it. Draggable [levels] (ticket SL/TP,
 * pending entry, protection being edited) win the touch when the finger lands
 * on them: the line follows the finger and reports the new price.
 */
@Composable
fun CandleChart(
    candles: List<Candle>,
    timeframeSeconds: Int,
    lastPrice: Double,
    symbol: String,
    levels: List<ChartLevel> = emptyList(),
    onLevelDrag: (String, Double) -> Unit = { _, _ -> },
    modifier: Modifier = Modifier,
    /** Height covered by the trading sheet; the plot fits above it. */
    bottomInsetPx: Float = 0f,
) {
    val density = LocalDensity.current
    val axisWidthPx = with(density) { 58.dp.toPx() }
    val timeAxisPx = with(density) { 22.dp.toPx() }
    val topPadPx = with(density) { 10.dp.toPx() }
    val touchSlopPx = with(density) { 26.dp.toPx() }
    val textMeasurer = rememberTextMeasurer()

    var visibleCount by remember { mutableFloatStateOf(DEFAULT_VISIBLE) }
    var endIndex by remember { mutableFloatStateOf(0f) }
    var lastSeen by remember { mutableFloatStateOf(0f) }
    var initialised by remember { mutableStateOf(false) }
    var draggingId by remember { mutableStateOf<String?>(null) }

    // Manual vertical scale. 1f is the automatic fit around the visible
    // candles; dragging the price axis changes it and the price under the
    // finger stays put. Double-tap returns to auto-fit.
    var priceZoom by remember { mutableFloatStateOf(1f) }
    var zoomAnchor by remember { mutableStateOf(Double.NaN) }
    val lastTapNanos = remember { LongArray(1) }

    val geomHolder = remember { GeometryHolder() }
    val latestLevels by rememberUpdatedState(levels)
    val latestOnDrag by rememberUpdatedState(onLevelDrag)
    val latestDecimals by rememberUpdatedState(instrument(symbol).priceDecimals)
    val latestSymbol by rememberUpdatedState(symbol)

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
    val levelLabelStyle = TextStyle(
        color = PftColors.OnPrimary,
        fontSize = 8.sp,
        fontFamily = PftFont,
        fontWeight = FontWeight.Bold,
        letterSpacing = 0.5.sp,
    )

    Canvas(
        modifier = modifier
            .fillMaxSize()
            .pointerInput(Unit) {
                awaitEachGesture {
                    val down = awaitFirstDown(requireUnconsumed = false)
                    val geometry = geomHolder.value
                    // The price axis on the right is its own control: a vertical
                    // drag there scales the price range instead of panning bars.
                    val onPriceAxis = geometry != null && down.position.x >= geometry.plotRight
                    val hit = if (geometry != null && !onPriceAxis) {
                        latestLevels
                            .filter { it.draggable && it.price.isFinite() }
                            .map { level -> level to geometry.yOf(level.price) }
                            .filter { (_, y) ->
                                y >= geometry.plotTop - 4f && y <= geometry.plotBottom + 4f &&
                                    abs(down.position.y - y) <= touchSlopPx
                            }
                            .minByOrNull { (_, y) -> abs(down.position.y - y) }
                            ?.first
                    } else {
                        null
                    }

                    if (onPriceAxis) {
                        // Zoom around the price that sat under the finger, so
                        // that price keeps its place on screen while dragging.
                        down.consume()
                        zoomAnchor = geometry.priceAt(down.position.y).takeIf { it > 0.0 } ?: Double.NaN
                        var lastY = down.position.y
                        while (true) {
                            val event = awaitPointerEvent()
                            val change = event.changes.firstOrNull { it.id == down.id } ?: break
                            if (!change.pressed) break
                            val dy = change.position.y - lastY
                            lastY = change.position.y
                            if (dy != 0f && geometry.plotH > 1f) {
                                // Pulling the scale down stretches the chart
                                // (zoom in); pushing it up squeezes it.
                                val factor = exp(-dy / geometry.plotH * PRICE_ZOOM_SPEED)
                                priceZoom = (priceZoom * factor).coerceIn(MIN_PRICE_ZOOM, MAX_PRICE_ZOOM)
                            }
                            change.consume()
                        }
                    } else if (hit != null && geometry != null) {
                        // Drag the level against the scale frozen at touch-down, so
                        // auto-scaling the range does not fight the finger.
                        down.consume()
                        draggingId = hit.id
                        while (true) {
                            val event = awaitPointerEvent()
                            val change = event.changes.firstOrNull { it.id == down.id } ?: break
                            if (!change.pressed) break
                            val price = roundPrice(
                                geometry.priceAt(change.position.y),
                                latestDecimals,
                            ).coerceAtLeast(0.0000001)
                            latestOnDrag(hit.id, price)
                            change.consume()
                        }
                        draggingId = null
                    } else {
                        var active = true
                        var moved = false
                        while (active) {
                            val event = awaitPointerEvent()
                            if (event.changes.any { it.isConsumed }) break
                            val zoom = event.calculateZoom()
                            val pan = event.calculatePan()
                            val plotW = (size.width - axisWidthPx).coerceAtLeast(1f)
                            val maxIdx = latestLast
                            val maxVis = (maxIdx + 1f).coerceAtMost(MAX_VISIBLE.toFloat()).coerceAtLeast(1f)
                            val minVis = MIN_VISIBLE.toFloat().coerceAtMost(maxVis)
                            val slot = plotW / visibleCount.coerceAtLeast(1f)

                            if (zoom != 1f) {
                                visibleCount = (visibleCount / zoom).coerceIn(minVis, maxVis)
                            }
                            if (pan.x != 0f) {
                                endIndex -= pan.x / slot
                            }
                            if (zoom != 1f || pan.x != 0f || pan.y != 0f) moved = true
                            val low = (visibleCount - 1f).coerceAtMost(maxIdx)
                            endIndex = endIndex.coerceIn(low, maxIdx)
                            event.changes.forEach { if (it.positionChanged()) it.consume() }
                            active = event.changes.any { it.pressed }
                        }
                        // A double tap on the plot returns the price scale to
                        // auto-fit after a manual zoom on the axis.
                        if (!moved) {
                            val now = System.nanoTime()
                            if (now - lastTapNanos[0] < DOUBLE_TAP_NANOS) {
                                priceZoom = 1f
                                zoomAnchor = Double.NaN
                                lastTapNanos[0] = 0L
                            } else {
                                lastTapNanos[0] = now
                            }
                        }
                    }
                }
            },
    ) {
        if (candles.isEmpty()) return@Canvas

        val plotLeft = 0f
        val plotRight = size.width - axisWidthPx
        val plotTop = topPadPx
        val plotBottom = (size.height - timeAxisPx - bottomInsetPx).coerceAtLeast(plotTop + 1f)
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
        val candleSpan = (hi - lo).let { if (it > 0.0) it else (hi * 0.001).coerceAtLeast(0.0001) }

        // Levels near the visible candles stretch the range so previews stay on
        // screen, but a level dragged far away is capped at one extra span so
        // the candles never collapse into a flat line.
        val loBand = lo - candleSpan
        val hiBand = hi + candleSpan
        val finiteLevels = levels.filter { it.price.isFinite() && it.price > 0.0 }
        for (level in finiteLevels) {
            if (level.price in loBand..hiBand) {
                if (level.price > hi) hi = level.price
                if (level.price < lo) lo = level.price
            }
        }

        val rawSpan = hi - lo
        val span = if (rawSpan > 0.0) rawSpan else candleSpan
        val pad = span * 0.08
        val autoTop = hi + pad
        val autoBottom = lo - pad
        // Manual scale from the price axis: the range is stretched or squeezed
        // around the anchor price (the one under the finger when the drag
        // started), which keeps that price at the same height on screen.
        val zoom = priceZoom.toDouble()
        val anchor = zoomAnchor
            .takeIf { it.isFinite() }
            ?.coerceIn(autoBottom + pad, autoTop - pad)
            ?: ((autoTop + autoBottom) / 2.0)
        val top = anchor + zoom * (autoTop - anchor)
        val bottom = anchor - zoom * (anchor - autoBottom)
        val range = (top - bottom).coerceAtLeast(0.0000001)
        val geometry = ChartGeometry(
            top = top,
            bottom = bottom,
            plotLeft = plotLeft,
            plotRight = plotRight,
            plotTop = plotTop,
            plotBottom = plotBottom,
            plotH = plotH,
        )
        geomHolder.value = geometry
        fun yOf(priceValue: Double): Float = geometry.yOf(priceValue)

        // Horizontal grid + price labels on the right axis.
        val gridLevels = 4
        for (i in 0..gridLevels) {
            val p = top - range * i / gridLevels
            val y = yOf(p)
            drawLine(gridColor, Offset(plotLeft, y), Offset(plotRight, y), strokeWidth = 1f)
            val layout = textMeasurer.measure(formatPrice(latestSymbol, p), labelStyle)
            val ty = (y - layout.size.height / 2f).clampTo(plotTop, plotBottom - layout.size.height)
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
            val tx = (x - layout.size.width / 2f).clampTo(plotLeft, plotRight - layout.size.width)
            drawText(layout, topLeft = Offset(tx, plotBottom + 5.dp.toPx()))
        }

        // Price levels: passive book lines first, then the active previews, the
        // one being dragged last so it sits above everything else.
        val ordered = finiteLevels.sortedWith(
            compareBy<ChartLevel> { it.id == draggingId }.thenBy { it.draggable },
        )
        for (level in ordered) {
            val y = yOf(level.price)
            if (y < plotTop - 2f || y > plotBottom + 2f) continue
            val dragging = level.id == draggingId
            drawLine(
                color = level.color,
                start = Offset(plotLeft, y),
                end = Offset(plotRight, y),
                strokeWidth = if (dragging) 2.5.dp.toPx() else 1.5.dp.toPx(),
            )

            // Label pill on the left edge of the plot ("SL", "TP", "LIMIT").
            val labelLayout = textMeasurer.measure(level.label, levelLabelStyle)
            val pillPadX = 4.dp.toPx()
            val pillPadY = 2.dp.toPx()
            val pillW = labelLayout.size.width + pillPadX * 2
            val pillH = labelLayout.size.height + pillPadY * 2
            val pillLeft = plotLeft + 3.dp.toPx()
            val pillTop = (y - pillH / 2f).clampTo(plotTop, plotBottom - pillH)
            drawRoundRect(
                color = level.color,
                topLeft = Offset(pillLeft, pillTop),
                size = Size(pillW, pillH),
                cornerRadius = CornerRadius(3.dp.toPx()),
            )
            drawText(
                labelLayout,
                topLeft = Offset(pillLeft + pillPadX, pillTop + pillPadY),
            )

            // Price tag on the right axis.
            val priceLayout = textMeasurer.measure(formatPrice(latestSymbol, level.price), tagStyle)
            val tagLeft = plotRight + 2.dp.toPx()
            val tagW = axisWidthPx - 4.dp.toPx()
            val tagH = priceLayout.size.height + 4.dp.toPx()
            val tagTop = (y - tagH / 2f).clampTo(plotTop, plotBottom - tagH)
            drawRoundRect(
                color = level.color,
                topLeft = Offset(tagLeft, tagTop),
                size = Size(tagW, tagH),
                cornerRadius = CornerRadius(3.dp.toPx()),
            )
            drawText(
                priceLayout,
                topLeft = Offset(tagLeft + (tagW - priceLayout.size.width) / 2f, tagTop + 2.dp.toPx()),
            )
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
            val layout = textMeasurer.measure(formatPrice(latestSymbol, lastPrice), tagStyle)
            val tagLeft = plotRight + 2.dp.toPx()
            val tagW = axisWidthPx - 4.dp.toPx()
            val tagH = layout.size.height + 4.dp.toPx()
            val tagTop = (y - tagH / 2f).clampTo(plotTop, plotBottom - tagH)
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
