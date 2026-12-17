package com.pft.terminal.ui.components

import android.content.Context
import android.database.ContentObserver
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.kyant.backdrop.Backdrop
import com.kyant.backdrop.drawBackdrop
import com.kyant.backdrop.effects.blur
import com.kyant.backdrop.effects.lens
import com.kyant.backdrop.effects.vibrancy
import com.kyant.backdrop.highlight.Highlight
import com.kyant.backdrop.shadow.InnerShadow
import com.kyant.backdrop.shadow.Shadow
import com.kyant.shapes.Capsule

/**
 * Liquid Glass on top of the Kyant Backdrop library
 * (`io.github.kyant0:backdrop` — https://github.com/Kyant0/AndroidLiquidGlass).
 *
 * The library draws a copy of the screen backdrop into the foreground and
 * runs it through RenderEffect / RuntimeShader passes:
 *
 *  - [glassBarSurface] is the floating tab-bar capsule: `vibrancy()` boosts the
 *    colours behind it, `blur()` frosts them and `lens()` refracts them along
 *    the capsule's edge like a real glass rim. A translucent dark surface
 *    (`onDrawSurface`) keeps the labels readable over busy content.
 *  - [glassPillSurface] is the selected-tab pill: the same blurred backdrop
 *    seen through a smaller lens with chromatic dispersion, a lit highlight, a
 *    soft drop shadow and an inner shadow — a second *functional* glass lift,
 *    not a plain translucent rectangle.
 *
 * The effects only exist where the platform can render them: RenderEffect blur
 * and colour filters need Android 12 (API 31), the refraction RuntimeShader
 * needs Android 13 (API 33). The library skips unsupported effects on its own;
 * callers use [glassEffectsSupported] and [GlassAccessibility] to switch the
 * surface to a near-opaque fill (API < 31, high contrast) and to snap instead
 * of spring (Reduce Motion).
 */
object GlassTokens {
    /** Frost radius of the bar material. */
    const val BlurDp = 8f

    /** Bar lens: how far the refraction reaches in from the rim and how far it bends. */
    const val BarLensHeightDp = 24f
    const val BarLensAmountDp = 24f

    /** Pill lens: softer, with chromatic dispersion at the rim. */
    const val PillLensHeightDp = 10f
    const val PillLensAmountDp = 14f

    /** Dark surface over the blurred backdrop (library catalog uses 40 % dark). */
    const val BarSurfaceAlpha = 0.42f

    /** Without RenderEffect there is no blur, so the bar must stay near-opaque. */
    const val FallbackSurfaceAlpha = 0.94f

    /** White lift of the selected pill, and its high-contrast variant. */
    const val PillSurfaceAlpha = 0.10f
    const val PillSurfaceHighContrastAlpha = 0.22f
}

/** System accessibility cues the glass material has to respect. */
data class GlassAccessibility(
    val highContrast: Boolean,
    val reduceMotion: Boolean,
)

/** Blur, vibrancy and colour filters need RenderEffect — Android 12 (API 31) and up. */
val glassEffectsSupported: Boolean
    get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S

/**
 * Follows the system accessibility cues while the app is alive: "Remove
 * animations" (animator duration scale 0) drives Reduce Motion, and "High
 * contrast text" is the Android stand-in for reduce transparency / increase
 * contrast.
 */
@Composable
fun rememberGlassAccessibility(): GlassAccessibility {
    val context = LocalContext.current
    var animationsOn by remember(context) { mutableStateOf(readAnimationsOn(context)) }
    var highContrast by remember(context) { mutableStateOf(readHighContrast(context)) }

    DisposableEffect(context) {
        val resolver = context.contentResolver
        val observer = object : ContentObserver(Handler(Looper.getMainLooper())) {
            override fun onChange(selfChange: Boolean) {
                animationsOn = readAnimationsOn(context)
                highContrast = readHighContrast(context)
            }
        }
        resolver.registerContentObserver(
            Settings.Global.getUriFor(Settings.Global.ANIMATOR_DURATION_SCALE),
            false,
            observer,
        )
        resolver.registerContentObserver(
            Settings.Secure.getUriFor(HIGH_TEXT_CONTRAST_KEY),
            false,
            observer,
        )
        onDispose { resolver.unregisterContentObserver(observer) }
    }

    return remember(animationsOn, highContrast) {
        GlassAccessibility(highContrast = highContrast, reduceMotion = !animationsOn)
    }
}

/**
 * The bar's glass capsule: blurred, saturated and edge-refracted backdrop
 * clipped to a capsule, with [surface] painted over it for legibility.
 */
fun Modifier.glassBarSurface(
    backdrop: Backdrop,
    surface: Color,
    effectsEnabled: Boolean,
): Modifier = drawBackdrop(
    backdrop = backdrop,
    shape = { Capsule() },
    effects = {
        if (effectsEnabled) {
            vibrancy()
            blur(GlassTokens.BlurDp.dp.toPx())
            lens(GlassTokens.BarLensHeightDp.dp.toPx(), GlassTokens.BarLensAmountDp.dp.toPx())
        }
    },
    onDrawSurface = { drawRect(surface) },
)

/**
 * The selected-tab pill: a refracting lens with dispersion, a lit highlight,
 * a drop shadow and an inner shadow over a white lift of [tint].
 */
fun Modifier.glassPillSurface(
    backdrop: Backdrop,
    tint: Color,
    effectsEnabled: Boolean,
): Modifier = drawBackdrop(
    backdrop = backdrop,
    shape = { Capsule() },
    effects = {
        if (effectsEnabled) {
            vibrancy()
            blur(GlassTokens.BlurDp.dp.toPx())
            lens(
                GlassTokens.PillLensHeightDp.dp.toPx(),
                GlassTokens.PillLensAmountDp.dp.toPx(),
                chromaticAberration = true,
            )
        }
    },
    highlight = { Highlight.Default },
    shadow = { Shadow.Default },
    innerShadow = { InnerShadow(radius = 8.dp, alpha = 0.35f) },
    onDrawSurface = { drawRect(tint) },
)

private fun readAnimationsOn(context: Context): Boolean =
    Settings.Global.getFloat(
        context.contentResolver,
        Settings.Global.ANIMATOR_DURATION_SCALE,
        1f,
    ) != 0f

/** Hidden framework setting string (no public constant in the SDK stubs). */
private const val HIGH_TEXT_CONTRAST_KEY = "high_text_contrast_enabled"

private fun readHighContrast(context: Context): Boolean =
    Settings.Secure.getInt(
        context.contentResolver,
        HIGH_TEXT_CONTRAST_KEY,
        0,
    ) == 1
