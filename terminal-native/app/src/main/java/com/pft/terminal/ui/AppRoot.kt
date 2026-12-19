package com.pft.terminal.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.selection.selectable
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.ShowChart
import androidx.compose.material.icons.filled.SwapVert
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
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
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.kyant.backdrop.Backdrop
import com.kyant.backdrop.backdrops.layerBackdrop
import com.kyant.backdrop.backdrops.rememberLayerBackdrop
import com.pft.terminal.data.repo.TerminalRepository
import com.pft.terminal.ui.account.AccountScreen
import com.pft.terminal.ui.account.AccountViewModel
import com.pft.terminal.ui.chart.ChartScreen
import com.pft.terminal.ui.chart.ChartViewModel
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.GlassTokens
import com.pft.terminal.ui.components.glassBarSurface
import com.pft.terminal.ui.components.glassEffectsSupported
import com.pft.terminal.ui.components.glassPillSurface
import com.pft.terminal.ui.components.rememberGlassAccessibility
import com.pft.terminal.ui.history.HistoryScreen
import com.pft.terminal.ui.history.HistoryViewModel
import com.pft.terminal.ui.login.LoginScreen
import com.pft.terminal.ui.login.LoginViewModel
import com.pft.terminal.ui.quotes.QuotesScreen
import com.pft.terminal.ui.quotes.QuotesViewModel
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftGradients
import com.pft.terminal.ui.theme.PftShapes
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

private data class Tab(val label: String, val icon: ImageVector)

private val TABS = listOf(
    Tab("Trade", Icons.Filled.SwapVert),
    Tab("Chart", Icons.Filled.ShowChart),
    Tab("History", Icons.Filled.History),
    Tab("Account", Icons.Filled.Person),
)

private const val TRADE_TAB = 0
private const val CHART_TAB = 1
private const val HISTORY_TAB = 2
private const val ACCOUNT_TAB = 3

private enum class Stage { Splash, Shell }

/**
 * Root of the native app: a short splash while the stored session is read,
 * then the terminal shell straight away.
 *
 * There is no login gate: a visitor lands on the live chart and can look
 * around the terminal as a guest. Signing in lives in the Account tab, and a
 * restored session simply unlocks quotes, the book and trading from the start.
 */
@Composable
fun AppRoot(repository: TerminalRepository) {
    var restored by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        repository.restoreSession()
        restored = true
    }

    val stage = if (!restored) Stage.Splash else Stage.Shell

    // Splash -> terminal is a cross-fade, not a cut: the shell should feel like
    // it settles in after the stored session is read.
    AnimatedContent(
        targetState = stage,
        transitionSpec = {
            fadeIn(tween(260, easing = FastOutSlowInEasing)) togetherWith fadeOut(tween(180))
        },
        label = "stage",
    ) { current ->
        when (current) {
            Stage.Splash -> Splash()
            Stage.Shell -> TerminalShell(repository)
        }
    }
}

