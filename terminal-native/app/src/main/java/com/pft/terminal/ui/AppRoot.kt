package com.pft.terminal.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.spring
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
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.pft.terminal.data.dto.AccountView
import com.pft.terminal.data.repo.TerminalRepository
import com.pft.terminal.ui.account.AccountScreen
import com.pft.terminal.ui.account.AccountUiState
import com.pft.terminal.ui.account.AccountViewModel
import com.pft.terminal.ui.chart.ChartScreen
import com.pft.terminal.ui.chart.ChartViewModel
import com.pft.terminal.ui.components.Chip
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.clickableNoRipple
import com.pft.terminal.ui.components.panel
import com.pft.terminal.ui.login.LoginScreen
import com.pft.terminal.ui.login.LoginUiState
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
    Tab("Chart", Icons.Filled.ShowChart, null),
    Tab("History", Icons.Filled.History, "M4"),
    Tab("Account", Icons.Filled.Person, null),
)

private const val TRADE_TAB = 0
private const val CHART_TAB = 1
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
    val quotesState by quotesViewModel.state.collectAsState()
    val chartViewModel: ChartViewModel = viewModel(factory = ChartViewModel.Factory(repository))
    val chartState by chartViewModel.state.collectAsState()
    val loginViewModel: LoginViewModel = viewModel(factory = LoginViewModel.Factory(repository))
    val loginState by loginViewModel.state.collectAsState()
    val accountViewModel: AccountViewModel = viewModel(factory = AccountViewModel.Factory(repository))
    val accountState by accountViewModel.state.collectAsState()
    val scope = rememberCoroutineScope()
    // A visitor lands on the live chart; a signed-in trader lands on the quotes.
    var tab by rememberSaveable { mutableIntStateOf(if (session == null) CHART_TAB else TRADE_TAB) }
    var lastAccountId by remember { mutableStateOf(session?.accountId) }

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
    LaunchedEffect(
        quotesState.sessionExpired,
        chartState.sessionExpired,
        accountState.sessionExpired,
    ) {
        if (quotesState.sessionExpired || chartState.sessionExpired || accountState.sessionExpired) {
            repository.forgetSession()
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

    Box(
        Modifier
            .fillMaxSize()
            .background(PftGradients.Backdrop),
    ) {
        Scaffold(
            containerColor = Color.Transparent,
            bottomBar = { PftBottomBar(tab) { tab = it } },
        ) { padding ->
            // Only the top inset is reserved. The list runs under the floating
            // glass bar on purpose — that is what the blur refracts. The bottom
            // nav-bar inset is kept out of the content so each screen's own
            // bottom padding (96-120 dp) still clears the bar above it.
            Box(
                Modifier
                    .fillMaxSize()
                    .padding(top = padding.calculateTopPadding())
                    .navigationBarsPadding(),
            ) {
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
                    when (index) {
                        TRADE_TAB -> QuotesScreen(
                            state = quotesState,
                            traderName = session?.traderName,
                            signedIn = session != null,
                            onSignOut = { scope.launch { repository.signOut() } },
                            onOpenLogin = { tab = ACCOUNT_TAB },
                            onOpenChart = { tab = CHART_TAB },
                        )
                        CHART_TAB -> ChartScreen(
                            state = chartState,
                            viewModel = chartViewModel,
                            onOpenLogin = { tab = ACCOUNT_TAB },
                        )
                        ACCOUNT_TAB -> AccountTab(
                            signedIn = session != null,
                            traderName = session?.traderName,
                            currentAccountId = session?.accountId,
                            account = quotesState.account,
                            accountState = accountState,
                            loginState = loginState,
                            loginViewModel = loginViewModel,
                            onRefreshAccounts = accountViewModel::refresh,
                            onSelectSize = accountViewModel::selectSize,
                            onSelectType = accountViewModel::selectType,
                            onSelectMode = accountViewModel::selectMode,
                            onCreateDemo = {
                                accountViewModel.createDemo { tab = TRADE_TAB }
                            },
                            onSwitchAccount = { id ->
                                accountViewModel.switchAccount(id) { tab = TRADE_TAB }
                            },
                            onSignOut = { scope.launch { repository.signOut() } },
                        )
                        else -> Placeholder(TABS[index].label, TABS[index].milestone ?: "M4")
                    }
                }
            }
        }
    }
}

