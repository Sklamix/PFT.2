package com.pft.terminal.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.MoreHoriz
import androidx.compose.material.icons.filled.ShowChart
import androidx.compose.material.icons.filled.SwapVert
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.pft.terminal.data.repo.TerminalRepository
import com.pft.terminal.ui.components.Chip
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.clickableNoRipple
import com.pft.terminal.ui.components.panel
import com.pft.terminal.ui.login.LoginScreen
import com.pft.terminal.ui.login.LoginViewModel
import com.pft.terminal.ui.quotes.QuotesScreen
import com.pft.terminal.ui.quotes.QuotesViewModel
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftGradients
import com.pft.terminal.ui.theme.PftShapes
import kotlinx.coroutines.launch

private data class Tab(val label: String, val icon: ImageVector, val milestone: String?)

private val TABS = listOf(
    Tab("Trade", Icons.Filled.SwapVert, null),
    Tab("Chart", Icons.Filled.ShowChart, "M3"),
    Tab("History", Icons.Filled.History, "M4"),
    Tab("More", Icons.Filled.MoreHoriz, "M4"),
)

private enum class Stage { Splash, Login, Shell }

/**
 * Root of the native app: a session gate, then the four-tab terminal shell.
 *
 * The session lives in the repository, not in the activity, so a configuration
 * change (rotation, theme) never re-runs sign-in and never loses the account.
 */
@Composable
fun AppRoot(repository: TerminalRepository) {
    val session by repository.session.collectAsState()
    var restored by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        repository.restoreSession()
        restored = true
    }

    val stage = when {
        !restored -> Stage.Splash
        session == null -> Stage.Login
        else -> Stage.Shell
    }

    // Splash -> login -> terminal is a cross-fade, not a cut: the shell should
    // feel like it settles in after the session is confirmed.
    AnimatedContent(
        targetState = stage,
        transitionSpec = {
            fadeIn(tween(260, easing = FastOutSlowInEasing)) togetherWith fadeOut(tween(180))
        },
        label = "stage",
    ) { current ->
        when (current) {
            Stage.Splash -> Splash()
            Stage.Login -> {
                val viewModel: LoginViewModel = viewModel(factory = LoginViewModel.Factory(repository))
                val state by viewModel.state.collectAsState()
                LoginScreen(
                    state = state,
                    onServer = viewModel::setServer,
                    onLogin = viewModel::setLogin,
                    onPassword = viewModel::setPassword,
                    onSubmit = viewModel::submit,
                    onStepUpCode = viewModel::setStepUpCode,
                    onStepUpSubmit = viewModel::submitStepUp,
                    onStepUpCancel = viewModel::cancelStepUp,
                )
            }
            Stage.Shell -> TerminalShell(repository)
        }
    }
}

@Composable
private fun TerminalShell(repository: TerminalRepository) {
    val session by repository.session.collectAsState()
    val quotesViewModel: QuotesViewModel = viewModel(factory = QuotesViewModel.Factory(repository))
    val quotesState by quotesViewModel.state.collectAsState()
    val scope = rememberCoroutineScope()
    var tab by rememberSaveable { mutableIntStateOf(0) }

    LaunchedEffect(Unit) { quotesViewModel.start() }
    LaunchedEffect(quotesState.sessionExpired) {
        if (quotesState.sessionExpired) repository.forgetSession()
    }

    Box(
        Modifier
            .fillMaxSize()
            .background(PftGradients.Backdrop),
    ) {
        Scaffold(
            containerColor = Color.Transparent,
            bottomBar = { PftBottomBar(tab) { tab = it } },
        ) { padding ->
            Box(Modifier.fillMaxSize().padding(padding)) {
                // Tabs slide a short distance in the direction of travel and
                // cross-fade. A full-width push would fight the LazyColumn's
                // own scroll; an eighth of the width reads as a nudge.
                AnimatedContent(
                    targetState = tab,
                    transitionSpec = {
                        val forward = targetState > initialState
                        val enter = slideInHorizontally(
                            animationSpec = tween(280, easing = FastOutSlowInEasing),
                        ) { fullWidth -> if (forward) fullWidth / 8 else -fullWidth / 8 } +
                            fadeIn(tween(240))
                        val exit = slideOutHorizontally(
                            animationSpec = tween(220, easing = FastOutSlowInEasing),
                        ) { fullWidth -> if (forward) -fullWidth / 8 else fullWidth / 8 } +
                            fadeOut(tween(160))
                        enter togetherWith exit
                    },
                    label = "tab",
                ) { index ->
                    when (TABS[index].milestone) {
                        null -> QuotesScreen(
                            state = quotesState,
                            traderName = session?.traderName,
                            onSignOut = { scope.launch { repository.signOut() } },
                        )
                        else -> Placeholder(TABS[index].label, TABS[index].milestone!!)
                    }
                }
            }
        }
    }
}