@Composable
private fun TerminalShell(repository: TerminalRepository) {
    val session by repository.session.collectAsState()
    val quotesViewModel: QuotesViewModel = viewModel(factory = QuotesViewModel.Factory(repository))
    val chartViewModel: ChartViewModel = viewModel(factory = ChartViewModel.Factory(repository))
    val loginViewModel: LoginViewModel = viewModel(factory = LoginViewModel.Factory(repository))
    val accountViewModel: AccountViewModel = viewModel(factory = AccountViewModel.Factory(repository))
    val historyViewModel: HistoryViewModel = viewModel(factory = HistoryViewModel.Factory(repository))
    val glassBackdrop = rememberLayerBackdrop {
        // The gradient backdrop is part of the glass source too, so the bar
        // refracts the app background where no card or list is behind it.
        drawRect(brush = PftGradients.Backdrop)
        drawContent()
    }
    val scope = rememberCoroutineScope()
    // A visitor lands on the live chart; a signed-in trader lands on the quotes.
    var tab by rememberSaveable { mutableIntStateOf(if (session == null) CHART_TAB else TRADE_TAB) }
    var lastAccountId by remember { mutableStateOf(session?.accountId) }
    // Only the open/closed flag of the chart sheet is read at this level. The
    // rest of the trading state is collected inside the tabs, so a quote tick
    // never recomposes the shell, the tab bar or the screen that is scrolling.
    val sheetOpen by chartViewModel.sheetOpen.collectAsState()

    val openAccountTab: () -> Unit = remember { { tab = ACCOUNT_TAB } }
    val openChartTab: () -> Unit = remember { { tab = CHART_TAB } }
    val signOut: () -> Unit = remember { { scope.launch { repository.signOut() } } }
    val onCreateDemo: () -> Unit = remember { { accountViewModel.createDemo { tab = TRADE_TAB } } }
    val onSwitchAccount: (String) -> Unit = remember {
        { id -> accountViewModel.switchAccount(id) { tab = TRADE_TAB } }
    }

    LaunchedEffect(Unit) {
        // The chart poll runs for guests too: candles are public.
        chartViewModel.start()
    }
    LaunchedEffect(session?.accountId) {
        val id = session?.accountId
        if (session != null) {
            // A switch between accounts keeps the pollers alive but drops the
            // previous account's book immediately; a fresh sign-in starts them.
            if (lastAccountId != null && lastAccountId != id) quotesViewModel.onAccountChanged()
            quotesViewModel.start()
        } else {
            quotesViewModel.stop()
        }
        // A fresh sign-in jumps to the Trade tab; a restored session is already there.
        if (id != null && lastAccountId == null) tab = TRADE_TAB
        lastAccountId = id
    }
    // Session expiry is watched as a flow rather than as composition state, so
    // checking it costs nothing on every tick.
    LaunchedEffect(Unit) {
        launch {
            quotesViewModel.state.map { it.sessionExpired }.distinctUntilChanged()
                .collect { if (it) repository.forgetSession() }
        }
        launch {
            chartViewModel.state.map { it.sessionExpired }.distinctUntilChanged()
                .collect { if (it) repository.forgetSession() }
        }
        launch {
            accountViewModel.state.map { it.sessionExpired }.distinctUntilChanged()
                .collect { if (it) repository.forgetSession() }
        }
        launch {
            historyViewModel.state.map { it.sessionExpired }.distinctUntilChanged()
                .collect { if (it) repository.forgetSession() }
        }
    }
    // The view models are activity-scoped; drop their pollers and the previous
    // account's state when the shell leaves composition.
    DisposableEffect(Unit) {
        onDispose {
            quotesViewModel.stop()
            chartViewModel.stop()
        }
    }

    // While a trading sheet (ticket, position, protection, pending editor) is
    // open on the Chart tab it replaces the tab bar, the way a terminal's order
    // sheet takes over the bottom of the screen and gives the form more room.
    val chartSheetOpen = tab == CHART_TAB && sheetOpen

    Box(
        Modifier
            .fillMaxSize()
            .background(PftGradients.Backdrop),
    ) {
        Scaffold(
            containerColor = Color.Transparent,
            bottomBar = {
                AnimatedVisibility(
                    visible = !chartSheetOpen,
                    enter = slideInVertically(tween(240, easing = FastOutSlowInEasing)) { it } + fadeIn(tween(200)),
                    exit = slideOutVertically(tween(200, easing = FastOutSlowInEasing)) { it } + fadeOut(tween(160)),
                ) {
                    PftBottomBar(tab, glassBackdrop) { tab = it }
                }
            },
        ) { padding ->
            // Only the top inset is reserved. The list runs under the floating
            // glass bar on purpose — that is what the blur refracts. The bottom
            // nav-bar inset is kept out of the content so each screen's own
            // bottom padding (96-120 dp) still clears the bar above it.
            Box(
                Modifier
                    .fillMaxSize()
                    // Records the tabs' content (plus the gradient behind them)
                    // as the backdrop the glass tab bar blurs and refracts.
                    .layerBackdrop(glassBackdrop)
                    .padding(top = padding.calculateTopPadding())
                    .navigationBarsPadding(),
            ) {
                // Tabs switch in a single frame. A slide/cross-fade would keep
                // the outgoing screen alive next to the incoming one and make
                // the glass backdrop re-record both every frame, which is what
                // stuttered on mid-range phones; the bar's pill still animates.
                when (tab) {
                    TRADE_TAB -> TradeTab(
                        viewModel = quotesViewModel,
                        traderName = session?.traderName,
                        signedIn = session != null,
                        onSignOut = signOut,
                        onOpenLogin = openAccountTab,
                        onOpenChart = openChartTab,
                    )
                    CHART_TAB -> ChartTab(
                        viewModel = chartViewModel,
                        onOpenLogin = openAccountTab,
                    )
                    HISTORY_TAB -> HistoryTab(
                        viewModel = historyViewModel,
                        signedIn = session != null,
                        onOpenLogin = openAccountTab,
                    )
                    ACCOUNT_TAB -> AccountTab(
                        signedIn = session != null,
                        traderName = session?.traderName,
                        currentAccountId = session?.accountId,
                        quotesViewModel = quotesViewModel,
                        accountViewModel = accountViewModel,
                        loginViewModel = loginViewModel,
                        onCreateDemo = onCreateDemo,
                        onSwitchAccount = onSwitchAccount,
                        onSignOut = signOut,
                    )
                }
            }
        }
    }
}

