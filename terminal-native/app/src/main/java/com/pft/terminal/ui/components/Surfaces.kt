package com.pft.terminal.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.terminal.ui.theme.EyebrowStyle
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftShapes

/**
 * A flat panel: solid fill plus a hairline border.
 *
 * No translucency, no shadow. On graphite the border is what separates layers —
 * that is the whole depth system.
 */
fun Modifier.panel(
    shape: Shape = PftShapes.Card,
    fill: Color = PftColors.Surface,
    border: Color = PftColors.Border,
): Modifier = this
    .clip(shape)
    .background(fill, shape)
    .border(1.dp, border, shape)

/** Small uppercase label, used above every number. */
@Composable
fun Eyebrow(text: String, color: Color = PftColors.Muted, modifier: Modifier = Modifier) {
    Text(text, style = EyebrowStyle, color = color, modifier = modifier)
}

/** Rounded status chip: STALE, a category filter, a milestone. */
@Composable
fun Chip(
    text: String,
    color: Color = PftColors.Muted,
    selected: Boolean = false,
    modifier: Modifier = Modifier,
) {
    val fill by animateColorAsState(
        targetValue = if (selected) color.copy(alpha = 0.14f) else PftColors.SurfaceHigh,
        animationSpec = tween(180),
        label = "chipFill",
    )
    val stroke by animateColorAsState(
        targetValue = if (selected) color.copy(alpha = 0.45f) else PftColors.Border,
        animationSpec = tween(180),
        label = "chipStroke",
    )
    val label by animateColorAsState(
        targetValue = if (selected) PftColors.Foreground else color,
        animationSpec = tween(180),
        label = "chipLabel",
    )

    Box(
        modifier = modifier
            .clip(PftShapes.Pill)
            .background(fill)
            .border(1.dp, stroke, PftShapes.Pill)
            .padding(horizontal = 11.dp, vertical = 6.dp),
    ) {
        Text(
            text,
            style = EyebrowStyle.copy(letterSpacing = 0.6.sp, fontSize = 10.sp),
            color = label,
        )
    }
}

/**
 * A risk allowance bar.
 *
 * The caption is the pair "used / limit" rather than a percentage, because a
 * trader reads the dollar figure, not the ratio — the bar is only the glance
 * value.
 */
@Composable
fun RiskMeter(
    label: String,
    ratio: Double,
    caption: String,
    modifier: Modifier = Modifier,
) {
    val clamped = ratio.coerceIn(0.0, 1.0).toFloat()
    val progress by animateFloatAsState(targetValue = clamped, animationSpec = tween(600), label = "risk")
    val color = PftColors.risk(ratio)

    Column(modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Eyebrow(label, PftColors.Muted, Modifier.weight(1f))
            Text(
                caption,
                style = NumericStyle.copy(fontSize = 10.sp),
                color = PftColors.Muted,
            )
        }
        Spacer(Modifier.height(6.dp))
        Box(
            Modifier
                .fillMaxWidth()
                .height(3.dp)
                .clip(PftShapes.Pill)
                .background(PftColors.SurfaceHigh),
        ) {
            Box(
                Modifier
                    .fillMaxWidth(progress)
                    .fillMaxHeight()
                    .clip(PftShapes.Pill)
                    .background(color),
            )
        }
    }
}

/** Square translucent button that holds a single icon. */
@Composable
fun GlassIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .size(38.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(PftColors.Surface)
            .border(1.dp, PftColors.Border, RoundedCornerShape(12.dp))
            .clickableNoRipple(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = PftColors.Muted,
            modifier = Modifier.size(17.dp),
        )
    }
}

/**
 * Click with no ripple. Cards already react on change, and a ripple on top of
 * that reads as two animations fighting.
 */
fun Modifier.clickableNoRipple(enabled: Boolean = true, onClick: () -> Unit): Modifier =
    this.clickable(enabled = enabled, interactionSource = null, indication = null, onClick = onClick)