/**
 * Floating pill instead of the stock NavigationBar: the stock bar is a full-width
 * slab that visually cuts the screen, and on a dark terminal it reads as a
 * browser chrome bar. The selected slot is a single indicator that slides
 * between items rather than a background that pops on and off.
 */
@Composable
private fun PftBottomBar(selectedIndex: Int, onSelect: (Int) -> Unit) {
    Box(
        Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 16.dp, vertical = 12.dp),
    ) {
        Box(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(PftColors.Surface)
                .border(1.dp, PftColors.Border, RoundedCornerShape(20.dp))
                .padding(5.dp),
        ) {
            BoxWithConstraints(Modifier.fillMaxWidth()) {
                val slot = maxWidth / TABS.size
                val indicatorX by animateDpAsState(
                    targetValue = slot * selectedIndex,
                    animationSpec = tween(300, easing = FastOutSlowInEasing),
                    label = "navIndicator",
                )
                Box(
                    Modifier
                        .offset(x = indicatorX)
                        .width(slot)
                        .height(52.dp)
                        .clip(RoundedCornerShape(15.dp))
                        .background(PftColors.SurfaceHigh),
                )
                Row(Modifier.fillMaxWidth()) {
                    TABS.forEachIndexed { index, item ->
                        val selected = index == selectedIndex
                        val tint by animateColorAsState(
                            targetValue = if (selected) PftColors.Foreground else PftColors.Dim,
                            animationSpec = tween(220),
                            label = "navTint",
                        )
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .height(52.dp)
                                .clickableNoRipple { onSelect(index) },
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Icon(
                                item.icon,
                                contentDescription = item.label,
                                tint = tint,
                                modifier = Modifier.size(19.dp),
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                item.label,
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                                ),
                                color = tint,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Placeholder(title: String, milestone: String) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .panel()
                .padding(horizontal = 22.dp, vertical = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Box(
                Modifier
                    .size(46.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(PftColors.SurfaceHigh),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    TABS.first { it.label == title }.icon,
                    contentDescription = null,
                    tint = PftColors.Foreground,
                    modifier = Modifier.size(20.dp),
                )
            }
            Spacer(Modifier.height(14.dp))
            Text(title, style = MaterialTheme.typography.titleLarge, color = PftColors.Foreground)
            Spacer(Modifier.height(6.dp))
            Text(
                "This screen is still being built for the native app.",
                style = MaterialTheme.typography.bodyMedium,
                color = PftColors.Muted,
            )
            Spacer(Modifier.height(14.dp))
            Chip("NATIVE $milestone", PftColors.Muted)
        }
    }
}

@Composable
private fun Splash() {
    Box(
        Modifier
            .fillMaxSize()
            .background(PftGradients.Backdrop),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Box(
                Modifier
                    .size(52.dp)
                    .clip(RoundedCornerShape(15.dp))
                    .background(PftColors.Primary),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    "P",
                    style = MaterialTheme.typography.titleLarge.copy(
                        fontFamily = NumericStyle.fontFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 24.sp,
                    ),
                    color = PftColors.OnPrimary,
                )
            }
            Spacer(Modifier.height(14.dp))
            Eyebrow("PFT TERMINAL", PftColors.Dim)
        }
    }
}
