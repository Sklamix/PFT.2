package com.pft.terminal.ui.chart

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutLinearInEasing
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftShapes
import kotlinx.coroutines.launch

/**
 * Draggable bottom sheet that hosts the trading panels over the chart.
 *
 * The sheet overlays the chart instead of resizing it: the chart keeps its
 * height and is told, through `bottomInsetPx`, how much of it is covered, so
 * candles, the price axis and the SL/TP lines stay in the visible part above
 * the sheet. Dragging the handle (or any panel header that uses the supplied
 * `dragModifier`) down collapses the sheet back to the compact dock; a short
 * drag springs back. Swiping down is the gesture traders already expect from
 * every bottom sheet, and it is the quickest way to uncover the chart to drag
 * a stop or a limit line.
 */
@Composable
fun TradingSheet(
    onCollapse: () -> Unit,
    onOffsetChange: (Float) -> Unit,
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.(dragModifier: Modifier) -> Unit,
) {
    val density = LocalDensity.current
    val scope = rememberCoroutineScope()
    val offset = remember { Animatable(0f) }
    var heightPx by remember { mutableIntStateOf(0) }
    val dismissThreshold = with(density) { 64.dp.toPx() }
    val shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp)

    // Let the chart re-fit live while the sheet is being dragged down.
    LaunchedEffect(Unit) {
        snapshotFlow { offset.value }.collect { onOffsetChange(it) }
    }

    val dragModifier = Modifier.pointerInput(Unit) {
        detectVerticalDragGestures(
            onVerticalDrag = { change, dragAmount ->
                change.consume()
                scope.launch { offset.snapTo((offset.value + dragAmount).coerceAtLeast(0f)) }
            },
            onDragEnd = {
                scope.launch {
                    if (offset.value > dismissThreshold) {
                        // Finish the slide before the panel is removed so there is
                        // no jump when the dock replaces the sheet.
                        offset.animateTo(
                            targetValue = heightPx.toFloat().coerceAtLeast(1f),
                            animationSpec = tween(160, easing = FastOutLinearInEasing),
                        )
                        onCollapse()
                        offset.snapTo(0f)
                    } else {
                        offset.animateTo(0f, spring(dampingRatio = 0.82f, stiffness = 520f))
                    }
                }
            },
            onDragCancel = {
                scope.launch { offset.animateTo(0f, spring(dampingRatio = 0.82f, stiffness = 520f)) }
            },
        )
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .onSizeChanged { heightPx = it.height }
            .graphicsLayer { translationY = offset.value }
            .shadow(
                elevation = 22.dp,
                shape = shape,
                clip = false,
                ambientColor = Color.Black.copy(alpha = 0.55f),
                spotColor = Color.Black.copy(alpha = 0.65f),
            )
            .clip(shape)
            .background(PftColors.Surface)
            .border(1.dp, PftColors.BorderStrong, shape),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(24.dp)
                .then(dragModifier),
            contentAlignment = Alignment.Center,
        ) {
            Box(
                Modifier
                    .width(40.dp)
                    .height(4.dp)
                    .clip(PftShapes.Pill)
                    .background(PftColors.Dim),
            )
        }
        content(dragModifier)
    }
}
