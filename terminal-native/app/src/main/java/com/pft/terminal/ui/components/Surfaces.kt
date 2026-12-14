package com.pft.terminal.ui.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.terminal.ui.theme.EyebrowStyle
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftShapes

/**
 * A translucent surface: fill plus a hairline border.
 *
 * Every card in the app is built from this instead of a solid grey, because on a
 * near-black backdrop a solid fill reads as a hole rather than a layer.
 */
fun Modifier.glass(
    shape: Shape = PftShapes.Card,
    tint: Color = PftColors.Glass,
    border: Color = PftColors.Border,
): Modifier = this
    .clip(shape)
    .background(tint, shape)
    .border(1.dp, border, shape)

/** Small uppercase label, used above every number. */
@Composable
fun Eyebrow(text: String, color: Color = PftColors.Muted, modifier: Modifier = Modifier) {
    Text(text, style = EyebrowStyle, color = color, modifier = modifier)
}

/** Rounded status chip: STALE, LIVE, a category filter, a milestone. */
@Composable
fun Chip(
    text: String,
    color: Color = PftColors.Muted,
    selected: Boolean = false,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .clip(PftShapes.Pill)
            .background(if (selected) color.copy(alpha = 0.18f) else PftColors.Glass)
            .border(1.dp, if (selected) color.copy(alpha = 0.45f) else PftColors.Border, PftShapes.Pill)
            .padding(horizontal = 11.dp, vertical = 6.dp),
    ) {
        Text(
            text,
            style = EyebrowStyle.copy(letterSpacing = 0.6.sp, fontSize = 10.sp),
            color = if (selected) color else PftColors.Muted,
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
                .height(4.dp)
                .clip(PftShapes.Pill)
                .background(PftColors.GlassStrong),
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

/** Label above a value, the atom of the equity card and of settings rows. */
@Composable
fun StatTile(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    valueColor: Color = PftColors.Foreground,
) {
    Column(
        modifier
            .clip(PftShapes.Tile)
            .background(PftColors.Glass)
            .padding(horizontal = 12.dp, vertical = 10.dp),
    ) {
        // One line, always: three tiles sit in a row, and a label that wraps
        // would make one tile taller than the others.
        Text(
            label,
            style = EyebrowStyle,
            color = PftColors.Dim,
            maxLines = 1,
        )
        Spacer(Modifier.height(4.dp))
        Text(
            value,
            style = NumericStyle.copy(fontSize = 13.sp, fontWeight = FontWeight.SemiBold),
            color = valueColor,
            maxLines = 1,
        )
    }
}

/** Round translucent button that holds a single icon. */
@Composable
fun GlassIconButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .size(40.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(PftColors.Glass)
            .border(1.dp, PftColors.Border, RoundedCornerShape(14.dp))
            .clickableNoRipple(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        androidx.compose.material3.Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = PftColors.Muted,
            modifier = Modifier.size(18.dp),
        )
    }
}

/**
 * Click with no ripple. The cards already flash on change, and a ripple on top
 * of that reads as two animations fighting.
 */
fun Modifier.clickableNoRipple(enabled: Boolean = true, onClick: () -> Unit): Modifier =
    this.clickable(enabled = enabled, interactionSource = null, indication = null, onClick = onClick)

/** Row of equally weighted tiles, kept here so spacing stays consistent. */
@Composable
fun TileRow(content: @Composable androidx.compose.foundation.layout.RowScope.() -> Unit) {
    Row(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        content = content,
    )
}
