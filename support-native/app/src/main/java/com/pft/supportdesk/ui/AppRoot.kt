package com.pft.supportdesk.ui

import android.Manifest
import android.os.Build
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.pft.supportdesk.data.AppGraph
import com.pft.supportdesk.ui.desk.AgentScreen
import com.pft.supportdesk.ui.desk.AuditScreen
import com.pft.supportdesk.ui.desk.DeskRoute
import com.pft.supportdesk.ui.desk.DeskUiState
import com.pft.supportdesk.ui.desk.DeskViewModel
import com.pft.supportdesk.ui.desk.EscalationsScreen
import com.pft.supportdesk.ui.desk.QueueScreen
import com.pft.supportdesk.ui.desk.TicketScreen
import com.pft.supportdesk.ui.login.LoginScreen
import com.pft.supportdesk.ui.login.LoginViewModel
import com.pft.supportdesk.ui.theme.NumericStyle
import com.pft.supportdesk.ui.theme.PftColors
import com.pft.supportdesk.ui.theme.PftGradients

@Composable
fun AppRoot(
    graph: AppGraph,
    pendingTicketId: String?,
    onPendingTicketHandled: () -> Unit,
) {
    val context = LocalContext.current
    val deskViewModel: DeskViewModel = viewModel(
        factory = DeskViewModel.Factory(graph, context.applicationContext),
    )
    val state by deskViewModel.state.collectAsState()
    val loginViewModel: LoginViewModel = viewModel(
        factory = LoginViewModel.Factory(graph.repository) { user -> deskViewModel.onSignedIn(user) },
    )
    val loginState by loginViewModel.state.collectAsState()

    LaunchedEffect(pendingTicketId) {
        if (pendingTicketId != null) {
            deskViewModel.openFromNotification(pendingTicketId)
            onPendingTicketHandled()
        }
    }

    when {
        state.restoring -> Splash()
        state.user == null -> LoginScreen(
            state = loginState,
            onEmail = loginViewModel::setEmail,
            onPassword = loginViewModel::setPassword,
            onCode = loginViewModel::setCode,
            onSubmit = loginViewModel::submitCredentials,
            onSubmitCode = loginViewModel::submitCode,
            onBack = loginViewModel::backToCredentials,
            onContinue = loginViewModel::continueAfterRecovery,
        )
        else -> DeskRoot(graph, deskViewModel, state)
    }
}

@Composable
private fun DeskRoot(graph: AppGraph, viewModel: DeskViewModel, state: DeskUiState) {
    val context = LocalContext.current
    val asked = remember { graph.alertStore.notificationsAsked }
    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { }

    LaunchedEffect(Unit) {
        if (!asked && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            graph.alertStore.notificationsAsked = true
            permissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    BackHandler(enabled = state.route != DeskRoute.QUEUE) { viewModel.back() }

    Box(
        Modifier
            .fillMaxSize()
            .background(PftGradients.Backdrop),
    ) {
        when (state.route) {
            DeskRoute.QUEUE -> QueueScreen(state, viewModel)
            DeskRoute.TICKET -> TicketScreen(state, viewModel)
            DeskRoute.AGENT -> AgentScreen(state, viewModel, graph)
            DeskRoute.ESCALATIONS -> EscalationsScreen(state, viewModel)
            DeskRoute.AUDIT -> AuditScreen(state, viewModel)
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
                    .size(54.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(PftColors.Primary),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    "P",
                    style = MaterialTheme.typography.titleLarge.copy(
                        fontFamily = NumericStyle.fontFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 26.sp,
                    ),
                    color = PftColors.OnPrimary,
                )
            }
            Spacer(Modifier.height(16.dp))
            Text("Support Desk", style = MaterialTheme.typography.titleLarge, color = PftColors.Foreground)
            Spacer(Modifier.height(18.dp))
            CircularProgressIndicator(
                color = PftColors.Primary,
                strokeWidth = 2.dp,
                modifier = Modifier.size(20.dp),
            )
        }
    }
}
