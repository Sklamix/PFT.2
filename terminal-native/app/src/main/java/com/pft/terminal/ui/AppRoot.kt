package com.pft.terminal.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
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
import androidx.lifecycle.viewmodel.compose.viewModel
import com.pft.terminal.data.repo.TerminalRepository
import com.pft.terminal.ui.components.Chip
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.clickableNoRipple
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

    when {
        !restored -> Splash()
        session == null -> {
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
        else -> TerminalShell(repository)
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
                when (TABS[tab].milestone) {
                    null -> QuotesScreen(
                        state = quotesState,
                        traderName = session?.traderName,
                        onSignOut = { scope.launch { repository.signOut() } },
                    )
                    else -> Placeholder(TABS[tab].label, TABS[tab].milestone!!)
                }
            }
        }
    }
}

/**
 * Floating pill instead of the stock NavigationBar: the stock bar is a full-width
 * slab that visually cuts the screen, and on a dark terminal it reads as a
 * browser chrome bar. A detached pill keeps the content feeling edge-to-edge.
 */
@Composable
private fun PftBottomBar(selectedIndex: Int, onSelect: (Int) -> Unit) {
    Box(
        Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 20.dp, vertical = 12.dp),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(PftColors.Surface.copy(alpha = 0.94f))
                .border(1.dp, PftColors.Border, RoundedCornerShape(24.dp))
                .padding(6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            TABS.forEachIndexed { index, item ->
                val selected = selectedIndex == index
                val background by animateColorAsState(
                    targetValue = if (selected) PftColors.GlassStrong else Color.Transparent,
                    animationSpec = tween(220),
                    label = "navBackground",
                )
                val tint by animateColorAsState(
                    targetValue = if (selected) PftColors.Primary else PftColors.Dim,
                    animationSpec = tween(220),
                    label = "navTint",
                )
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(18.dp))
                        .background(background)
                        .clickableNoRipple { onSelect(index) }
                        .padding(vertical = 9.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Icon(
                        item.icon,
                        contentDescription = item.label,
                        tint = tint,
                        modifier = Modifier.size(20.dp),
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
                .clip(PftShapes.Card)
                .background(PftColors.Glass)
                .border(1.dp, PftColors.Border, PftShapes.Card)
                .padding(horizontal = 22.dp, vertical = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Box(
                Modifier
                    .size(48.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(PftColors.GlassStrong),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    TABS.first { it.label == title }.icon,
                    contentDescription = null,
                    tint = PftColors.Primary,
                    modifier = Modifier.size(22.dp),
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
            Chip("NATIVE $milestone", PftColors.Primary)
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
                    .size(64.dp)
                    .clip(RoundedCornerShape(20.dp))
                    .background(PftGradients.Accent),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    "P",
                    style = MaterialTheme.typography.headlineSmall.copy(
                        fontFamily = NumericStyle.fontFamily,
                        fontWeight = FontWeight.Bold,
                    ),
                    color = Color.White,
                )
            }
            Spacer(Modifier.height(14.dp))
            Eyebrow("PFT TERMINAL", PftColors.Dim)
        }
    }
}
