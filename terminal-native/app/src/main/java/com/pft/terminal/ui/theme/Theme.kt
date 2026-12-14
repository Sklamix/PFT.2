package com.pft.terminal.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.terminal.R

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

/**
 * Inter, bundled in `res/font` — the closest free match to Apple's SF Pro:
 * humanist, open apertures, low contrast. The system Roboto read as generic
 * Android, and the monospaced numbers looked like a developer console rather
 * than a trading terminal.
 */
val PftFont = FontFamily(
    Font(R.font.inter_regular, FontWeight.Normal),
    Font(R.font.inter_medium, FontWeight.Medium),
    Font(R.font.inter_semibold, FontWeight.SemiBold),
    Font(R.font.inter_bold, FontWeight.Bold),
)

/**
 * Numbers stay in the same face, but with tabular figures (`tnum`): every
 * digit occupies the same width, so a ticking price does not shift the row.
 */
val NumericStyle = TextStyle(
    fontFamily = PftFont,
    fontWeight = FontWeight.Medium,
    letterSpacing = (-0.1).sp,
    fontFeatureSettings = "tnum",
)

val EyebrowStyle = TextStyle(
    fontFamily = PftFont,
    fontSize = 10.sp,
    fontWeight = FontWeight.Medium,
    letterSpacing = 1.1.sp,
)

private val PftTypography = Typography(
    displaySmall = TextStyle(
        fontFamily = PftFont,
        fontWeight = FontWeight.SemiBold,
        fontSize = 36.sp,
        letterSpacing = (-1.2).sp,
    ),
    headlineSmall = TextStyle(
        fontFamily = PftFont,
        fontWeight = FontWeight.SemiBold,
        fontSize = 24.sp,
        letterSpacing = (-0.6).sp,
    ),
    titleLarge = TextStyle(
        fontFamily = PftFont,
        fontWeight = FontWeight.SemiBold,
        fontSize = 18.sp,
        letterSpacing = (-0.3).sp,
    ),
    titleMedium = TextStyle(
        fontFamily = PftFont,
        fontWeight = FontWeight.Medium,
        fontSize = 16.sp,
    ),
    bodyLarge = TextStyle(fontFamily = PftFont, fontSize = 15.sp),
    bodyMedium = TextStyle(fontFamily = PftFont, fontSize = 13.sp),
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
