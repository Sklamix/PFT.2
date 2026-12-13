package com.pft.terminal.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

/**
 * Tokens lifted from the web terminal (`app/globals.css` and
 * `components/mobile/mobile-design.css`) so the native app is the same product,
 * not a lookalike. Dark only — the terminal has no light theme.
 */
object PftColors {
    val Background = Color(0xFF070B16)
    val Surface = Color(0xFF111A2D)
    val SurfaceHigh = Color(0xFF172239)
    val Border = Color(0xFF223052)
    val Foreground = Color(0xFFE7EDFF)
    val Muted = Color(0xFF8FA3C4)
    val Primary = Color(0xFF4388FF)
    val Up = Color(0xFF2FD8A4)
    val Down = Color(0xFFFB7185)
    val Buy = Color(0xFF22C98F)
    val Sell = Color(0xFFF43F5E)
}

private val PftColorScheme = darkColorScheme(
    primary = PftColors.Primary,
    onPrimary = Color(0xFF02040A),
    background = PftColors.Background,
    onBackground = PftColors.Foreground,
    surface = PftColors.Surface,
    onSurface = PftColors.Foreground,
    surfaceVariant = PftColors.SurfaceHigh,
    onSurfaceVariant = PftColors.Muted,
    outline = PftColors.Border,
    error = PftColors.Down,
    onError = Color(0xFF02040A),
)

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
    headlineSmall = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.SemiBold, fontSize = 22.sp),
    titleMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Medium, fontSize = 16.sp),
    bodyLarge = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 15.sp),
    bodyMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 13.sp),
    labelSmall = EyebrowStyle,
)

@Composable
fun PftTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = PftColorScheme,
        typography = PftTypography,
        content = content,
    )
}
