package com.pft.terminal.ui.components

import android.content.Context
import android.database.ContentObserver
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Shader
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.graphics.RenderEffect as AndroidRenderEffect
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RenderEffect
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.pft.terminal.ui.theme.PftColors
import kotlin.math.roundToInt

/**
 * Liquid Glass as a real backdrop-blurring material, not a translucent
 * imitation.
 *
 * Follows the Liquid Glass translation in the apple-design-skill
 * (`references/hig/liquid-glass.md` — "Cross-platform translation" and the
 * review checklist):
 *
 *  - **Functional layer only.** The floating tab bar is the single glass
 *    surface; cards, rows and app backgrounds stay opaque. Glass is never
 *    stacked on glass — the selected-tab pill is a translucent lift, not a
 *    second blurred layer.
 *  - **Regular variant.** ~24 dp backdrop blur, 1.35x saturation boost so the
 *    colours behind stay alive, a 60–80 % dark fill (0.74), a hairline lit rim
 *    and a faint top highlight. Regular, not clear: the bar sits over lists and
 *    chart text that must stay legible.
 *  - **Accessibility states.** High contrast / reduce transparency falls back
 *    to an opaque surface with stronger borders; Reduce Motion drops the pill
 *    spring and colour fades. Where RenderEffect blur is unavailable (API < 31)
 *    the surface is near-opaque instead of faking a blur.
 *  - **Hit targets.** Tabs keep the 54 dp height (above the 44 pt minimum).
 *
 * The content layer records itself into a shared [GlassBackdrop] layer; the
 * glass capsule records the slice underneath it, blurs + saturates that slice
 * through a RenderEffect and draws it clipped to its shape. The content itself
 * is drawn untouched, so the list still scrolls beneath the glass.
 */
object GlassTokens {
    /** Regular-variant blur radius (the skill's 20–40 px range). */
    const val BlurDp = 24f

    /** Saturation boost that keeps colours behind the glass lively (1.2–1.5x). */
    const val Saturation = 1.35f

    /** Dark-appearance fill inside the 60–80 % band, high enough to keep labels legible. */
    const val FillAlpha = 0.74f

    /** Without a real blur the bar must not let content bleed through. */
    const val FallbackFillAlpha = 0.94f
}

data class GlassCapabilities(
    val canBlur: Boolean,
    val highContrast: Boolean,
    val reduceMotion: Boolean,
) {
    /** Real blur only where the platform can do it and contrast is not boosted. */
    val useBlur: Boolean get() = canBlur && !highContrast
}

/**
 * Reads the system accessibility cues once and follows them while the app is
 * alive: "Remove animations" (animator duration scale 0) drives reduce motion,
 * "High contrast text" is the Android stand-in for reduce transparency /
 * increase contrast (the Flutter guidance in the skill makes the same mapping).
 */
@Composable
fun rememberGlassCapabilities(): GlassCapabilities {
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
        GlassCapabilities(
            canBlur = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S,
            highContrast = highContrast,
            reduceMotion = !animationsOn,
        )
    }
}

/** The shared backdrop layer plus where its content sits in root coordinates. */
@Stable
class GlassBackdrop(val layer: GraphicsLayer) {
    var originInRoot: Offset = Offset.Zero
}

@Composable
fun rememberGlassBackdrop(): GlassBackdrop {
    val layer = rememberGraphicsLayer()
    return remember(layer) { GlassBackdrop(layer) }
}

/**
 * Marks the content layer as the source for glass surfaces drawn later in the
 * frame. The content is recorded into the shared layer and drawn untouched.
 */
fun Modifier.glassBackdropSource(backdrop: GlassBackdrop): Modifier = this
    .onGloballyPositioned { backdrop.originInRoot = it.positionInRoot() }
    .drawWithContent {
        backdrop.layer.record { this@drawWithContent.drawContent() }
        drawLayer(backdrop.layer)
    }

