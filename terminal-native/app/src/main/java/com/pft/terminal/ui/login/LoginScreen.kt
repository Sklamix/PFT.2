package com.pft.terminal.ui.login

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.terminal.ui.theme.PftColors

@Composable
fun LoginScreen(
    state: LoginUiState,
    onServer: (String) -> Unit,
    onLogin: (String) -> Unit,
    onPassword: (String) -> Unit,
    onSubmit: () -> Unit,
    onStepUpCode: (String) -> Unit,
    onStepUpSubmit: () -> Unit,
    onStepUpCancel: () -> Unit,
) {
    var serverPickerOpen by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(Color(0xFF0C1426), PftColors.Background),
                ),
            ),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .imePadding()
                .padding(horizontal = 24.dp, vertical = 32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text("PFT", style = MaterialTheme.typography.headlineSmall, color = PftColors.Primary)
            Spacer(Modifier.height(4.dp))
            Text(
                "TERMINAL",
                style = MaterialTheme.typography.labelSmall,
                color = PftColors.Muted,
            )
            Spacer(Modifier.height(36.dp))

            Text(
                "Sign in",
                style = MaterialTheme.typography.titleMedium,
                color = PftColors.Foreground,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(16.dp))

            if (state.servers.isEmpty()) {
                TerminalField(
                    label = "Server",
                    value = state.server,
                    onValueChange = onServer,
                    enabled = !state.busy,
                )
            } else {
                Column(Modifier.fillMaxWidth()) {
                    Text("Server", style = MaterialTheme.typography.labelSmall, color = PftColors.Muted)
                    Spacer(Modifier.height(6.dp))
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(PftColors.Surface, RoundedCornerShape(12.dp))
                            .clickable(enabled = !state.busy) { serverPickerOpen = true }
                            .padding(horizontal = 14.dp, vertical = 16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            state.server.ifBlank { "Choose a server" },
                            color = if (state.server.isBlank()) PftColors.Muted else PftColors.Foreground,
                            modifier = Modifier.weight(1f),
                        )
                        Icon(Icons.Filled.ExpandMore, contentDescription = null, tint = PftColors.Muted)
                    }
                }
            }

            Spacer(Modifier.height(14.dp))
            TerminalField(
                label = "Login",
                value = state.login,
                onValueChange = onLogin,
                enabled = !state.busy,
            )
            Spacer(Modifier.height(14.dp))
            TerminalField(
                label = "Password",
                value = state.password,
                onValueChange = onPassword,
                enabled = !state.busy,
                isPassword = true,
            )

            if (state.error != null) {
                Spacer(Modifier.height(14.dp))
                Text(
                    state.error,
                    color = PftColors.Down,
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            Spacer(Modifier.height(24.dp))
            Button(
                onClick = onSubmit,
                enabled = !state.busy,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = PftColors.Primary,
                    contentColor = Color(0xFF02040A),
                ),
            ) {
                if (state.busy) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(20.dp),
                        strokeWidth = 2.dp,
                        color = Color(0xFF02040A),
                    )
                } else {
                    Text("Sign in", style = MaterialTheme.typography.titleMedium)
                }
            }

            Spacer(Modifier.height(18.dp))
            Text(
                "Use the trading login and the challenge password from your welcome email.",
                style = MaterialTheme.typography.bodyMedium,
                color = PftColors.Muted,
            )
        }
    }

    if (serverPickerOpen) {
        AlertDialog(
            onDismissRequest = { serverPickerOpen = false },
            title = { Text("Trading server") },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    state.servers.forEach { server ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    onServer(server)
                                    serverPickerOpen = false
                                }
                                .padding(vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(server, color = PftColors.Foreground)
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { serverPickerOpen = false }) { Text("Close") }
            },
            containerColor = PftColors.Surface,
        )
    }

    if (state.stepUpEmail != null) {
        AlertDialog(
            onDismissRequest = onStepUpCancel,
            title = { Text("Confirm it is you") },
            text = {
                Column {
                    Text(
                        "We emailed a six-digit code to ${state.stepUpEmail}.",
                        color = PftColors.Muted,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                    Spacer(Modifier.height(12.dp))
                    TerminalField(
                        label = "Code",
                        value = state.stepUpCode,
                        onValueChange = onStepUpCode,
                        enabled = !state.busy,
                        keyboardType = KeyboardType.NumberPassword,
                    )
                    if (state.error != null) {
                        Spacer(Modifier.height(8.dp))
                        Text(state.error, color = PftColors.Down, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = onStepUpSubmit, enabled = !state.busy) { Text("Verify") }
            },
            dismissButton = {
                TextButton(onClick = onStepUpCancel) { Text("Cancel") }
            },
            containerColor = PftColors.Surface,
        )
    }
}

@Composable
private fun TerminalField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    enabled: Boolean,
    isPassword: Boolean = false,
    keyboardType: KeyboardType = KeyboardType.Text,
) {
    Column(Modifier.fillMaxWidth()) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = PftColors.Muted)
        Spacer(Modifier.height(6.dp))
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            enabled = enabled,
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(12.dp),
            visualTransformation = if (isPassword) PasswordVisualTransformation() else androidx.compose.ui.text.input.VisualTransformation.None,
            keyboardOptions = KeyboardOptions(keyboardType = if (isPassword) KeyboardType.Password else keyboardType),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = PftColors.Primary,
                unfocusedBorderColor = PftColors.Border,
                focusedContainerColor = PftColors.Surface,
                unfocusedContainerColor = PftColors.Surface,
                focusedTextColor = PftColors.Foreground,
                unfocusedTextColor = PftColors.Foreground,
                cursorColor = PftColors.Primary,
            ),
        )
    }
}
