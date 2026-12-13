package com.pft.terminal.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.MoreHoriz
import androidx.compose.material.icons.filled.ShowChart
import androidx.compose.material.icons.filled.SwapVert
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.pft.terminal.data.repo.TerminalRepository
import com.pft.terminal.ui.login.LoginScreen
import com.pft.terminal.ui.login.LoginViewModel
import com.pft.terminal.ui.quotes.QuotesScreen
import com.pft.terminal.ui.quotes.QuotesViewModel
import com.pft.terminal.ui.theme.PftColors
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

    Scaffold(
        containerColor = PftColors.Background,
        bottomBar = {
            NavigationBar(containerColor = PftColors.Surface, contentColor = PftColors.Foreground) {
                TABS.forEachIndexed { index, item ->
                    NavigationBarItem(
                        selected = tab == index,
                        onClick = { tab = index },
                        icon = { Icon(item.icon, contentDescription = item.label) },
                        label = { Text(item.label, style = MaterialTheme.typography.labelSmall) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = PftColors.Primary,
                            selectedTextColor = PftColors.Primary,
                            unselectedIconColor = PftColors.Muted,
                            unselectedTextColor = PftColors.Muted,
                            indicatorColor = PftColors.SurfaceHigh,
                        ),
                    )
                }
            }
        },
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

@Composable
private fun Placeholder(title: String, milestone: String) {
    Box(
        modifier = Modifier.fillMaxSize().background(PftColors.Background),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(title, style = MaterialTheme.typography.titleMedium, color = PftColors.Foreground)
            Text(
                "Native $title arrives in $milestone",
                style = MaterialTheme.typography.bodyMedium,
                color = PftColors.Muted,
                modifier = Modifier.padding(top = 6.dp),
            )
        }
    }
}

@Composable
private fun Splash() {
    Box(
        modifier = Modifier.fillMaxSize().background(PftColors.Background),
        contentAlignment = Alignment.Center,
    ) {
        Text("PFT", style = MaterialTheme.typography.headlineSmall, color = PftColors.Primary)
    }
}