@Composable
private fun AccountTab(
    signedIn: Boolean,
    traderName: String?,
    currentAccountId: String?,
    account: AccountView?,
    accountState: AccountUiState,
    loginState: LoginUiState,
    loginViewModel: LoginViewModel,
    onRefreshAccounts: () -> Unit,
    onSelectSize: (Int) -> Unit,
    onSelectType: (String) -> Unit,
    onSelectMode: (String) -> Unit,
    onCreateDemo: () -> Unit,
    onSwitchAccount: (String) -> Unit,
    onSignOut: () -> Unit,
) {
    if (signedIn) {
        AccountScreen(
            traderName = traderName,
            currentAccountId = currentAccountId,
            account = account,
            state = accountState,
            onRefresh = onRefreshAccounts,
            onSelectSize = onSelectSize,
            onSelectType = onSelectType,
            onSelectMode = onSelectMode,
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
 * iOS 26 "Liquid Glass" tab bar: a floating capsule inset from the screen
 * edges, translucent enough that the list scrolls under it, a lit top rim, and
 * a second glass pill that slides to the selected slot.
 *
 * Content is deliberately allowed to pass underneath — that is what makes the
 * glass read as glass instead of as another panel.
 */
@Composable
private fun PftBottomBar(selectedIndex: Int, onSelect: (Int) -> Unit) {
    val capsule = RoundedCornerShape(percent = 50)

    Box(
        Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 18.dp)
            .padding(bottom = 10.dp),
    ) {
        Box(
            Modifier
                .fillMaxWidth()
                .shadow(20.dp, capsule, clip = false, ambientColor = Color.Black, spotColor = Color.Black)
                .clip(capsule)
                .background(PftColors.Surface.copy(alpha = 0.80f))
                .background(
                    Brush.verticalGradient(
                        listOf(Color(0x26FFFFFF), Color(0x08FFFFFF)),
                    ),
                )
                .border(
                    1.dp,
                    Brush.verticalGradient(listOf(Color(0x3DFFFFFF), Color(0x0FFFFFFF))),
                    capsule,
                )
                .padding(6.dp),
        ) {
            BoxWithConstraints(Modifier.fillMaxWidth()) {
                val slot = maxWidth / TABS.size
                val pillX by animateDpAsState(
                    targetValue = slot * selectedIndex,
                    // Slightly under-damped: the pill settles like a droplet
                    // instead of stopping dead.
                    animationSpec = spring(dampingRatio = 0.76f, stiffness = 420f),
                    label = "glassPill",
                )

                Box(
                    Modifier
                        .offset(x = pillX)
                        .width(slot)
                        .height(54.dp)
                        .clip(capsule)
                        .background(
                            Brush.verticalGradient(
                                listOf(Color(0x33FFFFFF), Color(0x12FFFFFF)),
                            ),
                        )
                        .border(1.dp, Color(0x2EFFFFFF), capsule),
                )

                Row(Modifier.fillMaxWidth()) {
                    TABS.forEachIndexed { index, item ->
                        val selected = index == selectedIndex
                        val tint by animateColorAsState(
                            targetValue = if (selected) PftColors.Foreground else PftColors.Dim,
                            animationSpec = tween(220),
                            label = "tabTint",
                        )
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .height(54.dp)
                                .clickableNoRipple { onSelect(index) },
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Icon(
                                item.icon,
                                contentDescription = item.label,
                                tint = tint,
                                modifier = Modifier.size(21.dp),
                            )
                            Spacer(Modifier.height(3.dp))
                            Text(
                                item.label,
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontSize = 10.sp,
                                    letterSpacing = 0.4.sp,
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
            .padding(horizontal = 24.dp)
            .padding(top = 24.dp, bottom = 110.dp),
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
