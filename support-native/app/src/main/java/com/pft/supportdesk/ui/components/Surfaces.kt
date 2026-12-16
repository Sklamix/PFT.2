package com.pft.supportdesk.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.supportdesk.core.initials
import com.pft.supportdesk.core.statusLabel
import com.pft.supportdesk.ui.theme.EyebrowStyle
import com.pft.supportdesk.ui.theme.NumericStyle
import com.pft.supportdesk.ui.theme.PftColors
import com.pft.supportdesk.ui.theme.PftShapes

/** Flat panel: solid fill plus a hairline border — the depth system on navy. */
fun Modifier.panel(
    shape: Shape = PftShapes.Card,
    fill: Color = PftColors.Surface,
    border: Color = PftColors.Border,
): Modifier = this
    .clip(shape)
    .background(fill, shape)
    .border(1.dp, border, shape)

fun Modifier.clickableNoRipple(enabled: Boolean = true, onClick: () -> Unit): Modifier =
    this.clickable(enabled = enabled, interactionSource = null, indication = null, onClick = onClick)

@Composable
fun Eyebrow(text: String, color: Color = PftColors.Muted, modifier: Modifier = Modifier) {
    Text(text, style = EyebrowStyle, color = color, modifier = modifier)
}

@Composable
fun Chip(
    text: String,
    color: Color = PftColors.Muted,
    selected: Boolean = false,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
) {
    val fill by animateColorAsState(
        targetValue = if (selected) color.copy(alpha = 0.16f) else PftColors.SurfaceHigh,
        animationSpec = tween(160),
        label = "chipFill",
    )
    val stroke by animateColorAsState(
        targetValue = if (selected) color.copy(alpha = 0.5f) else PftColors.Border,
        animationSpec = tween(160),
        label = "chipStroke",
    )
    val label by animateColorAsState(
        targetValue = if (selected) PftColors.Foreground else color,
        animationSpec = tween(160),
        label = "chipLabel",
    )
    val base = modifier
        .clip(PftShapes.Pill)
        .background(fill)
        .border(1.dp, stroke, PftShapes.Pill)
    val clickable = if (onClick != null) base.clickable(onClick = onClick) else base
    Box(clickable.padding(horizontal = 11.dp, vertical = 6.dp)) {
        Text(
            text,
            style = EyebrowStyle.copy(letterSpacing = 0.5.sp, fontSize = 10.sp),
            color = label,
            maxLines = 1,
        )
    }
}

@Composable
fun InitialsAvatar(name: String?, email: String, size: Dp = 38.dp, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(PftColors.Primary.copy(alpha = 0.14f))
            .border(1.dp, PftColors.Primary.copy(alpha = 0.3f), CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            initials(name, email),
            style = NumericStyle.copy(fontSize = (size.value * 0.3f).sp, fontWeight = FontWeight.SemiBold),
            color = PftColors.Primary,
        )
    }
}

@Composable
fun PriorityDot(priority: String, modifier: Modifier = Modifier) {
    val color = when (priority) {
        "URGENT" -> PftColors.Down
        "HIGH" -> PftColors.Amber
        "NORMAL" -> PftColors.Primary
        else -> PftColors.Dim
    }
    Box(modifier.size(7.dp).clip(CircleShape).background(color))
}

fun statusColor(status: String): Color = when (status) {
    "OPEN", "WAITING_FOR_STAFF" -> PftColors.Amber
    "IN_PROGRESS" -> PftColors.Primary
    "WAITING_FOR_USER" -> PftColors.Highlight
    "RESOLVED" -> PftColors.Up
    "CLOSED" -> PftColors.Dim
    else -> PftColors.Muted
}

/** Status pill, coloured by how urgent the state is for the desk. */
@Composable
fun StatusChip(status: String, modifier: Modifier = Modifier) {
    Chip(text = statusLabel(status), color = statusColor(status), modifier = modifier)
}

@Composable
fun PftTextField(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    singleLine: Boolean = true,
    enabled: Boolean = true,
    minLines: Int = 1,
    maxLines: Int = if (singleLine) 1 else 6,
    leadingIcon: ImageVector? = null,
    trailingIcon: (@Composable () -> Unit)? = null,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier = modifier,
        enabled = enabled,
        singleLine = singleLine,
        minLines = if (singleLine) 1 else minLines,
        maxLines = maxLines,
        placeholder = if (placeholder.isNotBlank()) {
            { Text(placeholder, color = PftColors.Dim, fontSize = 13.sp) }
        } else null,
        leadingIcon = leadingIcon?.let { icon ->
            { Icon(icon, contentDescription = null, tint = PftColors.Muted, modifier = Modifier.size(18.dp)) }
        },
        trailingIcon = trailingIcon,
        textStyle = androidx.compose.ui.text.TextStyle(
            fontFamily = com.pft.supportdesk.ui.theme.PftFont,
            fontSize = 14.sp,
            color = PftColors.Foreground,
        ),
        shape = PftShapes.Field,
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = PftColors.Primary.copy(alpha = 0.7f),
            unfocusedBorderColor = PftColors.Border,
            disabledBorderColor = PftColors.BorderSoft,
            focusedContainerColor = PftColors.Background.copy(alpha = 0.6f),
            unfocusedContainerColor = PftColors.Background.copy(alpha = 0.6f),
            disabledContainerColor = PftColors.Background.copy(alpha = 0.3f),
            cursorColor = PftColors.Primary,
            focusedTextColor = PftColors.Foreground,
            unfocusedTextColor = PftColors.Foreground,
            disabledTextColor = PftColors.Muted,
        ),
    )
}

/** A small info line with a label and a value, used in the context sheet. */
@Composable
fun Fact(label: String, value: String, modifier: Modifier = Modifier) {
    androidx.compose.foundation.layout.Column(modifier) {
        Text(label, style = androidx.compose.ui.text.TextStyle(fontSize = 11.sp), color = PftColors.Muted)
        Spacer(Modifier.size(2.dp))
        Text(value, style = androidx.compose.ui.text.TextStyle(fontSize = 12.sp), color = PftColors.Foreground)
    }
}

/** Section heading with an optional trailing action. */
@Composable
fun SectionHeader(title: String, modifier: Modifier = Modifier, trailing: (@Composable () -> Unit)? = null) {
    Row(modifier, verticalAlignment = Alignment.CenterVertically) {
        Eyebrow(title.uppercase(), PftColors.Dim, Modifier.weight(1f))
        if (trailing != null) {
            Spacer(Modifier.width(8.dp))
            trailing()
        }
    }
}

/** Tiny rounded icon button used in top bars. */
@Composable
fun GlassIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    tint: Color = PftColors.Muted,
    badge: String? = null,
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
        Icon(icon, contentDescription = contentDescription, tint = tint, modifier = Modifier.size(18.dp))
        if (badge != null) {
            Box(
                Modifier
                    .align(Alignment.TopEnd)
                    .padding(3.dp)
                    .clip(PftShapes.Pill)
                    .background(PftColors.Down)
                    .padding(horizontal = 4.dp, vertical = 1.dp),
            ) {
                Text(badge, fontSize = 8.sp, color = Color.White, fontWeight = FontWeight.Bold)
            }
        }
    }
}