/** Collects quote state at the tab level so ticks never recompose the shell. */
@Composable
private fun TradeTab(
    viewModel: QuotesViewModel,
    traderName: String?,
    signedIn: Boolean,
    onSignOut: () -> Unit,
    onOpenLogin: () -> Unit,
    onOpenChart: () -> Unit,
) {
    val state by viewModel.state.collectAsState()
    QuotesScreen(
        state = state,
        traderName = traderName,
        signedIn = signedIn,
        onSignOut = onSignOut,
        onOpenLogin = onOpenLogin,
        onOpenChart = onOpenChart,
    )
}

@Composable
private fun ChartTab(
    viewModel: ChartViewModel,
    onOpenLogin: () -> Unit,
) {
    val state by viewModel.state.collectAsState()
    ChartScreen(state = state, viewModel = viewModel, onOpenLogin = onOpenLogin)
}

@Composable
private fun HistoryTab(
    viewModel: HistoryViewModel,
    signedIn: Boolean,
    onOpenLogin: () -> Unit,
) {
    val state by viewModel.state.collectAsState()
    HistoryScreen(state = state, signedIn = signedIn, viewModel = viewModel, onOpenLogin = onOpenLogin)
}

@Composable
private fun AccountTab(
    signedIn: Boolean,
    traderName: String?,
    currentAccountId: String?,
    quotesViewModel: QuotesViewModel,
    accountViewModel: AccountViewModel,
    loginViewModel: LoginViewModel,
    onCreateDemo: () -> Unit,
    onSwitchAccount: (String) -> Unit,
    onSignOut: () -> Unit,
) {
    val account by quotesViewModel.account.collectAsState()
    val accountState by accountViewModel.state.collectAsState()
    val loginState by loginViewModel.state.collectAsState()

    if (signedIn) {
        AccountScreen(
            traderName = traderName,
            currentAccountId = currentAccountId,
            account = account,
            state = accountState,
            onRefresh = accountViewModel::refresh,
            onSelectSize = accountViewModel::selectSize,
            onSelectType = accountViewModel::selectType,
            onSelectMode = accountViewModel::selectMode,
            onCreateDemo = onCreateDemo,
            onSwitchAccount = onSwitchAccount,
            onSignOut = onSignOut,
        )
    } else {
        // Opening the tab retries the server list if the first attempt failed
        // (e.g. the app was launched before the network was ready).
        LaunchedEffect(Unit) {
            if (loginState.servers.isEmpty() && !loginState.loadingServers) {
                loginViewModel.refreshServers()
            }
        }
        LoginScreen(
            state = loginState,
            onServer = loginViewModel::setServer,
            onRefreshServers = loginViewModel::refreshServers,
            onLogin = loginViewModel::setLogin,
            onPassword = loginViewModel::setPassword,
            onSubmit = loginViewModel::submit,
            onStepUpCode = loginViewModel::setStepUpCode,
            onStepUpSubmit = loginViewModel::submitStepUp,
            onStepUpCancel = loginViewModel::cancelStepUp,
        )
    }
}

