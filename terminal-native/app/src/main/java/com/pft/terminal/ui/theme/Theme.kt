package com.pft.terminal.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Design tokens for the native terminal.
 *
 * Deliberately monochrome. Blue→violet gradients, indigo buttons and glowing
 * cards are the default "AI look" — the same palette every generated page
 * lands on — and a prop-trading terminal cannot afford to read as a template.
 *
 * So: graphite base, hairline borders, white as the only interactive accent,
 * and colour reserved for meaning — green/red for P&L and risk, amber for
 * stale data. Nothing decorative is tinted.
 */
object PftColors {
    val Background = Color(0xFF0A0B0D)
    val Surface = Color(0xFF121317)
    val SurfaceHigh = Color(0xFF1A1C21)

    /** Hairline borders do the work that gradients used to do. */
    val Border = Color(0x14FFFFFF)
    val BorderStrong = Color(0x28FFFFFF)

    val Foreground = Color(0xFFEDEEF0)
    val Muted = Color(0xFF8E929B)
    val Dim = Color(0xFF5A5E67)

    /** Primary action is white, not a hue. */
    val Primary = Color(0xFFE9EAEC)
    val OnPrimary = Color(0xFF0A0B0D)

    val Up = Color(0xFF2FB67A)
    val Down = Color(0xFFE5484D)
    val Amber = Color(0xFFD9A441)

    val Buy = Up
    val Sell = Down

    /**
     * Colour for a 0..1 "how much of the allowance is gone" ratio. Risk is the
     * one place where colour must be honest: green until it actually matters.
     */
    fun risk(ratio: Double): Color = when {
        ratio >= 0.8 -> Down
        ratio >= 0.55 -> Amber
        else -> Up
    }
}

object PftShapes {
    val Card = RoundedCornerShape(18.dp)
    val Tile = RoundedCornerShape(14.dp)
    val Field = RoundedCornerShape(12.dp)
    val Pill = RoundedCornerShape(percent = 50)
}

object PftGradients {
    /**
     * The only gradient in the app: a barely-there graphite lift at the top of
     * the page. Two neutral tones, no hue — depth without a colour statement.
     */
    val Backdrop = Brush.verticalGradient(
        0f to Color(0xFF101114),
        0.4f to PftColors.Background,
        1f to PftColors.Background,
    )
}

/** Numbers are monospaced and tabular so prices do not jitter while polling. */
val NumericStyle = TextStyle(
    fontFamily = FontFamily.Monospace,
    fontWeight = FontWeight.Medium,
    letterSpacing = (-0.2).sp,
)

val EyebrowStyle = TextStyle(
    fontFamily = FontFamily.Monospace,
    fontSize = 10.sp,
    fontWeight = FontWeight.Medium,
    letterSpacing = 1.4.sp,
)

private val PftTypography = Typography(
    displaySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 36.sp,
        letterSpacing = (-1.2).sp,
    ),
    headlineSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 24.sp,
        letterSpacing = (-0.6).sp,
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 18.sp,
        letterSpacing = (-0.2).sp,
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 16.sp,
    ),
    bodyLarge = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 15.sp),
    bodyMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 13.sp),
    labelSmall = EyebrowStyle,
)

@Composable
fun PftTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = PftColors.Primary,
            onPrimary = PftColors.OnPrimary,
            secondary = PftColors.Muted,
            background = PftColors.Background,
            onBackground = PftColors.Foreground,
            surface = PftColors.Surface,
            onSurface = PftColors.Foreground,
            surfaceVariant = PftColors.SurfaceHigh,
            onSurfaceVariant = PftColors.Muted,
            outline = PftColors.Border,
            error = PftColors.Down,
            onError = Color.White,
        ),
        typography = PftTypography,
        content = content,
    )
}