/**
 * A floating glass capsule. Put it in the functional layer, above the content
 * marked with [glassBackdropSource]; it shows a blurred, saturated copy of the
 * content scrolling underneath it.
 */
@Composable
fun LiquidGlassCapsule(
    backdrop: GlassBackdrop,
    modifier: Modifier = Modifier,
    shape: Shape,
    capabilities: GlassCapabilities = rememberGlassCapabilities(),
    content: @Composable BoxScope.() -> Unit,
) {
    val density = LocalDensity.current
    val blurPx = with(density) { GlassTokens.BlurDp.dp.toPx() }
    val effectLayer = rememberGraphicsLayer()
    val renderEffect: RenderEffect? = remember(capabilities.useBlur, blurPx) {
        if (capabilities.useBlur) buildGlassRenderEffect(blurPx) else null
    }
    SideEffect { effectLayer.renderEffect = renderEffect }

    var originInRoot by remember { mutableStateOf(Offset.Zero) }

    val fill = when {
        capabilities.highContrast -> Color(0xFF121317)
        !capabilities.useBlur -> PftColors.Surface.copy(alpha = GlassTokens.FallbackFillAlpha)
        else -> PftColors.Background.copy(alpha = GlassTokens.FillAlpha)
    }
    val highlightTop = when {
        capabilities.highContrast -> 0.06f
        capabilities.useBlur -> 0.11f
        else -> 0.06f
    }
    val rim = if (capabilities.highContrast) {
        listOf(0.62f, 0.34f, 0.24f)
    } else {
        listOf(0.40f, 0.13f, 0.06f)
    }

    Box(
        modifier = modifier
            .onGloballyPositioned { originInRoot = it.positionInRoot() }
            .shadow(
                elevation = 18.dp,
                shape = shape,
                clip = false,
                ambientColor = Color.Black.copy(alpha = 0.50f),
                spotColor = Color.Black.copy(alpha = 0.65f),
            )
            .clip(shape)
            .then(
                if (capabilities.useBlur) {
                    Modifier.drawBehind {
                        val dx = backdrop.originInRoot.x - originInRoot.x
                        val dy = backdrop.originInRoot.y - originInRoot.y
                        // Record a slice slightly larger than the capsule so the
                        // blur never clamps at the capsule's own edge.
                        val bleed = blurPx
                        val bleedPx = bleed.roundToInt()
                        val width = size.width.roundToInt() + bleedPx * 2
                        val height = size.height.roundToInt() + bleedPx * 2
                        effectLayer.record(IntSize(width, height)) {
                            translate(left = dx - bleed, top = dy - bleed) {
                                drawLayer(backdrop.layer)
                            }
                        }
                        translate(left = -bleed, top = -bleed) {
                            drawLayer(effectLayer)
                        }
                    }
                } else {
                    Modifier
                },
            )
            .background(fill, shape)
            .background(
                Brush.verticalGradient(
                    0f to Color.White.copy(alpha = highlightTop),
                    0.5f to Color.White.copy(alpha = 0.02f),
                    1f to Color.Transparent,
                ),
                shape,
            )
            .border(
                width = if (capabilities.highContrast) 1.5.dp else 1.dp,
                brush = Brush.verticalGradient(
                    listOf(
                        Color.White.copy(alpha = rim[0]),
                        Color.White.copy(alpha = rim[1]),
                        Color.White.copy(alpha = rim[2]),
                    ),
                ),
                shape = shape,
            ),
        content = content,
    )
}

private fun buildGlassRenderEffect(blurPx: Float): RenderEffect? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return null
    val blur = AndroidRenderEffect.createBlurEffect(blurPx, blurPx, Shader.TileMode.CLAMP)
    val saturation = ColorMatrix().apply { setSaturation(GlassTokens.Saturation) }
    val filter = ColorMatrixColorFilter(saturation)
    return AndroidRenderEffect.createColorFilterEffect(filter, blur).asComposeRenderEffect()
}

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