/**
 * The functional-layer Liquid Glass tab bar, built with the Kyant Backdrop
 * library (see `components/LiquidGlass.kt`).
 *
 * A floating capsule inset from the screen edges. The capsule is a glass
 * surface: it blurs, saturates and edge-refracts the content scrolling beneath
 * it. The selected-tab pill is a second, smaller glass lens (dispersion +
 * highlight + inner shadow) that springs between slots; it is the only glass
 * above glass, and only because it is the active control. Reduce Motion snaps
 * the pill instead of springing it, and high contrast / API < 31 fall back to
 * an opaque surface.
 */
@Composable
private fun PftBottomBar(
    selectedIndex: Int,
    backdrop: Backdrop,
    onSelect: (Int) -> Unit,
) {
    val accessibility = rememberGlassAccessibility()
    val effectsEnabled = glassEffectsSupported && !accessibility.highContrast
    // Monochrome labels on glass: unselected stays light enough for 4.5:1 over
    // blurred content; high contrast lifts it further.
    val unselectedTint = if (accessibility.highContrast) Color(0xFFD6D8DD) else Color(0xFFB0B4BD)
    val barSurface = when {
        accessibility.highContrast -> PftColors.Surface
        !glassEffectsSupported -> PftColors.Surface.copy(alpha = GlassTokens.FallbackSurfaceAlpha)
        else -> PftColors.Surface.copy(alpha = GlassTokens.BarSurfaceAlpha)
    }
    val pillTint = Color.White.copy(
        alpha = if (accessibility.highContrast) {
            GlassTokens.PillSurfaceHighContrastAlpha
        } else {
            GlassTokens.PillSurfaceAlpha
        },
    )

    Box(
        Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 18.dp)
            .padding(bottom = 10.dp),
    ) {
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxWidth()
                .height(64.dp),
            contentAlignment = Alignment.CenterStart,
        ) {
            val density = LocalDensity.current
            // Inner padding of the capsule is 4 dp on every side, so each tab
            // slot is (width - 8 dp) / tab count.
            val slotPx = with(density) { (constraints.maxWidth.toFloat() - 8.dp.toPx()) / TABS.size }
            val pillX by animateFloatAsState(
                targetValue = selectedIndex * slotPx,
                // Slightly under-damped: the pill settles like a droplet
                // instead of stopping dead. Reduce Motion snaps instead.
                animationSpec = if (accessibility.reduceMotion) {
                    snap()
                } else {
                    spring(dampingRatio = 0.78f, stiffness = 380f)
                },
                label = "glassPill",
            )

            // 1. The capsule itself: blurred, vibrant, refracted backdrop.
            Box(
                Modifier
                    .matchParentSize()
                    .glassBarSurface(backdrop, barSurface, effectsEnabled),
            )

            // 2. Selected-tab pill: a refracting lens inside the capsule.
            Box(
                Modifier
                    .padding(horizontal = 4.dp)
                    .graphicsLayer { translationX = pillX }
                    .glassPillSurface(backdrop, pillTint, effectsEnabled)
                    .height(56.dp)
                    .fillMaxWidth(1f / TABS.size),
            )

            // 3. Tab hit targets, drawn above the glass.
            Row(
                Modifier
                    .fillMaxWidth()
                    .height(64.dp)
                    .padding(4.dp),
            ) {
                TABS.forEachIndexed { index, item ->
                    val selected = index == selectedIndex
                    val tint by animateColorAsState(
                        targetValue = if (selected) PftColors.Foreground else unselectedTint,
                        animationSpec = if (accessibility.reduceMotion) snap() else tween(200),
                        label = "tabTint",
                    )
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .selectable(
                                selected = selected,
                                interactionSource = null,
                                indication = null,
                                role = Role.Tab,
                                onClick = { onSelect(index) },
                            ),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Icon(
                            item.icon,
                            contentDescription = null,
                            tint = tint,
                            modifier = Modifier.size(21.dp),
                        )
                        Spacer(Modifier.height(3.dp))
                        Text(
                            item.label,
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = 11.sp,
                                letterSpacing = 0.2.sp,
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
