package com.pft.supportdesk.ui.login

import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.supportdesk.ui.components.Eyebrow
import com.pft.supportdesk.ui.components.PftTextField
import com.pft.supportdesk.ui.components.panel
import com.pft.supportdesk.ui.theme.NumericStyle
import com.pft.supportdesk.ui.theme.PftColors
import com.pft.supportdesk.ui.theme.PftGradients
import com.pft.supportdesk.ui.theme.PftShapes

@Composable
fun LoginScreen(
    state: LoginUiState,
    onEmail: (String) -> Unit,
    onPassword: (String) -> Unit,
    onCode: (String) -> Unit,
    onSubmit: () -> Unit,
    onSubmitCode: () -> Unit,
    onBack: () -> Unit,
    onContinue: () -> Unit,
) {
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
                .padding(start = 22.dp, end = 22.dp, top = 36.dp, bottom = 40.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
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
            Spacer(Modifier.height(18.dp))
            Text("Support desk", style = MaterialTheme.typography.headlineSmall, color = PftColors.Foreground)
            Spacer(Modifier.height(6.dp))
            Text(
                "Staff access only. Sign in with your Operations Desk account.",
                style = MaterialTheme.typography.bodyMedium,
                color = PftColors.Muted,
            )
            Spacer(Modifier.height(26.dp))

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .panel()
                    .padding(18.dp),
            ) {
                when (state.step) {
                    LoginStep.CREDENTIALS -> {
                        Eyebrow("EMAIL", PftColors.Dim)
                        Spacer(Modifier.height(7.dp))
                        PftTextField(
                            value = state.email,
                            onValueChange = onEmail,
                            modifier = Modifier.fillMaxWidth(),
                            placeholder = "you@professionalfundedtrader.com",
                            enabled = !state.busy,
                        )
                        Spacer(Modifier.height(14.dp))
                        Eyebrow("PASSWORD", PftColors.Dim)
                        Spacer(Modifier.height(7.dp))
                        PftTextField(
                            value = state.password,
                            onValueChange = onPassword,
                            modifier = Modifier.fillMaxWidth(),
                            placeholder = "Password",
                            enabled = !state.busy,
                            trailingIcon = {
                                IconButton(onClick = { passwordVisible = !passwordVisible }) {
                                    Icon(
                                        if (passwordVisible) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                                        contentDescription = if (passwordVisible) "Hide password" else "Show password",
                                        tint = PftColors.Muted,
                                    )
                                }
                            },
                        )
                        Spacer(Modifier.height(18.dp))
                        PrimaryButton(
                            text = if (state.busy) "Authenticating…" else "Enter desk",
                            busy = state.busy,
                            onClick = onSubmit,
                        )
                    }

                    LoginStep.TOTP -> {
                        Eyebrow("AUTHENTICATOR CODE", PftColors.Dim)
                        Spacer(Modifier.height(7.dp))
                        Text(
                            "Enter the 6-digit code from your authenticator app for ${state.email}.",
                            style = MaterialTheme.typography.bodySmall,
                            color = PftColors.Muted,
                        )
                        Spacer(Modifier.height(10.dp))
                        PftTextField(
                            value = state.code,
                            onValueChange = onCode,
                            modifier = Modifier.fillMaxWidth(),
                            placeholder = "000000",
                            enabled = !state.busy,
                        )
                        Spacer(Modifier.height(18.dp))
                        PrimaryButton(
                            text = if (state.busy) "Verifying…" else "Verify",
                            busy = state.busy,
                            onClick = onSubmitCode,
                        )
                        Spacer(Modifier.height(6.dp))
                        TextButton(onClick = onBack, enabled = !state.busy) {
                            Text("Use a different account", color = PftColors.Muted, fontSize = 12.sp)
                        }
                    }

                    LoginStep.ENROLL -> {
                        Eyebrow("SET UP YOUR AUTHENTICATOR", PftColors.Dim)
                        Spacer(Modifier.height(8.dp))
                        Text(
                            "Scan this QR code with Google Authenticator, 1Password or Authy, then enter the 6-digit code below.",
                            style = MaterialTheme.typography.bodySmall,
                            color = PftColors.Muted,
                        )
                        Spacer(Modifier.height(12.dp))
                        val bitmap = remember(state.enrollQr) {
                            runCatching {
                                val base64 = state.enrollQr.substringAfter(',', "")
                                val bytes = Base64.decode(base64, Base64.DEFAULT)
                                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
                            }.getOrNull()
                        }
                        if (bitmap != null) {
                            Box(
                                Modifier
                                    .fillMaxWidth()
                                    .clip(PftShapes.Tile)
                                    .background(Color.White)
                                    .padding(10.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                Image(
                                    bitmap = bitmap,
                                    contentDescription = "Authenticator QR code",
                                    contentScale = ContentScale.Fit,
                                    modifier = Modifier.size(220.dp),
                                )
                            }
                        } else {
                            Text(
                                "QR code unavailable. Add this secret manually:",
                                style = MaterialTheme.typography.bodySmall,
                                color = PftColors.Amber,
                            )
                        }
                        Spacer(Modifier.height(10.dp))
                        Box(
                            Modifier
                                .fillMaxWidth()
                                .clip(PftShapes.Field)
                                .background(PftColors.SurfaceHigh)
                                .border(1.dp, PftColors.Border, PftShapes.Field)
                                .padding(horizontal = 12.dp, vertical = 9.dp),
                        ) {
                            Text(
                                state.enrollSecret.chunked(4).joinToString(" "),
                                style = NumericStyle.copy(fontSize = 12.sp, letterSpacing = 1.sp),
                                color = PftColors.Foreground,
                            )
                        }
                        Spacer(Modifier.height(14.dp))
                        Eyebrow("CODE FROM THE APP", PftColors.Dim)
                        Spacer(Modifier.height(7.dp))
                        PftTextField(
                            value = state.code,
                            onValueChange = onCode,
                            modifier = Modifier.fillMaxWidth(),
                            placeholder = "000000",
                            enabled = !state.busy,
                        )
                        Spacer(Modifier.height(18.dp))
                        PrimaryButton(
                            text = if (state.busy) "Activating…" else "Activate authenticator",
                            busy = state.busy,
                            onClick = onSubmitCode,
                        )
                        Spacer(Modifier.height(6.dp))
                        TextButton(onClick = onBack, enabled = !state.busy) {
                            Text("Start over", color = PftColors.Muted, fontSize = 12.sp)
                        }
                    }

                    LoginStep.RECOVERY_CODES -> {
                        Eyebrow("SAVE YOUR RECOVERY CODES", PftColors.Amber)
                        Spacer(Modifier.height(8.dp))
                        Text(
                            "These codes are shown once. Keep them somewhere safe — they are the way back in if you lose your authenticator.",
                            style = MaterialTheme.typography.bodySmall,
                            color = PftColors.Muted,
                        )
                        Spacer(Modifier.height(12.dp))
                        Column(
                            Modifier
                                .fillMaxWidth()
                                .clip(PftShapes.Field)
                                .background(PftColors.SurfaceHigh)
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(5.dp),
                        ) {
                            state.recoveryCodes.forEach { code ->
                                Text(
                                    code,
                                    style = NumericStyle.copy(fontSize = 13.sp, letterSpacing = 1.2.sp),
                                    color = PftColors.Foreground,
                                )
                            }
                        }
                        Spacer(Modifier.height(16.dp))
                        PrimaryButton(text = "I saved them — open desk", busy = false, onClick = onContinue)
                    }
                }

                if (state.error != null) {
                    Spacer(Modifier.height(12.dp))
                    Text(
                        state.error,
                        style = MaterialTheme.typography.bodySmall,
                        color = PftColors.Danger,
                    )
                }
            }

            Spacer(Modifier.height(18.dp))
            Text(
                "PFT Operations · staff only",
                style = NumericStyle.copy(fontSize = 10.sp),
                color = PftColors.Dim,
            )
        }
    }
}

@Composable
private fun PrimaryButton(text: String, busy: Boolean, onClick: () -> Unit) {
    Button(
        onClick = onClick,
        enabled = !busy,
        modifier = Modifier.fillMaxWidth().height(46.dp),
        shape = PftShapes.Field,
        colors = ButtonDefaults.buttonColors(
            containerColor = PftColors.Primary,
            contentColor = PftColors.OnPrimary,
            disabledContainerColor = PftColors.Primary.copy(alpha = 0.5f),
            disabledContentColor = PftColors.OnPrimary,
        ),
    ) {
        if (busy) {
            CircularProgressIndicator(
                color = PftColors.OnPrimary,
                strokeWidth = 2.dp,
                modifier = Modifier.size(16.dp),
            )
            Spacer(Modifier.size(8.dp))
        }
        Text(text, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
    }
}
