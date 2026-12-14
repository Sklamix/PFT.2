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
 * The hues still come from the web terminal (`app/globals.css`,
 * `components/mobile/mobile-design.css`) so both clients read as one product,
 * but the surfaces are rebuilt for a native screen: the base is near-black,
 * depth comes from translucent white layers instead of a second grey, and one
 * blue→violet accent carries every interactive element. Dark only — a trading
 * terminal has no light theme.
 */
object PftColors {
    /** Deepest layer: the page itself. */
    val Background = Color(0xFF05070E)

    /** Slightly lifted top of the backdrop gradient, so the screen has a sky. */
    val BackgroundTop = Color(0xFF0B1327)

    val Surface = Color(0xFF0D1425)
    val SurfaceHigh = Color(0xFF141E34)

    /** Translucent white — the only honest way to build depth on near-black. */
    val Glass = Color(0x0AFFFFFF)
    val GlassStrong = Color(0x16FFFFFF)
    val Border = Color(0x12FFFFFF)
    val BorderStrong = Color(0x24FFFFFF)

    val Foreground = Color(0xFFF1F5FF)
    val Muted = Color(0xFF8A9AB8)
    val Dim = Color(0xFF5D6B85)

    val Primary = Color(0xFF4C8DFF)
    val Violet = Color(0xFF8B5CF6)

    val Up = Color(0xFF22D3A0)
    val Down = Color(0xFFFF6B81)
    val Amber = Color(0xFFFFB020)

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
    val Card = RoundedCornerShape(26.dp)
    val Tile = RoundedCornerShape(18.dp)
    val Field = RoundedCornerShape(16.dp)
    val Pill = RoundedCornerShape(percent = 50)
}

object PftGradients {
    /** Page backdrop: a lifted sky that settles into near-black by mid-screen. */
    val Backdrop = Brush.verticalGradient(
        0f to PftColors.BackgroundTop,
        0.42f to PftColors.Background,
        1f to PftColors.Background,
    )

    /** The equity card. Indigo, not grey, so it reads as the hero surface. */
    val Hero = Brush.linearGradient(
        0f to Color(0xFF1D2C55),
        0.55f to Color(0xFF131C33),
        1f to Color(0xFF0E1526),
    )

    val Accent = Brush.linearGradient(listOf(PftColors.Primary, PftColors.Violet))

    /** Corner glow that keeps the hero card from looking like a flat rectangle. */
    val Glow = Brush.radialGradient(
        listOf(Color(0x404C8DFF), Color(0x00000000)),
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
        fontSize = 34.sp,
        letterSpacing = (-1.1).sp,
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
            onPrimary = Color.White,
            secondary = PftColors.Violet,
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
