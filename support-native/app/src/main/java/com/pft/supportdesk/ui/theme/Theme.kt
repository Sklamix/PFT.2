package com.pft.supportdesk.ui.theme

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
import com.pft.supportdesk.R

/**
 * Design tokens for the native support desk.
 *
 * Lifted from the web desk's `globals.css` (navy surfaces, electric-blue
 * primary, cyan highlight) so an agent who knows the browser desk recognises
 * the same visual language. Colour still carries meaning: green/red only for
 * state, amber for warnings, cyan for AI.
 */
object PftColors {
    val Background = Color(0xFF070B16)
    val Deck = Color(0xFF090D16)
    val Surface = Color(0xFF111A2D)
    val SurfaceHigh = Color(0xFF172239)

    val Border = Color(0xFF223052)
    val BorderSoft = Color(0x55223052)

    val Foreground = Color(0xFFE7EDFF)
    val Muted = Color(0xFF8FA3C4)
    val Dim = Color(0xFF5C6F92)

    val Primary = Color(0xFF4388FF)
    val OnPrimary = Color(0xFF02040A)
    val Highlight = Color(0xFF55D6E8)

    val Up = Color(0xFF2FB67A)
    val Down = Color(0xFFF43F5E)
    val Amber = Color(0xFFF59E0B)
    val Danger = Down
    val Warning = Amber
}

object PftShapes {
    val Card = RoundedCornerShape(18.dp)
    val Tile = RoundedCornerShape(14.dp)
    val Field = RoundedCornerShape(12.dp)
    val Pill = RoundedCornerShape(percent = 50)
}

object PftGradients {
    val Backdrop = Brush.verticalGradient(
        0f to Color(0xFF0A1020),
        0.35f to PftColors.Background,
        1f to PftColors.Background,
    )
}

val PftFont = FontFamily(
    Font(R.font.inter_regular, FontWeight.Normal),
    Font(R.font.inter_medium, FontWeight.Medium),
    Font(R.font.inter_semibold, FontWeight.SemiBold),
    Font(R.font.inter_bold, FontWeight.Bold),
)

/** Numbers stay in the same face with tabular figures so ages never jitter. */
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
        fontSize = 34.sp,
        letterSpacing = (-1.1).sp,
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
        fontSize = 15.sp,
    ),
    bodyLarge = TextStyle(fontFamily = PftFont, fontSize = 15.sp),
    bodyMedium = TextStyle(fontFamily = PftFont, fontSize = 13.sp),
    bodySmall = TextStyle(fontFamily = PftFont, fontSize = 12.sp),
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
