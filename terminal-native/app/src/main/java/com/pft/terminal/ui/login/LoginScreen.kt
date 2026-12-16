package com.pft.terminal.ui.login

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.terminal.ui.components.Chip
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.clickableNoRipple
import com.pft.terminal.ui.components.panel
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftGradients
import com.pft.terminal.ui.theme.PftShapes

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
    var passwordVisible by remember { mutableStateOf(false) }

    Box(
        Modifier
            .fillMaxSize()
            .background(PftGradients.Backdrop),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .imePadding()
                .padding(start = 22.dp, end = 22.dp, top = 14.dp, bottom = 116.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Spacer(Modifier.height(8.dp))

            Box(
                Modifier
                    .size(46.dp)
                    .clip(RoundedCornerShape(13.dp))
                    .background(PftColors.Primary),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    "P",
                    style = MaterialTheme.typography.titleLarge.copy(
                        fontFamily = NumericStyle.fontFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 22.sp,
                    ),
                    color = PftColors.OnPrimary,
                )
            }

            Spacer(Modifier.height(20.dp))
            Text(
                "Welcome back",
                style = MaterialTheme.typography.headlineSmall,
                color = PftColors.Foreground,
            )
            Spacer(Modifier.height(6.dp))
            Text(
                "Sign in to your trading terminal",
                style = MaterialTheme.typography.bodyMedium,
                color = PftColors.Muted,
            )

            Spacer(Modifier.height(28.dp))

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .panel()
                    .padding(18.dp),
            ) {
                Eyebrow("TRADING SERVER", PftColors.Dim)
                Spacer(Modifier.height(7.dp))
                if (state.servers.isEmpty()) {
                    PftField(
                        value = state.server,
                        onValueChange = onServer,
                        enabled = !state.busy,
                        placeholder = "Server name",
                    )
                } else {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(PftShapes.Field)
                            .background(PftColors.SurfaceHigh)
                            .border(1.dp, PftColors.Border, PftShapes.Field)
                            .clickableNoRipple(enabled = !state.busy) { serverPickerOpen = true }
                            .padding(horizontal = 14.dp, vertical = 15.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            state.server.ifBlank { "Choose a server" },
                            style = MaterialTheme.typography.bodyLarge,
                            color = if (state.server.isBlank()) PftColors.Dim else PftColors.Foreground,
                            modifier = Modifier.weight(1f),
                        )
                        Icon(
                            Icons.Filled.ExpandMore,
                            contentDescription = null,
                            tint = PftColors.Muted,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                }

                Spacer(Modifier.height(14.dp))
                Eyebrow("LOGIN", PftColors.Dim)
                Spacer(Modifier.height(7.dp))
                PftField(
                    value = state.login,
                    onValueChange = onLogin,
                    enabled = !state.busy,
                    placeholder = "Trading account number",
                    keyboardType = KeyboardType.Number,
                )

                Spacer(Modifier.height(14.dp))
                Eyebrow("PASSWORD", PftColors.Dim)
                Spacer(Modifier.height(7.dp))
                PftField(
                    value = state.password,
                    onValueChange = onPassword,
                    enabled = !state.busy,
                    placeholder = "Challenge password",
                    isPassword = true,
                    passwordVisible = passwordVisible,
                    trailing = {
                        IconButton(onClick = { passwordVisible = !passwordVisible }) {
                            Icon(
                                if (passwordVisible) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                                contentDescription = if (passwordVisible) "Hide password" else "Show password",
                                tint = PftColors.Muted,
                                modifier = Modifier.size(18.dp),
                            )
                        }
                    },
                )
            }

            if (state.error != null) {
                Spacer(Modifier.height(12.dp))
                Text(
                    state.error,
                    color = PftColors.Down,
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            Spacer(Modifier.height(18.dp))
            PrimaryButton(
                label = "Sign in",
                enabled = !state.busy,
                busy = state.busy,
                onClick = onSubmit,
            )

            Spacer(Modifier.height(18.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    Icons.Filled.Lock,
                    contentDescription = null,
                    tint = PftColors.Dim,
                    modifier = Modifier.size(12.dp),
                )
                Spacer(Modifier.width(6.dp))
                Text(
                    "Encrypted session · PFT Terminal",
                    style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 0.6.sp),
                    color = PftColors.Dim,
                )
            }
            Spacer(Modifier.height(10.dp))
            Text(
                "Use the trading login and the challenge password from your welcome email.",
                style = MaterialTheme.typography.bodyMedium,
                color = PftColors.Muted,
                modifier = Modifier.padding(horizontal = 8.dp),
            )
        }
    }

    if (serverPickerOpen) {
        AlertDialog(
            onDismissRequest = { serverPickerOpen = false },
            shape = PftShapes.Card,
            title = { Text("Trading server", color = PftColors.Foreground) },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    state.servers.forEach { server ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(PftShapes.Field)
                                .clickableNoRipple {
                                    onServer(server)
                                    serverPickerOpen = false
                                }
                                .padding(horizontal = 10.dp, vertical = 14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(server, color = PftColors.Foreground, style = MaterialTheme.typography.bodyLarge)
                            Spacer(Modifier.weight(1f))
                            if (server == state.server) {
                                Chip("SELECTED", PftColors.Primary, selected = true)
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { serverPickerOpen = false }) {
                    Text("Close", color = PftColors.Primary)
                }
            },
            containerColor = PftColors.Surface,
        )
    }

    if (state.stepUpEmail != null) {
        AlertDialog(
            onDismissRequest = onStepUpCancel,
            shape = PftShapes.Card,
            title = { Text("Confirm it is you", color = PftColors.Foreground) },
            text = {
                Column {
                    Text(
                        "We emailed a six-digit code to ${state.stepUpEmail}.",
                        color = PftColors.Muted,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                    Spacer(Modifier.height(16.dp))
                    Eyebrow("CODE", PftColors.Dim)
                    Spacer(Modifier.height(7.dp))
                    PftField(
                        value = state.stepUpCode,
                        onValueChange = onStepUpCode,
                        enabled = !state.busy,
                        placeholder = "000000",
                        keyboardType = KeyboardType.NumberPassword,
                    )
                    if (state.error != null) {
                        Spacer(Modifier.height(10.dp))
                        Text(state.error, color = PftColors.Down, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = onStepUpSubmit, enabled = !state.busy) {
                    Text("Verify", color = PftColors.Primary, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = onStepUpCancel) {
                    Text("Cancel", color = PftColors.Muted)
                }
            },
            containerColor = PftColors.Surface,
        )
    }
}

@Composable
private fun PrimaryButton(
    label: String,
    enabled: Boolean,
    busy: Boolean,
    onClick: () -> Unit,
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(52.dp)
            .clip(PftShapes.Field)
            .background(if (enabled) PftColors.Primary else PftColors.SurfaceHigh)
            .clickableNoRipple(enabled = enabled, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        if (busy) {
            CircularProgressIndicator(
                modifier = Modifier.size(20.dp),
                strokeWidth = 2.dp,
                color = PftColors.OnPrimary,
            )
        } else {
            Text(
                label,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                color = if (enabled) PftColors.OnPrimary else PftColors.Dim,
            )
        }
    }
}

@Composable
private fun PftField(
    value: String,
    onValueChange: (String) -> Unit,
    enabled: Boolean,
    placeholder: String = "",
    isPassword: Boolean = false,
    keyboardType: KeyboardType = KeyboardType.Text,
    passwordVisible: Boolean = false,
    trailing: (@Composable () -> Unit)? = null,
) {
    Column(Modifier.fillMaxWidth()) {
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            enabled = enabled,
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
            shape = PftShapes.Field,
            placeholder = {
                if (placeholder.isNotEmpty()) {
                    Text(placeholder, color = PftColors.Dim, style = MaterialTheme.typography.bodyLarge)
                }
            },
            trailingIcon = trailing,
            visualTransformation = when {
                !isPassword -> VisualTransformation.None
                passwordVisible -> VisualTransformation.None
                else -> PasswordVisualTransformation()
            },
            keyboardOptions = KeyboardOptions(
                keyboardType = when {
                    isPassword -> KeyboardType.Password
                    else -> keyboardType
                },
            ),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = PftColors.Primary,
                unfocusedBorderColor = PftColors.Border,
                disabledBorderColor = PftColors.Border,
                focusedContainerColor = PftColors.SurfaceHigh,
                unfocusedContainerColor = PftColors.SurfaceHigh,
                disabledContainerColor = PftColors.Surface,
                focusedTextColor = PftColors.Foreground,
                unfocusedTextColor = PftColors.Foreground,
                disabledTextColor = PftColors.Muted,
                cursorColor = PftColors.Primary,
            ),
        )
    }
}
